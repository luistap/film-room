import FilmRoomKit
import FilmRoomLive
import SwiftUI

// Settings › Account and ESPN signed you out (Luis, Nov 30: r20b row 2 and 3B as drawn, with
// the Google account for Apple's, "Sign out of ESPN" for "Remove", and 3A and 3C dropped).
// Settings opens from the league pill's menu (round 14 row 11 A) over the tabs; it is one
// grouped list (round 13 row 3 A) whose one row for now is Account.

/// Settings: a full-screen page over the tabs, its back pill returning to This Week.
struct SettingsView: View {
    @Bindable var model: WeekModel
    /// `-FRAccount` opens on Account (simulator screenshots).
    @State private var path: [String] = ProcessInfo.processInfo.arguments.contains("-FRAccount") ? ["account"] : []

    var body: some View {
        NavigationStack(path: $path) {
            FullPage {
                BackPill(model.showsOnboarding ? "Add a league" : "This Week", current: "Settings").padding(.bottom, 4)
                Text("SETTINGS").font(FR.cond(44, .heavy)).foregroundStyle(FR.ink)
                    .pageHeading("Settings", back: model.showsOnboarding ? "Add a league" : "This Week")
                SettingsGroup(title: "Account") {
                    NavigationLink(value: "account") {
                        SettingsRow(
                            icon: { AccountIcon(google: model.account?.google ?? false) },
                            title: model.account?.google == true ? "Google" : "Signed in",
                            sub: model.account?.email
                        ) { Chevron() }
                    }
                    .buttonStyle(.plain)
                }
            }
            .toolbar(.hidden, for: .navigationBar)
            .navigationDestination(for: String.self) { _ in AccountView(model: model) }
        }
        .sheet(isPresented: Binding(get: { model.showingESPN && model.showingSettings }, set: { model.showingESPN = $0 })) {
            ESPNSignInSheet(
                done: { swid, s2 in Task { await model.espnSignedIn(swid: swid, espnS2: s2) } },
                cancel: { model.showingESPN = false }
            )
        }
    }
}

/// r20b row 2: who you're signed in as, your leagues, the sign-in Film Room keeps, and
/// deleting the account.
struct AccountView: View {
    @Bindable var model: WeekModel
    @State private var confirmSignOut = false
    @State private var confirmDelete = false
    @State private var checked = false

    var body: some View {
        FullPage {
            BackPill("Settings", current: "Account").padding(.bottom, 4)
            Text("ACCOUNT").font(FR.cond(44, .heavy)).foregroundStyle(FR.ink)
                .pageHeading("Account", back: "Settings")

            SettingsGroup(title: "Signed in", foot: "The email is whatever Google shares. Film Room never asks for one.") {
                SettingsRow(
                    icon: { AccountIcon(google: model.account?.google ?? false) },
                    title: model.account?.google == true ? "Google" : "Film Room account",
                    sub: model.account?.email ?? "No email shared"
                ) { EmptyView() }
            }

            SettingsGroup(title: "Your leagues · \(model.leagues.count)") {
                ForEach(Array(model.leagues.enumerated()), id: \.element.id) { i, lg in
                    let week = model.week(of: lg.id)
                    SettingsRow(
                        icon: { TeamMark(week?.myTeam, size: 34) },
                        title: lg.name ?? "A league",
                        sub: week?.myTeam.map { "You: \($0.name)" },
                        first: i == 0
                    ) { PlatformTag(lg.platform) }
                }
                Button {
                    model.showingSettings = false
                    model.addLeague()
                } label: {
                    HStack(spacing: 12) {
                        Text("+").font(.system(size: 24)).frame(width: 34)
                        Text("Add a league").font(.system(size: 16, weight: .semibold))
                        Spacer()
                    }
                    .foregroundStyle(FR.ink)
                    .padding(.horizontal, 16).frame(height: 54)
                    .overlay(alignment: .top) { if !model.leagues.isEmpty { FR.line.frame(height: 1) } }
                    .contentShape(.rect)
                }
                .buttonStyle(.plain)
            }

            SettingsGroup(
                title: "Sign-ins Film Room keeps",
                foot: "Signing out deletes it from Film Room’s server. Leagues ESPN keeps private stop updating until you sign in again."
            ) {
                SettingsRow(icon: { ESPNTile() }, title: "ESPN", sub: espnLine, subColor: espnLineColor) {
                    espnAction
                }
            }

            SettingsGroup(foot: "Deletes your account, your leagues in Film Room and every sign-in it kept. Your leagues on ESPN aren’t touched.") {
                Button { confirmDelete = true } label: {
                    SettingsRow(icon: { EmptyView() }, title: "Delete account…", sub: nil, titleColor: FR.red) {
                        if model.deleting { ProgressView().tint(FR.sub) } else { Chevron() }
                    }
                }
                .buttonStyle(.plain)
                .disabled(model.deleting)
            }

            if let problem = model.accountProblem {
                Text(problem).font(.system(size: 14, weight: .medium)).foregroundStyle(FR.orange)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .toolbar(.hidden, for: .navigationBar)
        .task {
            await model.checkESPN()
            checked = true
        }
        .alert("Sign out of ESPN?", isPresented: $confirmSignOut) {
            Button("Sign Out", role: .destructive) { Task { await model.signOutOfESPN() } }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("Film Room deletes the ESPN sign-in it keeps. Leagues ESPN keeps private stop updating until you sign in again.")
        }
        .alert("Delete your Film Room account?", isPresented: $confirmDelete) {
            Button("Delete Account", role: .destructive) { Task { await model.deleteAccount() } }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("Your leagues, weeks and the ESPN sign-in Film Room keeps are deleted. This can’t be undone.")
        }
    }

    private var espnLine: String {
        guard checked else { return "Checking…" }
        guard let s = model.espn else { return "Couldn’t check with ESPN just now" }
        if !s.kept { return "None kept" }
        return s.signedIn ? "Encrypted on our server · read-only" : "ESPN signed you out"
    }

    private var espnLineColor: Color {
        model.espn.map { $0.kept && !$0.signedIn } == true ? FR.orange : FR.muted
    }

    @ViewBuilder private var espnAction: some View {
        if model.espnBusy {
            ProgressView().tint(FR.sub)
        } else if let s = model.espn, !s.kept || !s.signedIn {
            ActionText(s.kept ? "Sign in" : "Sign in to ESPN") { model.showingESPN = true }
        } else if checked {
            // kept and taken, or the server couldn't say: signing out is safe either way
            ActionText("Sign out of ESPN") { confirmSignOut = true }
        }
    }
}

// MARK: - ESPN signed you out (r20b 3B)

/// What This Week's notice says, and its way back in (WeekModel.espnNotice).
struct ESPNNotice {
    /// ESPN ended a kept sign-in (vs. none kept: you signed out).
    let endedByESPN: Bool
    let asOf: Date
    let league: String
    let busy: Bool
    let signIn: () -> Void
}

extension EnvironmentValues {
    /// Set once on the tab view; This Week shows it.
    @Entry var espnNotice: ESPNNotice? = nil
}

/// The amber notice at the top of This Week: amber means stale (the labeling rule).
struct ESPNNoticeView: View {
    let notice: ESPNNotice

    private func headline(_ n: ESPNNotice) -> Text {
        Text(n.endedByESPN ? "ESPN signed you out" : "Not signed in to ESPN").fontWeight(.semibold).foregroundStyle(FR.ink)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 12) {
                Circle().fill(FR.orange).frame(width: 10, height: 10)
                VStack(alignment: .leading, spacing: 2) {
                    Text("\(headline(notice))\(Text(" · as of \(CT.clock(notice.asOf))").foregroundStyle(FR.sub))")
                        .font(.system(size: 14)).lineLimit(1).minimumScaleFactor(0.8)
                    Text("\(notice.league) · sign in again to update").monoLabel(9, bold: true, color: FR.orange).lineLimit(1)
                }
                Spacer(minLength: 4)
                if notice.busy {
                    ProgressView().tint(FR.sub)
                } else {
                    ActionText("Sign in", action: notice.signIn)
                }
            }
            .padding(.horizontal, 16).padding(.vertical, 12)
            .background(FR.orange.opacity(0.10), in: .rect(cornerRadius: 20))
            .overlay(RoundedRectangle(cornerRadius: 20).strokeBorder(FR.orange.opacity(0.35)))
            .accessibilityElement(children: .combine)
            .accessibilityAction(named: "Sign in to ESPN", notice.signIn)
            Text("This week is as of \(CT.dayClock(notice.asOf)); it updates again once you sign in. ESPN ends a sign-in after a while or when you change your password.")
                .font(.system(size: 12.5)).foregroundStyle(FR.muted).fixedSize(horizontal: false, vertical: true)
                .padding(.horizontal, 4)
        }
    }
}

// MARK: - Parts (r20b row 2's grouped list)

/// A titled glass group with a note under it.
private struct SettingsGroup<Content: View>: View {
    var title: String?
    var foot: String?
    @ViewBuilder let content: Content

    var body: some View {
        VStack(alignment: .leading, spacing: 7) {
            if let title { Text(title).monoLabel(10.5, bold: true, color: FR.sub).padding(.leading, 4) }
            VStack(spacing: 0) { content }
                .background(
                    RoundedRectangle(cornerRadius: 16, style: .continuous).fill(Color.white.opacity(0.07))
                        .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).stroke(Color.white.opacity(0.16)))
                )
                .clipShape(.rect(cornerRadius: 16, style: .continuous))
            if let foot {
                Text(foot).font(.system(size: 12.5)).foregroundStyle(FR.muted)
                    .fixedSize(horizontal: false, vertical: true).padding(.horizontal, 4)
            }
        }
        .padding(.top, 6)
    }
}

private struct SettingsRow<Icon: View, Trailing: View>: View {
    @ViewBuilder let icon: Icon
    let title: String
    let sub: String?
    var subColor: Color = FR.muted
    var titleColor: Color = FR.ink
    var first = true
    @ViewBuilder let trailing: Trailing

    init(@ViewBuilder icon: () -> Icon, title: String, sub: String?, subColor: Color = FR.muted,
         titleColor: Color = FR.ink, first: Bool = true, @ViewBuilder trailing: () -> Trailing) {
        self.icon = icon()
        self.title = title
        self.sub = sub
        self.subColor = subColor
        self.titleColor = titleColor
        self.first = first
        self.trailing = trailing()
    }

    var body: some View {
        HStack(spacing: 12) {
            icon
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.system(size: 16)).foregroundStyle(titleColor).lineLimit(1)
                if let sub {
                    Text(sub).font(.system(size: 12.5)).foregroundStyle(subColor).lineLimit(2)
                }
            }
            Spacer(minLength: 8)
            trailing
        }
        .padding(.horizontal, 16).padding(.vertical, 8).frame(minHeight: 56)
        .overlay(alignment: .top) { if !first { FR.line.frame(height: 1) } }
        .contentShape(.rect)
    }
}

private struct AccountIcon: View {
    let google: Bool
    var body: some View {
        Group {
            if google {
                Image("GoogleG").resizable().frame(width: 18, height: 18)
            } else {
                Image(systemName: "person.fill").font(.system(size: 16)).foregroundStyle(FR.bg)
            }
        }
        .frame(width: 34, height: 34)
        .background(Color.white, in: .rect(cornerRadius: 10))
        .accessibilityHidden(true)
    }
}

private struct ESPNTile: View {
    var body: some View {
        Text("ESPN").font(FR.cond(10.5, .heavy)).foregroundStyle(FR.ink)
            .frame(width: 34, height: 34)
            .background(Color.white.opacity(0.11), in: .rect(cornerRadius: 9))
            .overlay(RoundedRectangle(cornerRadius: 9).stroke(Color.white.opacity(0.14)))
            .accessibilityHidden(true)
    }
}

private struct PlatformTag: View {
    let name: String
    init(_ name: String) { self.name = name }
    var body: some View {
        Text(name.uppercased()).font(FR.mono(10, bold: true)).tracking(0.6).foregroundStyle(FR.sub)
            .padding(.horizontal, 7).padding(.vertical, 3)
            .background(Color.white.opacity(0.10), in: .rect(cornerRadius: 7))
    }
}

private struct Chevron: View {
    var body: some View {
        Image(systemName: "chevron.right").font(.system(size: 13, weight: .semibold)).foregroundStyle(Color(hex: 0x6A6A70))
            .accessibilityHidden(true)
    }
}

/// r20b's violet text action ("Remove", "Sign in").
private struct ActionText: View {
    let label: String
    let action: () -> Void
    init(_ label: String, action: @escaping () -> Void) {
        self.label = label
        self.action = action
    }
    var body: some View {
        Button(action: action) {
            Text(label).font(.system(size: 15, weight: .semibold)).foregroundStyle(Color(hex: 0xB3A9FF))
                .lineLimit(1).fixedSize()
        }
        .buttonStyle(.plain)
    }
}
