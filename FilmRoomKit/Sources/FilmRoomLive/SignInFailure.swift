import AuthenticationServices
import Auth
import Foundation

/// Why a sign-in didn't finish, in the words the welcome screen uses. Closing Google's sheet
/// isn't a failure (`from` returns nil).
public enum SignInFailure: Equatable, Sendable {
    /// Supabase refused to make a new user: sign-ups are off, and this Google account isn't
    /// tied to a Film Room user yet.
    case notOnFilmRoom
    case offline
    case failed

    public var message: String {
        switch self {
        case .notOnFilmRoom: "That Google account isn’t on Film Room yet."
        case .offline: "You’re offline. Sign in when you’re back."
        case .failed: "Google sign-in didn’t finish. Try again."
        }
    }

    public static func from(_ error: any Error) -> SignInFailure? {
        if let e = error as? ASWebAuthenticationSessionError, e.code == .canceledLogin { return nil }
        if let url = error as? URLError {
            return url.code == .notConnectedToInternet ? .offline : .failed
        }
        if let auth = error as? AuthError {
            switch auth {
            // Supabase sends the refusal back on the callback URL (error_code=signup_disabled).
            case .pkceGrantCodeExchange(_, _, let code) where code == ErrorCode.signupDisabled.rawValue:
                return .notOnFilmRoom
            case .api(_, let code, _, _) where code == .signupDisabled:
                return .notOnFilmRoom
            default:
                return .failed
            }
        }
        return .failed
    }
}
