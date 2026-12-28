import Foundation
import Security
import UserNotifications
import SwiftUI

private struct Session: Codable {
    let token, accountId: String
    let role, browserKey: String?

    var notifications: Bool?
    var installation: String?

    static let query: [String: Any] = [
        kSecClass as String: kSecClassGenericPassword,
        kSecAttrService as String: "com.fireboltservices.apothecaryquest",
        kSecAttrAccount as String: "student-session"
    ]

    static func load() -> Session? {
        var lookup = query
        lookup[kSecReturnData as String] = true
        var result: CFTypeRef?
        guard SecItemCopyMatching(lookup as CFDictionary, &result) == errSecSuccess,
              let data = result as? Data else { return nil }
        return try? JSONDecoder().decode(Session.self, from: data)
    }

    func store() throws {
        var item = Self.query
        item[kSecValueData as String] = try JSONEncoder().encode(self)
        item[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
        SecItemDelete(Self.query as CFDictionary)
        guard SecItemAdd(item as CFDictionary, nil) == errSecSuccess else { throw Failure.storage }
    }

    var practice: Bool { accountId.hasPrefix("practice-") }

    var file: URL {
        let key = Data(accountId.utf8).map { String(format: "%02x", $0) }.joined()
        return URL.applicationSupportDirectory.appendingPathComponent("quest-\(key).json")
    }
}

private enum Failure: LocalizedError {
    case expired, unavailable, storage, message(String)
    var errorDescription: String? {
        if case .message(let text) = self { return text }
        return "Could not save. Check your connection and retry."
    }
}

private func request(_ path: String, body: Data?, session: Session? = nil) async throws -> Data {
    var req = URLRequest(url: URL(string: "https://annastudy-api.fireboltservices.com/" + path)!,
                         cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 15)
    req.httpMethod = body == nil ? "DELETE" : "POST"
    req.httpBody = body
    req.setValue("application/json", forHTTPHeaderField: "Content-Type")
    // The existing service validates Origin on every request, including native clients.
    req.setValue("capacitor://localhost", forHTTPHeaderField: "Origin")
    if let session { req.setValue("Bearer " + session.token, forHTTPHeaderField: "Authorization") }
    let (data, response) = try await URLSession.shared.data(for: req)
    guard let http = response as? HTTPURLResponse else { throw Failure.unavailable }
    if http.statusCode == 401 || (path == "progress" && http.statusCode == 403) { throw Failure.expired }
    guard (200..<300).contains(http.statusCode) else {
        if let error = try? JSONDecoder().decode([String: String].self, from: data), let text = error["error"] {
            throw Failure.message(text)
        }
        throw Failure.unavailable
    }
    return data
}

@MainActor
final class Store: ObservableObject, Identifiable {
    @Published private var session: Session?
    @Published private(set) var progress = Progress()
    @Published private(set) var status = ""
    @Published private(set) var busy = false
    @Published private(set) var diskError = false
    var canRetryRemoval: Bool { !optedIn && session?.installation != nil }
    private var dirty = false
    var signedIn: Bool { session != nil }

    @Published private(set) var family: Family?
    @Published private(set) var report: ParentReport?
    @Published private(set) var notice = ""
    @Published private(set) var pushStatus = ""
    @Published private(set) var updating = false
    var isParent: Bool { session?.role == "parent" }
    var optedIn: Bool { session?.notifications == true }

    private struct Reply: Decodable {
        let family: Family?
        let pushAccepted, configured: Bool?
    }

    private func fetchReport(_ user: Session) async throws {
        let data = try await request("report", body: Data("{}".utf8), session: user)
        guard session?.token == user.token else { return }
        let value = try JSONDecoder().decode(ParentReport.self, from: data)
        report = value
        family = value.family
        status = "Report updated"
    }

    func familyAction(_ action: String, fields: [String: Any] = [:]) async -> Bool {
        guard let user = session, !updating, !isParent || !busy else { return false }
        updating = true
        defer { updating = false }
        if action != "read" { notice = "" }
        do {
            var payload = fields
            payload["action"] = action
            let email = action == "email"
            let body = try JSONSerialization.data(withJSONObject: payload)
            let data = try await request(email ? "parent-email-preference" : "family", body: body, session: user)
            guard session?.token == user.token else { return false }
            if email {
                try await fetchReport(user)
                notice = "Email settings saved."
            } else {
                let reply = try JSONDecoder().decode(Reply.self, from: data)
                family = reply.family
                if action == "nudge" {
                    notice = reply.pushAccepted == true ? "Saved in game. Apple accepted the alert." : "Saved in game. No phone alert was sent."
                } else if action != "read" { notice = "Saved." }
            }
            return true
        } catch {
            guard session?.token == user.token else { return false }
            if case Failure.expired = error { logout(); status = "Sign in again." }
            else if action != "read" { notice = error.localizedDescription }
            return false
        }
    }

    func enableAlerts() async {
        guard var user = session, !isParent, !user.practice else { return }
        do {
            let allowed = try await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])
            guard session?.token == user.token else { return }
            guard allowed else { pushStatus = "Alerts are off in iOS Settings. In-game nudges still work."; return }
            user.notifications = true
            user.installation = user.installation ?? UUID().uuidString.lowercased()
            try user.store()
            session = user
            refreshAlerts()
        } catch { pushStatus = "Could not enable alerts. You can still use all study features." }
    }

    func refreshAlerts() {
        guard optedIn, !isParent else { return }
        pushStatus = "Checking alert registration…"
        UIApplication.shared.registerForRemoteNotifications()
    }

    func register(_ token: String) async {
        guard let user = session, optedIn, let installation = user.installation else { return }
        guard !token.isEmpty else { pushStatus = "Apple registration unavailable. Try again later."; return }
        #if DEBUG
        let environment = "sandbox"
        #else
        let environment = "production"
        #endif
        do {
            let body = try JSONEncoder().encode(["action":"subscribe", "deviceToken":token,
                                                "installation":installation, "environment":environment])
            let data = try await request("family", body: body, session: user)
            guard session?.token == user.token, optedIn else { return }
            let reply = try JSONDecoder().decode(Reply.self, from: data)
            pushStatus = reply.configured == true ? "Registered. iOS Settings control delivery." : "In-game only. Server push setup is pending."
        } catch { pushStatus = "Could not register alerts. Try again later." }
    }

    func disableAlerts() async {
        guard var user = session, let installation = user.installation else { return }
        UIApplication.shared.unregisterForRemoteNotifications()
        UNUserNotificationCenter.current().removeAllDeliveredNotifications()
        do {
            user.notifications = false
            try user.store()
            session = user
            let body = try JSONEncoder().encode(["action":"unsubscribe", "installation":installation])
            _ = try await request("family", body: body, session: user)
            guard session?.token == user.token, !optedIn else { return }
            user.installation = nil
            try user.store()
            session = user
            pushStatus = "Off. You can still read nudges in the game."
        } catch { pushStatus = "Check your connection and retry removing this device from the server." }
    }

    private(set) var isPreview = false

    // No Keychain lookup, student session, file access or upload queue.
    init(preview report: ParentReport, family: Family?) {
        isPreview = true
        progress = report.previewProgress
        self.family = family
    }

    var practice: Bool { session?.practice == true }

    init() {
        // Delete only the hex-encoded practice namespace used by build 1.
        let dir = URL.applicationSupportDirectory
        if let files = try? FileManager.default.contentsOfDirectory(at: dir, includingPropertiesForKeys: nil) {
            for url in files where isPracticeSave(url.lastPathComponent) {
                try? FileManager.default.removeItem(at: url)
            }
        }
        if let saved = Session.load() {
            if saved.practice {
                SecItemDelete(Session.query as CFDictionary)
                return
            }
            do { try activate(saved) }
            catch { status = "Could not open your saved progress. Check device storage." }
        }
    }

    private func activate(_ user: Session) throws {
        if user.role == "parent" {
            session = user
            status = "Loading report…"
            return
        }
        if user.practice {
            progress = Progress()
            session = user
            status = "Practice session"
            return
        }
        let file = user.file
        try FileManager.default.createDirectory(at: file.deletingLastPathComponent(),
                                                withIntermediateDirectories: true)
        let saved = FileManager.default.fileExists(atPath: file.path)
            ? try JSONDecoder().decode(Progress.self, from: Data(contentsOf: file)) : Progress()
        progress = saved
        session = user
        diskError = false
        status = "Loading progress…"
    }

    func login(_ name: String, _ password: String) async {
        guard !busy, !signedIn else { return }
        busy = true
        status = "Signing in…"
        do {
            let body = try JSONEncoder().encode(["username": name, "password": password])
            let data = try await request("login", body: body)
            let user = try JSONDecoder().decode(Session.self, from: data)
            guard user.role == nil || user.role == "student" || user.role == "parent" else {
                _ = try? await request("login", body: nil, session: user)
                busy = false
                status = "Use a parent or student login. Teachers can use the website."
                return
            }
            if !user.practice { try user.store() }
            try activate(user)
        } catch Failure.expired { status = "Check your username and password." }
        catch Failure.storage { status = "Could not save your session in Keychain." }
        catch { status = "Unable to sign in. Check your connection and try again." }
        busy = false
        await sync()
    }

    func logout() {
        guard let user = session else { return }
        SecItemDelete(Session.query as CFDictionary)
        if optedIn { UIApplication.shared.unregisterForRemoteNotifications() }
        UNUserNotificationCenter.current().removeAllDeliveredNotifications()
        family = nil
        report = nil
        notice = ""
        pushStatus = ""
        session = nil
        progress = Progress()
        status = ""
        dirty = false
        Task { _ = try? await request("login", body: nil, session: user) }
    }

    func answer(_ question: Question, correct: Bool, event: Usage) {
        if correct && event.advancesMastery { progress.advance(question.card.id) }
        recordRound(event)
    }

    func editGuild(_ action: (inout Guild) -> Void) {
        guard !isPreview else { return }
        var guild = progress.guild
        action(&guild)
        progress.extras = guild
        changed()
    }

    func finishRound(_ event: Usage, pool: [Card], village: Int?) {
        guard !isPreview, event.completed, event.answers > 0 else { return }
        let score = Double(event.answers - event.missed.count) / Double(event.answers)
        let day = Guild.date
        var guild = progress.guild
        if let config = event.config, score >= 0.9 {
            guild.bossWins.append(.init(id: event.id, date: day, villages: config.villages, score: score))
            guild.credit("boss-" + day, 10)
        }
        if let village, event.mode == "names", score >= 0.7 {
            guild.credit("daily-\(day)-\(village)", 8)
        }
        for id in 10...15 { guild.checkPass(id, cards: pool, records: progress.records) }
        progress.extras = guild
        changed()
    }

    func teacherRequest(_ path: String, fields: [String:String] = [:]) async throws -> Data {
        guard let user = session, !isParent, !user.practice, !isPreview else { throw Failure.unavailable }
        let data = try await request(path, body: JSONEncoder().encode(fields), session: user)
        guard session?.token == user.token else { throw Failure.expired }
        return data
    }

    func recordRound(_ event: Usage) {
        guard !isPreview else { return }
        progress.usage.removeAll { $0.id == event.id }
        progress.usage.append(event)
        var guild = progress.guild
        guild.creditStars(progress.records)
        if event.mode == "flashcards" || event.completed { guild.train() }
        progress.extras = guild
        changed()
    }

    func updateAdventure(_ edit: (inout Adventure) -> Void) {
        var state = progress.shopState
        edit(&state)
        progress.adventure = state
        changed()
    }

    func plant(_ type: Int, at index: Int) {
        guard progress.beds[index] == nil, progress.seeds > type else { return }
        progress.beds[index] = Bed(type: type, planted: milliseconds())
        changed()
    }

    private func changed() {
        guard !isPreview else { return }
        dirty = true
        save()
        Task { await sync() }
    }

    private func save() {
        guard let session, !session.practice else { return }
        do {
            try JSONEncoder().encode(progress).write(to: session.file, options: [.atomic, .completeFileProtection])
            diskError = false
        } catch { diskError = true }
    }

    func sync() async {
        guard let user = session, !busy, !isParent || !updating else { return }
        busy = true
        defer { busy = false }
        if isParent {
            do { try await fetchReport(user) }
            catch Failure.expired { logout(); status = "Sign in again." }
            catch { status = "Could not load the report. Pull down to retry." }
            return
        }
        repeat {
            dirty = false
            let sent = progress
            status = "Syncing…"
            do {
                let body = try JSONEncoder().encode(Upload(sent, browserKey: user.browserKey))
                let data = try await request("progress", body: body, session: user)
                guard session?.token == user.token else { return }
                let cloud = try JSONDecoder().decode(Cloud.self, from: data)
                guard cloud.beds.count == 8 else { throw Failure.unavailable }
                progress.merge(cloud, sent: sent)
                family = cloud.family
                save()
                if !cloud.usageAcknowledged.isEmpty && !progress.usage.isEmpty { dirty = true }
                status = user.practice ? "Practice · Resets on sign-in" : progress.usage.isEmpty ? "Progress synced" : "Answers waiting to sync"
            } catch Failure.expired {
                guard session?.token == user.token else { return }
                logout()
                status = "Session expired. Sign in again to sync."
                return
            } catch {
                if session?.token == user.token { status = "Sync delayed. Tap to retry." }
                return
            }
        } while dirty
    }
}
