import FilmRoomKit
import FilmRoomLive
import Foundation
import Observation
import UserNotifications

/// The first run after sign-in: round 20's B, Title cards (picked Nov 28; design/gen/sysgen/
/// r20.js). Where you play, sign in to ESPN, your ESPN leagues, your leagues, alerts.
/// Adding an ESPN league is signing in to ESPN, only (Luis, Nov 29): ESPN's page in a sheet
/// hands its two sign-in cookies to Film Room's server (LeagueServer), which lists every
/// football league ESPN has the fan in, with their team, public or private. Adding one
/// writes its first week at once, so This Week is filled when this ends. ESPN alone works
/// (Sleeper and Yahoo show, not yet working).
@MainActor @Observable
final class OnboardingModel {
    enum Step: Equatable { case platform, espnSignIn, espnLeagues, leagues, alerts }

    /// A league added in this run.
    struct Added: Identifiable, Equatable {
        let id: String // leagues.id
        let name: String
        let size: Int
        let team: LeagueTeam?
        let firstWeek: SavedLeague.FirstWeek
    }

    private(set) var step: Step = .platform
    /// ESPN's sign-in sheet is up.
    var showingESPN = false
    /// Signed in to ESPN; the server is reading the leagues.
    private(set) var finding = false
    /// The fan's ESPN leagues, once listed.
    private(set) var espn: [ESPNLeague]?
    /// The leagues to add (ESPN league IDs).
    var picked: Set<String> = []
    private(set) var adding = false
    /// Why the last step didn't work, in words to show.
    private(set) var problem: String?
    private(set) var added: [Added] = []
    /// Leagues already on the account when they were added here (not added in this run).
    private(set) var earlier: [AccountLeague] = []

    @ObservationIgnored private let server: LeagueServer
    @ObservationIgnored private let accountLeagues: () async throws -> [AccountLeague]
    @ObservationIgnored private let done: () -> Void
    @ObservationIgnored private var history: [Step] = []
    /// Opened from the league pill on an account that already has a league: the first step
    /// offers the way back to This Week.
    let cancellable: Bool
    /// Settings › Account, for an account with no league yet: the league pill isn't there,
    /// and deleting the account has to be reachable (Proposed, Nov 30).
    let openSettings: () -> Void

    init(server: LeagueServer, accountLeagues: @escaping () async throws -> [AccountLeague],
         cancellable: Bool = false, openSettings: @escaping () -> Void = {}, done: @escaping () -> Void) {
        self.server = server
        self.accountLeagues = accountLeagues
        self.cancellable = cancellable
        self.openSettings = openSettings
        self.done = done
    }

    func cancel() {
        done()
    }

    /// The film strip's frame: 0 sign in, 1 league, 2 team, 3 alerts.
    var stripStep: Int {
        switch step {
        case .platform, .espnSignIn: 1
        case .espnLeagues, .leagues: 2
        case .alerts: 3
        }
    }

    var canGoBack: Bool { !history.isEmpty && !adding && !finding }

    func back() {
        guard let last = history.popLast() else { return }
        problem = nil
        step = last
    }

    private func go(_ next: Step) {
        history.append(step)
        problem = nil
        step = next
    }

    // MARK: Where you play

    func chooseESPN() {
        if espn == nil {
            go(.espnSignIn)
        } else {
            go(.espnLeagues)
            Task { await relist() }
        }
    }

    // MARK: Sign in to ESPN

    func openESPN() {
        problem = nil
        showingESPN = true
    }

    func closeESPN() {
        showingESPN = false
    }

    /// The sheet saw ESPN's sign-in cookies: hand them to the server, which keeps them and
    /// lists the leagues.
    func espnSignedIn(swid: String, espnS2: String) async {
        showingESPN = false
        finding = true
        defer { finding = false }
        do {
            list(try await server.signInToESPN(swid: swid, espnS2: espnS2))
            if step != .espnLeagues { go(.espnLeagues) }
        } catch {
            problem = Self.words(error)
        }
    }

    private func relist() async {
        finding = true
        defer { finding = false }
        do {
            list(try await server.espnLeagues())
        } catch {
            problem = Self.words(error)
        }
    }

    /// Every league with a team of yours that isn't on the account yet starts picked.
    private func list(_ leagues: [ESPNLeague]) {
        espn = leagues
        picked = Set(leagues.filter { $0.team != nil && !$0.added }.map(\.id))
    }

    func toggle(_ league: ESPNLeague) {
        guard league.team != nil, !league.added else { return }
        if picked.contains(league.id) { picked.remove(league.id) } else { picked.insert(league.id) }
    }

    func signInAgain() {
        espn = nil
        picked = []
        if step == .espnLeagues { back() }
        openESPN()
    }

    // MARK: Your ESPN leagues

    func addPicked() async {
        guard !adding else { return }
        let order = (espn ?? []).filter { picked.contains($0.id) }
        guard !order.isEmpty else {
            await afterAdding()
            return
        }
        adding = true
        problem = nil
        defer { adding = false }
        var failed: [String] = []
        for lg in order {
            do {
                let saved = try await server.addESPNLeague(lg.leagueID)
                added.removeAll { $0.id == saved.league.id }
                added.append(Added(id: saved.league.id, name: saved.league.name, size: lg.size, team: lg.team, firstWeek: saved.week))
                picked.remove(lg.id)
            } catch {
                failed.append(lg.name)
                problem = Self.words(error)
            }
        }
        if failed.isEmpty || !added.isEmpty {
            if !failed.isEmpty { problem = "Not added: \(failed.joined(separator: ", ")). \(problem ?? "")" }
            await afterAdding()
        }
    }

    private func afterAdding() async {
        earlier = ((try? await accountLeagues()) ?? earlier).filter { lg in !added.contains { $0.id == lg.id } }
        go(.leagues)
    }

    // MARK: Your leagues

    func addAnother() {
        go(.platform)
    }

    func continueFromLeagues() async {
        let settings = await UNUserNotificationCenter.current().notificationSettings()
        if settings.authorizationStatus == .notDetermined {
            go(.alerts)
        } else {
            done()
        }
    }

    // MARK: Alerts

    func turnOnAlerts() async {
        _ = try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .badge, .sound])
        done()
    }

    func notNow() {
        done()
    }

    // MARK: Words

    static func words(_ error: any Error) -> String {
        if let r = error as? ServerRefusal {
            switch r.code {
            case "signed_out":
                return "You’ve been signed out of Film Room. Close it and sign in again."
            default:
                return r.message
            }
        }
        if let url = error as? URLError {
            return url.code == .notConnectedToInternet ? "You’re offline." : "Film Room’s server didn’t answer. Try again."
        }
        return "Something went wrong. Try again."
    }
}

extension Record {
    /// "8–1", or "6–6–1" with a tie.
    var label: String { ties > 0 ? "\(wins)–\(losses)–\(ties)" : "\(wins)–\(losses)" }
}
