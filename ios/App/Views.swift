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
