import Foundation

// What the Receipts tab shows (round 9, DESIGN.md), worked out from the payload's receipts.
// Presentation only: every point comes from the engine; this picks whose record leads,
// counts and groups.

public struct ReceiptsBoard: Sendable {
    public let receipts: Receipts
    public let season: Int

    public init(_ receipts: Receipts, season: Int) {
        self.receipts = receipts
        self.season = season
    }

    /// Whose record leads: Film Room once one of its calls is graded; ESPN's stand-in until
    /// then (round 9: "until Film Room makes calls, ESPN's projection stands in").
    public var caller: Receipt.Caller {
        receipts.items.contains { $0.caller == .filmRoom && $0.state == .graded } ? .filmRoom : .espn
    }

    /// The leading caller's graded receipts, newest first.
    public var graded: [Receipt] { receipts.items.filter { $0.caller == caller && $0.state == .graded } }
    public var right: Int { graded.filter { $0.right == true }.count }
    /// How often you started the caller's pick.
    public var followed: Int { graded.filter { $0.youStarted == .pick }.count }

    /// Film Room's frozen calls waiting for their Tuesday, by week, newest first.
    public var pending: [PendingWeek] {
        let items = receipts.items.filter { $0.state == .pending }
        return Dictionary(grouping: items, by: \.week).sorted { $0.key > $1.key }.map { week, xs in
            PendingWeek(week: week, gradeAt: xs.map(\.gradeAt).max() ?? .distantFuture, items: xs)
        }
    }

    public struct PendingWeek: Sendable, Identifiable {
        public let week: Int
        public let gradeAt: Date
        public let items: [Receipt]
        public var id: Int { week }
    }

    /// The stand-in's receipts, kept under Film Room's once Film Room leads.
    public var standIn: [Receipt] {
        caller == .filmRoom ? receipts.items.filter { $0.caller == .espn && $0.state == .graded } : []
    }

    /// Weeks the leading caller covers: ESPN from week 1, Film Room from its first week, to
    /// the newest it has (pending included for Film Room).
    public var weeks: ClosedRange<Int>? {
        let mine = receipts.items.filter { $0.caller == caller && (caller == .filmRoom || $0.state == .graded) }
        guard let last = mine.map(\.week).max() else { return nil }
        let first = caller == .espn ? 1 : min(receipts.firstLiveWeek, last)
        return first...last
    }

    /// "2026 · wks 1–9": the weeks graded for the leading caller.
    public var span: String {
        let ws = graded.map(\.week)
        guard let a = ws.min(), let b = ws.max() else { return "\(season)" }
        return a == b ? "\(season) · wk \(a)" : "\(season) · wks \(a)–\(b)"
    }

    /// One column per week: right ones first (they sit at the bottom), then wrong, then
    /// pending (nil).
    public var strip: [StripWeek] {
        guard let weeks else { return [] }
        return weeks.map { w in
            let xs = receipts.items.filter { $0.caller == caller && $0.week == w }
            let marks: [Bool?] = xs.filter { $0.right == true }.map { _ in true }
                + xs.filter { $0.state == .graded && $0.right == false }.map { _ in false }
                + xs.filter { $0.state == .pending }.map { _ in nil }
            return StripWeek(week: w, marks: marks)
        }
    }

    public struct StripWeek: Sendable, Equatable, Identifiable {
        public let week: Int
        public let marks: [Bool?]
        public var id: Int { week }
    }

    /// Film Room's graded calls where ESPN's projection picked the other player: how many,
    /// and Film Room's points gained a call over ESPN's pick (the decided goal, Nov 17).
    public var disagreements: (count: Int, perCall: Double)? {
        guard caller == .filmRoom else { return nil }
        let xs = graded.filter { $0.espnAgreed == false }
        guard !xs.isEmpty else { return nil }
        return (xs.count, xs.compactMap(\.margin).reduce(0, +) / Double(xs.count))
    }
}

extension Receipt {
    /// "WR", or "RB vs WR" (the pick's first) when the two sides' positions differ.
    public var positionLabel: String {
        if let a = pick.position, let b = other.position, a != b { return "\(a.rawValue) vs \(b.rawValue)" }
        return position.rawValue
    }

    /// "Wk 9 · WR · ESPN 13.3 vs 10.6" (the stand-in) or "Wk 12 · WR · FR 13.4 vs 11.3".
    public var numbersLine: String {
        let who = caller == .espn ? "ESPN" : "FR"
        let f = { (v: Double?) in v.map { String(format: "%.1f", $0) } ?? "–" }
        return "Wk \(week) · \(positionLabel) · \(who) \(f(pick.called)) vs \(f(other.called))"
    }

    /// "You started Flowers", and on Film Room's calls ESPN's other pick.
    public var startedLine: String {
        let you = "You started \(youStarted == .pick ? pick.shortName : other.shortName)"
        return caller == .filmRoom && espnAgreed == false ? "\(you) · ESPN said \(other.shortName)" : you
    }

    /// "✓ +15.9" or "✗ −5.2"; nil while pending.
    public var stamp: String? {
        guard let margin, let right else { return nil }
        return "\(right ? "✓" : "✗") \(String.signed(margin))"
    }
}
