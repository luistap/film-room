import FilmRoomKit
import FilmRoomLive
import SwiftUI

/// Round 20 B, Title cards (picked Nov 28): each step is a title card on film. A film strip
/// counts the four steps, the title is in film type, the white marker circles the one thing
/// to tap, and the primary button is film white. Layout and copy from design/gen/sysgen/
/// r20.js; where the drawn copy promises what isn't built (Sleeper, Yahoo), the screen says
/// so instead. ESPN leagues come from signing in to ESPN (Nov 29), not a pasted link.
struct OnboardingView: View {
    @Bindable var model: OnboardingModel

    var body: some View {
        ZStack {
            FilmBackground()
            Group {
                switch model.step {
                case .platform: PlatformStep(model: model)
                case .espnSignIn: ESPNSignInStep(model: model)
                case .espnLeagues: ESPNLeaguesStep(model: model)
                case .leagues: LeaguesStep(model: model)
                case .alerts: AlertsStep(model: model)
                }
            }
            .transition(.opacity)
        }
        .animation(.easeOut(duration: 0.2), value: model.step)
        .sheet(isPresented: $model.showingESPN) {
            ESPNSignInSheet(
                done: { swid, s2 in Task { await model.espnSignedIn(swid: swid, espnS2: s2) } },
                cancel: model.closeESPN
            )
        }
    }
}

// MARK: - Steps

private struct PlatformStep: View {
    let model: OnboardingModel

    var body: some View {
        StepPage(
            strip: model.stripStep, eyebrow: "Add a league", title: "Where do you play?",
            sub: "Pick one to start. Add leagues from the others any time: one Film Room account holds them all."
        ) {
            VStack(spacing: 10) {
                Button(action: model.chooseESPN) {
                    PlatformCard(name: "ESPN", how: "Sign in to ESPN. Every league you’re in comes with it.", ready: true)
                }
                .buttonStyle(.plain)
                .overlay(alignment: .topLeading) {
                    Color.clear.frame(width: 200, height: 72).markerRing(seed: 5).offset(x: 6, y: 6)
                }
                PlatformCard(name: "Sleeper", how: "Your username. Every 2026 league comes with it.", ready: false)
                PlatformCard(name: "Yahoo", how: "Sign in with Yahoo. Read-only.", ready: false)
                MarkerNote("↑ start with one").frame(maxWidth: .infinity, alignment: .leading).padding(.leading, 12)
            }
        } footer: {
            if model.canGoBack {
                SecondaryLink("Back", action: model.back)
            } else if model.cancellable {
                SecondaryLink("Back to This Week", action: model.cancel)
            } else {
                // no league yet, so no league pill: Settings › Account from here (Proposed, Nov 30)
                SecondaryLink("Account and settings", action: model.openSettings)
            }
        }
    }
}

private struct ESPNSignInStep: View {
    let model: OnboardingModel

    var body: some View {
        StepPage(
            strip: model.stripStep, eyebrow: "ESPN", title: "Sign in to ESPN",
            sub: "Sign in once and Film Room finds every ESPN league you’re in, with your team in each. Private leagues too."
        ) {
            VStack(alignment: .leading, spacing: 14) {
                ConsentBoard()
                if model.finding {
                    HStack(spacing: 10) {
                        ProgressView().tint(FR.sub)
                        Text("Finding your leagues on ESPN…").font(.system(size: 14)).foregroundStyle(FR.sub)
                    }
                    .padding(.vertical, 6)
                } else if let problem = model.problem {
                    ProblemText(problem)
                }
            }
        } footer: {
            MarkerNote("↓ ESPN’s own page, not ours").rotationEffect(.degrees(-2))
                .frame(maxWidth: .infinity, alignment: .leading).padding(.leading, 12).padding(.bottom, 6)
            PrimaryButton("Sign in to ESPN", busy: model.finding, action: model.openESPN)
            if model.canGoBack { SecondaryLink("Back", action: model.back) }
        }
    }
}

/// What Film Room keeps of an ESPN sign-in and what it never does (round 20 B's board).
private struct ConsentBoard: View {
    private static let keeps = ["ESPN’s two sign-in cookies", "Encrypted, on Film Room’s server", "To read your leagues and live scores"]
    private static let never = ["Sees your password", "Sets a lineup", "Posts to the league"]

    var body: some View {
        HStack(alignment: .top, spacing: 14) {
            column("It keeps", Self.keeps, glyph: "✓", color: FR.ink)
            column("It never", Self.never, glyph: "✗", color: FR.muted)
        }
        .padding(.horizontal, 16).padding(.vertical, 14)
        .background(FR.panel, in: .rect(cornerRadius: 14))
        .overlay(RoundedRectangle(cornerRadius: 14).stroke(Color.white.opacity(0.08)))
        .accessibilityElement(children: .combine)
    }

    private func column(_ title: String, _ rows: [String], glyph: String, color: Color) -> some View {
        VStack(alignment: .leading, spacing: 7) {
            Text(title).monoLabel(10.5, bold: true, color: FR.sub)
            ForEach(rows, id: \.self) { row in
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    Text(glyph).font(FR.cond(16, .heavy)).foregroundStyle(color).frame(width: 12)
                    Text(row).font(.system(size: 13.5)).foregroundStyle(FR.ink).fixedSize(horizontal: false, vertical: true)
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

private struct ESPNLeaguesStep: View {
    let model: OnboardingModel

    var body: some View {
        let leagues = model.espn ?? []
        StepPage(
            strip: model.stripStep, eyebrow: "ESPN", title: "Your ESPN leagues",
            sub: "Every football league ESPN has you in this season, with your team. Pick the ones Film Room should read.", size: 40
        ) {
            VStack(alignment: .leading, spacing: 12) {
                if model.finding && model.espn == nil {
                    ProgressView().tint(FR.sub).padding(.vertical, 6)
                } else if leagues.isEmpty {
                    Text("ESPN didn’t list a football league for this account this season.")
                        .font(.system(size: 15)).foregroundStyle(FR.sub)
                } else {
                    VStack(spacing: 0) {
                        ForEach(Array(leagues.enumerated()), id: \.element.id) { i, lg in
                            ESPNLeagueRow(
                                league: lg, picked: model.picked.contains(lg.id), first: i == 0,
                                ringed: lg.id == leagues.first(where: { model.picked.contains($0.id) })?.id
                            ) { model.toggle(lg) }
                        }
                    }
                    .background(GlassCard(radius: 16))
                }
                if let problem = model.problem { ProblemText(problem) }
            }
        } footer: {
            let n = model.picked.count
            if n > 0 {
                PrimaryButton(n == 1 ? "Add 1 league" : "Add \(n) leagues", busy: model.adding) {
                    Task { await model.addPicked() }
                }
            } else {
                PrimaryButton("Continue", busy: model.adding, enabled: !leagues.isEmpty) {
                    Task { await model.addPicked() }
                }
            }
            SecondaryLink("Sign in to a different ESPN account", action: model.signInAgain)
        }
    }
}

private struct ESPNLeagueRow: View {
    let league: ESPNLeague
    let picked: Bool
    let first: Bool
    let ringed: Bool
    let toggle: () -> Void

    private var line: String {
        if league.added { return "Already on your account" }
        guard let t = league.team else { return "\(league.size) teams · no team of yours here" }
        return "\(league.size) teams · You: \(t.abbrev) (\(t.record.label))"
    }

    var body: some View {
        Button(action: toggle) {
            HStack(spacing: 12) {
                TeamMark(logo: league.team?.logo, abbrev: league.team?.abbrev ?? String(league.name.prefix(2)), size: 38)
                VStack(alignment: .leading, spacing: 3) {
                    Text(league.name).font(FR.cond(20, .bold)).textCase(.uppercase).foregroundStyle(FR.ink).lineLimit(1)
                    Text(line).font(.system(size: 12.5)).foregroundStyle(FR.muted).lineLimit(1)
                }
                Spacer(minLength: 4)
                Image(systemName: picked || league.added ? "checkmark.circle.fill" : "circle")
                    .font(.system(size: 22)).foregroundStyle(picked ? FR.you : FR.faint)
                    .overlay { if ringed { Color.clear.frame(width: 40, height: 40).markerRing(seed: 6, pad: 6) } }
            }
            .padding(.horizontal, 14).frame(minHeight: 72)
            .contentShape(.rect)
            .overlay(alignment: .top) { if !first { FR.line.frame(height: 1) } }
            .opacity(league.team == nil || league.added ? 0.55 : 1)
        }
        .buttonStyle(.plain)
        .disabled(league.team == nil || league.added)
        .accessibilityLabel("\(league.name), \(line)")
        .accessibilityAddTraits(picked ? .isSelected : [])
    }
}

private struct LeaguesStep: View {
    let model: OnboardingModel

    var body: some View {
        StepPage(
            strip: model.stripStep, eyebrow: "Team picked", title: "Your leagues",
            sub: "Every league on one Film Room account, from any platform. Switch between them with the pill at the top of This Week.", size: 40
        ) {
            VStack(alignment: .leading, spacing: 12) {
                VStack(spacing: 0) {
                    ForEach(Array(model.added.enumerated()), id: \.element.id) { i, lg in
                        LeagueRow(
                            mark: TeamMark(logo: lg.team?.logo, abbrev: lg.team?.abbrev, size: 38),
                            name: lg.name, sub: "\(lg.size) teams",
                            you: lg.team.map { "You: \($0.abbrev) (\($0.record.label))" }, first: i == 0
                        )
                    }
                    ForEach(Array(model.earlier.enumerated()), id: \.element.id) { i, lg in
                        LeagueRow(
                            mark: TeamMark(logo: nil, abbrev: String((lg.name ?? "?").prefix(2)), size: 38),
                            name: lg.name ?? "A league", sub: "Already on your account",
                            you: nil, first: model.added.isEmpty && i == 0
                        )
                    }
                }
                .background(GlassCard(radius: 16))
                if let w = model.added.last?.firstWeek {
                    Text(w.written ? "Week \(w.week.map(String.init) ?? "") is ready: \(w.calls) calls." : "Your week is being written; it shows up within the hour.")
                        .font(.system(size: 13.5)).foregroundStyle(FR.muted)
                }
                Button(action: model.addAnother) {
                    HStack(spacing: 12) {
                        VStack(alignment: .leading, spacing: 3) {
                            Text("Add another league").font(FR.cond(23, .bold)).textCase(.uppercase).foregroundStyle(FR.ink)
                            Text("ESPN now; Sleeper and Yahoo soon").font(.system(size: 13)).foregroundStyle(FR.muted)
                        }
                        Spacer(minLength: 0)
                        HStack(spacing: 6) {
                            ForEach(["ESPN", "Sleeper", "Yahoo"], id: \.self) { PlatformTile(name: $0, size: 40) }
                        }
                        .markerRing(seed: 2)
                    }
                    .padding(.horizontal, 14).frame(height: 70)
                    .background(GlassCard(radius: 16))
                }
                .buttonStyle(.plain)
                MarkerNote("add the rest any time").rotationEffect(.degrees(-3)).padding(.leading, 10)
            }
        } footer: {
            PrimaryButton("Continue") { Task { await model.continueFromLeagues() } }
        }
    }
}

private struct LeagueRow: View {
    let mark: TeamMark
    let name: String
    let sub: String
    let you: String?
    let first: Bool

    var body: some View {
        HStack(spacing: 12) {
            mark
            VStack(alignment: .leading, spacing: 3) {
                Text(name).font(FR.cond(20, .bold)).textCase(.uppercase).foregroundStyle(FR.ink).lineLimit(1)
                Text(sub).font(.system(size: 12.5)).foregroundStyle(FR.muted)
                if let you { Text(you).font(.system(size: 12.5)).foregroundStyle(FR.ink) }
            }
            Spacer(minLength: 4)
            PlatformTag("ESPN")
        }
        .padding(.horizontal, 14).frame(minHeight: 76)
        .overlay(alignment: .top) { if !first { FR.line.frame(height: 1) } }
        .accessibilityElement(children: .combine)
    }
}

private struct AlertsStep: View {
    let model: OnboardingModel
    private static let kinds: [(icon: String, title: String, example: String)] = [
        ("clock", "Before a lock", "1 hour to lock: Jameson W. or Meyers"),
        ("triangle", "A new call", "New call: start Walker III over Henry"),
        ("plus", "Injuries", "Wilson is questionable (hamstring)"),
        ("checkmark", "Graded weeks", "Week 11 graded: 3 of 4 right"),
    ]

    var body: some View {
        StepPage(
            strip: model.stripStep, eyebrow: "Alerts", title: "Before it locks",
            sub: "Coming soon: an alert when a call comes in and an hour before it locks. Turn them on now and Film Room sends them once they’re live."
        ) {
            VStack(alignment: .leading, spacing: 0) {
                SampleNotification()
                MarkerNote("the one you’ll get most").rotationEffect(.degrees(-2))
                    .frame(maxWidth: .infinity, alignment: .trailing).padding(.top, 12).padding(.bottom, 8)
                VStack(spacing: 0) {
                    ForEach(Array(Self.kinds.enumerated()), id: \.offset) { i, k in
                        HStack(spacing: 12) {
                            Image(systemName: k.icon).font(.system(size: 16, weight: .semibold))
                                .foregroundStyle(Color(hex: 0xC9C1FF))
                                .frame(width: 36, height: 36)
                                .background(FR.you.opacity(0.16), in: .rect(cornerRadius: 11))
                            VStack(alignment: .leading, spacing: 3) {
                                Text(k.title).font(FR.cond(23, .bold)).textCase(.uppercase).foregroundStyle(FR.ink)
                                Text(k.example).font(.system(size: 13)).foregroundStyle(FR.muted).lineLimit(1)
                            }
                            Spacer(minLength: 0)
                        }
                        .padding(.horizontal, 14).frame(height: 64)
                        .overlay(alignment: .top) { if i > 0 { FR.line.frame(height: 1) } }
                    }
                }
                .background(GlassCard(radius: 16))
            }
        } footer: {
            PrimaryButton("Turn on alerts") { Task { await model.turnOnAlerts() } }
            SecondaryLink("Not now", action: model.notNow)
        }
    }
}

private struct SampleNotification: View {
    var body: some View {
        HStack(alignment: .top, spacing: 10) {
            Image("Crest").resizable().scaledToFit().padding(2)
                .frame(width: 38, height: 38)
                .background(LinearGradient(colors: [Color(hex: 0xF3EEE3), Color(hex: 0xDCD3C2)], startPoint: .top, endPoint: .bottom),
                            in: .rect(cornerRadius: 9))
            VStack(alignment: .leading, spacing: 2) {
                HStack {
                    Text("Film Room").font(.system(size: 15, weight: .semibold)).foregroundStyle(FR.ink)
                        .markerRing(seed: 7)
                    Spacer()
                    Text("Thu 10:00a").font(.system(size: 13)).foregroundStyle(FR.muted)
                }
                Text("1 hour to lock: start Jameson Williams over Jakobi Meyers?")
                    .font(.system(size: 14.5)).foregroundStyle(FR.ink).fixedSize(horizontal: false, vertical: true)
            }
        }
        .padding(12)
        .background(GlassCard(radius: 18))
        .accessibilityElement(children: .combine)
        .accessibilityLabel("A sample alert: 1 hour to lock: start Jameson Williams over Jakobi Meyers?")
    }
}

// MARK: - The B look's parts

/// A step: the film strip, an eyebrow, the title in film type, a line under it, the step's
/// content (scrolls when long), and its buttons pinned at the bottom.
private struct StepPage<Content: View, Footer: View>: View {
    let strip: Int
    let eyebrow: String
    let title: String
    let sub: String
    var size: CGFloat = 54
    @ViewBuilder let content: Content
    @ViewBuilder let footer: Footer

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                FilmStrip(step: strip)
                VStack(alignment: .leading, spacing: 8) {
                    Text(eyebrow).monoLabel(10.5, bold: true, color: FR.sub).lineLimit(1)
                    Text(title).font(FR.cond(size, .heavy)).textCase(.uppercase).foregroundStyle(FR.ink)
                        .lineHeight(.exact(points: size * 0.92)) // the card's film type sets solid (r20: 0.92)
                        .fixedSize(horizontal: false, vertical: true)
                        .padding(.bottom, 6)
                        .accessibilityAddTraits(.isHeader)
                    Text(sub).font(.system(size: 15.5)).lineSpacing(3).foregroundStyle(FR.sub)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .padding(.top, 8)
                content
            }
            .padding(.horizontal, 18).padding(.top, 8).padding(.bottom, 24)
        }
        .scrollBounceBehavior(.basedOnSize)
        .safeAreaInset(edge: .bottom) {
            VStack(spacing: 6) { footer }
                .padding(.horizontal, 18).padding(.top, 10).padding(.bottom, 8)
                .background(FR.bg.opacity(0.0001))
        }
    }
}

/// Four frames on a strip of film: done ✓, this one film white, the rest dark.
private struct FilmStrip: View {
    let step: Int
    private static let names = ["Sign in", "League", "Team", "Alerts"]

    var body: some View {
        ZStack {
            RoundedRectangle(cornerRadius: 4).fill(Color(hex: 0x19191C))
            Canvas { ctx, size in
                var x: CGFloat = 7
                while x + 9 <= size.width {
                    for y in [2.5, size.height - 7.5] {
                        ctx.fill(Path(roundedRect: CGRect(x: x, y: y, width: 9, height: 5), cornerRadius: 1.5), with: .color(Color(hex: 0x050506)))
                    }
                    x += 18
                }
            }
            HStack(spacing: 6) {
                ForEach(0..<4, id: \.self) { i in
                    let on = i == step, done = i < step
                    RoundedRectangle(cornerRadius: 2)
                        .fill(on ? FR.ink : FR.ink.opacity(done ? 0.16 : 0.05))
                        .overlay {
                            Text((done ? "✓ " : "") + Self.names[i].uppercased())
                                .font(FR.mono(10, bold: true)).tracking(1.2).lineLimit(1).minimumScaleFactor(0.7)
                                .foregroundStyle(on ? FR.bg : done ? FR.sub : FR.faint)
                        }
                }
            }
            .padding(.horizontal, 3).padding(.vertical, 10)
        }
        .frame(height: 46)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Step \(step + 1) of 4: \(Self.names[step])")
    }
}

/// Film white, film type: the one way forward.
private struct PrimaryButton: View {
    let label: String
    var busy = false
    var enabled = true
    let action: () -> Void

    init(_ label: String, busy: Bool = false, enabled: Bool = true, action: @escaping () -> Void) {
        self.label = label
        self.busy = busy
        self.enabled = enabled
        self.action = action
    }

    var body: some View {
        Button(action: action) {
            ZStack {
                Text(label).font(FR.cond(22, .heavy)).tracking(0.6).textCase(.uppercase)
                    .lineLimit(1).minimumScaleFactor(0.6).padding(.horizontal, 20)
                    .opacity(busy ? 0 : 1)
                if busy { ProgressView().tint(FR.bg) }
            }
            .foregroundStyle(FR.bg)
            .frame(maxWidth: .infinity).frame(height: 54)
            .background(FR.ink, in: .capsule)
            .shadow(color: .black.opacity(0.4), radius: 12, y: 8)
            .contentShape(.capsule)
        }
        .buttonStyle(.plain)
        .disabled(busy || !enabled)
        .opacity(enabled ? 1 : 0.4)
    }
}

private struct SecondaryLink: View {
    let label: String
    let action: () -> Void
    init(_ label: String, action: @escaping () -> Void) {
        self.label = label
        self.action = action
    }

    var body: some View {
        Button(action: action) {
            Text(label).monoLabel(11, bold: true, color: FR.sub).padding(.vertical, 8).frame(maxWidth: .infinity)
        }
        .buttonStyle(.plain)
    }
}

private struct PlatformCard: View {
    let name: String
    let how: String
    let ready: Bool

    var body: some View {
        HStack(spacing: 14) {
            PlatformTile(name: name, size: 52)
            VStack(alignment: .leading, spacing: 4) {
                Text(name).font(FR.cond(23, .bold)).textCase(.uppercase).foregroundStyle(FR.ink)
                Text(how).font(.system(size: 13.5)).foregroundStyle(FR.sub).fixedSize(horizontal: false, vertical: true)
            }
            Spacer(minLength: 0)
            if ready {
                Image(systemName: "chevron.right").font(.system(size: 13, weight: .semibold)).foregroundStyle(Color(hex: 0x6A6A70))
            } else {
                Text("Soon").monoLabel(9.5, bold: true, color: FR.muted)
                    .padding(.horizontal, 7).padding(.vertical, 3)
                    .background(Color.white.opacity(0.08), in: .rect(cornerRadius: 7))
            }
        }
        .padding(.horizontal, 16).frame(minHeight: 84)
        .background(GlassCard(radius: 18))
        .opacity(ready ? 1 : 0.55)
        .contentShape(.rect)
        .accessibilityElement(children: .combine)
        .accessibilityHint(ready ? "" : "Not in Film Room yet")
    }
}

private struct PlatformTile: View {
    let name: String
    let size: CGFloat

    var body: some View {
        Text(name.uppercased())
            .font(FR.cond(size * (name.count > 5 ? 0.24 : 0.32), .heavy)).tracking(0.3)
            .foregroundStyle(FR.ink).lineLimit(1).minimumScaleFactor(0.5).padding(3)
            .frame(width: size, height: size)
            .background(Color.white.opacity(0.11), in: .rect(cornerRadius: size * 0.26))
            .overlay(RoundedRectangle(cornerRadius: size * 0.26).stroke(Color.white.opacity(0.14)))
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

/// Round 14's glass card: a faint white fill, a hairline edge, a soft drop shadow.
private struct GlassCard: View {
    let radius: CGFloat
    var body: some View {
        RoundedRectangle(cornerRadius: radius, style: .continuous)
            .fill(Color.white.opacity(0.07))
            .overlay(RoundedRectangle(cornerRadius: radius, style: .continuous).stroke(Color.white.opacity(0.16)))
            .shadow(color: .black.opacity(0.28), radius: 12, y: 8)
    }
}

private struct MarkerNote: View {
    let text: String
    init(_ text: String) { self.text = text }
    var body: some View {
        Text(text.uppercased()).font(FR.marker(17)).foregroundStyle(.white).lineLimit(1).fixedSize()
            .accessibilityHidden(true)
    }
}

private struct ProblemText: View {
    let text: String
    init(_ text: String) { self.text = text }
    var body: some View {
        Text(text).font(.system(size: 14, weight: .medium)).foregroundStyle(FR.orange)
            .fixedSize(horizontal: false, vertical: true)
    }
}

extension View {
    /// The white marker looped around this view (the telestrator: the one thing to tap).
    func markerRing(seed: Int = 3, pad: CGFloat = 10) -> some View {
        overlay {
            GeometryReader { g in
                MarkerStroke(markerLoop(around: CGRect(origin: .zero, size: g.size).insetBy(dx: -pad, dy: -pad * 0.6), seed: seed), width: 4)
            }
            .allowsHitTesting(false)
            .accessibilityHidden(true)
        }
    }
}
