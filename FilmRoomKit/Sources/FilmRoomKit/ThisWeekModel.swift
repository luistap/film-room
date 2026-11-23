import Foundation

// What This Week shows, worked out from a payload. Presentation only: every number comes
// from the engine; this decides wording around it, order and counts.

extension WeekPayload {
    /// Starters in your lineup (not bench or IR).
    public var starters: [Slot] { lineup.filter(\.isStarting) }

    /// Calls still to decide that touch a starter (the board's "N of 10 set").
    public var openStarterIDs: Set<String> {
        let starting = Set(starters.map(\.player))
        return Set(calls.filter { [.call, .noCall, .questionable, .bye].contains($0.state) }
            .flatMap(\.players).filter { starting.contains($0) })
    }

    public var setCount: Int { starters.count - openStarterIDs.count }

    public var projectedMargin: Double { matchup.myProjected - matchup.theirProjected }

    /// Season record from the finished weeks ("9-1").
    public var seasonRecord: String {
        let w = mySeason.filter { $0.margin > 0 }.count, l = mySeason.filter { $0.margin < 0 }.count
        let t = mySeason.count - w - l
        return t > 0 ? "\(w)–\(l)–\(t)" : "\(w)–\(l)"
    }

    /// "Week 11 · Nov 19–23", in Central time (Luis's).
    public var weekSpan: String {
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = TimeZone(identifier: "America/Chicago")!
        let f = DateFormatter()
        f.calendar = cal
        f.timeZone = cal.timeZone
        f.locale = Locale(identifier: "en_US")
        f.dateFormat = "MMM d"
        let a = f.string(from: week.firstKickoff), b = f.string(from: week.lastKickoff)
        let sameMonth = cal.component(.month, from: week.firstKickoff) == cal.component(.month, from: week.lastKickoff)
        let end = sameMonth ? String(cal.component(.day, from: week.lastKickoff)) : b
        return "Week \(week.week) · \(a)–\(end)"
    }

    /// A player's last five weeks of points (nil for a bye or no game), oldest first.
    public func lastFive(_ id: String) -> [Double?] {
        guard let games = players[id]?.season else { return [] }
        return games.suffix(5).map { $0.points }
    }
}

extension Call {
    /// "Clip 01 · FLEX · call".
    public func label(index: Int) -> String {
        let state = switch self.state {
        case .call: "call"
        case .noCall: "no call"
        case .bye: "bye"
        case .questionable: "questionable"
        case .live: "live"
        case .final: "final"
        }
        return String(format: "Clip %02d · %@ · %@", index + 1, slot == "BE" ? position.rawValue : slot, state)
    }

    /// The clip's title: the verdict, the choice, or the player.
    public func title(in p: WeekPayload) -> String {
        let names = players.compactMap { p.players[$0]?.shortName }
        switch kind {
        case .health:
            return p.players[players[0]]?.name ?? names.joined()
        case .startSit:
            if let pick, let name = p.players[pick]?.shortName { return "Start \(name)" }
            return names.joined(separator: " or ")
        }
    }

    /// Signals with a known, non-trivial lean.
    public var leaning: [Signal] { signals.filter { abs($0.points ?? 0) >= 0.05 } }

    /// Conviction: of the leaning signals, how many lean toward the pick.
    public var agreeing: (agree: Int, of: Int) {
        guard let pick else { return (0, leaning.count) }
        let forFirst = pick == players.first
        return (leaning.filter { ($0.points ?? 0 > 0) == forFirst }.count, leaning.count)
    }
}
