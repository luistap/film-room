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
    /// What the screen shows when it isn't a fresh read of your week (WeekModel.notice).
    var notice: String? = nil
    enum Tabs: Hashable { case week, roster, league, receipts }
    /// For simulator screenshots, `-FRRoute map…` starts on the League tab and
    /// `-FRRoute receipts` on Receipts.
    @State private var tab: Tabs = {
        let args = ProcessInfo.processInfo.arguments
        guard let i = args.firstIndex(of: "-FRRoute"), i + 1 < args.count else { return .week }
        if args[i + 1] == "receipts" { return .receipts }
        return args[i + 1].hasPrefix("map") ? .league : .week
    }()

    var body: some View {
        TabView(selection: $tab) {
            Tab("This Week", systemImage: "calendar", value: .week) {
                ThisWeekView(payload: payload)
            }
            Tab("Roster", systemImage: "person", value: .roster) {
                NotYet(title: "Roster", note: "Ticker rows by position, with the depth panel (round 9).")
            }
            Tab("League", systemImage: "person.2", value: .league) {
                LeagueMapView(payload: payload)
            }
            Tab("Receipts", systemImage: "doc.text", value: .receipts) {
                ReceiptsView(payload: payload)
            }
        }
        .tint(FR.ink)
        .environment(\.dataNotice, notice)
    }
}

/// A tab that isn't built yet.
struct NotYet: View {
    let title: String
    let note: String
    @Environment(\.dataNotice) private var notice

    var body: some View {
        ZStack {
            FilmBackground()
            VStack(spacing: 10) {
                if let notice { DataNotice(text: notice).padding(.bottom, 16) }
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
