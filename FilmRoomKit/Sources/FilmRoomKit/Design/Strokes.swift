import SwiftUI

// Hand-drawn strokes: chalk (rough.js on the canvas) and the telestrator marker
// (perfect-freehand). Seeded, so a drawing is the same on every render.

public struct SeededRandom: Sendable {
    private var state: UInt64
    public init(_ seed: Int) { state = UInt64(truncatingIfNeeded: seed) &* 0x9E37_79B9_7F4A_7C15 | 1 }
    /// Uniform in 0..<1.
    public mutating func next() -> CGFloat {
        state ^= state << 13
        state ^= state >> 7
        state ^= state << 17
        return CGFloat(state % 1_000_000) / 1_000_000
    }
    /// Uniform in -1...1.
    public mutating func jitter() -> CGFloat { next() * 2 - 1 }
}

public enum Rough {
    /// A smooth path through points (quadratic curves between midpoints).
    static func smooth(_ pts: [CGPoint]) -> Path {
        var p = Path()
        guard pts.count > 2 else {
            if let f = pts.first { p.move(to: f); pts.dropFirst().forEach { p.addLine(to: $0) } }
            return p
        }
        p.move(to: pts[0])
        for i in 1..<(pts.count - 1) {
            let mid = CGPoint(x: (pts[i].x + pts[i + 1].x) / 2, y: (pts[i].y + pts[i + 1].y) / 2)
            p.addQuadCurve(to: mid, control: pts[i])
        }
        p.addLine(to: pts[pts.count - 1])
        return p
    }

    /// A chalk ring: two loose passes around an ellipse that overshoot where they close.
    public static func ellipse(in rect: CGRect, seed: Int, roughness: CGFloat = 1, passes: Int = 2) -> Path {
        var rng = SeededRandom(seed)
        var path = Path()
        let c = CGPoint(x: rect.midX, y: rect.midY)
        for _ in 0..<passes {
            let start = rng.next() * .pi * 2
            let sweep = .pi * 2 + 0.35 + rng.next() * 0.3
            let n = 14
            var pts: [CGPoint] = []
            for k in 0...n {
                let a = start + sweep * CGFloat(k) / CGFloat(n)
                let wob = 1 + rng.jitter() * 0.035 * roughness
                pts.append(CGPoint(
                    x: c.x + cos(a) * rect.width / 2 * wob + rng.jitter() * 0.8 * roughness,
                    y: c.y + sin(a) * rect.height / 2 * wob + rng.jitter() * 0.8 * roughness
                ))
            }
            path.addPath(smooth(pts))
        }
        return path
    }

    /// A chalk line: two slightly bowed passes.
    public static func line(from a: CGPoint, to b: CGPoint, seed: Int, roughness: CGFloat = 1) -> Path {
        var rng = SeededRandom(seed)
        var path = Path()
        let len = hypot(b.x - a.x, b.y - a.y)
        for _ in 0..<2 {
            let bow = rng.jitter() * min(4, len * 0.02) * roughness
            let nx = -(b.y - a.y) / max(len, 1), ny = (b.x - a.x) / max(len, 1)
            let mid = CGPoint(x: (a.x + b.x) / 2 + nx * bow, y: (a.y + b.y) / 2 + ny * bow)
            var p = Path()
            p.move(to: CGPoint(x: a.x + rng.jitter() * roughness, y: a.y + rng.jitter() * roughness))
            p.addQuadCurve(to: CGPoint(x: b.x + rng.jitter() * roughness, y: b.y + rng.jitter() * roughness), control: mid)
            path.addPath(p)
        }
        return path
    }

    /// Two strokes of an open arrowhead at `tip`, pointing along `angle` (radians).
    public static func arrowHead(at tip: CGPoint, angle: CGFloat, size: CGFloat) -> Path {
        var p = Path()
        for side in [-1.0, 1.0] {
            let a = angle + .pi - side * 0.5
            p.move(to: tip)
            p.addLine(to: CGPoint(x: tip.x + cos(a) * size, y: tip.y + sin(a) * size))
        }
        return p
    }
}

/// A chalk stroke: soft, a little grainy (two offset passes).
public struct ChalkStroke: View {
    let path: Path
    var color: Color = FR.chalk
    var width: CGFloat = 2
    var opacity: Double = 0.85
    var dash: [CGFloat] = []

    public init(_ path: Path, color: Color = FR.chalk, width: CGFloat = 2, opacity: Double = 0.85, dash: [CGFloat] = []) {
        self.path = path
        self.color = color
        self.width = width
        self.opacity = opacity
        self.dash = dash
    }

    public var body: some View {
        ZStack {
            path.stroke(color.opacity(opacity * 0.55), style: StrokeStyle(lineWidth: width * 1.5, lineCap: .round, lineJoin: .round, dash: dash))
                .blur(radius: 0.6)
            path.stroke(color.opacity(opacity), style: StrokeStyle(lineWidth: width * 0.8, lineCap: .round, lineJoin: .round, dash: dash))
        }
    }
}

/// The telestrator: a white marker loop with a soft glow.
public struct MarkerStroke: View {
    let path: Path
    var width: CGFloat = 4.5

    public init(_ path: Path, width: CGFloat = 4.5) {
        self.path = path
        self.width = width
    }

    public var body: some View {
        path.stroke(Color.white.opacity(0.95), style: StrokeStyle(lineWidth: width, lineCap: .round, lineJoin: .round))
            .shadow(color: .white.opacity(0.55), radius: 3)
    }
}

/// A loose marker loop around a rect: one pass that overshoots where it closes.
public func markerLoop(around rect: CGRect, seed: Int = 2, tilt: CGFloat = -0.045) -> Path {
    var rng = SeededRandom(seed)
    let c = CGPoint(x: rect.midX, y: rect.midY)
    let start = CGFloat.pi * 0.95
    let sweep = CGFloat.pi * 2 + 0.55
    var pts: [CGPoint] = []
    for k in 0...20 {
        let a = start + sweep * CGFloat(k) / 20
        let grow = 1 + 0.06 * CGFloat(k) / 20
        let x = cos(a) * rect.width / 2 * grow + rng.jitter() * 1.2
        let y = sin(a) * rect.height / 2 * grow + rng.jitter() * 1.2
        pts.append(CGPoint(x: c.x + x * cos(tilt) - y * sin(tilt), y: c.y + x * sin(tilt) + y * cos(tilt)))
    }
    return Rough.smooth(pts)
}
