import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from "react";
import type { XtreamCredentials, XtreamAuthResponse } from "@/types/xtream";
import { login } from "@/api/xtream";
import { saveCredentials, loadCredentials, clearCredentials } from "@/lib/storage";

interface AuthState {
  credentials: XtreamCredentials | null;
  authData: XtreamAuthResponse | null;
  isLoading: boolean;
  error: string | null;
}

interface AuthContextValue extends AuthState {
  signIn: (creds: XtreamCredentials) => Promise<void>;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    credentials: null,
    authData: null,
    isLoading: true,
    error: null,
  });

  useEffect(() => {
    const saved = loadCredentials();
    if (saved) {
      login(saved)
        .then((authData) => {
          setState({ credentials: saved, authData, isLoading: false, error: null });
        })
        .catch(() => {
          clearCredentials();
          setState({ credentials: null, authData: null, isLoading: false, error: null });
        });
    } else {
      setState((s) => ({ ...s, isLoading: false }));
    }
  }, []);

  const signIn = useCallback(async (creds: XtreamCredentials) => {
    setState((s) => ({ ...s, isLoading: true, error: null }));
    try {
      const authData = await login(creds);
      saveCredentials(creds);
      setState({ credentials: creds, authData, isLoading: false, error: null });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Connection failed";
      setState((s) => ({ ...s, isLoading: false, error: message }));
      throw err;
    }
  }, []);

  const signOut = useCallback(() => {
    clearCredentials();
    setState({ credentials: null, authData: null, isLoading: false, error: null });
  }, []);

  return (
    <AuthContext.Provider value={{ ...state, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
