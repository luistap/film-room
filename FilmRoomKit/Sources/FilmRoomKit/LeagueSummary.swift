import Foundation

/// One of the account's leagues as the league pill and its card show it (Dec 10, Luis:
/// DESIGN.md, Leagues and access): your week in one line, this week's margin, and what
/// needs you.
public struct LeagueSummary: Identifiable, Equatable, Sendable {
    /// Calls that lock within a day: the other league's heads-up.
    public struct Soon: Equatable, Sendable {
        public var count: Int
        public var first: Date
    }

    public let id: String
    public let name: String
    public let team: Team?
    /// "WK 14 · 8–5 · 2ND"; nil before the league's first week is read.
    public let line: String?
    /// Record and standing without the week: "8–5 · 2ND".
    public let standing: String?
    public let margin: Double?
    public let clips: Int
    public let soon: Soon?

    public init(id: String, name: String, payload: WeekPayload?, now: Date) {
        self.id = id
        self.name = name
        team = payload?.myTeam
        line = payload.map(Self.line)
        standing = payload.map(Self.standing)
        margin = payload?.projectedMargin
        clips = payload?.calls.count ?? 0
        soon = payload.flatMap { Self.soon($0.calls, now: now) }
    }

    public static func line(_ p: WeekPayload) -> String { "WK \(p.week.week) · \(standing(p))" }

    static func standing(_ p: WeekPayload) -> String {
        guard let seed = p.myTeam?.seed, seed > 0 else { return p.seasonRecord }
        return "\(p.seasonRecord) · \(String.ordinal(seed).uppercased())"
    }

    /// Calls still to lock within the next 24 hours, or nil when there are none.
    public static func soon(_ calls: [Call], now: Date) -> Soon? {
        let due = calls.map(\.lock).filter { $0 > now && $0 <= now.addingTimeInterval(86_400) }
        guard let first = due.min() else { return nil }
        return Soon(count: due.count, first: first)
    }
}
