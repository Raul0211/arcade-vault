import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./env";

/**
 * Cliente de Supabase para componentes cliente ("use client").
 * En el navegador `createBrowserClient` reutiliza una única instancia,
 * así que se puede llamar en cada render sin crear clientes nuevos.
 */
export function createClient(): SupabaseClient {
  return createBrowserClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
}
