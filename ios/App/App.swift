import SwiftUI

final class PushDelegate: NSObject, UIApplicationDelegate {
    static let notification = Notification.Name("QuestPushRegistration")
    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken token: Data) {
        let value = token.map { String(format: "%02x", $0) }.joined()
        NotificationCenter.default.post(name: Self.notification, object: value)
    }
    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        NotificationCenter.default.post(name: Self.notification, object: "")
    }
}

@main
struct ApothecaryQuest: App {
    @UIApplicationDelegateAdaptor(PushDelegate.self) var delegate
    @StateObject private var store = Store()
    @Environment(\.scenePhase) private var phase
    private let catalog: Catalog? = {
        guard let url = Bundle.main.url(forResource: "Catalog", withExtension: "json"),
              let data = try? Data(contentsOf: url) else { return nil }
        return try? JSONDecoder().decode(Catalog.self, from: data)
    }()

    var body: some Scene {
        WindowGroup {
            Group {
                if let catalog {
                    if store.isParent {
                        TabView {
                            ParentDashboard(catalog: catalog).tabItem { Label("Report", systemImage: "chart.bar.fill") }
                            FamilyBoard().tabItem { Label("Goals", systemImage: "gift.fill") }
                            Account().tabItem { Label("Account", systemImage: "person.fill") }
                        }
                    } else if store.signedIn {
                        TabView {
                            World(catalog: catalog).tabItem { Label("Quests", systemImage: "map.fill") }
                            FamilyBoard().tabItem { Label("Family", systemImage: "gift.fill") }
                            Garden().tabItem { Label("Garden", systemImage: "leaf.fill") }
                            Account().tabItem { Label("Account", systemImage: "person.fill") }
                        }
                    } else {
                        Account()
                    }
                } else {
                    Text("The study catalog is missing. Please reinstall Apothecary Quest.")
                }
            }
            .environmentObject(store)
            .tint(.guild)
            .onReceive(NotificationCenter.default.publisher(for: PushDelegate.notification)) { event in
                if let token = event.object as? String { Task { await store.register(token) } }
            }
            .task { await store.sync(); store.refreshAlerts() }
            .task(id: phase) {
                while phase == .active && !Task.isCancelled {
                    try? await Task.sleep(nanoseconds: 30_000_000_000)
                    if !Task.isCancelled && store.signedIn && !store.isParent {
                        _ = await store.familyAction("read")
                    }
                }
            }
            .onChange(of: phase) { value in
                if value == .active { Task { await store.sync(); store.refreshAlerts() } }
            }
        }
    }
}

extension Color {
    static let guild = Color(red: 0.08, green: 0.44, blue: 0.37)
}

struct Banner: View {
    let title, subtitle: String
    var body: some View {
        HStack {
            VStack(alignment: .leading, spacing: 8) {
                Text(title).font(.system(.title, design: .serif).bold())
                Text(subtitle).font(.subheadline)
            }
            Spacer()
            Image(systemName: "leaf.circle.fill").font(.system(size: 52)).foregroundColor(.yellow)
        }
        .foregroundColor(.white).padding(22)
        .background(LinearGradient(colors: [.guild, Color(red: 0.05, green: 0.19, blue: 0.23)],
                                   startPoint: .topTrailing, endPoint: .bottomLeading))
        .clipShape(RoundedRectangle(cornerRadius: 24))
    }
}

struct Account: View {
    @EnvironmentObject var store: Store
    @State private var username = ""
    @State private var password = ""

    var body: some View {
        NavigationStack {
            Form {
                Banner(title: "Apothecary Quest", subtitle: "A pharmacy study adventure")
                    .listRowInsets(EdgeInsets()).listRowBackground(Color.clear)
                if store.signedIn {
                    Section(store.isParent ? "Parent account" : "Student progress") {
                        SyncStatus()
                        if !store.isParent { Text("\(store.progress.usage.count) rounds waiting to sync") }
                        Button("Sign out", role: .destructive) { store.logout() }
                            .disabled(store.busy || store.updating)
                    }
                } else {
                    Section("Student or parent sign-in") {
                        TextField("Username", text: $username).textContentType(.username)
                            .textInputAutocapitalization(.never).autocorrectionDisabled()
                        SecureField("Password", text: $password).textContentType(.password)
                        Button("Sign in") {
                            Task {
                                await store.login(username.trimmingCharacters(in: .whitespaces), password)
                                password = ""
                            }
                        }.disabled(username.isEmpty || password.isEmpty || store.busy)
                        if !store.status.isEmpty { Text(store.status).font(.callout) }
                    }
                }
                if store.signedIn && !store.isParent && !store.practice {
                    Section("Study reports") {
                        NavigationLink("Share with a teacher") { TeacherSharing() }
                    }
                    Section("Optional alerts") {
                        NavigationLink("Study reminders") { AlertPreferences() }
                    }
                }
                Section("Help") {
                    Link("Student and parent guide", destination: URL(string: "https://apothecaryquest.fireboltservices.com/guide.html")!)
                    Link("Privacy notice", destination: URL(string: "https://apothecaryquest.fireboltservices.com/privacy.html")!)
                    Link("Contact support", destination: URL(string: "mailto:davidbowmanbyu@gmail.com")!)
                    Text("For coursework only. Do not use these study cards to make treatment decisions.")
                        .font(.footnote).foregroundStyle(.secondary)
                }
            }
        }
    }
}

struct SyncStatus: View {
    @EnvironmentObject var store: Store
    var body: some View {
        if store.diskError { Text("Device save failed. Check storage and retry sync.").foregroundColor(.red) }
        if !store.isPreview {
            Button { Task { await store.sync() } } label: {
                Label(store.status, systemImage: "arrow.triangle.2.circlepath")
            }.disabled(store.busy)
        }
    }
}
