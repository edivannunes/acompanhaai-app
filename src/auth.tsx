import * as SecureStore from "expo-secure-store";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { configureApi, getBaseUrl, setRefreshSession } from "./api";
import type { AuthResponse } from "./types";

const TOKEN_KEY = "acompanhaai.token";
const REFRESH_KEY = "acompanhaai.refresh";
const USER_KEY = "acompanhaai.user";
const BASE_KEY = "acompanhaai.base";
const DEFAULT_BASE = process.env.EXPO_PUBLIC_API_URL ?? "http://10.0.2.2:8080";

type User = { userId: string; name: string; email: string };

type AuthContextValue = {
  ready: boolean;
  token: string | null;
  user: User | null;
  baseUrl: string;
  signIn: (auth: AuthResponse, baseUrl: string) => Promise<void>;
  signOut: () => Promise<void>;
  setBaseUrl: (baseUrl: string) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [baseUrl, setBase] = useState(DEFAULT_BASE);

  useEffect(() => {
    (async () => {
      const [storedToken, storedUser, storedBase] = await Promise.all([
        SecureStore.getItemAsync(TOKEN_KEY),
        SecureStore.getItemAsync(USER_KEY),
        SecureStore.getItemAsync(BASE_KEY),
      ]);
      const nextBase = storedBase || DEFAULT_BASE;
      const nextUser = storedUser ? (JSON.parse(storedUser) as User) : null;
      setToken(storedToken);
      setUser(nextUser);
      setBase(nextBase);
      configureApi({ token: storedToken, baseUrl: nextBase });
      setReady(true);
    })();
  }, []);

  useEffect(() => {
    setRefreshSession(async () => {
      const refreshToken = await SecureStore.getItemAsync(REFRESH_KEY);
      if (!refreshToken) {
        return false;
      }
      try {
        const response = await fetch(`${getBaseUrl()}/api/auth/refresh`, {
          method: "POST",
          headers: { Accept: "application/json", "Content-Type": "application/json" },
          body: JSON.stringify({ refreshToken }),
        });
        if (!response.ok) {
          await clearStoredSession();
          setToken(null);
          setUser(null);
          configureApi({ token: null, baseUrl: getBaseUrl() });
          return false;
        }
        const auth = (await response.json()) as AuthResponse;
        await storeSession(auth, getBaseUrl());
        setToken(auth.token);
        setUser({ userId: auth.userId, name: auth.name, email: auth.email });
        configureApi({ token: auth.token, baseUrl: getBaseUrl() });
        return true;
      } catch {
        return false;
      }
    });
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      ready,
      token,
      user,
      baseUrl,
      async signIn(auth, nextBase) {
        const normalized = nextBase.replace(/\/$/, "");
        await storeSession(auth, normalized);
        setToken(auth.token);
        setUser({ userId: auth.userId, name: auth.name, email: auth.email });
        setBase(normalized);
        configureApi({ token: auth.token, baseUrl: normalized });
      },
      async signOut() {
        const refreshToken = await SecureStore.getItemAsync(REFRESH_KEY);
        if (refreshToken) {
          try {
            await fetch(`${baseUrl}/api/auth/logout`, {
              method: "POST",
              headers: { Accept: "application/json", "Content-Type": "application/json" },
              body: JSON.stringify({ refreshToken }),
            });
          } catch {
            // A sessão local sai mesmo sem rede.
          }
        }
        await clearStoredSession();
        setToken(null);
        setUser(null);
        configureApi({ token: null, baseUrl });
      },
      async setBaseUrl(nextBase) {
        const normalized = nextBase.replace(/\/$/, "");
        await SecureStore.setItemAsync(BASE_KEY, normalized);
        setBase(normalized);
        configureApi({ token, baseUrl: normalized });
      },
    }),
    [ready, token, user, baseUrl],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

async function storeSession(auth: AuthResponse, baseUrl: string) {
  const nextUser = { userId: auth.userId, name: auth.name, email: auth.email };
  const writes = [
    SecureStore.setItemAsync(TOKEN_KEY, auth.token),
    SecureStore.setItemAsync(USER_KEY, JSON.stringify(nextUser)),
    SecureStore.setItemAsync(BASE_KEY, baseUrl),
  ];
  if (auth.refreshToken) {
    writes.push(SecureStore.setItemAsync(REFRESH_KEY, auth.refreshToken));
  }
  await Promise.all(writes);
}

async function clearStoredSession() {
  await Promise.all([
    SecureStore.deleteItemAsync(TOKEN_KEY),
    SecureStore.deleteItemAsync(REFRESH_KEY),
    SecureStore.deleteItemAsync(USER_KEY),
  ]);
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error("AuthProvider ausente");
  }
  return value;
}
