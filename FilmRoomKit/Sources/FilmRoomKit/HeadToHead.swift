import Foundation

// This Week's Matchup view (round 7, DESIGN.md "Calls | Matchup"): your starters against your
// opponent's, slot by slot, like ESPN's Matchup tab. Presentation only: each player's points
// are the engine's (his live score once his game has started, ESPN's projection before);
// this pairs the slots, takes the differences and finds the slot that swings the week.

public struct HeadToHead: Sendable {
    public struct Side: Sendable {
        public let player: Player?
        public let points: Double
        /// "@NYJ 12p", "v LAC Mon 7:15p", "Q3 4:12", "Final", "Bye" or "Empty".
        public let game: String
        /// The tag beside his name: "Q", "D", "O", "IR", "SUSP" or "BYE".
        public let tag: String?
        /// His game has started, so `points` is his score.
        public let started: Bool
        /// Nobody can score here: an empty slot, a bye, or ruled out.
        public var dead: Bool { player == nil || player?.game == nil || tag == "O" || tag == "IR" || tag == "SUSP" }
    }

    public struct Row: Sendable, Identifiable {
        public let id: Int
        public let slot: String
        public let mine: Side
        public let theirs: Side
        /// Positive when your player is ahead.
        public var edge: Double { mine.points - theirs.points }
    }

    public let rows: [Row]
    /// Some game this week has started.
    public let live: Bool

    /// A slot only gets the marker when it swings the week by this much.
    public static let swingMin = 3.0

    public init(_ p: WeekPayload) {
        let mine = p.starters
        var theirs = p.matchup.opponentLineup.filter(\.isStarting)
        var rows: [Row] = []
        for (i, s) in mine.enumerated() {
            // their first RB against your first RB, and so on, in your lineup's order
            let j = theirs.firstIndex { $0.slot == s.slot }
            let other = j.map { theirs.remove(at: $0) }
            rows.append(Row(id: i, slot: s.slot.rawValue, mine: Self.side(s.player, p), theirs: Self.side(other?.player, p)))
        }
        for (k, s) in theirs.enumerated() { // slots only they fill
            rows.append(Row(id: mine.count + k, slot: s.slot.rawValue, mine: Self.side(nil, p), theirs: Self.side(s.player, p)))
        }
        self.rows = rows
        self.live = p.matchup.myScore != nil || p.matchup.theirScore != nil
    }

    /// Slots where your player is ahead.
    public var lead: Int { rows.filter { $0.edge > 0 }.count }

    /// The slot with the biggest gap, if it's at least `swingMin`, and the marker's words.
    public var swing: (row: Row, caption: String)? {
        guard let r = rows.max(by: { abs($0.edge) < abs($1.edge) }), abs(r.edge) >= Self.swingMin else { return nil }
        let why: (Side) -> String? = { s in
            if s.player == nil { return "empty" }
            if s.player?.game == nil { return "bye" }
            return s.dead ? "out" : nil
        }
        // name what makes it a swing when one side can't score: yours first
        let caption = if let w = why(r.mine) { "\(r.slot) \(w)" }
            else if let w = why(r.theirs) { "their \(r.slot) \(w)" }
            else { r.slot }
        return (r, "\(caption) = the swing")
    }

    static func side(_ id: String?, _ p: WeekPayload) -> Side {
        guard let id, let pl = p.players[id] else {
            return Side(player: nil, points: 0, game: "Empty", tag: nil, started: false)
        }
        guard let gid = pl.game, let g = p.games[gid] else {
            return Side(player: pl, points: 0, game: "Bye", tag: "BYE", started: false)
        }
        let started = g.score != nil
        let points = started ? (pl.score ?? 0) : (pl.projection.espn ?? 0)
        return Side(player: pl, points: points, game: gameLabel(pl, g), tag: tag(pl.status), started: started)
    }

    static func tag(_ s: Player.Status) -> String? {
        switch s {
        case .active: nil
        case .questionable: "Q"
        case .doubtful: "D"
        case .out: "O"
        case .injuredReserve: "IR"
        case .suspended: "SUSP"
        }
    }

    /// Before kickoff "@NYJ 12p" (Sunday) or "v LAC Mon 7:15p"; then the game clock.
    static func gameLabel(_ pl: Player, _ g: Game) -> String {
        if let s = g.score { return s.final ? "Final" : "Q\(s.quarter) \(s.clock)" }
        let home = g.home == pl.nflTeam
        let at = "\(home ? "v " : "@")\(home ? g.away : g.home)"
        let day = CT.day(g.kickoff)
        return day == "Sun" ? "\(at) \(CT.clock(g.kickoff))" : "\(at) \(day) \(CT.clock(g.kickoff))"
    }
}

extension WeekPayload {
    /// "Wk 12 · Wed–Mon": the week's first and last game days, Central time.
    public var weekDays: String {
        "Wk \(week.week) · \(CT.day(week.firstKickoff))–\(CT.day(week.lastKickoff))"
    }
}
