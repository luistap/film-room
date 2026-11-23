import Foundation

/// NFL teams by nflverse abbreviation (LA is the Rams).
public enum NFL {
    public static let teams: [String: (city: String, name: String)] = [
        "ARI": ("Arizona", "Cardinals"), "ATL": ("Atlanta", "Falcons"), "BAL": ("Baltimore", "Ravens"),
        "BUF": ("Buffalo", "Bills"), "CAR": ("Carolina", "Panthers"), "CHI": ("Chicago", "Bears"),
        "CIN": ("Cincinnati", "Bengals"), "CLE": ("Cleveland", "Browns"), "DAL": ("Dallas", "Cowboys"),
        "DEN": ("Denver", "Broncos"), "DET": ("Detroit", "Lions"), "GB": ("Green Bay", "Packers"),
        "HOU": ("Houston", "Texans"), "IND": ("Indianapolis", "Colts"), "JAX": ("Jacksonville", "Jaguars"),
        "KC": ("Kansas City", "Chiefs"), "LA": ("Los Angeles", "Rams"), "LAC": ("Los Angeles", "Chargers"),
        "LV": ("Las Vegas", "Raiders"), "MIA": ("Miami", "Dolphins"), "MIN": ("Minnesota", "Vikings"),
        "NE": ("New England", "Patriots"), "NO": ("New Orleans", "Saints"), "NYG": ("New York", "Giants"),
        "NYJ": ("New York", "Jets"), "PHI": ("Philadelphia", "Eagles"), "PIT": ("Pittsburgh", "Steelers"),
        "SEA": ("Seattle", "Seahawks"), "SF": ("San Francisco", "49ers"), "TB": ("Tampa Bay", "Buccaneers"),
        "TEN": ("Tennessee", "Titans"), "WAS": ("Washington", "Commanders"),
    ]

    public static func city(_ abbr: String) -> String { teams[abbr]?.city ?? abbr }
    public static func name(_ abbr: String) -> String { teams[abbr]?.name ?? abbr }
}

/// Times as Luis reads them: Central time, short ("Sun 12p", "7:15p").
public enum CT {
    public static let zone = TimeZone(identifier: "America/Chicago")!

    static var calendar: Calendar {
        var c = Calendar(identifier: .gregorian)
        c.timeZone = zone
        return c
    }

    /// "12p", "11a", "7:15p".
    public static func clock(_ d: Date) -> String {
        let c = calendar.dateComponents([.hour, .minute], from: d)
        let h = c.hour ?? 0, m = c.minute ?? 0
        let h12 = h % 12 == 0 ? 12 : h % 12
        return m == 0 ? "\(h12)\(h < 12 ? "a" : "p")" : String(format: "%d:%02d%@", h12, m, h < 12 ? "a" : "p")
    }

    /// "Sun".
    public static func day(_ d: Date) -> String {
        let f = DateFormatter()
        f.timeZone = zone
        f.locale = Locale(identifier: "en_US")
        f.dateFormat = "EEE"
        return f.string(from: d)
    }

    /// "Sun 12p".
    public static func dayClock(_ d: Date) -> String { "\(day(d)) \(clock(d))" }

    /// "Nov 22".
    public static func date(_ d: Date) -> String {
        let f = DateFormatter()
        f.timeZone = zone
        f.locale = Locale(identifier: "en_US")
        f.dateFormat = "MMM d"
        return f.string(from: d)
    }

    /// Midnight Tuesday on or before `d`: where a game week's charts start.
    public static func weekStart(before d: Date) -> Date {
        let cal = calendar
        var day = cal.startOfDay(for: d)
        while cal.component(.weekday, from: day) != 3 { day = cal.date(byAdding: .day, value: -1, to: day)! }
        return day
    }
}

extension String {
    /// "+2.1", "−0.4" (a real minus), "0.0".
    public static func signed(_ v: Double, _ digits: Int = 1) -> String {
        let s = String(format: "%.\(digits)f", abs(v))
        if abs(v) < 0.5 * pow(10, -Double(digits)) { return s }
        return (v > 0 ? "+" : "−") + s
    }

    public static func ordinal(_ n: Int) -> String {
        let suffix = (11...13).contains(n % 100) ? "th" : [1: "st", 2: "nd", 3: "rd"][n % 10] ?? "th"
        return "\(n)\(suffix)"
    }
}
