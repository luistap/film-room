import FilmRoomKit
import FilmRoomLive
import Observation
import SwiftUI

/// Which week the app shows and where it came from. Luis's labeling rule (real, stand-in or
/// sample, always said) covers the whole screen too: when the app isn't showing a fresh read
/// of the user's own week, a notice says what it is showing instead.
///
/// At launch: the saved copy of the last read if there is one, otherwise the week 11
/// sample. Then a read from Supabase on launch, on coming back to the foreground and every
/// five minutes while open (the server writes hourly and at each lock).
///
/// Several leagues (Luis, Nov 29, r20b row 1 A): the tabs show one league at a time, the
/// league pill switches (LeaguePill), and the pick is remembered on this phone. Each read
/// fetches every league's newest week, so switching is instant, and keeps a copy of each.
@MainActor @Observable
final class WeekModel {
    enum Source: Equatable { case sample, saved, live }

    private(set) var payload: WeekPayload = .week11Sample
    private(set) var source: Source = .sample
    private(set) var signedIn = false
    /// Google's sheet is up.
    private(set) var signingIn = false
    /// Why the last sign-in didn't finish, until the next try.
    private(set) var signInProblem: String?
    /// The welcome's "Look at a sample week first": the tabs, on the sample, until a launch.
    private(set) var browsingSample = false
    /// The first run (OnboardingView), while a signed-in account has no league yet, or to
    /// add one from the league pill.
    private(set) var onboarding: OnboardingModel?
    /// The account's leagues, first added first.
    private(set) var leagues: [AccountLeague] = []
    /// The league the tabs show (leagues.id).
    private(set) var leagueID: String? = UserDefaults.standard.string(forKey: WeekModel.pickKey)
    /// Why the last read failed, until a read succeeds.
    private(set) var problem: String?
    /// `-FRSample`: the sample only, nothing read or saved (design screenshots, previews).
    let sampleOnly: Bool
    /// Debug builds, `-FRPayloadFile <path>`: that payload only, nothing read or saved (a
    /// payload the server hasn't written, for simulator screenshots). Its name is the notice.
    private(set) var file: String?

    @ObservationIgnored private let live: WeekSource?
    @ObservationIgnored private var weeks: [String: LiveWeek] = [:]
    @ObservationIgnored private var adopted = false
    private static let pickKey = "FRLeagueID"
    /// Debug builds: a demo session is waiting to be taken over (ops/sim/signin), so the welcome
    /// doesn't flash first. `-FRWelcome` shows the welcome even when signed in (screenshots,
    /// trying Google over the demo session).
    private var awaitingDemo = false
    private var forceWelcome = false
    /// Debug builds, `-FROnboarding`: the first run even with a league (screenshots, trying it).
    @ObservationIgnored private var forceOnboarding = false

    init(arguments: [String] = ProcessInfo.processInfo.arguments) {
        sampleOnly = arguments.contains("-FRSample")
        var loaded: (payload: WeekPayload, name: String)?
        #if DEBUG
        if let i = arguments.firstIndex(of: "-FRPayloadFile"), i + 1 < arguments.count {
            let url = URL(fileURLWithPath: arguments[i + 1])
            if let data = try? Data(contentsOf: url), let p = try? WeekPayload.decode(data) {
                loaded = (p, url.lastPathComponent)
            }
        }
        #endif
        live = sampleOnly || loaded != nil ? nil : WeekSource()
        signedIn = live?.signedIn ?? false
        #if DEBUG
        awaitingDemo = live != nil && !(ProcessInfo.processInfo.environment["FR_REFRESH_TOKEN"] ?? "").isEmpty
        forceWelcome = live != nil && arguments.contains("-FRWelcome")
        forceOnboarding = live != nil && arguments.contains("-FROnboarding")
        #endif
        if let loaded {
            payload = loaded.payload
            file = loaded.name
        } else if !sampleOnly, let week = Self.saved(leagueID).load() ?? SavedWeek().load() {
            payload = week.payload
            source = .saved
        }
    }

    /// One saved copy per league (the first build kept one, `week.json`: read as a fallback).
    private static func saved(_ league: String?) -> SavedWeek {
        guard let league else { return SavedWeek() }
        return SavedWeek(file: URL.applicationSupportDirectory.appending(path: "FilmRoom/weeks/\(league).json"))
    }

    /// The league pill's menu, once the account's leagues are known.
    var leagueChoice: LeagueChoice? {
        guard !leagues.isEmpty else { return nil }
        return LeagueChoice(
            leagues: leagues, selected: leagueID,
            select: { [weak self] id in self?.select(id) },
            add: { [weak self] in self?.addLeague() }
        )
    }

    /// Show another of the account's leagues: its last read at once, then a fresh one.
    func select(_ id: String) {
        guard id != leagueID, leagues.contains(where: { $0.id == id }) else { return }
        leagueID = id
        UserDefaults.standard.set(id, forKey: Self.pickKey)
        if let week = weeks[id] ?? Self.saved(id).load() {
            payload = week.payload
            source = .saved
        }
        Task { await refresh() }
    }

    /// The league pill's "Add a league": the first run's steps, from where you play.
    func addLeague() {
        startOnboarding()
    }

    /// Changes only with the week, so a new week starts every tab fresh while an hourly
    /// update keeps your place.
    var weekKey: String { "\(leagueID ?? "")-\(payload.league.season)-\(payload.week.week)" }

    /// The welcome (WelcomeView) stands in for the tabs while no one is signed in, unless the
    /// app is showing a sample or file on purpose or the person chose the sample week.
    var showsWelcome: Bool {
        guard live != nil, !browsingSample else { return false }
        // while Google's sheet is up and the week is first read, the welcome stays
        return signingIn || forceWelcome || (!signedIn && !awaitingDemo)
    }

    var showsOnboarding: Bool { !showsWelcome && onboarding != nil }

    private func startOnboarding() {
        guard onboarding == nil, let live else { return }
        onboarding = OnboardingModel(
            server: live.leagues, accountLeagues: { try await live.accountLeagues() },
            cancellable: !leagues.isEmpty,
            done: { [weak self] in Task { await self?.finishOnboarding() } }
        )
    }

    private func finishOnboarding() async {
        let newest = onboarding?.added.last?.id
        forceOnboarding = false
        onboarding = nil
        if let newest { // show the league just added
            leagueID = newest
            UserDefaults.standard.set(newest, forKey: Self.pickKey)
        }
        await refresh()
    }

    func browseSample() {
        browsingSample = true
    }

    /// Continue with Google, then read the week.
    func signIn() async {
        guard let live, !signingIn else { return }
        signingIn = true
        signInProblem = nil
        defer { signingIn = false }
        do {
            try await live.signInWithGoogle()
            signedIn = live.signedIn
            forceWelcome = false
        } catch {
            signInProblem = SignInFailure.from(error)?.message
            return
        }
        await refresh() // before the welcome goes: a new account goes to the first run
    }

    func refresh() async {
        guard let live else { return }
        do {
            #if DEBUG
            // ops/sim/signin launches the app with a session the Mac opened for the demo
            // account; take it over once per launch. Release builds ignore it.
            if !adopted, let token = ProcessInfo.processInfo.environment["FR_REFRESH_TOKEN"], !token.isEmpty {
                adopted = true
                defer { awaitingDemo = false }
                try await live.adopt(refreshToken: token)
            }
            #endif
            signedIn = live.signedIn
            guard signedIn else { return }
            if forceOnboarding { startOnboarding() }
            leagues = try await live.accountLeagues()
            guard let pick = leagues.first(where: { $0.id == leagueID }) ?? leagues.first else {
                startOnboarding() // a new account: add a league first
                return
            }
            if pick.id != leagueID {
                leagueID = pick.id
                UserDefaults.standard.set(pick.id, forKey: Self.pickKey)
            }
            for lg in [pick] + leagues.filter({ $0.id != pick.id }) {
                guard let week = try await live.newest(league: lg.id) else { continue }
                weeks[lg.id] = week
                try? Self.saved(lg.id).save(week)
            }
            guard leagueID == pick.id, let week = weeks[pick.id] else {
                if leagueID == pick.id { problem = "no week written for this league yet" }
                return
            }
            payload = week.payload
            source = .live
            problem = nil
        } catch {
            signedIn = live.signedIn
            problem = Self.describe(error)
        }
    }

    /// What the notice says, or nil when the screen shows a fresh read.
    var notice: String? {
        if let file { return "File \(file) · week \(payload.week.week)" }
        if sampleOnly { return nil }
        let week = "week \(payload.week.week)"
        switch source {
        case .sample:
            return signedIn ? "Sample \(week) · \(problem ?? "reading your week…")" : "Sample \(week) · not signed in"
        case .saved, .live:
            guard let why = signedIn ? problem : "not signed in" else { return nil }
            let at = payload.generatedAt.formatted(.dateTime.weekday(.abbreviated).hour().minute())
            return "Saved \(week) from \(at) · \(why)"
        }
    }

    private static func describe(_ error: Error) -> String {
        if case PayloadError.unsupportedVersion = error { return "update the app to read this week" }
        if let url = error as? URLError {
            return url.code == .notConnectedToInternet ? "offline" : "can't reach the server"
        }
        return "couldn't read your week"
    }
}

/// The one-line notice at the top of each tab when the screen isn't a fresh read of your
/// week. Each page places it (This Week pins it over its scroll view, the map puts it above
/// its top bar): an inset around the tab view doesn't reach the pages, which lay out their
/// own tops.
struct DataNotice: View {
    let text: String

    var body: some View {
        HStack(spacing: 6) {
            Circle().fill(FR.orange).frame(width: 6, height: 6)
            Text(text).monoLabel(10, bold: true, color: FR.orange).lineLimit(1).minimumScaleFactor(0.8)
        }
        .padding(.horizontal, 12).frame(height: 26)
        .background(FR.bg.opacity(0.9), in: .capsule)
        .overlay(Capsule().strokeBorder(FR.orange.opacity(0.35)))
        .accessibilityElement(children: .combine)
    }
}

extension EnvironmentValues {
    /// WeekModel.notice, set once on the tab view.
    @Entry var dataNotice: String? = nil
}
