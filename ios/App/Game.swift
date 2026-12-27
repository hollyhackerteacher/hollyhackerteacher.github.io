import Foundation

struct Catalog: Decodable {
    let regions: [Region]
    let cards: [Card]
}

struct Region: Decodable, Identifiable {
    let id: Int
    let name, icon, story: String
}

struct Card: Decodable, Identifiable {
    let id, quest: Int
    let brands: [String]
    let generic, category, form: String
}

struct Question {
    let card: Card
    let prompt, answer: String
    let choices: [String]

    init(_ card: Card, pool: [Card], mode: String) {
        self.card = card
        let brand = card.brands.randomElement() ?? card.brands[0]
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
    var family: Family? = nil
    struct Streak: Decodable { let current: Int }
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

    var seeds: Int {
        let earned = records.values.reduce(0) { $0 + $1.stage }
        return earned - beds.compactMap { $0 }.reduce(0) { $0 + $1.type + 1 }
    }

    func stage(_ card: Card) -> Int { records[String(card.id)]?.stage ?? 0 }

    mutating func advance(_ id: Int, now: Int = milliseconds()) {
        let key = String(id)
        guard let old = records[key] else {
            records[key] = Record(stage: 1, due: now)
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
        streak = cloud.streak.current
        // An earlier reply must never acknowledge a later answer in the same round.
        usage.removeAll { event in
            cloud.usageAcknowledged.contains(event.id) &&
            sent.usage.contains { $0.id == event.id && $0.answers == event.answers }
        }
    }
}

struct Upload: Encodable {
    struct Award: Encodable { let id: String; let coins: Int }
    let records: [String: Record]
    let beds: [Bed?]
    let usage: [Usage]
    let browserKey: String?
    let extras: [String: [Award]]

    init(_ progress: Progress, browserKey: String?) {
        records = progress.records
        beds = progress.beds
        usage = Array(progress.usage.prefix(15))
        self.browserKey = browserKey
        extras = ["awards": progress.records.flatMap { id, record in
            (1...record.stage).map { Award(id: "mastery-\(id)-\($0)", coins: $0 == 3 ? 5 : 2) }
        }]
    }
}

struct Family: Decodable {
    struct Goal: Decodable, Identifiable {
        let id, title, kind, reward: String
        let target, current: Int
        let earned, given: Int?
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
    let activity: [Activity]

    // Older reports omit the garden. Keep the eight-plot layout in that case.
    var previewProgress: Progress {
        var copy = Progress()
        copy.records = records
        copy.streak = streak.current
        if let beds, beds.count == copy.beds.count { copy.beds = beds }
        return copy
    }
    let streak: Streak
    let family: Family?
    let dailyEmail: Bool
    let dailyEmailTime: String
}
