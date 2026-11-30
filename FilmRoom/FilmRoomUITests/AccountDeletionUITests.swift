import XCTest

/// Deletes an account from Settings › Account (Nov 30) and lands on the welcome. Only for a
/// throwaway user the Mac makes (an @film-room.invalid address): the test reads the email on
/// Account and stops before the delete alert unless it is one. Runs only when asked, with
/// that user's refresh token (never printed):
///   TEST_RUNNER_FR_UITEST_DELETE=1 TEST_RUNNER_FR_DELETE_TOKEN=<token> xcodebuild test …
///   -only-testing:FilmRoomUITests/AccountDeletionUITests
final class AccountDeletionUITests: XCTestCase {
    @MainActor
    func testDeletingAThrowawayAccountGoesBackToTheWelcome() throws {
        let env = ProcessInfo.processInfo.environment
        guard env["FR_UITEST_DELETE"] == "1", let token = env["FR_DELETE_TOKEN"], !token.isEmpty else {
            throw XCTSkip("not asked (FR_UITEST_DELETE=1 and FR_DELETE_TOKEN)")
        }
        let shots = env["FR_UITEST_SHOTS"].map { URL(fileURLWithPath: $0) }
        func shot(_ name: String) {
            Thread.sleep(forTimeInterval: 1)
            if let shots { try? XCUIScreen.main.screenshot().pngRepresentation.write(to: shots.appending(path: "\(name).png")) }
        }
        let app = XCUIApplication()
        app.launchEnvironment["FR_REFRESH_TOKEN"] = token
        app.launch()
        // no league yet: the first run, with Settings on its first step
        let link = app.buttons["Account and settings"]
        XCTAssertTrue(link.waitForExistence(timeout: 20))
        shot("1-first-run")
        link.tap()
        XCTAssertTrue(app.staticTexts["SETTINGS"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["Back to Add a league"].exists)
        app.staticTexts.matching(NSPredicate(format: "label ENDSWITH %@", "@film-room.invalid")).firstMatch.tap()
        XCTAssertTrue(app.staticTexts["ACCOUNT"].waitForExistence(timeout: 5))
        let email = app.staticTexts.matching(NSPredicate(format: "label ENDSWITH %@", "@film-room.invalid")).firstMatch
        guard email.exists else { return XCTFail("not a throwaway account: not deleting") }
        shot("2-account")
        app.staticTexts["Delete account…"].tap()
        let confirm = app.alerts.buttons["Delete Account"]
        XCTAssertTrue(confirm.waitForExistence(timeout: 5))
        shot("3-alert")
        confirm.tap()
        XCTAssertTrue(app.buttons["Continue with Google"].waitForExistence(timeout: 20))
        shot("4-welcome")
    }
}
