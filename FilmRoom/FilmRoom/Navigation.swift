import FilmRoomKit
import SwiftUI

/// Every full page under This Week (Luis, Nov 21: full pages, not sheets). `back` is the
/// label on the page's back pill: where you came from.
enum Route: Hashable {
    case playerCase(call: String)
    case matchup(player: String, call: String)
    case gameLine(player: String, call: String)
    case props(player: String, call: String)
    case injury(player: String, call: String?, back: String)
    case game(game: String, back: String)
}

struct RouteView: View {
    let route: Route
    let payload: WeekPayload

    var body: some View {
        Group {
            switch route {
            case let .playerCase(id):
                if let call = payload.call(id) { PlayerCaseView(call: call, payload: payload) }
            case let .matchup(pid, id):
                if let call = payload.call(id), let p = payload.players[pid], let m = p.matchup {
                    MatchupPage(player: p, detail: m, call: call, payload: payload)
                }
            case let .gameLine(pid, id):
                if let call = payload.call(id), let p = payload.players[pid], let g = payload.game(of: p) {
                    GameLinePage(player: p, game: g, call: call, payload: payload)
                }
            case let .props(pid, id):
                if let call = payload.call(id), let p = payload.players[pid], let props = p.props {
                    PropsPage(player: p, props: props, call: call, payload: payload)
                }
            case let .injury(pid, id, back):
                if let p = payload.players[pid] { InjuryPage(player: p, call: id.flatMap(payload.call), back: back, payload: payload) }
            case let .game(gid, back):
                if let g = payload.games[gid] { GamePage(game: g, back: back, payload: payload) }
            }
        }
        .toolbar(.hidden, for: .navigationBar)
    }
}

extension WeekPayload {
    func call(_ id: String) -> Call? { calls.first { $0.id == id } }
}

/// A full page: the film base, a scroll of content, the back pill in its header, the fade
/// under the clock.
struct FullPage<Content: View>: View {
    let content: Content
    @State private var position = ScrollPosition(edge: .top)
    init(@ViewBuilder _ content: () -> Content) { self.content = content() }
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) { content }
                .padding(.horizontal, 18)
                .padding(.top, 8)
                .padding(.bottom, 40)
        }
        .scrollIndicators(.hidden)
        .scrollPosition($position)
        .onAppear {
            // for simulator screenshots: `-FRPageY 900` starts the page scrolled 900 pt down
            let args = ProcessInfo.processInfo.arguments
            if let i = args.firstIndex(of: "-FRPageY"), i + 1 < args.count, let y = Double(args[i + 1]) {
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) { position.scrollTo(y: y) }
            }
        }
        .background(FilmBackground())
        .topFade()
    }
}
