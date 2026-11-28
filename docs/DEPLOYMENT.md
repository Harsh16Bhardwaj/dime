# Deployment

Production: https://dime-kappa.vercel.app/
Private GitHub repository: https://github.com/Harsh16Bhardwaj/dime
Vercel project: DIME, under the existing personal project scope.

## Components

- Vite builds the public 3D frontend into `dist`.
- `scripts/build-server.mjs` bundles relative TypeScript imports into a Node ESM module. `api/server.mjs` exports the HTTP/WebSocket server to Vercel.
- One Vercel match daemon (`Dockerfile.worker`, Cleveland region) runs the authoritative 60 Hz simulation. API/WebSocket instances communicate with it through namespaced PostgreSQL mailboxes. Match inputs are bounded and transient snapshots are coalesced. This avoids relying on two players reaching the same serverless instance.
- PostgreSQL row-locked purchases, receipts, match settlement and persisted account state use the existing Neon database. Only the `dime` schema is managed by this project.
- The match worker has a renewing host lease. Graceful deployment drains matches before releasing it; a crashed host closes interrupted sessions without minting rewards. Room state is memory-resident in the worker and does not survive a host restart.

Runtime source: `server/cloud-gateway.ts`, `server/cloud-worker.ts`, `server/matches.ts`, `server/lobbies.ts`, `server/store.ts`.

## Secrets and environment

`DATABASE_URL` is a sensitive Vercel server environment variable. `FLAGSMITH_ENVIRONMENT_ID` is available to the server and the public SDK environment ID is supplied through `VITE_FLAGSMITH_ENVIRONMENT_ID`. Production uses `DIME_SECURE_COOKIE=true` and the `production` realtime namespace. Database credentials, CLI authentication, local environment files, test scratch data and `.vercel` state are excluded from Git and the deployment source.

`.env.server.example` contains placeholders only. The worker image copies only the package manifests, server, engine/domain code and authored power catalogue; it does not copy local environment files or credentials.

## Publish updates

1. Run typecheck, lint, unit tests and the relevant server/browser suites.
2. Commit and push `main` to the private repository.
3. Ensure the release commit uses an email verified on the Vercel project owner account. Do not rewrite existing commits or change global Git identity. Run `npx vercel@latest deploy --prod --yes` from the linked checkout.
4. Verify the public API, signup/login, purchasing and WebSocket matches before announcing completion.

Automatic Git deployment could not be linked because Vercel requires the account owner to add a GitHub login connection. The current production release is deployed through the authenticated CLI; GitHub pushes alone do not currently publish it. No account login methods were changed automatically. The 0.9 release used a new validation commit under the already verified hosting-owner email, resolving manual deployment attribution.

## Operational limits

This is a single leased match worker, not a distributed ranked-game service. One continuously running daemon uses provisioned memory and keeps a database polling path active; hosting/database quotas apply. No paid-plan upgrade was performed. Idle polling is reduced, and active rooms poll more frequently. Load testing and infrastructure sizing are still required before a large audience.

WebSocket functions reconnect after their platform duration limit. The durable worker restores active room snapshots, and input sequencing resets for a reconnected player. During a hard worker failure, the game returns players to the lobby/menu instead of leaving a frozen match on screen. Email verification/password recovery are not yet implemented. HTTPS, Secure cookies, session hashing, origin checks and transaction guards are enabled.

Official platform references: https://vercel.com/docs/functions/websockets and https://vercel.com/docs/daemons.
