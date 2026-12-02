// Formateo compartido entre servidor y navegador (sin dependencias de Next ni Supabase).

export const pad2 = (n: number) => String(n).padStart(2, "0");

/** `created_at` (ISO) → "DD/MM/AAAA" en UTC, igual en servidor y navegador. */
export function formatScoreDate(iso: string): string {
  const d = new Date(iso);
  return `${pad2(d.getUTCDate())}/${pad2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
}
