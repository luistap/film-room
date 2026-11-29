import FilmRoomKit
import FilmRoomLive
import Foundation
import Observation
import UserNotifications

/// The first run after sign-in: round 20's B, Title cards (picked Nov 28; design/gen/sysgen/
/// r20.js). Where you play, your ESPN league, your team, your leagues, alerts. ESPN alone works
/// (Luis, Nov 28: Sleeper and Yahoo show but don't work yet), and public leagues alone until
/// ESPN's sign-in sheet. Saving a league is the endpoint's job (LeagueServer): it writes the
/// first week at once, so This Week is filled when this ends.
@MainActor @Observable
final class OnboardingModel {
    enum Step: Equatable { case platform, espn, team, leagues, alerts }

    /// A league added in this run, with what the preview showed about it.
    struct Added: Identifiable, Equatable {
        let id: String // leagues.id
        let name: String
        let teams: Int
        let team: LeaguePreview.Team?
        let firstWeek: SavedLeague.FirstWeek
    }

    private(set) var step: Step = .platform
    var link = "" { didSet { linkChanged() } }
    private(set) var preview: LeaguePreview?
    var teamID: String?
    private(set) var looking = false
    private(set) var saving = false
    /// Why the last lookup or save didn't work, in words to show.
    private(set) var problem: String?
    private(set) var added: [Added] = []
    /// Leagues already on the account when this run started (not added here).
    private(set) var earlier: [AccountLeague] = []

    @ObservationIgnored private let server: LeagueServer
    @ObservationIgnored private let accountLeagues: () async throws -> [AccountLeague]
    @ObservationIgnored private let done: () -> Void
    @ObservationIgnored private var history: [Step] = []
    @ObservationIgnored private var lookup: Task<Void, Never>?
    @ObservationIgnored private var looked: String?

    init(server: LeagueServer, accountLeagues: @escaping () async throws -> [AccountLeague], done: @escaping () -> Void) {
        self.server = server
        self.accountLeagues = accountLeagues
        self.done = done
    }

    /// The film strip's frame: 0 sign in, 1 league, 2 team, 3 alerts.
    var stripStep: Int {
        switch step {
        case .platform, .espn: 1
        case .team, .leagues: 2
        case .alerts: 3
        }
    }

    var canGoBack: Bool { !history.isEmpty && !saving }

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
        go(.espn)
    }

    // MARK: Your ESPN league

    /// A link looks itself up once typing or pasting stops for a moment.
    private func linkChanged() {
        lookup?.cancel()
        let text = link.trimmingCharacters(in: .whitespacesAndNewlines)
        guard text != looked else { return }
        preview = nil
        problem = nil
        guard !text.isEmpty else {
            looking = false
            return
        }
        lookup = Task { [weak self] in
            try? await Task.sleep(for: .milliseconds(600))
            guard !Task.isCancelled else { return }
            await self?.lookUp(text)
        }
    }

    private func lookUp(_ text: String) async {
        looking = true
        defer { looking = false }
        do {
            let found = try await server.preview(link: text)
            guard !Task.isCancelled else { return }
            looked = text
            preview = found
            teamID = found.teamHint
        } catch {
            guard !Task.isCancelled else { return }
            problem = Self.words(error)
        }
    }

    func clearLink() {
        looked = nil
        link = ""
        teamID = nil
    }

    func addLeague() {
        guard preview != nil else { return }
        go(.team)
    }

    // MARK: Your team

    func saveTeam() async {
        guard let preview, let teamID, let looked, !saving else { return }
        saving = true
        problem = nil
        defer { saving = false }
        do {
            let saved = try await server.save(link: looked, teamID: teamID)
            added.removeAll { $0.id == saved.league.id }
            added.append(Added(
                id: saved.league.id, name: saved.league.name, teams: preview.teams.count,
                team: preview.teams.first { $0.id == teamID }, firstWeek: saved.week
            ))
            earlier = ((try? await accountLeagues()) ?? earlier).filter { lg in !added.contains { $0.id == lg.id } }
            go(.leagues)
        } catch {
            problem = Self.words(error)
        }
    }

    // MARK: Your leagues

    func addAnother() {
        clearLink()
        preview = nil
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
            case "private":
                return "That league is private. Film Room reads public ESPN leagues for now; signing in to ESPN comes next."
            case "signed_out":
                return "You’ve been signed out. Close Film Room and sign in again."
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
