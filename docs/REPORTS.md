# Reports

## Stage 1 — Foundation (2026-12-24)

**Done**
- Arabic, right-to-left, mobile-first web app with a plain login and one placeholder screen per role.
- Database with your 5 approved changes: 5 enums, 7 tables, constraints, indexes and seed data (2 lines, 10 stops, 4 vehicles, 1 settings row). DBMS_Description.md is updated.
- Demo login (FR-AUTH-01..04): same trimmed name and role gives the same account, one driver per vehicle, 15-second heartbeat, release after 2 minutes.
- 1-second server loop: reads sim_settings, counts down state_remaining_ms while running, frees silent drivers. No movement.
- Checked: login and role rules, two drivers claiming one vehicle at once, release after silence, pause and x5 speed, 8 invalid database writes rejected, and a browser run of the login flows.

**Files changed**
- Database: `lib/db/src/schema/`, `scripts/src/seed.ts`, `scripts/package.json`, `scripts/tsconfig.json`
- API contract: `lib/api-spec/openapi.yaml` (generated clients in `lib/api-zod` and `lib/api-client-react`)
- Server: `artifacts/api-server/src/` (`app.ts`, `index.ts`, `lib/`, `routes/`)
- Web app: `artifacts/servis-live/` (new)
- Docs: `docs/`, `replit.md`

**How to test**
1. Open the preview, pick راكب, type a name, tap دخول. Refresh: you stay signed in. Tap خروج.
2. Pick سائق, choose a vehicle and sign in. In a private window, pick سائق: that vehicle is not listed.
3. Close the first driver's window without logging out. After about 2 minutes the vehicle is listed again.
4. Sign in as إدارة, then change the address to /driver: you are sent back to /admin.
5. To re-create missing seed rows: `pnpm --filter @workspace/scripts run seed` (existing rows are not reset).

**Known issues**
- Two people using the same name and role share one account. For drivers, logout on one device frees the vehicle for both.
- A driver whose phone stays locked for more than 2 minutes loses the vehicle and returns to login.
- reservations.direction exists, but nothing fills it until booking is built.
- Only the driver role has its own server actions so far; they reject other roles. Passenger and admin actions will need the same check.
- The seed has only been run on the development database. Publishing (not decided) needs seeding and an always-on server for the loop.

**Suggested next step**
- Stage 2: vehicle movement and the live map. Decide first what happens at the end of a line. Proposal: the vehicle flips direction on arrival, and a booking at an end stop takes the departing direction.

## Stage 2 and final stage — 2026-12-24

**Done:** Arabic reference components and login, moving vehicles on Leaflet, five-minute driver timeout, reservations and cancellations, boarding notifications, virtual/GPS checks, driver seat and boarding actions, no-shows and bans, admin controls and metrics, fare reports and virtual reservations.

**Files changed:** `docs/UI_Description.md`, `docs/ui-reference/`, `docs/DBMS_Description.md`, API contract and generated clients, API routes and simulation libraries, web pages, shared components, styling and dependencies. No schema changes.

**Checks:** Type checks and web build passed. API sessions verified movement, booking conflicts, cancellation, codes, near/far checks, permission fallback, driver and automatic boarding, seat changes and admin settings. Demo tests appear in today's totals.

**How to test:** Keep ×1 and virtual location. On phone A sign in as سائق and choose a vehicle. On phone B sign in as راكب and book that vehicle two stops ahead. Tap أنا بالموقف, tap the stop on the map and press أنا هنا. At arrival match the code and press صعد on phone A.

**Known issues and choices:** No browser or physical-device verification this stage. HTML was used because reference PNGs were not supplied. Fares stay unset until entered by admin. Reset cancels active bookings, restores starting vehicles and retains history and driver assignments. Batches respect free capacity. Demo login is not secure authentication.

**Suggested next step:** Rehearse the two-phone demo, including network and GPS permissions.

## مسار — Line filters and admin actions

**Done:** Passenger line selection now filters routes, stops and vehicles, persists per passenger for the tab session and follows an active booking. Admin line tabs and legend scope the map, KPIs, busiest stops, bookings, fares and suspended passengers. Vehicle details include the driver, seats, direction, next stop, ETA and active bookings. Admins can withdraw/restore vehicles, release drivers, filter and cancel bookings and lift suspensions. Changes prompt for confirmation and show feedback. No database schema changes.

**Files changed:** Passenger and admin pages; LiveMap, AdminVehicle, VehicleCard and SegmentedControl; filter helpers; admin, service and simulation logic; auth, actions and live routes; OpenAPI spec and generated clients; this report.

**How to test:** Switch passenger lines and reload. Book, then select the same line in the admin legend and compare the map, counts and tables. Select the vehicle, cancel a booking under نشط and check free seats. Rebook, withdraw the vehicle, verify cancellation and disappearance, then restore it. Release a driver and lift a test passenger’s suspension, then rebook.

**Known issues:** Filters scope displayed data; simulation controls remain global. Suspensions are assigned to the latest no-show line. Withdrawing also releases the driver. API sessions verified the actions including rebooking after unban. Type checks, web build and mocked map transitions passed. Signed-in browser layout was not verified. Test bookings are included in today's figures.
