import FilmRoomKit
import SwiftUI

/// The Player case as a full page (round 9 B, decided; full page since Nov 21; rows that open
/// their detail pages as round 17 drew them): the chalk scoreboard, conviction, the tale of
/// the tape by group, the signals, How they score, and when it locks and gets graded. The
/// player you are not starting is grayed out.
struct PlayerCaseView: View {
    let call: Call
    let payload: WeekPayload

    var a: Player { payload.players[call.players[0]]! }
    var b: Player? { call.players.count > 1 ? payload.players[call.players[1]] : nil }

    var body: some View {
        FullPage {
            PageHeader(back: "Week", eyebrow: eyebrow, title: title, sub: sub)
            if let b { scoreboard(b) }
            conviction
            if let b { tape(b) }
            Text("Signals").monoLabel(11, bold: true, color: FR.ink).padding(.top, 4)
            ForEach(call.signals, id: \.key) { s in
                if let route = route(for: s.page) {
                    NavigationLink(value: route) {
                        SignalLine(name: s.name, points: s.points, reason: s.reason, evidence: s.evidence, chevron: true)
                    }
                    .buttonStyle(.plain)
                } else {
                    SignalLine(name: s.name, points: s.points, reason: s.reason, evidence: s.evidence)
                }
            }
            HowTheyScore([.init(a, grayed: call.pick != nil && call.pick != a.id)] + (b.map { [.init($0, grayed: call.pick != $0.id)] } ?? []),
                         season: payload.week.season)
                .padding(.top, 4)
            footer
            NoteBox(payload.provenance("calls.*.film_room", "players.*.season", "players.*.matchup", "players.*.props"))
        }
    }

    // MARK: Header

    var kickoff: Date? { payload.game(of: a)?.kickoff }

    var eyebrow: String {
        var parts = ["Player case", call.slot]
        if let kickoff { parts.append("\(CT.dayClock(kickoff)) CT") }
        parts.append("locks \(CT.dayClock(call.lock))")
        return parts.joined(separator: " · ")
    }

    var title: String {
        guard let b else { return a.name }
        if let pick = call.pick, let p = payload.players[pick] { return "Start \(p.shortName)" }
        return "\(a.shortName) or \(b.shortName)?"
    }

    var sub: String {
        guard let b, let ea = call.espn[0], let eb = call.espn[1] else { return call.summary }
        let espnPick = ea >= eb ? a : b
        let espnLine = "ESPN starts \(espnPick.shortName) by \(String(format: "%.1f", abs(ea - eb)))."
        guard let pick = call.pick, let edge = call.edge, let p = payload.players[pick] else {
            return "\(espnLine) Film Room makes no call. \(call.settle ?? "")"
        }
        let agree = pick == espnPick.id ? "agrees" : "disagrees"
        return "\(espnLine) Film Room \(agree): start \(p.shortName) by \(String(format: "%.1f", edge))."
    }

    // MARK: Chalk scoreboard

    func scoreboard(_ b: Player) -> some View {
        ChalkPanel {
            HStack(alignment: .top, spacing: 0) {
                side(a, value: call.filmRoom[0], espn: call.espn[0], left: true)
                Text("vs").font(FR.hand(22)).foregroundStyle(FR.chalkMuted).padding(.top, 52)
                side(b, value: call.filmRoom[1], espn: call.espn[1], left: false)
            }
            .padding(.vertical, 14).padding(.horizontal, 12)
        }
    }

    func side(_ p: Player, value: Double?, espn: Double?, left: Bool) -> some View {
        let picked = call.pick == p.id, grayed = call.pick != nil && !picked
        return VStack(spacing: 4) {
            ZStack {
                Headshot(p.headshot, size: 74, gray: grayed)
                ChalkStroke(Rough.ellipse(in: CGRect(x: 2, y: 2, width: 86, height: 86), seed: left ? 4 : 7, roughness: 1.3),
                            color: picked ? FR.green : FR.chalk, width: 2.2, opacity: picked ? 0.95 : 0.5)
                    .frame(width: 90, height: 90)
            }
            .frame(width: 90, height: 90)
            Text(value.map { String(format: "%.1f", $0) } ?? "–").font(FR.cond(40, .heavy)).foregroundStyle(grayed ? FR.muted : FR.ink)
            Text("Film Room · ESPN \(espn.map { String(format: "%.1f", $0) } ?? "–")").monoLabel(9.5)
            Text(p.shortName).font(FR.hand(22)).foregroundStyle(grayed ? FR.chalkMuted : FR.chalk)
            if let g = payload.game(of: p) {
                let home = g.home == p.nflTeam
                Text("\(home ? "vs" : "@") \(home ? g.away : g.home) · \(CT.clock(g.kickoff))").font(FR.hand(16)).foregroundStyle(FR.chalkMuted)
            }
            Text(slotLine(p)).monoLabel(9.5, color: picked ? FR.green : FR.muted)
        }
        .frame(maxWidth: .infinity)
    }

    func slotLine(_ p: Player) -> String {
        switch p.fantasySlot {
        case .bench?: "on your bench"
        case .ir?: "on IR"
        case let s?: "in your \(s.rawValue)"
        case nil: ""
        }
    }

    // MARK: Conviction

    var conviction: some View {
        let (agree, of) = call.agreeing
        return HStack(spacing: 8) {
            if let edge = call.edge, let pick = call.pick {
                Chip(pick == a.id ? .strongGreen : .strongRed, String(format: "▲ %.1f", edge))
            }
            if of > 0 {
                Pips(agree, of: of)
                Text("\(agree) of \(of) for him").font(FR.mono(10)).tracking(0.8).textCase(.uppercase).foregroundStyle(FR.sub)
            } else {
                Text("No signal leans yet").monoLabel(10, color: FR.sub)
            }
        }
    }

    // MARK: Tale of the tape

    struct TapeRow: Identifiable {
        let label: String, note: String?
        let left: String, right: String
        /// > 0 favors the first player (yours), < 0 the other; 0...1 in size.
        let lean: Double
        let route: Route?
        var id: String { label }
    }

    func tapeGroups(_ b: Player) -> [(String, String, [TapeRow])] {
        let f1 = { (v: Double?) in v.map { String(format: "%.1f", $0) } ?? "–" }
        let lean = { (x: Double?, y: Double?, scale: Double) -> Double in
            guard let x, let y else { return 0 }
            return max(-1, min(1, (x - y) / scale))
        }
        let l5 = { (p: Player) -> Double? in
            let v = payload.lastFive(p.id).compactMap { $0 }
            return v.isEmpty ? nil : v.reduce(0, +) / Double(v.count)
        }
        let ga = payload.game(of: a), gb = payload.game(of: b)
        let implied = { (p: Player, g: Game?) -> Double? in g?.line.map { g!.home == p.nflTeam ? $0.impliedHome : $0.impliedAway } }
        let market = { (p: Player) -> Double? in p.props?.marketPoints.last?.value }
        let rank = { (p: Player) -> String in p.matchup.map { "\($0.opponent) \(String.ordinal($0.defense.rank))" } ?? "" }
        let health = { (p: Player) -> Double in
            switch p.status { case .active: 3; case .questionable: 2; case .doubtful: 1; default: 0 }
        }
        let weather = { (g: Game?) -> String in
            guard let g else { return "bye" }
            if g.roof == .dome || g.roof == .closed { return "roof" }
            let wet = g.weather?.hours.first { $0.at >= g.kickoff.addingTimeInterval(-3600) && $0.precipPct >= 50 }
            return wet.map { "rain \(CT.clock($0.at))" } ?? "dry"
        }
        let lineID = call.id
        return [
            ("The number", "Real · ESPN, the frozen rule", [
                TapeRow(label: "Film Room", note: "ESPN + the rule", left: f1(call.filmRoom[0]), right: f1(call.filmRoom[1]),
                        lean: lean(call.filmRoom[0], call.filmRoom[1], 4), route: nil),
                TapeRow(label: "ESPN proj", note: "week \(payload.week.week)", left: f1(call.espn[0]), right: f1(call.espn[1]),
                        lean: lean(call.espn[0], call.espn[1], 4), route: nil),
                TapeRow(label: "Last 5 avg", note: "trend · played weeks", left: f1(l5(a)), right: f1(l5(b)),
                        lean: lean(l5(a), l5(b), 10), route: nil),
            ]),
            ("Market", "Real lines · sample props", [
                TapeRow(label: "Team points, implied", note: "\(a.nflTeam) · \(b.nflTeam)", left: f1(implied(a, ga)), right: f1(implied(b, gb)),
                        lean: lean(implied(a, ga), implied(b, gb), 12), route: .gameLine(player: a.id, call: lineID)),
                TapeRow(label: "Props, in points", note: "sample week", left: f1(market(a)), right: f1(market(b)),
                        lean: lean(market(a), market(b), 4), route: a.props == nil ? nil : .props(player: a.id, call: lineID)),
            ]),
            ("Matchup", a.matchup?.basis.thisSeason ?? "", [
                TapeRow(label: a.position == b.position ? "\(a.position.rawValue) pts vs usual"
                            : "\(a.position.rawValue) · \(b.position.rawValue) pts vs usual", note: "\(rank(a)) · \(rank(b))",
                        left: a.matchup.map { String.signed($0.defense.allowedVsUsual) } ?? "–",
                        right: b.matchup.map { String.signed($0.defense.allowedVsUsual) } ?? "–",
                        lean: lean(a.matchup?.effect, b.matchup?.effect, 1), route: a.matchup == nil ? nil : .matchup(player: a.id, call: lineID)),
            ]),
            ("Health", "Real · week \(payload.week.week) reports", [
                TapeRow(label: "Injury tag", note: nil, left: a.status.rawValue.capitalized, right: b.status.rawValue.capitalized,
                        lean: (health(a) - health(b)) / 3, route: .injury(player: a.id, call: lineID, back: "Case")),
            ]),
            ("The game", "Real · kickoffs, forecast", [
                TapeRow(label: "Weather", note: ga.map { "\($0.away) at \($0.home)" }, left: weather(ga), right: weather(gb),
                        lean: 0, route: ga.map { .game(game: $0.id, back: "Case") }),
            ]),
        ]
    }

    func tape(_ b: Player) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack {
                Text(a.shortName).monoLabel(11, bold: true, color: FR.ink)
                Spacer()
                Text("Tale of the tape").monoLabel(10)
                Spacer()
                Text(b.shortName).monoLabel(11, bold: true, color: FR.sub)
            }
            .padding(.bottom, 4)
            ForEach(Array(tapeGroups(b).enumerated()), id: \.offset) { _, group in
                HStack {
                    Text(group.0).monoLabel(10.5, bold: true, color: FR.ink)
                    Spacer()
                    Text(group.1).monoLabel(9.5)
                }
                .padding(.top, 12).padding(.bottom, 2)
                ForEach(group.2) { row in
                    if let route = row.route {
                        NavigationLink(value: route) { tapeRow(row, chevron: true) }.buttonStyle(.plain)
                    } else {
                        tapeRow(row, chevron: false)
                    }
                }
            }
        }
        .padding(14)
        .glassEffect(.regular.tint(.white.opacity(0.03)), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
    }

    func tapeRow(_ r: TapeRow, chevron: Bool) -> some View {
        HStack(spacing: 6) {
            Text(r.left).font(FR.cond(24, .bold)).foregroundStyle(FR.ink).frame(width: 74, alignment: .leading).lineLimit(1).minimumScaleFactor(0.6)
            VStack(spacing: 3) {
                Text(r.label).font(FR.mono(10.5, bold: true)).tracking(0.8).textCase(.uppercase).foregroundStyle(FR.sub)
                    .multilineTextAlignment(.center).fixedSize(horizontal: false, vertical: true)
                leanBar(r.lean)
                if let n = r.note { Text(n).monoLabel(9) }
            }
            .frame(maxWidth: .infinity)
            Text(r.right).font(FR.cond(24, .bold)).foregroundStyle(FR.sub).frame(width: 74, alignment: .trailing).lineLimit(1).minimumScaleFactor(0.6)
            Image(systemName: "chevron.right").font(.system(size: 12, weight: .semibold)).foregroundStyle(chevron ? FR.faint : .clear)
        }
        .padding(.vertical, 8)
        .overlay(alignment: .top) { FR.line.frame(height: 1) }
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
    }

    func leanBar(_ lean: Double) -> some View {
        let len = CGFloat(abs(lean)) * 60
        return HStack(spacing: 0) {
            Spacer(minLength: 0)
            Rectangle().fill(lean > 0 ? FR.green : .clear).frame(width: lean > 0 ? len : 0, height: 4)
            Rectangle().fill(FR.faint).frame(width: 1, height: 8)
            Rectangle().fill(lean < 0 ? FR.red : .clear).frame(width: lean < 0 ? len : 0, height: 4)
            Spacer(minLength: 0)
        }
        .frame(width: 130, height: 8)
        .accessibilityHidden(true)
    }

    // MARK: Footer

    var footer: some View {
        VStack(alignment: .leading, spacing: 4) {
            if let kickoff {
                Text("Locks \(CT.dayClock(call.lock)) CT · the \(CT.clock(kickoff)) kickoff − 60 min").monoLabel(10)
            }
            Text("Graded Tuesday after stat corrections · in Receipts").monoLabel(10)
        }
        .padding(.top, 6)
    }

    func route(for page: Signal.Page?) -> Route? {
        switch page {
        case .matchup?: a.matchup == nil ? nil : .matchup(player: a.id, call: call.id)
        case .gameLine?: .gameLine(player: a.id, call: call.id)
        case .props?: a.props == nil ? nil : .props(player: a.id, call: call.id)
        case .injury?: .injury(player: a.id, call: call.id, back: "Case")
        case .game?: payload.game(of: a).map { .game(game: $0.id, back: "Case") }
        case nil: nil
        }
    }
}
