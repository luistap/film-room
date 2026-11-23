import CoreGraphics
import Foundation
import SwiftUI

// The League map's geometry (DESIGN.md: the Playbook map, rounds 3-4 and 8). A port of the
// round 4 prototype (design/gen/geo/geo.py and Playbook-Live.dc.html): managers sit at fixed
// spots in a 430 x 700 map space; each pair that traded is one bowed curve, drawn once per
// trade as parallel strokes 4.5 pt apart; a manager's ring grows with his trades.

public enum MapGeometry {
    public static let size = CGSize(width: 430, height: 700)
    public static let center = CGPoint(x: 215, y: 400)
    public static let strokeGap: CGFloat = 4.5

    /// A manager's radius on the map: grows with the square root of his trades.
    public static func radius(trades: Int) -> CGFloat {
        trades > 0 ? min(36, 14 + 4.5 * sqrt(CGFloat(trades))) : 12
    }

    /// Where each team sits: the payload's spots (round 4's hand-placed ones for Luis's
    /// league), or, for a team without one, a ring around the center in seed order, so the
    /// map is never empty.
    public static func spots(teams: [String: Team], given: [String: [Double]]) -> [String: CGPoint] {
        var out: [String: CGPoint] = [:]
        for (id, xy) in given where xy.count == 2 && teams[id] != nil {
            out[id] = CGPoint(x: xy[0], y: xy[1])
        }
        let missing = teams.values.filter { out[$0.id] == nil }.sorted { ($0.seed, $0.id) < ($1.seed, $1.id) }
        for (i, t) in missing.enumerated() {
            let a = -CGFloat.pi / 2 + CGFloat(i) * 2 * .pi / CGFloat(max(missing.count, 1))
            out[t.id] = CGPoint(x: 215 + 160 * cos(a), y: 400 + 200 * sin(a))
        }
        return out
    }

    /// An unordered pair of team ids, "a-b" with the smaller id first (numeric when both are).
    public static func pairKey(_ a: String, _ b: String) -> String {
        let (x, y) = (Int(a) ?? 0, Int(b) ?? 0)
        let first = (x, a) < (y, b)
        return first ? "\(a)-\(b)" : "\(b)-\(a)"
    }

    public struct Edge: Sendable, Equatable {
        public var a: String, b: String
        public var p0: CGPoint, control: CGPoint, p1: CGPoint
        /// The curve's midpoint (t = 0.5): where its tap target sits.
        public var mid: CGPoint {
            CGPoint(x: 0.25 * p0.x + 0.5 * control.x + 0.25 * p1.x, y: 0.25 * p0.y + 0.5 * control.y + 0.25 * p1.y)
        }
        public var key: String { MapGeometry.pairKey(a, b) }
    }

    static func quad(_ p0: CGPoint, _ c: CGPoint, _ p1: CGPoint, _ t: CGFloat) -> CGPoint {
        let u = 1 - t
        return CGPoint(x: u * u * p0.x + 2 * u * t * c.x + t * t * p1.x, y: u * u * p0.y + 2 * u * t * c.y + t * t * p1.y)
    }

    /// The pair's curve: bowed away from the map's center, trying gentler bows first and
    /// taking the first that clears every other manager by 8 pt (else the clearest).
    public static func edge(_ a: String, _ b: String, spots: [String: CGPoint], radii: [String: CGFloat]) -> Edge? {
        guard let p0 = spots[a], let p1 = spots[b] else { return nil }
        let mid = CGPoint(x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2)
        let d = CGPoint(x: p1.x - p0.x, y: p1.y - p0.y)
        let len = max(hypot(d.x, d.y), 1)
        var n = CGPoint(x: -d.y / len, y: d.x / len)
        if n.x * (mid.x - center.x) + n.y * (mid.y - center.y) < 0 { n = CGPoint(x: -n.x, y: -n.y) }
        var best: (clear: CGFloat, c: CGPoint)?
        for f: CGFloat in [0.16, -0.16, 0.28, -0.28, 0.42, -0.42, 0.6, -0.6] {
            let c = CGPoint(x: mid.x + n.x * f * len, y: mid.y + n.y * f * len)
            var clear = CGFloat.infinity
            for (o, q) in spots where o != a && o != b {
                var near = CGFloat.infinity
                for t in 4...36 {
                    let p = quad(p0, c, p1, CGFloat(t) / 40)
                    near = min(near, hypot(p.x - q.x, p.y - q.y))
                }
                clear = min(clear, near - (radii[o] ?? 12))
            }
            if best == nil || clear > best!.clear { best = (clear, c) }
            if clear >= 8 { return Edge(a: a, b: b, p0: p0, control: c, p1: p1) }
        }
        return best.map { Edge(a: a, b: b, p0: p0, control: $0.c, p1: p1) }
    }

    /// `n` parallel strokes along the edge, one per trade, `strokeGap` apart.
    public static func strokes(_ e: Edge, count n: Int) -> Path {
        var path = Path()
        let d = CGPoint(x: e.p1.x - e.p0.x, y: e.p1.y - e.p0.y)
        let len = max(hypot(d.x, d.y), 1)
        let nx = -d.y / len, ny = d.x / len
        for i in 0..<n {
            let o = (CGFloat(i) - CGFloat(n - 1) / 2) * strokeGap
            path.move(to: CGPoint(x: e.p0.x + nx * o, y: e.p0.y + ny * o))
            path.addQuadCurve(
                to: CGPoint(x: e.p1.x + nx * o, y: e.p1.y + ny * o),
                control: CGPoint(x: e.control.x + nx * o, y: e.control.y + ny * o)
            )
        }
        return path
    }

    /// The camera that fits these circles (with room for the name under each) into `strip`
    /// of the screen: a scale and the map point that lands at the strip's center.
    public static func fit(_ circles: [(CGPoint, CGFloat)], into strip: CGRect, label: CGFloat = 24,
                           maxScale: CGFloat = 1.6) -> (scale: CGFloat, focus: CGPoint) {
        var x0 = CGFloat.infinity, x1 = -CGFloat.infinity, y0 = CGFloat.infinity, y1 = -CGFloat.infinity
        for (p, r) in circles {
            x0 = min(x0, p.x - r); x1 = max(x1, p.x + r)
            y0 = min(y0, p.y - r); y1 = max(y1, p.y + r + label)
        }
        guard x0.isFinite else { return (1, center) }
        let s = max(0.3, min(maxScale, (strip.width - 50) / max(x1 - x0, 1), strip.height / max(y1 - y0, 1)))
        return (s, CGPoint(x: (x0 + x1) / 2, y: (y0 + y1) / 2))
    }
}

extension LeagueMap {
    /// Trades through `week` of `season`, per pair key.
    public func pairCounts(season: Int, through week: Int) -> [String: Int] {
        var out: [String: Int] = [:]
        for t in trades where t.season == season && t.week <= week && t.teams.count == 2 {
            out[MapGeometry.pairKey(t.teams[0], t.teams[1]), default: 0] += 1
        }
        return out
    }

    /// Trades through `week` of `season`, per team.
    public func teamCounts(season: Int, through week: Int) -> [String: Int] {
        var out: [String: Int] = [:]
        for t in trades where t.season == season && t.week <= week {
            for id in t.teams { out[id, default: 0] += 1 }
        }
        return out
    }

    /// The pair's trades in `season`, newest first.
    public func trades(between a: String, _ b: String, season: Int) -> [Trade] {
        let key = MapGeometry.pairKey(a, b)
        return trades
            .filter { $0.season == season && $0.teams.count == 2 && MapGeometry.pairKey($0.teams[0], $0.teams[1]) == key }
            .sorted { $0.week > $1.week }
    }
}
