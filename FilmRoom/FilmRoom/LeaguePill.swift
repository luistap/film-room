import FilmRoomKit
import FilmRoomLive
import SwiftUI

/// The account's leagues and how to switch (WeekModel.leagueChoice), for the league pill.
struct LeagueChoice {
    let leagues: [AccountLeague]
    let selected: String?
    let select: (String) -> Void
    let add: () -> Void
    /// Settings › Account (Nov 30: Settings opens from this menu, round 14 row 11 A).
    let settings: () -> Void
}

extension EnvironmentValues {
    /// Set once on the tab view; nil on the sample (nothing to switch to).
    @Entry var leagueChoice: LeagueChoice? = nil
}

/// The league pill at the top of This Week, Receipts and the League map (round 12 row 1 A):
/// your team's mark and the league's name. It opens a menu of your leagues, a check on the
/// one shown, and "Add a league" (Luis, Nov 29: r20b row 1 A, one league at a time), then
/// Settings (Nov 30).
struct LeaguePill: View {
    let payload: WeekPayload
    var font: Font = .system(size: 17, weight: .semibold)
    var height: CGFloat = 44
    @Environment(\.leagueChoice) private var choice

    var body: some View {
        Menu {
            if let choice {
                ForEach(choice.leagues) { lg in
                    Button { choice.select(lg.id) } label: {
                        if lg.id == choice.selected {
                            Label(lg.name ?? "A league", systemImage: "checkmark")
                        } else {
                            Text(lg.name ?? "A league")
                        }
                    }
                }
                Divider()
                Button(action: choice.add) { Label("Add a league", systemImage: "plus") }
                Divider()
                Button(action: choice.settings) { Label("Settings", systemImage: "gearshape") }
            }
        } label: {
            HStack(spacing: 8) {
                TeamMark(payload.myTeam, size: 26)
                Text(payload.league.name).font(font).foregroundStyle(FR.ink).lineLimit(1)
                Image(systemName: "chevron.down").font(.system(size: 12, weight: .semibold)).foregroundStyle(FR.sub)
            }
            .padding(.leading, 6).padding(.trailing, 14).frame(height: height)
            .glassEffect(.regular.interactive(), in: .capsule)
        }
        .disabled(choice == nil)
        .accessibilityLabel("League: \(payload.league.name)")
        .accessibilityHint(choice.map { $0.leagues.count > 1 ? "Switches leagues, adds one, or opens Settings" : "Adds a league or opens Settings" } ?? "")
    }
}
