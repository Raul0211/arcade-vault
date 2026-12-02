import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

import type { Database } from "./database.types";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./env";

/**
 * Cliente de Supabase para componentes de servidor, Server Actions y
 * Route Handlers. Crea un cliente nuevo en cada llamada: nunca lo
 * compartas entre peticiones.
 *
 * Con Cache Components, `cookies()` es una API de petición:
 * - Úsalo dentro de un límite `<Suspense>` para no bloquear el prerender.
 * - No lo llames dentro de una función `"use cache"` (lanza un error).
 */
export async function createClient(): Promise<SupabaseClient<Database>> {
  const cookieStore = await cookies();

  return createServerClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Los componentes de servidor no pueden escribir cookies.
          // Se puede ignorar mientras el refresco de sesión se haga en
          // proxy.ts (llegará con la spec de Auth).
        }
      },
    },
  });
}
