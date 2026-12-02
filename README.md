## Arcade Vault

Es una plataforma para jugar online y competir por la mayor cantidad de puntos.

## Usa Spec Driven Design

Basado en /spec y /spec-impl

Siguiendo las buenas practicas recomendadas aquí:
https://github.com/Klerith/fernando-skills

## Skills usadas

```bash
npx skills@latest add Klerith/fernando-skills
```
## Commands

```bash
npm run dev     # dev server (Turbopack)
npm run build   # production build (also type-checks)
npm run start   # serve production build
npm run lint    # ESLint 9 flat config (eslint-config-next core-web-vitals + typescript)
npx tsc --noEmit  # type-check only
```

## Supabase

La app se conecta a Supabase con las variables de `.env.local` (ignorado por git).

1. Copia la plantilla:

   ```bash
   cp .env.example .env.local
   ```

2. Rellena los valores con los de tu proyecto (panel de Supabase → *Project Settings → API Keys*, o el MCP de Supabase con `get_project_url` y `get_publishable_keys`):

   ```bash
   NEXT_PUBLIC_SUPABASE_URL=https://<tu-proyecto>.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```

   Usa solo la **publishable key**. La secret key nunca debe llevar el prefijo `NEXT_PUBLIC_`.

3. Reinicia `npm run dev`. Las variables `NEXT_PUBLIC_*` se incrustan al compilar, así que cualquier cambio en `.env.local` necesita reiniciar el servidor (o volver a compilar).

4. Abre [`/estado`](http://localhost:3000/estado) para comprobar la conexión con la API REST y con Auth. Esta página solo existe en desarrollo; en producción devuelve 404.