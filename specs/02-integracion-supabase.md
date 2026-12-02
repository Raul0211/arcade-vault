# SPEC 02 — Integración base con Supabase

> **Estado:** Implementado
> **Depende de:** SPEC 01
> **Fecha:** 2026-12-01
> **Objetivo:** Conectar la app de Next.js con el proyecto de Supabase mediante clientes de servidor y navegador reutilizables, y verificar la conexión en una página de diagnóstico solo para desarrollo.

## Por qué existe esta spec

Las próximas funcionalidades (base de datos, autenticación, Realtime y Edge Functions) dependen de Supabase.
Esta spec deja la integración lista y probada, sin cambiar todavía ningún comportamiento visible de la app.
Así, cada spec futura solo añade su parte (tablas, login, suscripciones…) sobre una base común.

El proyecto de Supabase ya existe y el MCP está configurado en `.mcp.json`.
A fecha de esta spec, el esquema `public` no tiene ninguna tabla.

## Alcance

**Entra:**

- Dependencias `@supabase/supabase-js` y `@supabase/ssr`.
- Variables de entorno:
  - `.env.local` (ignorado por git) con los valores reales.
  - `.env.example` (versionado) con los nombres de las variables y sin valores.
  - Excepción `!.env.example` en `.gitignore`, que hoy ignora `.env*`.
- `lib/supabase/env.ts`: lee y valida las variables. Si falta alguna lanza un error con un mensaje claro.
- `lib/supabase/server.ts`: `createClient()` asíncrono para componentes de servidor, Server Actions y Route Handlers, usando `createServerClient` de `@supabase/ssr` y `cookies()` de `next/headers`.
- `lib/supabase/client.ts`: `createClient()` para componentes cliente, usando `createBrowserClient` de `@supabase/ssr`.
- Página de diagnóstico `/estado` (`app/estado/page.tsx`):
  - Solo disponible en desarrollo. En producción llama a `notFound()`.
  - No aparece en la navbar.
  - Comprueba la API REST y Auth sin depender de ninguna tabla.
  - Muestra cada comprobación como `OK` o `ERROR` con el mensaje, con el estilo retro existente.

**Fuera de alcance (para futuras specs):**

- `proxy.ts` para refrescar la cookie de sesión (va en la spec de Auth).
- Autenticación real: login, registro, logout, OAuth y protección de rutas.
- Sustituir la sesión mock de `lib/session.ts` y `av_user` / `av_scores` en localStorage.
- Tablas, migraciones, políticas RLS y datos (juegos, puntuaciones, perfiles).
- Tipos TypeScript generados de la base de datos (`Database`). Se añaden cuando exista la primera tabla.
- Realtime (suscripciones, presencia, broadcast).
- Edge Functions.
- Supabase CLI y stack local con Docker.
- Tests automatizados.

## Modelo de datos

Esta spec no introduce tablas ni estructuras de datos de la app. Solo añade configuración.

```bash
# .env.example (versionado, sin valores)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

```ts
// lib/supabase/env.ts
export const SUPABASE_URL: string;              // de NEXT_PUBLIC_SUPABASE_URL
export const SUPABASE_PUBLISHABLE_KEY: string;  // de NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

// lib/supabase/server.ts
export async function createClient(): Promise<SupabaseClient>; // sin genérico Database por ahora

// lib/supabase/client.ts
export function createClient(): SupabaseClient;
```

```ts
// Resultado interno de cada comprobación en /estado
interface CheckResult {
  name: "API REST" | "AUTH";
  ok: boolean;
  detail: string;   // "OK" o el mensaje de error
  ms: number;       // tiempo de respuesta
}
```

Convenciones:

- Solo se usa la **publishable key**. La `service_role` / secret key no se usa en esta spec y nunca lleva el prefijo `NEXT_PUBLIC_`.
- Los valores de URL y publishable key se obtienen con el MCP de Supabase (`get_project_url` y `get_publishable_keys`).
- Los textos de `/estado` van en español y en mayúsculas, como el resto de la UI.

## Plan de implementación

1. **Dependencias.** Instalar `@supabase/supabase-js` y `@supabase/ssr`. `npm run build` sigue pasando.
2. **Variables de entorno.**
   - Crear `.env.local` con la URL y la publishable key obtenidas mediante el MCP.
   - Crear `.env.example` con las mismas claves y sin valores.
   - Añadir `!.env.example` a `.gitignore` y comprobar con `git status` que `.env.example` aparece y `.env.local` no.
3. **Lectura de entorno.** Crear `lib/supabase/env.ts`, que valida que ambas variables existen y no están vacías.
4. **Cliente de navegador.** Crear `lib/supabase/client.ts` con `createBrowserClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)`.
5. **Cliente de servidor.** Crear `lib/supabase/server.ts` con `createServerClient` y los handlers `getAll` / `setAll` sobre `await cookies()`.
   - `setAll` va dentro de try/catch, porque los componentes de servidor no pueden escribir cookies.
   - Antes de escribirlo, consultar en `node_modules/next/dist/docs/01-app/` cómo afecta `cookies()` a Cache Components (APIs dinámicas y Suspense).
6. **Página de diagnóstico.** Crear `app/estado/page.tsx`:
   - Si `process.env.NODE_ENV === "production"`, llamar a `notFound()`.
   - Comprobación `API REST`: petición `fetch` a una tabla que no existe (`${SUPABASE_URL}/rest/v1/__estado_diagnostico?select=*&limit=0`) con la cabecera `apikey`. OK si la respuesta no es 401 ni un error de red: con una key válida responde 404 y con una inválida, 401.
     - No se usa la raíz `/rest/v1/` porque exige una secret key y responde 401 (`Secret API key required`) incluso con una publishable key válida.
   - Comprobación `AUTH`: `(await createClient()).auth.getClaims()`. Sin sesión debe devolver claims nulos sin error, y eso cuenta como OK.
   - El contenido dinámico va dentro de `<Suspense>` con un fallback retro, para cumplir con Cache Components.
   - Muestra un panel con cada comprobación, su estado (`OK` en verde, `ERROR` en rojo/magenta), el detalle y los ms.
7. **Documentación.** Añadir a `README.md` una sección corta "Supabase" que explique cómo crear `.env.local` a partir de `.env.example`.

## Criterios de aceptación

- [x] `package.json` incluye `@supabase/supabase-js` y `@supabase/ssr` en `dependencies`.
- [x] `npm run build` termina sin errores de TypeScript ni de lint.
- [x] `.env.example` está versionado y contiene `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` sin valores.
- [x] `.env.local` no aparece en `git status`.
- [ ] Ningún archivo versionado contiene la URL del proyecto ni la publishable key.
  - **Incumplido.** La URL de la API y la publishable key solo están en `.env.local`, pero `.mcp.json` (versionado antes de esta spec) contiene el `project_ref` del proyecto en la URL del MCP. Se resolverá en una spec propia.
- [x] Existen `lib/supabase/env.ts`, `lib/supabase/client.ts` y `lib/supabase/server.ts` con las firmas del modelo de datos.
- [x] Con `npm run dev`, `/estado` muestra `API REST · OK` y `AUTH · OK`.
- [x] Si se cambia la publishable key de `.env.local` por un valor inválido y se reinicia `dev`, `/estado` muestra `ERROR` en `API REST` con un mensaje, sin romper la página.
- [x] Si se elimina una variable de `.env.local`, el error indica qué variable falta.
- [x] Con `npm run build && npm run start`, `/estado` muestra el 404 retro.
- [x] `/estado` no aparece en la navbar ni en el menú móvil.
- [x] Las rutas de SPEC 01 (`/`, `/juegos/[id]`, `/juegos/[id]/jugar`, `/login`, `/salon`) funcionan igual que antes y la sesión mock sigue usando localStorage.
- [x] `/estado` no deja errores ni avisos de hidratación en la consola del navegador.

## Decisiones

- **Sí:** esta spec es solo la integración. BD, Auth, Realtime y Edge Functions irán en specs propias. Así cada una se puede revisar y probar por separado.
- **No:** integrar Auth y puntuaciones a la vez. Toca demasiadas áreas para una sola spec.
- **Sí:** `@supabase/ssr` con clientes separados para servidor y navegador. Es el patrón oficial para el App Router y comparte la sesión por cookies.
- **No:** un único cliente de `@supabase/supabase-js` global. No sirve para sesiones en el servidor.
- **No:** `proxy.ts` en esta spec. Sin sesiones reales no hay nada que refrescar; llega con la spec de Auth.
- **Sí:** publishable key (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`). Es el formato actual de claves de Supabase y es segura en el navegador con RLS.
- **No:** la clave `anon` legacy ni la secret key en esta spec.
- **Sí:** `.env.local` + `.env.example` versionado. Documenta qué variables hacen falta sin exponer valores.
- **Sí:** migraciones y generación de tipos mediante el MCP de Supabase en las próximas specs.
- **No:** Supabase CLI con stack local en Docker. Añade complejidad que el curso no necesita ahora.
- **No:** gestionar el esquema a mano desde el panel web. Los cambios no quedarían registrados.
- **No:** tipos `Database` generados en esta spec. Con el esquema vacío no aportan nada; se generan con la primera tabla.
- **Sí:** el diagnóstico comprueba la API REST y Auth sin crear tablas. No deja restos en la base de datos.
- **No:** una tabla de prueba (`app_status`). Obligaría a una migración y RLS solo para verificar.
- **Sí:** `/estado` solo en desarrollo, con `notFound()` en producción. No expone información de infraestructura.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| `cookies()` es una API dinámica y, con Cache Components activado, puede provocar errores de build o de prerender. | Consultar la documentación de Next antes del paso 5. El uso dinámico de `/estado` va dentro de `<Suspense>`. Ninguna página existente usa el cliente de servidor todavía. |
| Las variables `NEXT_PUBLIC_*` se incrustan en el bundle al compilar. | Tras cambiar `.env.local` hay que reiniciar `dev` o volver a compilar. Se indica en el README. |
| Filtrar la secret key en el cliente. | Esta spec no la usa. Ninguna variable secreta lleva el prefijo `NEXT_PUBLIC_`. |
| `.gitignore` ignora `.env*` y `.env.example` no se versionaría. | Excepción `!.env.example` en el paso 2, verificada con `git status`. |
| La API de `@supabase/ssr` o de `auth.getClaims()` cambia respecto a lo conocido. | Consultar la documentación de Supabase (MCP `search_docs`) antes de los pasos 4–6. |

## Qué **no** entra en esta spec

- `proxy.ts` y refresco de sesión.
- Autenticación real y sustitución de la sesión mock.
- Tablas, migraciones, RLS y datos.
- Tipos `Database` generados.
- Realtime.
- Edge Functions.
- Supabase CLI y entorno local con Docker.
- Tests automatizados.
- Sacar el `project_ref` de `.mcp.json` versionado (criterio de aceptación incumplido, va en otra spec).

Cada uno de estos, si llega, irá en su propia spec.
