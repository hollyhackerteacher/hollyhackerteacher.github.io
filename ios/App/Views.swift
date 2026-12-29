import SwiftUI

private struct UnitPicker: View {
    let catalog: Catalog
    @Binding var selection: Set<Int>

    var body: some View {
        DisclosureGroup {
            Button("All units") { selection.removeAll() }
            ForEach(Catalog.units, id: \.self) { id in
                let count = catalog.cards.filter { $0.unit == id }.count
                Toggle("\(Catalog.unitName(id)) · \(count)", isOn: Binding(
                    get: { selection.contains(id) },
                    set: { on in
                        if on { selection.insert(id) } else { selection.remove(id) }
                    }))
            }
            Text("Choose one or more units for this session. Solo adventures, mixed challenges, flashcards and reviews use these cards. Daily Mystery rotates through your picks. Clear the selection for all units.").font(.caption)
        } label: {
            VStack(alignment: .leading) {
                Text("Choose units · \(catalog.focused(selection).cards.count) cards").bold()
                Text(selection.isEmpty ? "All units" : selection.sorted().map(Catalog.unitName).joined(separator: ", ")).font(.caption)
            }
        }
    }
}

struct World: View {
    @State private var units = Set<Int>()
    let catalog: Catalog
    @EnvironmentObject var store: Store

    var body: some View {
        NavigationStack {
            List {
                let progress = store.progress
                let mastered = catalog.cards.filter { progress.stage($0) == 3 }.count
                let focused = catalog.focused(units)
                let due = focused.cards.filter { (progress.records[String($0.id)]?.due ?? Int.max) <= milliseconds() }
                Banner(title: "Apothecary Quest", subtitle: "\(mastered) of \(catalog.cards.count) mastered · \(progress.streak) day streak")
                    .listRowInsets(EdgeInsets()).listRowBackground(Color.clear)
                UnitPicker(catalog: catalog, selection: $units)
                NavigationLink {
                    AdventureShop(catalog: catalog, units: $units)
                } label: {
                    VStack(alignment: .leading) {
                        Image("Apothecary").resizable().scaledToFit().frame(maxHeight: 320).clipShape(RoundedRectangle(cornerRadius: 14))
                        Text("Enter your apothecary").font(.headline)
                        Text("Solo adventures · Shop · Creatures").font(.caption)
                    }
                }
                StudentNudge()
                Section("Guild toolkit") {
                    let guild = progress.guild
                    if !guild.equippedCostume.isEmpty || !guild.equippedCompanion.isEmpty {
                        Label([guild.equippedCostume, guild.equippedCompanion].filter { !$0.isEmpty }.joined(separator: " · ").capitalized, systemImage: "person.crop.circle")
                    }
                    NavigationLink("Grand Arena", destination: Arena(catalog: catalog, units: units).id(units))
                    NavigationLink("Study library", destination: StudyLibrary(catalog: focused))
                    NavigationLink("Enchanted garden & coin shop", destination: EnchantedGarden(catalog: catalog))
                    NavigationLink("Battle gear & wardrobe", destination: Wardrobe(catalog: catalog))
                }
                Section("Today") {
                    SyncStatus()
                    if due.isEmpty && !progress.records.isEmpty { Text("No reviews due. New cards return after ten minutes.") }
                    NavigationLink {
                        Round(cards: due, pool: catalog.cards, mode: "review")
                    } label: {
                        Label("Review due cards (\(due.count))", systemImage: "clock.arrow.circlepath")
                    }.disabled(due.isEmpty)
                    NavigationLink {
                        Round(cards: focused.cards, pool: catalog.cards, mode: "facts", count: 8)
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
            NavigationLink("Flashcards") { FlashDeck(cards: cards) }
            if region.id >= 10 {
                let mastered = cards.filter { store.progress.stage($0) == 3 }.count
                Text(store.progress.guild.passed.contains(region.id) ? "Village passed" :
                     "Reach 90% mastery and win twice on different days. Mastered \(mastered)/\(cards.count) · \(store.progress.guild.wins(region.id)) winning days.")
                NavigationLink("Village guardian") {
                    Round(cards: cards, pool: pool, mode: "boss", config: ArenaConfig(villages: [region.id]))
                }
                ForEach(Set(cards.compactMap { $0.section }).sorted(), id: \.self) { section in
                    NavigationLink(section) { FlashDeck(cards: cards.filter { $0.section == section }) }
                }
            }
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

private extension Duel {
    @MainActor mutating func play(_ good: Bool, store: Store) {
        strike(good, with: store.progress.guild)
        guard health == 0, !store.isPreview else { return }
        let id = "duel-" + Guild.date
        guard !store.progress.guild.awards.contains(where: { $0.id == id }) else { return }
        store.editGuild { $0.credit(id, 4) }
        bounty = true
    }
}

private struct BattleTrail: View {
    let wave: Int, distance: Double, hp: Int
    let resolved: Bool, landed: Bool, ember: Bool
    let pet: String, foe: String
    @Environment(\.accessibilityReduceMotion) private var reduced
    @State private var start = Date()
    private static let mage = [".......aa....","......aaaa...",".....aaaaaa..","....aaabba...","...aabbbbb...","..abbbbbbbb..",".ccccccccccc.","...addddddd..","...adddeded..","...abddddd...","..aabccccb...","..abbbaabbbc.",".aabbbccba...",".abbbbaabb...","aabbbbbbbbb..","...dd...dd..."]
    private static let inks: [Character: Color] = [
        "a": .indigo, "b": Color(red:0.7, green:0.46, blue:1), "c": .yellow,
        "d": Color(red:0.12, green:0.07, blue:0.22), "e": .mint
    ]
    var body: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 30, paused: reduced)) { tick in
            Canvas { context, size in
                let t = reduced ? 2.0 : max(0, tick.date.timeIntervalSince(start))
                context.scaleBy(x: size.width / 360, y: size.height / 158)
                render(context, t)
            }
        }.aspectRatio(360.0 / 158, contentMode: .fit).accessibilityHidden(true)
    }

    private func render(_ original: GraphicsContext, _ t: Double) {
        var ctx = original
        func rect(_ x: Double, _ y: Double, _ w: Double, _ h: Double, _ color: Color) {
            ctx.fill(Path(CGRect(x:x,y:y,width:w,height:h)), with: .color(color))
        }
        func dot(_ x: Double, _ y: Double, _ r: Double, _ color: Color) {
            ctx.fill(Path(ellipseIn: CGRect(x:x-r,y:y-r,width:r*2,height:r*2)), with: .color(color))
        }
        func icon(_ symbol: String, _ x: Double, _ y: Double, _ size: Double) {
            ctx.draw(Text(symbol).font(.system(size:size)), at: CGPoint(x:x,y:y))
        }
        func clamp(_ n: Double) -> Double { min(1,max(0,n)) }
        let walk = resolved ? 0 : 1 - clamp(t / (hp == 30 ? 1.35 : 0.65))
        let slide = walk * walk * (hp == 30 ? 190 : 48)
        let camera = distance - slide
        let launch = resolved ? sin(Double.pi * clamp(t/0.42)) : 0
        let impact = resolved ? sin(Double.pi * clamp((t-0.36)/0.31)) : 0
        let hero = 84 - 42*walk + (landed ? 21*launch : -13*impact)
        let enemy = 278 + slide + (landed ? 16*impact : -42*launch)
        let sky: [Color] = [.cyan,.orange,.purple,.mint]
        let gradient = Gradient(colors:[Color(red:0.08,green:0.1,blue:0.26),sky[(wave-1)%4]])
        ctx.fill(Path(CGRect(x:0,y:0,width:360,height:158)),
                 with:.linearGradient(gradient,startPoint:.zero,endPoint:CGPoint(x:0,y:122)))
        for i in 0..<42 {
            dot(Double(i*83%360),Double(i*i*13%80),1+0.55*sin(2*t+Double(i)),.white.opacity(0.6))
        }
        dot(233,41,21,.yellow.opacity(0.2))
        dot(233,41,16,Color(red:1,green:0.95,blue:0.7))
        let forest = [Color(red:0.25,green:0.27,blue:0.46),Color(red:0.13,green:0.21,blue:0.35),Color(red:0.04,green:0.16,blue:0.22)]
        for layer in 0..<3 {
            let stride = [82.0,52,73][layer]
            let base = Double(96+layer*11)
            let offset = camera * [0.12,0.34,0.8][layer]
            let color = forest[layer]
            for i in -1...10 {
                let x = Double(i)*stride - offset.truncatingRemainder(dividingBy:stride)
                let seed = (Double(i)+floor(offset/stride))*34 + Double(layer)
                let h = 30 + abs(sin(seed))*55
                if layer == 0 { dot(x,base+33,h,color); continue }
                rect(x-3,base-h*0.6,6,h*0.65,color)
                for j in 0..<3 {
                    let y = base-h+Double(j)*h*0.21
                    let w = Double((j+2)*7)
                    var pine = Path()
                    pine.move(to:CGPoint(x:x,y:y))
                    pine.addLine(to:CGPoint(x:x-w,y:y+h*0.45))
                    pine.addLine(to:CGPoint(x:x+w,y:y+h*0.45))
                    pine.closeSubpath()
                    ctx.fill(pine,with:.color(color))
                }
            }
        }
        rect(0,112,360,46,Color(red:0.06,green:0.21,blue:0.22))
        rect(0,122,360,23,Color(red:0.38,green:0.33,blue:0.41))
        for i in 0..<40 {
            let x = (Double(i*37)-camera+40000).truncatingRemainder(dividingBy:400)-12
            rect(x,Double(124+i*11%20),10,2,.white.opacity(0.24))
            rect(x,Double(146+i%9),6,3,.mint.opacity(0.5))
            dot(x,110+9*sin(t+Double(i)),1.5,.yellow)
        }
        for x in [hero,enemy] {
            ctx.fill(Path(ellipseIn:CGRect(x:x-26,y:128,width:52,height:10)),with:.color(.black.opacity(0.45)))
        }
        let step = walk > 0 ? sin(18*t) : 0
        let y = 82 - 3*abs(step) + 1.5*sin(t*3)
        for (j,row) in Self.mage.enumerated() {
            for (i,pixel) in row.enumerated() {
                guard let color = Self.inks[pixel] else { continue }
                let foot = j == 15 ? step * (i < 6 ? -5 : 5) : 0
                rect(hero-20+Double(i*3)+foot,y+Double(j*3),3.2,3.2,color)
            }
        }
        if !pet.isEmpty { icon(pet,hero-34,y+30,23) }
        let tint: Color = ember ? .orange : .mint
        rect(hero+21,y+20,3,28,.yellow)
        dot(hero+22,y+19,8,tint.opacity(0.35))
        dot(hero+22,y+19,4,tint)
        if hp > 0 || t < 0.45 { icon(foe,enemy,106+4*sin(t*3),48+7*impact) }
        else { icon("💥",enemy,104,37) }
        if resolved && t < 0.75 {
            let from = landed ? hero+22 : enemy
            let to = landed ? enemy : hero
            for i in 0..<10 {
                let f = clamp((t-0.1-Double(i)*0.012)/0.32)
                dot(from+(to-from)*f,103-27*sin(Double.pi*f),8-Double(i)*0.68,landed ? tint : .pink)
                if impact > 0 {
                    let a = Double(i*5)
                    dot(to+36*impact*cos(a),105+33*impact*sin(a),3,.yellow)
                }
            }
        }
    }
}

private struct BattleScene: View {
    let duel: Duel
    let resolved: Bool
    @EnvironmentObject private var store: Store
    private let places = ["Moonfen", "Ember Ridge", "Violet Vale", "Spirit Wood"]
    private let enemies = ["🐍", "🦂", "🐲", "👻"]
    private let names = ["Bog viper", "Stinger", "Wyrm", "Wisp"]
    private var landed: Bool { duel.damage > 0 }
    private var wave: Int { duel.wins + (resolved && duel.health == 0 ? 0 : 1) }
    private var guardLimit: Int { store.progress.guild.owns(.ward) ? 4 : 3 }
    private var shield: Int {
        let remaining = guardLimit - duel.wounds
        return !resolved && remaining == 0 ? guardLimit : remaining
    }
    private var hp: Int { !resolved && duel.health == 0 ? 30 : duel.health }
    private var message: String {
        if !resolved { return duel.combo > 0 ? "Keep the combo going!" : "Answer correctly to cast a spell" }
        if !landed { return shield == 0 ? "Guard broken! Enemy heals · Regroup" : "Miss! Counterattack · −1 guard" }
        return (hp == 0 ? "Vanquished" : "Hit") + " · \(duel.damage) damage" + (duel.bounty ? " · +4 coins" : "")
    }
    var body: some View {
        let enemy = (wave - 1) % enemies.count
        let book = store.progress.guild
        let pet = ["dragon":"🐉", "fox":"🦊", "owl":"🦉"][book.equippedCompanion] ?? ""
        VStack(spacing: 6) {
            HStack {
                VStack(alignment: .leading) {
                    Text("Guard \(shield)/\(guardLimit)")
                    ProgressView(value: Double(shield), total: Double(guardLimit)).tint(.mint)
                }
                VStack(alignment: .trailing) {
                    Text("\(names[enemy]) \(hp)/30")
                    ProgressView(value: Double(hp), total: 30).tint(.pink)
                }
            }
            BattleTrail(wave: wave, distance: resolved ? duel.distance - (hp == 0 || hp == 30 ? 190 : 48) : duel.distance, hp: hp, resolved: resolved,
                        landed: landed, ember: book.owns(.ember), pet: pet, foe: enemies[enemy])
                .id(resolved).padding(.horizontal, -12)
            HStack {
                Text("\(places[enemy]) · \(wave)")
                Spacer()
                Text("Combo ×\(duel.combo)")
            }.foregroundColor(.mint)
            Text(message).foregroundColor(.yellow)
        }.font(.subheadline.bold()).foregroundColor(.white).padding(12)
        .background(LinearGradient(colors: [Color(red: 0.04, green: 0.21, blue: 0.28),
                                            Color(red: 0.2, green: 0.09, blue: 0.29)],
                                   startPoint: .topLeading, endPoint: .bottomTrailing),
                    in: RoundedRectangle(cornerRadius: 16))
        .accessibilityElement(children: .combine)
    }
}

struct Round: View {
    @State private var duel = Duel()
    @EnvironmentObject var store: Store
    @Environment(\.dismiss) var dismiss
    @State private var questions: [Question]
    @State private var event: Usage
    @State private var index = 0
    @State private var selection: String?
    @State private var shown = Date()

    let pool: [Card]
    let dailyVillage: Int?
    init(cards: [Card], pool: [Card], mode: String, count: Int = 10, config: ArenaConfig? = nil,
         deck: [Question]? = nil, dailyVillage: Int? = nil) {
        self.pool = pool
        self.dailyVillage = dailyVillage
        let items = cards.shuffled().prefix(config?.count ?? count)
        _questions = State(initialValue: deck ?? items.enumerated().map { i, card in
            let kind = mode == "boss" ? (i % 3 == 2 ? "facts" : i % 2 == 1 ? "brand" : "names") : mode
            return Question(card, pool: pool, mode: kind == "facts" && card.usableForm && i % 2 == 1 ? "form" : kind)
        })
        var usage = Usage(mode: mode)
        usage.config = config
        _event = State(initialValue: usage)
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                if index < questions.count {
                    let q = questions[index]
                    BattleScene(duel: duel, resolved: selection != nil)
                    Text("Card \(index + 1) of \(questions.count)").font(.headline)
                    ProgressView(value: Double(event.answers), total: Double(questions.count))
                    Text(q.prompt).font(.system(.title2, design: .serif).bold())
                    ForEach(q.choices, id: \.self) { choice in
                        Button {
                            guard selection == nil else { return }
                            selection = choice
                            let good = choice == q.answer
                            duel.play(good, store: store)
                            event.record(q, correct: good, elapsed: Date().timeIntervalSince(shown),
                                         last: index + 1 == questions.count)
                            store.answer(q, correct: good, event: event)
                            store.finishRound(event, pool: pool, village: dailyVillage)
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
                    Text(duel.summary).bold()
                    if event.mode == "boss" {
                        Text(event.missed.count * 10 <= event.answers ? "Guardian defeated!" : "Reach 90% to defeat the guardian.")
                    }
                    SyncStatus()
                    if !event.missed.isEmpty {
                        Text("Review these answers").font(.headline)
                        ForEach(event.missed.indices, id: \.self) { i in
                            let miss = event.missed[i]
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
                    if !store.isPreview && !store.practice { NavigationLink("Optional study reminders") { AlertPreferences() } }
                }
                if !store.notice.isEmpty { Text(store.notice) }
                Section("Family goals") {
                    if store.isParent { Button("Add a goal and reward") { adding = true } }
                    if let family = store.family {
                        if family.goals.isEmpty { Text("No goals yet.") }
                        ForEach(family.goals) { goal in
                            VStack(alignment: .leading, spacing: 8) {
                                Text(goal.title).font(.headline)
                                let sealed = goal.mystery == true && goal.opened == nil
                                Label(sealed && !store.isParent ? "Mystery chest" : goal.reward,
                                      systemImage: sealed ? "lock.fill" : "gift.fill")
                                    .font(goal.opened == nil ? .body : .headline)
                                    .id(goal.opened)
                                    .transition(.scale.combined(with: .opacity))
                                    .animation(.spring(), value: goal.opened)
                                if goal.given != nil { Text("Reward given") }
                                else if goal.earned != nil {
                                    Text("Reward earned").bold()
                                    if sealed {
                                        if store.isParent { Text("Waiting for your child to open it") }
                                        else if !store.isPreview {
                                            Button("Open mystery chest") {
                                                Task { _ = await store.familyAction("open", fields: ["id": goal.id]) }
                                            }.buttonStyle(.borderedProminent).disabled(store.updating)
                                        }
                                    } else if store.isParent { control("Reward given", "give", goal) }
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
    @State private var mystery = false

    var body: some View {
        NavigationStack {
            Form {
                Section("What counts?") {
                    Picker("Goal", selection: $kind) {
                        Text("Total cards mastered").tag("mastery")
                        Text("New cards from now").tag("new")
                        Text("Study streak").tag("streak")
                        Text("Custom goal").tag("custom")
                    }
                    .onChange(of: kind) { _ in target = min(target, 280) }
                    if kind == "custom" { TextField("Explain five cards to me", text: $title) }
                    else {
                        Stepper("\(target) \(kind == "streak" ? "days" : "cards")", value: $target, in: 1...(kind == "mastery" ? 280 : 365))
                        Text(kind == "new" ? "Only cards mastered after this goal is created count." : "Existing mastery and the current streak count.").font(.caption)
                    }
                }
                Section("Reward") {
                    TextField("Agree on a reward", text: $reward)
                    Menu("Ideas") {
                        ForEach(["30 minutes of screen time", "Favorite candy", "$5 allowance"], id: \.self) { idea in
                            Button(idea) { reward = idea }
                        }
                    }
                    Toggle("Hide in a mystery chest until earned", isOn: $mystery)
                    Text("You confirm custom goals and give rewards yourself. The game cannot change Screen Time or transfer money.").font(.caption)
                }
                Button("Add goal") {
                    Task {
                        if await store.familyAction("create", fields: ["kind":kind, "title":title, "target":target, "reward":reward, "mystery":mystery]) { dismiss() }
                    }
                }.disabled(store.updating || store.busy || reward.isEmpty || reward.utf16.count > 80 ||
                           (kind == "custom" && (title.isEmpty || title.utf16.count > 100)))
                if !store.notice.isEmpty { Text(store.notice) }
            }.navigationTitle("New family goal")
                .toolbar { Button("Cancel") { dismiss() } }
        }
    }
}

// MARK: - Apothecary and solo adventures

private struct AdventureShop: View {
    let catalog: Catalog
    @Binding var units: Set<Int>
    @EnvironmentObject private var store: Store
    @State private var hatch: String?
    private var book: Adventure { store.progress.shopState }
    private var tier: Int { book.shop }
    private var materials: Int { book.materials(store.progress.records) }

    var body: some View {
        List {
            Section {
                Image("Apothecary").resizable().scaledToFit()
                    .saturation(tier == 0 ? 0.45 : 1)
                    .overlay(alignment: .bottomLeading) {
                        HStack {
                            ForEach(0..<3, id: \.self) { i in
                                if book.decor & (1 << i) != 0 {
                                    Text(String(Adventure.decorations[i].prefix(1))).font(.largeTitle)
                                }
                            }
                        }.padding(8)
                    }.listRowInsets(EdgeInsets())
                Text(["Walk-in customers","🌿 Herb courier","🦉 Owl assistant","🧙 Guild merchants","🐉 Dragon assistant","🏘️ Village festival"][tier])
                Text("✦ \(materials) materials · \(book.medals.nonzeroBitCount)/6 medals").bold()
                if tier < 5 {
                    let cost = Adventure.costs[tier + 1]
                    ProgressView(value: Double(min(materials, cost)), total: Double(cost))
                    Button("Build \(Adventure.shops[tier + 1]) · \(cost) materials") {
                        store.updateAdventure { $0.shop = min(5, $0.shop + 1) }
                    }.disabled(materials < cost)
                }
                Text("Earn materials from study stars and first clears. Building keeps your stars.").font(.caption)
            }
            UnitPicker(catalog: catalog, selection: $units)
            Section("Choose an adventure") {
                let focused = catalog.focused(units)
                ForEach(QuestMode.allCases) { mode in
                    NavigationLink {
                        if mode == .memory {
                            PairGame(catalog: focused)
                        } else if mode == .dungeon {
                            DungeonDoors(catalog: focused)
                        } else {
                            Expedition(catalog: focused, mode: mode, route: recipe)
                        }
                    } label: {
                        VStack(alignment: .leading) {
                            Text(mode.title + (book.medals & (1 << mode.id) != 0 ? " ✓" : "")).bold()
                            Text(mode.hint).font(.subheadline)
                            if mode == .speed { Text("Best \(book.speed)/10").font(.caption) }
                            if mode == .daily && book.daily == Adventure.today { Text("Cleared today").font(.caption) }
                        }
                    }
                }
            }
            nursery
            Section("Furnish the shop") {
                ForEach(0..<3, id: \.self) { i in
                    let placed = book.decor & (1 << i) != 0
                    Button(Adventure.decorations[i] + (placed ? " ✓" : " · Level \(i + 2)")) {
                        store.updateAdventure { $0.decor |= 1 << i }
                    }.disabled(placed || tier < i + 1)
                }
            }
            Section("Hire assistants") {
                hire("🦉 Owl · Remove two wrong answers once per dungeon", tier: 2, flag: 8)
                hire("🐉 Dragon · Guide each brew", tier: 4, flag: 16)
            }
            Section("Collection") {
                ForEach(0..<3, id: \.self) { i in
                    Label(book.recipes & (1 << i) == 0 ? "Locked potion \(i + 1)" : Adventure.potions[i],
                          systemImage: book.recipes & (1 << i) == 0 ? "lock" : "sparkles")
                    Label(Adventure.halls[i], systemImage: book.vaults & (1 << i) == 0 ? "lock" : "trophy.fill")
                }
            }
        }.navigationTitle(Adventure.shops[tier])
    }

    private func hire(_ skill: String, tier level: Int, flag: Int) -> some View {
        let active = book.decor & flag != 0
        return Button(skill + (active ? " ✓" : " · Lv \(level + 1)")) {
            store.updateAdventure { $0.decor |= flag }
        }.disabled(active || tier < level)
    }

    private var recipe: Int {
        (0..<3).first { book.recipes & (1 << $0) == 0 } ?? Adventure.today % 3
    }

    private var nursery: some View {
        Section("Creature nursery") {
            if let hatch { Text(hatch).font(.title).transition(.scale) }
            ForEach(0..<6, id: \.self) { i in
                let owned = book.pets & (1 << i) != 0
                let count = store.progress.records.values.filter { $0.stage == 3 }.count
                let ready = book.ready(i, mastery: count, streak: store.progress.bestStreak ?? store.progress.streak)
                if owned { Text(Adventure.petsList[i] + " ✓") }
                else if ready {
                    Button(i == 3 ? "Evolve Sprig" : "🥚 Hatch mystery egg") {
                        withAnimation(.spring()) {
                            hatch = Adventure.petsList[i]
                            store.updateAdventure { $0.pets |= 1 << i }
                        }
                    }
                } else { Label(Adventure.needs[i], systemImage: "lock") }
            }
        }
    }
}

private struct DungeonDoors: View {
    let catalog: Catalog
    var body: some View {
        List {
            Text("Cast six spells in ten cards. Each enemy takes two hits. A miss shows the correct answer.")
            ForEach(0..<3, id: \.self) { i in
                NavigationLink(Adventure.halls[i] + " " + Adventure.foes[i].joined()) {
                    Expedition(catalog: catalog, mode: .dungeon, route: i)
                }
            }
        }.navigationTitle("Choose a dungeon")
    }
}

private struct Expedition: View {
    @State private var duel = Duel()
    @EnvironmentObject private var store: Store
    @Environment(\.dismiss) private var dismiss
    @Environment(\.accessibilityReduceMotion) private var reduced
    let mode: QuestMode
    @State private var route: Int
    @State private var day: Int
    @State private var questions: [Question]
    @State private var event = Usage(mode: "names")
    @State private var hits = 0
    @State private var selection: String?
    @State private var remaining = 45
    @State private var shown = Date()
    @State private var ended = false
    @State private var brewing = false
    @State private var step = 0
    @State private var fizzled = false
    @State private var hintCard: Int?
    private var ingredients: [String] {
        store.progress.shopState.shop >= 3 ? ["🌠 Comet silk","🔮 Prism dust","🪷 Night lotus"] : Adventure.ingredients
    }
    private var customer: String {
        store.progress.shopState.shop == 5 ? ["👑 The moon queen","🦄 The star rider","🧞 The sea genie"][route] : Adventure.visitors[route]
    }

    init(catalog: Catalog, mode: QuestMode, route: Int) {
        self.mode = mode
        _route = State(initialValue: route)
        let today = Adventure.today
        _day = State(initialValue: today)
        let cards = mode.deck(catalog, day: today)
        _questions = State(initialValue: cards.map { Question($0, pool: catalog.cards, mode: "names") })
    }

    private var index: Int { event.answers - (selection == nil ? 0 : 1) }
    private var won: Bool { hits >= mode.goal }
    private var hit: Bool { selection != nil && selection == questions[index].answer }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                if ended { result }
                else if brewing { cauldron }
                else {
                    scene
                    BattleScene(duel: duel, resolved: selection != nil)
                    question(questions[index])
                }
            }.padding().frame(maxWidth: 620)
        }.navigationTitle(mode.title).navigationBarTitleDisplayMode(.inline)
        .task {
            guard mode == .speed else { return }
            let deadline = Date().addingTimeInterval(45)
            while !Task.isCancelled && !ended {
                remaining = max(0, Int(ceil(deadline.timeIntervalSinceNow)))
                if remaining == 0 { finish(); break }
                try? await Task.sleep(nanoseconds: 150_000_000)
            }
        }
    }

    @ViewBuilder private var scene: some View {
        if mode == .dungeon {
            Text(Adventure.halls[route] + " · \(hits)/6 hits to unlock the vault").font(.headline)
        } else if mode == .potion {
            Banner(title: Adventure.potions[route], subtitle: customer + " · \(hits)/3 ingredients")
        } else if mode == .speed {
            ProgressView("\(remaining)s left · \(hits) correct", value: Double(remaining), total: 45)
        } else if mode == .daily {
            Text("Today’s mystery · Four correct answers unlock a relic.").font(.headline)
        }
    }

    private func question(_ q: Question) -> some View {
        Group {
            Text("Card \(index + 1) of \(questions.count)").font(.caption)
            Text(q.prompt).font(.title2.bold())
            if mode == .dungeon && store.progress.shopState.decor & 8 != 0 && hintCard == nil && selection == nil {
                Button("🦉 Ask the owl") { hintCard = index }
            }
            ForEach(q.choices, id: \.self) { choice in
                Button {
                    guard selection == nil && !ended else { return }
                    let good = choice == q.answer
                    withAnimation(reduced ? nil : .spring()) {
                        selection = choice
                        if good { hits += 1 }
                    }
                    duel.play(good, store: store)
                    let done = event.answers + 1 == questions.count || ((mode == .potion || mode == .dungeon) && won)
                    event.record(q, correct: good, elapsed: Date().timeIntervalSince(shown), last: done)
                    store.answer(q, correct: good, event: event)
                } label: {
                    HStack {
                        Text(choice).multilineTextAlignment(.leading)
                        Spacer()
                        if selection != nil && choice == q.answer { Image(systemName: "checkmark.circle.fill") }
                        else if selection == choice { Image(systemName: "xmark.circle").foregroundColor(.red) }
                    }.padding().background(.thinMaterial, in: RoundedRectangle(cornerRadius: 16))
                }.buttonStyle(.plain)
                    .disabled(hintCard == index && q.choices.filter { $0 != q.answer }.prefix(2).contains(choice))
            }
            if selection != nil {
                Text(hit ? positive : "Remember: " + q.answer).bold()
                Button(event.completed ? (mode == .potion && won ? "Brew" : "Results") : "Next card") {
                    if event.completed {
                        if mode == .potion && won { brewing = true }
                        else { finish() }
                    } else { selection = nil; shown = Date() }
                }.buttonStyle(.borderedProminent)
            }
        }
    }

    private var positive: String {
        if mode == .dungeon { return "✨ Spell hit!" }
        if mode == .potion { return "Collected " + ingredients[(route + hits + 2) % 3] }
        return "Correct!"
    }

    private var cauldron: some View {
        VStack(alignment: .leading, spacing: 18) {
            Text("⚗️").font(.system(size: 78)).rotationEffect(.degrees(reduced ? 0 : Double(step) * 15))
            Text("Brew " + Adventure.potions[route]).font(.title.bold())
            Text((0..<3).map { ingredients[(route + $0) % 3] }.joined(separator: " → "))
            if store.progress.shopState.decor & 16 != 0 {
                Text("🐉 Next: " + ingredients[(route + step) % 3])
            }
            Text(fizzled ? "Fizzled! Start over." : "\(step) of 3 stirred in")
            ForEach(0..<3, id: \.self) { i in
                Button(ingredients[i]) {
                    withAnimation(reduced ? nil : .spring()) {
                        fizzled = i != (route + step) % 3
                        step = fizzled ? 0 : step + 1
                    }
                    if step == 3 { finish() }
                }.buttonStyle(.bordered)
            }
        }
    }

    private func finish() {
        guard !ended else { return }
        ended = true
        if mode == .speed && !event.completed && event.answers > 0 {
            event.completed = true
            store.recordRound(event)
        }
        store.updateAdventure { $0.finish(mode, hits: hits, route: route, day: day) }
    }

    private var result: some View {
        VStack(alignment: .leading, spacing: 18) {
            Banner(title: won ? "🏅 Adventure complete" : "Try another expedition", subtitle: "\(hits) of \(event.answers) correct")
            Text(duel.summary).bold()
            if won && mode == .potion { Text(Adventure.effects[route]) }
            if won && mode == .dungeon { Text("🗝️ " + Adventure.halls[route] + " treasure recovered!") }
            if won && mode == .daily { Text("Today’s relic " + ["🪶","💍","🧭","🪬","🪞","💎","🪈"][day % 7]) }
            if mode == .speed { Text("Personal best \(store.progress.shopState.speed)/10") }
            ForEach(event.missed.indices, id: \.self) { i in
                            let miss = event.missed[i]
                Text(miss.prompt + " → " + miss.correct)
            }
            Button("Done") { dismiss() }.buttonStyle(.borderedProminent)
        }
    }
}

private struct PairGame: View {
    struct Tile: Identifiable {
        let id: Int
        let card: Card
        let text: String
    }
    @EnvironmentObject private var store: Store
    @Environment(\.dismiss) private var dismiss
    @State private var tiles: [Tile]
    @State private var first: Tile?
    @State private var second: Tile?
    @State private var found = Set<Int>()
    @State private var missed = Set<Int>()
    @State private var tries = 0
    @State private var shown = Date()
    @State private var event = Usage(mode: "garden")
    let catalog: Catalog

    let village: Int?
    init(catalog: Catalog, village: Int? = nil) {
        self.catalog = catalog
        self.village = village
        let cards = village.map { id in Array(catalog.cards.filter { $0.quest == id }.shuffled().prefix(4)) }
            ?? QuestMode.memory.deck(catalog, day: Adventure.today)
        _tiles = State(initialValue: cards.flatMap { card in
            [Tile(id: card.id * 2, card: card, text: card.brands[0]),
             Tile(id: card.id * 2 + 1, card: card, text: card.generic)]
        }.shuffled())
    }

    var body: some View {
        ScrollView {
            VStack(spacing: 18) {
                Banner(title: "\(found.count) of 4 pairs", subtitle: "\(tries) turns · Match each brand to its generic name.")
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 140), spacing: 12)]) {
                    ForEach(tiles.indices, id: \.self) { index in
                        let tile = tiles[index]
                        let matched = found.contains(tile.card.id)
                        let visible = matched || first?.id == tile.id || second?.id == tile.id
                        Button { flip(tile) } label: {
                            Text(visible ? tile.text : "✦").frame(maxWidth: .infinity, minHeight: 96)
                                .background(matched ? Color.guild.opacity(0.22) : Color.secondary.opacity(0.12),
                                            in: RoundedRectangle(cornerRadius: 16))
                        }.buttonStyle(.plain).disabled(matched || second != nil)
                            .accessibilityLabel(visible ? tile.text : "Face-down card \(index + 1) of \(tiles.count)")
                    }
                }
                if second != nil {
                    Button("Try another pair") { first = nil; second = nil }.buttonStyle(.bordered)
                }
                if found.count == 4 {
                    Text("🏅 All matched! \(4 - missed.count) pairs on the first try.")
                    Button("Done") { dismiss() }.buttonStyle(.borderedProminent)
                }
            }.padding()
        }.navigationTitle("Memory Match")
    }

    private func flip(_ tile: Tile) {
        guard let previous = first else { first = tile; return }
        guard previous.id != tile.id && second == nil else { return }
        tries += 1
        let card = tile.card
        guard previous.card.id == card.id else {
            missed.insert(previous.card.id)
            missed.insert(card.id)
            second = tile
            return
        }
        first = nil
        found.insert(card.id)
        let q = Question(card, pool: catalog.cards, mode: "names")
        let good = !missed.contains(card.id)
        event.record(q, correct: good, elapsed: Date().timeIntervalSince(shown), last: found.count == 4)
        store.answer(q, correct: good, event: event)
        shown = Date()
        if found.count == 4 {
            if let village {
                store.editGuild { $0.credit("matching-\(Guild.date)-\(village)", 4) }
                return
            }
            store.updateAdventure { $0.finish(.memory, hits: 4, route: 0, day: Adventure.today) }
        }
    }
}

struct Arena: View {
    let catalog: Catalog
    @EnvironmentObject var store: Store
    @State private var chosen: Set<Int>
    init(catalog: Catalog, units: Set<Int>) {
        self.catalog = catalog
        _chosen = State(initialValue: units)
    }
    @State private var count = 10
    @State private var difficulty = "standard"
    @State private var selection = "mixed"
    var body: some View {
        Form {
            Section("Villages") {
                ForEach([0,10,11,12,13,14,15], id: \.self) { id in
                    Toggle(id == 0 ? "Original anti-infectives" : catalog.regions[id].name,
                           isOn: Binding(get: { chosen.contains(id) }, set: { on in
                        if on { chosen.insert(id) } else { chosen.remove(id) }
                    }))
                }
            }
            Picker("Questions", selection: $count) {
                ForEach([10,20,30,50], id: \.self) { Text(String($0)) }
            }
            Picker("Selection", selection: $selection) {
                Text("Mixed").tag("mixed")
                Text("Weak areas").tag("weak")
                Text("Assessment").tag("assessment")
            }
            Picker("Difficulty", selection: $difficulty) {
                Text("Easy").tag("easy")
                Text("Standard").tag("standard")
                Text("Hard").tag("hard")
            }
            Text("Score 90% to win. For village pass-off, select just one teacher village. Win on two different days and master 90% of its cards.")
            NavigationLink("Start battle") {
                let config = ArenaConfig(villages: chosen.sorted(), count: count, difficulty: difficulty, selection: selection)
                Round(cards: [], pool: catalog.cards, mode: "boss", config: config,
                      deck: config.deck(catalog, progress: store.progress))
            }.disabled(chosen.isEmpty)
        }.navigationTitle("Grand Arena")
    }
}

struct StudyLibrary: View {
    let catalog: Catalog
    var body: some View {
        List {
            NavigationLink("Flashcards") { FlashDeck(cards: catalog.cards) }
            NavigationLink("Pharmacy cases") { StudyPrompts(items: catalog.cases, mode: "cases") }
            NavigationLink("Explain in your own words") { StudyPrompts(items: catalog.definitions, mode: "definitions") }
            NavigationLink("Name Clue Library") {
                StudyPrompts(items: catalog.clues.map { clue in
                    Catalog.Prompt(prompt: "Which class does the packet associate with \(clue[0])?",
                                   correct: [clue[1]], pool: catalog.clues.map { $0[1] },
                                   concepts: nil, explanation: clue[2], example: nil)
                }, mode: "clues")
            }
            Text("For coursework only. Name clues are memory aids, not rules for identifying medications.")
        }.navigationTitle("Study library")
    }
}

struct StudyPrompts: View {
    @State private var duel = Duel()
    let items: [Catalog.Prompt]
    let mode: String
    @EnvironmentObject var store: Store
    @State private var index = 0
    @State private var draft = ""
    @State private var revealed = false
    @State private var graded = false
    @State private var right = false
    @State private var started = Date()
    @State private var event: Usage
    @State private var choices: [String]
    init(items: [Catalog.Prompt], mode: String) {
        self.items = items
        self.mode = mode
        _event = State(initialValue: Usage(mode: mode))
        _choices = State(initialValue: items.first?.pool?.shuffled() ?? [])
    }
    var body: some View {
        Form {
            if index < items.count {
                let item = items[index]
                if mode != "definitions" { BattleScene(duel: duel, resolved: graded) }
                Text(item.prompt).font(.headline)
                if let concepts = item.concepts {
                    TextField("Your explanation", text: $draft, axis: .vertical).lineLimit(3...8)
                    if revealed {
                        ForEach(concepts, id: \.self) { Text($0) }
                        Text(item.example ?? "").italic()
                        if !graded {
                            Button("I covered the main ideas") { grade(true) }
                            Button("I need more practice") { grade(false) }
                        }
                    } else {
                        Button("Compare with example") { revealed = true }
                            .disabled(draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                    }
                } else {
                    ForEach(choices, id: \.self) { option in
                        Button(option) { grade(item.correct?.contains(option) == true) }.disabled(graded)
                    }
                }
                if graded {
                    Text(right ? "Correct" : "Review this one").bold()
                    if let answer = item.correct?.first { Text(answer) }
                    if let explanation = item.explanation { Text(explanation) }
                    Button("Continue") {
                        index += 1
                        revealed = false
                        graded = false
                        draft = ""
                        started = Date()
                        if index < items.count { choices = items[index].pool?.shuffled() ?? [] }
                    }
                }
            } else {
                if mode != "definitions" { Text(duel.summary) }
                Text("Round complete · \(event.areas[mode == "clues" ? 9 : 16][0]) of \(items.count) correct")
            }
        }.navigationTitle("Study practice")
    }
    @MainActor private func grade(_ good: Bool) {
        guard !graded else { return }
        graded = true
        if mode != "definitions" { duel.play(good, store: store) }
        right = good
        let area = mode == "clues" ? 9 : 16
        event.areas[area][1] += 1
        if good { event.areas[area][0] += 1 }
        event.answers += 1
        event.seconds += min(60, max(0, Int(Date().timeIntervalSince(started))))
        event.finished = milliseconds()
        event.completed = index + 1 == items.count
        store.recordRound(event)
    }
}

struct FlashDeck: View {
    let cards: [Card]
    @EnvironmentObject var store: Store
    @State private var field = 0
    @State private var weak = false
    @State private var turn = 0
    @State private var revealed = false
    private let fields = ["Mixed","Brand","Generic","Class","Form"]
    var body: some View {
        let group = cards.filter { card in
            (field != 4 || card.usableForm) && (!weak || store.progress.stage(card) < 3 ||
                (store.progress.records[String(card.id)]?.due ?? Int.max) <= milliseconds())
        }
        return Form {
            Picker("Study", selection: $field) {
                ForEach(fields.indices, id: \.self) { i in Text(fields[i]).tag(i) }
            }
            Toggle("Struggling or due only", isOn: $weak)
            if group.isEmpty { Text("No cards match these filters.") }
            else {
                let card = group[turn % group.count]
                let kind = field == 0 ? (turn % 4 == 3 && !card.usableForm ? 3 : turn % 4 + 1) : field
                Text("\(turn % group.count + 1) / \(group.count) · \(fields[kind]) for")
                Text(kind == 2 ? card.brands[0] : card.generic).font(.title2.bold())
                if revealed {
                    Text(["",card.brands.joined(separator: " / "),card.generic,card.category,card.form][kind]).bold()
                    Button("Need practice") { record(card, false) }
                    Button("I knew it") { record(card, true) }
                } else { Button("Reveal answer") { revealed = true } }
            }
            Text("Flashcards count as practice. Use name challenges to advance mastery.")
        }.navigationTitle("Flashcards")
        .onChange(of: field) { _ in turn = 0; revealed = false }
        .onChange(of: weak) { _ in turn = 0; revealed = false }
    }
    private func record(_ card: Card, _ good: Bool) {
        var event = Usage(mode: "flashcards")
        event.answers = 1
        event.areas[card.quest] = [good ? 1 : 0,1]
        event.completed = true
        store.recordRound(event)
        turn += 1
        revealed = false
    }
}

struct Wardrobe: View {
    let catalog: Catalog
    @EnvironmentObject var store: Store
    private let outfits = ["hat":"🎩 Apothecary hat","cloak":"🧥 Enchanted cloak","staff":"🪄 Healer staff","satchel":"👜 Potion satchel","amulet":"📿 Mystic amulet"]
    private let pets = ["dragon":"🐉 Dragon","fox":"🦊 Fox spirit","owl":"🦉 Owl"]
    var body: some View {
        let book = store.progress.guild
        return List {
            Section("Battle gear · \(book.coins) coins") {
                Text("Defeat your first enemy each day for 4 coins. Earn more through mastery and quests. Each consecutive hit adds 2 damage up to +10. A broken guard heals the enemy. Gear stays equipped and never changes your study score.")
                ForEach(BattleGear.allCases, id: \.rawValue) { gear in
                    Button {
                        store.editGuild { $0.buy(gear) }
                    } label: {
                        VStack(alignment: .leading) {
                            Text(gear.title)
                            Text(book.owns(gear) ? "Equipped" : "Buy · \(gear.cost) coins").font(.caption)
                        }
                    }.disabled(book.owns(gear) || book.coins < gear.cost)
                }
            }
            Text("Pass a teacher village to unlock a permanent costume choice and a companion. Train companions with flashcards and completed rounds.")
            ForEach(book.passed.filter { catalog.regions.indices.contains($0) }, id: \.self) { id in
                Section(catalog.regions[id].name) {
                    if let item = book.costumeChoices[String(id)] {
                        Button((outfits[item] ?? item) + (book.equippedCostume == item ? " ✓" : " · Equip")) {
                            store.editGuild { $0.equippedCostume = item }
                        }
                    } else {
                        Menu("Choose permanent reward") {
                            ForEach(outfits.keys.sorted(), id: \.self) { key in
                                Button(outfits[key] ?? key) {
                                    store.editGuild { $0.costumeChoices[String(id)] = key; $0.equippedCostume = key }
                                }
                            }
                        }
                    }
                }
            }
            Section("Companions") {
                ForEach(Array(Guild.companions.prefix(book.passed.count)), id: \.self) { pet in
                    let xp = book.companionXp[pet] ?? 0
                    Button {
                        store.editGuild { $0.equippedCompanion = pet }
                    } label: {
                        VStack(alignment: .leading) {
                            Text((pets[pet] ?? pet) + (book.equippedCompanion == pet ? " ✓" : ""))
                            Text("\(xp) XP · \(xp >= 80 ? "Evolved" : xp >= 30 ? "Growing" : "Young")")
                        }
                    }
                }
            }
        }.navigationTitle("Wardrobe")
    }
}

struct EnchantedGarden: View {
    let catalog: Catalog
    @EnvironmentObject var store: Store
    @State private var selected = ""
    private let decorations = ["lantern":"🍄","fountain":"⛲","cottage":"🏠","tree":"🌳","path":"🪨","greenhouse":"🏡"]
    private var target: Int {
        let rates = (10...15).map { id -> Double in
            let group = catalog.cards.filter { $0.quest == id }
            return Double(group.filter { store.progress.stage($0) == 3 }.count) / Double(max(1,group.count))
        }
        return 10 + (rates.firstIndex(of: rates.min() ?? 0) ?? 0)
    }
    var body: some View {
        let id = target
        let group = catalog.cards.filter { $0.quest == id }
        let due = catalog.cards.filter { (store.progress.records[String($0.id)]?.due ?? Int.max) <= milliseconds() }
        let book = store.progress.guild
        return List {
            Section("Daily garden quest") {
                Text("\(catalog.regions[id].name) · Score 70% for 8 coins")
                NavigationLink("Practice names") { Round(cards: group, pool: catalog.cards, mode: "names", dailyVillage: id) }
                NavigationLink("Garden sorting") { Round(cards: group, pool: catalog.cards, mode: "facts") }
                NavigationLink("Treasure hunt · \(due.count) due") { Round(cards: due, pool: catalog.cards, mode: "review") }.disabled(due.isEmpty)
                NavigationLink("Potion brewing · match pairs") { PairGame(catalog: catalog, village: id) }
            }
            Section("Garden shop · \(book.coins) coins") {
                ForEach(decorations.keys.sorted(), id: \.self) { item in
                    let cost = Guild.prices[item] ?? 0
                    let available = book.purchases.filter { $0.item == item }.count - book.placed.filter { $0 == item }.count
                    VStack(alignment: .leading) {
                        Text("\(decorations[item] ?? "") \(item.capitalized) · \(available) available")
                        HStack {
                            Button("Buy · \(cost)") {
                                store.editGuild { guild in
                                    if guild.coins >= cost { guild.purchases.append(.init(id: UUID().uuidString, item: item)) }
                                }
                            }.disabled(book.coins < cost)
                            Button(selected == item ? "Selected" : "Place") { selected = item }.disabled(available <= 0)
                        }.buttonStyle(.bordered)
                    }
                }
            }
            Section("Select an item, then tap an empty square") {
                LazyVGrid(columns: Array(repeating: GridItem(.flexible()), count: 3)) {
                    ForEach(0..<9, id: \.self) { i in
                        let slot = book.placed[i]
                        Button(decorations[slot ?? ""] ?? "＋") {
                            store.editGuild { g in
                                if g.placed[i] != nil { g.place(nil, at: i) }
                                else if g.purchases.filter({ $0.item == selected }).count > g.placed.filter({ $0 == selected }).count {
                                    g.place(selected, at: i)
                                }
                            }
                            selected = ""
                        }.font(.title).buttonStyle(.bordered)
                        .accessibilityLabel("Square \(i + 1), \(slot ?? "empty")")
                    }
                }
            }
            Section("Plant collections") {
                ForEach(10...15, id: \.self) { region in
                    DisclosureGroup(catalog.regions[region].name) {
                        ForEach(catalog.cards.filter { $0.quest == region }) { card in
                            Text(["🫘","🌱","🌿","🌸"][store.progress.stage(card)] + " " + card.brands[0])
                        }
                    }
                }
            }
        }.navigationTitle("Enchanted garden")
    }
}

struct TeacherSharing: View {
    struct Reply: Decodable {
        struct Share: Decodable { let email: String }
        let shares: [Share]
    }
    @EnvironmentObject var store: Store
    @State private var first = ""
    @State private var initial = ""
    @State private var email = ""
    @State private var status = ""
    @State private var busy = false
    @State private var confirm = false
    @State private var teachers: [String] = []
    var body: some View {
        Form {
            Section("Share your progress") {
                Text("Your teacher will receive an email and can view your name, progress and activity until you remove access.")
                TextField("First name or alias", text: $first)
                TextField("Last initial", text: $initial)
                TextField("Teacher email", text: $email).keyboardType(.emailAddress).textInputAutocapitalization(.never).autocorrectionDisabled()
                Button("Invite teacher") { confirm = true }
                    .disabled(busy || first.isEmpty || initial.count != 1 || email.isEmpty)
            }
            if !status.isEmpty { Text(status) }
            Section("Teachers with access") {
                ForEach(teachers, id: \.self) { address in
                    Button("Remove " + address, role: .destructive) {
                        Task { await refresh("revoke-teacher", ["teacherEmail":address]) }
                    }.disabled(busy)
                }
            }
        }.navigationTitle("Teacher sharing")
        .task { await refresh() }
        .confirmationDialog("Share with \(email)?", isPresented: $confirm, titleVisibility: .visible) {
            Button("Send invitation") {
                Task { await refresh("share-teacher", ["firstName":first,"lastInitial":initial,"teacherEmail":email]) }
            }
        }
    }
    private func refresh(_ path: String = "", _ fields: [String:String] = [:]) async {
        guard !busy else { return }
        busy = true
        defer { busy = false }
        do {
            if !path.isEmpty {
                _ = try await store.teacherRequest(path, fields: fields)
                email = ""
                status = "Sharing updated."
            }
            let result = try await store.teacherRequest("student-shares")
            teachers = try JSONDecoder().decode(Reply.self, from: result).shares.map(\.email)
        } catch { status = error.localizedDescription }
    }
}
