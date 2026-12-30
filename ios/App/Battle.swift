import SwiftUI

private enum BattleInk {
    static let gold = Color(red: 0.96, green: 0.78, blue: 0.39)
    static let cream = Color(red: 1, green: 0.94, blue: 0.78)
    static let mint = Color(red: 0.08, green: 0.88, blue: 0.77)
    static let night = Color(red: 0.025, green: 0.065, blue: 0.15)
}

private struct RuneFrame: Shape {
    var cut: CGFloat = 10
    func path(in r: CGRect) -> Path {
        let c = min(cut, min(r.width, r.height) / 4)
        var p = Path()
        p.move(to: CGPoint(x: c, y: 0))
        p.addLines([CGPoint(x:r.width-c,y:0), CGPoint(x:r.width-c,y:c/2),
                    CGPoint(x:r.width-c/2,y:c/2), CGPoint(x:r.width-c/2,y:c),
                    CGPoint(x:r.width,y:c), CGPoint(x:r.width,y:r.height-c),
                    CGPoint(x:r.width-c/2,y:r.height-c), CGPoint(x:r.width-c/2,y:r.height-c/2),
                    CGPoint(x:r.width-c,y:r.height-c/2), CGPoint(x:r.width-c,y:r.height),
                    CGPoint(x:c,y:r.height), CGPoint(x:c,y:r.height-c/2),
                    CGPoint(x:c/2,y:r.height-c/2), CGPoint(x:c/2,y:r.height-c),
                    CGPoint(x:0,y:r.height-c), CGPoint(x:0,y:c), CGPoint(x:c/2,y:c),
                    CGPoint(x:c/2,y:c/2), CGPoint(x:c,y:c/2)])
        p.closeSubpath()
        return p
    }
}

private struct RunePanel: ViewModifier {
    var accent: Color = BattleInk.gold
    func body(content: Content) -> some View {
        content.background {
            RuneFrame().fill(LinearGradient(colors: [Color(red:0.13,green:0.10,blue:0.25).opacity(0.96),
                                                     BattleInk.night.opacity(0.94)], startPoint:.topLeading,endPoint:.bottomTrailing))
                .overlay { RuneFrame().stroke(accent, lineWidth: 1.5) }
                .overlay { RuneFrame(cut: 8).stroke(accent.opacity(0.25), lineWidth: 1).padding(4) }
        }
    }
}

private struct SpellPress: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.scaleEffect(configuration.isPressed ? 0.97 : 1)
    }
}

private struct SpellGrid: Layout {
    private let gap: CGFloat = 12
    private func rows(width: CGFloat, subviews: Subviews) -> [CGFloat] {
        stride(from: 0, to: subviews.count, by: 2).map { start in
            (start..<min(start + 2, subviews.count)).map {
                subviews[$0].sizeThatFits(ProposedViewSize(width: width, height: nil)).height
            }.max() ?? 76
        }
    }
    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let width = proposal.width ?? 340
        let heights = rows(width: (width - gap) / 2, subviews: subviews)
        return CGSize(width: width, height: heights.reduce(0,+) + CGFloat(max(0, heights.count - 1)) * gap)
    }
    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let width = (bounds.width - gap) / 2
        let heights = rows(width: width, subviews: subviews)
        var y = bounds.minY
        for row in heights.indices {
            for column in 0..<2 {
                let index = row * 2 + column
                guard index < subviews.count else { continue }
                subviews[index].place(at: CGPoint(x: bounds.minX + CGFloat(column) * (width + gap), y: y),
                                     proposal: ProposedViewSize(width: width, height: heights[row]))
            }
            y += heights[row] + gap
        }
    }
}

private struct BattleBackdrop: View {
    var body: some View {
        GeometryReader { g in
            Image("BattleForest").resizable().scaledToFill()
                .frame(width: g.size.width, height: g.size.height).clipped()
        }.ignoresSafeArea().accessibilityHidden(true).allowsHitTesting(false)
    }
}

struct BattleInterlude<Content: View>: View {
    let title: String
    @ViewBuilder var content: () -> Content
    var body: some View {
        ZStack {
            BattleBackdrop()
            Color.black.opacity(0.35).ignoresSafeArea()
            ScrollView {
                VStack(alignment: .leading, spacing: 22) {
                    Text(title.uppercased()).font(.caption.bold()).tracking(2).foregroundStyle(BattleInk.gold)
                    content()
                }.padding(24).frame(maxWidth: 580).modifier(RunePanel()).padding(20)
                    .frame(maxWidth: .infinity)
            }
        }.foregroundStyle(BattleInk.cream).tint(BattleInk.mint)
            .toolbar(.hidden, for: .navigationBar, .tabBar).navigationBarBackButtonHidden()
            .preferredColorScheme(.dark)
    }
}

struct BattleLoot: View {
    let duel: Duel
    @EnvironmentObject private var store: Store
    @Environment(\.accessibilityReduceMotion) private var reduced
    @State private var appeared = false
    var body: some View {
        VStack(spacing: 8) {
            Text(duel.summary).bold()
            Text("+\(duel.earned) coins" + (duel.training > 0 ? " · +\(duel.training) companion XP" : ""))
                .foregroundStyle(BattleInk.gold)
            Text("\(store.progress.records.values.filter { $0.stage == 3 }.count) cards mastered")
        }
        .frame(maxWidth: .infinity).padding(14).modifier(RunePanel(accent: BattleInk.gold))
        .accessibilityElement(children: .combine)
        .scaleEffect(appeared || reduced ? 1 : 0.9)
        .onAppear { withAnimation(reduced ? nil : .spring()) { appeared = true } }
    }
}

private struct FlyingLoot: View {
    let title: String
    @State private var landed = false
    var body: some View {
        Text(title).font(.headline).foregroundStyle(BattleInk.gold)
            .padding(8).background(BattleInk.night, in: Capsule())
            .offset(y: landed ? 0 : 110).opacity(landed ? 0 : 1)
            .onAppear { withAnimation(.easeIn(duration: 0.85)) { landed = true } }
            .allowsHitTesting(false).accessibilityHidden(true)
    }
}

/// A shared, live combat surface. Answer recording stays with the owning round.
struct BattleArena: View {
    let duel: Duel
    let title: String
    let location: String
    let progress: Int
    let goal: Int
    let prompt: String
    let choices: [String]
    let selection: String?
    let answer: String
    let feedback: String
    let nextTitle: String
    var hiddenChoices: [String] = []
    var hintAvailable = false
    var hint: () -> Void = {}
    let choose: (String) -> Void
    let next: () -> Void
    @Binding var paused: Bool
    @EnvironmentObject private var store: Store
    @Environment(\.dismiss) private var dismiss
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.scenePhase) private var phase

    private enum Focus: Hashable { case question, feedback, resume }
    @AccessibilityFocusState private var focus: Focus?
    @Environment(\.accessibilityReduceMotion) private var reduced

    private var resolved: Bool { selection != nil }
    private var wave: Int { max(1, duel.wins + (resolved && duel.health == 0 ? 0 : 1)) }
    private var enemy: Int { (wave - 1) % 4 }
    private var limit: Int { store.progress.guild.owns(.ward) ? 4 : 3 }
    private var guardValue: Int { !resolved && duel.wounds == limit ? limit : limit - duel.wounds }
    private var health: Int { !resolved && duel.health == 0 ? 30 : duel.health }
    private var damageMessage: String {
        guard resolved else { return "Tap an answer to cast" }
        if duel.damage == 0 { return guardValue == 0 ? "Guard broken · Regroup!" : "Counterattack · −1 guard" }
        return (health == 0 ? "Vanquished!" : "Spell hit!") + " · \(duel.damage) damage" + (duel.bounty ? " · +4 coins" : "")
    }

    var body: some View {
        GeometryReader { geometry in
            let wide = geometry.size.width > geometry.size.height
            ZStack {
                BattleBackdrop()
                LinearGradient(colors: [.clear, BattleInk.night.opacity(0.1), BattleInk.night.opacity(0.65)],
                               startPoint: .top, endPoint: .bottom).ignoresSafeArea()
                ScrollViewReader { reader in
                    ScrollView {
                        if wide && typeSize < .xxLarge && geometry.size.width >= 650 {
                            HStack(spacing: 24) {
                                VStack(spacing: 10) { header; meters; question; actors.frame(minHeight: 90); footer }
                                VStack(spacing: 12) { progressLine; spells; response }
                                    .frame(width: geometry.size.width * 0.46)
                            }.padding(.horizontal, 24).padding(.vertical, 8)
                            .frame(minHeight: geometry.size.height)
                        } else {
                            portrait(height: max(1, geometry.size.height - 16))
                                .padding(.horizontal, geometry.size.width < 375 ? 14 : 20).padding(.vertical, 8)
                                .frame(maxWidth: 680).frame(maxWidth: .infinity)
                        }
                    }
                    .onChange(of: resolved) { answered in
                        reader.scrollTo(answered ? "feedback" : "header", anchor: answered ? .bottom : .top)
                        focus = answered ? .feedback : .question
                    }
                }
                .disabled(paused).accessibilityHidden(paused)
                if paused { pauseMenu }
            }
            .frame(width: geometry.size.width, height: geometry.size.height)
        }
        .foregroundStyle(BattleInk.cream)
        .toolbar(.hidden, for: .navigationBar, .tabBar)
        .navigationBarBackButtonHidden()
        .preferredColorScheme(.dark)
        .onChange(of: paused) { value in
            focus = value ? .resume : (resolved ? .feedback : .question)
        }
        .onChange(of: phase) { if $0 != .active { paused = true } }
    }

    private func portrait(height: CGFloat) -> some View {
        VStack(spacing: 10) {
            header
            progressLine
            meters
            Spacer(minLength: 0)
            question
            actors.frame(height: min(150, max(90, height * 0.18)))
                .layoutPriority(-1)
            Spacer(minLength: 0)
            spells
            response
            footer
        }
        .frame(minHeight: height)
    }

    private var header: some View {
        VStack(spacing: 12) {
            if typeSize >= .xxLarge {
                HStack {
                    Button { paused = true } label: { Image(systemName: "chevron.left").font(.system(size:20,weight:.bold)).frame(width:44,height:44).modifier(RunePanel()) }
                        .accessibilityLabel("Leave battle")
                    Spacer()
                    Button { paused = true } label: { Image(systemName: "pause.fill").font(.system(size:20,weight:.bold)).frame(width:44,height:44).modifier(RunePanel()) }
                        .accessibilityLabel("Pause battle")
                }
                Text(title).font(.title2.bold()).multilineTextAlignment(.center).fixedSize(horizontal:false,vertical:true)
            } else { standardHeader }
            let guild = store.progress.guild
            Text("\(guild.coins) coins" + (guild.equippedCompanion.isEmpty ? "" : " · \(guild.companionXp[guild.equippedCompanion] ?? 0) XP"))
                .font(.caption.bold()).foregroundStyle(BattleInk.gold)
                .overlay {
                    if resolved && !reduced && !duel.reward.isEmpty { FlyingLoot(title: duel.reward) }
                }
        }.buttonStyle(.plain).id("header").zIndex(1)
    }

    private var standardHeader: some View {
        HStack(spacing: 12) {
            Button { paused = true } label: {
                Image(systemName: "chevron.left").font(.title3.bold()).frame(width:44,height:44)
                    .modifier(RunePanel())
            }.accessibilityLabel("Leave battle")
            Spacer(minLength: 0)
            Label(title.uppercased(), systemImage: "sparkles").font(.system(.headline, design:.rounded).bold())
                .multilineTextAlignment(.center)
            Spacer(minLength: 0)
            Button { paused = true } label: {
                Image(systemName: "pause.fill").font(.headline).frame(width:44,height:44).modifier(RunePanel())
            }.accessibilityLabel("Pause battle")
        }.buttonStyle(.plain)
    }

    @ViewBuilder private var progressLine: some View {
        if typeSize >= .xxLarge {
            VStack(spacing: 8) {
                Text(location).font(.headline).multilineTextAlignment(.center)
                Text("\(progress) of \(goal)").font(.subheadline.bold())
            }
        } else { standardProgress }
    }

    private var standardProgress: some View {
        HStack(spacing: 8) {
            Text(location).font(.system(.subheadline,design:.rounded).bold()).lineLimit(2)
            Spacer(minLength: 2)
            if goal <= 10 {
                HStack(spacing: 5) {
                    ForEach(0..<max(1,goal), id:\.self) { n in
                        Image(systemName: n < progress ? "diamond.fill" : "diamond")
                            .font(.system(size:10,weight:.bold))
                            .foregroundStyle(n < progress ? BattleInk.mint : Color.purple.opacity(0.75))
                    }
                }.accessibilityHidden(true)
            }
            Text("\(progress) / \(goal)").font(.subheadline.bold()).monospacedDigit()
        }.accessibilityElement(children:.combine).padding(.horizontal, 4)
    }

    private var meters: some View {
        let layout = typeSize >= .xxLarge ? AnyLayout(VStackLayout(spacing:12)) : AnyLayout(HStackLayout(spacing:12))
        return layout {
            meter("Guard \(guardValue) / \(limit)", value:guardValue, total:limit, tint:BattleInk.mint)
            meter(["Bog viper", "Stinger", "Wyrm", "Wisp"][enemy] + " \(health) / 30", value:health,total:30,tint:.pink)
        }
    }

    private func meter(_ label: String, value: Int, total: Int, tint: Color) -> some View {
        VStack(alignment:.leading,spacing:8) {
            Text(label).font(.system(.subheadline,design:.rounded).bold()).lineLimit(2).minimumScaleFactor(0.85)
            GeometryReader { g in
                Capsule().fill(.white.opacity(0.12))
                Capsule().fill(tint).frame(width:g.size.width * CGFloat(max(0,value)) / CGFloat(total))
            }.frame(height:7)
        }.padding(10).frame(maxWidth:.infinity,alignment:.leading).modifier(RunePanel())
            .accessibilityElement(children:.ignore).accessibilityLabel(label)
    }

    private var question: some View {
        VStack(spacing:0) {
            Text(prompt).accessibilityFocused($focus, equals: .question).font(.system(.title3,design:.rounded).bold())
                .multilineTextAlignment(.center).fixedSize(horizontal:false,vertical:true)
                .padding(.horizontal,16).padding(.vertical,12).frame(maxWidth:.infinity)
                .modifier(RunePanel())
            Path { p in
                p.move(to:CGPoint(x:0,y:0)); p.addLine(to:CGPoint(x:14,y:19)); p.addLine(to:CGPoint(x:19,y:0))
            }.fill(Color(red:0.10,green:0.08,blue:0.21))
                .overlay { Path { p in p.move(to:.zero); p.addLine(to:CGPoint(x:14,y:19)); p.addLine(to:CGPoint(x:19,y:0)) }.stroke(BattleInk.gold,lineWidth:1.5) }
                .frame(width:20,height:19).frame(maxWidth:.infinity,alignment:.trailing).padding(.trailing,65)
        }.accessibilityAddTraits(.isHeader)
    }

    private var actors: some View {
        BattleActors(duel:duel,resolved:resolved,paused:paused,enemy:enemy,
                     ember:store.progress.guild.owns(.ember),pet:store.progress.guild.equippedCompanion)
            .id("\(wave)-\(resolved)")
            .accessibilityHidden(true)
    }

    private var spells: some View {
        VStack(spacing:10) {
            HStack {
                Rectangle().frame(height:1).opacity(0.5)
                Text("CHOOSE YOUR SPELL").font(.caption.bold()).tracking(1.5).multilineTextAlignment(.center)
                Rectangle().frame(height:1).opacity(0.5)
            }.foregroundStyle(BattleInk.gold)
            if typeSize >= .xxLarge {
                VStack(spacing:12) { spellChoices }
            } else {
                SpellGrid { spellChoices }
            }
            if hintAvailable {
                Button(action:hint) { Label("Ask the owl",systemImage:"sparkles").font(.subheadline.bold()).padding(10) }
                    .buttonStyle(.plain).modifier(RunePanel())
            }
        }
    }

    private var spellChoices: some View {
        ForEach(Array(choices.enumerated()),id: \.offset) { i, choice in
            spell(choice, index:i)
        }
    }

    private func spell(_ choice: String, index: Int) -> some View {
        let correct = resolved && choice == answer
        let missed = resolved && choice == selection && choice != answer
        let tint = correct ? BattleInk.mint : missed ? Color.pink : BattleInk.gold
        return Button { choose(choice) } label: {
            VStack(spacing:6) {
                Image(systemName: correct ? "checkmark.circle.fill" : missed ? "xmark.circle.fill" : ["leaf.fill","flame.fill","wind","sparkle"][index % 4])
                    .font(.system(size:18,weight:.semibold)).foregroundStyle(tint).accessibilityHidden(true)
                Text(choice).font(.system(.subheadline,design:.rounded).bold())
                    .multilineTextAlignment(.center).fixedSize(horizontal:false,vertical:true)
            }.padding(.horizontal,8).padding(.vertical,10).frame(maxWidth:.infinity,minHeight:76,maxHeight:.infinity)
                .modifier(RunePanel(accent:tint))
                .overlay { if correct { RuneFrame().fill(BattleInk.mint.opacity(0.08)).allowsHitTesting(false) } }
                .opacity(hiddenChoices.contains(choice) ? 0.25 : 1)
                .contentShape(RuneFrame())
        }.buttonStyle(SpellPress()).disabled(resolved || hiddenChoices.contains(choice))
            .accessibilityLabel(choice)
            .accessibilityValue(correct ? "Correct answer" : missed ? "Incorrect answer" : "")
    }

    private var response: some View {
        VStack(spacing:8) {
            Text(damageMessage).font(.subheadline.bold()).foregroundStyle(resolved && duel.damage == 0 ? .pink : BattleInk.gold)
                .multilineTextAlignment(.center).accessibilityLabel(damageMessage)
            if resolved {
                Text(feedback + (duel.reward.isEmpty ? "" : " · " + duel.reward))
                    .font(.caption).multilineTextAlignment(.center)
                    .accessibilityFocused($focus, equals: .feedback)
                Button(action:next) {
                    Label(nextTitle,systemImage:"arrow.right").font(.headline.bold())
                        .padding(.horizontal,24).padding(.vertical,12).frame(minHeight:44)
                        .modifier(RunePanel(accent:BattleInk.mint))
                }.buttonStyle(.plain)
            }
        }.frame(maxWidth:.infinity).accessibilityElement(children:.contain).id("feedback")
    }

    private var footer: some View {
        let layout = typeSize >= .xxLarge ? AnyLayout(VStackLayout(spacing:8)) : AnyLayout(HStackLayout())
        return layout {
            Text(["Moonfen", "Ember Ridge", "Violet Vale", "Spirit Wood"][enemy] + " · Encounter \(wave)")
                .multilineTextAlignment(.center)
            if typeSize < .xxLarge { Spacer() }
            Text("Combo ×\(duel.combo)").monospacedDigit()
        }.font(.caption.bold()).foregroundStyle(BattleInk.mint).padding(.top,4)
    }

    private var pauseMenu: some View {
        ZStack {
            BattleInk.night.opacity(0.92).ignoresSafeArea()
            GeometryReader { size in
                ScrollView {
                    VStack(spacing: 18) {
                        Image(systemName: "moon.stars.fill").font(.largeTitle).foregroundStyle(BattleInk.gold)
                        Text("Battle paused").font(.title.bold())
                        Text("Your next spell can wait.").font(.subheadline)
                        Button("Resume battle") { paused = false }
                            .font(.headline.bold()).padding(16).modifier(RunePanel(accent: BattleInk.mint))
                            .accessibilityFocused($focus, equals: .resume)
                        Button("Leave battle") { dismiss() }.padding(12)
                    }.multilineTextAlignment(.center).padding(20).modifier(RunePanel()).padding(16)
                    .frame(maxWidth: .infinity, minHeight: size.size.height)
                }
            }
        }.accessibilityAddTraits(.isModal)
    }
}

private struct BattleActors: View {
    let duel: Duel
    let resolved, paused: Bool
    let enemy: Int
    let ember: Bool
    let pet: String
    @Environment(\.accessibilityReduceMotion) private var reduced
    @State private var start = Date()
    private static let mage = [".......aa....","......aaaa...",".....aaaaaa..","....aaabba...","...aabbbbb...","..abbbbbbbb..",".ccccccccccc.","...addddddd..","...adddeded..","...abddddd...","..aabccccb...","..abbbaabbbc.",".aabbbccba...",".abbbbaabb...","aabbbbbbbbb..","...dd...dd..."]
    private static let inks: [Character: Color] = ["a":.indigo,"b":Color(red:0.7,green:0.46,blue:1),"c":BattleInk.gold,
                                                "d":Color(red:0.12,green:0.07,blue:0.22),"e":BattleInk.mint]
    var body: some View {
        TimelineView(.animation(minimumInterval:1.0/30,paused:reduced || paused)) { tick in
            Canvas { ctx, size in
                let t = reduced || paused ? 2 : max(0,tick.date.timeIntervalSince(start))
                let scale = min(size.width / 340,size.height / 140)
                let x = size.width * 0.22
                let y = size.height * 0.90
                let other = size.width * 0.77
                let hit = resolved && duel.damage > 0
                let impact = resolved ? sin(.pi * min(1,max(0,(t-0.25)/0.4))) : 0
                let bounce = reduced || paused ? 0 : sin(t*3)*2
                func dot(_ x:Double,_ y:Double,_ r:Double,_ color:Color) {
                    ctx.fill(Path(ellipseIn:CGRect(x:x-r,y:y-r,width:r*2,height:r*2)),with:.color(color))
                }
                for center in [x,other] {
                    ctx.fill(Path(ellipseIn:CGRect(x:center-30*scale,y:y-4,width:60*scale,height:10*scale)),with:.color(.black.opacity(0.4)))
                }
                let pixel = 5.3 * scale
                for (row,line) in Self.mage.enumerated() {
                    for (col,c) in line.enumerated() {
                        if let ink = Self.inks[c] {
                            let dx = x-34*scale+Double(col)*pixel + (hit ? 12*impact : -8*impact)
                            ctx.fill(Path(CGRect(x:dx,y:y-16*pixel+Double(row)*pixel+bounce,width:pixel+0.3,height:pixel+0.3)),with:.color(ink))
                        }
                    }
                }
                let orbX = x+42*scale
                let orbY = y-58*scale+bounce
                ctx.fill(Path(CGRect(x:orbX-2*scale,y:orbY,width:4*scale,height:58*scale)),with:.color(BattleInk.gold))
                dot(orbX,orbY,14*scale,(ember ? Color.orange : BattleInk.mint).opacity(0.18))
                dot(orbX,orbY,7*scale,ember ? .orange : BattleInk.mint)
                if duel.health > 0 || !resolved || t < 0.55 {
                    if enemy == 0 {
                        ctx.draw(Image("BattleViper"),in:CGRect(x:other-67*scale,y:y-125*scale+bounce,width:134*scale,height:134*scale))
                    } else {
                        ctx.draw(Text(["🐍","🦂","🐲","👻"][enemy]).font(.system(size:85*scale)),at:CGPoint(x:other,y:y-43*scale+bounce))
                    }
                } else {
                    ctx.draw(Text("✦").font(.system(size:54*scale)).foregroundColor(BattleInk.gold),at:CGPoint(x:other,y:y-45*scale))
                }
                if let companion = ["dragon":"🐉","fox":"🦊","owl":"🦉"][pet] {
                    ctx.draw(Text(companion).font(.system(size:28*scale)),at:CGPoint(x:x-48*scale,y:y-10*scale))
                }
                if resolved && !reduced && !paused && t < 0.8 {
                    for i in 0..<9 {
                        let f = min(1,max(0,(t-Double(i)*0.015)/0.4))
                        let from = hit ? orbX : other
                        let to = hit ? other : x
                        dot(from+(to-from)*f,orbY-20*sin(.pi*f),Double(9-i)*scale,hit ? BattleInk.mint : .pink)
                    }
                    if t > 0.3 {
                        ctx.draw(Text(hit ? "−\(duel.damage)" : "−1 guard").font(.system(size:19*scale,weight:.heavy)).foregroundColor(hit ? BattleInk.gold : .pink),
                                 at:CGPoint(x:hit ? other : x,y:y-115*scale-min(1,t)*18))
                    }
                }
            }
        }
    }
}
