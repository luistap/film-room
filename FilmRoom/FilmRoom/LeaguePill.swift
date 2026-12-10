import FilmRoomKit
import FilmRoomLive
import SwiftUI

/// The account's leagues and how to switch (WeekModel.leagueChoice), for the league pill.
struct LeagueChoice {
    let leagues: [AccountLeague]
    let selected: String?
    /// Each league as last read, in `leagues`' order.
    let summaries: [LeagueSummary]
    /// The league shown before the last switch: a long press on the pill goes back to it.
    let previous: String?
    let select: (String) -> Void
    /// Opens the pill's card (Dec 10, Luis: A on the design canvas).
    let open: () -> Void
    let add: () -> Void
    /// Settings › Account (Nov 30: Settings opens from this menu, round 14 row 11 A).
    let settings: () -> Void

    /// The tabs cross-fade to the league picked (Dec 10, Luis).
    static let fade = Animation.easeInOut(duration: 0.25)

    /// Another league with a call locking within a day, for the pill's orange dot.
    var headsUp: LeagueSummary? { summaries.first { $0.id != selected && $0.soon != nil } }
}

extension EnvironmentValues {
    /// Set once on the tab view; nil on the sample (nothing to switch to).
    @Entry var leagueChoice: LeagueChoice? = nil
}

/// The league pill at the top of This Week, Receipts and the League map (Dec 10, Luis: B + C
/// with D's dot on the design canvas). Two lines: the league, then your week ("WK 14 · 8–5 ·
/// 2ND"). The other leagues' marks peek out behind yours, and an orange dot, with a line
/// under the pill, shows while another league has a call locking within a day. A tap opens
/// the card of your leagues (LeagueCard); a long press goes back to the last league.
struct LeaguePill: View {
    let payload: WeekPayload
    /// The League map's smaller pill, over the map.
    var compact = false
    @Environment(\.leagueChoice) private var choice
    @State private var presses = 0

    var others: [LeagueSummary] { choice?.summaries.filter { $0.id != choice?.selected } ?? [] }
    var size: CGFloat { compact ? 30 : 36 }

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            label
                .padding(.leading, 7).padding(.trailing, 14).frame(height: compact ? 44 : 52)
                .contentShape(Capsule())
                .glassEffect(.regular.interactive(), in: .capsule)
                .onTapGesture { open() }
                .onLongPressGesture(minimumDuration: 0.45) { goBack() }
                .sensoryFeedback(.impact(weight: .light), trigger: presses)
                .accessibilityElement(children: .ignore)
                .accessibilityAddTraits(.isButton)
                .accessibilityLabel("League: \(payload.league.name)")
                .accessibilityValue(LeagueSummary.line(payload))
                .accessibilityHint(choice == nil ? "" : "Shows your leagues, adds one, or opens Settings")
                .accessibilityAction { open() }
                .accessibilityActions {
                    if let previous = previousName { Button("Back to \(previous)") { goBack() } }
                }
            if let heads = choice?.headsUp, let soon = heads.soon {
                Text("● \(heads.name) · \(soon.count) call\(soon.count == 1 ? "" : "s") lock \(CT.dayClock(soon.first))")
                    .monoLabel(9.5, color: FR.orange)
                    .lineLimit(1)
                    .padding(.leading, 10)
            }
        }
    }

    var label: some View {
        HStack(spacing: 10) {
            marks
            VStack(alignment: .leading, spacing: 1) {
                Text(payload.league.name.uppercased()).font(FR.cond(compact ? 17 : 19, .bold)).foregroundStyle(FR.ink)
                    .lineLimit(1)
                Text(LeagueSummary.line(payload)).monoLabel(9.5).lineLimit(1)
            }
            if choice != nil {
                Image(systemName: "chevron.up.chevron.down").font(.system(size: 11, weight: .semibold)).foregroundStyle(FR.sub)
            }
        }
    }

    /// Yours in front; the next league's peeking out behind; "+2" for any more.
    var marks: some View {
        HStack(spacing: 4) {
            ZStack(alignment: .leading) {
                if let other = others.first {
                    TeamMark(other.team, size: size)
                        .overlay(Circle().stroke(FR.bg, lineWidth: 1.5))
                        .opacity(0.8)
                        .offset(x: size * 0.45)
                }
                TeamMark(payload.myTeam, size: size)
                    .overlay(Circle().stroke(FR.bg, lineWidth: 1.5))
                    .overlay(alignment: .topTrailing) {
                        if choice?.headsUp != nil {
                            Circle().fill(FR.orange).frame(width: 10, height: 10)
                                .overlay(Circle().stroke(FR.bg, lineWidth: 2))
                                .offset(x: 2, y: -2)
                        }
                    }
            }
            .frame(width: size + (others.isEmpty ? 0 : size * 0.45), alignment: .leading)
            if others.count > 1 { Text("+\(others.count - 1)").monoLabel(9.5, bold: true, color: FR.sub) }
        }
    }

    var previousName: String? {
        guard let id = choice?.previous else { return nil }
        return choice?.summaries.first { $0.id == id }?.name
    }

    func open() {
        guard let choice else { return }
        presses += 1
        withAnimation(.spring(duration: 0.35, bounce: 0.15)) { choice.open() }
    }

    func goBack() {
        guard let choice, let previous = choice.previous else { return }
        presses += 1
        withAnimation(LeagueChoice.fade) { choice.select(previous) }
    }
}

/// The pill's card, over the tabs (Dec 10, Luis: A on the design canvas). It grows out of
/// the pill: your leagues, each with its standing, what needs you and this week's margin;
/// then "Add a league" and Settings.
struct LeagueCard: View {
    let choice: LeagueChoice
    let payload: WeekPayload
    let close: () -> Void

    var body: some View {
        ZStack(alignment: .top) {
            Color.black.opacity(0.4).ignoresSafeArea()
                .onTapGesture(perform: close)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 0) {
                Button(action: close) {
                    HStack(spacing: 10) {
                        TeamMark(payload.myTeam, size: 36)
                        Text(payload.league.name.uppercased()).font(FR.cond(19, .bold)).foregroundStyle(FR.ink).lineLimit(1)
                        Spacer()
                        Image(systemName: "chevron.up").font(.system(size: 12, weight: .semibold)).foregroundStyle(FR.sub)
                    }
                    .padding(.leading, 8).padding(.trailing, 14).frame(height: 52)
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("League: \(payload.league.name)")
                .accessibilityHint("Closes your leagues")
                Text("Your leagues · week \(payload.week.week)").monoLabel(9.5).padding(.horizontal, 14).padding(.top, 10).padding(.bottom, 6)
                ForEach(choice.summaries) { row($0) }
                Rectangle().fill(FR.line).frame(height: 1).padding(.horizontal, 12).padding(.vertical, 8)
                Button { close(); choice.add() } label: {
                    HStack(spacing: 12) {
                        Image(systemName: "plus").font(.system(size: 16, weight: .semibold)).foregroundStyle(FR.ink)
                            .frame(width: 44, height: 44)
                            .overlay(Circle().strokeBorder(Color.white.opacity(0.3), style: StrokeStyle(lineWidth: 1.5, dash: [4, 3])))
                        VStack(alignment: .leading, spacing: 3) {
                            Text("Add a league").font(.system(size: 16, weight: .semibold)).foregroundStyle(FR.ink)
                            Text("ESPN now · Sleeper, Yahoo soon").monoLabel(9.5)
                        }
                        Spacer()
                    }
                    .padding(.horizontal, 12).padding(.vertical, 6)
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Add a league")
                Button { close(); choice.settings() } label: {
                    Label("Settings", systemImage: "gearshape").font(.system(size: 14, weight: .semibold)).foregroundStyle(FR.sub)
                        .frame(maxWidth: .infinity).frame(height: 44)
                        .background(Color.white.opacity(0.05), in: .rect(cornerRadius: 16))
                        .overlay(RoundedRectangle(cornerRadius: 16).strokeBorder(Color.white.opacity(0.1)))
                }
                .buttonStyle(.plain)
                .padding(.horizontal, 4).padding(.top, 8)
            }
            .padding(8)
            .glassEffect(.regular.tint(Color.black.opacity(0.35)), in: .rect(cornerRadius: 28))
            // VoiceOver stays in the card; the two-finger scrub closes it
            .accessibilityElement(children: .contain)
            .accessibilityAddTraits(.isModal)
            .accessibilityAction(.escape, close)
            .padding(.horizontal, 14)
            .padding(.top, 4)
            .transition(.scale(scale: 0.4, anchor: .topLeading).combined(with: .opacity))
        }
    }

    func row(_ s: LeagueSummary) -> some View {
        let shown = s.id == choice.selected
        return Button {
            close()
            if !shown { withAnimation(LeagueChoice.fade) { choice.select(s.id) } }
        } label: {
            HStack(spacing: 12) {
                TeamMark(s.team, size: 44)
                    .overlay(alignment: .topTrailing) {
                        if !shown, s.soon != nil {
                            Circle().fill(FR.orange).frame(width: 12, height: 12)
                                .overlay(Circle().stroke(Color(hex: 0x1E1E21), lineWidth: 2))
                        }
                    }
                VStack(alignment: .leading, spacing: 3) {
                    Text(s.name).font(.system(size: 16, weight: .semibold)).foregroundStyle(FR.ink).lineLimit(1)
                    if !shown, let soon = s.soon {
                        Text("\(soon.count) call\(soon.count == 1 ? "" : "s") lock \(CT.dayClock(soon.first))").monoLabel(9.5, color: FR.orange)
                    } else {
                        Text(([s.standing, "\(s.clips) clip\(s.clips == 1 ? "" : "s")"] as [String?]).compactMap { $0 }.joined(separator: " · "))
                            .monoLabel(9.5)
                    }
                }
                .lineLimit(1)
                Spacer(minLength: 6)
                if let m = s.margin {
                    VStack(alignment: .trailing, spacing: 2) {
                        Text(String.signed(m)).font(FR.cond(24, .bold)).foregroundStyle(FR.signal(m))
                        Text("Proj margin").monoLabel(8.5)
                    }
                }
                Image(systemName: "checkmark").font(.system(size: 15, weight: .bold)).foregroundStyle(FR.ink)
                    .opacity(shown ? 1 : 0)
            }
            .padding(12)
            .background(shown ? Color.white.opacity(0.07) : .clear, in: .rect(cornerRadius: 20))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(rowLabel(s, shown: shown))
        .accessibilityIdentifier(shown ? "leagueRow.shown" : "leagueRow")
    }

    func rowLabel(_ s: LeagueSummary, shown: Bool) -> String {
        var parts = [s.name]
        if let standing = s.standing { parts.append(standing) }
        if let m = s.margin { parts.append("projected margin \(String.signed(m))") }
        if let soon = s.soon, !shown { parts.append("\(soon.count) locking \(CT.dayClock(soon.first))") }
        if shown { parts.append("showing") }
        return parts.joined(separator: ", ")
    }
}
