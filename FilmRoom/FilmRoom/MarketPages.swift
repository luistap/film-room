import FilmRoomKit
import SwiftUI

/// The game line, round 18 2A ("one game, charted"): implied team totals over the week with
/// numbered news, then the spread and total, then what moved. On free data (Luis, Nov 23):
/// every point is a real snapshot.
struct GameLinePage: View {
    let player: Player
    let game: Game
    let call: Call
    let payload: WeekPayload

    var forLineup: Bool { player.id == call.players[0] }
    var mine: String { player.nflTeam }
    var theirs: String { game.home == mine ? game.away : game.home }
    var isHome: Bool { game.home == mine }
    var start: Date { CT.weekStart(before: payload.week.firstKickoff) }
    var signal: Signal? { call.signals.first { $0.key == "implied" } }

    func implied(_ l: GameLine, _ team: String) -> Double { team == game.home ? l.impliedHome : l.impliedAway }

    var body: some View {
        FullPage {
            PageHeader(back: "Case", eyebrow: "Market · the game line", title: "\(NFL.name(game.away)) at \(NFL.name(game.home))",
                       sub: "\(CT.day(game.kickoff)) \(CT.date(game.kickoff)) · \(CT.clock(game.kickoff)) CT · \(game.venue) · \(player.shortName)’s game · lock \(CT.clock(call.lock))")
            if let first = game.lineHistory.first, let last = game.line {
                let dm = implied(last, mine) - implied(first, mine), dt = implied(last, theirs) - implied(first, theirs)
                StatTrio([
                    .init("\(mine) implied", String(format: "%.1f", implied(last, mine)), since(dm),
                          color: abs(dm) < 0.25 ? FR.ink : FR.signal(forLineup ? dm : -dm)),
                    .init("\(theirs) implied", String(format: "%.1f", implied(last, theirs)), since(dt)),
                    .init("Spread · total", "\(mine) \(String.signed(isHome ? last.spreadHome : -last.spreadHome))", "total \(String(format: "%g", last.total))"),
                ])
            }
            Module("Implied team totals", tag: (signal?.tag ?? .context, nil),
                   sub: "Points each team is expected to score, from the spread and total. \(player.shortName)’s \(NFL.name(mine)) in white.",
                   evidence: signal?.evidence) {
                StepChart([
                    StepSeries(game.lineHistory.map { ($0.at, implied($0, theirs)) }, color: FR.sub, dashed: true, width: 1.8, rings: true,
                               label: game.lineHistory.first.map { String(format: "%.1f", implied($0, theirs)) }),
                    StepSeries(game.lineHistory.map { ($0.at, implied($0, mine)) }, color: FR.ink, rings: true,
                               label: game.lineHistory.first.map { String(format: "%.1f", implied($0, mine)) }),
                ], start: start, end: game.kickoff, lock: call.lock, now: payload.generatedAt,
                          events: game.news.enumerated().map { ($1.at, "\($0 + 1)") })
                HStack(spacing: 14) {
                    Text("— \(mine)").monoLabel(10, color: FR.ink)
                    Text("- - \(theirs)").monoLabel(10)
                    Text("○ a snapshot").monoLabel(10)
                    Text("shaded: still to come").monoLabel(10)
                }
            }
            Module("Spread and total", tag: (.context, nil)) {
                StepChart([StepSeries(game.lineHistory.map { ($0.at, isHome ? $0.spreadHome : -$0.spreadHome) }, color: FR.ink, rings: true,
                                      label: game.lineHistory.first.map { String.signed(isHome ? $0.spreadHome : -$0.spreadHome) })],
                          start: start, end: game.kickoff, lock: call.lock, now: payload.generatedAt, height: 84, axis: false)
                Text("\(mine) spread").monoLabel(10)
                StepChart([StepSeries(game.lineHistory.map { ($0.at, $0.total) }, color: FR.ink, rings: true,
                                      label: game.lineHistory.first.map { String(format: "%g", $0.total) })],
                          start: start, end: game.kickoff, lock: nil, now: payload.generatedAt, height: 96)
                Text("Total").monoLabel(10)
            }
            if !game.news.isEmpty {
                Text("What moved, and when").monoLabel(11, bold: true, color: FR.ink).padding(.top, 6)
                VStack(spacing: 0) {
                    ForEach(Array(game.news.enumerated()), id: \.offset) { i, n in
                        HStack(alignment: .firstTextBaseline, spacing: 10) {
                            Text("\(i + 1)").font(FR.mono(10, bold: true)).foregroundStyle(FR.orange)
                                .frame(width: 18, height: 18).overlay(Circle().stroke(FR.orange, lineWidth: 1.3))
                            Text(CT.dayClock(n.at)).monoLabel(10).frame(width: 64, alignment: .leading)
                            Text((n.team.map { "\($0) " } ?? "") + n.text).font(.system(size: 14)).foregroundStyle(FR.ink)
                                .fixedSize(horizontal: false, vertical: true)
                            Spacer(minLength: 0)
                        }
                        .padding(.vertical, 9)
                        .overlay(alignment: .top) { FR.line.frame(height: 1) }
                    }
                }
            }
            NoteBox(payload.provenance("line_history", "games.*.news"))
        }
    }

    func since(_ d: Double) -> String {
        abs(d) < 0.25 ? "no move since Tue" : "\(d > 0 ? "▲" : "▼") \(String(format: "%.1f", abs(d))) since Tue"
    }
}

/// Props, round 18 3A ("one player, all week"): his market points against ESPN and Sleeper,
/// the market against ESPN as a signal, then the three lines underneath. A sample week until
/// the props month is bought (Luis, Nov 23).
struct PropsPage: View {
    let player: Player
    let props: Props
    let call: Call
    let payload: WeekPayload

    var forLineup: Bool { player.id == call.players[0] }
    var signal: Signal? { call.signals.first { $0.key == "props" } }
    var start: Date { CT.weekStart(before: payload.week.firstKickoff) }
    var kickoff: Date { payload.game(of: player)?.kickoff ?? call.lock.addingTimeInterval(3600) }

    var body: some View {
        FullPage {
            PageHeader(back: "Case", eyebrow: "Market · props · \(call.slot)", title: "\(player.shortName)’s props, all week",
                       sub: "Sportsbook lines turned into your league’s points, next to ESPN and Sleeper.")
            Module("Market points", tag: (signal?.tag ?? .tested, "Being tested · sample"),
                   sub: "What his props add up to in your scoring, by snapshot.", evidence: signal?.evidence) {
                StepChart(marketSeries, start: start, end: kickoff, lock: call.lock, now: payload.generatedAt, height: 150)
                HStack(spacing: 14) {
                    Text("— market").monoLabel(10, color: FR.ink)
                    if let e = player.projection.espn { Text("- - ESPN \(String(format: "%.1f", e))").monoLabel(10) }
                    if let s = player.projection.sleeper { Text("- - Sleeper \(String(format: "%.1f", s))").monoLabel(10) }
                }
            }
            if let m = props.marketPoints.last?.value, let e = player.projection.espn {
                let d = m - e
                SignalLine(name: "Market vs ESPN", points: forLineup ? d : -d,
                           reason: "The books have \(player.shortName) at \(String(format: "%.1f", m)), ESPN at \(String(format: "%.1f", e))\(player.projection.sleeper.map { ", Sleeper \(String(format: "%.1f", $0))" } ?? "").",
                           evidence: "Being tested · would feed the call once the paid history is tested")
            }
            HStack {
                Text("The three lines underneath").monoLabel(11, bold: true, color: FR.ink)
                Spacer()
                Text("median, or the odds").monoLabel(10)
            }
            .padding(.top, 6)
            VStack(spacing: 14) {
                ForEach(props.lines, id: \.market) { line in lineView(line) }
            }
            .padding(14)
            .glassEffect(.regular.tint(.white.opacity(0.03)), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            NoteBox(payload.provenance("players.*.props"))
        }
    }

    /// Market points, with ESPN and Sleeper as flat dashed references.
    var marketSeries: [StepSeries] {
        let flat = { (v: Double) in [(start, v), (kickoff, v)] }
        var series: [StepSeries] = []
        if let s = player.projection.sleeper {
            series.append(StepSeries(flat(s), color: FR.ink.opacity(0.45), dashed: true, width: 1.6, label: "Sleeper \(String(format: "%.1f", s))", labelAtEnd: true))
        }
        if let e = player.projection.espn {
            series.append(StepSeries(flat(e), color: FR.muted, dashed: true, width: 1.6, label: "ESPN \(String(format: "%.1f", e))", labelAtEnd: true))
        }
        series.append(StepSeries(props.marketPoints.map { ($0.at, $0.value) }, color: FR.ink, width: 2.6,
                                 label: props.marketPoints.last.map { String(format: "%.1f", $0.value) }))
        return series
    }

    func value(_ q: Props.Quote, _ m: Props.Market) -> Double { m == .anytimeTD ? Double(q.price) : q.line ?? 0 }
    func show(_ q: Props.Quote, _ m: Props.Market) -> String {
        m == .anytimeTD ? (q.price > 0 ? "+\(q.price)" : "\(q.price)") : String(format: "%g", q.line ?? 0)
    }

    func lineView(_ line: Props.Line) -> some View {
        let name = switch line.market {
        case .receptions: "Receptions"
        case .receivingYards: "Receiving yards"
        case .rushingYards: "Rushing yards"
        case .passingYards: "Passing yards"
        case .passingTDs: "Passing TDs"
        case .anytimeTD: "Anytime TD"
        }
        return VStack(alignment: .leading, spacing: 4) {
            HStack(alignment: .firstTextBaseline) {
                Text(name.uppercased()).font(FR.cond(18, .bold)).foregroundStyle(FR.ink)
                Spacer()
                if let f = line.history.first, let l = line.history.last {
                    Text("\(show(f, line.market)) →").monoLabel(10)
                    Text(show(l, line.market)).font(FR.cond(22, .bold)).foregroundStyle(FR.ink)
                }
            }
            StepChart([StepSeries(line.history.map { ($0.at, value($0, line.market)) }, color: FR.sub, width: 1.8)],
                      start: start, end: kickoff, lock: nil, now: payload.generatedAt, height: 56, axis: false)
        }
    }
}
