# SPEC 01 — MVP visual de Arcade Vault

> **Estado:** Implementado
> **Depende de:** —
> **Fecha:** 2026-11-27
> **Objetivo:** Implementar en Next.js las cinco pantallas de `references/templates/` (Biblioteca, Detalle, Reproductor, Acceso y Salón de la Fama) con datos mock y sesión simulada, sin ningún juego real.

## Por qué existe esta spec

La plantilla de referencia es un prototipo React 18 en un solo HTML, con navegación por hash y Babel en el navegador.
Hay que trasladarlo al App Router de Next 16 sin perder el aspecto visual.

Al revisar la referencia aparecieron dos cosas que condicionan el trabajo:

- **Los nombres de archivo están cruzados.** El contenido real de cada archivo es:

  | Archivo | Contenido real |
  | --- | --- |
  | `Arcade Vault.html` | `biblioteca.jsx` |
  | `app.jsx` | el HTML |
  | `auth.jsx` | `nav.jsx` |
  | `biblioteca.jsx` | `data.jsx` |
  | `data.jsx` | `styles.css` |
  | `detalle.jsx` | `auth.jsx` |
  | `nav.jsx` | `app.jsx` |
  | `salon.jsx` | `reproductor.jsx` |
  | `styles.css` | `salon.jsx` |

- **Falta el componente `GameDetail`.** De la pantalla de Detalle solo existen sus estilos en el CSS (`.av-detail`, `.detail-*`, `.stat-strip`, `.leaderboard`, `.lb-row`), así que se reconstruye a partir de ellos.

## Alcance

**Entra:**

- **Layout global** (`app/layout.tsx`, ya existe). Se le añaden la navbar, el `<main className="av-main">` y el footer `© 2026 ARCADE VAULT · HECHO CON PIXELES Y NEÓN · v2.6.0`.
- **Navbar** (`components/nav.tsx`):
  - Logo, enlaces Biblioteca y Salón de la Fama con estado activo, y contador fijo `CRÉDITOS · 03`.
  - Botón `Iniciar Sesión`, o `NOMBRE ▾` cuando hay sesión. Este botón cierra sesión al hacer clic.
  - Menú lateral móvil (hamburguesa) por debajo de 840px.
- **Biblioteca** en `/`:
  - Hero con `ARCADE VAULT` parpadeante y la línea `INSERTA UNA MONEDA PARA JUGAR _`.
  - Buscador por nombre y chips de categoría (`TODOS`, `ARCADE`, `PUZZLE`, `SHOOTER`, `VERSUS`).
  - Grid de `GameCard` con inclinación 3D al pasar el ratón.
  - Estado vacío `NO HAY RESULTADOS`.
- **Detalle** en `/juegos/[id]`, reconstruido desde el CSS:
  - Portada 16:10 con la clase `cover-*` del juego.
  - Título, tags (categoría y `1 JUGADOR`) y descripción larga.
  - `stat-strip` con tres celdas: Mejor puntuación, Partidas y Categoría.
  - Botones `JUGAR` (lleva a `/juegos/[id]/jugar`) y `VOLVER` (lleva a `/`).
  - Tabla `.leaderboard` con el `TOP 10` generado por `seededScores`. Las tres primeras filas usan las clases `top1`, `top2` y `top3`.
  - Si el id no existe, `notFound()`.
- **Reproductor** en `/juegos/[id]/jugar`. Es una simulación visual idéntica a la plantilla:
  - HUD con jugador, puntuación que sube sola cada 220 ms, vidas y nivel.
  - Botones `PAUSA`/`REANUDAR`, `FIN` y `SALIR`.
  - Pantalla CRT con la arena animada en CSS.
  - Modal `FIN DEL JUEGO` con campo de iniciales y botón `GUARDAR PUNTUACIÓN`, que guarda en `av_scores`. Botones `JUGAR DE NUEVO` y `VOLVER AL VAULT`.
  - Si el id no existe, `notFound()`.
- **Acceso** en `/login`:
  - Pestañas `INICIAR SESIÓN` y `CREAR CUENTA`. El campo de correo solo aparece en `CREAR CUENTA`.
  - Al enviar el formulario se guarda el usuario mock y se redirige a `/`.
  - Botón `JUGAR COMO INVITADO` y botones sociales decorativos (Google y GitHub, sin acción).
- **Salón de la Fama** en `/salon`:
  - Chips con un juego cada uno.
  - Podio 2-1-3 y tabla de 12 filas generada con `seededScores`.
  - Si hay sesión, fila `▸ TU MEJOR MARCA EN <JUEGO>` con la mejor puntuación real de `av_scores` para ese juego. Si no hay ninguna, muestra `SIN MARCA`.
  - Botón `VOLVER A LA BIBLIOTECA`.
- **404 retro** (`app/not-found.tsx`) con los estilos del tema.
- **Sesión mock** en cliente con `localStorage`, para el usuario y las puntuaciones.

**Fuera de alcance (para futuras specs):**

- Cualquier juego jugable: lógica, controles, canvas o motor.
- Autenticación real, backend, base de datos o validación de credenciales.
- OAuth real con Google o GitHub.
- Leaderboards reales compartidos entre usuarios. Las tablas siguen siendo mock con `seededScores`.
- Sistema de créditos o monedas funcional. El contador es estático.
- Menú desplegable de cuenta y página de perfil.
- Tests automatizados (todavía no hay test runner).
- Panel de "tweaks" (las clases `.tw-*` del CSS no se usan).

## Modelo de datos

```ts
// lib/games.ts
export type GameCategory = "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";
export type GameColor = "cyan" | "magenta" | "yellow" | "green";

export interface Game {
  id: string;          // slug, p. ej. "bloque-buster"
  title: string;
  short: string;
  long: string;
  cat: GameCategory;
  cover: `cover-${string}`; // clase CSS de portada definida en globals.css
  color: GameColor;
  best: number;
  plays: string;       // "12.4K"
}

export const GAMES: Game[];                 // los 8 juegos de la plantilla, mismo contenido
export const CATS: readonly ["TODOS", ...GameCategory[]];
export function getGame(id: string): Game | undefined;
```

```ts
// lib/scores.ts
export interface ScoreRow { rank: number; name: string; score: number; date: string } // date "DD/MM/2026"
export const PLAYERS: string[];             // los 18 nombres de la plantilla
export function seededScores(seed: number, count?: number): ScoreRow[]; // mismo algoritmo LCG que la plantilla
```

```ts
// lib/session.ts — solo en cliente
export interface SessionUser { name: string }   // mayúsculas, máx. 10 caracteres, "PLAYER1" por defecto
export interface SavedScore { game: string; score: number; name: string; at: number } // at = Date.now()

// Claves de localStorage (las mismas que la plantilla):
// "av_user"   → SessionUser | null
// "av_scores" → SavedScore[]
```

Convenciones:

- Los números se formatean con `toLocaleString("es-ES")`.
- La semilla del Salón es la de la plantilla: `tab.length * 23 + 7` con 12 filas.
- La semilla del Detalle es `id.length * 31 + 3` con 10 filas, para que no coincida con la del Salón.
- Todos los textos de la UI van en español y en mayúsculas, como en la referencia.

## Plan de implementación

1. **Datos mock.** Crear `lib/games.ts` y `lib/scores.ts` con los tipos y datos de arriba, portados desde el `biblioteca.jsx` real (que contiene `data.jsx`). No cambia nada visible todavía, pero `next build` compila.
2. **Sesión mock.** Crear `lib/session.ts` con los helpers de lectura y escritura de `av_user` y `av_scores`, todos dentro de try/catch.
   - Crear `components/session-provider.tsx` (`"use client"`) con un contexto que expone `user`, `login(name)`, `logout()` y `saveScore(entry)`.
   - El provider lee `localStorage` después de montar el componente, para no provocar errores de hidratación.
3. **Estructura global.** Crear `components/nav.tsx` (`"use client"`, usa `usePathname` para el enlace activo) y `components/footer.tsx`.
   - Envolver `children` en `app/layout.tsx` con el provider, la navbar, `<main className="av-main">` y el footer.
   - Prueba manual: la navbar es visible y el menú hamburguesa funciona a 375px.
4. **Biblioteca.** Crear `components/game-card.tsx` (`"use client"`, con inclinación al mover el ratón) y `components/library.tsx` (`"use client"`, con búsqueda y chips).
   - Reemplazar `app/page.tsx` del scaffold por la Biblioteca.
   - Prueba manual: buscar `zzz` muestra `NO HAY RESULTADOS`.
5. **Detalle.** Crear `app/juegos/[id]/page.tsx` con `PageProps<"/juegos/[id]">`. `params` se espera con `await`.
   - Añadir `generateStaticParams` a partir de `GAMES` y llamar a `notFound()` si el id no existe.
   - Crear `components/leaderboard.tsx`.
   - Antes de escribir, consultar en `node_modules/next/dist/docs/` cómo interactúan `params` y Cache Components.
6. **404.** Crear `app/not-found.tsx` con estilo retro y un botón para volver a la Biblioteca. Prueba manual: `/juegos/no-existe` muestra el 404.
7. **Reproductor.** Crear `app/juegos/[id]/jugar/page.tsx` (servidor: valida el id y llama a `notFound()`) y `components/game-player.tsx` (`"use client"`).
   - `game-player.tsx` lleva la simulación, el HUD, el CRT y el modal, y guarda con `saveScore`.
8. **Acceso.** Crear `app/login/page.tsx` y `components/auth-form.tsx` (`"use client"`).
   - Al enviar se llama a `login()` y después a `router.push("/")`.
   - `JUGAR COMO INVITADO` llama a `logout()` y luego a `router.push("/")`.
9. **Salón de la Fama.** Crear `app/salon/page.tsx` y `components/hall-of-fame.tsx` (`"use client"`), con chips, podio, tabla y la fila `TU MEJOR MARCA` calculada desde `av_scores`.
   - El rango de esa fila es la posición que ocuparía la puntuación entre las 12 filas mock, más uno.
10. **Limpieza.** Borrar los SVG del scaffold que ya no se usan en `public/` (`next.svg`, `vercel.svg`, etc.). Revisar que no quedan estilos inline que tengan equivalente en Tailwind.

## Criterios de aceptación

- [x] `npm run build` termina sin errores de TypeScript ni de lint.
- [x] `npm run dev` arranca, y ninguna de las cinco rutas deja errores ni avisos de hidratación en la consola del navegador.
- [x] `/` muestra las 8 tarjetas de juego con su portada CSS, la mejor puntuación y el botón `JUGAR`.
- [x] Al escribir `cai` en el buscador solo queda `CAÍDA`.
- [x] Al pulsar el chip `SHOOTER` solo quedan `INVASORES` y `ROCAS`.
- [x] Si un filtro no deja ningún juego, aparece `NO HAY RESULTADOS`.
- [x] Al hacer clic en una tarjeta se navega a `/juegos/<id>`, que muestra portada, tags, descripción larga, `stat-strip` y un TOP 10.
- [x] `/juegos/no-existe` y `/juegos/no-existe/jugar` muestran el 404 retro.
- [x] En `/juegos/<id>/jugar` la puntuación sube sola. `PAUSA` la detiene y `REANUDAR` la reanuda.
- [x] `FIN` abre el modal `FIN DEL JUEGO`. `GUARDAR PUNTUACIÓN` añade una entrada a `av_scores` y muestra `▸ PUNTUACIÓN GUARDADA_`.
- [x] `JUGAR DE NUEVO` pone a cero la puntuación, las vidas (3) y el nivel (01).
- [x] En `/login`, la pestaña `CREAR CUENTA` muestra el campo de correo y la pestaña `INICIAR SESIÓN` lo oculta.
- [x] Al enviar el formulario con el usuario `kai` se navega a `/` y la navbar muestra `KAI ▾`.
- [x] Al recargar la página, la navbar sigue mostrando `KAI ▾`.
- [x] Al hacer clic en `KAI ▾` se cierra la sesión, la navbar vuelve a mostrar `Iniciar Sesión` y `av_user` desaparece de localStorage.
- [x] `/salon` muestra el podio con el puesto 01 en el centro y 12 filas en la tabla. Al cambiar de chip cambian los datos.
- [x] Con sesión iniciada y una puntuación guardada para `BLOQUE BUSTER`, `/salon` muestra esa puntuación en la fila `TU MEJOR MARCA EN BLOQUE BUSTER`.
- [x] Con sesión iniciada y sin puntuación guardada para el juego elegido, esa fila muestra `SIN MARCA`.
- [x] Sin sesión, la fila `TU MEJOR MARCA` no aparece.
- [x] El enlace activo de la navbar está resaltado en `/`, `/juegos/*` (Biblioteca) y `/salon`.
- [x] A 375px de ancho no hay scroll horizontal, la navbar muestra la hamburguesa y el podio se apila en una columna.
- [x] Ninguna ruta contiene la lógica de un juego real.

## Decisiones

- **Sí:** rutas reales del App Router (`/`, `/juegos/[id]`, `/juegos/[id]/jugar`, `/login`, `/salon`). Las URLs se pueden compartir y se aprovecha el router.
- **No:** SPA con estado de ruta en hash como la plantilla. Desperdicia el router y rompe el botón "atrás".
- **Sí:** reconstruir el Detalle a partir de su CSS. El componente original no está en las referencias.
- **Sí:** el Reproductor es una simulación visual con una puntuación aleatoria, igual que la plantilla. Así el flujo completo se puede navegar sin implementar juegos.
- **No:** pantalla "PRÓXIMAMENTE" ni dejar el Reproductor fuera. Se perdería el modal de guardar puntuación, que alimenta el Salón.
- **Sí:** sesión y puntuaciones mock en `localStorage` con las claves `av_user` y `av_scores` de la plantilla. Es suficiente para un MVP visual.
- **No:** guardar solo en memoria. Se perdería la sesión al recargar.
- **No:** backend o autenticación real. Irán en specs propias.
- **Sí:** reutilizar las clases ya portadas en `app/globals.css`. Así se ve idéntico a la referencia, y Tailwind solo se usa para layout y para sustituir los estilos inline.
- **No:** reescribirlo todo en Tailwind. Es más trabajo y es fácil que el resultado no quede igual.
- **Sí:** `lib/` y `components/` en la raíz con el alias `@/*`, y tipos TypeScript para `Game`, `ScoreRow` y `SessionUser`.
- **Sí:** la fila `TU MEJOR MARCA` usa la mejor puntuación real de `av_scores`. Así el Reproductor y el Salón quedan conectados de verdad.
- **No:** el valor inventado de la plantilla, porque es incoherente con lo que el usuario ha guardado.
- **Sí:** `notFound()` para ids inexistentes, más un `app/not-found.tsx` con estilo retro.
- **Sí:** el botón `NOMBRE ▾` cierra la sesión directamente, igual que la plantilla.
- **No:** menú desplegable de cuenta. Es UI extra que la referencia no tiene.
- **Sí:** las páginas son componentes de servidor y la interactividad va en componentes cliente hoja (`"use client"`). Así se respeta el modelo de Cache Components.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Errores de hidratación por leer `localStorage` durante el render. | El provider de sesión arranca con `user = null` y lee `localStorage` después de montar. |
| `localStorage` está bloqueado (modo privado o datos del sitio borrados). | Todas las lecturas y escrituras van en try/catch. La app sigue funcionando sin persistir. |
| Con Cache Components, `params` y las rutas dinámicas pueden fallar o avisar si se usan como en versiones anteriores de Next. | Consultar `node_modules/next/dist/docs/01-app/` antes del paso 5. Usar `generateStaticParams` y esperar `params` con `await`. |
| Valores aleatorios (`Math.random`) en el render del servidor. | La simulación aleatoria solo vive en `game-player.tsx`, dentro de `useEffect`. `seededScores` es determinista. |
| Los nombres cruzados de las plantillas confunden en futuras consultas. | La tabla del principio de esta spec indica qué contiene cada archivo. |

## Qué **no** entra en esta spec

- Juegos jugables de cualquier tipo.
- Autenticación real, OAuth o backend.
- Leaderboards reales entre usuarios.
- Créditos o monedas funcionales.
- Menú de cuenta o perfil.
- Tests automatizados.

Cada uno de estos, si llega, irá en su propia spec.
