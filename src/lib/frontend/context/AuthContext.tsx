"use client";

import {
  establishSessionAction,
  getAuthStatus,
  logoutAction,
} from "@/lib/backend/actions/auth-actions";
import { clearBrowserCaches } from "@/lib/frontend/browser-cache";
import { signWithKeychain } from "@/lib/frontend/keychainSign";
import logger from "@/lib/frontend/log/logger.client";
import { splLoginInBrowser } from "@/lib/frontend/spl-browser-api";
import {
  clearSplSession,
  getSplSessionFor,
  onSplUnauthorized,
  splSessionChanged,
} from "@/lib/frontend/splSession";
import { useRouter } from "next/navigation";
import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

interface AuthUser {
  username: string;
  isAuthenticated: boolean;
}

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  error: string | null;
  login: (
    username: string,
    timestamp?: number,
    signature?: string
  ) => Promise<void>;
  /**
   * Signs in with Keychain at SPL as `username` and returns the token, without
   * touching the current session (proof of ownership for an alt account).
   */
  requestSplToken: (username: string) => Promise<string>;
  /**
   * Replaces the session with one for `username` (new Keychain signature). The
   * caller must reload the page: everything on it belongs to the old account.
   * On failure the current session stays as it is.
   */
  switchAccount: (username: string) => Promise<void>;
  /** True from the start of a switch until the page reloads (or it fails). */
  switching: boolean;
  logout: () => Promise<void>;
  clearError: () => void;
  isAuthenticated: boolean;
  refreshAuth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const AUTH_CHECK_ERROR = "Auth check error";

/**
 * Resolves the current session from the server, or throws.
 *
 * A server session whose cookie the browser can't read (an httpOnly cookie
 * from before browser-side SPL reads) can't make the JWT reads the land
 * manager needs, so it is ended and the user logs in again once.
 */
async function readAuthUser(): Promise<AuthUser | null> {
  const data = await getAuthStatus();
  if (!data.authenticated || !data.username) {
    clearSplSession();
    return null;
  }
  if (!getSplSessionFor(data.username)) {
    await logoutAction();
    return null;
  }
  return { username: data.username, isAuthenticated: true };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [switching, setSwitching] = useState(false);
  const router = useRouter();

  // Re-check the session on demand (exposed as refreshAuth).
  const checkAuthStatus = async () => {
    setLoading(true);
    try {
      setUser(await readAuthUser());
      setError(null);
    } catch (error) {
      logger.error(AUTH_CHECK_ERROR, error);
      setError(AUTH_CHECK_ERROR);
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  // Keychain signature → SPL JWT. The SPL login runs in the browser (the
  // visitor's IP, not the server's).
  const requestSplToken = async (
    username: string,
    timestamp = Date.now(),
    signature?: string
  ): Promise<string> => {
    const name = username.toLowerCase();
    const finalSignature =
      signature || (await signWithKeychain(name, `${name}${timestamp}`));
    const { token } = await splLoginInBrowser(name, timestamp, finalSignature);
    return token;
  };

  const switchAccount = async (username: string) => {
    setSwitching(true);
    try {
      const token = await requestSplToken(username);
      // Verifies the token, then overwrites the cookie; until that moment the
      // current session is untouched.
      const result = await establishSessionAction(username, token);
      if (!result.success) throw new Error(result.error);
      clearBrowserCaches();
    } catch (err) {
      setSwitching(false);
      throw err;
    }
  };

  // Login function - throws errors for caller to handle
  const login = async (
    username: string,
    timestamp?: number,
    signature?: string
  ) => {
    try {
      setError(null);

      // The server only verifies the token and sets its cookie.
      const token = await requestSplToken(username, timestamp, signature);
      const result = await establishSessionAction(username, token);

      if (!result.success) {
        const errorMsg = result.error || "Login failed";
        setError(errorMsg);
        throw new Error(errorMsg);
      }
      clearBrowserCaches();
      splSessionChanged(); // the server just set the session cookie

      // Refresh auth status after successful login
      await checkAuthStatus();
      // Re-run the current page's server components so server-fetched data
      // (e.g. land-manager config) reflects the new user instead of showing
      // the previous user's data until the next full page reload.
      router.refresh();
    } catch (err) {
      if (err instanceof Error) {
        setError(err.message);
        throw err; // Re-throw API errors
      } else {
        const errorMsg = "Network error during login";
        setError(errorMsg);
        throw new Error(errorMsg);
      }
    }
  };

  // Logout function - logs errors but doesn't throw
  const logout = async () => {
    clearSplSession();
    clearBrowserCaches();
    try {
      setError(null);
      await logoutAction();
    } catch (error) {
      const errorMsg = "Logout network error";
      logger.error(errorMsg, error);
      setError(errorMsg);
    } finally {
      setUser(null);
      router.refresh();
    }
  };

  // Clear error function
  const clearError = () => {
    setError(null);
  };

  // Check auth status on mount. Written out rather than calling
  // checkAuthStatus so nothing is set synchronously while the effect runs
  // (react-hooks/set-state-in-effect) — `loading` already starts true.
  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const nextUser = await readAuthUser();
        if (cancelled) return;
        setUser(nextUser);
        setError(null);
      } catch (error) {
        if (cancelled) return;
        logger.error(AUTH_CHECK_ERROR, error);
        setError(AUTH_CHECK_ERROR);
        setUser(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // SPL rejected the browser's token (expired / revoked): end the session.
  const logoutRef = useRef(logout);
  useEffect(() => {
    logoutRef.current = logout;
  });
  useEffect(() => onSplUnauthorized(() => void logoutRef.current()), []);

  const contextValue: AuthContextType = {
    user,
    loading,
    error,
    login,
    requestSplToken: (username) => requestSplToken(username),
    switchAccount,
    switching,
    logout,
    clearError,
    isAuthenticated: !!user,
    refreshAuth: checkAuthStatus,
  };

  return (
    <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
