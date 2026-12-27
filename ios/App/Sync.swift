import Foundation
import Security
import SwiftUI

private struct Session: Codable {
    let token, accountId: String
    let role, browserKey: String?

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

    var file: URL {
        let key = Data(accountId.utf8).map { String(format: "%02x", $0) }.joined()
        return URL.applicationSupportDirectory.appendingPathComponent("quest-\(key).json")
    }
}

private enum Failure: Error { case expired, unavailable, storage }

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
    if http.statusCode == 401 { throw Failure.expired }
    guard (200..<300).contains(http.statusCode) else { throw Failure.unavailable }
    return data
}

@MainActor
final class Store: ObservableObject {
    @Published private var session: Session?
    @Published private(set) var progress = Progress()
    @Published private(set) var status = ""
    @Published private(set) var busy = false
    @Published private(set) var diskError = false
    private var dirty = false
    var signedIn: Bool { session != nil }

    init() {
        if let saved = Session.load() {
            do { try activate(saved) }
            catch { status = "Could not open your saved progress. Check device storage." }
        }
    }

    private func activate(_ user: Session) throws {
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
            guard user.role == nil || user.role == "student" else {
                _ = try? await request("login", body: nil, session: user)
                busy = false
                status = "Use a student login. Parent and teacher reports are on the website."
                return
            }
            try user.store()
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
        session = nil
        progress = Progress()
        status = ""
        dirty = false
        Task { _ = try? await request("login", body: nil, session: user) }
    }

    func answer(_ question: Question, correct: Bool, event: Usage) {
        if correct && event.mode != "facts" { progress.advance(question.card.id) }
        progress.usage.removeAll { $0.id == event.id }
        progress.usage.append(event)
        changed()
    }

    func plant(_ type: Int, at index: Int) {
        guard progress.beds[index] == nil, progress.seeds > type else { return }
        progress.beds[index] = Bed(type: type, planted: milliseconds())
        changed()
    }

    private func changed() {
        dirty = true
        save()
        Task { await sync() }
    }

    private func save() {
        guard let session else { return }
        do {
            try JSONEncoder().encode(progress).write(to: session.file, options: [.atomic, .completeFileProtection])
            diskError = false
        } catch { diskError = true }
    }

    func sync() async {
        guard let user = session, !busy else { return }
        busy = true
        defer { busy = false }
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
                save()
                if !cloud.usageAcknowledged.isEmpty && !progress.usage.isEmpty { dirty = true }
                status = progress.usage.isEmpty ? "Progress synced" : "Answers waiting to sync"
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
