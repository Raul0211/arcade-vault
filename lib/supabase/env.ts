// Las variables NEXT_PUBLIC_* solo se incrustan en el bundle del navegador
// si se leen de forma literal (process.env.NEXT_PUBLIC_X), nunca con un
// acceso dinámico como process.env[name]. Por eso se leen aquí una a una.

function requireEnv(name: string, value: string | undefined): string {
  if (value === undefined || value.trim() === "") {
    throw new Error(
      `[supabase] Falta la variable de entorno ${name}. ` +
        `Defínela en .env.local (consulta .env.example) y reinicia el servidor.`,
    );
  }
  return value.trim();
}

export const SUPABASE_URL: string = requireEnv(
  "NEXT_PUBLIC_SUPABASE_URL",
  process.env.NEXT_PUBLIC_SUPABASE_URL,
);

export const SUPABASE_PUBLISHABLE_KEY: string = requireEnv(
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
);
