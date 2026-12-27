"""Prepare a disposable simulator checkout with fictional data, never a release."""
from pathlib import Path
import os

root = Path('ios/App')
assert Path.cwd() == Path(os.environ['RUNNER_TEMP']) / 'capture'
app = (root/'App.swift').read_text()
app = app[:app.index('            .onReceive')] + '        }\n    }\n}\n\n' + app[app.index('extension Color'):]
app = app.replace('import SwiftUI', '''import SwiftUI
#if !targetEnvironment(simulator)
#error("Screenshot fixtures are simulator-only")
#endif
let sceneName = ProcessInfo.processInfo.environment["QUEST_SCENE"] ?? "world"
''')
app = app.replace('TabView {\n                            World', 'TabView(selection: .constant(sceneName == "family" ? 1 : sceneName == "garden" ? 2 : 0)) {\n                            World')
for i, icon in enumerate(['map.fill', 'gift.fill', 'leaf.fill', 'person.fill']):
    end = f'systemImage: "{icon}") }}'
    app = app.replace(end, end + f'.tag({i})')
(root/'App.swift').write_text(app)

sync = (root/'Sync.swift').read_text()
start = sync.index('    init() {')
end = sync.index('    private func activate', start)
sync = sync[:start] + '''    init() {
        let parent = sceneName == "parent"
        session = Session(token: "", accountId: "fixture", role: parent ? "parent" : "student", browserKey: nil)
        status = parent ? "Report updated" : "Progress synced"
        progress.streak = 7
        for i in 0..<54 {
            progress.records[String(i)] = Record(stage: i < 42 ? 3 : 2, due: i < 8 ? 0 : Int.max)
        }
        progress.adventure = Adventure(shop: 4, speed: 9, pets: 7, medals: 23, decor: 3)
        for i in 0..<7 { progress.beds[i] = Bed(type: i % 3, planted: milliseconds() - (i == 5 ? 0 : 180000)) }
        let goals = [
            Family.Goal(id: "a", title: "Master 50 cards", kind: "mastery", reward: "Pick our movie night", target: 50, current: 42, earned: nil, given: nil, opened: nil, mystery: false),
            Family.Goal(id: "b", title: "Reach a 10-day streak", kind: "streak", reward: "Picnic", target: 10, current: 7, earned: nil, given: nil, opened: nil, mystery: true),
            Family.Goal(id: "c", title: "Complete 20 rounds", kind: "rounds", reward: "Choose the next board game", target: 20, current: 20, earned: 1, given: nil, opened: nil, mystery: false)
        ]
        family = Family(goals: goals, nudge: sceneName == "family" ? Family.Nudge(id: "n", message: "Seven days in a row! Keep it up.", sent: milliseconds(), seen: false) : nil)
        let round = ParentReport.Activity(mode: "names", finished: milliseconds(), areas: [], completed: true, answers: 10, seconds: 120, missed: [])
        report = ParentReport(records: progress.records, beds: progress.beds, adventure: progress.adventure,
            activity: Array(repeating: round, count: 24), streak: .init(current: 7, best: 12),
            family: family, dailyEmail: false, dailyEmailTime: "07:10")
    }

''' + sync[end:]
(root/'Sync.swift').write_text(sync.replace('https://annastudy-api.fireboltservices.com/', 'https://example.invalid/'))

views = (root/'Views.swift').read_text()
views = views.replace('    var body: some View {\n        NavigationStack {', '''    @State private var route: [String] = sceneName == "match" ? ["shop", "match"] : sceneName == "shop" ? ["shop"] : []
    var body: some View {
        NavigationStack(path: $route) {''', 1)
views = views.replace('            .refreshable', '''            .navigationDestination(for: String.self) { name in
                if name == "match" { PairGame(catalog: catalog) }
                else { AdventureShop(catalog: catalog) }
            }
            .refreshable''', 1)
views = views.replace('let cards = QuestMode.memory.deck(catalog, day: Adventure.today)', '''let cards = Array(catalog.cards.filter { $0.generic.count < 15 && $0.brands[0].count < 13 }.prefix(4))
        _found = State(initialValue: Set(cards.prefix(3).map { $0.id }))
        _tries = State(initialValue: 5)''')
(root/'Views.swift').write_text(views)
