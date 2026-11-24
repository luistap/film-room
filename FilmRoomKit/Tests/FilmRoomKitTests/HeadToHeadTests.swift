import Foundation
import Testing
@testable import FilmRoomKit

// This Week's Matchup view on the week 11 sample (Sat 4a CT, before Sunday's games).

@Test func slotsPairInLineupOrder() {
    let h = HeadToHead(.week11Sample)
    #expect(h.rows.map(\.slot) == ["QB", "RB", "RB", "WR", "WR", "TE", "FLEX", "FLEX", "D/ST", "K"])
    #expect(!h.live)
    let wr = h.rows[3]
    #expect(wr.mine.player?.shortName == "Wilson" && wr.theirs.player?.shortName == "Lamb")
    #expect(abs(wr.edge - (14.09 - 22.46)) < 0.001)
    #expect(h.lead == 7) // QB, both RBs, TE, both FLEX, K
}

@Test func gameLabelsAndTags() {
    let h = HeadToHead(.week11Sample)
    #expect(h.rows[0].mine.game == "v MIA 12p") // Allen, Bills at home
    #expect(h.rows[3].mine.game == "@LAC 3:05p") // Wilson
    #expect(h.rows[5].theirs.game == "@SF 7:20p") // Hockenson, Sunday night
    #expect(h.rows[6].theirs.tag == "Q") // McConkey
    #expect(h.rows[6].mine.tag == nil)
    #expect(WeekPayload.week11Sample.weekDays == "Wk 11 · Thu–Mon")
}

@Test func theSwingIsTheBiggestGap() throws {
    let s = try #require(HeadToHead(.week11Sample).swing)
    #expect(s.row.slot == "FLEX" && s.caption == "FLEX = the swing") // Hubbard over McConkey, +9.2
}

@Test func aByeIsDeadAndNamedInTheSwing() throws {
    var p = WeekPayload.week11Sample
    let te = p.starters[5].player
    p.players[te]?.game = nil
    let h = HeadToHead(p)
    #expect(h.rows[5].mine.tag == "BYE" && h.rows[5].mine.points == 0 && h.rows[5].mine.dead)
    let s = try #require(h.swing)
    #expect(s.caption == "TE bye = the swing") // as round 7 drew it
}

@Test func aStartedGameShowsTheScore() {
    var p = WeekPayload.week11Sample
    let allen = p.starters[0].player
    p.games["2026_11_MIA_BUF"]?.score = Game.Score(home: 7, away: 3, quarter: 2, clock: "4:12", final: false)
    p.players[allen]?.score = 8.4
    p.matchup.myScore = 8.4
    let h = HeadToHead(p)
    #expect(h.live)
    #expect(h.rows[0].mine.started && h.rows[0].mine.points == 8.4 && h.rows[0].mine.game == "Q2 4:12")
    #expect(!h.rows[1].mine.started) // the rest still show projections
}
