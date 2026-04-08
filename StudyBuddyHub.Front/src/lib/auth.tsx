import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export interface AuthSession {
  token: string;
  expiresAtUtc: string;
  email: string;
  fullName: string;
  roles: string[];
}

interface LoginPayload {
  email: string;
  password: string;
}

interface AuthContextValue {
  session: AuthSession | null;
  isAuthenticated: boolean;
  login: (payload: LoginPayload) => Promise<void>;
  logout: () => void;
}

const AUTH_STORAGE_KEY = "studybuddyhub.auth";
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "";

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function isSessionValid(session: AuthSession | null): session is AuthSession {
  if (!session) {
    return false;
  }

  return new Date(session.expiresAtUtc).getTime() > Date.now();
}

function readStoredSession(): AuthSession | null {
  if (typeof window === "undefined") {
    return null;
  }

  const storedValue = window.localStorage.getItem(AUTH_STORAGE_KEY);

  if (!storedValue) {
    return null;
  }

  try {
    const parsedSession = JSON.parse(storedValue) as AuthSession;

    if (!isSessionValid(parsedSession)) {
      window.localStorage.removeItem(AUTH_STORAGE_KEY);
      return null;
    }

    return parsedSession;
  } catch {
    window.localStorage.removeItem(AUTH_STORAGE_KEY);
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(() => readStoredSession());

  const login = async ({ email, password }: LoginPayload) => {
    const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email, password }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(errorText || "Nao foi possivel autenticar.");
    }

    const authSession = (await response.json()) as AuthSession;
    window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(authSession));
    setSession(authSession);
  };

  const logout = () => {
    window.localStorage.removeItem(AUTH_STORAGE_KEY);
    setSession(null);
  };

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      isAuthenticated: isSessionValid(session),
      login,
      logout,
    }),
    [session],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used within AuthProvider.");
  }

  return context;
}
