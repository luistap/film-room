import Foundation

// The engine-to-app contract: contract/week_payload.schema.json (version 1). One user's week
// in one league, as the server writes it to public.week_payloads. The engine owns every
// number; the app owns presentation. Keys are spelled out (no .convertFromSnakeCase): that
// strategy also rewrites dictionary keys, which would mangle ids like 2026_11_PIT_PHI.
// Signed numbers follow the color rule: positive helps the call's first player, the one in
// your lineup.

public struct WeekPayload: Codable, Sendable, Equatable {
    public var schemaVersion: Int
    public var generatedAt: Date
    public var league: League
    public var week: Week
    public var me: String
    public var teams: [String: Team]
    public var matchup: Matchup
    /// Finished weeks this season, oldest first (the season strip).
    public var mySeason: [WeekResult]
    public var lineup: [Slot]
    public var players: [String: Player]
    public var games: [String: Game]
    public var calls: [Call]
    public var history: History
    public var leagueMap: LeagueMap
    public var provenance: [Provenance]
    /// The Receipts tab; nil when the server hasn't written them (a payload from before Nov 24).
    public var receipts: Receipts?

    enum CodingKeys: String, CodingKey {
        case schemaVersion = "schema_version", generatedAt = "generated_at", league, week, me, teams,
             matchup, mySeason = "my_season", lineup, players, games, calls, history,
             leagueMap = "league_map", provenance, receipts
    }
}

// MARK: - Decoding

public enum PayloadError: Error, Equatable {
    /// The server wrote a version this build doesn't understand (update the app).
    case unsupportedVersion(Int)
}

extension WeekPayload {
    /// Decodes a payload, refusing a schema version this build doesn't know.
    public static func decode(_ data: Data) throws -> WeekPayload {
        struct Version: Decodable { let schema_version: Int }
        let version = try JSONDecoder().decode(Version.self, from: data).schema_version
        guard version == FilmRoomKit.payloadSchemaVersion else {
            throw PayloadError.unsupportedVersion(version)
        }
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .iso8601
        return try decoder.decode(WeekPayload.self, from: data)
    }

    public var myTeam: Team? { teams[me] }
    public var opponent: Team? { teams[matchup.opponent] }
    public func player(_ id: String) -> Player? { players[id] }
    public func game(of player: Player) -> Game? { player.game.flatMap { games[$0] } }
}

// MARK: - League, week, teams

public struct League: Codable, Sendable, Equatable {
    public enum Provider: String, Codable, Sendable { case espn, sleeper, yahoo }
    public var provider: Provider
    public var name: String
    public var season: Int
    public var scoring: String
    public var teamCount: Int
    public var regularSeasonWeeks: Int
    public var playoffWeeks: Int

    enum CodingKeys: String, CodingKey {
        case provider, name, season, scoring, teamCount = "team_count",
             regularSeasonWeeks = "regular_season_weeks", playoffWeeks = "playoff_weeks"
    }
}

public struct Week: Codable, Sendable, Equatable {
    public enum Phase: String, Codable, Sendable {
        case upcoming, inProgress = "in_progress", final
    }
    public var season: Int
    public var week: Int
    public var firstKickoff: Date
    public var lastKickoff: Date
    public var phase: Phase
    public var byes: [String]

    enum CodingKeys: String, CodingKey {
        case season, week, firstKickoff = "first_kickoff", lastKickoff = "last_kickoff", phase, byes
    }
}

public struct Record: Codable, Sendable, Equatable {
    public var wins: Int
    public var losses: Int
    public var ties: Int
}

public struct Team: Codable, Sendable, Equatable, Identifiable {
    public var id: String
    public var name: String
    public var abbrev: String
    public var manager: String
    /// Nil when the provider's logo can't be loaded; draw a monogram.
    public var logo: URL?
    public var record: Record
    public var seed: Int
    public var pointsFor: Double
    public var pointsAgainst: Double
    /// Oldest first, e.g. "WWLWW".
    public var lastFive: String

    enum CodingKeys: String, CodingKey {
        case id, name, abbrev, manager, logo, record, seed, pointsFor = "points_for",
             pointsAgainst = "points_against", lastFive = "last_five"
    }
}

public struct Matchup: Codable, Sendable, Equatable {
    public var opponent: String
    public var myProjected: Double
    public var theirProjected: Double
    public var myScore: Double?
    public var theirScore: Double?
    /// The marker's note beside the projected margin (five words at most), or nil.
    public var note: String?
    public var opponentLineup: [Slot]

    enum CodingKeys: String, CodingKey {
        case opponent, myProjected = "my_projected", theirProjected = "their_projected",
             myScore = "my_score", theirScore = "their_score", note,
             opponentLineup = "opponent_lineup"
    }
}

public struct WeekResult: Codable, Sendable, Equatable {
    public var week: Int
    public var opponent: String
    public var mine: Double
    public var theirs: Double
    public var margin: Double { mine - theirs }
}

public struct Slot: Codable, Sendable, Equatable {
    public enum Kind: String, Codable, Sendable {
        case qb = "QB", rb = "RB", wr = "WR", te = "TE", flex = "FLEX", op = "OP", dst = "D/ST",
             k = "K", bench = "BE", ir = "IR"
    }
    public var slot: Kind
    public var player: String

    public var isStarting: Bool { slot != .bench && slot != .ir }
}

// MARK: - Players

public enum Position: String, Codable, Sendable {
    case qb = "QB", rb = "RB", wr = "WR", te = "TE", k = "K", dst = "D/ST"
}

public struct Player: Codable, Sendable, Equatable, Identifiable {
    public enum Status: String, Codable, Sendable {
        case active, questionable, doubtful, out, injuredReserve = "injured_reserve", suspended
    }
    public struct Projection: Codable, Sendable, Equatable {
        public var espn: Double?
        public var sleeper: Double?
    }

    public var id: String
    public var name: String
    public var shortName: String
    public var position: Position
    public var nflTeam: String
    public var headshot: URL?
    public var fantasyTeam: String?
    /// His slot on that team this week.
    public var fantasySlot: Slot.Kind?
    public var status: Status
    /// This week's game id; nil on a bye.
    public var game: String?
    public var projection: Projection
    public var score: Double?
    /// Every week this season ("How they score"); only for players in a call.
    public var season: [SeasonGame]?
    public var report: InjuryReport?
    public var matchup: MatchupDetail?
    public var props: Props?

    enum CodingKeys: String, CodingKey {
        case id, name, shortName = "short_name", position, nflTeam = "nfl_team", headshot,
             fantasyTeam = "fantasy_team", fantasySlot = "fantasy_slot", status, game, projection,
             score, season, report,
             matchup, props
    }
}

public struct SeasonGame: Codable, Sendable, Equatable {
    public var week: Int
    /// Nil on his bye.
    public var opponent: String?
    public var points: Double?
    /// ESPN's projection that week (the tick).
    public var projection: Double?
}

public struct InjuryReport: Codable, Sendable, Equatable {
    public enum Practice: String, Codable, Sendable { case dnp, limited, full, none }
    public enum GameStatus: String, Codable, Sendable { case questionable, doubtful, out }
    public struct Day: Codable, Sendable, Equatable {
        /// A calendar date, "2026-11-20".
        public var day: String
        public var status: Practice
    }
    public var injury: String?
    public var practice: [Day]
    public var gameStatus: GameStatus?
    public var finalReportAt: Date

    enum CodingKeys: String, CodingKey {
        case injury, practice, gameStatus = "game_status", finalReportAt = "final_report_at"
    }
}

public struct QHistory: Codable, Sendable, Equatable {
    public var seasons: String
    public var tagged: Int
    public var activePct: Double
    public var played: Int
    public var vsEspn: Double
    public var vsEspnCI: [Double]

    enum CodingKeys: String, CodingKey {
        case seasons, tagged, activePct = "active_pct", played, vsEspn = "vs_espn",
             vsEspnCI = "vs_espn_ci"
    }
}

public struct History: Codable, Sendable, Equatable {
    /// By position ("RB").
    public var questionable: [String: QHistory]
}

// MARK: - The Matchup page (round 18 1A)

public struct MatchupDetail: Codable, Sendable, Equatable {
    public struct Basis: Codable, Sendable, Equatable {
        public var thisSeason: String
        public var lastSeason: String
        enum CodingKeys: String, CodingKey { case thisSeason = "this_season", lastSeason = "last_season" }
    }
    public struct Defense: Codable, Sendable, Equatable {
        public var allowedVsUsual: Double
        public var rank: Int
        public var ci: [Double]
        public var games: Int
        public var reliability: Double
        public var shrunk: Double
        enum CodingKeys: String, CodingKey {
            case allowedVsUsual = "allowed_vs_usual", rank, ci, games, reliability, shrunk
        }
    }
    public struct Targets: Codable, Sendable, Equatable {
        public var count: Int
        public var games: Int
        public var perTarget: Double
        enum CodingKeys: String, CodingKey { case count, games, perTarget = "per_target" }
    }
    public struct Cell: Codable, Sendable, Equatable {
        public enum Depth: String, Codable, Sendable { case deep, short }
        public enum Side: String, Codable, Sendable { case left, middle, right }
        public var depth: Depth
        public var side: Side
        public var sharePct: Double
        public var targets: Int
        public var defensePerTarget: Double?
        public var leaguePerTarget: Double
        public var defenseTargets: Int
        enum CodingKeys: String, CodingKey {
            case depth, side, sharePct = "share_pct", targets, defensePerTarget = "defense_per_target",
                 leaguePerTarget = "league_per_target", defenseTargets = "defense_targets"
        }
    }
    public struct Route: Codable, Sendable, Equatable {
        public var route: String
        public var sharePct: Double
        public var targets: Int
        public var defensePerTarget: Double?
        public var leaguePerTarget: Double
        public var defenseTargets: Int
        enum CodingKeys: String, CodingKey {
            case route, sharePct = "share_pct", targets, defensePerTarget = "defense_per_target",
                 leaguePerTarget = "league_per_target", defenseTargets = "defense_targets"
        }
    }
    public struct Coverage: Codable, Sendable, Equatable {
        public var manPct: Double
        public var leagueManPct: Double
        public var hisPerTargetMan: Double
        public var hisPerTargetZone: Double
        enum CodingKeys: String, CodingKey {
            case manPct = "man_pct", leagueManPct = "league_man_pct",
                 hisPerTargetMan = "his_per_target_man", hisPerTargetZone = "his_per_target_zone"
        }
    }
    public struct Fit: Codable, Sendable, Equatable {
        public var routes: Double
        public var field: Double
        public var coverage: Double
    }
    public struct PassRush: Codable, Sendable, Equatable {
        public var pressurePct: Double
        public var pressureRank: Int
        public var blitzPct: Double
        public var blitzRank: Int
        enum CodingKeys: String, CodingKey {
            case pressurePct = "pressure_pct", pressureRank = "pressure_rank",
                 blitzPct = "blitz_pct", blitzRank = "blitz_rank"
        }
    }
    public struct Out: Codable, Sendable, Equatable {
        public var name: String
        public var position: String
        public var status: InjuryReport.GameStatus
    }

    public var opponent: String
    public var basis: Basis
    /// The matchup signal for him, in points (his side).
    public var effect: Double
    public var defense: Defense
    public var targets: Targets
    /// Deep left, middle, right, then short left, middle, right.
    public var field: [Cell]
    public var routes: [Route]
    public var coverage: Coverage
    public var fit: Fit
    public var passRush: PassRush
    public var defenseOut: [Out]

    enum CodingKeys: String, CodingKey {
        case opponent, basis, effect, defense, targets, field, routes, coverage, fit,
             passRush = "pass_rush", defenseOut = "defense_out"
    }
}

// MARK: - The Props page (round 18 3A)

public struct PointAt: Codable, Sendable, Equatable {
    public var at: Date
    public var value: Double
}

public struct Props: Codable, Sendable, Equatable {
    public enum Market: String, Codable, Sendable {
        case receptions, receivingYards = "receiving_yards", rushingYards = "rushing_yards",
             passingYards = "passing_yards", passingTDs = "passing_tds", anytimeTD = "anytime_td"
    }
    public struct Quote: Codable, Sendable, Equatable {
        public var at: Date
        /// Nil for anytime_td.
        public var line: Double?
        /// American odds (the over, or yes for a TD).
        public var price: Int
    }
    public struct Line: Codable, Sendable, Equatable {
        public var market: Market
        public var history: [Quote]
    }
    public var marketPoints: [PointAt]
    public var lines: [Line]

    enum CodingKeys: String, CodingKey { case marketPoints = "market_points", lines }
}

// MARK: - Games (round 18 2A and 5B)

public struct GameLine: Codable, Sendable, Equatable {
    public var at: Date
    /// Median across books; negative = home favored.
    public var spreadHome: Double
    public var total: Double
    public var impliedHome: Double
    public var impliedAway: Double
    public var books: Int

    enum CodingKeys: String, CodingKey {
        case at, spreadHome = "spread_home", total, impliedHome = "implied_home",
             impliedAway = "implied_away", books
    }
}

public struct Game: Codable, Sendable, Equatable, Identifiable {
    /// `retractable`: a retractable roof not announced yet (about 90 minutes before kickoff).
    public enum Roof: String, Codable, Sendable { case outdoors, open, closed, dome, retractable }
    public struct News: Codable, Sendable, Equatable {
        public var at: Date
        public var team: String?
        public var text: String
    }
    public struct Weather: Codable, Sendable, Equatable {
        public struct Hour: Codable, Sendable, Equatable {
            public var at: Date
            public var tempF: Double
            public var windMph: Double
            public var gustMph: Double
            public var precipPct: Double
            enum CodingKeys: String, CodingKey {
                case at, tempF = "temp_f", windMph = "wind_mph", gustMph = "gust_mph",
                     precipPct = "precip_pct"
            }
        }
        public var pulledAt: Date
        public var hours: [Hour]
        enum CodingKeys: String, CodingKey { case pulledAt = "pulled_at", hours }
    }
    public struct Pace: Codable, Sendable, Equatable {
        public struct Team: Codable, Sendable, Equatable {
            public var plays: Double
            public var playsRank: Int
            public var passOverExpected: Double
            public var passOverExpectedRank: Int
            enum CodingKeys: String, CodingKey {
                case plays, playsRank = "plays_rank", passOverExpected = "pass_over_expected",
                     passOverExpectedRank = "pass_over_expected_rank"
            }
        }
        public var basis: String
        public var teams: [String: Team]
    }
    public struct Score: Codable, Sendable, Equatable {
        public var home: Int
        public var away: Int
        public var quarter: Int
        public var clock: String
        public var final: Bool
    }

    public var id: String
    public var home: String
    public var away: String
    public var kickoff: Date
    public var venue: String
    public var roof: Roof
    public var line: GameLine?
    /// Every snapshot this week, oldest first.
    public var lineHistory: [GameLine]
    public var news: [News]
    /// Nil under a closed roof or when not pulled.
    public var weather: Weather?
    public var pace: Pace?
    public var score: Score?

    enum CodingKeys: String, CodingKey {
        case id, home, away, kickoff, venue, roof, line, lineHistory = "line_history", news,
             weather, pace, score
    }
}

// MARK: - Calls (This Week's clips and the Player case)

public struct Call: Codable, Sendable, Equatable, Identifiable {
    public enum Kind: String, Codable, Sendable { case startSit = "start_sit", health }
    /// The clip's rail.
    public enum State: String, Codable, Sendable {
        case call, noCall = "no_call", bye, questionable, live, final
    }
    public struct Result: Codable, Sendable, Equatable {
        public var points: [Double?]
        /// Nil on a tie or No call.
        public var right: Bool?
        public var margin: Double
    }

    public var id: String
    public var kind: Kind
    public var slot: String
    public var position: Position
    /// start_sit: [the one in your lineup now, the bench one]. health: [him].
    public var players: [String]
    public var lock: Date
    public var state: State
    /// The clip's line under its title, already worded.
    public var summary: String
    /// ESPN's projection for each of players, same order.
    public var espn: [Double?]
    /// The frozen rule's number for each of players.
    public var filmRoom: [Double?]
    /// Who to start; nil for No call.
    public var pick: String?
    public var edge: Double?
    /// On a No call: what would settle it.
    public var settle: String?
    public var signals: [Signal]
    public var result: Result?

    enum CodingKeys: String, CodingKey {
        case id, kind, slot, position, players, lock, state, summary, espn, filmRoom = "film_room", pick,
             edge, settle, signals, result
    }
}

public struct Signal: Codable, Sendable, Equatable {
    public enum Tag: String, Codable, Sendable {
        case inCall = "in_call", tested, context
    }
    public enum Page: String, Codable, Sendable {
        case matchup, gameLine = "game_line", props, injury, game
    }
    public var key: String
    public var name: String
    public var tag: Tag
    /// Positive helps the call's first player (green); nil when not known yet.
    public var points: Double?
    public var reason: String
    public var evidence: String
    public var page: Page?
}

// MARK: - The League map

public struct LeagueMap: Codable, Sendable, Equatable {
    public struct Trade: Codable, Sendable, Equatable {
        public var season: Int
        public var week: Int
        public var teams: [String]
        /// Player names each team sent, same order as teams; empty = "Not in ESPN's data".
        public var sent: [[String]]
    }
    public struct Manager: Codable, Sendable, Equatable {
        public struct GameVsMe: Codable, Sendable, Equatable {
            public var season: Int
            public var week: Int
            public var result: String
            public var mine: Double
            public var theirs: Double
        }
        public struct Weak: Codable, Sendable, Equatable {
            public var position: Position
            public var gap: Double
        }
        public var vsMe: Record
        public var gamesVsMe: [GameVsMe]
        public var trades: Int
        public var positionsIn: [String: Int]
        public var positionsOut: [String: Int]
        public var weakPositions: [Weak]

        enum CodingKeys: String, CodingKey {
            case vsMe = "vs_me", gamesVsMe = "games_vs_me", trades, positionsIn = "positions_in",
                 positionsOut = "positions_out", weakPositions = "weak_positions"
        }
    }
    public var seasons: [Int]
    /// Team id to [x, y] in a 430 x 700 map space.
    public var spots: [String: [Double]]
    public var trades: [Trade]
    public var managers: [String: Manager]
}

// MARK: - Receipts

/// Start/sit calls that were made (one started, one benched), graded on the league's points
/// after Tuesday's stat corrections. Before Film Room's first week, ESPN's projection stands
/// in as the caller.
public struct Receipts: Codable, Sendable, Equatable {
    /// Film Room's frozen calls in graded weeks that aren't receipts, by why.
    public struct LeftOut: Codable, Sendable, Equatable {
        public var bothStarted: Int
        public var bothBenched: Int
        public var injuredReserve: Int
        public var offRoster: Int
        public var tie: Int

        public var total: Int { bothStarted + bothBenched + injuredReserve + offRoster + tie }

        enum CodingKeys: String, CodingKey {
            case bothStarted = "both_started", bothBenched = "both_benched",
                 injuredReserve = "injured_reserve", offRoster = "off_roster", tie
        }
    }
    public var firstLiveWeek: Int
    /// Newest week first.
    public var items: [Receipt]
    public var leftOut: LeftOut

    enum CodingKeys: String, CodingKey {
        case firstLiveWeek = "first_live_week", items, leftOut = "left_out"
    }
}

public struct Receipt: Codable, Sendable, Equatable, Identifiable {
    public enum Caller: String, Codable, Sendable { case filmRoom = "film_room", espn }
    public enum State: String, Codable, Sendable { case pending, graded }
    public enum Started: String, Codable, Sendable { case pick, other }
    public struct Side: Codable, Sendable, Equatable {
        public var id: String
        public var name: String
        public var shortName: String
        /// His position; optional in the contract (Dec 9). A cross-position call's two sides
        /// differ (an RB against a WR through the FLEX).
        public var position: Position? = nil
        public var headshot: URL?
        /// The caller's number for him (Film Room's, or ESPN's projection for the stand-in).
        public var called: Double?
        public var espn: Double?
        /// His points; nil while pending.
        public var points: Double?

        enum CodingKeys: String, CodingKey {
            case id, name, shortName = "short_name", position, headshot, called, espn, points
        }
    }

    public var id: String
    public var week: Int
    public var caller: Caller
    public var position: Position
    /// When Film Room's call froze; nil for the stand-in.
    public var lock: Date?
    /// The caller's pick, then the other.
    public var pick: Side
    public var other: Side
    public var state: State
    /// Nil while pending.
    public var right: Bool?
    /// The pick's points minus the other's (positive when right); nil while pending.
    public var margin: Double?
    public var youStarted: Started
    /// Film Room's calls: whether ESPN's projection picked the same player.
    public var espnAgreed: Bool?
    /// Graded: when the box score was read. Pending: when it will be.
    public var gradeAt: Date

    enum CodingKeys: String, CodingKey {
        case id, week, caller, position, lock, pick, other, state, right, margin,
             youStarted = "you_started", espnAgreed = "espn_agreed", gradeAt = "grade_at"
    }
}

// MARK: - Provenance

public struct Provenance: Codable, Sendable, Equatable {
    public enum Kind: String, Codable, Sendable { case real, standIn = "stand_in", sample }
    public var about: String
    public var kind: Kind
    public var text: String
}
