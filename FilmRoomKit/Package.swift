// swift-tools-version: 6.2
import PackageDescription

// Shared by the app, the widget extension and the Live Activity: data models,
// decoding of the engine's weekly payload, and design-system components.
// macOS is listed so the tests run with `swift test` without a simulator.
let package = Package(
    name: "FilmRoomKit",
    platforms: [.iOS(.v26), .macOS(.v26)],
    products: [
        .library(name: "FilmRoomKit", targets: ["FilmRoomKit"]),
    ],
    targets: [
        .target(name: "FilmRoomKit"),
        .testTarget(name: "FilmRoomKitTests", dependencies: ["FilmRoomKit"]),
    ]
)
