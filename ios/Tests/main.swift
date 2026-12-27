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
