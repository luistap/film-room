import FilmRoomKit
import SwiftUI

// The League tab: the Playbook map (DESIGN.md Product, decided Nov 11-12; rounds 3, 4, 7, 8).
// Managers as logos at fixed spots, one chalk stroke per trade, full screen. On top: the
// league menu and season at the top, "center on me", the week strip with replay at the
// bottom. Tapping a manager zooms to him and opens his sheet; tapping a pair's strokes zooms
// to the pair and opens their trades. Sheets are glass, sized to content up to 4/5, with an
// X and no grabber; while one is open the top switchers fade out.

enum MapSheet: Identifiable, Equatable {
    case manager(String)
    case pair(String, String)
    var id: String {
        switch self {
        case let .manager(t): "m\(t)"
        case let .pair(a, b): "p\(MapGeometry.pairKey(a, b))"
        }
    }
}

struct LeagueMapView: View {
    let payload: WeekPayload
    @State private var week: Int
    @State private var sheet: MapSheet?
    @Environment(\.dataNotice) private var notice
    @State private var onMe = false
    @State private var playing: Task<Void, Never>?
    @State private var sheetHeight: CGFloat = 0
    /// Your own pan and pinch on the idle map (map points), and the gesture in flight.
    @State private var manual = Cam(scale: 1, offset: .zero)
    @GestureState private var live = Cam(scale: 1, offset: .zero)
    struct Cam: Equatable { var scale: CGFloat; var offset: CGSize }
    @State private var screen = CGSize(width: 430, height: 932)
    var screenHeight: CGFloat { screen.height }

    init(payload: WeekPayload) {
        self.payload = payload
        _week = State(initialValue: Self.lastWeek(payload))
    }

    var lm: LeagueMap { payload.leagueMap }
    var season: Int { lm.seasons.max() ?? payload.league.season }
    static func lastWeek(_ p: WeekPayload) -> Int {
        max(p.leagueMap.trades.map(\.week).max() ?? 1, 1)
    }
    var weeks: [Int] { Array(1...Self.lastWeek(payload)) }

    var body: some View {
        GeometryReader { geo in
            let k = geo.size.width / MapGeometry.size.width // map points to screen points
            ZStack(alignment: .top) {
                Chalkboard()
                board
                    .frame(width: MapGeometry.size.width, height: MapGeometry.size.height)
                    .scaleEffect(camera.scale, anchor: .topLeading)
                    .offset(x: camera.offset.width, y: camera.offset.height)
                    .scaleEffect(k, anchor: .topLeading)
                    .frame(width: geo.size.width, height: geo.size.height, alignment: .topLeading)
                    .animation(.timingCurve(0.2, 0.8, 0.2, 1, duration: 0.48), value: camera.scale)
                    .animation(.timingCurve(0.2, 0.8, 0.2, 1, duration: 0.48), value: camera.offset)
                    .contentShape(Rectangle())
                    .gesture(panAndPinch(k: k), isEnabled: sheet == nil)
                topBar.opacity(sheet == nil ? 1 : 0).animation(.easeOut(duration: 0.25), value: sheet)
            }
            .onAppear { screen = CGSize(width: geo.size.width, height: geo.size.height + geo.safeAreaInsets.top + geo.safeAreaInsets.bottom) }
            .overlay(alignment: .bottom) {
                WeekStrip(weeks: weeks, counts: weekCounts, week: $week, playing: playing != nil, play: replay)
                    .padding(.horizontal, 16).padding(.bottom, 8)
                    .opacity(sheet == nil ? 1 : 0)
            }
        }
        .ignoresSafeArea(edges: .top)
        .sheet(item: $sheet) { s in
            SizedSheet(cap: screenHeight * 0.8, height: $sheetHeight) {
                switch s {
                case let .manager(t): ManagerSheet(team: t, payload: payload, season: season, openPair: openPair)
                case let .pair(a, b): PairSheet(a: a, b: b, payload: payload, season: season)
                }
            }
        }
        .onAppear(perform: screenshotState)
    }

    // MARK: Data

    var spots: [String: CGPoint] { MapGeometry.spots(teams: payload.teams, given: lm.spots) }
    var weekCounts: [Int: Int] {
        Dictionary(grouping: lm.trades.filter { $0.season == season }, by: \.week).mapValues(\.count)
    }
    var pairCounts: [String: Int] { lm.pairCounts(season: season, through: week) }
    var teamCounts: [String: Int] { lm.teamCounts(season: season, through: week) }
    func radius(_ t: String) -> CGFloat { MapGeometry.radius(trades: teamCounts[t] ?? 0) }

    /// Curves are laid out once, with the whole season's sizes, so they don't move in replay.
    var edges: [MapGeometry.Edge] {
        let full = lm.teamCounts(season: season, through: 99).mapValues(MapGeometry.radius)
        let radii = payload.teams.keys.reduce(into: [String: CGFloat]()) { $0[$1] = full[$1] ?? 12 }
        return lm.pairCounts(season: season, through: 99).keys.sorted().compactMap { key in
            let ab = key.split(separator: "-").map(String.init)
            return MapGeometry.edge(ab[0], ab[1], spots: spots, radii: radii)
        }
    }

    var focus: String? { if case let .manager(t) = sheet { t } else { nil } }
    var pair: [String] { if case let .pair(a, b) = sheet { [a, b] } else { [] } }

    // MARK: Camera

    /// The strip of map left above an open sheet, in map points (52 is under the island).
    var strip: CGRect {
        let k = max(screen.width, 1) / MapGeometry.size.width // screen points per map point
        let sheet = sheetHeight > 0 ? sheetHeight : screen.height * 0.8
        return CGRect(x: 0, y: 52, width: 430, height: max(110, (screen.height - sheet) / k - 52 - 12))
    }

    var camera: (scale: CGFloat, offset: CGSize) {
        var ids: [String] = []
        if let f = focus { ids = [f] } else if !pair.isEmpty { ids = pair }
        if !ids.isEmpty {
            let (s, f) = MapGeometry.fit(ids.compactMap { id in spots[id].map { ($0, radius(id)) } }, into: strip)
            return (s, CGSize(width: strip.midX - f.x * s, height: strip.midY - f.y * s))
        }
        if onMe, let me = spots[payload.me] {
            let s: CGFloat = 1.6
            return (s, CGSize(width: 215 - s * me.x, height: 430 - s * me.y))
        }
        let c = combined
        return (c.scale, c.offset)
    }

    /// The manual camera with the gesture in flight applied: pinch about the map's
    /// center, then drag.
    var combined: Cam {
        let s = min(3, max(1, manual.scale * live.scale))
        let r = s / manual.scale
        let c = MapGeometry.center
        return Cam(scale: s, offset: CGSize(
            width: c.x - (c.x - manual.offset.width) * r + live.offset.width,
            height: c.y - (c.y - manual.offset.height) * r + live.offset.height
        ))
    }

    func panAndPinch(k: CGFloat) -> some Gesture {
        SimultaneousGesture(
            MagnifyGesture().updating($live) { v, st, _ in st.scale = v.magnification },
            DragGesture(minimumDistance: 12).updating($live) { v, st, _ in
                st.offset = CGSize(width: v.translation.width / k, height: v.translation.height / k)
            }
        )
        .onEnded { v in
            var m = manual
            m.scale = min(3, max(1, manual.scale * (v.first?.magnification ?? 1)))
            let r = m.scale / manual.scale
            let c = MapGeometry.center
            let d = v.second?.translation ?? .zero
            m.offset = CGSize(width: c.x - (c.x - manual.offset.width) * r + d.width / k,
                              height: c.y - (c.y - manual.offset.height) * r + d.height / k)
            if m.scale == 1 { m.offset = .zero } // back at full view: snap home
            manual = m
        }
    }

    // MARK: The board

    var board: some View {
        let counts = pairCounts
        let groups = Dictionary(grouping: edges.filter { (counts[$0.key] ?? 0) > 0 }, by: strokeGroup)
        return ZStack(alignment: .topLeading) {
            ForEach(StrokeGroup.allCases, id: \.self) { g in
                if let es = groups[g] {
                    let path = es.reduce(into: Path()) { $0.addPath(MapGeometry.strokes($1, count: counts[$1.key] ?? 0)) }
                    ChalkStroke(path, color: g == .mine ? FR.you : FR.chalk, width: g == .dim ? 1.4 : 1.8, opacity: g.opacity)
                }
            }
            ForEach(edges.filter { (counts[$0.key] ?? 0) > 0 }, id: \.key) { e in
                Button { openPair(e.a, e.b) } label: { Color.clear.frame(width: 34, height: 34).contentShape(Rectangle()) }
                    .position(e.mid)
                    .disabled(sheet != nil)
                    .accessibilityLabel(pairLabel(e.a, e.b, counts[e.key] ?? 0))
            }
            ForEach(payload.teams.keys.sorted(), id: \.self) { t in
                if let p = spots[t] { node(t, at: p) }
            }
        }
    }

    enum StrokeGroup: CaseIterable { case dim, base, bright, mine
        var opacity: Double { switch self { case .dim: 0.12; case .base: 0.5; case .bright: 0.95; case .mine: 0.95 } }
    }

    func strokeGroup(_ e: MapGeometry.Edge) -> StrokeGroup {
        let mine = e.a == payload.me || e.b == payload.me
        if let f = focus { return e.a == f || e.b == f ? (mine ? .mine : .bright) : .dim }
        if !pair.isEmpty { return e.key == MapGeometry.pairKey(pair[0], pair[1]) ? (mine ? .mine : .bright) : .dim }
        return mine ? .mine : .base
    }

    func node(_ t: String, at p: CGPoint) -> some View {
        let r = radius(t)
        let team = payload.teams[t]
        let me = t == payload.me
        let lit: Bool = {
            if let f = focus { return t == f || pairCounts[MapGeometry.pairKey(t, f)] != nil }
            if !pair.isEmpty { return pair.contains(t) }
            return true
        }()
        return Button { open(.manager(t)) } label: {
            VStack(spacing: 1) {
                TeamMark(team, size: 2 * r)
                    .overlay(Circle().stroke(me ? FR.you : (t == focus ? FR.chalk : FR.chalk.opacity(0.85)),
                                             lineWidth: t == focus ? 4 : (me ? 3 : 2.5)))
                Text(me ? "you" : (team?.abbrev ?? t))
                    .font(FR.hand(20))
                    .foregroundStyle(me ? FR.you : FR.chalk)
                    .lineLimit(1).fixedSize()
            }
        }
        .buttonStyle(.plain)
        .opacity(lit ? 1 : 0.28)
        .position(x: p.x, y: p.y + 12) // the label hangs below the circle
        .disabled(sheet != nil)
        .animation(.easeInOut(duration: 0.3), value: r)
        .accessibilityLabel("\(team?.name ?? t), \(teamCounts[t] ?? 0) trades")
    }

    func pairLabel(_ a: String, _ b: String, _ n: Int) -> String {
        let name = { (t: String) in t == payload.me ? "You" : (payload.teams[t]?.abbrev ?? t) }
        return "\(name(a)) and \(name(b)), \(n) \(n == 1 ? "trade" : "trades")"
    }

    // MARK: Chrome

    var topBar: some View {
        VStack(spacing: 8) {
            if let notice { DataNotice(text: notice) }
            topButtons
        }
        .padding(.horizontal, 16)
        .padding(.top, 58)
    }

    var topButtons: some View {
        HStack(alignment: .top) {
            Menu {
                Button(payload.league.name) {}
            } label: {
                HStack(spacing: 8) {
                    TeamMark(payload.myTeam, size: 26)
                    Text(payload.league.name).font(FR.cond(18, .bold)).foregroundStyle(FR.ink).lineLimit(1)
                    Image(systemName: "chevron.down").font(.system(size: 12, weight: .bold)).foregroundStyle(FR.sub)
                }
                .padding(.leading, 6).padding(.trailing, 14).frame(height: 40)
                .glassEffect(.regular.interactive(), in: .capsule)
            }
            Spacer()
            VStack(spacing: 10) {
                Text(String(season))
                    .font(FR.cond(18, .bold)).foregroundStyle(FR.ink)
                    .padding(.horizontal, 14).frame(height: 40)
                    .glassEffect(.regular, in: .capsule)
                Button { onMe.toggle(); manual = Cam(scale: 1, offset: .zero) } label: {
                    Image(systemName: onMe ? "location.fill" : "location")
                        .font(.system(size: 16, weight: .semibold)).foregroundStyle(onMe ? FR.you : FR.ink)
                        .frame(width: 44, height: 44)
                        .glassEffect(.regular.interactive(), in: .circle)
                }
                .accessibilityLabel(onMe ? "Show the whole league" : "Center on me")
            }
        }
    }

    // MARK: Actions

    func open(_ s: MapSheet) {
        playing?.cancel(); playing = nil
        onMe = false
        sheet = s
    }

    func openPair(_ a: String, _ b: String) {
        // from inside a sheet: close it, then open the pair once the camera has moved
        if sheet != nil {
            sheet = nil
            Task { try? await Task.sleep(for: .milliseconds(450)); open(.pair(a, b)) }
        } else {
            open(.pair(a, b))
        }
    }

    func replay() {
        if playing != nil { playing?.cancel(); playing = nil; return }
        playing = Task { @MainActor in
            for w in weeks {
                week = w
                try? await Task.sleep(for: .milliseconds(650))
                if Task.isCancelled { return }
            }
            playing = nil
        }
    }

    /// For simulator screenshots: `-FRRoute map-5` opens manager 5, `map-1-5` the pair,
    /// `map-me` centers on you, `map-w3` shows week 3.
    func screenshotState() {
        let args = ProcessInfo.processInfo.arguments
        guard let i = args.firstIndex(of: "-FRRoute"), i + 1 < args.count, args[i + 1].hasPrefix("map") else { return }
        let parts = Array(args[i + 1].split(separator: "-").map(String.init).dropFirst())
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) {
            if parts.first == "me" { onMe = true } else if let w = parts.first, w.hasPrefix("w"), let n = Int(w.dropFirst()) {
                week = n
            } else if parts.count == 1 { open(.manager(parts[0])) } else if parts.count == 2 { open(.pair(parts[0], parts[1])) }
        }
    }
}

// MARK: - The board's ground

/// The Playbook chalkboard: slate, faint yard lines with their numbers down the left side
/// and a column of hash marks.
struct Chalkboard: View {
    var body: some View {
        ZStack {
            RadialGradient(colors: FR.slate, center: UnitPoint(x: 0.3, y: 0.2), startRadius: 0, endRadius: 900)
            Canvas { ctx, size in
                let k = size.width / 430
                let numbers = [10, 20, 30, 40, 50, 40, 30, 20, 10]
                for (i, n) in numbers.enumerated() {
                    let y = (128 + CGFloat(i) * 66) * k
                    var line = Path()
                    line.move(to: CGPoint(x: 40 * k, y: y)); line.addLine(to: CGPoint(x: size.width - 12 * k, y: y))
                    ctx.stroke(line, with: .color(FR.chalk.opacity(n == 50 ? 0.09 : 0.05)), lineWidth: 1.5)
                    for dx in [-6.0, 6.0] {
                        var hash = Path()
                        hash.move(to: CGPoint(x: (215 + dx) * k, y: y + 26 * k)); hash.addLine(to: CGPoint(x: (215 + dx) * k, y: y + 40 * k))
                        ctx.stroke(hash, with: .color(FR.chalk.opacity(0.06)), lineWidth: 1.2)
                    }
                    ctx.draw(Text(String(n)).font(FR.hand(20)).foregroundStyle(FR.chalk.opacity(0.16)),
                             at: CGPoint(x: 22 * k, y: y), anchor: .center)
                }
            }
        }
        .ignoresSafeArea()
        .allowsHitTesting(false)
    }
}

// MARK: - The week strip

/// Replay and the week: a bar per week (its trades), the map showing trades through the
/// chosen week (the Film Room system's strip, round 6, decided with the map Nov 11).
struct WeekStrip: View {
    let weeks: [Int]
    let counts: [Int: Int]
    @Binding var week: Int
    let playing: Bool
    let play: () -> Void

    var body: some View {
        let top = max(counts.values.max() ?? 1, 1)
        HStack(spacing: 12) {
            Button(action: play) {
                Image(systemName: playing ? "pause.fill" : "play.fill")
                    .font(.system(size: 15, weight: .bold)).foregroundStyle(FR.ink)
                    .frame(width: 40, height: 40)
                    .background(Circle().fill(Color.white.opacity(0.08)))
            }
            .accessibilityLabel(playing ? "Stop the replay" : "Replay the season week by week")
            VStack(alignment: .leading, spacing: 1) {
                Text("WK \(week)").font(FR.cond(20, .bold)).foregroundStyle(FR.ink)
                Text("\(counts[week] ?? 0) \((counts[week] ?? 0) == 1 ? "trade" : "trades")").monoLabel(9)
            }
            .frame(width: 58, alignment: .leading)
            HStack(alignment: .bottom, spacing: 4) {
                ForEach(weeks, id: \.self) { w in
                    Button { week = w } label: {
                        VStack(spacing: 3) {
                            RoundedRectangle(cornerRadius: 2)
                                .fill(w == week ? FR.ink : (w < week ? FR.sub.opacity(0.55) : FR.faint.opacity(0.5)))
                                .frame(height: 4 + 18 * CGFloat(counts[w] ?? 0) / CGFloat(top))
                            Text(String(w)).font(FR.mono(8.5)).foregroundStyle(w == week ? FR.ink : FR.muted)
                        }
                        .frame(maxWidth: .infinity)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("Week \(w), \(counts[w] ?? 0) trades")
                }
            }
            .frame(height: 36, alignment: .bottom)
        }
        .padding(.horizontal, 10).padding(.vertical, 8)
        .glassEffect(.regular, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        .animation(.easeOut(duration: 0.2), value: week)
    }
}

// MARK: - Sheets

/// A glass sheet as tall as its content, up to 4/5 of the screen; X top right, no grabber.
struct SizedSheet<Content: View>: View {
    /// The tallest it gets: 4/5 of the screen (not of the sheet, which would shrink itself).
    let cap: CGFloat
    @Binding var height: CGFloat
    @ViewBuilder let content: Content
    @Environment(\.dismiss) private var dismiss
    @State private var content_: CGFloat = 0

    var body: some View {
        let shown = content_ > 0 ? min(content_, cap) : cap
        ScrollView {
            VStack(alignment: .leading, spacing: 14) { content }
                .padding(.horizontal, 18).padding(.top, 20).padding(.bottom, 28)
                .onGeometryChange(for: CGFloat.self) { $0.size.height } action: { content_ = $0 }
        }
        .scrollIndicators(.hidden)
        .scrollBounceBehavior(.basedOnSize)
        .overlay(alignment: .topTrailing) {
            Button(role: .close) { dismiss() } label: {
                Image(systemName: "xmark").font(.system(size: 15, weight: .semibold)).foregroundStyle(FR.ink)
                    .frame(width: 40, height: 40)
                    .glassEffect(.regular.interactive(), in: .circle)
            }
            .buttonStyle(.plain)
            .padding(.top, 14).padding(.trailing, 14)
            .accessibilityLabel("Close")
        }
        .presentationDetents([.height(shown)])
        .presentationDragIndicator(.hidden)
        .onChange(of: shown, initial: true) { _, h in height = h }
    }
}

/// A clip on a sheet: "CLIP 01 · TRADING", a broadcast title, a line under it.
struct SheetClip<Trailing: View>: View {
    let number: Int, kind: String, title: String, line: String
    @ViewBuilder var trailing: Trailing
    var body: some View {
        HStack(alignment: .center, spacing: 10) {
            VStack(alignment: .leading, spacing: 4) {
                Text(String(format: "Clip %02d · %@", number, kind)).monoLabel(10)
                Text(title.uppercased()).font(FR.cond(25, .bold)).foregroundStyle(FR.ink)
                    .fixedSize(horizontal: false, vertical: true)
                Text(line).font(.system(size: 13.5)).foregroundStyle(FR.sub).fixedSize(horizontal: false, vertical: true)
            }
            Spacer(minLength: 4)
            trailing
        }
        .padding(14)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(PanelBackground(radius: 14))
    }
}

struct ManagerSheet: View {
    let team: String
    let payload: WeekPayload
    let season: Int
    let openPair: (String, String) -> Void

    var t: Team? { payload.teams[team] }
    var me: Bool { team == payload.me }
    var mgr: LeagueMap.Manager? { payload.leagueMap.managers[team] }
    var trades: [LeagueMap.Trade] {
        payload.leagueMap.trades.filter { $0.season == season && $0.teams.contains(team) }
    }

    var body: some View {
        header
        seasonRow
        let clips = clipList
        Text("▶ \(clips.count) \(clips.count == 1 ? "clip" : "clips") on \(me ? "you" : (t?.abbrev ?? ""))")
            .monoLabel(10, bold: true, color: FR.sub)
        ForEach(Array(clips.enumerated()), id: \.offset) { i, c in c(i + 1) }
        NoteBox(payload.provenance("league_map"))
    }

    var header: some View {
        HStack(spacing: 14) {
            TeamMark(t, size: 64).overlay(Circle().stroke(me ? FR.you : FR.chalk.opacity(0.85), lineWidth: 2.5))
            VStack(alignment: .leading, spacing: 2) {
                Text((t?.name ?? team).uppercased()).font(FR.cond(28, .bold)).foregroundStyle(FR.ink).lineLimit(2)
                if let m = t?.manager, !m.isEmpty { Text(m).font(FR.cond(18, .semibold)).foregroundStyle(FR.sub) }
                if let t { Text("\(t.record.wins)-\(t.record.losses)\(t.record.ties > 0 ? "-\(t.record.ties)" : "") · \(ordinal(t.seed))").monoLabel(10) }
            }
            Spacer(minLength: 40)
        }
    }

    var seasonRow: some View {
        HStack(alignment: .firstTextBaseline) {
            if let t {
                Text("Season · \(String(format: "%.1f", t.pointsFor)) for · \(String(format: "%.1f", t.pointsAgainst)) against").monoLabel(10)
                Spacer()
                Text("Last 5 · " + t.lastFive.map(String.init).joined(separator: " ")).monoLabel(10, color: FR.sub)
            }
        }
    }

    typealias Clip = (Int) -> AnyView

    var clipList: [Clip] {
        var out: [Clip] = []
        out.append { n in AnyView(tradingClip(n)) }
        if !me, let m = mgr {
            out.append { n in AnyView(youClip(n, m)) }
            if !m.weakPositions.isEmpty { out.append { n in AnyView(suitorClip(n, m)) } }
        }
        return out
    }

    func tradingClip(_ n: Int) -> some View {
        let counts = payload.leagueMap.teamCounts(season: season, through: 99)
        let mine = counts[team] ?? 0
        let most = mine > 0 && mine == counts.values.max()
        let weeks = Set(trades.map(\.week))
        let partners = Dictionary(grouping: trades.compactMap { $0.teams.first { $0 != team } }, by: { $0 })
            .mapValues(\.count).sorted { ($0.value, $1.key) > ($1.value, $0.key) }.prefix(4)
        let last = payload.leagueMap.trades.filter { $0.season == season }.map(\.week).max() ?? 0
        return SheetClip(
            number: n, kind: "Trading",
            title: mine == 0 ? "No deals yet" : "\(mine) \(mine == 1 ? "deal" : "deals")\(most ? ", most in league" : "")",
            line: mine == 0 ? "Hasn't traded in \(season)." : "Traded in \(weeks.count) of \(last) weeks." + positionsLine
        ) {
            if !partners.isEmpty {
                LazyVGrid(columns: [GridItem(.fixed(40)), GridItem(.fixed(40))], spacing: 6) {
                    ForEach(Array(partners), id: \.key) { p in
                        TeamMark(payload.teams[p.key], size: 38)
                            .overlay(alignment: .bottomTrailing) {
                                Text(String(p.value)).font(FR.cond(13, .bold)).foregroundStyle(.black)
                                    .frame(width: 18, height: 18).background(Circle().fill(FR.ink))
                            }
                    }
                }
                .frame(width: 86)
            }
        }
    }

    var positionsLine: String {
        guard let m = mgr else { return "" }
        let fmt = { (d: [String: Int]) in d.sorted { ($0.value, $1.key) > ($1.value, $0.key) }.map { "\($0.key) \($0.value)" }.joined(separator: ", ") }
        let parts = [m.positionsIn.isEmpty ? nil : "In: \(fmt(m.positionsIn))", m.positionsOut.isEmpty ? nil : "Out: \(fmt(m.positionsOut))"].compactMap { $0 }
        return parts.isEmpty ? "" : " " + parts.joined(separator: " · ") + "."
    }

    func youClip(_ n: Int, _ m: LeagueMap.Manager) -> some View {
        let together = payload.leagueMap.trades(between: team, payload.me, season: season).count
        let games = m.gamesVsMe.sorted { ($0.season, $0.week) < ($1.season, $1.week) }.map { g in
            let d = String(format: "%.1f", abs(g.mine - g.theirs))
            return "’\(g.season % 100) wk \(g.week) \(g.result == "W" ? "won" : g.result == "L" ? "lost" : "tied") by \(d)"
        }
        let rec = "\(m.vsMe.wins)-\(m.vsMe.losses)\(m.vsMe.ties > 0 ? "-\(m.vsMe.ties)" : "")"
        return Button { if together > 0 { openPair(payload.me, team) } } label: {
            SheetClip(
                number: n, kind: "You",
                title: "\(rec), \(together) \(together == 1 ? "trade" : "trades") together",
                line: games.isEmpty ? "You haven't played each other yet." : games.joined(separator: " · ")
            ) {
                HStack(spacing: -8) {
                    TeamMark(payload.myTeam, size: 34).overlay(Circle().stroke(FR.you, lineWidth: 2))
                    TeamMark(t, size: 34)
                }
            }
        }
        .buttonStyle(.plain)
        .disabled(together == 0)
    }

    func suitorClip(_ n: Int, _ m: LeagueMap.Manager) -> some View {
        let weak = m.weakPositions.sorted { $0.gap < $1.gap }
        let names = weak.map(\.position.rawValue)
        let bench = payload.lineup.filter { $0.slot == .bench }.compactMap { payload.players[$0.player] }
            .filter { p in weak.contains { $0.position == p.position } }
            .sorted { ($0.projection.espn ?? 0) > ($1.projection.espn ?? 0) }
            .prefix(3).map(\.shortName)
        let gaps = weak.map { "\($0.position.rawValue) \(String(format: "%.1f", abs($0.gap)))" }.joined(separator: ", ")
        let fit = bench.isEmpty ? "" : " Your \(ListFormatter.localizedString(byJoining: bench).replacingOccurrences(of: " and ", with: " or ")) would fit."
        return SheetClip(
            number: n, kind: "Suitor",
            title: "Thin at \(ListFormatter.localizedString(byJoining: names))",
            line: "Starters trail the league by \(gaps) points a week.\(fit)"
        ) { EmptyView() }
    }

    func ordinal(_ n: Int) -> String {
        let s = (n % 100 >= 11 && n % 100 <= 13) ? "th" : (["th", "st", "nd", "rd"] + Array(repeating: "th", count: 6))[n % 10]
        return "\(n)\(s)"
    }
}

struct PairSheet: View {
    let a: String, b: String
    let payload: WeekPayload
    let season: Int

    /// You first when you're in the pair.
    var sides: (String, String) { b == payload.me ? (b, a) : (a, b) }
    func name(_ t: String) -> String { t == payload.me ? "You" : (payload.teams[t]?.abbrev ?? t) }

    var body: some View {
        let (x, y) = sides
        let trades = payload.leagueMap.trades(between: x, y, season: season)
        HStack(spacing: 10) {
            TeamMark(payload.teams[x], size: 44).overlay(Circle().stroke(x == payload.me ? FR.you : FR.chalk.opacity(0.85), lineWidth: 2))
            Image(systemName: "arrow.left.arrow.right").font(.system(size: 14, weight: .bold)).foregroundStyle(FR.sub)
            TeamMark(payload.teams[y], size: 44).overlay(Circle().stroke(FR.chalk.opacity(0.85), lineWidth: 2))
            VStack(alignment: .leading, spacing: 2) {
                Text("\(name(x)) ⇄ \(name(y))".uppercased()).font(FR.cond(28, .bold)).foregroundStyle(FR.ink).lineLimit(1).minimumScaleFactor(0.7)
                Text("\(trades.count) \(trades.count == 1 ? "trade" : "trades") · \(String(season))").monoLabel(10)
            }
            Spacer(minLength: 40)
        }
        if x == payload.me, let m = payload.leagueMap.managers[y] {
            let games = m.gamesVsMe.filter { $0.season == season }
            if let g = games.last {
                let won = g.result == "W"
                Text("Head to head  \(Text(won ? "Beat them wk \(g.week), " : "Lost to them wk \(g.week), ").foregroundStyle(won ? FR.green : FR.red))\(Text(String(format: "%.1f-%.1f", g.mine, g.theirs)).foregroundStyle(won ? FR.green : FR.red))")
                    .monoLabel(10, bold: true)
            }
        }
        ForEach(Array(trades.enumerated()), id: \.offset) { _, t in tradeCard(t, x, y) }
        if trades.contains(where: { $0.sent.contains { $0.isEmpty } }) {
            Text("An empty side isn't in ESPN's data: completed trades carry no players, and none of them showed up on the weekly roster.")
                .font(.system(size: 12.5)).foregroundStyle(FR.muted).fixedSize(horizontal: false, vertical: true)
        }
        NoteBox(payload.provenance("league_map"))
    }

    func tradeCard(_ t: LeagueMap.Trade, _ x: String, _ y: String) -> some View {
        // sent[i] is what teams[i] sent, so x got what y sent
        let got = { (who: String) -> [String] in
            let other = who == x ? y : x
            return t.teams.firstIndex(of: other).map { t.sent[$0] } ?? []
        }
        return VStack(alignment: .leading, spacing: 10) {
            Text("Week \(t.week)").monoLabel(10, bold: true, color: FR.sub)
            HStack(alignment: .top, spacing: 12) {
                side(x, got(x)).frame(maxWidth: .infinity, alignment: .leading)
                side(y, got(y)).frame(maxWidth: .infinity, alignment: .leading)
            }
        }
        .padding(14)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(PanelBackground(radius: 14))
    }

    func side(_ who: String, _ names: [String]) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 6) {
                TeamMark(payload.teams[who], size: 20)
                Text("\(name(who)) got").monoLabel(9.5, bold: true, color: FR.sub)
            }
            if names.isEmpty {
                HStack(spacing: 8) {
                    RoundedRectangle(cornerRadius: 8).strokeBorder(FR.faint, style: StrokeStyle(lineWidth: 1, dash: [3, 3]))
                        .frame(width: 36, height: 36).overlay(Text("?").font(FR.cond(18, .bold)).foregroundStyle(FR.muted))
                    Text("Not in ESPN's data").font(.system(size: 13)).foregroundStyle(FR.muted)
                }
            } else {
                ForEach(names, id: \.self) { n in
                    Text(n.uppercased()).font(FR.cond(18, .bold)).foregroundStyle(FR.ink).lineLimit(1).minimumScaleFactor(0.8)
                }
            }
        }
    }
}

#Preview {
    FR.registerFonts()
    return LeagueMapView(payload: .week11Sample).preferredColorScheme(.dark)
}
