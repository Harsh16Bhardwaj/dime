# DIME

Play online: **https://dime-kappa.vercel.app/** · [Latest guide](docs/RELEASE_0.12.md) · [Hosting](docs/DEPLOYMENT.md) · [Demo](docs/DEMO.md) · [Validation](docs/measurements/release-0.11-public.json)

A full-window 3D spinning-top game with a modular workshop, eight stadiums, persistent accounts, a credit economy and server-run duels.

Narration: [read the script](docs/NARRATION.txt) or open [the hosted copy](https://dime-kappa.vercel.app/demo/narration.txt).

## Toggle Wars demo

Open **[Lab](https://dime-kappa.vercel.app/#lab)** for the native Flagsmith experiment and isolated shop demo. The primary evidence uses 360 explicitly synthetic visits, successful game receipts, SDK exposure/conversion events and provider-computed results. It is not a human preference study. See [submission](docs/SUBMISSION.md), [three-minute demo](docs/DEMO_SUBMISSION.md) and [evidence](docs/EVIDENCE.md). Operator controls require a separate privately supplied account.

## Run locally

Install Node.js 22.12+ and run `npm ci`. Configure `DATABASE_URL` in the ignored `.env.server` (this computer is already configured). Keep the public Flagsmith client environment ID in `.env.local`; never put database credentials or management tokens in Vite variables.

Double-click **Start-DIME.cmd**, or run `npm run dev:game`. This starts the account/match server on 127.0.0.1:5184 and Vite on port 5183. Open **http://127.0.0.1:5183/**. Use that same origin consistently. For another device on the same trusted network, use the host computer's LAN address with port 5183. Windows Firewall must allow that port. Use the public Vercel link above for Internet play; localhost is only the local development instance.

For development in separate terminals: `npm run server` and `npm run dev`. The latter binds only to localhost. Do not launch a second copy while those ports are occupied.

## Play and progress

- **Practice**: local CPU duel, no account or rewards. **Sandbox**: local four-top practice. **Offline**: signed-in CPU duel with server-persisted results. **Online**: server matchmaking against another signed-in player in the same stadium. Friend invitations create private 1v1 duels.
- WASD/arrows or joystick to steer, Shift to dash, Q to brace, Space to use the core power. Heat rises from movement, impacts and powers; recovery costs and finite core reserves use the same rules offline and online.
- Each new account gets exactly three complete blades and enough credits for one additional basic blade. Flagsmith assigns one of three starting rosters and either 700 credits/base prices or 770 credits/approximately 10% higher purchase prices. The assignment is stored at signup and remains fixed.
- Market sells whole blades and individual parts. Buying a partly owned blade charges only for missing parts. Owned upgrades survive the purchase. Workshop arrows select owned equipment only; **Save** commits the equipped build to PostgreSQL.
- A completed server duel pays **90 credits for a win, 60 for a loss or draw**. Completing it gives **20 Forge XP plus 10 for a win**. Forfeits/disconnects pay zero credits and zero Forge XP; wins/losses still count. Practice earns neither. These are fictional game credits, with no real-money purchase or withdrawal.
- Spend credits on additional parts, complete blades, independent supported-stat upgrades and core mastery. Forge levels gate upgrade/mastery ceilings. VECTOR and BULWARK cost more; mixed builds still have the existing assembly budget.
- Open your account for win/loss totals, Forge progress and a paginated wallet ledger. **Results** shows saved CPU/online duels. Guest browser saves remain separate; signing up does not import editable guest credits or wins.

## Architecture and experiments

Browser → same-origin HTTP/WebSocket API → PostgreSQL (`dime` schema). One server runs each 60 Hz 3D physics world and publishes snapshots. Clients submit bounded steering/actions, never outcomes or rewards. Passwords use salted scrypt; opaque sessions use HttpOnly SameSite cookies and hashed database tokens. Purchases serialize through row locks and idempotent operation receipts. See [the three-sprint implementation](docs/ONLINE_ROADMAP.md).

Live market flags are `market_roster_v2` (balanced/assault/endurance) and `market_economy_v2` (standard/premium) in the existing DIME Flagsmith project. Unavailable/invalid remote values use explicitly tagged fallback assignments. Ads remain off. `npm run market:report` prints cohort counts, exposure, buyers, purchases, spend and completed duels from PostgreSQL without player names/emails. Preview, fallback and live groups remain separate. The premium condition changes grant and prices together, so its result measures that combined treatment, not either variable independently. No significance or real-player preference findings are claimed.

## Checks

```
npm run typecheck
npm run lint
npm test
npm run build
npm run test:server
node --env-file=.env.server node_modules/@playwright/test/cli.js test browser-tests/online.spec.ts
npm run market:report
```

The integration/browser tests create clearly named temporary test accounts and delete only their exact account IDs and dependent records. They require the running local API and an explicitly configured database. The historical browser suites predate the account/market redesign and need fixture migration; the new online suite covers the current flow. Live Flagsmith UUID probes are synthetic traffic, not player study results. Evidence is under `docs/measurements/`.

## Deployment limits

The public deployment uses Vercel HTTP/WebSocket functions and one continuously running, leased match worker. Rooms, queue and invitation state are in memory; restarting the API interrupts unfinished matches without rewards. It is not a distributed match service. HTTPS/WSS and Secure cookies are configured in production. Database backups, email verification/password recovery, operational monitoring and large-player load validation remain release work. Human balance acceptance is not implied. Large Three/Rapier bundle warnings remain.

Historical physics/art specifications and test evidence are retained in `docs/`, `design/` and `public/models/`. The older browser-local experiment/ad system is still available in Settings for historical previews; the PostgreSQL report is the source for the new account-based market experiment.
