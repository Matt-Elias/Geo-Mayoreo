<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Geo-Mayoreo

## Current state
- Next.js 16 (App Router, TypeScript, Tailwind v4, Turbopack) scaffold in `src/`. Fase 0 (auth + DB schema) and Fase 1 (MapLibre map with pins from `places`) done; CRUD/filters are Fase 2+.
- Map lives in `src/components/places-map.tsx` (client-only, loaded via `places-map-dynamic.tsx` with `ssr: false`); MapLibre CSS is imported in `src/app/layout.tsx`. Uses OSM raster tiles and HTML markers (no symbol layers, so no glyphs needed). Popups are built with DOM `textContent` (no `setHTML`) to avoid XSS.
- MapLibre GL JS is v6 under Next 16 Turbopack: its worker fails unless served from `public/vendor/maplibre-gl/` (copied from `node_modules` by `scripts/copy-maplibre-worker.mjs` on postinstall/predev/prebuild, gitignored) and pointed to with `setWorkerUrl()` at module scope in `places-map.tsx`. Don't remove that or the `vendor/` exclusion in `src/proxy.ts`. Missing worker produces `Worker failed to load` / blank or basemap-only map.
- `supabase/seed/phase1_test_places.sql` inserts 3 sample places for the first `auth.users` row; optional for manual map testing.
- `PROYECTO_MAYOREO_CDMX.md` is the product spec (Spanish). The UI/content is in Spanish.
- `supabase/migrations/0001_init.sql` is the source of truth for DB schema; apply it in the Supabase SQL Editor. Tables: `categories` (global, seeded), `places` (per-user, RLS by `auth.uid() = user_id`).

## Commands
- `npm run dev` / `npm run build` / `npm run lint` / `npm run typecheck` (`tsc --noEmit`).
- Verify before finishing: `npm run lint && npm run typecheck && npm run build`.
- Env: copy `.env.example` to `.env.local` and fill `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` (only `anon` key; never `service_role` in client/env).

## Architecture / conventions
- Supabase SSR clients live in `src/lib/supabase/` (`client.ts` browser, `server.ts` server components/actions/route handlers, `proxy.ts` session refresh). Never share a server client across requests.
- Next 16 uses `src/proxy.ts` (not `middleware.ts`) for auth redirects/session refresh; it is a no-op when Supabase env vars are absent.
- Auth is email/password with recovery via `/forgot-password` -> `/auth/confirm` -> `/reset-password`; single admin user created in the Supabase dashboard (public signups should stay disabled). Server actions live in `src/lib/auth/actions.ts`.
- `next.config.ts` has `cacheComponents: true`; dynamic server APIs need Suspense/`connection()` or client components. Pages avoid server `cookies()` at render time.
- `AGENTS.md` contains Next.js generated blocks at the top; keep them intact and append repo notes below.

## Git / DevOps conventions
- Branches: `main` (default, stable), `develop` (integration, daily base), `test` (QA/staging), `prod` (production deploy). Feature work branches from `develop`; promotions: `develop` -> `test` -> `prod`, then sync `main` with `prod`. Don't work directly on `main`/`test`/`prod`.
- Commits follow Conventional Commits (`feat(scope): ...`, `fix(scope): ...`, `docs: ...`, `chore: ...`), imperative, one logical change per commit.
- Run `npm run lint && npm run typecheck && npm run build` before committing. Never commit `.env.local`.

## Confirmed design decisions (don't change without asking)
- Use **Serwist** (`@serwist/next` or `@serwist/turbopack`) for PWA/offline, not `next-pwa` (unmaintained).
- `google_maps_url` is stored/opened as-is as a shortcut. Do not scrape/parse it; no Google Places API in v1.
- Offline flow: local IndexedDB record `status: 'pendiente'` -> Background Sync when online -> purge local after sync; `navigator.onLine` fallback for Safari/iOS. Store photo blobs in IndexedDB if uploaded offline.
- Primary device is Android Chrome; iOS is fallback-only.
- Nominatim public API: ~1 req/sec max, search on submit not per keystroke, cache results, identifiable User-Agent.
- Categories are global (single-user app); don't add per-user category ownership unless asked.
