import SwiftUI

// Receipts as round 9 drew it (DESIGN.md, Nov 14): the record under the marker, the week
// strip, one row per call that was made (the pick in front, the other grayed behind, both
// scores and a ✓/✗ stamp with the margin), and a chalk panel with the grading rules.

// MARK: - A receipt

public struct ReceiptRow: View {
    let receipt: Receipt
    public init(_ receipt: Receipt) { self.receipt = receipt }

    public var body: some View {
        HStack(alignment: .center, spacing: 10) {
            ReceiptHeads(pick: receipt.pick, other: receipt.other)
            VStack(alignment: .leading, spacing: 2) {
                Text(receipt.numbersLine).monoLabel(9).lineLimit(1).minimumScaleFactor(0.8)
                Text("\(Text(receipt.pick.shortName.uppercased()).foregroundStyle(FR.ink)) \(Text("over").font(FR.cond(19, .semibold)).foregroundStyle(FR.muted)) \(Text(receipt.other.shortName.uppercased()).foregroundStyle(FR.ink))")
                    .font(FR.cond(19, .bold)).lineLimit(1).minimumScaleFactor(0.75)
                Text(receipt.startedLine)
                    .monoLabel(9, bold: receipt.youStarted == .other, color: receipt.youStarted == .other ? Color(hex: 0xB3A9FF) : FR.muted)
                    .lineLimit(1).minimumScaleFactor(0.75)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            score.frame(width: 84, alignment: .trailing)
        }
        .padding(.leading, 10).padding(.trailing, 12).padding(.vertical, 10)
        .background(PanelBackground())
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(label)
    }

    @ViewBuilder var score: some View {
        VStack(alignment: .trailing, spacing: 4) {
            if let a = receipt.pick.points, let b = receipt.other.points, let stamp = receipt.stamp {
                Text("\(Text(String(format: "%.1f", a)).foregroundStyle(FR.ink))\(Text(" – \(String(format: "%.1f", b))").foregroundStyle(FR.muted))")
                    .font(FR.cond(18, .bold)).lineLimit(1).minimumScaleFactor(0.7)
                Chip(receipt.right == true ? .strongGreen : .strongRed, stamp)
            } else {
                Text("Pending").font(FR.cond(18, .bold)).foregroundStyle(FR.muted)
                Chip(.neutral, "Tue \(CT.date(receipt.gradeAt))")
            }
        }
    }

    var label: String {
        let r = receipt
        let who = r.caller == .espn ? "ESPN" : "Film Room"
        var s = "Week \(r.week), \(r.position.rawValue): \(who) picked \(r.pick.name) over \(r.other.name). \(r.startedLine)."
        if let a = r.pick.points, let b = r.other.points, let m = r.margin {
            s += " \(String(format: "%.1f", a)) to \(String(format: "%.1f", b)), \(r.right == true ? "right" : "wrong") by \(String(format: "%.1f", abs(m)))."
        } else {
            s += " Graded \(CT.day(r.gradeAt)) \(CT.date(r.gradeAt))."
        }
        return s
    }
}

/// The pick's headshot in front, the other's grayed behind it (round 9).
public struct ReceiptHeads: View {
    let pick: Receipt.Side, other: Receipt.Side
    public init(pick: Receipt.Side, other: Receipt.Side) {
        self.pick = pick
        self.other = other
    }

    public var body: some View {
        ZStack(alignment: .topLeading) {
            square(other, size: 34).grayscale(1).brightness(-0.05).opacity(0.75)
                .offset(x: 28, y: 0)
            square(pick, size: 40)
                .overlay(RoundedRectangle(cornerRadius: 9, style: .continuous).stroke(FR.panel, lineWidth: 2))
                .offset(x: 0, y: 8)
        }
        .frame(width: 62, height: 48, alignment: .topLeading)
        .accessibilityHidden(true)
    }

    func square(_ s: Receipt.Side, size: CGFloat) -> some View {
        let dst = s.name.hasSuffix(" D/ST")
        return AsyncImage(url: s.headshot) { phase in
            if let image = phase.image {
                if dst { image.resizable().scaledToFit().padding(4) } else { image.resizable().scaledToFill() }
            } else {
                Color.clear
            }
        }
        .frame(width: size, height: size, alignment: .top)
        .background(Color(hex: 0x1C1C1F))
        .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
    }
}

// MARK: - The week strip

/// One column a week: a green box for each right call, red for each wrong one, an empty
/// outline for each still pending.
public struct ReceiptStrip: View {
    let weeks: [ReceiptsBoard.StripWeek]
    public init(_ weeks: [ReceiptsBoard.StripWeek]) { self.weeks = weeks }

    public var body: some View {
        let tallest = weeks.map(\.marks.count).max() ?? 0
        let box: CGFloat = 12, gap: CGFloat = 3
        let base = CGFloat(max(3, tallest)) * (box + gap) + 2
        Canvas { ctx, size in
            guard !weeks.isEmpty else { return }
            let sw = size.width / CGFloat(weeks.count)
            ctx.stroke(Path { $0.move(to: CGPoint(x: 0, y: base)); $0.addLine(to: CGPoint(x: size.width, y: base)) }, with: .color(FR.line), lineWidth: 1)
            for (i, w) in weeks.enumerated() {
                let x = CGFloat(i) * sw + (sw - box) / 2
                for (j, m) in w.marks.enumerated() {
                    let r = CGRect(x: x, y: base - 2 - CGFloat(j + 1) * (box + gap) + gap, width: box, height: box)
                    switch m {
                    case true?: ctx.fill(Path(roundedRect: r, cornerRadius: 2), with: .color(FR.green))
                    case false?: ctx.fill(Path(roundedRect: r, cornerRadius: 2), with: .color(FR.red))
                    case nil: ctx.stroke(Path(roundedRect: r.insetBy(dx: 0.75, dy: 0.75), cornerRadius: 2), with: .color(FR.sub), style: StrokeStyle(lineWidth: 1.5, dash: [2.5, 2]))
                    }
                }
                ctx.draw(Text("\(w.week)").font(FR.mono(8.5)).foregroundStyle(FR.muted), at: CGPoint(x: CGFloat(i) * sw + sw / 2, y: base + 12))
            }
        }
        .frame(height: base + 20)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(weeks.map { w in
            let r = w.marks.filter { $0 == true }.count, x = w.marks.filter { $0 == false }.count
            let p = w.marks.filter { $0 == nil }.count
            return "Week \(w.week): \(r) right, \(x) wrong" + (p > 0 ? ", \(p) pending" : "")
        }.joined(separator: ". "))
    }
}

// MARK: - The record, under the marker

/// "11 of 21" in big type with the marker loop around it, and a marker note under the loop's
/// right end (beside it, as round 9 drew it, only fits figures narrower than "11 of 21").
public struct ReceiptsRecord: View {
    let right: Int, total: Int
    let note: String?
    public init(right: Int, total: Int, note: String?) {
        self.right = right
        self.total = total
        self.note = note
    }

    public var body: some View {
        ZStack(alignment: .topLeading) {
            Text(total == 0 ? "–" : "\(right) of \(total)")
                .font(FR.cond(88, .heavy)).tracking(-1).foregroundStyle(FR.ink)
                .lineLimit(1).minimumScaleFactor(0.6)
                .fixedSize()
                .background(GeometryReader { g in
                    // an ellipse narrows toward its top and bottom, so it runs wider than the
                    // figures to clear their corners at cap height
                    let w = g.size.width * 1.2 + 16
                    MarkerStroke(markerLoop(around: CGRect(x: (g.size.width - w) / 2, y: g.size.height * 0.52 - 54, width: w, height: 108),
                                            seed: 3, tilt: -0.04))
                })
                .padding(.leading, 26).padding(.top, 10)
            if let note {
                Text(note)
                    .font(FR.marker(17)).foregroundStyle(.white)
                    .rotationEffect(.degrees(-5))
                    .fixedSize()
                    .frame(maxWidth: .infinity, alignment: .trailing)
                    .padding(.top, 112).padding(.trailing, 4)
            }
        }
        .frame(height: note == nil ? 120 : 138, alignment: .topLeading)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(total == 0 ? "Nothing graded yet" : "\(right) of \(total) right\(note.map { ", \($0)" } ?? "")")
    }
}

// MARK: - How we grade (chalk)

public struct GradePanel: View {
    let right: Int, wrong: Int
    let caption: String
    let notes: [String]
    public init(right: Int, wrong: Int, caption: String, notes: [String]) {
        self.right = right
        self.wrong = wrong
        self.caption = caption
        self.notes = notes
    }

    public var body: some View {
        ChalkPanel {
            VStack(alignment: .leading, spacing: 8) {
                ChalkHead("How we grade")
                Text(caption).font(FR.hand(19, bold: false)).foregroundStyle(FR.chalkSub)
                tallyRow("right", right, FR.green, seed: 3)
                tallyRow("wrong", wrong, FR.red, seed: 9)
                VStack(alignment: .leading, spacing: 5) {
                    ForEach(notes, id: \.self) { n in
                        HStack(alignment: .firstTextBaseline, spacing: 8) {
                            Text("→").font(FR.hand(20)).foregroundStyle(FR.chalkMuted)
                            Text(n).font(FR.hand(20)).foregroundStyle(FR.chalk).fixedSize(horizontal: false, vertical: true)
                        }
                    }
                }
                .padding(.top, 6)
            }
            .padding(.horizontal, 14).padding(.top, 10).padding(.bottom, 16)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("How we grade: \(right) right, \(wrong) wrong. " + notes.joined(separator: " "))
    }

    func tallyRow(_ word: String, _ n: Int, _ color: Color, seed: Int) -> some View {
        HStack(alignment: .center, spacing: 10) {
            Text(word).font(FR.hand(22)).foregroundStyle(color).frame(width: 64, alignment: .leading)
            Tally(n: n, color: color, seed: seed).frame(height: 30)
        }
    }
}

/// Chalk tally marks: four strokes and a slash across each five.
struct Tally: View {
    let n: Int, color: Color, seed: Int

    var body: some View {
        GeometryReader { g in
            let groups = Int((Double(n) / 5).rounded(.up))
            let step = min(46, max(30, (g.size.width - 4) / CGFloat(max(groups, 1))))
            var path = Path()
            for k in 0..<groups {
                let x0 = CGFloat(k) * step + 6
                let marks = min(5, n - k * 5)
                for i in 0..<min(marks, 4) {
                    path.addPath(Rough.line(from: CGPoint(x: x0 + CGFloat(i) * 7, y: 2), to: CGPoint(x: x0 + CGFloat(i) * 7 - 1, y: 27),
                                            seed: seed + k * 7 + i, roughness: 0.9))
                }
                if marks == 5 {
                    path.addPath(Rough.line(from: CGPoint(x: x0 - 6, y: 21), to: CGPoint(x: x0 + 28, y: 7), seed: seed + 40 + k, roughness: 0.9))
                }
            }
            return ChalkStroke(path, color: color, width: 2.2, opacity: 0.9)
        }
        .accessibilityHidden(true)
    }
}
