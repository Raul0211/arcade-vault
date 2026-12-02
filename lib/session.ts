// Sesión mock en localStorage — solo se usa en cliente.

export interface SessionUser {
  /** Mayúsculas, máx. 10 caracteres, "PLAYER1" por defecto */
  name: string;
}

const USER_KEY = "av_user";

export const DEFAULT_PLAYER = "PLAYER1";

/** Normaliza un nombre de jugador: mayúsculas, máx. 10 caracteres. */
export function normalizeName(name: string): string {
  return (name.trim() || DEFAULT_PLAYER).toUpperCase().slice(0, 10);
}

/**
 * Nombre tal como se guarda en `scores.player_name`: `normalizeName` y sin los
 * caracteres que no admite el CHECK de la BD. Puede quedar vacío.
 */
export function toScorePlayerName(name: string): string {
  return normalizeName(name).replace(/[^A-Z0-9_ÁÉÍÓÚÑ ]/g, "").trim();
}

export function readUser(): SessionUser | null {
  try {
    const raw = JSON.parse(localStorage.getItem(USER_KEY) || "null");
    return raw && typeof raw.name === "string" ? { name: raw.name } : null;
  } catch {
    return null;
  }
}

export function writeUser(user: SessionUser): void {
  try {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {}
}

export function clearUser(): void {
  try {
    localStorage.removeItem(USER_KEY);
  } catch {}
}
