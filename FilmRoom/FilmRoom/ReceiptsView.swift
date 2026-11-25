import FilmRoomKit
import SwiftUI

/// Receipts, as round 9 drew it (DESIGN.md, decided Nov 14): only the start/sit calls you
/// actually made (one started, one benched), each with the pick, both scores and a ✓/✗ stamp
/// with the margin, the record under the marker, and the grading rules on chalk. ESPN's
/// projection stands in as the caller until one of Film Room's calls is graded; Film Room's
/// frozen calls wait above the list until their Tuesday. The rows don't open anything yet.
struct ReceiptsView: View {
    let payload: WeekPayload
    @Environment(\.dataNotice) private var notice
    @State private var position = ScrollPosition(edge: .top)

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                header
                if let r = payload.receipts {
                    content(ReceiptsBoard(r, season: payload.league.season), r)
                } else {
                    missing
                }
            }
            .padding(.horizontal, 18)
            .padding(.bottom, 40)
        }
        .scrollIndicators(.hidden)
        .scrollPosition($position)
        .safeAreaInset(edge: .top, spacing: 0) {
            if let notice { DataNotice(text: notice).padding(.bottom, 6) }
        }
        .background(FilmBackground())
        .topFade()
        .onAppear(perform: devScroll)
    }

    // League pill and notifications, as on This Week (round 12 row 1 A).
    var header: some View {
        HStack {
            Button {} label: {
                HStack(spacing: 8) {
                    TeamMark(payload.myTeam, size: 26)
                    Text(payload.league.name).font(.system(size: 17, weight: .semibold)).foregroundStyle(FR.ink)
                    Image(systemName: "chevron.down").font(.system(size: 12, weight: .semibold)).foregroundStyle(FR.sub)
                }
                .padding(.leading, 6).padding(.trailing, 14).frame(height: 44)
            }
            .glassEffect(.regular.interactive(), in: .capsule)
            .accessibilityLabel("League: \(payload.league.name)")
            Spacer()
            Button {} label: {
                Image(systemName: "bell").font(.system(size: 17, weight: .medium)).foregroundStyle(FR.ink).frame(width: 44, height: 44)
            }
            .glassEffect(.regular.interactive(), in: .circle)
            .accessibilityLabel("Notifications")
        }
        .padding(.top, 4)
    }

    func title(_ right: String?) -> some View {
        HStack(alignment: .firstTextBaseline) {
            Text("Receipts").font(FR.cond(40, .heavy)).textCase(.uppercase).foregroundStyle(FR.ink)
            Spacer()
            if let right { Text(right).monoLabel() }
        }
    }

    @ViewBuilder func content(_ b: ReceiptsBoard, _ r: Receipts) -> some View {
        let fr = b.caller == .filmRoom
        title(b.span)
        Text(fr ? "Caller · Film Room · frozen rule" : "Caller · ESPN projection · stand-in")
            .monoLabel(9.5, color: FR.sub)
            .padding(.horizontal, 12).frame(height: 30)
            .glassEffect(.regular, in: .capsule)
        VStack(alignment: .leading, spacing: 0) {
            Text(fr ? "Film Room’s pick was right" : "ESPN’s pick was right").monoLabel()
            ReceiptsRecord(right: b.right, total: b.graded.count,
                           note: b.graded.isEmpty ? nil : "you followed \(b.followed)")
        }
        Text(sentence(b, r)).font(.system(size: 14)).foregroundStyle(FR.sub)
            .fixedSize(horizontal: false, vertical: true)
        if let d = b.disagreements {
            Text("Where ESPN picked the other player: \(d.count) call\(d.count == 1 ? "" : "s"), \(String.signed(d.perCall)) points a call for Film Room’s pick.")
                .font(.system(size: 14, weight: .semibold)).foregroundStyle(FR.ink)
                .fixedSize(horizontal: false, vertical: true)
        }
        ReceiptStrip(b.strip)
        ForEach(b.pending) { wk in
            label("▶ Week \(wk.week) · \(wk.items.count) frozen", "Graded \(CT.day(wk.gradeAt)) \(CT.clock(wk.gradeAt)) CT")
            rows(wk.items)
        }
        if !b.graded.isEmpty {
            label("▶ \(b.graded.count) receipt\(b.graded.count == 1 ? "" : "s") · newest first", nil)
            rows(b.graded)
        }
        if !b.standIn.isEmpty {
            let n = b.standIn.count, right = b.standIn.filter { $0.right == true }.count
            label("▶ Before week \(r.firstLiveWeek) · ESPN as caller", "\(right) of \(n) right")
            rows(b.standIn)
        }
        GradePanel(right: b.right, wrong: b.graded.count - b.right,
                   caption: "\(fr ? "Film Room" : "ESPN"), on your \(b.graded.count) call\(b.graded.count == 1 ? "" : "s")",
                   notes: notes(r))
        NoteBox(payload.provenance("receipts"))
    }

    func sentence(_ b: ReceiptsBoard, _ r: Receipts) -> String {
        if b.caller == .filmRoom {
            return "Film Room’s frozen calls you made: two players at one position, one started and one sat. Points are your league’s, after Tuesday’s stat corrections."
        }
        let made = "The start/sit calls you made: two players at one position, one started and one sat, ESPN under 3 points apart."
        return "\(made) Film Room’s own calls start in week \(r.firstLiveWeek); until one is graded, ESPN’s projection stands in."
    }

    func notes(_ r: Receipts) -> [String] {
        var out = [
            "Every call freezes at kickoff − 60 min.",
            "Graded Tuesday, after stat corrections.",
            "Right = the pick outscored the other. Ties don’t count.",
            "Only calls you made: one started, one sat.",
            "The bar, set Nov 17: more points than ESPN’s pick where we disagree. Passed on 2025–26: +0.74 a call.",
            "ESPN gets 56–57% of close calls, every season since 2018.",
        ]
        let l = r.leftOut
        if l.total > 0 {
            let why = [(l.bothStarted, "you started both"), (l.bothBenched, "you benched both"),
                       (l.injuredReserve, "one went to IR"), (l.offRoster, "one left your roster"), (l.tie, "a tie")]
                .filter { $0.0 > 0 }.map { "\($0.0) \($0.1)" }.joined(separator: ", ")
            out.append("Left out of Film Room’s calls: \(why).")
        }
        return out
    }

    func label(_ left: String, _ right: String?) -> some View {
        HStack {
            Text(left).monoLabel(bold: true, color: FR.ink)
            Spacer()
            if let right { Text(right).monoLabel() }
        }
        .padding(.horizontal, 4).padding(.top, 4)
    }

    func rows(_ items: [Receipt]) -> some View {
        VStack(spacing: 6) {
            ForEach(items) { ReceiptRow($0) }
        }
    }

    /// The server's payload has no receipts yet (written before Nov 24's writer).
    @ViewBuilder var missing: some View {
        title(nil)
        Text("Receipts aren’t in this week’s data yet. They come with the server’s next update: Film Room’s frozen calls, graded after Tuesday’s stat corrections, and ESPN’s projection as the stand-in caller before week 12.")
            .font(.system(size: 15)).foregroundStyle(FR.sub)
            .fixedSize(horizontal: false, vertical: true)
        Text("Not written yet · week \(payload.week.week)").monoLabel()
    }

    /// For simulator screenshots: `-FRPageY 900` starts the page scrolled 900 pt down.
    func devScroll() {
        let args = ProcessInfo.processInfo.arguments
        if let i = args.firstIndex(of: "-FRPageY"), i + 1 < args.count, let y = Double(args[i + 1]), y > 0 {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) { position.scrollTo(y: y) }
        }
    }
}

#Preview {
    FR.registerFonts()
    return ReceiptsView(payload: .week11Sample).preferredColorScheme(.dark)
}
