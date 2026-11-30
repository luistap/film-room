import Foundation
import Testing
@testable import FilmRoomKit

// The same fixtures the engine's tests check against the schema (contract/fixtures), read
// from the repo so the two sides can't drift apart.
private let contract = URL(fileURLWithPath: #filePath)
    .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
    .deletingLastPathComponent().appending(path: "contract")

private func fixtureURLs() throws -> [URL] {
    try FileManager.default.contentsOfDirectory(
        at: contract.appending(path: "fixtures"), includingPropertiesForKeys: nil
    ).filter { $0.pathExtension == "json" }.sorted { $0.path < $1.path }
}

private func week11() throws -> WeekPayload {
    try WeekPayload.decode(Data(contentsOf: contract.appending(path: "fixtures/week11-sat.json")))
}

@Test func everyFixtureDecodes() throws {
    let urls = try fixtureURLs()
    #expect(!urls.isEmpty)
    for url in urls {
        let p = try WeekPayload.decode(Data(contentsOf: url))
        // every id the payload refers to is in it
        #expect(p.myTeam != nil && p.opponent != nil, "\(url.lastPathComponent)")
        for s in p.lineup + p.matchup.opponentLineup { #expect(p.players[s.player] != nil, "\(s.player)") }
        for pl in p.players.values {
            if let g = pl.game { #expect(p.games[g] != nil, "\(pl.id) game \(g)") }
            if let t = pl.fantasyTeam { #expect(p.teams[t] != nil, "\(pl.id) team \(t)") }
        }
        for c in p.calls {
            for id in c.players { #expect(p.players[id] != nil, "\(c.id) \(id)") }
            if let pick = c.pick { #expect(c.players.contains(pick), "\(c.id)") }
            #expect(c.espn.count == c.players.count && c.filmRoom.count == c.players.count)
        }
    }
}

@Test func schemaVersionMatchesTheContract() throws {
    let schema = try JSONSerialization.jsonObject(
        with: Data(contentsOf: contract.appending(path: "week_payload.schema.json"))
    ) as? [String: Any]
    let props = schema?["properties"] as? [String: Any]
    let version = (props?["schema_version"] as? [String: Any])?["const"] as? Int
    #expect(version == FilmRoomKit.payloadSchemaVersion)
}

@Test func aNewerVersionIsRefused() throws {
    var json = try String(contentsOf: contract.appending(path: "fixtures/week11-sat.json"), encoding: .utf8)
    json = json.replacingOccurrences(of: "\"schema_version\": 1,", with: "\"schema_version\": 2,")
    #expect(throws: PayloadError.unsupportedVersion(2)) {
        try WeekPayload.decode(Data(json.utf8))
    }
}

@Test func theWeek11CallReadsAsDrawn() throws {
    let p = try week11()
    #expect(p.week.week == 11 && p.week.phase == .inProgress)
    #expect(p.myTeam?.name == "Team 1" && p.myTeam?.abbrev == "LT")  // names scrubbed Nov 30
    let flex = try #require(p.calls.first { $0.slot == "FLEX" })
    #expect(flex.kind == .startSit && flex.state == .call)
    #expect(flex.players.compactMap { p.players[$0]?.shortName } == ["Smith", "Jameson"])
    #expect(flex.pick == flex.players[0])
    // color rule: the matchup leans to Jameson (Tampa Bay is softer), so its points are negative
    let matchup = try #require(flex.signals.first { $0.key == "matchup" })
    #expect((matchup.points ?? 0) < 0 && matchup.page == .matchup)
    let smith = try #require(p.players[flex.players[0]])
    #expect(smith.matchup?.field.count == 6)
    #expect(smith.season?.count == 10)
    #expect(p.game(of: smith)?.id == "2026_11_PIT_PHI")
    #expect(p.game(of: smith)?.weather?.hours.isEmpty == false)
}

@Test func theInjuryPageHasItsReport() throws {
    let p = try week11()
    let call = try #require(p.calls.first { $0.kind == .health })
    let white = try #require(p.players[call.players[0]])
    #expect(white.status == .questionable)
    #expect(white.report?.practice.first?.status == .limited)
    #expect(p.history.questionable["RB"]?.activePct == 70.4)
    #expect(call.signals.first?.points ?? 0 < 0)
}

@Test func theLeagueMapCoversEveryTeam() throws {
    let p = try week11()
    #expect(p.leagueMap.spots.count == p.teams.count)
    #expect(p.leagueMap.managers[p.me] == nil)
    for t in p.leagueMap.trades { #expect(t.teams.allSatisfy { p.teams[$0] != nil }) }
}

@Test func theBundledSampleIsTheContractFixture() throws {
    let resource = contract.deletingLastPathComponent()
        .appending(path: "FilmRoomKit/Sources/FilmRoomKit/Resources/Samples/week11-sat.json")
    #expect(try Data(contentsOf: resource) == Data(contentsOf: contract.appending(path: "fixtures/week11-sat.json")),
            "copy contract/fixtures/week11-sat.json to FilmRoomKit's Resources/Samples")
    #expect(WeekPayload.week11Sample.week.week == 11)
}
