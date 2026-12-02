import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "./database.types";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./env";

/**
 * Cliente de Supabase público y sin cookies, para lecturas de datos públicos
 * en el servidor. Es seguro dentro de funciones `"use cache"`, donde
 * `cookies()` no está permitido. Usa solo la publishable key: lo que puede
 * leer lo decide RLS.
 */
export function createPublicClient(): SupabaseClient<Database> {
  return createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      // La caché la gestiona "use cache" + cacheTag en lib/data/. Sin esto, Next
      // guarda además cada fetch en su caché de datos (.next/cache/fetch-cache),
      // que sobrevive entre builds y sirve respuestas viejas al recompilar.
      fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
    },
  });
}
