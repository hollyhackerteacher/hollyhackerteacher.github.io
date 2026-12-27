import SwiftUI

struct World: View {
    let catalog: Catalog
    @EnvironmentObject var store: Store

    var body: some View {
        NavigationStack {
            List {
                let progress = store.progress
                let mastered = catalog.cards.filter { progress.stage($0) == 3 }.count
                let due = catalog.cards.filter { (progress.records[String($0.id)]?.due ?? Int.max) <= milliseconds() }
                Banner(title: "Apothecary Quest", subtitle: "\(mastered) of \(catalog.cards.count) mastered · \(progress.streak) day streak")
                    .listRowInsets(EdgeInsets()).listRowBackground(Color.clear)
                StudentNudge()
                Section("Today") {
                    SyncStatus()
                    NavigationLink {
                        Round(cards: due, pool: catalog.cards, mode: "review")
                    } label: {
                        Label("Review due cards (\(due.count))", systemImage: "clock.arrow.circlepath")
                    }.disabled(due.isEmpty)
                    NavigationLink {
                        Round(cards: catalog.cards, pool: catalog.cards, mode: "names")
                    } label: {
                        Label("Mixed challenge", systemImage: "shuffle")
                    }
                }
                Section("Choose a destination") {
                    ForEach(catalog.regions) { region in
                        let cards = catalog.cards.filter { $0.quest == region.id }
                        if !cards.isEmpty {
                            NavigationLink {
                                Village(region: region, cards: cards, pool: catalog.cards)
                            } label: {
                                HStack(spacing: 16) {
                                    Text(region.icon).font(.largeTitle)
                                    VStack(alignment: .leading) {
                                        Text(region.name).font(.headline)
                                        let levels = cards.reduce(0) { $0 + progress.stage($1) }
                                        ProgressView(value: Double(levels), total: Double(3 * cards.count))
                                        Text("\(cards.count) cards · \(levels) stars").font(.caption)
                                    }
                                }.padding(.vertical, 6)
                            }
                        }
                    }
                }
            }
            .refreshable { await store.sync() }
        }
    }
}

struct Village: View {
    let region: Region
    let cards, pool: [Card]
    @EnvironmentObject var store: Store
    var body: some View {
        List {
            Text(region.story).font(.system(.title3, design: .serif))
            NavigationLink("Name challenge") { Round(cards: cards, pool: pool, mode: "names") }
            NavigationLink("Class challenge") { Round(cards: cards, pool: pool, mode: "facts") }
            Section("Study cards") {
                ForEach(cards) { card in
                    DisclosureGroup {
                        Text(card.generic).bold()
                        Text(card.category)
                        if !card.form.isEmpty && card.form != "See teacher sheet" { Text(card.form) }
                    } label: {
                        VStack(alignment: .leading) {
                            Text(card.brands.joined(separator: " · "))
                            let stars = store.progress.stage(card)
                            Text(String(repeating: "★", count: stars) + String(repeating: "☆", count: 3 - stars))
                                .accessibilityLabel("\(stars) of 3 stars")
                        }
                    }
                }
            }
        }.navigationTitle(region.name)
    }
}

struct Round: View {
    @EnvironmentObject var store: Store
    @Environment(\.dismiss) var dismiss
    @State private var questions: [Question]
    @State private var event: Usage
    @State private var index = 0
    @State private var selection: String?
    @State private var shown = Date()

    init(cards: [Card], pool: [Card], mode: String) {
        _questions = State(initialValue: cards.shuffled().prefix(10).map { Question($0, pool: pool, mode: mode) })
        _event = State(initialValue: Usage(mode: mode))
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                if index < questions.count {
                    let q = questions[index]
                    Text("Card \(index + 1) of \(questions.count)").font(.headline)
                    ProgressView(value: Double(event.answers), total: Double(questions.count))
                    Text(q.prompt).font(.system(.title2, design: .serif).bold())
                    ForEach(q.choices, id: \.self) { choice in
                        Button {
                            guard selection == nil else { return }
                            selection = choice
                            let good = choice == q.answer
                            event.record(q, correct: good, elapsed: Date().timeIntervalSince(shown),
                                         last: index + 1 == questions.count)
                            store.answer(q, correct: good, event: event)
                        } label: {
                            HStack {
                                Text(choice).multilineTextAlignment(.leading)
                                Spacer()
                                if selection != nil && choice == q.answer {
                                    Image(systemName: "checkmark.circle.fill").foregroundColor(.green)
                                } else if selection == choice {
                                    Image(systemName: "xmark.circle.fill").foregroundColor(.red)
                                }
                            }.padding().background(.thinMaterial, in: RoundedRectangle(cornerRadius: 16))
                        }.buttonStyle(.plain)
                    }
                    if let selection {
                        Text(selection == q.answer ? "Correct!" : "Answer: \(q.answer)").bold()
                        Button(event.completed ? "See results" : "Next card") {
                            self.selection = nil
                            index += 1
                            shown = Date()
                        }.buttonStyle(.borderedProminent).controlSize(.large)
                    }
                } else {
                    Banner(title: "Round complete", subtitle: "\(event.answers - event.missed.count) of \(event.answers) correct")
                    SyncStatus()
                    if !event.missed.isEmpty {
                        Text("Review these answers").font(.headline)
                        ForEach(event.missed, id: \.drugId) { miss in
                            Text(miss.prompt)
                            Text(miss.correct).bold().foregroundStyle(Color.guild)
                        }
                    }
                    Button("Done") { dismiss() }.buttonStyle(.borderedProminent)
                }
            }.padding().frame(maxWidth: 620)
        }.id(index).navigationTitle("Challenge").navigationBarTitleDisplayMode(.inline)
    }
}

struct Garden: View {
    @EnvironmentObject var store: Store
    private let plants = ["Honeybell", "Cloudberry", "Starlily"]
    private let blooms = ["🌼", "🌷", "🪻"]
    @State private var type = 0

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    Banner(title: "Garden", subtitle: "\(store.progress.seeds) seeds available")
                    Text("Earn seeds by advancing name cards. Pick a plant and tap an empty plot. Plants bloom after 90 seconds.")
                    Picker("Plant", selection: $type) {
                        ForEach(plants.indices, id: \.self) { i in
                            Text("\(plants[i]) · \(i + 1) seeds").tag(i)
                        }
                    }.pickerStyle(.menu)
                    TimelineView(.periodic(from: .now, by: 1)) { time in
                        LazyVGrid(columns: [GridItem(.adaptive(minimum: 135))], spacing: 12) {
                            ForEach(0..<8, id: \.self) { i in
                                let bed = store.progress.beds[i]
                                Button { store.plant(type, at: i) } label: {
                                    VStack {
                                        if let bed {
                                            let grown = time.date.timeIntervalSince1970 * 1000 >= Double(bed.planted + 90000)
                                            Text(grown ? blooms[bed.type] : "🌱").font(.largeTitle)
                                            Text(plants[bed.type])
                                        } else {
                                            Image(systemName: "plus.circle").font(.title)
                                            Text("Plot \(i + 1)")
                                        }
                                    }.frame(maxWidth: .infinity, minHeight: 105)
                                        .background(Color.guild.opacity(0.12), in: RoundedRectangle(cornerRadius: 20))
                                }.disabled(bed != nil || store.progress.seeds <= type)
                            }
                        }
                    }
                    SyncStatus()
                }.padding().frame(maxWidth: 620)
            }
        }
    }
}

struct AlertPreferences: View {
    @EnvironmentObject var store: Store
    @Environment(\.dismiss) private var dismiss
    @Environment(\.openURL) private var openURL

    var body: some View {
        List {
            Section("What changes if I allow alerts?") {
                Label("Your linked parent can send a study reminder even when the game is closed or your phone is locked.", systemImage: "bell")
                Text("iOS may show a banner and play a sound. The alert says “You have a study reminder.” Open the game to read the message. Goals, scores and rewards stay off the lock screen.")
                Text("The game sends Apple’s device token and an installation ID to the Quest server to route alerts. Registration expires after 30 days without renewal. Signing out turns alerts off. After a session expires, sign back in and enable them again.")
                Text("This does not give anyone access to your screen, location or other apps. The game does not need Background App Refresh.")
            }
            Section("Your choice") {
                Text("Skip this and keep every study feature, including goals and in-game nudges. You can change your mind under Account → Study reminders.")
                if store.optedIn {
                    Button("Turn off reminders") { Task { await store.disableAlerts() } }
                    Button("Retry registration") { store.refreshAlerts() }
                } else {
                    Button("Allow study reminders") { Task { await store.enableAlerts() } }
                    Button("Not now") { dismiss() }
                }
                if store.canRetryRemoval {
                    Button("Retry removing this device") { Task { await store.disableAlerts() } }
                }
                if !store.pushStatus.isEmpty { Text(store.pushStatus) }
                Button("Open iOS Settings") { openURL(URL(string: UIApplication.openSettingsURLString)!) }
            }
        }.navigationTitle("Study reminders")
    }
}

private struct ChildPreview: View {
    let catalog: Catalog
    @ObservedObject var preview: Store
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        VStack(spacing: 0) {
            HStack {
                VStack(alignment: .leading) {
                    Text("Child preview").bold()
                    Text("Practice here won’t be saved.").font(.caption)
                }
                Spacer()
                Button("Exit preview") { dismiss() }.buttonStyle(.borderedProminent)
            }.padding().background(.thinMaterial)
            TabView {
                World(catalog: catalog).tabItem { Label("Quests", systemImage: "map.fill") }
                FamilyBoard().tabItem { Label("Family", systemImage: "gift.fill") }
                Garden().tabItem { Label("Garden", systemImage: "leaf.fill") }
            }.environmentObject(preview)
        }
    }
}

struct ParentDashboard: View {
    @State private var preview: Store?
    let catalog: Catalog
    @EnvironmentObject var store: Store
    var body: some View {
        NavigationStack {
            List {
                SyncStatus()
                if let report = store.report {
                    Button {
                        preview = Store(preview: report, family: store.family)
                    } label: {
                        Label("View as my child", systemImage: "eye")
                    }
                    .disabled(store.busy || store.updating)
                    .fullScreenCover(item: $preview) { snapshot in
                        ChildPreview(catalog: catalog, preview: snapshot)
                    }
                    let mastered = report.records.values.filter { $0.stage == 3 }.count
                    let recent = report.activity.filter { $0.finished > milliseconds() - 30 * 86400000 }
                    Banner(title: "Study report", subtitle: "\(mastered) of \(catalog.cards.count) mastered · \(report.streak.current) day streak")
                        .listRowInsets(EdgeInsets()).listRowBackground(Color.clear)
                    Section("Last 30 days") {
                        LabeledContent("Finished rounds", value: String(recent.filter { $0.completed != false }.count))
                        LabeledContent("Answers", value: String(recent.reduce(0) { $0 + ($1.answers ?? 0) }))
                        LabeledContent("Active minutes", value: String(recent.reduce(0) { $0 + ($1.seconds ?? 0) } / 60))
                        LabeledContent("Best streak ever", value: "\(report.streak.best) days")
                    }
                    Section("Recent misses") {
                        let misses = recent.reversed().flatMap { $0.missed ?? [] }
                        if misses.isEmpty { Text("No missed cards recorded.") }
                        ForEach(0..<min(5, misses.count), id: \.self) { i in
                            VStack(alignment: .leading) {
                                Text(misses[i].prompt)
                                Text(misses[i].correct).bold()
                            }
                        }
                    }
                    Section("Mastery by destination") {
                        ForEach(catalog.regions) { region in
                            let group = catalog.cards.filter { $0.quest == region.id }
                            let count = group.filter { report.records[String($0.id)]?.stage == 3 }.count
                            if !group.isEmpty { LabeledContent(region.name, value: "\(count) / \(group.count)") }
                        }
                    }
                    Section("Daily email") {
                        EmailPreference(report: report).id(report.dailyEmailTime + String(report.dailyEmail))
                    }
                }
            }.navigationTitle("Parent dashboard").refreshable { await store.sync() }
        }
    }
}

struct EmailPreference: View {
    @EnvironmentObject var store: Store
    @State private var enabled: Bool
    @State private var time: Date
    private static var formatter: DateFormatter {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = "HH:mm"
        return formatter
    }

    init(report: ParentReport) {
        _enabled = State(initialValue: report.dailyEmail)
        _time = State(initialValue: Self.formatter.date(from: report.dailyEmailTime) ?? Date())
    }

    var body: some View {
        Toggle("Send a daily report", isOn: $enabled)
        DatePicker("Mountain time", selection: $time, displayedComponents: .hourAndMinute)
        Text("Before noon, reports cover yesterday. From noon onward they cover today so far.").font(.caption)
        Button("Save email settings") {
            Task { _ = await store.familyAction("email", fields: ["enabled": enabled, "time": Self.formatter.string(from: time)]) }
        }.disabled(store.updating || store.busy)
        if !store.notice.isEmpty { Text(store.notice) }
    }
}

struct FamilyBoard: View {
    @EnvironmentObject var store: Store
    @State private var message = "Ready for a quick study round? You’ve got this!"
    @State private var adding = false
    @State private var pending: Family.Goal?
    @State private var action = ""
    @State private var label = ""

    var body: some View {
        NavigationStack {
            List {
                if store.isParent {
                    Section("Encouragement") {
                        TextField("Your message", text: $message, axis: .vertical)
                        Button("Send nudge") { Task { _ = await store.familyAction("nudge", fields: ["message": message]) } }
                            .disabled(message.isEmpty || message.utf16.count > 100 || store.busy || store.updating)
                        Text("One every 15 minutes. The latest message stays in the game for 24 hours. Phone alerts are optional.").font(.caption)
                        if let last = store.family?.nudge {
                            Text(last.seen == true ? "Last nudge acknowledged" : "Waiting for acknowledgement")
                        }
                    }
                } else {
                    StudentNudge()
                    if !store.isPreview { NavigationLink("Optional study reminders") { AlertPreferences() } }
                }
                if !store.notice.isEmpty { Text(store.notice) }
                Section("Family goals") {
                    if store.isParent { Button("Add a goal and reward") { adding = true } }
                    if let family = store.family {
                        if family.goals.isEmpty { Text("No goals yet.") }
                        ForEach(family.goals) { goal in
                            VStack(alignment: .leading, spacing: 8) {
                                Text(goal.title).font(.headline)
                                Label(goal.reward, systemImage: "gift")
                                if goal.given != nil { Text("Reward given") }
                                else if goal.earned != nil {
                                    Text("Reward earned").bold()
                                    if store.isParent { control("Reward given", "give", goal) }
                                } else {
                                    if goal.kind == "custom" {
                                        if store.isParent { control("Confirm completion", "confirm", goal) }
                                        else { Text("Your parent confirms this goal.") }
                                    } else {
                                        ProgressView("\(goal.current) of \(goal.target)", value: Double(goal.current), total: Double(goal.target))
                                    }
                                    if store.isParent { control("Remove goal", "remove", goal) }
                                }
                            }.padding(.vertical, 6)
                        }
                    } else { Text("Waiting for family data. Pull down to refresh.") }
                }
            }
            .navigationTitle(store.isParent ? "Goals & rewards" : "From home")
            .refreshable { await store.sync() }
            .sheet(isPresented: $adding) { NewGoal() }
            .confirmationDialog(label, isPresented: Binding(get: { pending != nil }, set: { if !$0 { pending = nil } }),
                                titleVisibility: .visible, presenting: pending) { goal in
                Button(label) { Task { _ = await store.familyAction(action, fields: ["id": goal.id]) } }
            } message: { goal in Text(goal.title + " · " + goal.reward) }
        }
    }

    private func control(_ title: String, _ command: String, _ goal: Family.Goal) -> some View {
        Button(title) { label = title; action = command; pending = goal }
            .buttonStyle(.bordered).disabled(store.busy || store.updating)
    }
}

struct StudentNudge: View {
    @EnvironmentObject var store: Store
    var body: some View {
        if let nudge = store.family?.nudge, nudge.seen != true {
            VStack(alignment: .leading, spacing: 6) {
                Label("From home", systemImage: "envelope.fill").bold()
                Text(nudge.message)
                if !store.isPreview {
                    Button("Got it") { Task { _ = await store.familyAction("dismiss", fields: ["id": nudge.id]) } }
                        .buttonStyle(.bordered)
                }
            }
        }
    }
}

struct NewGoal: View {
    @EnvironmentObject var store: Store
    @Environment(\.dismiss) var dismiss
    @State private var kind = "mastery"
    @State private var title = ""
    @State private var target = 10
    @State private var reward = ""

    var body: some View {
        NavigationStack {
            Form {
                Section("What counts?") {
                    Picker("Goal", selection: $kind) {
                        Text("Total cards mastered").tag("mastery")
                        Text("Study streak").tag("streak")
                        Text("Custom goal").tag("custom")
                    }
                    .onChange(of: kind) { _ in target = min(target, 280) }
                    if kind == "custom" { TextField("Explain five cards to me", text: $title) }
                    else {
                        Stepper("\(target) \(kind == "mastery" ? "cards" : "days")", value: $target, in: 1...(kind == "mastery" ? 280 : 365))
                        Text("Existing mastery and the current streak count.").font(.caption)
                    }
                }
                Section("Reward") {
                    TextField("Agree on a reward", text: $reward)
                    Menu("Ideas") {
                        ForEach(["30 minutes of screen time", "Favorite candy", "$5 allowance"], id: \.self) { idea in
                            Button(idea) { reward = idea }
                        }
                    }
                    Text("You confirm custom goals and give rewards yourself. The game cannot change Screen Time or transfer money.").font(.caption)
                }
                Button("Add goal") {
                    Task {
                        if await store.familyAction("create", fields: ["kind":kind, "title":title, "target":target, "reward":reward]) { dismiss() }
                    }
                }.disabled(store.updating || store.busy || reward.isEmpty || reward.utf16.count > 80 ||
                           (kind == "custom" && (title.isEmpty || title.utf16.count > 100)))
                if !store.notice.isEmpty { Text(store.notice) }
            }.navigationTitle("New family goal")
                .toolbar { Button("Cancel") { dismiss() } }
        }
    }
}
