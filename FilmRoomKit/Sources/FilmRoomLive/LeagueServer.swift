import FilmRoomKit
import Foundation

// The add-a-league endpoint on Railway (engine/src/filmroom/web.py): sign in to ESPN (Nov 29,
// Luis: the only way to add an ESPN league), list the fan's ESPN leagues, add one (the server
// writes its first week at once), delete the account. Every call carries the signed-in user's
// Supabase access token. Settings › Account (Nov 30): the ESPN status and signing out of ESPN.

/// A fantasy team as ESPN lists it.
public struct LeagueTeam: Decodable, Sendable, Equatable, Identifiable {
    public let id: String
    public let name: String
    public let abbrev: String
    public let manager: String
    /// Nil for an uploaded logo (it needs an ESPN sign-in to load); draw a monogram.
    public let logo: URL?
    public let record: Record
}

/// A football league ESPN has the signed-in fan in this season, with their team in it.
public struct ESPNLeague: Decodable, Sendable, Equatable, Identifiable {
    public let leagueID: String
    public let name: String
    public let season: Int
    public let size: Int
    /// Nil when ESPN doesn't show the fan owning a team here.
    public let team: LeagueTeam?
    /// Already on the account.
    public let added: Bool

    public var id: String { leagueID }

    enum CodingKeys: String, CodingKey {
        case leagueID = "league_id", name, season, size, team, added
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

/// Whether Film Room keeps an ESPN sign-in for you, and whether ESPN still takes it
/// (Settings › Account and the signed-out notice, Nov 30).
public struct ESPNStatus: Decodable, Sendable, Equatable {
    public let kept: Bool
    public let signedIn: Bool

    public init(kept: Bool, signedIn: Bool) {
        self.kept = kept
        self.signedIn = signedIn
    }

    enum CodingKeys: String, CodingKey {
        case kept, signedIn = "signed_in"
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

    /// Hands the server ESPN's two sign-in cookies; it keeps them (encrypted) and answers
    /// with every football league ESPN has the fan in.
    public func signInToESPN(swid: String, espnS2: String) async throws -> [ESPNLeague] {
        let r: LeagueList = try await call("POST", "v1/espn/signin", body: ["swid": swid, "espn_s2": espnS2])
        return r.leagues
    }

    /// The fan's ESPN leagues again, with the sign-in the server kept.
    public func espnLeagues() async throws -> [ESPNLeague] {
        let r: LeagueList = try await call("GET", "v1/espn/leagues", body: nil)
        return r.leagues
    }

    /// Adds one of them, with the fan's team; the server writes its first week at once.
    public func addESPNLeague(_ leagueID: String) async throws -> SavedLeague {
        try await call("POST", "v1/espn/leagues", body: ["league_id": leagueID])
    }

    /// Deletes the account and every row of it (and leagues no one else is in).
    public func deleteAccount() async throws {
        let _: Deleted = try await call("DELETE", "v1/account", body: nil)
    }

    /// Whether an ESPN sign-in is kept and ESPN still takes it.
    public func espnStatus() async throws -> ESPNStatus {
        try await call("GET", "v1/espn/status", body: nil)
    }

    /// Sign out of ESPN: the server deletes the kept sign-in. Leagues ESPN keeps private stop
    /// updating until the next sign-in.
    public func signOutOfESPN() async throws {
        let _: SignedOut = try await call("DELETE", "v1/espn/signin", body: nil)
    }

    private struct Deleted: Decodable { let deleted: Bool }
    private struct SignedOut: Decodable { let signedOut: Bool
        enum CodingKeys: String, CodingKey { case signedOut = "signed_out" }
    }
    private struct LeagueList: Decodable { let leagues: [ESPNLeague] }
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
