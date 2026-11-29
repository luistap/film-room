import SwiftUI

// The kit (round 7, with the round 12 and 15 picks): film surfaces, chips, pips, the trend
// line, the clip's state rail, headshots and team marks.

// MARK: - Film

/// The near-black film base: grain and a soft vignette.
public struct FilmBackground: View {
    public init() {}
    public var body: some View {
        ZStack {
            FR.bg
            Canvas(opaque: false, rendersAsynchronously: true) { ctx, size in
                var rng = SeededRandom(7)
                let n = Int(size.width * size.height / 70)
                for _ in 0..<n {
                    let r = CGRect(x: rng.next() * size.width, y: rng.next() * size.height, width: 1, height: 1)
                    ctx.fill(Path(r), with: .color(.white.opacity(0.03 + rng.next() * 0.05)))
                }
            }
            RadialGradient(colors: [.clear, .black.opacity(0.55)], center: UnitPoint(x: 0.5, y: 0.4), startRadius: 220, endRadius: 620)
        }
        .ignoresSafeArea()
        .allowsHitTesting(false)
    }
}

/// A film-surface card (clips, the scoreboard): panel gray, hairline edge.
public struct PanelBackground: View {
    var radius: CGFloat
    public init(radius: CGFloat = 12) { self.radius = radius }
    public var body: some View {
        RoundedRectangle(cornerRadius: radius, style: .continuous)
            .fill(FR.panel)
            .overlay(RoundedRectangle(cornerRadius: radius, style: .continuous).stroke(FR.panelEdge, lineWidth: 1))
    }
}

// MARK: - Chips and pips

public struct Chip: View {
    public enum Kind: Sendable { case strongGreen, strongRed, green, red, headsUp, neutral }
    let kind: Kind
    let label: String
    public init(_ kind: Kind, _ label: String) {
        self.kind = kind
        self.label = label
    }

    public var body: some View {
        let (fg, bg, bar): (Color, Color, Color?) = switch kind {
        case .strongGreen: (Color(hex: 0x04210E), FR.green, nil)
        case .strongRed: (Color(hex: 0x2B0309), FR.red, nil)
        case .green: (FR.green, FR.green.opacity(0.13), FR.green)
        case .red: (FR.red, FR.red.opacity(0.13), FR.red)
        case .headsUp: (FR.orange, FR.orange.opacity(0.13), FR.orange)
        case .neutral: (FR.muted, .white.opacity(0.06), .white.opacity(0.25))
        }
        Text(label.uppercased())
            .font(FR.cond(15, .bold)).tracking(0.4)
            .foregroundStyle(fg)
            .lineLimit(1)
            .padding(.leading, bar == nil ? 8 : 10).padding(.trailing, 8)
            .frame(height: 22)
            .background(alignment: .leading) {
                ZStack(alignment: .leading) {
                    bg
                    if let bar { bar.frame(width: 3) }
                }
            }
            .clipShape(RoundedRectangle(cornerRadius: 4))
    }
}

/// Conviction: how many signals agree, as filled pips.
public struct Pips: View {
    let filled: Int, of: Int
    public init(_ filled: Int, of: Int) {
        self.filled = filled
        self.of = of
    }
    public var body: some View {
        HStack(spacing: 3) {
            ForEach(0..<of, id: \.self) { i in
                RoundedRectangle(cornerRadius: 2)
                    .fill(i < filled ? FR.ink : .clear)
                    .overlay(RoundedRectangle(cornerRadius: 2).strokeBorder(i < filled ? .clear : .white.opacity(0.35), lineWidth: 1.3))
                    .frame(width: 9, height: 9)
            }
        }
        .accessibilityElement()
        .accessibilityLabel("\(filled) of \(of) signals agree")
    }
}

// MARK: - The trend line

/// Last five weeks of points, dashed to this week's projection; byes and outs are hollow
/// dots on the baseline (DESIGN.md, the kit).
public struct TrendLine: View {
    let values: [Double?]
    let projection: Double?
    var color: Color = FR.ink
    var max: Double = 30

    public init(_ values: [Double?], projection: Double?, color: Color = FR.ink, max: Double = 30) {
        self.values = values
        self.projection = projection
        self.color = color
        self.max = max
    }

    public var body: some View {
        Canvas { ctx, size in
            let n = values.count + (projection == nil ? 0 : 1)
            guard n > 1 else { return }
            let dx = size.width / CGFloat(n - 1), base = size.height - 2
            let y = { (v: Double) in base - CGFloat(min(v, max) / max) * (size.height - 4) }
            ctx.stroke(Path { $0.move(to: CGPoint(x: 0, y: base)); $0.addLine(to: CGPoint(x: size.width, y: base)) }, with: .color(.white.opacity(0.10)), lineWidth: 1)
            var line = Path(), last: CGPoint?
            for (i, v) in values.enumerated() {
                let x = CGFloat(i) * dx
                guard let v else {
                    ctx.stroke(Path(ellipseIn: CGRect(x: x - 1.6, y: base - 1.6, width: 3.2, height: 3.2)), with: .color(FR.muted), lineWidth: 1)
                    continue
                }
                let p = CGPoint(x: x, y: y(v))
                if last == nil { line.move(to: p) } else { line.addLine(to: p) }
                last = p
            }
            ctx.stroke(line, with: .color(color), style: StrokeStyle(lineWidth: 1.6, lineCap: .round, lineJoin: .round))
            if let last, let projection {
                let end = CGPoint(x: CGFloat(n - 1) * dx, y: y(projection))
                ctx.stroke(Path { $0.move(to: last); $0.addLine(to: end) }, with: .color(color.opacity(0.7)), style: StrokeStyle(lineWidth: 1.4, dash: [2, 2.5]))
                ctx.stroke(Path(ellipseIn: CGRect(x: end.x - 2.2, y: end.y - 2.2, width: 4.4, height: 4.4)), with: .color(color), lineWidth: 1.2)
            }
            if let last { ctx.fill(Path(ellipseIn: CGRect(x: last.x - 2.2, y: last.y - 2.2, width: 4.4, height: 4.4)), with: .color(color)) }
        }
        .frame(width: 74, height: 24)
        .accessibilityHidden(true)
    }
}

// MARK: - The clip's state rail (round 15 row 1 B)

public struct StateRail: View {
    let state: Call.State
    public init(_ state: Call.State) { self.state = state }

    var color: Color {
        switch state {
        case .noCall: FR.muted
        case .bye, .questionable: FR.orange
        case .live: FR.ink
        case .final: FR.green
        case .call: FR.sub
        }
    }

    var glyph: String {
        switch state {
        case .noCall: "–"
        case .bye: "B"
        case .questionable: "Q"
        case .live: "●"
        case .final: "✓"
        case .call: "▶\u{FE0E}" // text style, not the emoji
        }
    }

    public var body: some View {
        ZStack(alignment: .topLeading) {
            Group {
                switch state {
                case .noCall:
                    Rectangle().fill(.clear).overlay(
                        Path { p in for y in stride(from: 0, to: 400, by: 9) { p.addRect(CGRect(x: 0, y: y, width: 8, height: 5)) } }
                            .fill(color)
                    ).clipped()
                case .bye:
                    Rectangle().fill(color.opacity(0.25)).overlay(
                        Path { p in for y in stride(from: -10, to: 400, by: 9) { p.move(to: CGPoint(x: 0, y: y + 8)); p.addLine(to: CGPoint(x: 8, y: y)) } }
                            .stroke(color, lineWidth: 3)
                    ).clipped()
                default:
                    Rectangle().fill(color)
                }
            }
            .frame(width: 8)
            Text(glyph)
                .font(.system(size: 10, weight: .heavy))
                .foregroundStyle(Color.black)
                .frame(width: 18, height: 18)
                .background(Circle().fill(color))
                .offset(x: 3, y: 10)
        }
        .frame(width: 22, alignment: .leading)
        .accessibilityHidden(true)
    }
}

// MARK: - Pictures

/// A player's ESPN headshot (gray stand-in while it loads or when there is none).
public struct Headshot: View {
    let url: URL?
    var size: CGFloat
    var gray = false

    public init(_ url: URL?, size: CGFloat, gray: Bool = false) {
        self.url = url
        self.size = size
        self.gray = gray
    }

    public var body: some View {
        AsyncImage(url: url) { phase in
            if let image = phase.image {
                image.resizable().scaledToFill()
            } else {
                Color.white.opacity(0.08)
            }
        }
        .frame(width: size, height: size)
        .clipShape(Circle())
        .grayscale(gray ? 1 : 0)
        .opacity(gray ? 0.8 : 1)
        .accessibilityHidden(true)
    }
}

/// A clip's "still": the headshot cropped wide at the card's right edge.
public struct Still: View {
    let url: URL?
    var gray = false
    public init(_ url: URL?, gray: Bool = false) {
        self.url = url
        self.gray = gray
    }
    public var body: some View {
        AsyncImage(url: url) { phase in
            if let image = phase.image { image.resizable().scaledToFill() } else { Color.clear }
        }
        .grayscale(gray ? 1 : 0)
        .brightness(gray ? -0.05 : 0)
        .opacity(gray ? 0.8 : 1)
        .accessibilityHidden(true)
    }
}

/// A fantasy team's logo, or its monogram when the logo can't be drawn (none, or an SVG,
/// which iOS can't decode from the network).
public struct TeamMark: View {
    let logo: URL?
    let abbrev: String?
    var size: CGFloat
    public init(_ team: Team?, size: CGFloat) {
        self.init(logo: team?.logo, abbrev: team?.abbrev, size: size)
    }

    /// A team not in a week payload yet (the add-a-league preview).
    public init(logo: URL?, abbrev: String?, size: CGFloat) {
        self.logo = logo
        self.abbrev = abbrev
        self.size = size
    }

    public var body: some View {
        let url = logo.flatMap { $0.pathExtension.lowercased() == "svg" ? nil : $0 }
        Group {
            if let url {
                AsyncImage(url: url) { phase in
                    if let image = phase.image { image.resizable().scaledToFill() } else { monogram }
                }
            } else {
                monogram
            }
        }
        .frame(width: size, height: size)
        .clipShape(Circle())
        .accessibilityHidden(true)
    }

    var monogram: some View {
        ZStack {
            Circle().fill(Color(hex: 0x3A3550))
            Text(abbrev ?? "?")
                .font(.system(size: size * 0.34, weight: .heavy))
                .foregroundStyle(Color(hex: 0xD9D3FF))
                .lineLimit(1)
                .minimumScaleFactor(0.5)
                .padding(3)
        }
    }
}
