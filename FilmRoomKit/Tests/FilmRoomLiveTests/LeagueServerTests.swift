import Foundation
@testable import FilmRoomLive
import Testing

/// Records what the client sends and answers with a canned body and status.
private final class Wire: @unchecked Sendable {
    var sent: [URLRequest] = []
    var status = 200
    var body = Data()

    func server() -> LeagueServer {
        LeagueServer(base: URL(string: "https://example.test")!, token: { "tok-1" }) { [self] request in
            sent.append(request)
            let response = HTTPURLResponse(url: request.url!, statusCode: status, httpVersion: nil, headerFields: nil)!
            return (body, response)
        }
    }
}

private let leaguesJSON = Data("""
{"leagues":[
 {"league_id":"111","name":"Work League","season":2026,"size":12,"added":false,
  "team":{"id":"3","name":"Chalk Talk","abbrev":"CT","manager":"Ann Lee","logo":null,"record":{"wins":6,"losses":4,"ties":0}}},
 {"league_id":"222","name":"Old League","season":2026,"size":10,"added":true,"team":null}]}
""".utf8)

@Test func signingInSendsTheTwoCookiesAndReadsTheLeagues() async throws {
    let wire = Wire()
    wire.body = leaguesJSON
    let got = try await wire.server().signInToESPN(swid: "{AAAA}", espnS2: "s2value")
    #expect(got.map(\.leagueID) == ["111", "222"] && got[0].team?.abbrev == "CT" && got[0].size == 12)
    #expect(got[1].team == nil && got[1].added)
    let r = try #require(wire.sent.first)
    #expect(r.httpMethod == "POST" && r.url?.absoluteString == "https://example.test/v1/espn/signin")
    #expect(r.value(forHTTPHeaderField: "Authorization") == "Bearer tok-1")
    let sent = try JSONDecoder().decode([String: String].self, from: try #require(r.httpBody))
    #expect(sent == ["swid": "{AAAA}", "espn_s2": "s2value"])
}

@Test func listingAgainIsAGet() async throws {
    let wire = Wire()
    wire.body = leaguesJSON
    _ = try await wire.server().espnLeagues()
    #expect(wire.sent.first?.httpMethod == "GET" && wire.sent.first?.url?.path() == "/v1/espn/leagues")
    #expect(wire.sent.first?.httpBody == nil)
}

@Test func addingALeagueSendsItsIDAndReadsTheFirstWeek() async throws {
    let wire = Wire()
    wire.body = Data(#"{"league":{"id":"lg-0","name":"Work League"},"team_id":"3","season":2026,"week":{"written":true,"week":13,"calls":5}}"#.utf8)
    let saved = try await wire.server().addESPNLeague("111")
    #expect(saved.league.name == "Work League" && saved.teamID == "3" && saved.week.written && saved.week.week == 13)
    let sent = try JSONDecoder().decode([String: String].self, from: try #require(wire.sent.first?.httpBody))
    #expect(sent == ["league_id": "111"] && wire.sent.first?.url?.path() == "/v1/espn/leagues")
}

@Test func aRefusalCarriesTheServersWords() async throws {
    let wire = Wire()
    wire.status = 403
    wire.body = Data(#"{"error":"private","message":"That league is private: ESPN only shows it to its members."}"#.utf8)
    await #expect(throws: ServerRefusal(status: 403, code: "private", message: "That league is private: ESPN only shows it to its members.")) {
        try await wire.server().espnLeagues()
    }
    wire.status = 502
    wire.body = Data("<html>Bad gateway</html>".utf8) // Railway's proxy, not ours
    do {
        _ = try await wire.server().espnLeagues()
        Issue.record("expected a refusal")
    } catch let r as ServerRefusal {
        #expect(r.code == "server" && r.status == 502)
    }
}

@Test func deletingTheAccountIsADelete() async throws {
    let wire = Wire()
    wire.body = Data(#"{"deleted":true,"leagues_removed":0}"#.utf8)
    try await wire.server().deleteAccount()
    #expect(wire.sent.first?.httpMethod == "DELETE" && wire.sent.first?.url?.path() == "/v1/account")
    #expect(wire.sent.first?.httpBody == nil)
}

@Test func anAccountLeagueReadsItsNameAndPlatform() throws {
    let rows = Data(#"[{"league_id":"lg-0","team_id":"1","leagues":{"name":"LA Crib Cup v4","platform":"espn"}}]"#.utf8)
    let got = try JSONDecoder().decode([AccountLeague].self, from: rows)
    #expect(got.first?.name == "LA Crib Cup v4" && got.first?.platform == "espn" && got.first?.teamID == "1")
}

@Test func theESPNStatusIsAGetAndSigningOutADelete() async throws {
    let wire = Wire()
    wire.body = Data(#"{"kept":true,"signed_in":false}"#.utf8)
    let status = try await wire.server().espnStatus()
    #expect(status == ESPNStatus(kept: true, signedIn: false))
    #expect(wire.sent.last?.httpMethod == "GET" && wire.sent.last?.url?.path() == "/v1/espn/status")
    wire.body = Data(#"{"signed_out":true}"#.utf8)
    try await wire.server().signOutOfESPN()
    #expect(wire.sent.last?.httpMethod == "DELETE" && wire.sent.last?.url?.path() == "/v1/espn/signin")
    #expect(wire.sent.last?.httpBody == nil)
}

@Test func aSignInThatRewroteWeeksStillReadsTheLeagues() async throws {
    let wire = Wire()
    var body = String(decoding: leaguesJSON, as: UTF8.self)
    body.removeLast() // the closing "}": add the count the server sends since Nov 30
    wire.body = Data((body + #","rewritten":1}"#).utf8)
    let got = try await wire.server().signInToESPN(swid: "{AAAA}", espnS2: "s2value")
    #expect(got.count == 2)
}
