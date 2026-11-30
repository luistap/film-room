import XCTest

/// Opens Settings from the league pill's menu, then Account (r20b row 2, Nov 30), and comes
/// back, saving a screenshot of each. It never opens the delete alert: it runs on the real
/// account. Runs only when asked:
///   TEST_RUNNER_FR_UITEST_SETTINGS=1 TEST_RUNNER_FR_UITEST_SHOTS=<folder> xcodebuild test …
///   -only-testing:FilmRoomUITests/SettingsUITests
final class SettingsUITests: XCTestCase {
    @MainActor
    func testSettingsOpensFromThePillAndShowsTheAccount() throws {
        let env = ProcessInfo.processInfo.environment
        guard env["FR_UITEST_SETTINGS"] == "1" else { throw XCTSkip("not asked (FR_UITEST_SETTINGS=1)") }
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
        pill.tap()
        let settings = app.buttons["Settings"]
        XCTAssertTrue(settings.waitForExistence(timeout: 5))
        shot("1-menu")
        settings.tap()
        XCTAssertTrue(app.staticTexts["SETTINGS"].waitForExistence(timeout: 5))
        shot("2-settings")
        app.staticTexts["Google"].firstMatch.tap()
        XCTAssertTrue(app.staticTexts["ACCOUNT"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.staticTexts["Delete account…"].exists)
        XCTAssertTrue(app.staticTexts["Add a league"].exists)
        // the ESPN row settles on an answer (or the server can't say yet)
        let espn = NSPredicate(format: "label IN %@", ["Sign out of ESPN", "Sign in", "Sign in to ESPN"])
        XCTAssertTrue(app.buttons.matching(espn).firstMatch.waitForExistence(timeout: 15))
        shot("3-account")
        app.buttons["Back to Settings"].tap()
        XCTAssertTrue(app.staticTexts["SETTINGS"].waitForExistence(timeout: 5))
        app.buttons["Back to This Week"].tap()
        XCTAssertTrue(pill.waitForExistence(timeout: 5))
        shot("4-back")
    }
}
