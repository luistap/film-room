import Foundation
import Testing
@testable import FilmRoomKit

// The Receipts tab's counts: ESPN's stand-in on the week 11 sample, then Film Room's
// record once one of its calls is graded.

@Test func theSampleShowsTheStandIn() throws {
    let p = WeekPayload.week11Sample
    let board = ReceiptsBoard(try #require(p.receipts), season: p.league.season)
    #expect(board.caller == .espn)
    #expect(board.right == 11 && board.graded.count == 21 && board.followed == 19)
    #expect(board.span == "2026 · wks 1–9")
    #expect(board.pending.isEmpty && board.standIn.isEmpty && board.disagreements == nil)
    // one column a week; week 8 had no call made
    #expect(board.strip.map(\.week) == Array(1...9))
    #expect(board.strip.first { $0.week == 8 }?.marks.isEmpty == true)
    #expect(board.strip.first { $0.week == 1 }?.marks == [true, true, true, false])
    let first = try #require(board.graded.first)
    #expect(first.week == 9 && first.caller == .espn)
}

@Test func receiptLinesReadAsDrawn() throws {
    let board = ReceiptsBoard(try #require(WeekPayload.week11Sample.receipts), season: 2026)
    let flowers = try #require(board.graded.first { $0.pick.shortName == "Flowers" && $0.week == 9 })
    #expect(flowers.numbersLine == "Wk 9 · WR · ESPN 13.3 vs 10.6")
    #expect(flowers.startedLine == "You started Flowers")
    #expect(flowers.stamp == "✗ −5.2")
}

@Test func aCrossPositionReceiptNamesBothPositions() throws {
    var r = receipt(12, caller: .filmRoom, right: true, margin: 2.1)
    #expect(r.numbersLine == "Wk 12 · WR · FR 13.4 vs 11.3") // no side positions: the call's
    r.pick.position = .rb
    r.other.position = .wr
    #expect(r.positionLabel == "RB vs WR")
    #expect(r.numbersLine == "Wk 12 · RB vs WR · FR 13.4 vs 11.3")
    r.other.position = .rb
    #expect(r.positionLabel == "WR") // same position: the call's, as before
}

@Test func aReceiptSideDecodesWithOrWithoutItsPosition() throws {
    let base = #"{"id":"1","name":"A B","short_name":"B","headshot":null,"called":1,"espn":1,"points":null"#
    let without = try JSONDecoder().decode(Receipt.Side.self, from: Data((base + "}").utf8))
    let with = try JSONDecoder().decode(Receipt.Side.self, from: Data((base + #","position":"TE"}"#).utf8))
    #expect(without.position == nil && with.position == .te)
}

private func side(_ id: String, _ name: String, called: Double, points: Double?) -> Receipt.Side {
    Receipt.Side(id: id, name: name, shortName: name, headshot: nil, called: called, espn: called, points: points)
}

private func receipt(_ week: Int, caller: Receipt.Caller, right: Bool?, margin: Double?,
                     espnAgreed: Bool? = nil, started: Receipt.Started = .pick) -> Receipt {
    Receipt(id: "\(caller)-\(week)-\(margin ?? 0)", week: week, caller: caller, position: .wr,
            lock: caller == .filmRoom ? Date(timeIntervalSince1970: 0) : nil,
            pick: side("1", "Smith", called: 13.4, points: margin.map { 10 + $0 }),
            other: side("2", "Jameson", called: 11.3, points: margin == nil ? nil : 10),
            state: right == nil ? .pending : .graded, right: right, margin: margin,
            youStarted: started, espnAgreed: espnAgreed, gradeAt: Date(timeIntervalSince1970: 0))
}

private let none = Receipts.LeftOut(bothStarted: 0, bothBenched: 0, injuredReserve: 0, offRoster: 0, tie: 0)

@Test func pendingCallsDontTakeTheHeadline() {
    let r = Receipts(firstLiveWeek: 12, items: [
        receipt(12, caller: .filmRoom, right: nil, margin: nil),
        receipt(11, caller: .espn, right: true, margin: 4),
        receipt(10, caller: .espn, right: false, margin: -3, started: .other),
    ], leftOut: none)
    let board = ReceiptsBoard(r, season: 2026)
    #expect(board.caller == .espn && board.right == 1 && board.graded.count == 2 && board.followed == 1)
    #expect(board.pending.map(\.week) == [12] && board.pending[0].items.count == 1)
    #expect(board.span == "2026 · wks 10–11")
    #expect(board.strip.map(\.week) == Array(1...11))
}

@Test func filmRoomLeadsOnceGraded() {
    let r = Receipts(firstLiveWeek: 12, items: [
        receipt(13, caller: .filmRoom, right: nil, margin: nil),
        receipt(12, caller: .filmRoom, right: true, margin: 6, espnAgreed: false),
        receipt(12, caller: .filmRoom, right: false, margin: -2, espnAgreed: false),
        receipt(12, caller: .filmRoom, right: false, margin: -1, espnAgreed: true, started: .other),
        receipt(11, caller: .espn, right: true, margin: 4),
    ], leftOut: none)
    let board = ReceiptsBoard(r, season: 2026)
    #expect(board.caller == .filmRoom)
    #expect(board.right == 1 && board.graded.count == 3 && board.followed == 2)
    #expect(board.span == "2026 · wk 12" && board.standIn.count == 1)
    #expect(board.strip.map(\.week) == [12, 13])
    #expect(board.strip[0].marks == [true, false, false] && board.strip[1].marks == [nil])
    let d = board.disagreements
    #expect(d?.count == 2 && d?.perCall == 2)
    let disagreed = r.items[1]
    #expect(disagreed.numbersLine == "Wk 12 · WR · FR 13.4 vs 11.3")
    #expect(disagreed.startedLine == "You started Smith · ESPN said Jameson")
    #expect(r.items[0].stamp == nil)
}
