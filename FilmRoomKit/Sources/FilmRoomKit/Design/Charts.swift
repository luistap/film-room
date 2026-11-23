import SwiftUI

// The charts behind the Player case and round 18's pages: a week's step chart (game line,
// props), the field ("where his targets go"), the routes quadrant ("where he wins") and
// "How they score". `forLineup` follows the color rule: a number good for the player in
// your lineup is green.

// MARK: - A week's step chart

public struct StepSeries {
    public var points: [(Date, Double)]
    public var color: Color
    public var dashed = false
    public var width: CGFloat = 2.2
    /// Ring every point: each is a real snapshot.
    public var rings = false
    public var label: String?
    /// Put the label above the line's right end (reference lines) instead of at its start.
    public var labelAtEnd = false

    public init(_ points: [(Date, Double)], color: Color, dashed: Bool = false, width: CGFloat = 2.2, rings: Bool = false,
                label: String? = nil, labelAtEnd: Bool = false) {
        self.points = points
        self.color = color
        self.dashed = dashed
        self.width = width
        self.rings = rings
        self.label = label
        self.labelAtEnd = labelAtEnd
    }
}

public struct StepChart: View {
    let series: [StepSeries]
    let start: Date, end: Date
    let lock: Date?, now: Date?
    let events: [(Date, String)]
    var height: CGFloat = 132
    var axis = true

    public init(_ series: [StepSeries], start: Date, end: Date, lock: Date? = nil, now: Date? = nil,
                events: [(Date, String)] = [], height: CGFloat = 132, axis: Bool = true) {
        self.series = series
        self.start = start
        self.end = end
        self.lock = lock
        self.now = now
        self.events = events
        self.height = height
        self.axis = axis
    }

    public var body: some View {
        Canvas { ctx, size in
            let left: CGFloat = 34, right = size.width - 4, top: CGFloat = 18
            let bottom = size.height - (axis ? 22 : 6) - (events.isEmpty ? 0 : 16)
            let all = series.flatMap { $0.points.map(\.1) }
            guard let lo0 = all.min(), let hi0 = all.max() else { return }
            let pad = max(0.5, (hi0 - lo0) * 0.25)
            let lo = lo0 - pad, hi = hi0 + pad
            let span = end.timeIntervalSince(start)
            let x = { (t: Date) in left + CGFloat(t.timeIntervalSince(start) / span) * (right - left) }
            let y = { (v: Double) in bottom - CGFloat((v - lo) / (hi - lo)) * (bottom - top) }

            if let now, now < end {
                ctx.fill(Path(CGRect(x: x(now), y: top - 14, width: right - x(now), height: bottom - top + 14)), with: .color(.white.opacity(0.035)))
            }
            if axis {
                var d = CT.weekStart(before: start)
                while d < end {
                    // centered on the part of the day the chart shows (kickoff day is cut short)
                    let a = max(d, start), b = min(d.addingTimeInterval(86_400), end)
                    if b.timeIntervalSince(a) > 3 * 3600 {
                        let mid = a.addingTimeInterval(b.timeIntervalSince(a) / 2)
                        ctx.draw(Text(CT.day(d)).font(FR.mono(9.5)).foregroundStyle(FR.muted), at: CGPoint(x: x(mid), y: size.height - 8))
                    }
                    d = d.addingTimeInterval(86_400)
                }
            }
            if let lock {
                ctx.stroke(Path { $0.move(to: CGPoint(x: x(lock), y: top - 14)); $0.addLine(to: CGPoint(x: x(lock), y: bottom)) }, with: .color(FR.ink.opacity(0.7)), lineWidth: 1.2)
                ctx.draw(Text("Lock \(CT.clock(lock))".uppercased()).font(FR.mono(9, bold: true)).foregroundStyle(FR.ink), at: CGPoint(x: x(lock) - 4, y: top - 8), anchor: .trailing)
            }
            for s in series where !s.points.isEmpty {
                var path = Path()
                let stop = min(now ?? end, end)
                for (i, (t, v)) in s.points.enumerated() {
                    let p = CGPoint(x: x(t), y: y(v))
                    if i == 0 { path.move(to: p) } else { path.addLine(to: CGPoint(x: p.x, y: path.currentPoint!.y)); path.addLine(to: p) }
                }
                if let last = s.points.last, stop > last.0 { path.addLine(to: CGPoint(x: x(stop), y: y(last.1))) }
                ctx.stroke(path, with: .color(s.color), style: StrokeStyle(lineWidth: s.width, lineCap: .round, lineJoin: .round, dash: s.dashed ? [4, 3] : []))
                if s.rings {
                    for (t, v) in s.points {
                        let r = CGRect(x: x(t) - 3.5, y: y(v) - 3.5, width: 7, height: 7)
                        ctx.fill(Path(ellipseIn: r), with: .color(FR.bg))
                        ctx.stroke(Path(ellipseIn: r), with: .color(s.color), lineWidth: 1.4)
                    }
                }
                if let label = s.label, let first = s.points.first {
                    if s.labelAtEnd, let last = s.points.last {
                        ctx.draw(Text(label).font(FR.mono(9.5, bold: true)).foregroundStyle(s.color), at: CGPoint(x: x(last.0) - 4, y: y(last.1) - 8), anchor: .trailing)
                    } else {
                        ctx.draw(Text(label).font(FR.mono(10, bold: true)).foregroundStyle(s.color), at: CGPoint(x: left - 6, y: y(first.1)), anchor: .trailing)
                    }
                }
            }
            for (t, n) in events where t >= start && t <= end {
                let c = CGPoint(x: x(t), y: bottom + 12)
                ctx.stroke(Path(ellipseIn: CGRect(x: c.x - 7, y: c.y - 7, width: 14, height: 14)), with: .color(FR.orange), lineWidth: 1.3)
                ctx.draw(Text(n).font(FR.mono(9, bold: true)).foregroundStyle(FR.orange), at: c)
            }
        }
        .frame(height: height)
        .accessibilityHidden(true)
    }
}

// MARK: - The field: where his targets go (round 16 row 1 B, round 18 A)

public struct FieldChart: View {
    let player: Player
    let detail: MatchupDetail
    let forLineup: Bool

    public init(player: Player, detail: MatchupDetail, forLineup: Bool) {
        self.player = player
        self.detail = detail
        self.forLineup = forLineup
    }

    static let w: CGFloat = 394, h: CGFloat = 372
    static let L: CGFloat = 34, R: CGFloat = 380, top: CGFloat = 52, los: CGFloat = 300, mid: CGFloat = 176

    func diff(_ c: MatchupDetail.Cell) -> Double { c.defensePerTarget.map { $0 - c.leaguePerTarget } ?? 0 }
    func color(_ d: Double) -> Color { abs(d) < 0.1 ? FR.chalk : FR.signal(forLineup ? d : -d) }

    func cellRect(_ i: Int) -> CGRect {
        let cw = (Self.R - Self.L) / 3
        let x0 = Self.L + CGFloat(i % 3) * cw
        let (y0, y1) = i < 3 ? (Self.top, Self.mid) : (Self.mid, Self.los)
        return CGRect(x: x0, y: y0, width: cw, height: y1 - y0)
    }

    public var body: some View {
        let cells = detail.field
        let busiest = cells.indices.max { cells[$0].sharePct < cells[$1].sharePct } ?? 4
        let d = diff(cells[busiest])
        let verdict = d > 0.1 ? "\(detail.opponent) is soft there" : d < -0.1 ? "\(detail.opponent) is tough there" : "\(detail.opponent) is average there"
        let leftSide = busiest % 3 == 0
        ChalkPanel {
            ZStack(alignment: .topLeading) {
                Canvas { ctx, _ in
                    for (i, c) in cells.enumerated() {
                        let r = cellRect(i), col = color(diff(c))
                        if abs(diff(c)) >= 0.1 { ctx.fill(Path(r.insetBy(dx: 2, dy: 2)), with: .color(col.opacity(0.1))) }
                        var rng = SeededRandom(17 + i * 7 + player.id.count * 31)
                        for _ in 0..<c.targets {
                            let p = CGPoint(x: r.minX + 12 + rng.next() * (r.width - 24), y: r.minY + 40 + rng.next() * (r.height - 52))
                            ctx.fill(Path(ellipseIn: CGRect(x: p.x - 3.1, y: p.y - 3.1, width: 6.2, height: 6.2)), with: .color(FR.chalk.opacity(0.85)))
                        }
                    }
                    let cw = (Self.R - Self.L) / 3
                    let lines = [
                        Rough.line(from: CGPoint(x: Self.L, y: Self.los), to: CGPoint(x: Self.R, y: Self.los), seed: 3, roughness: 0.7),
                        Rough.line(from: CGPoint(x: Self.L, y: Self.mid), to: CGPoint(x: Self.R, y: Self.mid), seed: 4, roughness: 0.9),
                        Rough.line(from: CGPoint(x: Self.L + cw, y: Self.top), to: CGPoint(x: Self.L + cw, y: Self.los), seed: 5, roughness: 0.9),
                        Rough.line(from: CGPoint(x: Self.L + 2 * cw, y: Self.top), to: CGPoint(x: Self.L + 2 * cw, y: Self.los), seed: 6, roughness: 0.9),
                    ]
                    for l in lines { ctx.stroke(l, with: .color(FR.chalk.opacity(0.5)), lineWidth: 1.6) }
                    ctx.stroke(Rough.ellipse(in: CGRect(x: Self.L + 1.5 * cw - 18, y: Self.los + 8, width: 36, height: 36), seed: 9), with: .color(FR.chalk.opacity(0.8)), lineWidth: 2)
                    // the arrow from the note to the cell he lives in
                    let r = cellRect(busiest)
                    let s = CGPoint(x: leftSide ? Self.L + 58 : 284, y: Self.los + 10)
                    let e = CGPoint(x: r.midX + (leftSide ? 14 : -4), y: busiest < 3 ? Self.mid - 16 : Self.los - 16)
                    var arrow = Path()
                    arrow.move(to: s)
                    arrow.addQuadCurve(to: e, control: CGPoint(x: (s.x + e.x) / 2 + (leftSide ? 10 : -10), y: (s.y + e.y) / 2 + 6))
                    ctx.stroke(arrow, with: .color(FR.chalk.opacity(0.9)), style: StrokeStyle(lineWidth: 2, lineCap: .round))
                    ctx.stroke(Rough.arrowHead(at: e, angle: atan2(e.y - s.y, e.x - s.x), size: 9), with: .color(FR.chalk.opacity(0.9)), style: StrokeStyle(lineWidth: 2, lineCap: .round))
                }
                ChalkHead("Where his targets go").offset(x: 14, y: 10)
                Text("\(player.shortName) · vs \(detail.opponent)").font(FR.hand(17)).foregroundStyle(FR.chalkMuted)
                    .frame(width: Self.w - 14, alignment: .trailing).offset(y: 16)
                Text("deep").font(FR.hand(18)).foregroundStyle(FR.chalkMuted).rotationEffect(.degrees(-90)).position(x: 16, y: (Self.top + Self.mid) / 2)
                Text("short").font(FR.hand(18)).foregroundStyle(FR.chalkMuted).rotationEffect(.degrees(-90)).position(x: 16, y: (Self.mid + Self.los) / 2)
                ForEach(Array(cells.enumerated()), id: \.offset) { i, c in
                    let r = cellRect(i)
                    Text(String.signed(diff(c), 2).replacingOccurrences(of: "0.", with: "."))
                        .font(FR.hand(24)).foregroundStyle(color(diff(c))).position(x: r.minX + 30, y: r.minY + 18)
                    Text("\(c.targets)").font(FR.hand(17)).foregroundStyle(FR.chalkMuted).position(x: r.maxX - 16, y: r.minY + 18)
                }
                Text("QB").font(FR.hand(15)).foregroundStyle(FR.chalkMuted).position(x: Self.L + 1.5 * (Self.R - Self.L) / 3, y: Self.los + 26)
                Text("he lives here,\n\(verdict)").font(FR.hand(18)).foregroundStyle(FR.chalk).lineSpacing(-4)
                    .fixedSize().position(x: leftSide ? Self.L + 62 : 336, y: Self.los + 42)
                VStack(alignment: leftSide ? .trailing : .leading, spacing: 0) {
                    Text("● one target")
                    Text("number: a target vs lg")
                    Text("corner: his targets")
                }
                .font(FR.hand(15)).foregroundStyle(FR.chalkMuted).fixedSize()
                .frame(width: 150, alignment: leftSide ? .trailing : .leading)
                .position(x: leftSide ? Self.R - 75 : Self.L + 75, y: Self.los + 38)
            }
            .frame(width: Self.w, height: Self.h, alignment: .topLeading)
        }
        .frame(width: Self.w, height: Self.h)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Where \(player.shortName)'s targets go: \(Int(cells[busiest].sharePct)) percent \(cells[busiest].depth.rawValue) \(cells[busiest].side.rawValue), where \(verdict)")
    }
}

/// A chalk heading with a rough underline.
public struct ChalkHead: View {
    let text: String
    public init(_ text: String) { self.text = text }
    public var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(text).font(FR.hand(24)).foregroundStyle(FR.chalk)
            ChalkStroke(Rough.line(from: CGPoint(x: 2, y: 4), to: CGPoint(x: CGFloat(text.count) * 9.5, y: 3), seed: text.count, roughness: 0.9), width: 2, opacity: 0.55)
                .frame(height: 8)
        }
        .fixedSize()
    }
}

// MARK: - Where he wins: his routes against what the defense gave up

public struct RouteQuadrant: View {
    let routes: [MatchupDetail.Route]
    let opponent: String
    let forLineup: Bool

    public init(routes: [MatchupDetail.Route], opponent: String, forLineup: Bool) {
        self.routes = routes
        self.opponent = opponent
        self.forLineup = forLineup
    }

    func diff(_ r: MatchupDetail.Route) -> Double { r.defensePerTarget.map { $0 - r.leaguePerTarget } ?? 0 }

    public var body: some View {
        Canvas { ctx, size in
            let x0: CGFloat = 36, x1 = size.width - 10, y0: CGFloat = 24, y1 = size.height - 54
            let xmax = max(20, ceil((routes.map(\.sharePct).max() ?? 20) / 5) * 5)
            let X = { (v: Double) in x0 + CGFloat(min(v, xmax) / xmax) * (x1 - x0) }
            let Y = { (v: Double) in y0 + CGFloat((1 - max(-1, min(1, v))) / 2) * (y1 - y0) }
            let up = FR.signal(forLineup ? 1 : -1), down = FR.signal(forLineup ? -1 : 1)
            ctx.fill(Path(CGRect(x: X(xmax / 2), y: y0, width: x1 - X(xmax / 2), height: Y(0) - y0)), with: .color(up.opacity(0.07)))
            ctx.fill(Path(CGRect(x: X(xmax / 2), y: Y(0), width: x1 - X(xmax / 2), height: y1 - Y(0))), with: .color(down.opacity(0.07)))
            ctx.stroke(Path { $0.move(to: CGPoint(x: x0, y: Y(0))); $0.addLine(to: CGPoint(x: x1, y: Y(0))) }, with: .color(.white.opacity(0.35)), lineWidth: 1)
            ctx.stroke(Path { $0.move(to: CGPoint(x: X(xmax / 2), y: y0)); $0.addLine(to: CGPoint(x: X(xmax / 2), y: y1)) }, with: .color(.white.opacity(0.18)), style: StrokeStyle(lineWidth: 1, dash: [3, 3]))
            ctx.stroke(Path { $0.move(to: CGPoint(x: x0, y: y1)); $0.addLine(to: CGPoint(x: x1, y: y1)) }, with: .color(.white.opacity(0.18)), lineWidth: 1)
            for i in stride(from: 0.0, through: xmax, by: 5) {
                ctx.draw(Text("\(Int(i))%").font(FR.mono(10)).foregroundStyle(FR.muted), at: CGPoint(x: X(i), y: y1 + 14))
            }
            for v in [1.0, 0.5, 0, -0.5, -1] {
                ctx.draw(Text(v == 0 ? "0" : String.signed(v)).font(FR.mono(10)).foregroundStyle(FR.muted), at: CGPoint(x: x0 - 6, y: Y(v)), anchor: .trailing)
            }
            ctx.draw(Text("his share of targets →").font(FR.mono(10)).foregroundStyle(FR.sub), at: CGPoint(x: x1, y: y1 + 30), anchor: .trailing)
            ctx.draw(Text("▲ he runs it, \(opponent) gives it up").font(FR.mono(10.5)).foregroundStyle(up), at: CGPoint(x: x1, y: y0 - 10), anchor: .trailing)
            ctx.draw(Text("▼ he runs it, \(opponent) takes it away").font(FR.mono(10.5)).foregroundStyle(down), at: CGPoint(x: x0, y: y1 + 46), anchor: .leading)
            for r in routes where r.targets > 0 {
                let d = diff(r), c = CGPoint(x: X(r.sharePct), y: Y(d)), rad = 3 + sqrt(Double(r.defenseTargets)) / 1.7
                let col = abs(d) < 0.1 ? FR.ink : FR.signal(forLineup ? d : -d)
                let dot = Path(ellipseIn: CGRect(x: c.x - rad, y: c.y - rad, width: rad * 2, height: rad * 2))
                ctx.fill(dot, with: .color(abs(d) < 0.1 ? FR.ink.opacity(0.35) : col.opacity(0.45)))
                ctx.stroke(dot, with: .color(col), lineWidth: 1.4)
                let name = r.route + (abs(d) > 1 ? (d > 0 ? " ↑" : " ↓") : "")
                let flip = c.x + rad + 6 + CGFloat(name.count) * 6.6 > x1 + 8
                ctx.draw(Text(name).font(FR.mono(10.5)).foregroundStyle(FR.ink),
                         at: CGPoint(x: flip ? c.x - rad - 4 : c.x + rad + 4, y: c.y), anchor: flip ? .trailing : .leading)
            }
        }
        .frame(height: 330)
        .accessibilityLabel("Routes: his share of targets against what \(opponent) gave up on each")
    }
}

// MARK: - How they score (round 9, from the case as film)

public struct HowTheyScore: View {
    public struct Row {
        let player: Player
        let grayed: Bool
        public init(_ player: Player, grayed: Bool) {
            self.player = player
            self.grayed = grayed
        }
    }
    let rows: [Row]
    let season: Int
    public init(_ rows: [Row], season: Int) {
        self.rows = rows
        self.season = season
    }

    public var body: some View {
        ChalkPanel {
            VStack(alignment: .leading, spacing: 14) {
                ChalkHead("How they score · \(season)")
                ForEach(Array(rows.enumerated()), id: \.offset) { _, row in strip(row) }
                HStack {
                    ForEach([0, 10, 20, 30], id: \.self) { v in
                        Text("\(v)").font(FR.hand(15)).foregroundStyle(FR.chalkMuted)
                        if v < 30 { Spacer() }
                    }
                }
                .padding(.leading, 78)
            }
            .padding(14)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("How they score: every game this season, with this week's ESPN projection")
    }

    func strip(_ row: Row) -> some View {
        let games = (row.player.season ?? []).compactMap(\.points)
        let proj = row.player.projection.espn ?? 0
        let over = games.filter { $0 > proj }.count
        return HStack(alignment: .center, spacing: 8) {
            Text(row.player.shortName).font(FR.hand(19)).foregroundStyle(row.grayed ? FR.chalkMuted : FR.chalk).frame(width: 70, alignment: .leading)
            VStack(alignment: .trailing, spacing: 2) {
                Canvas { ctx, size in
                    let x = { (v: Double) in CGFloat(min(v, 30) / 30) * size.width }
                    let mid = size.height - 15
                    ctx.stroke(Rough.line(from: CGPoint(x: 0, y: mid), to: CGPoint(x: size.width, y: mid), seed: row.player.id.count), with: .color(FR.chalk.opacity(0.3)), lineWidth: 1.2)
                    var rng = SeededRandom(row.player.id.count * 13)
                    for g in games {
                        let c = CGPoint(x: x(g), y: mid + rng.jitter() * 4)
                        ctx.fill(Path(ellipseIn: CGRect(x: c.x - 4, y: c.y - 4, width: 8, height: 8)), with: .color((row.grayed ? FR.chalkMuted : FR.chalk).opacity(0.85)))
                    }
                    ctx.stroke(Path { $0.move(to: CGPoint(x: x(proj), y: mid - 13)); $0.addLine(to: CGPoint(x: x(proj), y: mid + 13)) }, with: .color(FR.chalk), lineWidth: 2.2)
                    ctx.draw(Text("ESPN \(String(format: "%.1f", proj))").font(FR.hand(14)).foregroundStyle(FR.chalkMuted), at: CGPoint(x: min(max(x(proj), 30), size.width - 30), y: 7))
                }
                .frame(height: 46)
                Text("\(over) of \(games.count) over \(String(format: "%.1f", proj))").font(FR.hand(15)).foregroundStyle(FR.chalkMuted)
            }
        }
        .padding(.top, 10)
    }
}
