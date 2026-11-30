import Auth
import FilmRoomKit
import Foundation
import PostgREST

// The app's Supabase side: the signed-in user's week rows (public.week_payloads), which only
// the server writes and row-level security lets each user read for themselves alone.
//
// Sign-in: Continue with Google (Nov 28), Supabase's Google sign-in in a system web sheet.
// Until it is tied to a Google account, the demo account (Luis, Nov 24; a hand-made user with
// no password) is signed in by the Mac, which opens its session with the server key and hands
// it to the simulator app (ops/sim/signin). Either way the session lives in the keychain and
// refreshes itself; the reading below is the same.

public struct LiveConfig: Sendable {
    public let url: URL
    public let publishableKey: String
    /// The add-a-league endpoint (LeagueServer), on Railway beside the writer.
    public let server: URL

    /// Film Room's project. A publishable key is meant to ship inside apps: on its own it
    /// reads nothing (the app roles have no grants without a signed-in user's rows). New
    /// sign-ups are off until in-app deletion ships (then on, Google only: Nov 30, Luis).
    public static let filmRoom = LiveConfig(
        url: URL(string: "https://uhogtmazyxygnfccgrsv.supabase.co")!,
        publishableKey: "sb_publishable_Lo-AOaX5Z66Ou48tNod3Qg_RrBAWxdv",
        server: URL(string: "https://tick-production-c1ab6d00.up.railway.app")!
    )
}

/// One week row's payload, decoded, with the exact JSON kept for the saved copy.
public struct LiveWeek: Sendable {
    public let payload: WeekPayload
    public let data: Data

    public init(data: Data) throws {
        self.payload = try WeekPayload.decode(data)
        self.data = data
    }
}

public enum LiveError: Error, Equatable {
    /// The response wasn't the rows asked for.
    case badResponse
}

public final class WeekSource: Sendable {
    let auth: AuthClient
    let rest: PostgrestClient
    /// Preview and save a league, delete the account, as the signed-in user.
    public let leagues: LeagueServer

    public init(_ config: LiveConfig = .filmRoom, storage: any AuthLocalStorage = KeychainLocalStorage()) {
        let headers = ["apikey": config.publishableKey]
        let auth = AuthClient(
            url: config.url.appending(path: "auth/v1"), headers: headers, localStorage: storage
        )
        self.auth = auth
        self.leagues = LeagueServer(base: config.server, token: { try await auth.session.accessToken })
        // Each read carries the user's access token, refreshed by Auth when it has expired.
        self.rest = PostgrestClient(
            url: config.url.appending(path: "rest/v1"), headers: headers,
            fetch: { request in
                var request = request
                let token = try await auth.session.accessToken
                request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
                return try await URLSession.shared.data(for: request)
            }
        )
    }

    /// Whether a session is stored (it may need a refresh, which the next read does).
    public var signedIn: Bool { auth.currentSession != nil }

    /// Who is signed in, for Settings › Account: the email Google shared (read-only, Nov 25)
    /// and whether the account signs in with Google.
    public var account: (email: String?, google: Bool)? {
        guard let user = auth.currentSession?.user else { return nil }
        return (user.email, user.identities?.contains { $0.provider == "google" } ?? false)
    }

    /// Forgets the session on this phone only (after the server deleted the account).
    public func forgetSession() async {
        try? await auth.signOut(scope: .local)
    }

    /// Takes over a session the Mac opened for the demo account (ops/sim/signin).
    public func adopt(refreshToken: String) async throws {
        _ = try await auth.refreshSession(refreshToken: refreshToken)
    }

    /// Where the Google sign-in comes back to the app. Supabase only sends it here if its
    /// Redirect URLs list has it (Authentication → URL Configuration).
    public static let callback = URL(string: "utcs.filmroom://login-callback")!

    /// Continue with Google: Google's page in a system sheet, then Supabase trades the code it
    /// sends back for a session (PKCE), kept in the keychain. New sign-ups are off, so only a
    /// Google account already tied to a Film Room user gets in (SignInFailure.notOnFilmRoom).
    @MainActor
    public func signInWithGoogle() async throws {
        try await auth.signInWithOAuth(provider: .google, redirectTo: Self.callback)
    }

    /// The user's leagues, with each one's name and platform.
    public func accountLeagues() async throws -> [AccountLeague] {
        let response = try await rest.from("league_members")
            .select("league_id,team_id,leagues(name,platform)")
            .order("created_at")
            .execute()
        return try JSONDecoder().decode([AccountLeague].self, from: response.data)
    }

    /// The newest week row the user has in a league (highest season, then week): the week in
    /// play, since the server writes that one. nil when there is no row yet. Without a league,
    /// any league's (one league only: with several, This Week shows the one picked, Nov 29).
    public func newest(league: String? = nil) async throws -> LiveWeek? {
        var query = rest.from("week_payloads").select("season,week,payload")
        if let league { query = query.eq("league_id", value: league) }
        let response = try await query
            .order("season", ascending: false)
            .order("week", ascending: false)
            .limit(1)
            .execute()
        return try Self.firstRow(response.data)
    }

    /// The first row's payload in a PostgREST response (an array of rows), or nil for none.
    static func firstRow(_ body: Data) throws -> LiveWeek? {
        guard let rows = try JSONSerialization.jsonObject(with: body) as? [[String: Any]] else {
            throw LiveError.badResponse
        }
        guard let row = rows.first else { return nil }
        guard let payload = row["payload"] as? [String: Any] else { throw LiveError.badResponse }
        return try LiveWeek(data: JSONSerialization.data(withJSONObject: payload, options: [.sortedKeys]))
    }
}

/// The last week read, saved so the app opens on it (and works offline) before the next read.
/// Later this moves to the App Group container, where the widgets read it.
public struct SavedWeek: Sendable {
    public let file: URL

    public init(file: URL = URL.applicationSupportDirectory.appending(path: "FilmRoom/week.json")) {
        self.file = file
    }

    /// The saved week, or nil if there is none or this build can't read it.
    public func load() -> LiveWeek? {
        guard let data = try? Data(contentsOf: file) else { return nil }
        return try? LiveWeek(data: data)
    }

    public func save(_ week: LiveWeek) throws {
        try FileManager.default.createDirectory(
            at: file.deletingLastPathComponent(), withIntermediateDirectories: true
        )
        try week.data.write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }
}
