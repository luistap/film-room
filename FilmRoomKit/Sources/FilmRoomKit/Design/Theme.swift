import CoreText
import Foundation
import SwiftUI

// The Film Room look (DESIGN.md "Visual design"; values from the canvas generator,
// design/gen/sysgen/c_film.js and core.js). Three inks: type for every number, name and
// label; chalk explains and lives only on chalkboard panels and the league map; the white
// marker points at the one thing that decides a screen. Color is for signals: green helps
// the player in your lineup, red helps the other, orange is a heads-up, never "a bit bad".

public enum FR {
    // MARK: Colors

    public static let bg = Color(hex: 0x0A0A0B)
    public static let ink = Color(hex: 0xF2F2F0)
    public static let sub = Color(hex: 0xC9C9CC)
    public static let muted = Color(hex: 0x8A8A90)
    public static let faint = Color(hex: 0x5A5A60)
    public static let line = Color.white.opacity(0.10)
    public static let panel = Color(hex: 0x131315)
    public static let panelEdge = Color.white.opacity(0.07)
    /// You: your side of the scoreboard.
    public static let you = Color(hex: 0x8B7CFF)
    public static let green = Color(hex: 0x30D158)
    public static let red = Color(hex: 0xFF5468)
    public static let orange = Color(hex: 0xFF9F0A)
    public static let chalk = Color(hex: 0xEDEDE4)
    public static let chalkSub = Color(hex: 0xEDEDE4).opacity(0.72)
    public static let chalkMuted = Color(hex: 0xEDEDE4).opacity(0.5)
    /// Slate for chalkboard panels (a radial gradient, light at the top left).
    public static let slate = [Color(hex: 0x283032), Color(hex: 0x1C2123), Color(hex: 0x181B1D)]

    /// The sign color: positive helps the player in your lineup.
    public static func signal(_ value: Double, even: Double = 0.05) -> Color {
        abs(value) < even ? sub : (value > 0 ? green : red)
    }

    // MARK: Type

    /// Barlow Condensed: names, numbers, titles (broadcast type).
    public static func cond(_ size: CGFloat, _ weight: Font.Weight = .bold) -> Font {
        let face = switch weight {
        case .heavy, .black: "BarlowCondensed-ExtraBold"
        case .bold: "BarlowCondensed-Bold"
        case .semibold: "BarlowCondensed-SemiBold"
        default: "BarlowCondensed-Medium"
        }
        return .custom(face, fixedSize: size)
    }

    /// JetBrains Mono: labels, uppercase, tracked (use `.monoLabel()`).
    public static func mono(_ size: CGFloat, bold: Bool = false) -> Font {
        .custom(bold ? "JetBrainsMonoRoman-Bold" : "JetBrainsMonoRoman-Medium", fixedSize: size)
    }

    /// Permanent Marker: the telestrator note.
    public static func marker(_ size: CGFloat) -> Font { .custom("PermanentMarker-Regular", fixedSize: size) }

    /// Caveat: chalk handwriting.
    public static func hand(_ size: CGFloat, bold: Bool = true) -> Font {
        .custom(bold ? "CaveatRoman-Bold" : "Caveat-Regular", fixedSize: size)
    }

    // MARK: Fonts

    /// Registers the bundled fonts once (call at launch, in the app and each extension).
    public static func registerFonts() {
        _ = registered
    }

    private static let registered: Bool = {
        for url in Bundle.module.urls(forResourcesWithExtension: "ttf", subdirectory: nil) ?? [] {
            CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
        }
        return true
    }()
}

extension Color {
    public init(hex: UInt32, opacity: Double = 1) {
        self.init(
            .sRGB,
            red: Double((hex >> 16) & 0xFF) / 255,
            green: Double((hex >> 8) & 0xFF) / 255,
            blue: Double(hex & 0xFF) / 255,
            opacity: opacity
        )
    }
}

extension View {
    /// The mono label: uppercase, tracked, muted unless told otherwise.
    public func monoLabel(_ size: CGFloat = 10.5, bold: Bool = false, color: Color = FR.muted) -> some View {
        font(FR.mono(size, bold: bold)).tracking(1.2).textCase(.uppercase).foregroundStyle(color)
    }
}

// MARK: - Sample data

extension WeekPayload {
    /// Luis's league, week 11, as of Sat Nov 21 4a CT (contract/fixtures/week11-sat.json):
    /// for previews, the simulator and the demo's replay mode.
    public static let week11Sample: WeekPayload = {
        guard let url = Bundle.module.url(forResource: "week11-sat", withExtension: "json"),
              let data = try? Data(contentsOf: url),
              let payload = try? WeekPayload.decode(data)
        else { fatalError("the bundled week 11 sample is missing or doesn't decode") }
        return payload
    }()
}
