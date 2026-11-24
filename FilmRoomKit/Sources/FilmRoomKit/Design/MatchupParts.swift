import SwiftUI

// This Week's Matchup view as round 7 drew it (DESIGN.md "Calls | Matchup"): the chalk
// scoreboard with both teams' marks, then Film Room's tale of the tape, slot by slot, with
// the marker on the slot that swings the week. Round 7's win chance under the scoreboard
// isn't drawn: the engine has no win probability yet, so the score margin takes its place.

public struct HeadToHeadBoard: View {
    let payload: WeekPayload
    let h2h: HeadToHead

    public init(_ payload: WeekPayload) {
        self.payload = payload
        self.h2h = HeadToHead(payload)
    }

    static let rowHeight: CGFloat = 48

    public var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            scoreboard
            HStack(alignment: .bottom) {
                Text("Tale of the tape").monoLabel(bold: true, color: FR.ink)
                Spacer()
                if let s = h2h.swing {
                    Text(s.caption).font(FR.marker(17)).foregroundStyle(.white)
                        .rotationEffect(.degrees(-3)).lineLimit(1).minimumScaleFactor(0.7)
                }
            }
            .padding(.top, 22).padding(.horizontal, 4).padding(.bottom, 8)
            VStack(spacing: 0) {
                ForEach(h2h.rows) { TapeRow(row: $0) }
            }
            .overlay(alignment: .topLeading) { swingLoop }
            if !payload.matchup.opponentLineup.isEmpty {
                Text(h2h.live ? "Started games show points scored; the rest, ESPN's projection."
                     : "ESPN's projections. Matchups refresh Wednesday morning; scores go live on game days.")
                    .font(.system(size: 13)).foregroundStyle(FR.muted).padding(.top, 12).padding(.horizontal, 4)
            }
        }
    }

    // MARK: Scoreboard (chalk)

    var mine: Double { payload.matchup.myScore ?? payload.matchup.myProjected }
    var theirs: Double { payload.matchup.theirScore ?? payload.matchup.theirProjected }

    var scoreboard: some View {
        ChalkPanel {
            VStack(spacing: 0) {
                HStack(alignment: .top) {
                    ringed(payload.myTeam, color: FR.you, seed: 2)
                    Spacer(minLength: 0)
                    VStack(spacing: 6) {
                        HStack(alignment: .firstTextBaseline, spacing: 4) {
                            Text(String(format: "%.1f", mine)).font(FR.cond(40, .heavy)).foregroundStyle(FR.ink)
                            Text("vs").font(FR.hand(24)).foregroundStyle(FR.chalkMuted)
                            Text(String(format: "%.1f", theirs)).font(FR.cond(40, .heavy)).foregroundStyle(FR.sub)
                        }
                        .lineLimit(1).minimumScaleFactor(0.7)
                        HStack {
                            Text(h2h.live ? "Live" : "Proj").monoLabel(9.5)
                            Spacer()
                            Text(payload.weekDays).monoLabel(9.5)
                        }
                    }
                    .padding(.top, 14)
                    Spacer(minLength: 0)
                    ringed(payload.opponent, color: FR.chalk, seed: 6)
                }
                HStack {
                    Text("you · \(record(payload.myTeam))").font(FR.hand(18)).foregroundStyle(Color(hex: 0xB3A9FF))
                    Spacer()
                    Text("\(payload.opponent?.abbrev ?? "them") · \(record(payload.opponent))").font(FR.hand(18)).foregroundStyle(FR.chalkSub)
                }
                .padding(.top, 2)
                HStack(alignment: .lastTextBaseline) {
                    Text(marginWords).font(FR.hand(20)).foregroundStyle(FR.chalk)
                    Spacer()
                    Text("You lead \(h2h.lead) of \(h2h.rows.count) slots").monoLabel(9.5)
                }
                .padding(.top, 8)
            }
            .padding(.horizontal, 12).padding(.top, 10).padding(.bottom, 12)
        }
        .accessibilityElement(children: .combine)
    }

    var marginWords: String {
        let m = mine - theirs
        if abs(m) < 0.05 { return "dead even" }
        return m > 0 ? "you by \(String(format: "%.1f", m))" : "\(payload.opponent?.abbrev ?? "them") by \(String(format: "%.1f", -m))"
    }

    func record(_ t: Team?) -> String {
        guard let r = t?.record else { return "" }
        return r.ties > 0 ? "\(r.wins)-\(r.losses)-\(r.ties)" : "\(r.wins)-\(r.losses)"
    }

    func ringed(_ team: Team?, color: Color, seed: Int) -> some View {
        TeamMark(team, size: 50)
            .padding(6)
            .overlay {
                ChalkStroke(Rough.ellipse(in: CGRect(x: 1, y: 1, width: 60, height: 60), seed: seed, roughness: 0.9),
                            color: color, width: 2.4, opacity: 0.9)
            }
            .frame(width: 62, height: 62)
    }

    // MARK: The marker on the swing

    @ViewBuilder var swingLoop: some View {
        if let s = h2h.swing, let i = h2h.rows.firstIndex(where: { $0.id == s.row.id }) {
            GeometryReader { g in
                MarkerStroke(markerLoop(around: CGRect(x: -6, y: CGFloat(i) * Self.rowHeight - 4,
                                                       width: g.size.width + 12, height: Self.rowHeight + 8), seed: 5))
            }
            .allowsHitTesting(false)
            .accessibilityHidden(true)
        }
    }
}

/// One slot: your player, the slot and the gap, theirs; a bar from the middle toward
/// whoever is ahead.
struct TapeRow: View {
    let row: HeadToHead.Row

    var body: some View {
        let e = row.edge
        let even = abs(e) < 1
        let color = even ? FR.faint : (e > 0 ? FR.green : FR.red)
        HStack(spacing: 0) {
            side(row.mine, mine: true)
            VStack(spacing: 2) {
                Text(row.slot).font(FR.mono(10, bold: true)).tracking(0.8).foregroundStyle(FR.sub)
                    .frame(width: 44).padding(.vertical, 2)
                    .background(Color(hex: 0x1B1B1E), in: RoundedRectangle(cornerRadius: 5, style: .continuous))
                Text(String.signed(e)).font(FR.cond(14, .bold)).foregroundStyle(even ? FR.muted : color)
            }
            .frame(width: 54)
            side(row.theirs, mine: false)
        }
        .frame(height: HeadToHeadBoard.rowHeight)
        .overlay(alignment: .bottom) {
            let len = min(1, abs(e) / 12) * 150
            GeometryReader { g in
                ZStack(alignment: .leading) {
                    Color.white.opacity(0.05).frame(height: 2)
                    color.frame(width: len, height: 2)
                        .offset(x: e >= 0 ? g.size.width / 2 - len : g.size.width / 2)
                }
            }
            .frame(height: 2)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(label)
    }

    var label: String {
        func say(_ s: HeadToHead.Side) -> String {
            guard let p = s.player else { return "empty" }
            return "\(p.name), \(String(format: "%.1f", s.points)), \(s.game)"
        }
        return "\(row.slot): you, \(say(row.mine)); them, \(say(row.theirs))"
    }

    /// Yours reads headshot, name, points toward the middle; theirs is the mirror image.
    func side(_ s: HeadToHead.Side, mine: Bool) -> some View {
        let name = Text((s.player?.shortName ?? "Empty").uppercased())
            .font(FR.cond(18, .bold)).foregroundStyle(mine ? FR.ink : FR.sub)
        let words = VStack(alignment: mine ? .leading : .trailing, spacing: 0) {
            HStack(spacing: 4) {
                if !mine, let t = s.tag { TagBadge(t) }
                name
                if mine, let t = s.tag { TagBadge(t) }
            }
            .lineLimit(1).minimumScaleFactor(0.75)
            Text(s.game).font(FR.cond(13, .medium)).foregroundStyle(FR.muted).lineLimit(1)
        }
        .frame(maxWidth: .infinity, alignment: mine ? .leading : .trailing)
        let points = Text(String(format: "%.1f", s.points)).font(FR.cond(22, .bold))
            .foregroundStyle(s.points == 0 ? FR.muted : (mine ? FR.ink : FR.sub))
            .monospacedDigit()
        return HStack(spacing: 8) {
            if mine {
                SquareHead(player: s.player); words; points
            } else {
                points; words; SquareHead(player: s.player)
            }
        }
        .frame(maxWidth: .infinity)
    }
}

/// A rounded-square headshot (a D/ST's logo fits inside instead of filling).
struct SquareHead: View {
    let player: Player?

    var body: some View {
        let dst = player?.position == .dst
        AsyncImage(url: player?.headshot) { phase in
            if let image = phase.image {
                if dst { image.resizable().scaledToFit().padding(4) } else { image.resizable().scaledToFill() }
            } else {
                Color.clear
            }
        }
        .frame(width: 34, height: 34, alignment: .top)
        .background(Color(hex: 0x1C1C1F))
        .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
        .accessibilityHidden(true)
    }
}

/// "Q", "O", "BYE": orange on a faint orange ground.
struct TagBadge: View {
    let text: String
    init(_ text: String) { self.text = text }

    var body: some View {
        Text(text).font(FR.cond(13, .bold)).foregroundStyle(FR.orange)
            .padding(.horizontal, 4)
            .background(FR.orange.opacity(0.16), in: RoundedRectangle(cornerRadius: 3, style: .continuous))
    }
}
