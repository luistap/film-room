import FilmRoomKit
import SwiftUI

/// The first screen when no one is signed in: round 20's welcome in look B, Title cards
/// (picked Nov 28; design/gen/sysgen/r20.js `welcome`). The crest, what Film Room does, its
/// three promises, then the way in. No email anywhere (Nov 25). Google only for now: Sign in
/// with Apple waits on Apple's developer setup, and the copy says ESPN because ESPN is the one
/// platform the demo reads (Luis, Nov 28).
struct WelcomeView: View {
    var signingIn = false
    /// Why the last sign-in didn't finish (SignInFailure.message).
    var problem: String?
    let signIn: () -> Void
    let browseSample: () -> Void

    private static let promises: [(glyph: String, color: Color, text: String)] = [
        ("▲", FR.green, "A call on every close start/sit"),
        ("✓", FR.ink, "Graded every Tuesday, right or wrong"),
        ("●", FR.muted, "Every reason shown, with its evidence"),
    ]

    var body: some View {
        ZStack {
            FilmBackground()
            VStack(spacing: 12) {
                // The image is 252 points wide: the 212-point crest plus room for its banner's tails.
                Image("Crest").resizable().scaledToFit().frame(width: 252)
                    .accessibilityLabel("Film Room")
                    .padding(.top, 36)
                VStack(spacing: 10) {
                    Text("A film room for your start/sit calls").monoLabel(11.5, bold: true, color: FR.ink)
                    Text("Start/sit calls for your ESPN league, made on film and graded every week.")
                        .font(.system(size: 15.5)).lineSpacing(3.5).foregroundStyle(FR.sub)
                        .multilineTextAlignment(.center).padding(.horizontal, 8)
                }
                .padding(.top, 8)
                HStack(alignment: .top, spacing: 8) {
                    ForEach(Self.promises, id: \.text) { p in
                        VStack(spacing: 6) {
                            Text(p.glyph).font(FR.cond(22, .heavy)).foregroundStyle(p.color)
                                .accessibilityHidden(true)
                            Text(p.text).font(.system(size: 12.5)).foregroundStyle(FR.sub)
                                .multilineTextAlignment(.center).fixedSize(horizontal: false, vertical: true)
                        }
                        .padding(.vertical, 12).padding(.horizontal, 6)
                        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                        .background(PanelBackground(radius: 10))
                    }
                }
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, 4)
                Spacer(minLength: 16)
                VStack(spacing: 6) {
                    GoogleButton(busy: signingIn, action: signIn)
                    if let problem {
                        Text(problem).font(.system(size: 13, weight: .medium)).foregroundStyle(FR.orange)
                            .multilineTextAlignment(.center).padding(.top, 4)
                    }
                    Button(action: browseSample) {
                        Text("Look at a sample week first").monoLabel(11, bold: true, color: FR.sub)
                            .padding(.vertical, 8).frame(maxWidth: .infinity)
                    }
                    .disabled(signingIn)
                    Text("No email, no password: Google signs you in. Film Room never posts to a league.")
                        .monoLabel(9.5).lineSpacing(4).multilineTextAlignment(.center)
                        .padding(.horizontal, 10).padding(.top, 4)
                }
                .padding(.bottom, 8)
            }
            .padding(.horizontal, 18)
        }
    }
}

/// Google's dark button (their sign-in branding: the full-color G on #131314, a #8E918F edge,
/// "Continue with Google"), at the round 14 account button's size.
private struct GoogleButton: View {
    var busy: Bool
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 10) {
                if busy {
                    ProgressView().tint(Color(hex: 0xE3E3E3))
                } else {
                    Image("GoogleG").resizable().frame(width: 20, height: 20).accessibilityHidden(true)
                }
                Text("Continue with Google").font(.system(size: 17, weight: .semibold))
            }
            .foregroundStyle(Color(hex: 0xE3E3E3))
            .frame(maxWidth: .infinity).frame(height: 52)
            .background(Color(hex: 0x131314), in: .capsule)
            .overlay(Capsule().strokeBorder(Color(hex: 0x8E918F), lineWidth: 1))
            .contentShape(.capsule)
        }
        .buttonStyle(.plain)
        .disabled(busy)
    }
}

#Preview {
    WelcomeView(problem: "That Google account isn’t on Film Room yet.", signIn: {}, browseSample: {})
        .onAppear { FR.registerFonts() }
}
