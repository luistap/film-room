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
                        .transition(.opacity) // a league switch cross-fades (LeagueChoice.fade)
                        .environment(\.leagueChoice, model.leagueChoice)
                        .environment(\.espnNotice, model.espnNotice)
                        // the league pill's card, over the tabs (Dec 10, Luis: A)
                        .overlay {
                            if model.showingLeagues, let choice = model.leagueChoice {
                                LeagueCard(choice: choice, payload: model.payload) {
                                    withAnimation(.spring(duration: 0.3, bounce: 0.1)) { model.showingLeagues = false }
                                }
                            }
                        }
                        // ESPN's page again, from This Week's signed-out notice
                        .sheet(isPresented: Binding(get: { model.showingESPN && !model.showingSettings },
                                                    set: { model.showingESPN = $0 })) {
                            ESPNSignInSheet(
                                done: { swid, s2 in Task { await model.espnSignedIn(swid: swid, espnS2: s2) } },
                                cancel: { model.showingESPN = false }
                            )
                        }
                }
            }
            // Settings › Account (Nov 30): from the league pill's menu, or the first run's
            // first step on an account with no league yet
            .fullScreenCover(isPresented: $model.showingSettings) { SettingsView(model: model) }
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
