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
    init() {
        FR.registerFonts()
    }

    var body: some Scene {
        WindowGroup {
            // Sample data until the app reads its week from Supabase (handoff, UI step 6).
            RootView(payload: .week11Sample)
                .preferredColorScheme(.dark) // dark first; light mode is designed second
        }
    }
}
