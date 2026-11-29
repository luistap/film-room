//
//  FilmRoomApp.swift
//  FilmRoom
//
//  Created by Luis Tapia on 11/10/26.
//

import FilmRoomKit
import SwiftUI

@main
struct FilmRoomApp: App {
    @State private var model = WeekModel()
    @Environment(\.scenePhase) private var phase

    init() {
        FR.registerFonts()
    }

    var body: some Scene {
        WindowGroup {
            Group {
                if model.showsWelcome {
                    // No one signed in: the welcome, with Continue with Google.
                    WelcomeView(
                        signingIn: model.signingIn, problem: model.signInProblem,
                        signIn: { Task { await model.signIn() } }, browseSample: model.browseSample
                    )
                } else if model.showsOnboarding, let onboarding = model.onboarding {
                    // Signed in with no league yet: the first run (round 20 B).
                    OnboardingView(model: onboarding)
                } else {
                    // The user's week from Supabase (WeekModel: saved copy, then a fresh read).
                    RootView(payload: model.payload, notice: model.notice)
                        .id(model.weekKey)
                        .environment(\.leagueChoice, model.leagueChoice)
                }
            }
            .preferredColorScheme(.dark) // dark first; light mode is designed second
            .task(id: phase) {
                guard phase == .active else { return }
                while !Task.isCancelled {
                    await model.refresh()
                    try? await Task.sleep(for: .seconds(300))
                }
            }
        }
    }
}
