import FilmRoomKit
import Foundation
@testable import FilmRoomLive
import Testing
import AuthenticationServices
import Auth

/// contract/fixtures/week11-sat.json, the same week as the bundled sample.
private let fixture: Data = {
    let url = URL(filePath: #filePath)
        .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
        .deletingLastPathComponent().appending(path: "contract/fixtures/week11-sat.json")
    return try! Data(contentsOf: url)
}()

/// A PostgREST response: an array of rows, each with the payload as a JSON object.
private func rows(_ payloads: [Data]) -> Data {
    let body = payloads.map { "{\"season\":2026,\"week\":11,\"payload\":\(String(decoding: $0, as: UTF8.self))}" }
    return Data("[\(body.joined(separator: ","))]".utf8)
}

@Test func theFirstRowsPayloadDecodes() throws {
    let week = try #require(try WeekSource.firstRow(rows([fixture])))
    #expect(week.payload == .week11Sample)
    #expect(try LiveWeek(data: week.data).payload == .week11Sample) // the saved bytes read back
}

@Test func noRowsIsNoWeek() throws {
    #expect(try WeekSource.firstRow(Data("[]".utf8)) == nil)
}

@Test func aResponseThatIsntRowsIsAnError() {
    #expect(throws: LiveError.badResponse) { try WeekSource.firstRow(Data("{\"message\":\"x\"}".utf8)) }
    #expect(throws: LiveError.badResponse) { try WeekSource.firstRow(Data("[{\"week\":11}]".utf8)) }
}

@Test func aNewerSchemaIsRefused() throws {
    var obj = try JSONSerialization.jsonObject(with: fixture) as! [String: Any]
    obj["schema_version"] = 99
    let newer = try JSONSerialization.data(withJSONObject: obj)
    #expect(throws: PayloadError.unsupportedVersion(99)) { try WeekSource.firstRow(rows([newer])) }
}

@Test func theSavedWeekReadsBack() throws {
    let dir = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: dir) }
    let saved = SavedWeek(file: dir.appending(path: "FilmRoom/week.json"))
    #expect(saved.load() == nil)
    try saved.save(LiveWeek(data: fixture))
    #expect(saved.load()?.payload == .week11Sample)
    try Data("not json".utf8).write(to: saved.file)
    #expect(saved.load() == nil) // a broken copy is ignored, not fatal
}

// MARK: - Sign-in

@Test func closingGooglesSheetIsNotAFailure() {
    #expect(SignInFailure.from(ASWebAuthenticationSessionError(.canceledLogin)) == nil)
}

@Test func aGoogleAccountWithNoFilmRoomUserIsSaidSo() {
    // What Supabase puts on the callback URL when sign-ups are off and the account is new.
    let refused = AuthError.pkceGrantCodeExchange(
        message: "Signups not allowed for this instance", error: "access_denied", code: "signup_disabled"
    )
    #expect(SignInFailure.from(refused) == .notOnFilmRoom)
    let other = AuthError.pkceGrantCodeExchange(message: "x", error: "server_error", code: "unexpected_failure")
    #expect(SignInFailure.from(other) == .failed)
    #expect(SignInFailure.from(URLError(.notConnectedToInternet)) == .offline)
    #expect(SignInFailure.from(URLError(.timedOut)) == .failed)
}

@Test func googleComesBackOnTheAppsOwnScheme() {
    #expect(WeekSource.callback.absoluteString == "utcs.filmroom://login-callback")
}
