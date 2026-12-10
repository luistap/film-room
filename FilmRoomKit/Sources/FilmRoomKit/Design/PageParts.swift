import SwiftUI

// The parts every full page uses (round 17-18): the header with its back pill, modules
// (glass cards with a tag), stat trios, a signal line, collapsed rows and the note box.

// MARK: - Back (Dec 10, Luis: the design canvas's ideas 2, 5 and 6)

/// Where a full page sits in its stack: the pages before it (the root first), its own
/// crumb, and `pop(k)`, back to level k (0: the root). Set by the stack's owner.
public struct NavTrail {
    public struct Crumb: Sendable, Equatable {
        /// In the trail: "Case".
        public var short: String
        /// In the hold menu: "Player case".
        public var name: String
        public init(_ short: String, name: String? = nil) {
            self.short = short
            self.name = name ?? short
        }
    }

    public var before: [Crumb]
    public var current: String
    public var pop: (Int) -> Void

    public init(before: [Crumb], current: String, pop: @escaping (Int) -> Void) {
        self.before = before
        self.current = current
        self.pop = pop
    }

    /// The levels the trail shows: every one up to three, else the last two after "…".
    public var shownLevels: [Int] { before.count <= 3 ? Array(before.indices) : [before.count - 2, before.count - 1] }
    public var clipped: Bool { before.count > 3 }
}

extension EnvironmentValues {
    @Entry public var navTrail: NavTrail? = nil
}

/// A page's title and where back goes, for the bar it folds into once it scrolls.
public struct PageHeading: Sendable, Equatable {
    public var title: String
    public var back: String
    public init(title: String, back: String) {
        self.title = title
        self.back = back
    }
}

public struct PageHeadingKey: PreferenceKey {
    public static let defaultValue: PageHeading? = nil
    public static func reduce(value: inout PageHeading?, nextValue: () -> PageHeading?) { value = value ?? nextValue() }
}

extension View {
    /// Names the page for its scrolled bar (PageHeader does this itself).
    public func pageHeading(_ title: String, back: String) -> some View {
        preference(key: PageHeadingKey.self, value: PageHeading(title: title, back: back))
    }
}

/// The back button: a glass circle. A tap goes back one page; touch and hold lists the
/// pages before it, as iOS's own back button does.
public struct BackCircle: View {
    let fallback: String
    let glass: Bool
    @Environment(\.dismiss) private var dismiss
    @Environment(\.navTrail) private var trail
    @State private var taps = 0

    /// `fallback` names where back goes when there's no trail (Settings).
    public init(_ fallback: String, glass: Bool = true) {
        self.fallback = fallback
        self.glass = glass
    }

    public var body: some View {
        Group {
            if let trail, !trail.before.isEmpty {
                Menu {
                    ForEach(Array(trail.before.enumerated().reversed()), id: \.offset) { i, crumb in
                        Button { trail.pop(i) } label: {
                            Text(crumb.name)
                            Text("\(trail.before.count - i) back")
                        }
                    }
                } label: { chevron } primaryAction: { back() }
            } else {
                Button(action: back) { chevron }
            }
        }
        .modifier(CircleSurface(glass: glass))
        .sensoryFeedback(.impact(weight: .light), trigger: taps)
        .accessibilityLabel("Back to \(trail?.before.last?.name ?? fallback)")
        .accessibilityHint((trail?.before.count ?? 0) > 1 ? "Touch and hold to go back further" : "")
    }

    func back() {
        taps += 1
        dismiss()
    }

    var chevron: some View {
        Image(systemName: "chevron.left").font(.system(size: 17, weight: .semibold)).foregroundStyle(FR.ink)
            .frame(width: 44, height: 44).contentShape(Circle())
    }
}

private struct CircleSurface: ViewModifier {
    let glass: Bool
    func body(content: Content) -> some View {
        if glass {
            content.glassEffect(.regular.interactive(), in: .circle)
        } else {
            content.background(Circle().fill(Color.white.opacity(0.08)))
        }
    }
}

/// "‹  WEEK / CASE / GAME LINE": the back circle and where you are, in mono labels, this
/// page in ink. Each crumb before it goes back there. Without a trail (Settings), `back` and
/// `current` name the two pages. Replaces the "‹ Case" capsule (Nov 21).
public struct BackPill: View {
    let back: String
    let current: String?
    @Environment(\.navTrail) private var trail
    @Environment(\.dismiss) private var dismiss

    public init(_ back: String, current: String? = nil) {
        self.back = back
        self.current = current
    }

    public var body: some View {
        HStack(spacing: 10) {
            BackCircle(back)
            if let trail {
                HStack(spacing: 0) {
                    if trail.clipped { Text("…").monoLabel(10.5); slash }
                    ForEach(trail.shownLevels, id: \.self) { i in
                        crumb(trail.before[i].short, name: trail.before[i].name) { trail.pop(i) }
                        slash
                    }
                    Text(trail.current).monoLabel(10.5, color: FR.ink)
                }
            } else {
                HStack(spacing: 0) {
                    crumb(back, name: back) { dismiss() }
                    if let current {
                        slash
                        Text(current).monoLabel(10.5, color: FR.ink)
                    }
                }
            }
        }
        .lineLimit(1)
    }

    func crumb(_ text: String, name: String, go: @escaping () -> Void) -> some View {
        Button(action: go) { Text(text).monoLabel(10.5).frame(minHeight: 44).contentShape(Rectangle()) }
            .buttonStyle(.plain)
            .accessibilityLabel("Back to \(name)")
    }

    var slash: some View { Text(" / ").monoLabel(10.5, color: FR.faint).accessibilityHidden(true) }
}

/// The bar a page folds into once it scrolls: back on the left, the page's crumb over its
/// title in the middle, so back never scrolls away. The right-hand action is still open
/// (DESIGN.md, Dec 10), so its place stays empty.
public struct PageBar: View {
    let heading: PageHeading
    let crumb: String?

    public init(heading: PageHeading, crumb: String?) {
        self.heading = heading
        self.crumb = crumb
    }

    public var body: some View {
        HStack(spacing: 8) {
            BackCircle(heading.back, glass: false)
            VStack(spacing: 2) {
                if let crumb { Text(crumb).monoLabel(8.5) }
                Text(heading.title.uppercased()).font(FR.cond(18, .bold)).foregroundStyle(FR.ink)
                    .lineLimit(1).minimumScaleFactor(0.7)
            }
            .frame(maxWidth: .infinity)
            .accessibilityElement(children: .combine)
            Color.clear.frame(width: 44, height: 44)
        }
        .padding(6)
        .glassEffect(.regular, in: .capsule)
    }
}

public struct PageHeader: View {
    let back: String, eyebrow: String, title: String, sub: String?
    public init(back: String, eyebrow: String, title: String, sub: String? = nil) {
        self.back = back
        self.eyebrow = eyebrow
        self.title = title
        self.sub = sub
    }
    public var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            BackPill(back).padding(.bottom, 8)
            Text(eyebrow).monoLabel()
            Text(title.uppercased()).font(FR.cond(34, .bold)).foregroundStyle(FR.ink)
                .fixedSize(horizontal: false, vertical: true)
            if let sub { Text(sub).font(.system(size: 14.5)).foregroundStyle(FR.sub).fixedSize(horizontal: false, vertical: true) }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .pageHeading(title, back: back)
    }
}

/// In the call, being tested, or context (every module says which).
public struct TagPill: View {
    let tag: Signal.Tag
    let text: String?
    public init(_ tag: Signal.Tag, _ text: String? = nil) {
        self.tag = tag
        self.text = text
    }
    public var body: some View {
        let (glyph, label, strong): (String, String, Bool) = switch tag {
        case .inCall: ("●", "In the call", true)
        case .tested: ("◐", "Being tested", false)
        case .context: ("○", "Context", false)
        }
        Text("\(glyph) \(text ?? label)")
            .font(FR.mono(10, bold: true)).tracking(1).textCase(.uppercase)
            .foregroundStyle(strong ? FR.ink : FR.sub)
            .padding(.horizontal, 9).frame(height: 24)
            .overlay(Capsule().strokeBorder(strong ? FR.ink : FR.sub.opacity(0.6), lineWidth: strong ? 1.6 : 1))
    }
}

/// A glass module: title, tag, a line under it, the body, then evidence and source.
public struct Module<Body: View>: View {
    let title: String
    let tag: (Signal.Tag, String?)?
    let sub: String?
    let evidence: String?
    let source: String?
    let content: Body

    public init(_ title: String, tag: (Signal.Tag, String?)? = nil, sub: String? = nil, evidence: String? = nil,
                source: String? = nil, @ViewBuilder content: () -> Body) {
        self.title = title
        self.tag = tag
        self.sub = sub
        self.evidence = evidence
        self.source = source
        self.content = content()
    }

    public var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .center) { heading; Spacer(minLength: 8); tagView }
                VStack(alignment: .leading, spacing: 6) { heading; tagView }
            }
            if let sub { Text(sub).font(.system(size: 14.5)).foregroundStyle(FR.sub).fixedSize(horizontal: false, vertical: true) }
            content
            if evidence != nil || source != nil {
                VStack(alignment: .leading, spacing: 6) {
                    if let evidence {
                        Text("Evidence").monoLabel(10, bold: true, color: FR.sub)
                        Text(evidence).font(.system(size: 13.5)).foregroundStyle(FR.sub).fixedSize(horizontal: false, vertical: true)
                    }
                    if let source { Text(source).monoLabel(9.5) .fixedSize(horizontal: false, vertical: true) }
                }
                .padding(.top, 10)
                .overlay(alignment: .top) { FR.line.frame(height: 1) }
            }
        }
        .padding(14)
        .frame(maxWidth: .infinity, alignment: .leading)
        .glassEffect(.regular.tint(.white.opacity(0.03)), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
    }

    var heading: some View { Text(title.uppercased()).font(FR.cond(22, .bold)).foregroundStyle(FR.ink) }
    @ViewBuilder var tagView: some View { if let tag { TagPill(tag.0, tag.1) } }
}

/// Three (or so) stat cells: label, big value, small line.
public struct StatTrio: View {
    public struct Cell {
        let label: String, value: String, note: String?, color: Color
        public init(_ label: String, _ value: String, _ note: String? = nil, color: Color = FR.ink) {
            self.label = label
            self.value = value
            self.note = note
            self.color = color
        }
    }
    let cells: [Cell]
    public init(_ cells: [Cell]) { self.cells = cells }
    public var body: some View {
        HStack(alignment: .top, spacing: 8) {
            ForEach(Array(cells.enumerated()), id: \.offset) { _, c in
                VStack(alignment: .leading, spacing: 3) {
                    Text(c.label).monoLabel(10)
                    Text(c.value).font(FR.cond(26, .bold)).foregroundStyle(c.color).lineLimit(1).minimumScaleFactor(0.7)
                    if let n = c.note { Text(n).monoLabel(10, color: FR.sub).fixedSize(horizontal: false, vertical: true) }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
    }
}

/// One signal as a line: arrow, name, points, a reason, and how much is behind it
/// (round 12 row 2 B). Points are signed for the player in your lineup; nil = not known yet.
public struct SignalLine: View {
    let name: String, points: Double?, reason: String, evidence: String
    var chevron = false
    public init(name: String, points: Double?, reason: String, evidence: String, chevron: Bool = false) {
        self.name = name
        self.points = points
        self.reason = reason
        self.evidence = evidence
        self.chevron = chevron
    }
    public var body: some View {
        let col = points.map { FR.signal($0) } ?? FR.muted
        HStack(alignment: .firstTextBaseline, spacing: 8) {
            Text(points.map { abs($0) < 0.05 ? "●" : $0 > 0 ? "▲" : "▼" } ?? "○").font(FR.cond(18, .heavy)).foregroundStyle(col).frame(width: 18)
            VStack(alignment: .leading, spacing: 3) {
                Text(name.uppercased()).font(FR.cond(19, .bold)).foregroundStyle(FR.ink)
                Text(reason).font(.system(size: 13.5)).foregroundStyle(FR.sub).fixedSize(horizontal: false, vertical: true)
                Text(evidence).monoLabel(10).fixedSize(horizontal: false, vertical: true)
            }
            Spacer(minLength: 4)
            Text(points.map { String.signed($0) } ?? "—").font(FR.cond(24, .bold)).foregroundStyle(col)
            if chevron { Image(systemName: "chevron.right").font(.system(size: 13, weight: .semibold)).foregroundStyle(FR.faint) }
        }
        .padding(.horizontal, 14).padding(.vertical, 11)
        .frame(maxWidth: .infinity, alignment: .leading)
        .glassEffect(.regular.tint(.white.opacity(0.03)), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
    }
}

/// "Real: ... Made up: ...": the payload's own provenance for what a page shows.
public struct NoteBox: View {
    let lines: [Provenance]
    public init(_ lines: [Provenance]) { self.lines = lines }
    public var body: some View {
        if !lines.isEmpty {
            VStack(alignment: .leading, spacing: 6) {
                Text("About this data").monoLabel(10, bold: true, color: FR.sub)
                ForEach(Array(lines.enumerated()), id: \.offset) { _, l in
                    let kind = switch l.kind { case .real: "Real"; case .standIn: "Stand-in"; case .sample: "Sample" }
                    Text("\(Text(kind + ": ").bold())\(Text(l.text))")
                        .font(.system(size: 13)).foregroundStyle(FR.sub).fixedSize(horizontal: false, vertical: true)
                }
            }
            .padding(12)
            .frame(maxWidth: .infinity, alignment: .leading)
            .overlay(RoundedRectangle(cornerRadius: 12).strokeBorder(FR.line, style: StrokeStyle(lineWidth: 1, dash: [4, 3])))
        }
    }
}

extension WeekPayload {
    /// Provenance lines whose path mentions any of `keys` (players.*.matchup, games.*.news).
    public func provenance(_ keys: String...) -> [Provenance] {
        provenance.filter { p in keys.contains { p.about.contains($0) } }
    }
}

/// A tappable row: title, a line under it, its tag, a chevron.
public struct RowLink: View {
    let title: String, line: String, tag: Signal.Tag?
    var chevron: Bool
    public init(_ title: String, _ line: String, tag: Signal.Tag? = .context, chevron: Bool = true) {
        self.title = title
        self.line = line
        self.tag = tag
        self.chevron = chevron
    }
    public var body: some View {
        HStack(spacing: 10) {
            VStack(alignment: .leading, spacing: 2) {
                Text(title.uppercased()).font(FR.cond(18, .bold)).foregroundStyle(FR.ink)
                Text(line).font(.system(size: 13)).foregroundStyle(FR.sub).lineLimit(1)
            }
            Spacer(minLength: 6)
            if let tag { TagPill(tag) }
            if chevron { Image(systemName: "chevron.right").font(.system(size: 13, weight: .semibold)).foregroundStyle(FR.faint) }
        }
        .padding(.vertical, 11)
        .contentShape(Rectangle())
    }
}

/// The top of a scrolling page: the film base under the clock, fading out just below it,
/// so content scrolling up stays legible (no navigation bar draws one for us).
public struct TopFade: ViewModifier {
    public func body(content: Content) -> some View {
        GeometryReader { g in
            content.overlay(alignment: .top) {
                LinearGradient(stops: [.init(color: FR.bg, location: 0), .init(color: FR.bg.opacity(0.9), location: 0.7),
                                       .init(color: FR.bg.opacity(0), location: 1)], startPoint: .top, endPoint: .bottom)
                    .frame(height: g.safeAreaInsets.top + 18)
                    .offset(y: -g.safeAreaInsets.top)
                    .allowsHitTesting(false)
            }
        }
    }
}

extension View {
    public func topFade() -> some View { modifier(TopFade()) }
}
