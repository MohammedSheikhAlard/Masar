# مسار

Arabic RTL, mobile-first simulation of Damascus microbus tracking and seat booking (passenger, driver, admin).

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/scripts run seed` — insert missing seed rows (idempotent)
- Required env: `DATABASE_URL`, `SESSION_SECRET`

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- Requirements: `docs/SRS.md`, `docs/MVP_Description.md`; database design: `docs/DBMS_Description.md`; stage reports: `docs/REPORTS.md`
- Schema: `lib/db/src/schema/`; API contract: `lib/api-spec/openapi.yaml`
- Web: `artifacts/servis-live/`; simulation loop: `artifacts/api-server/src/lib/simulation.ts`

## Architecture decisions

- Demo login only (signed cookie, no passwords), as the SRS requires.
- The simulation runs in the API server process, so publishing would need an always-on server.

## Product

Stage 1: login by role, driver vehicle claim, placeholder screens.

## User preferences

- No git commands and no GitHub pushes; the team handles version control.
- Do not change the database schema without approval.
- Do not design screens: the team will send UI_Description.md and reference files in the UI stage.
- End each stage with a short report appended to `docs/REPORTS.md` and shown in chat.

## Gotchas

- Writes from another site are refused (`Sec-Fetch-Site`), because the session cookie is SameSite=None for the preview iframe.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
