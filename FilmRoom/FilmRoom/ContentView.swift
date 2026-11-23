//
//  ContentView.swift
//  FilmRoom
//
//  Created by Luis Tapia on 11/10/26.
//

import FilmRoomKit
import SwiftUI

/// The four tabs (DESIGN.md, round 12 row 1 A): This Week, Roster, League, Receipts.
/// Each tab is its own navigation stack: detail pages are full pages with a back button
/// (Luis, Nov 21), not sheets.
struct RootView: View {
    let payload: WeekPayload

    var body: some View {
        TabView {
            Tab("This Week", systemImage: "calendar") {
                ThisWeekView(payload: payload)
            }
            Tab("Roster", systemImage: "person") {
                NotYet(title: "Roster", note: "Ticker rows by position, with the depth panel (round 9).")
            }
            Tab("League", systemImage: "person.2") {
                NotYet(title: "League", note: "The Playbook map: managers, trades, pairs (rounds 4 and 8).")
            }
            Tab("Receipts", systemImage: "doc.text") {
                NotYet(title: "Receipts", note: "Graded calls, after the demo's must-haves.")
            }
        }
        .tint(FR.ink)
    }
}

/// A tab that isn't built yet.
struct NotYet: View {
    let title: String
    let note: String

    var body: some View {
        ZStack {
            FilmBackground()
            VStack(spacing: 10) {
                Text(title.uppercased()).font(FR.cond(34, .bold)).foregroundStyle(FR.ink)
                Text(note).font(.system(size: 15)).foregroundStyle(FR.sub).multilineTextAlignment(.center)
                Text("Not built yet").monoLabel()
            }
            .padding(32)
        }
    }
}

#Preview {
    FR.registerFonts()
    return RootView(payload: .week11Sample)
        .preferredColorScheme(.dark)
}
