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
precondition(local.records["0"] == Record(stage: 1, due: 100))
local.advance(0, now: 200)
local.advance(0, now: 300)
precondition(local.records["0"] == Record(stage: 2, due: 86400200))
let q = Question(catalog.cards[0], pool: catalog.cards, mode: "review")
var round = Usage(mode: "review")
round.record(q, correct: true, elapsed: 70, last: false)
precondition(round.seconds == 60 && round.areas[0] == [1, 1])
local.usage = [round]
let sent = local
round.record(q, correct: false, elapsed: 1, last: true)
local.usage = [round]
local.advance(0, now: 86400200)
local.beds[0] = Bed(type: 0, planted: 120)
let cloud = Cloud(records: ["0": Record(stage: 1, due: 200), "1": Record(stage: 2, due: 300)],
                  beds: sent.beds, usageAcknowledged: [round.id], streak: .init(current: 2))
local.merge(cloud, sent: sent)
precondition(local.beds[0] != nil && local.usage.count == 1)
precondition(local.records["0"] == Record(stage: 3, due: 345600200))
precondition(local.records["1"]?.stage == 2 && local.seeds == 4)
let upload = Upload(local, browserKey: nil)
precondition(upload.extras["awards"]?.count == 5)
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
let daily = QuestMode.daily.deck(catalog, day: 20000)
precondition(daily.map { $0.id } == QuestMode.daily.deck(catalog, day: 20000).map { $0.id })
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
