import FilmRoomKit
import SwiftUI

/// This Week, as round 7 drew it (DESIGN.md "Visual design"), with round 12's league pill
/// and round 15's clip rails: the head-to-head, the projected margin under the marker, the
/// season strip, the clips to review, and the lineup on the board. A clip opens its Player
/// case as a full page.
struct ThisWeekView: View {
    let payload: WeekPayload
    @State private var mode: Mode = .calls

    enum Mode: String, CaseIterable { case calls = "Calls", matchup = "Matchup" }

    var body: some View {
        NavigationStack {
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
                        ScoreBar(me: payload.myTeam, them: payload.opponent,
                                 mine: payload.matchup.myScore ?? payload.matchup.myProjected,
                                 theirs: payload.matchup.theirScore ?? payload.matchup.theirProjected,
                                 live: payload.matchup.myScore != nil)
                        switch mode {
                        case .calls: calls(reader)
                        case .matchup: matchupNotYet
                        }
                    }
                    .padding(.horizontal, 18)
                    .padding(.bottom, 40)
                }
                .scrollIndicators(.hidden)
                .onAppear { devScroll(reader) }
            }
            .background(FilmBackground())
            .toolbar(.hidden, for: .navigationBar)
            .navigationDestination(for: String.self) { id in
                if let call = payload.calls.first(where: { $0.id == id }) {
                    PlayerCaseStub(call: call, payload: payload)
                }
            }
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
                NavigationLink(value: call.id) { ClipCard(call, index: i, in: payload) }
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

    var matchupNotYet: some View {
        Text("Matchup: ESPN's head-to-head view, live on game days. Next after the Player case.")
            .font(.system(size: 15)).foregroundStyle(FR.sub)
            .padding(.top, 24)
    }

    /// For simulator screenshots: `-FRScroll board` starts scrolled to the board.
    func devScroll(_ reader: ScrollViewProxy) {
        let args = ProcessInfo.processInfo.arguments
        if let i = args.firstIndex(of: "-FRScroll"), i + 1 < args.count {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { reader.scrollTo(args[i + 1], anchor: .top) }
        }
    }
}

/// Stand-in for the Player case (next): a full page with a back button.
struct PlayerCaseStub: View {
    let call: Call
    let payload: WeekPayload

    var body: some View {
        ZStack {
            FilmBackground()
            VStack(alignment: .leading, spacing: 12) {
                Text(call.label(index: 0)).monoLabel()
                Text(call.title(in: payload).uppercased()).font(FR.cond(34, .bold)).foregroundStyle(FR.ink)
                Text(call.summary).font(.system(size: 15)).foregroundStyle(FR.sub)
                Text("The Player case comes next: the chalk scoreboard, one row per signal, How they score, and the five round 18 pages under it.")
                    .font(.system(size: 15)).foregroundStyle(FR.muted)
                Spacer()
            }
            .padding(18)
        }
        .navigationTitle("Case")
        .navigationBarTitleDisplayMode(.inline)
    }
}

#Preview {
    FR.registerFonts()
    return ThisWeekView(payload: .week11Sample).preferredColorScheme(.dark)
}
