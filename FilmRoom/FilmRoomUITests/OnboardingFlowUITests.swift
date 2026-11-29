import XCTest

/// Walks the first run (round 20 B) up to ESPN's own sign-in page, on a simulator signed in to
/// Film Room, and saves a screenshot of each step. It stops there: signing in to ESPN takes a
/// real ESPN account, which only a person types. Runs only when asked:
///   TEST_RUNNER_FR_UITEST_ONBOARDING=1 TEST_RUNNER_FR_UITEST_SHOTS=<folder>
///   xcodebuild test … -only-testing:FilmRoomUITests/OnboardingFlowUITests
final class OnboardingFlowUITests: XCTestCase {
    @MainActor
    func testTheFirstRunReachesESPNsSignIn() throws {
        let env = ProcessInfo.processInfo.environment
        guard env["FR_UITEST_ONBOARDING"] == "1" else { throw XCTSkip("not asked (FR_UITEST_ONBOARDING=1)") }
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

        XCTAssertTrue(any("label ==[c] %@", "Sign in to ESPN").waitForExistence(timeout: 5))
        shot("espn-sign-in")
        app.buttons.matching(NSPredicate(format: "label ==[c] %@", "Sign in to ESPN")).firstMatch.tap()

        XCTAssertTrue(app.webViews.firstMatch.waitForExistence(timeout: 10), "ESPN's sheet didn't open")
        Thread.sleep(forTimeInterval: 8) // ESPN's page loads its sign-in form
        shot("espn-page")
        app.buttons["Cancel"].tap()
        XCTAssertTrue(any("label ==[c] %@", "Sign in to ESPN").waitForExistence(timeout: 5))
    }
}
