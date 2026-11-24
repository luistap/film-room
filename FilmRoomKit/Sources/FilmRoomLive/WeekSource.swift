import Auth
import FilmRoomKit
import Foundation
import PostgREST

// The app's Supabase side: the signed-in user's week rows (public.week_payloads), which only
// the server writes and row-level security lets each user read for themselves alone.
//
// Sign-in, for now, is the demo account (Luis, Nov 24): a hand-made user with no password,
// whose session the Mac opens with the server key and hands to the simulator app
// (ops/sim/signin). The session then lives in the keychain and refreshes itself. Sign in
// with Apple and Google replace this later; the reading below stays.

public struct LiveConfig: Sendable {
    public let url: URL
    public let publishableKey: String

    /// Film Room's project. A publishable key is meant to ship inside apps: on its own it
    /// reads nothing (the app roles have no grants without a signed-in user's rows), and
    /// new sign-ups are off.
    public static let filmRoom = LiveConfig(
        url: URL(string: "https://uhogtmazyxygnfccgrsv.supabase.co")!,
        publishableKey: "sb_publishable_Lo-AOaX5Z66Ou48tNod3Qg_RrBAWxdv"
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

    public init(_ config: LiveConfig = .filmRoom, storage: any AuthLocalStorage = KeychainLocalStorage()) {
        let headers = ["apikey": config.publishableKey]
        let auth = AuthClient(
            url: config.url.appending(path: "auth/v1"), headers: headers, localStorage: storage
        )
        self.auth = auth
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

    /// Takes over a session the Mac opened for the demo account (ops/sim/signin).
    public func adopt(refreshToken: String) async throws {
        _ = try await auth.refreshSession(refreshToken: refreshToken)
    }

    /// The newest week row the user has (highest season, then week): the week in play,
    /// since the server writes that one. nil when the user has no rows yet.
    public func newest() async throws -> LiveWeek? {
        let response = try await rest.from("week_payloads")
            .select("season,week,payload")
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
