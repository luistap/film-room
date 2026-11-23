import SwiftUI

// The parts every full page uses (round 17-18): the header with its back pill, modules
// (glass cards with a tag), stat trios, a signal line, collapsed rows and the note box.

/// "‹ Case": back to the page before (full-page navigation, Luis, Nov 21).
public struct BackPill: View {
    let title: String
    @Environment(\.dismiss) private var dismiss
    public init(_ title: String) { self.title = title }
    public var body: some View {
        Button { dismiss() } label: {
            HStack(spacing: 6) {
                Image(systemName: "chevron.left").font(.system(size: 15, weight: .semibold))
                Text(title).font(.system(size: 16, weight: .semibold))
            }
            .foregroundStyle(FR.ink)
            .padding(.horizontal, 14).frame(height: 40)
        }
        .glassEffect(.regular.interactive(), in: .capsule)
        .accessibilityLabel("Back to \(title)")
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
            BackPill(back).padding(.bottom, 10)
            Text(eyebrow).monoLabel()
            Text(title.uppercased()).font(FR.cond(34, .bold)).foregroundStyle(FR.ink)
                .fixedSize(horizontal: false, vertical: true)
            if let sub { Text(sub).font(.system(size: 14.5)).foregroundStyle(FR.sub).fixedSize(horizontal: false, vertical: true) }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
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
