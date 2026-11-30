import XCTest

/// Switches leagues from the league pill on an account with two (r20b row 1 A) and saves a
/// screenshot of each. Runs only when asked:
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
        shot("2-menu")
        let other = app.buttons.matching(NSPredicate(format: "NOT (label CONTAINS %@) AND label != %@", String(before.dropFirst("League: ".count)), "Add a league"))
            .matching(NSPredicate(format: "label != ''")).allElementsBoundByIndex
            .first { $0.isHittable && !$0.label.hasPrefix("League:") && !["This Week", "Roster", "League", "Receipts", "Notifications", "Settings"].contains($0.label) }
        try XCTUnwrap(other, "no other league in the menu").tap()
        let switched = NSPredicate(format: "label != %@", before)
        expectation(for: switched, evaluatedWith: pill)
        waitForExpectations(timeout: 10)
        shot("3-after")
    }
}
