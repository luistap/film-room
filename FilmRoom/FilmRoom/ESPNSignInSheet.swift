import FilmRoomKit
import SwiftUI
import WebKit

/// ESPN's own sign-in page in a sheet (round 14 row 4 A; Nov 29, Luis: the only way to add an
/// ESPN league). The fan types into ESPN's page, never into Film Room. When ESPN sets its
/// sign-in cookie (`espn_s2`; it sets `SWID` for every visitor), the sheet hands both back and
/// the server takes it from there. Each sign-in starts from an empty, in-memory web store, so
/// nothing of ESPN's stays on the phone.
struct ESPNSignInSheet: View {
    let done: (_ swid: String, _ espnS2: String) -> Void
    let cancel: () -> Void
    @State private var loading = true

    var body: some View {
        NavigationStack {
            ESPNWebView(loading: $loading, done: done)
                .ignoresSafeArea(edges: .bottom)
                .overlay { if loading { ProgressView().tint(FR.sub) } }
                .toolbar {
                    ToolbarItem(placement: .principal) {
                        Label("espn.com", systemImage: "lock.fill").labelStyle(.titleAndIcon)
                            .font(.system(size: 14, weight: .semibold)).foregroundStyle(FR.sub)
                            .accessibilityLabel("ESPN's sign-in page, espn.com")
                    }
                    ToolbarItem(placement: .cancellationAction) {
                        Button("Cancel", action: cancel)
                    }
                }
                .navigationBarTitleDisplayMode(.inline)
        }
    }
}

private struct ESPNWebView: UIViewRepresentable {
    static let start = URL(string: "https://www.espn.com/login")!
    @Binding var loading: Bool
    let done: (String, String) -> Void

    func makeCoordinator() -> Coordinator { Coordinator(self) }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.websiteDataStore.httpCookieStore.add(context.coordinator)
        let web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = context.coordinator
        web.isOpaque = false
        web.accessibilityIdentifier = "espn-sign-in"
        web.load(URLRequest(url: Self.start))
        return web
    }

    func updateUIView(_ web: WKWebView, context: Context) {
        context.coordinator.parent = self
    }

    @MainActor
    final class Coordinator: NSObject, WKNavigationDelegate, WKHTTPCookieStoreObserver {
        var parent: ESPNWebView
        private var handedBack = false

        init(_ parent: ESPNWebView) {
            self.parent = parent
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            parent.loading = false
            look(in: webView.configuration.websiteDataStore.httpCookieStore)
        }

        func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: any Error) {
            parent.loading = false
        }

        nonisolated func cookiesDidChange(in cookieStore: WKHTTPCookieStore) {
            Task { @MainActor in self.look(in: cookieStore) }
        }

        private func look(in store: WKHTTPCookieStore) {
            Task { @MainActor in
                let espn = await store.allCookies().filter { $0.domain.hasSuffix("espn.com") }
                guard !handedBack,
                      let s2 = espn.first(where: { $0.name == "espn_s2" })?.value, !s2.isEmpty,
                      let swid = espn.first(where: { $0.name == "SWID" })?.value, !swid.isEmpty
                else { return }
                handedBack = true
                // SWID is "{…}"; some stores keep it percent-encoded
                parent.done(swid.removingPercentEncoding ?? swid, s2)
            }
        }
    }
}
