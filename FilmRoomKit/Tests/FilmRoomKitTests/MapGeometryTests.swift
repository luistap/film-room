import CoreGraphics
import Testing
@testable import FilmRoomKit

// The League map on the week 11 sample (round 4's spots, 37 trades through week 9). The
// counts are the ones the round 6 board printed (HUZI 21, DDT 14, KTT 10, 37 trades).

@Test func tradeCountsMatchTheBoards() {
    let lm = WeekPayload.week11Sample.leagueMap
    let byTeam = lm.teamCounts(season: 2026, through: 99)
    #expect(byTeam["5"] == 21 && byTeam["8"] == 14 && byTeam["3"] == 10)
    #expect(lm.pairCounts(season: 2026, through: 99).values.reduce(0, +) == 37)
    #expect(lm.teamCounts(season: 2026, through: 0).isEmpty)
}

@Test func pairKeysIgnoreOrder() {
    #expect(MapGeometry.pairKey("10", "2") == "2-10")
    #expect(MapGeometry.pairKey("2", "10") == "2-10")
    let lm = WeekPayload.week11Sample.leagueMap
    let t = lm.trades(between: "8", "5", season: 2026)
    #expect(!t.isEmpty && t == lm.trades(between: "5", "8", season: 2026))
    #expect(zip(t, t.dropFirst()).allSatisfy { $0.week >= $1.week }) // newest first
}

@Test func radiiGrowWithTradesAndCap() {
    #expect(MapGeometry.radius(trades: 0) == 12)
    #expect(abs(MapGeometry.radius(trades: 4) - 23) < 1e-9)
    #expect(MapGeometry.radius(trades: 100) == 36)
}

@Test func everyCurveStaysClearOfTheOtherManagers() {
    let p = WeekPayload.week11Sample
    let spots = MapGeometry.spots(teams: p.teams, given: p.leagueMap.spots)
    #expect(spots.count == p.teams.count)
    let counts = p.leagueMap.teamCounts(season: 2026, through: 99)
    let radii = spots.mapValues { _ in CGFloat(0) }.merging(counts.mapValues(MapGeometry.radius)) { $1 }
    for key in p.leagueMap.pairCounts(season: 2026, through: 99).keys {
        let ab = key.split(separator: "-").map(String.init)
        let e = try! #require(MapGeometry.edge(ab[0], ab[1], spots: spots, radii: radii))
        for (o, q) in spots where o != e.a && o != e.b {
            for t in 4...36 {
                let pt = MapGeometry.quad(e.p0, e.control, e.p1, CGFloat(t) / 40)
                #expect(hypot(pt.x - q.x, pt.y - q.y) > (radii[o] ?? 12) - 6, "\(key) crosses \(o)")
            }
        }
    }
}

@Test func teamsWithoutASpotGetOne() {
    let p = WeekPayload.week11Sample
    let spots = MapGeometry.spots(teams: p.teams, given: [:])
    #expect(spots.count == p.teams.count)
    #expect(Set(spots.values.map { "\(Int($0.x)),\(Int($0.y))" }).count == p.teams.count)
}

@Test func theCameraFitsAManagerAboveTheSheet() {
    let strip = CGRect(x: 0, y: 52, width: 430, height: 128)
    let (s, f) = MapGeometry.fit([(CGPoint(x: 215, y: 400), 34)], into: strip)
    #expect(abs(s - 128 / 92) < 1e-9 && f == CGPoint(x: 215, y: 412))
}
