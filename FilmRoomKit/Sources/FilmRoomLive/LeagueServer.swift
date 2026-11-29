import FilmRoomKit
import Foundation

// The add-a-league endpoint on Railway (engine/src/filmroom/web.py, live Nov 29): preview a
// league from a link, save it with your team (the server writes your first week at once),
// delete the account. Every call carries the signed-in user's Supabase access token.

/// What ESPN says about a league before you add it.
public struct LeaguePreview: Decodable, Sendable, Equatable {
    public struct Team: Decodable, Sendable, Equatable, Identifiable {
        public let id: String
        public let name: String
        public let abbrev: String
        public let manager: String
        /// Nil for an uploaded logo (it needs an ESPN sign-in); draw a monogram.
        public let logo: URL?
        public let record: Record
    }

    public let platform: String
    public let season: Int
    public let name: String
    public let teams: [Team]
    /// The team the pasted link pointed at, when it named one the league has.
    public let teamHint: String?

    enum CodingKeys: String, CodingKey {
        case platform, season, name, teams, teamHint = "team_hint"
    }
}

/// A league saved to the account, and whether the server wrote its first week.
public struct SavedLeague: Decodable, Sendable, Equatable {
    public struct League: Decodable, Sendable, Equatable {
        public let id: String
        public let name: String
    }

    public struct FirstWeek: Decodable, Sendable, Equatable {
        public let written: Bool
        public let week: Int?
        public let calls: Int
    }

    public let league: League
    public let teamID: String
    public let season: Int
    public let week: FirstWeek

    enum CodingKeys: String, CodingKey {
        case league, teamID = "team_id", season, week
    }
}

/// The server said no, in words the app can show (web.py MESSAGES).
public struct ServerRefusal: Error, Equatable, Sendable {
    public let status: Int
    /// signed_out, bad_link, not_found, private, bad_team, slow_down, espn_down, server…
    public let code: String
    public let message: String
}

/// One league on the account (`league_members` with its `leagues` row; row-level security
/// returns only yours).
public struct AccountLeague: Decodable, Sendable, Equatable, Identifiable {
    public let leagueID: String
    public let teamID: String?
    public let name: String?
    public let platform: String

    public var id: String { leagueID }

    enum CodingKeys: String, CodingKey {
        case leagueID = "league_id", teamID = "team_id", leagues
    }

    enum LeagueKeys: String, CodingKey {
        case name, platform
    }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        leagueID = try c.decode(String.self, forKey: .leagueID)
        teamID = try c.decodeIfPresent(String.self, forKey: .teamID)
        let lg = try c.nestedContainer(keyedBy: LeagueKeys.self, forKey: .leagues)
        name = try lg.decodeIfPresent(String.self, forKey: .name)
        platform = try lg.decode(String.self, forKey: .platform)
    }
}

/// Sends a request and returns the body and status; swapped out in tests.
public typealias ServerFetch = @Sendable (URLRequest) async throws -> (Data, URLResponse)

/// The endpoint's calls, given a way to get the current access token.
public struct LeagueServer: Sendable {
    let base: URL
    let token: @Sendable () async throws -> String
    let fetch: ServerFetch

    public init(
        base: URL, token: @escaping @Sendable () async throws -> String,
        fetch: @escaping ServerFetch = { try await URLSession.shared.data(for: $0) }
    ) {
        self.base = base
        self.token = token
        self.fetch = fetch
    }

    public func preview(link: String) async throws -> LeaguePreview {
        try await call("POST", "v1/leagues/preview", body: ["link": link])
    }

    public func save(link: String, teamID: String) async throws -> SavedLeague {
        try await call("POST", "v1/leagues", body: ["link": link, "team_id": teamID])
    }

    /// Deletes the account and every row of it (and leagues no one else is in).
    public func deleteAccount() async throws {
        let _: Deleted = try await call("DELETE", "v1/account", body: nil)
    }

    private struct Deleted: Decodable { let deleted: Bool }
    private struct RefusalBody: Decodable { let error: String; let message: String }

    func call<T: Decodable>(_ method: String, _ path: String, body: [String: String]?) async throws -> T {
        var request = URLRequest(url: base.appending(path: path), timeoutInterval: 60) // a save writes a week (~7 s)
        request.httpMethod = method
        request.setValue("Bearer \(try await token())", forHTTPHeaderField: "Authorization")
        if let body {
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.httpBody = try JSONEncoder().encode(body)
        }
        let (data, response) = try await fetch(request)
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        guard (200..<300).contains(status) else {
            if let r = try? JSONDecoder().decode(RefusalBody.self, from: data) {
                throw ServerRefusal(status: status, code: r.error, message: r.message)
            }
            throw ServerRefusal(status: status, code: "server", message: "Film Room’s server had a problem. Try again in a minute.")
        }
        return try JSONDecoder().decode(T.self, from: data)
    }
}
