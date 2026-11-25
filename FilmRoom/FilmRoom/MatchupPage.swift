import FilmRoomKit
import SwiftUI

/// Matchup, round 18 1A ("the fit, one page"): the signal, where his targets go, the fit
/// tape, where he wins, the fit added up, the rest, and the other side of the call.
struct MatchupPage: View {
    let player: Player
    let detail: MatchupDetail
    let call: Call
    let payload: WeekPayload

    /// Color rule: green helps the player in your lineup.
    var forLineup: Bool { player.id == call.players[0] }
    var city: String { NFL.city(detail.opponent) }
    var pos: String { player.position.rawValue }
    var tpg: Double { Double(detail.targets.count) / Double(max(1, detail.targets.games)) }
    func signedForLineup(_ v: Double) -> Double { forLineup ? v : -v }

    var body: some View {
        FullPage {
            PageHeader(back: "Case", eyebrow: eyebrow, title: "\(player.shortName)’s fit",
                       sub: "\(city)’s pass defense against \(pos)s, drawn on where \(player.shortName) gets the ball.")
            SignalLine(name: "Matchup · context", points: signedForLineup(detail.effect), reason: reason,
                       evidence: "\(detail.defense.games) games · shrunk ×\(String(format: "%.2f", detail.defense.reliability)) · \(detail.basis.thisSeason)")
            FieldChart(player: player, detail: detail, forLineup: forLineup).frame(maxWidth: .infinity)
            fitTape
            Module("Where he wins", tag: (.context, "Context · last season"),
                   sub: "Each of \(player.shortName)’s routes: how often he’s targeted on it, against what \(city) gave up on it per \(pos) target.",
                   evidence: "Weighted by his routes: \(String.signed(detail.fit.routes)) a game before shrinking. Noisy: a defense’s per-route numbers don’t carry from one half-season to the next (r 0.02). Tested Nov 17: route fit didn’t beat ESPN, so it doesn’t move the call.",
                   source: "NGS participation via nflverse · published after the season · \(detail.basis.lastSeason)") {
                RouteQuadrant(routes: detail.routes, opponent: detail.opponent, forLineup: forLineup)
                Text("Top right is the sweet spot. Dot size: how many \(pos) targets \(city) saw on that route (more is surer).")
                    .font(.system(size: 13)).foregroundStyle(FR.sub)
            }
            Module("The fit, added up", tag: (.context, "Context · tested"),
                   sub: "Points a game for \(player.shortName), before shrinking. The three overlap: they are the same \(detail.targets.count) targets cut three ways.",
                   evidence: "Tested Nov 17 on 2018–2024: none of the three beat ESPN on close calls, and points allowed didn’t either. Nothing here moves the call; it explains the game.") {
                VStack(spacing: 0) {
                    fitRow("Routes", detail.fit.routes)
                    fitRow("Field", detail.fit.field)
                    fitRow("Coverage", detail.fit.coverage)
                }
            }
            rest
            if let other = otherPlayer, other.matchup != nil {
                NavigationLink(value: Route.matchup(player: other.id, call: call.id)) { otherSide(other) }.buttonStyle(.plain)
            }
            NoteBox(payload.provenance("players.*.matchup"))
        }
    }

    var eyebrow: String {
        var parts = ["Matchup", call.slot, pos]
        if let g = payload.game(of: player) { parts.append("\(CT.dayClock(g.kickoff)) CT") }
        return parts.joined(separator: " · ")
    }

    var reason: String {
        let d = detail.defense
        let gives = d.allowedVsUsual >= 0
        return "\(city) \(gives ? "gives \(pos)s" : "holds \(pos)s") \(String(format: "%.1f", abs(d.allowedVsUsual))) a game \(gives ? "over" : "under") what offenses usually score (\(String.ordinal(d.rank)) most). Shrunk for the small sample: about \(String.signed(detail.effect)) for \(player.shortName)."
    }

    // MARK: The fit tape (round 16 row 1 B)

    struct FitRow: Identifiable {
        let label: String, mine: String, mineNote: String, theirs: String, theirsNote: String
        let fit: Double
        var id: String { label }
    }

    var fitRows: [FitRow] {
        let cov = detail.coverage
        var rows = [FitRow(label: "Man coverage", mine: String(format: "%.2f", cov.hisPerTargetMan), mineNote: "per tgt vs man",
                           theirs: "\(Int(cov.manPct.rounded()))%", theirsNote: "man · lg \(Int(cov.leagueManPct.rounded()))%",
                           fit: detail.fit.coverage)]
        let diff = { (d: Double?, l: Double) in d.map { $0 - l } ?? 0 }
        let cells = detail.field.map { c in
            FitRow(label: "\(c.depth.rawValue) \(c.side.rawValue)", mine: "\(Int(c.sharePct.rounded()))%", mineNote: "of his tgts",
                   theirs: String.signed(diff(c.defensePerTarget, c.leaguePerTarget), 2), theirsNote: "/ tgt vs lg · n \(c.defenseTargets)",
                   fit: c.sharePct / 100 * diff(c.defensePerTarget, c.leaguePerTarget) * tpg)
        }
        let routes = detail.routes.filter { $0.targets >= 4 }.map { r in
            FitRow(label: r.route, mine: "\(Int(r.sharePct.rounded()))%", mineNote: "of his tgts",
                   theirs: String.signed(diff(r.defensePerTarget, r.leaguePerTarget), 2), theirsNote: "/ tgt vs lg · n \(r.defenseTargets)",
                   fit: r.sharePct / 100 * diff(r.defensePerTarget, r.leaguePerTarget) * tpg)
        }
        rows += cells.sorted { abs($0.fit) > abs($1.fit) }.prefix(3)
        rows += routes.sorted { abs($0.fit) > abs($1.fit) }.prefix(4)
        return rows
    }

    var fitTape: some View {
        VStack(spacing: 0) {
            HStack {
                Text(player.shortName).monoLabel(11, bold: true, color: FR.ink)
                Spacer()
                Text("The fit").monoLabel(11)
                Spacer()
                Text(city).monoLabel(11, bold: true, color: FR.sub)
            }
            .padding(.bottom, 4)
            ForEach(fitRows) { r in
                let v = signedForLineup(r.fit)
                HStack(spacing: 0) {
                    VStack(alignment: .trailing, spacing: 0) {
                        Text(r.mine).font(FR.cond(24, .bold)).foregroundStyle(FR.ink)
                        Text(r.mineNote).monoLabel(9.5)
                    }
                    .frame(maxWidth: .infinity, alignment: .trailing).padding(.trailing, 6)
                    Text(r.label).font(FR.mono(11.5, bold: true)).tracking(0.8).textCase(.uppercase).foregroundStyle(FR.sub)
                        .multilineTextAlignment(.center).frame(width: 112)
                    VStack(alignment: .leading, spacing: 0) {
                        Text(r.theirs).font(FR.cond(24, .bold)).foregroundStyle(FR.sub)
                        Text(r.theirsNote).monoLabel(9.5)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading).padding(.leading, 6)
                }
                .frame(height: 50)
                .overlay(alignment: .bottom) {
                    // the bar leans left when the fit helps him, right when it hurts
                    let len = min(1, abs(r.fit) / 0.4) * 150
                    ZStack {
                        Color.white.opacity(0.05).frame(height: 2)
                        if len > 2 {
                            FR.signal(v, even: 0.04).frame(width: len, height: 2)
                                .offset(x: r.fit > 0 ? -len / 2 : len / 2)
                        }
                    }
                }
            }
            Text("The bar leans left when the fit helps him, right when it hurts; length is points a game before shrinking. Routes and coverage are last season’s.")
                .font(.system(size: 13)).foregroundStyle(FR.sub).padding(.top, 8)
        }
    }

    func fitRow(_ label: String, _ v: Double) -> some View {
        HStack(spacing: 10) {
            Text(label.uppercased()).font(FR.cond(18, .bold)).foregroundStyle(FR.ink)
            Spacer()
            TagPill(.context)
            Text(String.signed(v)).font(FR.cond(22, .bold)).foregroundStyle(FR.signal(signedForLineup(v)))
        }
        .padding(.vertical, 8)
        .overlay(alignment: .top) { FR.line.frame(height: 1) }
    }

    // MARK: The rest

    var rest: some View {
        let d = detail.defense, r = detail.passRush
        // the week's injury report starts Wednesday; before that, empty means not out yet
        let out = detail.defenseOut.isEmpty ? "nobody on the injury report (it starts Wednesday)"
            : detail.defenseOut.map { "\($0.position) \($0.name.split(separator: " ").last ?? "") \($0.status.rawValue)" }.joined(separator: " · ")
        return VStack(spacing: 0) {
            RowLink("Points allowed to \(pos)s", "\(String.signed(d.allowedVsUsual)) a game vs usual · \(String.ordinal(d.rank)) of 32 · \(d.games) games", chevron: false)
            Divider().overlay(FR.line)
            RowLink("Pass rush · last season", "Pressure \(Int(r.pressurePct.rounded()))% (\(String.ordinal(r.pressureRank))) · blitz \(String.ordinal(r.blitzRank)) · \(detail.basis.lastSeason)", chevron: false)
            Divider().overlay(FR.line)
            RowLink("Who’s out", out, chevron: false)
        }
        .padding(.horizontal, 14).padding(.vertical, 2)
        .glassEffect(.regular.tint(.white.opacity(0.03)), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
    }

    var otherPlayer: Player? { call.players.first { $0 != player.id }.flatMap { payload.players[$0] } }

    func otherSide(_ o: Player) -> some View {
        let m = o.matchup!
        return HStack(spacing: 12) {
            Headshot(o.headshot, size: 40, gray: true)
            VStack(alignment: .leading, spacing: 2) {
                Text("The other side of the call").monoLabel(10)
                Text("\(o.shortName) vs \(NFL.city(m.opponent))".uppercased()).font(FR.cond(21, .bold)).foregroundStyle(FR.ink)
                Text("fit \(String.signed(m.fit.routes)) routes · \(String.signed(m.fit.field)) field · \(String.signed(m.fit.coverage)) coverage")
                    .font(.system(size: 13)).foregroundStyle(FR.sub)
            }
            Spacer()
            Image(systemName: "chevron.right").font(.system(size: 13, weight: .semibold)).foregroundStyle(FR.faint)
        }
        .padding(.horizontal, 14).padding(.vertical, 12)
        .glassEffect(.regular.tint(.white.opacity(0.03)), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
    }
}
