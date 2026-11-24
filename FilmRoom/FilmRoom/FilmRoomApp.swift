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
            // The user's week from Supabase (WeekModel: saved copy, then a fresh read).
            RootView(payload: model.payload, notice: model.notice)
                .id(model.weekKey)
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
