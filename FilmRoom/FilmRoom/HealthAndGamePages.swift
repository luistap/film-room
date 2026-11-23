import FilmRoomKit
import SwiftUI

/// Injury, round 18 4A ("the practice week"): the practice week, what a Q tag has meant at
/// his position, and where he fits on your roster.
struct InjuryPage: View {
    let player: Player
    let call: Call?
    let back: String
    let payload: WeekPayload

    var game: Game? { payload.game(of: player) }
    var report: InjuryReport? { player.report }
    var history: QHistory? { payload.history.questionable[player.position.rawValue] }
    var qSignal: Signal? { call?.signals.first { $0.key == "q_tag" } }

    var body: some View {
        FullPage {
            PageHeader(back: back, eyebrow: eyebrow, title: player.name, sub: sub)
            HStack(spacing: 12) {
                Headshot(player.headshot, size: 64)
                    .overlay(Circle().stroke(FR.orange, lineWidth: 2.5).padding(-3))
                VStack(alignment: .leading, spacing: 5) {
                    Chip(.headsUp, "\(statusLetter) · \(player.status.rawValue.replacingOccurrences(of: "_", with: " "))")
                    Text("ESPN tag · NFL game status \(report.map { CT.day($0.finalReportAt) } ?? "")").monoLabel(10)
                }
            }
            if let report {
                HStack {
                    Text("This week’s practice").monoLabel(11, bold: true, color: FR.ink)
                    Spacer()
                    Text("NFL report").monoLabel(10)
                }
                .padding(.top, 4)
                practiceCells(report)
            }
            if let h = history {
                Module("What Q has meant for \(player.position.rawValue)s", tag: (qSignal?.tag ?? .inCall, nil),
                       evidence: qSignal.map { "\($0.reason) \($0.evidence)." }) {
                    StatTrio([
                        .init("Active", "\(Int(h.activePct.rounded()))%", "of \(h.tagged) Q \(player.position.rawValue)s"),
                        .init("When they play", String.signed(h.vsEspn), "points vs ESPN", color: FR.signal(h.vsEspn)),
                        .init("Range", "\(String.signed(h.vsEspnCI[0])) to \(String.signed(h.vsEspnCI[1]))", "95%, \(h.played) \(player.position.rawValue)s"),
                    ])
                }
            }
            whereHeFits
            NoteBox(payload.provenance("report.practice", "history.questionable"))
        }
    }

    var statusLetter: String {
        switch player.status { case .questionable: "Q"; case .doubtful: "D"; case .out: "O"; default: "•" }
    }

    var eyebrow: String {
        var parts = ["Health", player.fantasySlot == .bench ? "bench" : (player.fantasySlot?.rawValue ?? ""), player.position.rawValue]
        if let g = game {
            let home = g.home == player.nflTeam
            parts.append("\(player.nflTeam) \(home ? "vs" : "at") \(home ? g.away : g.home), \(CT.dayClock(g.kickoff)) CT")
        }
        return parts.filter { !$0.isEmpty }.joined(separator: " · ")
    }

    var sub: String {
        let tag = "ESPN: \(player.status.rawValue.replacingOccurrences(of: "_", with: " "))."
        guard let r = report else { return tag }
        let latest = r.practice.last.map { d -> String in
            switch d.status { case .dnp: "did not practice"; case .limited: "limited practice"; case .full: "full practice"; case .none: "no report yet" }
        } ?? "no report yet"
        let injury = r.injury.map { ", \($0.lowercased())" } ?? ""
        return "\(tag) NFL report so far: \(latest)\(injury). The final report comes \(CT.day(r.finalReportAt)) \(CT.clock(r.finalReportAt))."
    }

    func practiceCells(_ r: InjuryReport) -> some View {
        let f = DateFormatter()
        f.dateFormat = "yyyy-MM-dd"
        f.timeZone = CT.zone
        var cells: [(String, String, String, Color)] = r.practice.map { d in
            let day = f.date(from: d.day).map { CT.day($0) } ?? d.day
            switch d.status {
            case .dnp: return (day, "✕", "Did not practice", FR.red)
            case .limited: return (day, "◐", "Limited\(r.injury.map { " · \($0.lowercased())" } ?? "")", FR.orange)
            case .full: return (day, "●", "Full", FR.green)
            case .none: return (day, "…", "No report", FR.muted)
            }
        }
        cells.append((CT.day(r.finalReportAt), "…", "Final report: Q, D, out or clear", FR.muted))
        if let g = game { cells.append((CT.day(g.kickoff), "?", "Inactives \(CT.clock(g.kickoff.addingTimeInterval(-5400)))", FR.muted)) }
        return HStack(alignment: .top, spacing: 6) {
            ForEach(Array(cells.enumerated()), id: \.offset) { _, c in
                VStack(spacing: 6) {
                    Text(c.0).monoLabel(10, bold: true, color: FR.ink)
                    Text(c.1).font(.system(size: 15, weight: .bold)).foregroundStyle(c.3)
                        .frame(width: 30, height: 30).overlay(Circle().stroke(c.3, lineWidth: 2))
                    Text(c.2).font(.system(size: 12.5)).foregroundStyle(FR.ink).multilineTextAlignment(.center)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .padding(.vertical, 10).padding(.horizontal, 4)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                .glassEffect(.regular.tint(.white.opacity(0.03)), in: RoundedRectangle(cornerRadius: 12, style: .continuous))
            }
        }
        .fixedSize(horizontal: false, vertical: true)
    }

    // MARK: Where he fits

    var mates: [Player] {
        let fits: Set<Slot.Kind> = [.rb, .wr, .te, .qb]
        return payload.lineup.compactMap { s -> Player? in
            guard let p = payload.players[s.player], p.position == player.position else { return nil }
            return fits.contains(s.slot) || s.slot == .flex || s.slot == .bench || s.slot == .ir ? p : nil
        }
    }

    var whereHeFits: some View {
        let starters = mates.filter { $0.fantasySlot != .bench && $0.fantasySlot != .ir }
        let lowest = starters.min { ($0.projection.espn ?? 0) < ($1.projection.espn ?? 0) }
        let mine = player.projection.espn ?? 0
        let discounted = mine + (qSignal?.points ?? 0)
        let benched = player.fantasySlot == .bench
        let evidence: String = {
            guard let lowest, benched else { return "He’s in your lineup: the Q tag is the decision." }
            let low = lowest.projection.espn ?? 0
            let verdict = discounted > low ? "Worth a look before his lock." : "Nothing to swap."
            return "Your lowest \(player.position.rawValue)/FLEX starter is \(lowest.name) at \(String(format: "%.1f", low)); \(player.shortName) is at \(String(format: "%.1f", mine)) before the Q discount, \(String(format: "%.1f", discounted)) after. \(verdict)"
        }()
        return Module("Where he fits", tag: (.context, nil),
                      sub: benched ? "He’s on your bench. Your \(player.position.rawValue == "RB" ? "running backs" : "\(player.position.rawValue)s") this week:" : "Your \(player.position.rawValue)s this week:",
                      evidence: evidence) {
            VStack(spacing: 0) {
                ForEach(mates, id: \.id) { p in
                    let me = p.id == player.id
                    let off = p.fantasySlot == .bench || p.fantasySlot == .ir
                    HStack(spacing: 10) {
                        Headshot(p.headshot, size: 40)
                            .overlay(Circle().stroke(me ? FR.orange : .clear, lineWidth: 2).padding(-2))
                        VStack(alignment: .leading, spacing: 2) {
                            Text(p.name.uppercased()).font(FR.cond(18, .bold)).foregroundStyle(FR.ink)
                            Text("\(p.fantasySlot == .bench ? "bench" : p.fantasySlot?.rawValue ?? "") · \(p.status == .active ? "no tag" : p.status.rawValue.replacingOccurrences(of: "_", with: " "))")
                                .monoLabel(10)
                        }
                        Spacer()
                        Text(String(format: "%.1f", p.projection.espn ?? 0)).font(FR.cond(20, .heavy)).foregroundStyle(me ? FR.orange : FR.ink)
                    }
                    .padding(.vertical, 8)
                    .opacity(off && !me ? 0.6 : 1)
                    .overlay(alignment: .top) { FR.line.frame(height: 1) }
                }
            }
        }
    }
}

/// The game, round 18 5B ("your stake first"): your players in the game and what it means
/// for each, the line, weather by hour, everyone else from the league in it, and pace.
struct GamePage: View {
    let game: Game
    let back: String
    let payload: WeekPayload

    var mine: [Player] { payload.lineup.compactMap { payload.players[$0.player] }.filter { $0.game == game.id } }
    var lock: Date { game.kickoff.addingTimeInterval(-3600) }

    func implied(_ team: String) -> Double? { game.line.map { team == game.home ? $0.impliedHome : $0.impliedAway } }

    var body: some View {
        FullPage {
            PageHeader(back: back, eyebrow: "Game · week \(payload.week.week)", title: "\(NFL.name(game.away)) at \(NFL.name(game.home))",
                       sub: "\(CT.dayClock(game.kickoff)) CT · \(NFL.city(game.home)) · you have \(mine.count) in it")
            if !mine.isEmpty { stake }
            if let l = game.line {
                let focus = mine.first?.nflTeam ?? game.home
                let other = focus == game.home ? game.away : game.home
                StatTrio([
                    .init("\(focus) implied", String(format: "%.1f", implied(focus) ?? 0), "\(focus) \(String.signed(focus == game.home ? l.spreadHome : -l.spreadHome)) \(focus == game.home ? "at home" : "away")"),
                    .init("\(other) implied", String(format: "%.1f", implied(other) ?? 0), "total \(String(format: "%g", l.total))"),
                    .init("Lock", CT.clock(lock).uppercased(), mine.map(\.shortName).joined(separator: " and ")),
                ])
            }
            if let w = game.weather { weather(w) }
            everyoneElse
            if let pace = game.pace { paceModule(pace) }
            NoteBox(payload.provenance("weather", "pace", "games.*.line"))
        }
    }

    // MARK: Your stake

    var stake: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Your stake").monoLabel(11, bold: true, color: FR.ink).padding(.top, 10)
            ForEach(mine, id: \.id) { p in
                HStack(alignment: .center, spacing: 12) {
                    Headshot(p.headshot, size: 52).overlay(Circle().stroke(FR.you, lineWidth: 2).padding(-2))
                    VStack(alignment: .leading, spacing: 3) {
                        Text(p.name.uppercased()).font(FR.cond(20, .heavy)).foregroundStyle(FR.ink)
                        Text("\(p.position.rawValue) · your \(p.fantasySlot?.rawValue ?? "")").monoLabel(10, color: Color(hex: 0xB3A9FF))
                        Text(stakeLine(p)).font(.system(size: 13.5)).foregroundStyle(FR.sub).fixedSize(horizontal: false, vertical: true)
                    }
                    Spacer(minLength: 4)
                    VStack(alignment: .trailing, spacing: 0) {
                        Text(String(format: "%.1f", p.projection.espn ?? 0)).font(FR.cond(24, .bold)).foregroundStyle(FR.ink)
                        Text("ESPN").monoLabel(9.5)
                    }
                }
                .padding(.vertical, 12)
                .overlay(alignment: .top) { FR.line.frame(height: 1) }
            }
        }
        .padding(.horizontal, 14).padding(.bottom, 2)
        .glassEffect(.regular.tint(.white.opacity(0.03)), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
    }

    var wetFrom: Game.Weather.Hour? {
        game.weather?.hours.first { $0.at >= game.kickoff.addingTimeInterval(-3600) && $0.precipPct >= 50 }
    }
    var maxWind: (Double, Double)? {
        guard let hrs = game.weather?.hours.filter({ $0.at >= game.kickoff.addingTimeInterval(-3600) && $0.at <= game.kickoff.addingTimeInterval(4 * 3600) }),
              !hrs.isEmpty else { return nil }
        return (hrs.map(\.windMph).max()!, hrs.map(\.gustMph).max()!)
    }

    func stakeLine(_ p: Player) -> String {
        let team = p.nflTeam, opp = team == game.home ? game.away : game.home
        switch p.position {
        case .k:
            var parts: [String] = []
            if let (w, g) = maxWind { parts.append("Wind is \(w < 15 ? "light" : "a factor") (up to \(Int(w)) mph, gusts \(Int(g)))") }
            if let wet = wetFrom { parts.append("rain likely from \(CT.clock(wet.at))") }
            let s = parts.joined(separator: "; ")
            return (s.isEmpty ? "" : s + ". ") + (implied(team).map { "\(NFL.city(team)) is expected to score \(String(format: "%.1f", $0))." } ?? "")
        case .dst:
            return implied(opp).map { "\(NFL.city(opp)) is expected to score \(String(format: "%.1f", $0))." } ?? ""
        default:
            var s = implied(team).map { "\(NFL.city(team)) is expected to score \(String(format: "%.1f", $0))" } ?? NFL.city(team)
            if let t = game.pace?.teams[team], t.passOverExpectedRank > 24 {
                s += " and throws less than expected (\(String.ordinal(t.passOverExpectedRank)) of 32, \(game.pace!.basis))"
            }
            return s + "."
        }
    }

    // MARK: Weather by hour

    func weather(_ w: Game.Weather) -> some View {
        let hours = w.hours.filter { $0.at >= game.kickoff.addingTimeInterval(-3600) && $0.at <= game.kickoff.addingTimeInterval(3 * 3600) }
        let wind = maxWind
        return Module("Weather at kickoff", tag: (.inCall, "In the call · QB, K"),
                      sub: "Open air. \(wetFrom.map { "Rain likely from \(CT.clock($0.at)) CT (\(Int($0.precipPct))%)." } ?? "Rain unlikely.")\(wind.map { " Wind up to \(Int($0.0)) mph, gusts \(Int($0.1))." } ?? "")",
                      evidence: "ESPN under-adjusts for wind on QB and K projections; the rule reads the forecast known at the lock.",
                      source: "Open-Meteo forecast, pulled \(CT.dayClock(w.pulledAt)) CT") {
            HStack(spacing: 5) {
                ForEach(hours, id: \.at) { h in
                    let kick = abs(h.at.timeIntervalSince(game.kickoff)) < 1800
                    VStack(spacing: 3) {
                        Text(kick ? "\(CT.clock(h.at)) kick" : CT.clock(h.at)).monoLabel(9, bold: kick, color: kick ? FR.ink : FR.muted)
                        Text("\(Int(h.tempF))°").font(FR.cond(22, .bold)).foregroundStyle(FR.ink)
                        Text("\(Int(h.windMph)) mph").monoLabel(9, color: FR.sub)
                        Text("gust \(Int(h.gustMph))").monoLabel(9)
                        Text("\(Int(h.precipPct))% rain").monoLabel(9, bold: h.precipPct >= 50, color: h.precipPct >= 50 ? FR.orange : FR.muted)
                    }
                    .padding(.vertical, 8)
                    .frame(maxWidth: .infinity)
                    .background(RoundedRectangle(cornerRadius: 10).fill(.white.opacity(kick ? 0.08 : 0.03)))
                    .overlay(RoundedRectangle(cornerRadius: 10).stroke(kick ? FR.ink.opacity(0.6) : .clear, lineWidth: 1.2))
                }
            }
            Text("\((wind?.0 ?? 0) < 15 ? "No wind flag: under 15 mph" : "Wind flag: 15 mph or more") · rain isn’t in the call").monoLabel(9.5, color: FR.sub)
        }
    }

    // MARK: Everyone else

    var everyoneElse: some View {
        let others = payload.players.values.filter { $0.game == game.id && $0.fantasyTeam != payload.me }
        let byTeam = [game.home, game.away].map { t in (t, others.filter { $0.nflTeam == t }.sorted { ($0.projection.espn ?? 0) > ($1.projection.espn ?? 0) }) }
        return Module("Everyone else in it", sub: "\(others.count) more from your league, and who has them.") {
            VStack(alignment: .leading, spacing: 0) {
                ForEach(byTeam, id: \.0) { team, list in
                    if !list.isEmpty {
                        Text(NFL.name(team)).monoLabel(10, bold: true, color: FR.sub).padding(.top, 10).padding(.bottom, 4)
                        ForEach(list, id: \.id) { p in
                            HStack(spacing: 10) {
                                Headshot(p.headshot, size: 36)
                                VStack(alignment: .leading, spacing: 1) {
                                    Text(p.name.uppercased()).font(FR.cond(17, .bold)).foregroundStyle(FR.ink)
                                    let owner = p.fantasyTeam.flatMap { payload.teams[$0]?.abbrev } ?? "FA"
                                    let slot = p.fantasySlot.map { $0 == .bench ? " · bench" : $0 == .ir ? " · IR" : "" } ?? ""
                                    Text("\(p.position.rawValue) · \(owner)\(slot)").monoLabel(9.5)
                                }
                                Spacer()
                                if p.status != .active {
                                    Chip(p.status == .questionable ? .headsUp : .red, p.status == .injuredReserve ? "IR" : String(p.status.rawValue.prefix(1)).uppercased() == "Q" ? "Q" : p.status.rawValue)
                                }
                                TeamMark(p.fantasyTeam.flatMap { payload.teams[$0] }, size: 26)
                            }
                            .padding(.vertical, 6)
                            .overlay(alignment: .top) { FR.line.frame(height: 1) }
                        }
                    }
                }
            }
        }
    }

    // MARK: Pace

    func paceModule(_ pace: Game.Pace) -> some View {
        let h = pace.teams[game.home], a = pace.teams[game.away]
        let focus = mine.first?.nflTeam ?? game.home
        return Module("Pace", tag: (.context, nil),
                      evidence: "Pace and pass rate over expected didn’t beat ESPN for RB/WR/TE (2018–24).",
                      source: "nflverse play-by-play · \(pace.basis)") {
            StatTrio([
                .init("\(game.home) plays", h.map { String(format: "%.1f", $0.plays) } ?? "–", h.map { "a game, \(String.ordinal($0.playsRank))" }),
                .init("\(game.away) plays", a.map { String(format: "%.1f", $0.plays) } ?? "–", a.map { "a game, \(String.ordinal($0.playsRank))" }),
                .init("\(focus) pass rate", pace.teams[focus].map { "\(String.signed($0.passOverExpected, 0))%" } ?? "–",
                      pace.teams[focus].map { "vs expected, \(String.ordinal($0.passOverExpectedRank))" }),
            ])
        }
    }
}
