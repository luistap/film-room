import SwiftUI

// This Week's parts, as round 7 drew them (with round 15's rail): the scoreboard bar, the
// projected margin under the marker, the season strip, a clip, and the lineup on the board.

// MARK: - Scoreboard bar

public struct ScoreBar: View {
    let me: Team?, them: Team?
    let mine: Double, theirs: Double
    let live: Bool

    public init(me: Team?, them: Team?, mine: Double, theirs: Double, live: Bool) {
        self.me = me
        self.them = them
        self.mine = mine
        self.theirs = theirs
        self.live = live
    }

    public var body: some View {
        HStack(spacing: 0) {
            HStack(spacing: 8) {
                TeamMark(me, size: 32)
                Text(me?.abbrev.uppercased() ?? "").font(FR.cond(24, .bold)).foregroundStyle(FR.ink)
                Spacer(minLength: 4)
                Text(String(format: "%.1f", mine)).font(FR.cond(30, .bold)).foregroundStyle(FR.ink)
            }
            .padding(.leading, 10).padding(.trailing, 10)
            .frame(maxHeight: .infinity)
            .overlay(alignment: .leading) { FR.you.frame(width: 4) }
            Text(live ? "Live" : "Proj").monoLabel().padding(.horizontal, 4)
            HStack(spacing: 8) {
                Text(String(format: "%.1f", theirs)).font(FR.cond(30, .bold)).foregroundStyle(FR.sub)
                Spacer(minLength: 4)
                Text(them?.abbrev.uppercased() ?? "").font(FR.cond(24, .bold)).foregroundStyle(FR.sub)
                TeamMark(them, size: 32)
            }
            .padding(.leading, 10).padding(.trailing, 10)
        }
        .frame(height: 52)
        .background(PanelBackground(radius: 10))
        .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(me?.name ?? "You") \(String(format: "%.1f", mine)), \(them?.name ?? "them") \(String(format: "%.1f", theirs)), \(live ? "live" : "projected")")
    }
}

// MARK: - Projected margin, under the marker

public struct MarginHeadline: View {
    let margin: Double
    let note: String?
    public init(margin: Double, note: String?) {
        self.margin = margin
        self.note = note
    }

    public var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Projected margin").monoLabel().padding(.leading, 4)
            ZStack(alignment: .topLeading) {
                Text(String(format: "%+.1f", margin))
                    .font(FR.cond(96, .heavy)).tracking(-1)
                    .foregroundStyle(FR.ink)
                    .fixedSize()
                    .background(GeometryReader { g in
                        // round 7: a loop about 92 pt tall around the figures, wider than the number
                        MarkerStroke(markerLoop(around: CGRect(x: -10, y: g.size.height * 0.53 - 44, width: g.size.width + 18, height: 88)))
                    })
                if let note {
                    Text(note)
                        .font(FR.marker(19)).foregroundStyle(.white)
                        .rotationEffect(.degrees(-4))
                        .frame(width: 130, alignment: .leading)
                        .offset(x: 256, y: 30)
                }
            }
            .frame(height: 104, alignment: .topLeading)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Projected margin \(String(format: "%+.1f", margin))\(note.map { ", \($0)" } ?? "")")
    }
}

// MARK: - Season strip (the scrubber)

public struct SeasonStrip: View {
    let results: [WeekResult]
    let week: Int
    let projected: Double
    let regular: Int, playoffs: Int
    let record: String, span: String

    public init(results: [WeekResult], week: Int, projected: Double, regular: Int, playoffs: Int, record: String, span: String) {
        self.results = results
        self.week = week
        self.projected = projected
        self.regular = regular
        self.playoffs = playoffs
        self.record = record
        self.span = span
    }

    public var body: some View {
        VStack(spacing: 6) {
            HStack {
                Text("Season · \(record)").monoLabel()
                Spacer()
                Text(span).monoLabel(color: FR.ink)
            }
            Canvas { ctx, size in
                let n = regular + playoffs, sw = size.width / CGFloat(n), mid: CGFloat = 26, hmax: CGFloat = 24
                let biggest = max(30, results.map { abs($0.margin) }.max() ?? 30)
                ctx.fill(Path(CGRect(x: CGFloat(regular) * sw, y: 4, width: CGFloat(playoffs) * sw, height: 46)), with: .color(.white.opacity(0.03)))
                ctx.stroke(Path { $0.move(to: CGPoint(x: 0, y: mid)); $0.addLine(to: CGPoint(x: size.width, y: mid)) }, with: .color(FR.line), lineWidth: 1)
                for r in results {
                    let h = max(3, CGFloat(abs(r.margin) / biggest) * hmax)
                    let x = CGFloat(r.week - 1) * sw + 4
                    let rect = CGRect(x: x, y: r.margin > 0 ? mid - h : mid, width: sw - 8, height: h)
                    let col = r.margin > 0 ? (r.margin < 7 ? FR.green.opacity(0.55) : FR.green) : FR.red
                    ctx.fill(Path(roundedRect: rect, cornerRadius: 1.5), with: .color(col))
                }
                let ph = max(3, CGFloat(abs(projected) / biggest) * hmax)
                let px = CGFloat(week - 1) * sw + 4
                ctx.stroke(Path(roundedRect: CGRect(x: px, y: projected > 0 ? mid - ph : mid, width: sw - 8, height: ph), cornerRadius: 1.5),
                           with: .color(projected >= 0 ? FR.green : FR.red), style: StrokeStyle(lineWidth: 1.2, dash: [2, 2]))
                let head = CGFloat(week - 1) * sw + sw / 2
                ctx.stroke(Path { $0.move(to: CGPoint(x: head, y: 2)); $0.addLine(to: CGPoint(x: head, y: 52)) }, with: .color(FR.ink), lineWidth: 1.5)
                ctx.fill(Path { $0.move(to: CGPoint(x: head - 5, y: 0)); $0.addLine(to: CGPoint(x: head + 5, y: 0)); $0.addLine(to: CGPoint(x: head, y: 6)); $0.closeSubpath() }, with: .color(FR.ink))
                for i in 0..<n {
                    let label = i < regular ? "\(i + 1)" : "P\(i - regular + 1)"
                    let col = i == week - 1 ? FR.ink : (i >= regular ? FR.faint : FR.muted)
                    ctx.draw(Text(label).font(FR.mono(8.5)).foregroundStyle(col), at: CGPoint(x: CGFloat(i) * sw + sw / 2, y: 62))
                }
            }
            .frame(height: 68)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Season \(record). \(span).")
    }
}

// MARK: - A clip

public struct ClipCard: View {
    let call: Call
    let index: Int
    let payload: WeekPayload

    public init(_ call: Call, index: Int, in payload: WeekPayload) {
        self.call = call
        self.index = index
        self.payload = payload
    }

    var first: Player? { payload.players[call.players[0]] }
    var other: Player? { call.players.count > 1 ? payload.players[call.players[1]] : nil }
    var featured: Player? { call.pick.flatMap { payload.players[$0] } ?? first }
    var grayed: Player? { call.pick == nil ? other : (call.pick == first?.id ? other : first) }

    public var body: some View {
        ZStack(alignment: .topLeading) {
            PanelBackground()
            stills
            VStack(alignment: .leading, spacing: 3) {
                Text(call.label(index: index, in: payload)).monoLabel()
                Text(call.title(in: payload).uppercased())
                    .font(FR.cond(25, .bold)).tracking(0.2).foregroundStyle(FR.ink)
                    .lineLimit(1).minimumScaleFactor(0.8)
                Text(call.summary).font(.system(size: 12.5)).foregroundStyle(FR.sub).lineLimit(1)
                trend.padding(.top, 8)
                Spacer(minLength: 0)
                chips
            }
            .padding(.leading, 28).padding(.top, 11).padding(.bottom, 10).padding(.trailing, 14)
            StateRail(call.state).frame(maxHeight: .infinity)
        }
        .frame(height: 130)
        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
        .contentShape(RoundedRectangle(cornerRadius: 12))
        .accessibilityElement(children: .combine)
    }

    var stills: some View {
        HStack(spacing: 0) {
            Spacer()
            ZStack(alignment: .bottomTrailing) {
                if let grayed {
                    Still(grayed.headshot, gray: true).frame(width: 86, height: 80).clipped()
                        .frame(maxWidth: .infinity, alignment: .bottomLeading)
                }
                if let featured {
                    Still(featured.headshot).frame(width: grayed == nil ? 170 : 110, height: grayed == nil ? 124 : 104).clipped()
                        .offset(x: grayed == nil ? 0 : 6)
                }
            }
            .frame(width: 170, height: 130, alignment: .bottomTrailing)
            .overlay(LinearGradient(stops: [.init(color: FR.panel, location: 0), .init(color: FR.panel.opacity(0.6), location: 0.35), .init(color: FR.panel.opacity(0), location: 0.7)], startPoint: .leading, endPoint: .trailing))
        }
    }

    @ViewBuilder var trend: some View {
        let a = payload.lastFive(call.players[0])
        HStack(spacing: 8) {
            ZStack {
                if let other { TrendLine(payload.lastFive(other.id), projection: other.projection.espn, color: FR.muted) .opacity(0.8) }
                TrendLine(a, projection: first?.projection.espn)
            }
            Text(trendText(a)).font(FR.mono(10)).tracking(0.8).foregroundStyle(FR.muted).lineLimit(1)
        }
    }

    func trendText(_ a: [Double?]) -> String {
        func avg(_ v: [Double?]) -> String {
            let x = v.compactMap { $0 }
            return x.isEmpty ? "–" : String(format: "%.1f", x.reduce(0, +) / Double(x.count))
        }
        if let other { return "L5 \(avg(a)) vs \(avg(payload.lastFive(other.id)))" }
        return "L5 avg \(avg(a))"
    }

    @ViewBuilder var chips: some View {
        HStack(spacing: 5) {
            if call.kind == .startSit, let edge = call.edge {
                Chip(call.pick == first?.id ? .strongGreen : .strongRed, String(format: "▲ %.1f", edge))
                let (agree, of) = call.agreeing
                if of > 0 {
                    Pips(agree, of: of).padding(.leading, 4)
                    Text("\(agree) of \(of) agree").font(FR.mono(10)).tracking(0.8).textCase(.uppercase).foregroundStyle(FR.sub)
                }
            } else {
                ForEach(call.leaning.prefix(3), id: \.key) { s in
                    let pts = s.points ?? 0
                    if s.key == "q_tag" {
                        Chip(.headsUp, "Health Q")
                    } else {
                        Chip(pts > 0 ? .green : .red, "\(pts > 0 ? "▲" : "▼") \(s.name)")
                    }
                }
            }
        }
    }
}

// MARK: - The lineup on the board (from Chalk Talk)

public struct ChalkPanel<Content: View>: View {
    let content: Content
    public init(@ViewBuilder _ content: () -> Content) { self.content = content() }
    public var body: some View {
        ZStack(alignment: .topLeading) {
            RadialGradient(colors: FR.slate, center: UnitPoint(x: 0.3, y: 0.15), startRadius: 0, endRadius: 420)
            Canvas { ctx, size in
                var y: CGFloat = 40
                while y < size.height - 6 {
                    ctx.stroke(Path { $0.move(to: CGPoint(x: 8, y: y)); $0.addLine(to: CGPoint(x: size.width - 8, y: y)) }, with: .color(FR.chalk.opacity(0.05)), lineWidth: 1.5)
                    y += 46
                }
            }
            content
        }
        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).stroke(FR.chalk.opacity(0.10), lineWidth: 1))
        .shadow(color: .black.opacity(0.35), radius: 10, y: 6)
    }
}

public struct LineupBoard: View {
    let payload: WeekPayload
    public init(_ payload: WeekPayload) { self.payload = payload }

    static let size = CGSize(width: 394, height: 300)
    static let spots: [Position: [CGPoint]] = [
        .qb: [CGPoint(x: 197, y: 168)],
        .rb: [CGPoint(x: 160, y: 230), CGPoint(x: 236, y: 230), CGPoint(x: 318, y: 192), CGPoint(x: 92, y: 206)],
        .wr: [CGPoint(x: 34, y: 126), CGPoint(x: 358, y: 126), CGPoint(x: 98, y: 140), CGPoint(x: 300, y: 158)],
        .te: [CGPoint(x: 284, y: 126), CGPoint(x: 112, y: 126)],
    ]

    enum Ink { case set, start, headsUp }

    struct Placed: Identifiable {
        let player: Player
        let at: CGPoint
        let ink: Ink
        let tag: (String, Color)?
        var id: String { player.id }
    }

    var placed: [Placed] {
        var used: [Position: Int] = [:]
        let picks = Set(payload.calls.compactMap(\.pick))
        return payload.starters.compactMap { s -> Placed? in
            guard let p = payload.players[s.player], p.position != .k, p.position != .dst,
                  let list = Self.spots[p.position] else { return nil }
            let i = used[p.position, default: 0]
            used[p.position] = i + 1
            guard i < list.count else { return nil }
            let (ink, tag) = Self.inkAndTag(p, picked: picks.contains(p.id))
            return Placed(player: p, at: list[i], ink: ink, tag: tag)
        }
    }

    static func inkAndTag(_ p: Player, picked: Bool) -> (Ink, (String, Color)?) {
        if p.game == nil { return (.headsUp, ("BYE", FR.orange)) }
        switch p.status {
        case .questionable: return (.headsUp, ("Q", FR.orange))
        case .doubtful: return (.headsUp, ("D", FR.orange))
        case .out, .injuredReserve, .suspended: return (.headsUp, ("OUT", FR.orange))
        case .active: return picked ? (.start, ("start", FR.green)) : (.set, nil)
        }
    }

    public var body: some View {
        ChalkPanel {
            ZStack(alignment: .topLeading) {
                Canvas { ctx, _ in
                    for (i, x) in [153.0, 175, 197, 219, 241].enumerated() {
                        ctx.stroke(Rough.ellipse(in: CGRect(x: x - 7.5, y: 118.5, width: 15, height: 15), seed: i + 11, roughness: 1.1), with: .color(FR.chalk.opacity(0.6)), lineWidth: 1.6)
                    }
                    for (i, p) in placed.enumerated() where p.player.position == .wr {
                        let a = CGPoint(x: p.at.x, y: p.at.y - 26)
                        let b = CGPoint(x: p.at.x + (p.at.x < 197 ? 6 : -30) * CGFloat(i % 2 == 0 ? 0.2 : 1), y: 46)
                        ctx.stroke(Rough.line(from: a, to: b, seed: i + 2), with: .color(FR.chalk.opacity(0.42)), lineWidth: 1.6)
                        ctx.stroke(Rough.arrowHead(at: b, angle: atan2(b.y - a.y, b.x - a.x), size: 8), with: .color(FR.chalk.opacity(0.42)), lineWidth: 1.6)
                    }
                }
                Text("\(payload.setCount) of \(payload.starters.count) set")
                    .font(FR.hand(24)).foregroundStyle(FR.chalk)
                    .frame(width: Self.size.width).padding(.top, 10)
                ForEach(placed) { p in ring(p).position(x: p.at.x, y: p.at.y) }
                ForEach(placed) { p in label(p).position(x: p.at.x, y: p.at.y + 34) }
                specials
            }
            .frame(width: Self.size.width, height: Self.size.height)
        }
        .frame(width: Self.size.width, height: Self.size.height)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Your lineup: \(payload.setCount) of \(payload.starters.count) set")
    }

    func ring(_ p: Placed, size: CGFloat = 40) -> some View {
        let color = switch p.ink { case .set: FR.chalk; case .start: FR.green; case .headsUp: FR.orange }
        return ZStack {
            Headshot(p.player.headshot, size: size)
            ChalkStroke(Rough.ellipse(in: CGRect(x: 1, y: 1, width: size + 12, height: size + 12), seed: p.player.id.unicodeScalars.reduce(0) { ($0 &* 31 &+ Int($1.value)) % 9973 }, roughness: 1.3),
                        color: color, width: 2, opacity: 0.9, dash: p.ink == .headsUp ? [4, 3] : [])
                .frame(width: size + 14, height: size + 14)
        }
        .frame(width: size + 14, height: size + 14)
    }

    func label(_ p: Placed) -> some View {
        let name = Text(p.player.shortName).foregroundStyle(FR.chalkSub)
        let tag = Text(p.tag.map { " \($0.0)" } ?? "").foregroundStyle(p.tag?.1 ?? .clear)
        return Text("\(name)\(tag)").font(FR.hand(17)).lineLimit(1).fixedSize()
    }

    var specials: some View {
        let ks = payload.starters.compactMap { payload.players[$0.player] }.filter { $0.position == .k || $0.position == .dst }
        return VStack(alignment: .leading, spacing: 2) {
            HStack(spacing: 2) {
                ForEach(ks, id: \.id) { p in
                    ZStack {
                        Headshot(p.headshot, size: 28)
                        ChalkStroke(Rough.ellipse(in: CGRect(x: 1, y: 1, width: 38, height: 38), seed: 5, roughness: 1.3), width: 1.8, opacity: 0.8)
                            .frame(width: 40, height: 40)
                    }
                    .frame(width: 40, height: 40)
                }
            }
            Text(ks.map { $0.position == .k ? "K" : "D/ST" }.joined(separator: " & ")).font(FR.hand(16)).foregroundStyle(FR.chalkMuted).padding(.leading, 2)
        }
        .offset(x: 12, y: 196)
    }
}

/// The board's legend: set, start or strong, heads-up.
public struct BoardLegend: View {
    public init() {}
    public var body: some View {
        HStack(spacing: 14) {
            item(FR.chalk, false, "Set")
            item(FR.green, false, "Start / strong")
            item(FR.orange, true, "Heads-up")
        }
    }

    func item(_ c: Color, _ dash: Bool, _ t: String) -> some View {
        HStack(spacing: 5) {
            ChalkStroke(Rough.ellipse(in: CGRect(x: 1, y: 1, width: 12, height: 12), seed: 3), color: c, width: 1.6, opacity: 0.95, dash: dash ? [3, 3] : [])
                .frame(width: 14, height: 14)
            Text(t).monoLabel()
        }
    }
}
