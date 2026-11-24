import FilmRoomKit
import SwiftUI

/// This Week, as round 7 drew it (DESIGN.md "Visual design"), with round 12's league pill
/// and round 15's clip rails: the head-to-head, the projected margin under the marker, the
/// season strip, the clips to review, and the lineup on the board. A clip opens its Player
/// case as a full page.
struct ThisWeekView: View {
    let payload: WeekPayload
    /// `-FRMode matchup` starts on Matchup (simulator screenshots).
    @State private var mode: Mode = ProcessInfo.processInfo.arguments.contains("matchup") &&
        ProcessInfo.processInfo.arguments.contains("-FRMode") ? .matchup : .calls
    @State private var path = NavigationPath()
    @Environment(\.dataNotice) private var notice

    enum Mode: String, CaseIterable { case calls = "Calls", matchup = "Matchup" }

    var body: some View {
        NavigationStack(path: $path) {
            ScrollViewReader { reader in
                ScrollView {
                    VStack(alignment: .leading, spacing: 0) {
                        header.padding(.bottom, 14)
                        Picker("View", selection: $mode) {
                            ForEach(Mode.allCases, id: \.self) { Text($0.rawValue).tag($0) }
                        }
                        .pickerStyle(.segmented)
                        .controlSize(.large)
                        .padding(.bottom, 14)
                        switch mode {
                        case .calls:
                            ScoreBar(me: payload.myTeam, them: payload.opponent,
                                     mine: payload.matchup.myScore ?? payload.matchup.myProjected,
                                     theirs: payload.matchup.theirScore ?? payload.matchup.theirProjected,
                                     live: payload.matchup.myScore != nil)
                            calls(reader)
                        case .matchup:
                            // round 7: the chalk scoreboard takes the score bar's place
                            HeadToHeadBoard(payload)
                        }
                    }
                    .padding(.horizontal, 18)
                    .padding(.bottom, 40)
                }
                .scrollIndicators(.hidden)
                .safeAreaInset(edge: .top, spacing: 0) {
                    if let notice { DataNotice(text: notice).padding(.bottom, 6) }
                }
                .onAppear { devScroll(reader); devRoute() }
            }
            .background(FilmBackground())
            .topFade()
            .toolbar(.hidden, for: .navigationBar)
            .navigationDestination(for: Route.self) { RouteView(route: $0, payload: payload) }
        }
    }

    // League pill (opens the league menu, round 12 row 1 A) and notifications.
    var header: some View {
        HStack {
            Button {} label: {
                HStack(spacing: 8) {
                    TeamMark(payload.myTeam, size: 26)
                    Text(payload.league.name).font(.system(size: 17, weight: .semibold)).foregroundStyle(FR.ink)
                    Image(systemName: "chevron.down").font(.system(size: 12, weight: .semibold)).foregroundStyle(FR.sub)
                }
                .padding(.leading, 6).padding(.trailing, 14).frame(height: 44)
            }
            .glassEffect(.regular.interactive(), in: .capsule)
            .accessibilityLabel("League: \(payload.league.name)")
            Spacer()
            Button {} label: {
                Image(systemName: "bell").font(.system(size: 17, weight: .medium)).foregroundStyle(FR.ink).frame(width: 44, height: 44)
            }
            .glassEffect(.regular.interactive(), in: .circle)
            .accessibilityLabel("Notifications")
        }
        .padding(.top, 4)
    }

    @ViewBuilder func calls(_ reader: ScrollViewProxy) -> some View {
        MarginHeadline(margin: payload.projectedMargin, note: payload.matchup.note)
            .padding(.top, 18)
        SeasonStrip(results: payload.mySeason, week: payload.week.week, projected: payload.projectedMargin,
                    regular: payload.league.regularSeasonWeeks, playoffs: payload.league.playoffWeeks,
                    record: payload.seasonRecord, span: payload.weekSpan)
            .padding(.top, 8)
        HStack {
            Text("▶ \(payload.calls.count) clip\(payload.calls.count == 1 ? "" : "s") to review").monoLabel(bold: true, color: FR.ink)
            Spacer()
            Button { withAnimation { reader.scrollTo("board", anchor: .top) } } label: {
                Text("\(payload.setCount) set · board ↓").monoLabel()
            }
        }
        .padding(.top, 18).padding(.horizontal, 4).padding(.bottom, 10)
        VStack(spacing: 8) {
            ForEach(Array(payload.calls.enumerated()), id: \.element.id) { i, call in
                NavigationLink(value: route(for: call)) { ClipCard(call, index: i, in: payload) }
                    .buttonStyle(.plain)
            }
        }
        HStack {
            Text("▶ The board").monoLabel(bold: true, color: FR.ink)
            Spacer()
            Text("Tap a player").monoLabel()
        }
        .padding(.top, 22).padding(.horizontal, 4).padding(.bottom, 10)
        .id("board")
        LineupBoard(payload)
        BoardLegend().padding(.top, 10).padding(.leading, 4)
    }

    /// A start/sit clip opens its Player case; a health clip opens the injury page (round 18).
    func route(for call: Call) -> Route {
        call.kind == .health ? .injury(player: call.players[0], call: call.id, back: "Week") : .playerCase(call: call.id)
    }

    /// For simulator screenshots: `-FRRoute case|matchup|line|props|injury|game` opens that
    /// page of the first start/sit call (the injury page: the first health call).
    func devRoute() {
        let args = ProcessInfo.processInfo.arguments
        guard let i = args.firstIndex(of: "-FRRoute"), i + 1 < args.count, path.isEmpty else { return }
        guard let call = payload.calls.first(where: { $0.kind == .startSit }) else { return }
        let pid = call.players[0], gid = payload.players[pid]?.game ?? ""
        let health = payload.calls.first { $0.kind == .health }
        let routes: [Route] = switch args[i + 1] {
        case "case": [.playerCase(call: call.id)]
        case "matchup": [.playerCase(call: call.id), .matchup(player: pid, call: call.id)]
        case "line": [.playerCase(call: call.id), .gameLine(player: pid, call: call.id)]
        case "props": [.playerCase(call: call.id), .props(player: pid, call: call.id)]
        case "injury": health.map { [.injury(player: $0.players[0], call: $0.id, back: "Week")] } ?? []
        case "game": [.playerCase(call: call.id), .game(game: gid, back: "Case")]
        default: []
        }
        for r in routes { path.append(r) }
    }

    /// For simulator screenshots: `-FRScroll board` starts scrolled to the board.
    func devScroll(_ reader: ScrollViewProxy) {
        let args = ProcessInfo.processInfo.arguments
        if let i = args.firstIndex(of: "-FRScroll"), i + 1 < args.count {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { reader.scrollTo(args[i + 1], anchor: .top) }
        }
    }
}

#Preview {
    FR.registerFonts()
    return ThisWeekView(payload: .week11Sample).preferredColorScheme(.dark)
}
