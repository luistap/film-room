import Foundation
import Testing
@testable import FilmRoomKit

// What This Week and the Player case work out from the week 11 sample.

@Test func theBoardCountsWhatIsSet() {
    let p = WeekPayload.week11Sample
    #expect(p.starters.count == 10)
    #expect(p.setCount == 9) // Smith's FLEX is the open call; White is on the bench
}

@Test func theSeasonStripReadsTheRecord() {
    let p = WeekPayload.week11Sample
    #expect(p.seasonRecord == "9–1")
    #expect(p.weekSpan == "Week 11 · Nov 19–23")
    #expect(abs(p.projectedMargin - 11.53) < 0.01)
}

@Test func missedWeeksAreHollowNotZero() {
    let p = WeekPayload.week11Sample
    // Smith sat out weeks 7-9 (hamstring); PHI's bye was week 10
    #expect(p.lastFive("4241478") == [20.5, nil, nil, nil, nil])
}

@Test func convictionCountsSignalsThatLean() throws {
    let p = WeekPayload.week11Sample
    let flex = try #require(p.calls.first { $0.slot == "FLEX" })
    #expect(flex.title(in: p) == "Start Smith")
    #expect(flex.label(index: 0) == "Clip 01 · FLEX · call")
    // only the matchup leans past 0.05, and it leans to Jameson
    #expect(flex.agreeing == (0, 1))
}

@Test func aCrossPositionClipNamesBothPositions() throws {
    var p = WeekPayload.week11Sample
    let flex = try #require(p.calls.first { $0.slot == "FLEX" })
    #expect(flex.crossPositions(in: p) == nil) // Smith and Jameson are both WRs
    #expect(flex.label(index: 0, in: p) == "Clip 01 · FLEX · call")
    p.players[flex.players[1]]?.position = .rb // the bench player as an RB: legal through the FLEX
    let pos = try #require(flex.crossPositions(in: p))
    #expect(pos == (.wr, .rb))
    #expect(flex.label(index: 0, in: p) == "Clip 01 · FLEX · WR vs RB · call")
}

@Test func centralTimeLabels() {
    let p = WeekPayload.week11Sample
    let flex = p.calls[0]
    #expect(CT.dayClock(flex.lock) == "Sun 11a")
    #expect(CT.weekStart(before: p.week.firstKickoff) < p.week.firstKickoff)
    #expect(CT.day(CT.weekStart(before: p.week.firstKickoff)) == "Tue")
    #expect(String.signed(-0.39) == "−0.4" && String.signed(2.11) == "+2.1" && String.signed(0.01) == "0.0")
}
