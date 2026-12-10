import Foundation
import Testing
@testable import FilmRoomKit

// The league pill and its card (Dec 10), and the back trail, from the week 11 sample.

@Test func thePillLineIsTheWeekRecordAndStanding() {
    let s = LeagueSummary(id: "a", name: "Home", payload: .week11Sample, now: Date(timeIntervalSince1970: 0))
    #expect(s.line == "WK 11 · 9–1 · 1ST")
    #expect(s.standing == "9–1 · 1ST")
    #expect(s.clips == 2)
    #expect(abs((s.margin ?? 0) - 11.53) < 0.01)
}

@Test func theHeadsUpCountsCallsLockingWithinADay() throws {
    let p = WeekPayload.week11Sample // locks Sun Nov 22 17:00 and Tue Nov 24 00:15 UTC
    let sat = try #require(ISO8601DateFormatter().date(from: "2026-11-21T18:00:00Z"))
    let soon = try #require(LeagueSummary.soon(p.calls, now: sat))
    #expect(soon.count == 1 && soon.first == ISO8601DateFormatter().date(from: "2026-11-22T17:00:00Z"))
    let sun = try #require(ISO8601DateFormatter().date(from: "2026-11-23T01:00:00Z"))
    #expect(LeagueSummary.soon(p.calls, now: sun)?.count == 1) // Monday night's, 23 h away
    #expect(LeagueSummary.soon(p.calls, now: sat.addingTimeInterval(-86_400)) == nil)
    #expect(LeagueSummary(id: "b", name: "None yet", payload: nil, now: sat).line == nil)
}

@Test func theTrailShowsTheLastTwoAfterThree() {
    let crumbs = ["Week", "Case", "Matchup", "Game"].map { NavTrail.Crumb($0) }
    let deep = NavTrail(before: crumbs, current: "Injury") { _ in }
    #expect(deep.shownLevels == [2, 3] && deep.clipped)
    let short = NavTrail(before: Array(crumbs.prefix(2)), current: "Game line") { _ in }
    #expect(short.shownLevels == [0, 1] && !short.clipped)
    #expect(NavTrail.Crumb("Case", name: "Player case").name == "Player case")
}
