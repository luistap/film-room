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

/// A page under This Week with its back trail, read from `path` in this view's own body, so
/// the trail redraws whenever the stack changes (a destination closure isn't redrawn then).
struct TrailedRoute: View {
    let route: Route
    @Binding var path: [Route]
    let payload: WeekPayload

    var body: some View {
        RouteView(route: route, payload: payload)
            .environment(\.navTrail, Route.trail(for: route, in: $path))
    }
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

extension Route {
    /// This Week, the root of the stack, in the back trail.
    static let root = NavTrail.Crumb("Week", name: "This Week")

    /// The page in the back trail ("Case") and in the hold menu ("Player case").
    var crumb: NavTrail.Crumb {
        switch self {
        case .playerCase: NavTrail.Crumb("Case", name: "Player case")
        case .matchup: NavTrail.Crumb("Matchup")
        case .gameLine: NavTrail.Crumb("Game line")
        case .props: NavTrail.Crumb("Props")
        case .injury: NavTrail.Crumb("Injury")
        case .game: NavTrail.Crumb("Game")
        }
    }

    /// A page's place in `path`: the pages before it, and back to any of them (Dec 10, Luis).
    static func trail(for route: Route, in path: Binding<[Route]>) -> NavTrail {
        let level = path.wrappedValue.lastIndex(of: route) ?? path.wrappedValue.count
        let before = [root] + path.wrappedValue.prefix(level).map(\.crumb)
        return NavTrail(before: before, current: route.crumb.short) { k in
            path.wrappedValue = Array(path.wrappedValue.prefix(k))
        }
    }
}

/// A full page: the film base, a scroll of content, the back circle and trail in its header,
/// the fade under the clock. Scrolled past its header, the page folds into a floating bar
/// with back on it (Dec 10, Luis: the design canvas's idea 5).
struct FullPage<Content: View>: View {
    let content: Content
    @State private var position = ScrollPosition(edge: .top)
    @State private var heading: PageHeading?
    @State private var folded = false
    @Environment(\.navTrail) private var trail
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
        .onScrollGeometryChange(for: Bool.self) { $0.contentOffset.y + $0.contentInsets.top > 110 } action: { _, past in
            withAnimation(.snappy(duration: 0.25)) { folded = past }
        }
        .onPreferenceChange(PageHeadingKey.self) { value in MainActor.assumeIsolated { heading = value } }
        .background(FilmBackground())
        .topFade()
        .overlay(alignment: .top) {
            if folded, let heading {
                PageBar(heading: heading, crumb: trail?.current)
                    .padding(.horizontal, 12)
                    .transition(.move(edge: .top).combined(with: .opacity))
            }
        }
    }
}
