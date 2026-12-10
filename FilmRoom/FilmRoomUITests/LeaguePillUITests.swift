import XCTest

/// Switches leagues from the league pill's card on an account with two (r20b row 1 A; the
/// card, Dec 10) and saves a screenshot of each. Runs only when asked:
///   TEST_RUNNER_FR_UITEST_PILL=1 TEST_RUNNER_FR_UITEST_SHOTS=<folder> xcodebuild test …
///   -only-testing:FilmRoomUITests/LeaguePillUITests
final class LeaguePillUITests: XCTestCase {
    @MainActor
    func testThePillSwitchesLeagues() throws {
        let env = ProcessInfo.processInfo.environment
        guard env["FR_UITEST_PILL"] == "1" else { throw XCTSkip("not asked (FR_UITEST_PILL=1)") }
        let shots = env["FR_UITEST_SHOTS"].map { URL(fileURLWithPath: $0) }
        func shot(_ name: String) {
            Thread.sleep(forTimeInterval: 1)
            if let shots { try? XCUIScreen.main.screenshot().pngRepresentation.write(to: shots.appending(path: "\(name).png")) }
        }
        let app = XCUIApplication()
        app.launch()
        let pill = app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "League:")).firstMatch
        XCTAssertTrue(pill.waitForExistence(timeout: 20))
        Thread.sleep(forTimeInterval: 3) // the first read
        let before = pill.label
        shot("1-before")
        pill.tap()
        let other = app.buttons["leagueRow"].firstMatch
        XCTAssertTrue(other.waitForExistence(timeout: 5), "no other league in the card")
        XCTAssertTrue(app.buttons["leagueRow.shown"].exists, "the league shown isn't checked")
        shot("2-card")
        other.tap()
        let switched = NSPredicate(format: "label != %@", before)
        expectation(for: switched, evaluatedWith: pill)
        waitForExpectations(timeout: 10)
        shot("3-after")
    }
}
