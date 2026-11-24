// swift-tools-version: 6.2
import PackageDescription

// Shared by the app, the widget extension and the Live Activity: data models,
// decoding of the engine's weekly payload, and design-system components.
// macOS is listed so the tests run with `swift test` without a simulator.
//
// FilmRoomLive is the app's Supabase side (sign-in and reading its week rows). It is a
// separate library so the widgets, which will read the app's saved copy, don't link Supabase.
let package = Package(
    name: "FilmRoomKit",
    platforms: [.iOS(.v26), .macOS(.v26)],
    products: [
        .library(name: "FilmRoomKit", targets: ["FilmRoomKit"]),
        .library(name: "FilmRoomLive", targets: ["FilmRoomLive"]),
    ],
    dependencies: [
        .package(url: "https://github.com/supabase/supabase-swift", from: "2.55.8"),
    ],
    targets: [
        // Fonts (with their licenses) and a sample week; the sample is a copy of
        // contract/fixtures/week11-sat.json, kept identical by a test.
        .target(name: "FilmRoomKit", resources: [.process("Resources")]),
        .target(name: "FilmRoomLive", dependencies: [
            "FilmRoomKit",
            .product(name: "Auth", package: "supabase-swift"),
            .product(name: "PostgREST", package: "supabase-swift"),
        ]),
        .testTarget(name: "FilmRoomKitTests", dependencies: ["FilmRoomKit"]),
        .testTarget(name: "FilmRoomLiveTests", dependencies: ["FilmRoomLive"]),
    ]
)
