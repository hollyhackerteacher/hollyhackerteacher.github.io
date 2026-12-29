import Foundation

let catalog = try JSONDecoder().decode(Catalog.self, from: Data(contentsOf: URL(fileURLWithPath: "ios/App/Catalog.json")))
precondition(catalog.cards.count == 280)
for card in catalog.cards {
    for mode in ["names", "facts"] {
        let q = Question(card, pool: catalog.cards, mode: mode)
        precondition(q.choices.count == 4 && Set(q.choices).count == 4 && q.choices.contains(q.answer))
    }
}

var local = Progress()
local.advance(0, now: 100)
precondition(local.records["0"] == Record(stage: 1, due: 600100))
local.advance(0, now: 600200)
local.advance(0, now: 300)
precondition(local.records["0"] == Record(stage: 2, due: 87000200))
let q = Question(catalog.cards[0], pool: catalog.cards, mode: "review")
var round = Usage(mode: "review")
round.record(q, correct: true, elapsed: 70, last: false)
precondition(round.seconds == 60 && round.areas[0] == [1, 1])
local.usage = [round]
let sent = local
round.record(q, correct: false, elapsed: 1, last: true)
local.usage = [round]
local.advance(0, now: 87000200)
local.beds[0] = Bed(type: 0, planted: 120)
let cloud = Cloud(records: ["0": Record(stage: 1, due: 200), "1": Record(stage: 2, due: 300)],
                  beds: sent.beds, usageAcknowledged: [round.id], streak: .init(current: 2))
local.merge(cloud, sent: sent)
precondition(local.beds[0] != nil && local.usage.count == 1)
precondition(local.records["0"] == Record(stage: 3, due: 346200200))
precondition(local.records["1"]?.stage == 2 && local.seeds == 4)
let upload = Upload(local, browserKey: nil)
precondition(upload.extras.awards.count == 5)
let encoded = try JSONEncoder().encode(upload)
precondition(!encoded.isEmpty)
let latest = local
local.merge(cloud, sent: latest)
precondition(local.usage.isEmpty)
print("Native catalog, quiz, mastery, garden and sync checks passed.")

let reportData = Data("""
{"records":{"0":{"stage":1,"due":100}},"activity":[],"streak":{"current":1,"best":2},"dailyEmail":false,"dailyEmailTime":"07:10",
"family":{"nudge":{"id":"n","message":"Ready?","sent":100},
"goals":[{"id":"g","title":"Master 5 cards","kind":"mastery","target":5,"current":2,"reward":"Movie night"}]}}
""".utf8)
let parent = try JSONDecoder().decode(ParentReport.self, from: reportData)
precondition(parent.family?.goals.first?.current == 2 && parent.family?.nudge?.seen == nil)

var preview = parent.previewProgress
precondition(preview.beds.count == 8 && preview.streak == 1)
preview.advance(0, now: 101)
preview.beds[0] = Bed(type: 0, planted: 101)
precondition(preview.records["0"]?.stage == 2)
precondition(parent.previewProgress.records["0"]?.stage == 1 && parent.previewProgress.beds[0] == nil)

for mode in QuestMode.allCases {
    let deck = mode.deck(catalog, day: 20000)
    precondition(deck.count == mode.count && Set(deck.map { $0.id }).count == mode.count)
}
for unit in Catalog.units {
    let focused = catalog.focused([unit])
    for mode in QuestMode.allCases {
        let cards = mode.deck(focused, day: 20000)
        precondition(cards.count == mode.count && cards.allSatisfy { $0.unit == unit })
    }
}
let dual = catalog.focused([11,13])
precondition(QuestMode.daily.deck(dual, day: 20000).allSatisfy { $0.unit == 11 })
precondition(QuestMode.daily.deck(dual, day: 20001).allSatisfy { $0.unit == 13 })
precondition(catalog.focused([]).cards.count == 280)
let daily = QuestMode.daily.deck(catalog, day: 20000)
precondition(daily.map { $0.id } == QuestMode.daily.deck(catalog, day: 20000).map { $0.id })

// Solo rounds must keep the current card stable when an answer publishes progress.
// Exercise first/last cards, early wins, misses and repeated input for every shared mode.
for mode in [QuestMode.dungeon, .potion, .speed, .relaxed, .daily] {
    let questions = mode.deck(catalog, day: 20000).map {
        Question($0, pool: catalog.cards, mode: "names")
    }
    for pattern in 0..<3 {
        var expedition = ExpeditionRound(mode: mode, questions: questions)
        expedition.advance()
        precondition(expedition.index == 0 && expedition.selection == nil)
        var expectedHits = 0
        while !expedition.event.completed {
            let index = expedition.index
            let q = expedition.question
            let good = pattern == 0 || (pattern == 1 && index % 2 == 0)
            let choice = good ? q.answer : q.choices.first { $0 != q.answer }!
            precondition(expedition.submit(choice, elapsed: 2) == good)
            if good { expectedHits += 1 }
            precondition(expedition.earnsOnAnswer == (expedition.event.completed && mode != .potion && expectedHits >= mode.goal))
            // These are the values the view reads during observable store updates.
            precondition(expedition.index == index && expedition.question.prompt == q.prompt)
            precondition(expedition.hit == good && expedition.selection == choice)
            precondition(expedition.hits == expectedHits && expedition.event.answers == index + 1)
            precondition(expedition.event.missed.count == index + 1 - expectedHits)
            precondition(expedition.submit(q.answer, elapsed: 2) == nil)
            precondition(expedition.event.answers == index + 1 && expedition.hits == expectedHits)
            let completed = expedition.event.completed
            expedition.advance()
            if completed {
                // Results/Brew must leave the final answered card in bounds.
                precondition(expedition.index == index && expedition.selection == choice)
            } else {
                precondition(expedition.index == index + 1 && expedition.selection == nil)
                expedition.advance()
                precondition(expedition.index == index + 1)
            }
            precondition(questions.indices.contains(expedition.index))
        }
        let earlyWin = (mode == .dungeon || mode == .potion) && expectedHits >= mode.goal
        let expectedAnswers = earlyWin ? (pattern == 0 ? mode.goal : mode.goal * 2 - 1) : questions.count
        precondition(expedition.event.answers == expectedAnswers)
        precondition(expedition.won == (expectedHits >= mode.goal))
    }
}
print("Solo adventure answer, advancement and completion regression checks passed.")

var duel = Duel()
var gear = Guild()
gear.buy(.ember)
precondition(gear.purchases.isEmpty)
for _ in 1...3 { duel.strike(true, with: gear) }
precondition(duel.wins == 1 && duel.best == 3 && duel.damage == 14)
duel.strike(false, with: gear)
precondition(duel.combo == 0 && duel.health == 30 && duel.wounds == 1)
gear.credit("first", 28)
gear.credit("second", 24)
for item in BattleGear.allCases { gear.buy(item); gear.buy(item) }
precondition(gear.coins == 0 && gear.purchases.count == 3)
duel.strike(true, with: gear)
precondition(duel.health == 17)
for _ in 1...2 { duel.strike(false, with: gear) }
precondition(duel.health == 17)
duel.strike(false, with: gear)
precondition(duel.health == 30)
for _ in 1...3 { duel.strike(true, with: gear) }
precondition(duel.wounds == 0 && duel.damage == 23)
var loot = Duel()
var wallet = Guild()
wallet.equippedCompanion = "owl"
var credited = wallet
credited.credit("duel-test", 4)
credited.train()
loot.collect(from: wallet, to: credited)
precondition(loot.earned == 4 && loot.training == 1)
loot.collect(from: credited, to: credited)
precondition(loot.reward.isEmpty && loot.earned == 4 && loot.training == 1)

var shop = Adventure()
shop.finish(.potion, hits: 2, route: 0, day: 1)
precondition(shop.recipes == 0)
shop.finish(.potion, hits: 3, route: 1, day: 1)
shop.finish(.speed, hits: 8, route: 0, day: 1)
shop.finish(.dungeon, hits: 6, route: 2, day: 1)
shop.merge(Adventure(shop: 2, speed: 3, recipes: 1))
precondition(shop.shop == 2 && shop.speed == 8 && shop.recipes == 3 && shop.vaults == 4)
precondition(shop.materials([:]) == 16)
precondition(shop.ready(0, mastery: 0, streak: 0))
let oldSave = try JSONDecoder().decode(Progress.self, from: Data("""
{"records":{},"beds":[null,null,null,null,null,null,null,null],"usage":[],"streak":1}
""".utf8))
precondition(oldSave.shopState.shop == 0)

precondition(catalog.cases.count == 4 && catalog.definitions.count == 4 && catalog.clues.count == 6)
precondition(catalog.cards.first { $0.generic == "Doxycycline" }?.category == "Tetracycline antibiotic")
precondition(!Usage(mode: "facts").advancesMastery && !Usage(mode: "boss").advancesMastery)
precondition(QuestMode.relaxed.goal == 3)
let config = ArenaConfig(villages: [10], count: 50)
let deck = config.deck(catalog, progress: local)
precondition(deck.count == 50 && deck.allSatisfy { $0.card.quest == 10 && $0.choices.contains($0.answer) })
let mastered = Dictionary(uniqueKeysWithValues: catalog.cards.map { (String($0.id), Record(stage: 3, due: 10)) })
var book = Guild()
for day in ["2026-12-01","2026-12-01","2026-12-02"] {
    book.bossWins.append(.init(id: UUID().uuidString, date: day, villages: [10], score: 0.9))
    book.checkPass(10, cards: catalog.cards, records: mastered)
    precondition(book.coins == (day == "2026-12-02" ? 25 : 0))
}
let savedBook = try JSONDecoder().decode(Guild.self, from: JSONEncoder().encode(book))
precondition(savedBook == book)
func saveName(_ id: String) -> String { "quest-" + Data(id.utf8).map { String(format:"%02x",$0) }.joined() + ".json" }
let suffix = String(repeating: "a", count: 32)
precondition(isPracticeSave(saveName("practice-" + suffix)) && !isPracticeSave(saveName(suffix)))
