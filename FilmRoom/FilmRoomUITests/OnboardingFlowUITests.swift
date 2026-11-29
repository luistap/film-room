import XCTest

/// Walks the first run (round 20 B) against the live endpoint, signed in as whoever the
/// simulator's session is, and saves a screenshot of each step. Runs only when given a league:
///   TEST_RUNNER_FR_UITEST_LEAGUE_LINK=<an ESPN league link> TEST_RUNNER_FR_UITEST_TEAM=<team abbrev>
///   TEST_RUNNER_FR_UITEST_SHOTS=<folder> xcodebuild test … -only-testing:FilmRoomUITests/OnboardingFlowUITests
/// Saving a league the account already has changes nothing but rewrites its week (as the
/// hourly writer does). The link is a secret (the league ID): never commit or print it.
final class OnboardingFlowUITests: XCTestCase {
    @MainActor
    func testTheFirstRunAddsALeague() throws {
        let env = ProcessInfo.processInfo.environment
        guard let link = env["FR_UITEST_LEAGUE_LINK"], !link.isEmpty, let team = env["FR_UITEST_TEAM"] else {
            throw XCTSkip("no league given (FR_UITEST_LEAGUE_LINK)")
        }
        let shots = env["FR_UITEST_SHOTS"].map { URL(fileURLWithPath: $0) }
        var n = 0
        func shot(_ name: String) {
            n += 1
            Thread.sleep(forTimeInterval: 0.6) // past the step's fade
            let png = XCUIScreen.main.screenshot().pngRepresentation
            if let shots { try? png.write(to: shots.appending(path: String(format: "%02d-%@.png", n, name))) }
        }
        func any(_ format: String, _ arg: String) -> XCUIElement {
            XCUIApplication().descendants(matching: .any).matching(NSPredicate(format: format, arg)).firstMatch
        }

        continueAfterFailure = false
        let app = XCUIApplication()
        app.launchArguments = ["-FROnboarding"]
        app.launch()

        XCTAssertTrue(any("label ==[c] %@", "Where do you play?").waitForExistence(timeout: 20))
        shot("where")
        any("label BEGINSWITH %@", "ESPN").tap()

        XCTAssertTrue(any("label ==[c] %@", "Your ESPN league").waitForExistence(timeout: 5))
        shot("espn-empty")
        let field = app.textFields.firstMatch
        field.tap()
        field.typeText(link + "\n")
        let add = app.buttons.matching(NSPredicate(format: "label BEGINSWITH[c] %@", "Add ")).firstMatch
        XCTAssertTrue(add.waitForExistence(timeout: 30), "ESPN's preview never came")
        shot("espn-found") // shows the link: keep local
        add.tap()

        XCTAssertTrue(any("label ==[c] %@", "Which team is yours?").waitForExistence(timeout: 5))
        shot("team")
        app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", "\(team),")).firstMatch.tap()
        shot("team-picked")
        app.buttons.matching(NSPredicate(format: "label ==[c] %@", "That’s my team")).firstMatch.tap()

        XCTAssertTrue(any("label ==[c] %@", "Your leagues").waitForExistence(timeout: 90), "the save didn't finish")
        shot("leagues")
        app.buttons.matching(NSPredicate(format: "label ==[c] %@", "Continue")).firstMatch.tap()

        let notNow = app.buttons.matching(NSPredicate(format: "label ==[c] %@", "Not now")).firstMatch
        if notNow.waitForExistence(timeout: 5) {
            shot("alerts")
            notNow.tap() // leaves iOS's notification permission unasked
        }
        XCTAssertTrue(app.tabBars.buttons["This Week"].waitForExistence(timeout: 30))
        shot("this-week")
    }
}
