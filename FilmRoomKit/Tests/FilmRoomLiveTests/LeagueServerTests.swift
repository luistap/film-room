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

private let previewJSON = Data("""
{"platform":"espn","season":2026,"name":"Group Chat","team_hint":"2","teams":[
 {"id":"1","name":"Chalk Talk","abbrev":"CT","manager":"Ann Lee","logo":"https://x/2.png","record":{"wins":6,"losses":4,"ties":0}},
 {"id":"2","name":"Bench Mob","abbrev":"BM","manager":"bo","logo":null,"record":{"wins":7,"losses":3,"ties":0}}]}
""".utf8)

@Test func aPreviewSendsTheLinkWithTheSession() async throws {
    let wire = Wire()
    wire.body = previewJSON
    let p = try await wire.server().preview(link: "fantasy.espn.com/football/league?leagueId=1")
    #expect(p.name == "Group Chat" && p.season == 2026 && p.teamHint == "2")
    #expect(p.teams.map(\.abbrev) == ["CT", "BM"] && p.teams[1].logo == nil && p.teams[0].record.wins == 6)
    let r = try #require(wire.sent.first)
    #expect(r.httpMethod == "POST" && r.url?.absoluteString == "https://example.test/v1/leagues/preview")
    #expect(r.value(forHTTPHeaderField: "Authorization") == "Bearer tok-1")
    let sent = try JSONDecoder().decode([String: String].self, from: try #require(r.httpBody))
    #expect(sent == ["link": "fantasy.espn.com/football/league?leagueId=1"])
}

@Test func aSaveSendsTheTeamAndReadsTheFirstWeek() async throws {
    let wire = Wire()
    wire.body = Data(#"{"league":{"id":"lg-0","name":"Group Chat"},"team_id":"1","season":2026,"week":{"written":true,"week":13,"calls":5}}"#.utf8)
    let saved = try await wire.server().save(link: "1", teamID: "1")
    #expect(saved.league.name == "Group Chat" && saved.teamID == "1" && saved.week.written && saved.week.week == 13)
    let sent = try JSONDecoder().decode([String: String].self, from: try #require(wire.sent.first?.httpBody))
    #expect(sent == ["link": "1", "team_id": "1"])
}

@Test func aRefusalCarriesTheServersWords() async throws {
    let wire = Wire()
    wire.status = 403
    wire.body = Data(#"{"error":"private","message":"That league is private: ESPN only shows it to its members."}"#.utf8)
    await #expect(throws: ServerRefusal(status: 403, code: "private", message: "That league is private: ESPN only shows it to its members.")) {
        try await wire.server().preview(link: "1")
    }
    wire.status = 502
    wire.body = Data("<html>Bad gateway</html>".utf8) // Railway's proxy, not ours
    do {
        _ = try await wire.server().preview(link: "1")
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
