import Foundation

func isPracticeSave(_ name: String) -> Bool {
    let prefix = "quest-" + Data("practice-".utf8).map { String(format: "%02x", $0) }.joined()
    return name.hasPrefix(prefix) && name.hasSuffix(".json") && name.count == prefix.count + 64 + 5
}

struct Catalog: Decodable {
    struct Prompt: Decodable {
        let prompt: String
        let correct, pool, concepts: [String]?
        let explanation, example: String?
    }
    let definitions, cases: [Prompt]
    let clues: [[String]]
    let regions: [Region]
    let cards: [Card]
}

extension Card {
    var unit: Int { quest < 10 ? 0 : quest }
}

extension Catalog {
    static let units = [0,10,11,12,13,14,15]
    static func unitName(_ id: Int) -> String {
        switch id {
        case 0: return "Anti-infectives"
        case 10: return "CNS"
        case 11: return "Pain"
        case 12: return "Cardiovascular"
        case 13: return "Respiratory"
        case 14: return "Hormone & endocrine"
        default: return "Miscellaneous medicine"
        }
    }
    func focused(_ units: Set<Int>) -> Catalog {
        let subset = cards.filter { units.contains($0.unit) }
        guard !subset.isEmpty else { return self }
        return Catalog(definitions: definitions, cases: cases, clues: clues, regions: regions, cards: subset)
    }
}

struct Region: Decodable, Identifiable {
    let id: Int
    let name, icon, story: String
}

struct Card: Decodable, Identifiable {
    let id, quest: Int
    let brands: [String]
    let generic, category, form: String
    let section: String?
    var usableForm: Bool { !form.isEmpty && form != "See teacher sheet" }
}

struct Question {
    let card: Card
    let prompt, answer: String
    let choices: [String]

    init(_ card: Card, pool: [Card], mode: String) {
        self.card = card
        let brand = card.brands.randomElement() ?? card.brands[0]
        if mode == "form" && card.usableForm {
            prompt = "Which dosage forms are listed for \(brand)?"
            answer = card.form
            let excluded = Set(pool.filter { $0.brands.contains(brand) }.map(\.form))
            let forms = Set(pool.filter(\.usableForm).map(\.form)).subtracting(excluded)
            choices = ([card.form] + forms.shuffled().prefix(3)).shuffled()
            return
        }
        if mode == "brand" {
            prompt = "Which brand matches \(card.generic)?"
            answer = brand
            let excluded = Set(pool.filter { $0.generic.lowercased() == card.generic.lowercased() }.flatMap(\.brands))
            choices = ([brand] + Set(pool.flatMap(\.brands)).subtracting(excluded).shuffled().prefix(3)).shuffled()
            return
        }
        let facts = mode == "facts"
        prompt = facts ? "Which class includes \(brand)?" : "Which generic name matches \(brand)?"
        let key: KeyPath<Card, String> = facts ? \.category : \.generic
        let correct = card[keyPath: key]
        answer = correct
        let matches = pool.filter { $0.brands.contains(brand) }
        let excluded = Set(matches.map { $0[keyPath: key].lowercased() })
        let others = Set(pool.map { $0[keyPath: key] }).filter { !excluded.contains($0.lowercased()) }
        choices = ([correct] + others.shuffled().prefix(3)).shuffled()
    }
}

func milliseconds() -> Int { Int(Date().timeIntervalSince1970 * 1000) }

struct Record: Codable, Equatable {
    let stage, due: Int
}

struct Bed: Codable, Equatable {
    let type, planted: Int
}

struct Miss: Codable {
    let drugId: Int
    let prompt, correct: String
}

struct Usage: Codable {
    var id = UUID().uuidString.lowercased()
    let mode: String
    var finished = milliseconds()
    var areas = Array(repeating: [0, 0], count: 17)
    var answers = 0
    var seconds = 0
    var completed = false
    var missed: [Miss] = []
    var config: ArenaConfig?
    var advancesMastery: Bool { ["names","review","garden"].contains(mode) }

    mutating func record(_ q: Question, correct: Bool, elapsed: Double, last: Bool) {
        finished = milliseconds()
        answers += 1
        seconds += Int(min(60, max(0, elapsed)).rounded())
        areas[q.card.quest][1] += 1
        if correct {
            areas[q.card.quest][0] += 1
        } else {
            missed.append(Miss(drugId: q.card.id, prompt: q.prompt, correct: q.answer))
        }
        completed = last
    }
}

struct Cloud: Decodable {
    var extras: Guild? = nil
    var family: Family? = nil
    var adventure: Adventure? = nil
    struct Streak: Decodable { let current: Int; var best: Int? = nil }
    let records: [String: Record]
    let beds: [Bed?]
    let usageAcknowledged: [String]
    let streak: Streak
}

struct Progress: Codable {
    var records: [String: Record] = [:]
    var beds = Array<Bed?>(repeating: nil, count: 8)
    var usage: [Usage] = []
    var streak = 0
    var bestStreak: Int?
    var adventure: Adventure?
    var extras: Guild?
    var guild: Guild { extras ?? Guild() }
    var shopState: Adventure { adventure ?? Adventure() }

    var seeds: Int {
        let earned = records.values.reduce(0) { $0 + $1.stage }
        return earned - beds.compactMap { $0 }.reduce(0) { $0 + $1.type + 1 }
    }

    func stage(_ card: Card) -> Int { records[String(card.id)]?.stage ?? 0 }

    mutating func advance(_ id: Int, now: Int = milliseconds()) {
        let key = String(id)
        guard let old = records[key] else {
            records[key] = Record(stage: 1, due: now + 600_000)
            return
        }
        guard old.due <= now else { return }
        let level = min(3, old.stage + 1)
        records[key] = Record(stage: level, due: now + (level == 2 ? 1 : 3) * 86_400_000)
    }

    mutating func merge(_ cloud: Cloud, sent: Progress) {
        records.merge(cloud.records) { local, remote in
            (remote.stage, remote.due) > (local.stage, local.due) ? remote : local
        }
        for i in beds.indices where beds[i] == sent.beds[i] {
            beds[i] = cloud.beds[i]
        }
        if var remote = cloud.extras {
            if guild != sent.guild { remote.keepEdits(guild, since: sent.guild) }
            extras = remote
        }
        streak = cloud.streak.current
        bestStreak = max(bestStreak ?? 0, cloud.streak.best ?? streak)
        if let other = cloud.adventure {
            var merged = shopState
            merged.merge(other)
            adventure = merged
        }
        // An earlier reply must never acknowledge a later answer in the same round.
        usage.removeAll { event in
            cloud.usageAcknowledged.contains(event.id) &&
            sent.usage.contains { $0.id == event.id && $0.answers == event.answers }
        }
    }
}

struct Upload: Encodable {

    let records: [String: Record]
    let beds: [Bed?]
    let usage: [Usage]
    let browserKey: String?
    let adventure: Adventure?
    let extras: Guild

    init(_ progress: Progress, browserKey: String?) {
        records = progress.records
        adventure = progress.adventure
        beds = progress.beds
        usage = Array(progress.usage.prefix(15))
        self.browserKey = browserKey
        var book = progress.guild
        book.creditStars(progress.records)
        extras = book
    }
}

struct ArenaConfig: Codable {
    var villages: [Int]
    var count = 10
    var difficulty = "standard"
    var selection = "mixed"

    func deck(_ catalog: Catalog, progress: Progress) -> [Question] {
        var pool = catalog.cards.filter { villages.contains($0.id < 36 ? 0 : $0.quest) }.shuffled()
        guard !pool.isEmpty else { return [] }
        if selection == "weak" { pool.sort { progress.stage($0) < progress.stage($1) } }
        if selection == "assessment" { pool.sort { progress.stage($0) > progress.stage($1) } }
        return (0..<count).map { i in
            let kind = difficulty == "easy" ? "names" : difficulty == "hard" && i % 2 == 0 ? "facts" : i % 3 == 2 ? (i % 2 == 0 ? "form" : "facts") : (i % 2 == 1 ? "brand" : "names")
            let card = pool[i % pool.count]
            return Question(card, pool: catalog.cards, mode: kind == "form" && !card.usableForm ? "facts" : kind)
        }.shuffled()
    }
}

enum BattleGear: String, CaseIterable {
    case ember, ward, prism
    var cost: Int {
        switch self { case .ember: return 12; case .ward: return 16; case .prism: return 24 }
    }
    var title: String {
        switch self {
        case .ember: return "🔥 Ember wand · +3 damage"
        case .ward: return "🛡️ Moon shield · +1 guard"
        case .prism: return "💎 Prism ring · +6 damage from combo 3"
        }
    }
}

extension Guild {
    func owns(_ gear: BattleGear) -> Bool { purchases.contains { $0.item == gear.rawValue } }
    mutating func buy(_ gear: BattleGear) {
        guard !owns(gear), coins >= gear.cost else { return }
        purchases.append(Purchase(id: "gear-" + gear.rawValue, item: gear.rawValue))
    }
}

struct Duel {
    var health = 30, wounds = 0, combo = 0, best = 0, wins = 0, damage = 0
    var distance = 190.0
    var bounty = false
    private(set) var earned = 0, training = 0
    private(set) var reward = ""

    mutating func collect(from before: Guild, to after: Guild) {
        let pet = before.equippedCompanion
        let gold = max(0, after.coins - before.coins)
        let xp = max(0, (after.companionXp[pet] ?? 0) - (before.companionXp[pet] ?? 0))
        earned += gold
        training += xp
        reward = [gold > 0 ? "+\(gold) coins" : nil, xp > 0 ? "+\(xp) XP" : nil]
            .compactMap { $0 }.joined(separator: " · ")
    }

    var summary: String { "\(wins) defeated · Best combo ×\(best)" }

    mutating func strike(_ good: Bool, with book: Guild) {
        bounty = false
        if health == 0 { health = 30 }
        let limit = book.owns(.ward) ? 4 : 3
        if wounds >= limit { wounds = 0 }
        if good {
            combo += 1
            best = max(best, combo)
            damage = 10 + 2 * min(combo - 1, 5)
            if book.owns(.ember) { damage += 3 }
            if book.owns(.prism) && combo >= 3 { damage += 6 }
            health = max(0, health - damage)
            if health == 0 { wins += 1 }
        } else {
            combo = 0
            damage = 0
            wounds += 1
            if wounds == limit { health = 30 }
        }
        distance += health == 0 || health == 30 ? 190 : 48
    }
}

struct Guild: Codable, Equatable {
    struct Award: Codable, Equatable { let id: String; let coins: Int }
    struct Purchase: Codable, Equatable { let id, item: String }
    struct Win: Codable, Equatable { let id, date: String; let villages: [Int]; let score: Double }
    var awards: [Award] = []
    var purchases: [Purchase] = []
    var bossWins: [Win] = []
    var slotTimes: [Int]?
    var placed = Array<String?>(repeating: nil, count: 9)
    var passed: [Int] = []
    var costumeChoices: [String:String] = [:]
    var equippedCostume = "", equippedCompanion = ""
    var companionXp: [String:Int] = [:], companionDaily: [String:Int] = [:]
    static let prices = ["lantern":8,"fountain":18,"cottage":24,"tree":16,"path":5,"greenhouse":30]
    static let companions = ["dragon","fox","owl"]
    static var date: String {
        let f = DateFormatter()
        f.locale = Locale(identifier:"en_US_POSIX")
        f.timeZone = TimeZone(identifier:"America/Denver")
        f.dateFormat = "yyyy-MM-dd"
        return f.string(from: Date())
    }
    var coins: Int {
        let earned = awards.reduce(0) { $0 + $1.coins }
        let spent = purchases.reduce(0) { subtotal, purchase in
            let price = Self.prices[purchase.item] ?? BattleGear(rawValue: purchase.item)?.cost ?? 0
            return subtotal + price
        }
        return max(0, earned - spent)
    }
    mutating func credit(_ id: String, _ coins: Int) {
        if !awards.contains(where: { $0.id == id }) { awards.append(Award(id: id, coins: coins)) }
    }
    mutating func creditStars(_ records: [String:Record]) {
        var seen = Set(awards.map { $0.id })
        let earned = records.flatMap { id, record in
            (1...record.stage).map { Award(id: "mastery-\(id)-\($0)", coins: $0 == 3 ? 5 : 2) }
        }
        awards += earned.filter { seen.insert($0.id).inserted }
    }
    mutating func place(_ item: String?, at index: Int) {
        var stamps = slotTimes ?? Array(repeating: 0, count: 9)
        stamps[index] = max(milliseconds(), stamps[index] + 1)
        slotTimes = stamps
        placed[index] = item
    }
    mutating func keepEdits(_ local: Guild, since sent: Guild) {
        for a in local.awards { credit(a.id,a.coins) }
        for p in local.purchases where !purchases.contains(where: { $0.id == p.id }) { purchases.append(p) }
        for w in local.bossWins where !bossWins.contains(where: { $0.id == w.id }) { bossWins.append(w) }
        for id in local.passed where !passed.contains(id) { passed.append(id) }
        costumeChoices.merge(local.costumeChoices) { first,_ in first }
        if local.equippedCostume != sent.equippedCostume { equippedCostume = local.equippedCostume }
        if local.equippedCompanion != sent.equippedCompanion { equippedCompanion = local.equippedCompanion }
        for i in placed.indices where local.placed[i] != sent.placed[i] { place(local.placed[i], at: i) }
        companionXp.merge(local.companionXp, uniquingKeysWith: max)
        companionDaily.merge(local.companionDaily, uniquingKeysWith: max)
    }
    mutating func train() {
        guard !equippedCompanion.isEmpty else { return }
        let key = Self.date + "-" + equippedCompanion
        if companionDaily[key,default:0] < 20 {
            companionDaily[key,default:0] += 1
            companionXp[equippedCompanion,default:0] += 1
        }
    }
    func wins(_ id: Int) -> Int {
        Set(bossWins.filter { $0.villages == [id] && $0.score >= 0.9 }.map(\.date)).count
    }
    mutating func checkPass(_ id: Int, cards: [Card], records: [String:Record]) {
        guard id >= 10, !passed.contains(id), wins(id) >= 2 else { return }
        let group = cards.filter { $0.quest == id }
        guard !group.isEmpty, group.filter({ records[String($0.id)]?.stage == 3 }).count * 10 >= group.count * 9 else { return }
        passed.append(id)
        credit("pass-\(id)",25)
    }
}

struct Family: Decodable {
    struct Goal: Decodable, Identifiable {
        let id, title, kind, reward: String
        let target, current: Int
        let earned, given, opened: Int?
        let mystery: Bool?
    }
    struct Nudge: Decodable, Identifiable {
        let id, message: String
        let sent: Int
        let seen: Bool?
    }
    let goals: [Goal]
    let nudge: Nudge?
}

struct ParentReport: Decodable {
    struct Activity: Decodable {
        let mode: String
        let finished: Int
        let areas: [[Int]]
        let completed: Bool?
        let answers, seconds: Int?
        let missed: [Miss]?
    }
    struct Streak: Decodable { let current, best: Int }
    let records: [String: Record]
    let beds: [Bed?]?
    let adventure: Adventure?
    let activity: [Activity]

    // Older reports omit the garden. Keep the eight-plot layout in that case.
    var previewProgress: Progress {
        var copy = Progress()
        copy.records = records
        copy.streak = streak.current
        copy.bestStreak = streak.best
        copy.adventure = adventure
        if let beds, beds.count == copy.beds.count { copy.beds = beds }
        return copy
    }
    let streak: Streak
    let family: Family?
    let dailyEmail: Bool
    let dailyEmailTime: String
}

// MARK: - Solo adventures

enum QuestMode: Int, CaseIterable, Identifiable {
    case speed, memory, potion, dungeon, relaxed, daily
    var id: Int { rawValue }
    var title: String { ["⏳ Speed Round", "🎴 Memory Match", "⚗️ Potion Rush", "⚔️ Dungeon Run", "📖 Relaxed Study", "🔮 Daily Mystery"][id] }
    var hint: String {
        ["Beat your best in 45 seconds", "Find four brand and generic pairs", "Gather ingredients and brew an order",
         "Land six hits to open the vault", "Get three of six at your own pace", "Four hits for today’s relic"][id]
    }
    var goal: Int { [1, 4, 3, 6, 3, 4][id] }
    var count: Int { [10, 4, 8, 10, 6, 6][id] }

    func deck(_ catalog: Catalog, day: Int) -> [Card] {
        if self == .daily {
            let available = Set(catalog.cards.map(\.unit)).sorted()
            guard !available.isEmpty else { return [] }
            let units = available == Catalog.units ? Array(available.dropFirst()) : available
            let pool = catalog.cards.filter { $0.unit == units[day % units.count] }
            return (0..<count).map { pool[(day + $0) % pool.count] }
        }
        var used = Set<String>()
        var cards: [Card] = []
        for card in catalog.cards.shuffled() {
            if self == .memory {
                let names = Set([card.brands[0].lowercased(), card.generic.lowercased()])
                guard names.count == 2, used.isDisjoint(with: names) else { continue }
                used.formUnion(names)
            }
            cards.append(card)
            if cards.count == count { break }
        }
        return cards
    }
}

struct ExpeditionRound {
    let mode: QuestMode
    let questions: [Question]
    private(set) var index = 0
    private(set) var hits = 0
    private(set) var selection: String?
    var event = Usage(mode: "names")

    var question: Question { questions[index] }
    var won: Bool { hits >= mode.goal }
    // Potion ingredients still need to be brewed before the recipe is earned.
    var earnsOnAnswer: Bool { event.completed && won && mode != .potion }
    var hit: Bool { selection == question.answer }

    mutating func submit(_ choice: String, elapsed: Double) -> Bool? {
        guard selection == nil, !event.completed else { return nil }
        let q = question
        let good = choice == q.answer
        selection = choice
        if good { hits += 1 }
        let last = index + 1 == questions.count || ((mode == .potion || mode == .dungeon) && won)
        event.record(q, correct: good, elapsed: elapsed, last: last)
        return good
    }

    mutating func advance() {
        guard selection != nil, !event.completed else { return }
        // Keep the answered card visible until Next card, including during store updates.
        index += 1
        selection = nil
    }
}

struct Adventure: Codable {
    static let shops = ["Dusty stall", "Oak counter", "Herb loft", "Lantern arcade", "Dragon workshop", "Moonlit village"]
    static let costs = [0, 3, 10, 24, 50, 90]
    static let petsList = ["🐣 Pip", "🐲 Sprig", "🦊 Ember", "🐉 Jade", "🦄 Nova", "🐦‍🔥 Sol"]
    static let needs = ["Finish an adventure", "Master 10 cards", "Reach a 3-day streak", "Evolve Sprig at 50 mastered", "Master 100 cards", "Master 280 cards"]
    static let decorations = ["🪴 Herb shelf", "🏮 Paper lantern", "🔭 Star tower"]
    static let ingredients = ["🌙 Moonpetal", "💎 Star salt", "🍄 Glowcap"]
    static let potions = ["Aurora ink", "Cloud lantern", "Whisper mist"]
    static let visitors = ["🧙 The archivist", "🧚 The lamplighter", "🧜 The tide singer"]
    static let effects = ["The lost map glows!", "A floating light guides the caravan!", "The harbor fills with music!"]
    static let halls = ["Moss crypt", "Ember peak", "Tidal vault"]
    static let foes = [["🐌","🕷️","🐍"],["🦇","🦂","🐲"],["🦀","🪼","🐙"]]
    static var today: Int {
        let offset = TimeZone(identifier: "America/Denver")!.secondsFromGMT()
        return (milliseconds() + offset * 1000) / 86_400_000
    }

    var shop = 0, speed = 0, daily = 0
    var pets = 0, recipes = 0, vaults = 0, medals = 0, decor = 0

    mutating func merge(_ other: Adventure) {
        shop = min(5, max(shop, other.shop))
        speed = max(speed, other.speed)
        daily = max(daily, other.daily)
        pets |= other.pets
        recipes |= other.recipes
        vaults |= other.vaults
        medals |= other.medals
        decor |= other.decor
    }

    func materials(_ records: [String: Record]) -> Int {
        let stars = records.values.reduce(0) { $0 + $1.stage }
        return stars + medals.nonzeroBitCount * 2 + recipes.nonzeroBitCount * 3 + vaults.nonzeroBitCount * 4
    }

    func ready(_ index: Int, mastery: Int, streak: Int) -> Bool {
        [medals != 0, mastery >= 10, streak >= 3, mastery >= 50 && pets & 2 != 0, mastery >= 100, mastery >= 280][index]
    }

    mutating func finish(_ mode: QuestMode, hits: Int, route: Int, day: Int) {
        if mode == .speed { speed = max(speed, hits) }
        guard hits >= mode.goal else { return }
        medals |= 1 << mode.id
        if mode == .potion { recipes |= 1 << route }
        if mode == .dungeon { vaults |= 1 << route }
        if mode == .daily { daily = max(day, daily) }
    }
}
