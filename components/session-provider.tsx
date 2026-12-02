"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { clearUser, normalizeName, readUser, writeUser, type SessionUser } from "@/lib/session";

interface SessionContextValue {
  user: SessionUser | null;
  login: (name: string) => void;
  logout: () => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  // Arranca en null (igual que el render del servidor) y lee localStorage tras montar,
  // para no provocar errores de hidratación.
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza con localStorage tras montar
    setUser(readUser());
  }, []);

  const login = useCallback((name: string) => {
    const next = { name: normalizeName(name) };
    writeUser(next);
    setUser(next);
  }, []);

  const logout = useCallback(() => {
    clearUser();
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, login, logout }), [user, login, logout]);

  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession debe usarse dentro de <SessionProvider>");
  return ctx;
}
