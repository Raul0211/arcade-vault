// Sesión mock en localStorage — solo se usa en cliente.

export interface SessionUser {
  /** Mayúsculas, máx. 10 caracteres, "PLAYER1" por defecto */
  name: string;
}

export interface SavedScore {
  game: string;
  score: number;
  name: string;
  /** Date.now() en el momento de guardar */
  at: number;
}

const USER_KEY = "av_user";
const SCORES_KEY = "av_scores";

export const DEFAULT_PLAYER = "PLAYER1";

/** Normaliza un nombre de jugador: mayúsculas, máx. 10 caracteres. */
export function normalizeName(name: string): string {
  return (name.trim() || DEFAULT_PLAYER).toUpperCase().slice(0, 10);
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

export function readScores(): SavedScore[] {
  try {
    const raw = JSON.parse(localStorage.getItem(SCORES_KEY) || "[]");
    return Array.isArray(raw) ? (raw as SavedScore[]) : [];
  } catch {
    return [];
  }
}

export function appendScore(entry: Omit<SavedScore, "at">): void {
  try {
    const all = readScores();
    all.push({ ...entry, at: Date.now() });
    localStorage.setItem(SCORES_KEY, JSON.stringify(all));
  } catch {}
}
