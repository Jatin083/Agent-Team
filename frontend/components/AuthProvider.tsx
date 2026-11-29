"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, getToken, setToken, User } from "@/lib/api";

interface AuthState {
  user: User | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthState | null>(null);
const PUBLIC_PATHS = ["/login", "/register"];
const OPEN_PATHS = ["/", "/how-it-works", "/features", "/built-with"];

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

export default function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const isPublic = PUBLIC_PATHS.includes(pathname);
  const isOpen = OPEN_PATHS.includes(pathname); // anyone, signed in or not

  useEffect(() => {
    if (!getToken()) {
      setReady(true);
      return;
    }
    api
      .me()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    const onLogout = () => setUser(null);
    window.addEventListener("auth:logout", onLogout);
    return () => window.removeEventListener("auth:logout", onLogout);
  }, []);

  useEffect(() => {
    if (!ready || isOpen) return;
    if (!user && !isPublic) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    if (user && isPublic) router.replace("/app");
  }, [ready, user, isPublic, isOpen, pathname, router]);

  const login = useCallback(async (email: string, password: string) => {
    const s = await api.login(email, password);
    setToken(s.token);
    setUser(s.user);
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    const s = await api.register(name, email, password);
    setToken(s.token);
    setUser(s.user);
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    router.replace("/login");
  }, [router]);

  // The landing page renders before the session check, so it paints immediately.
  const show = isOpen || (ready && (isPublic ? !user : !!user));

  return (
    <AuthContext.Provider value={{ user, ready, login, register, logout }}>
      {show ? children : <div className="boot" aria-busy="true" />}
    </AuthContext.Provider>
  );
}
