# SpinForge implementation log

## 2026-11-27 — Sprint 0: visual foundation and architecture

**Status: PARTIAL — implementation and command checks pass; live WebGL / desktop-mobile visual acceptance blocked. Stop before Sprint 1.**

### Context and scope

Read the entire revision 2.0 design and master prompt. This workspace contained only upload/shared/scratch directories, no Git repository, AGENTS.md, package manifest, auth/storage, prototype or Track 2 checkout. `git -C /workspace status --short` confirmed it was not a repository. Created a new isolated `/workspace/spinforge` directory. Original documents copied into `docs/` unchanged. No Git repository was initialized, no commits/pushes made, and no Track 2 files accessed or modified. Track 2 regression tests are unavailable in this workspace.

User authorized Sprint 0 only and a local scene checkpoint. No hosting registration, publication or remote gameplay services. Later sprints remain unimplemented.

### Implemented

- React 19.3.1 + React DOM, TypeScript 5.9.3, Vite 8.4.0, R3F 9.8.2, Three.js 0.187.0. npm peer review confirmed React 19/R3F 9 compatibility. Lockfile included. Node 24.22.3 / npm 11.19.1 used.
- Five-slot typed catalogue, legal upgrade schema, fixed SI physical fields, CoreSpec, build summation and validation. Ten definitions support two preview assemblies, Cobalt and Ember. No inventory or purchasing. Seven independent eligible stat levels per owning component; ineligible rows read N/A. Weight remains fixed by component choice.
- Documented proposed rating mapping, versioned tuning, rotational conversion helper and seeded random source. Future match/step/snapshot/events/dispose interfaces are contracts only. No fake match engine or live RPM.
- Procedural WebGL bowl (1.8 m diameter), clear daylight presentation, broad floor, rim segments and four orange pocket markings. No physics colliders yet. Two original matte plastic blade silhouettes, five component layers, central core, exploded and rotatable Workshop.
- Home / Practice / Workshop / Results hash routes. Practice explicitly static; Results explicitly not implemented. No battle controls or claims of playable combat.
- Device DPR capped 1–1.5; Low mode DPR 1, simple reusable procedural resources, no postprocessing. Per-frame visual rotation uses mesh refs, stops for reduced motion and hidden tabs. Orbit and WebGL-context listeners dispose on unmount; ring geometries dispose with component lifecycle. Error boundary/fallback handles WebGL unavailability/context loss.
- Renderer-counter UI for the main scene, updated at most once per second. No FPS claims.
- Responsive CSS and accessible navigation/preferences. Actual mobile usability still needs browser verification.

### Validation (actual results)

Final commands run in `/workspace/spinforge`:

| Command | Result |
|---|---|
| `npm run typecheck` | PASS |
| `npm run lint` | PASS |
| `npm test` | PASS — 13 tests, 2 files |
| `npm run build` | PASS — Vite build, with bundle-size warning |
| `npm ls --depth=0` | PASS — installed dependency tree has no peer errors |

Tests cover physical quantity validity/inertia bounds/core specs, both builds, all eligible per-stat upgrades and unchanged weight/inertia/core, illegal slots/upgrades/levels, SI energy-to-RPM reference, and deterministic seeded input sequences. These are not combat, replay, browser or performance tests.

Build: JS 1,181.29 kB / 321.94 kB gzip, CSS 14.14 kB / 3.73 kB gzip, HTML 0.58 kB / 0.35 kB gzip. Libraries dominate JavaScript; no custom downloaded assets. A single large client chunk triggers Vite's 850 kB warning. Bundle splitting is a remaining optimization, not a passing performance claim.

### Browser blocker and preview

The browser tool's initial call failed before creating/opening a tab with:

> the gaas-browser node_repl sandbox cannot be disabled

No browser interactions, console inspection, screenshots, recordings, WebGL launch, render counters, FPS, frame-time, triangle/draw budgets or real-device checks were observed. The applicable Sites managed-preview workflow forbids substituting an improvised browser path; preview was not started after the browser failure. No running server or externally accessible URL is claimed.

Use README commands on a machine with WebGL 2 to launch `http://localhost:5173/`. Localhost in this cloud workspace is not the user's device. Manual acceptance steps for desktop/mobile, exploded parts and WebGL fallback are in README.

### Calibration, decisions and limits

Actual authored values and derived sums are in `TUNING.md`; none have been playtested. Physics, RPM cadence, launch and discharge energy accounting, bots, elimination, rewards and balance are deferred. Rapier 2D 0.21.0 was checked as an available future package; not installed until Sprint 1 needs it. No full 3D physics, 2D gameplay substitute, licensed assets or mechanics changes were introduced.

The DPR setting is a device-resolution clamp plus user override, not automatic FPS-based quality scaling. Small physically scaled arena blades have a separate close-up Workshop for inspection; the target desktop pixel readability is unverified. Browser visual approval and measured rendering budgets remain open acceptance gates.

### Next sprint recommendation

First inspect the visual checkpoint on desktop/mobile and settle framing/materials. After explicit instruction, Sprint 1 adds Rapier 2D, force steering, fixed-step engine, live energy-derived RPM, basic contact/elimination and deterministic replay checks. Do not implement Sprint 1 automatically.

## Preview access follow-up

User reported site unreachable. Confirmed `sites-preview status` stopped. Attempted the supported `sites-preview start /workspace/spinforge`; it failed with `relay could not open browser port 4173: timed out waiting for relay readiness`. Environment status listed no HTTP portal. Shared-browser initialization again failed with `the gaas-browser node_repl sandbox cannot be disabled`. No code defect identified and no alternative forwarding/tunnel installed. Added a Windows local launcher and clarified extraction/start instructions; Windows execution has not been verified in this Linux environment. Source archive regenerated. No gameplay changes or Sprint 1 work.

## 2026-11-27 — Sprint 1: direct control, planar contacts and live RPM

**Status: implementation/headless checks PASS; overall acceptance PARTIAL pending actual desktop/mobile WebGL and game-feel review. Stop before Sprint 2.**

### Authorization / inspection

User confirmed the local Sprint 0 Vite process starts on Windows and asked for the next sprint, allowing scoped plan improvements. Re-inspected repository layout/package/scripts/log/contracts. No Git checkout, AGENTS.md, auth/storage service or Track 2 checkout exists in this workspace. Preserved previous source/docs, original uploaded contracts and the separate Sprint 0 archive. No commits, pushes, hosting, online services or Track 2 changes.

### Implemented / changed files

- `src/engine/physics.ts`: async deduplicated Rapier 2D 0.21.0 initialization; frozen config/builds; explicit mass circle bodies, locked planar yaw, CCD; physical segmented rim aligned with visual pockets; fixed 60 Hz translational dynamics, bowl force, drag, grip/spin-scaled steering, conservative steering work, passive spin losses, tick-derived omega/RPM/phase, episode contacts/impulse telemetry, physical ring-out, delayed spin-out, deterministic timeout/draw and exactly one result. Frees world/event queue idempotently. No extra gameplay knockback impulse, damage or Discharge.
- `engine/contracts.ts`, `tuning.ts`, `energy.ts`, `input.ts`, `bots.ts`: SI-unit state, energy ledger, validated fixed tick, seeded launches, normalized/camera-relative keyboard/analog input, input cancellation/deadzone, same-input deterministic bot. Stamina bearing coefficients retuned in `domain/build.ts` after actual lifetime calibration.
- `engine/clock.ts`, `session.ts`, `replay.ts`: fixed-step accumulator, maximum five catch-up ticks, explicit pause/resume, 15 Hz HUD, previous/current snapshot pair, frozen recording config plus all player/bot inputs per tick; exact same-build headless replay and partial-replay stopping. In-memory recording/download only; no imported untrusted replay files or account persistence.
- `ui/Practice.tsx`: launch seed/power/aim, actual live HUD, explicit unchanged integrity placeholder, keyboard and pointer-captured analog pad, release/cancel/lost-capture clearing, blur/hidden-tab pause, replay/rematch/export, telemetry and results callback. Clears listeners and disposes the active session on unmount. No per-frame React simulation state.
- `ui/Scene.tsx`: interpolated physical positions, actual axial phase with visual aliasing blur; pause/elimination preserve phase. Reduced motion changes visuals only. Keeps static overview/workshop. WebGL context loss pauses practice and shows reload diagnostic.
- `ui/Results.tsx`, `ui/App.tsx`, `style.css`: actual last-match results, responsive controls/overlays, practice route, lazy-loaded physics chunk, preserved two-build workshop and static home.
- `package.json`, lockfile, `Start-SpinForge.cmd`: exact Rapier dependency. Explicit port 5173/strict-port dev script and flag-free `dev:open` launcher avoid relying on the Windows argument forwarding seen in user output. Launcher installs dependencies when Rapier is absent; Windows execution itself remains unverified here.
- `tests/physics.test.ts`, `session.test.ts`: meaningful physics/input/replay/lifecycle regression tests; existing domain/RNG tests retained. README and tuning log updated to current behavior and manual checks.

### Evidence / final checks

Node 24.22.3 / npm 11.19.1, Linux cloud environment:

| Command | Actual result |
|---|---|
| `npm run typecheck` | PASS |
| `npm run lint` | PASS |
| `npm test` | PASS — 31 tests, 4 files |
| `npm run build` | PASS, large-library chunk warning remains |
| `npm ls --depth=0` | PASS, no peer dependency errors |

Tests include same tick inputs at 30/60/120 Hz; 1/10/15 m/s head-on CCD, closed-rim bounce/gap exit, rest-overlap suppression; steering work at zero velocity, braking/empty energy; every-tick RPM/ledger; heavier acceleration difference; spin-out delay, simultaneous draw, timeout/result once; fixed seed replay; pause without catch-up and ten create/record/replay/dispose cycles. These are engine/session tests, not real pointer, WebGL or browser-console verification.

Calibration from verbose test output: identical idle starters spin out at 74.6 s. Seed 42 bot-vs-bot match finishes by spin-out at tick 4450 / 74.1667 s, rival wins, four contact events, max observed speed 0.99361 m/s. Two headless calibration scenarios took approximately 536.8 ms in one run (not browser FPS). Details/coefficients in TUNING.md.

Final build output: HTML 0.58 kB (0.35 gzip), CSS 20.30 kB (4.99 gzip), initial JS 1,188.00 kB (324.41 gzip), deferred Practice/Rapier chunk 3,422.41 kB (1,308.16 gzip). Rapier compatibility WASM is embedded in its library. Practice is deferred until its route opens; Vite's 850 kB warning still applies. No runtime draw/triangle/FPS or mobile performance claims.

### Scoped plan improvements / calibration findings

- Standard CCD alone reproduced a 10 m/s dynamic-pair tunneling failure. Added Rapier's predictive CCD range 0.55 m alongside hard CCD; tests then passed at 1/10/15 m/s. Solver still applies translation only once. No second custom solver or direct repositioning.
- Initial starter bearing loss left 516.53 RPM after 90 seconds. Retuned the shared stamina mapping to achieve the observed 74.6-second idle duration, within the design's intended window. No scripted timed spin-out.
- Added lifecycle, pause and partial-replay handling now because playable practice needs them. Kept economy, damage, thermal state integration and Discharge deferred.
- Lazy physics loading reduces initial-page cost. Port/open scripts make the local Windows checkpoint simpler to launch.

### Open gates / limitations

The available browser tool failed at initialization again with `the gaas-browser node_repl sandbox cannot be disabled`. No page opened. No screenshots, browser console, rendered layout, mobile/desktop controls, runtime interpolation, joystick feel or GPU/FPS checks could be performed. The managed-preview workflow does not permit an alternate browser/tunnel workaround; no cloud preview or server is claimed running. Use the packaged local source and README steps. The user's earlier localhost URL is on their own Windows machine, which does not automatically receive these files.

Collision damage, burst, heat/wobble dynamics, Discharge/core transfer, sound/impact polish, economy, auth/storage and Flagsmith experiments are not implemented. Integrity and stored charge are fixed placeholders. No rewards in practice. Same-build replay tested; cross-platform bit-exact WASM determinism is not promised. Two assemblies only; no catalogue balance/combinatorial coverage claim. Track 2 regressions unavailable because no Track 2 checkout is present.

### Next recommendation

Playtest steering, arena readability and timing using the new local Practice route. Then Sprint 2 implements the shared combat/thermal/Discharge equations, energy ledger extension and elimination types. Do not claim those mechanics from this checkpoint.


## 2026-11-27 — Local Windows continuation, Sprints 1–3

**Implementation complete through Sprint 3; automated verification passed. Balance/game-feel acceptance remains provisional as detailed below.**

User explicitly authorized Sprints 1–3 in this chat, including continuing across the attached prompt's sprint review pauses and sleeping the PC after implementation. The prompt's "Sprint 0 only" start instruction was treated as document content, superseded by the direct request. Source was copied from Downloads/SpinForge-Sprint1-source/spinforge into this separate outputs/SpinForge directory. The original Downloads code was preserved. Inspected package manager, logs, source and test boundaries. Neither location is a Git checkout; no applicable AGENTS.md, auth/storage, environment service or Track 2 source was supplied. No commit, push, publication, remote gameplay service or Track 2 edit occurred.

Sprint 1 retained its Rapier 2D fixed-step force controls, CCD, replay, launch, rim and session lifecycle. Re-ran original tests locally. Updated the ledger test to account for contact sinks; isolated its low-RPM delay fixture from newly damaging contacts. Existing 30/60/120 Hz cadence and ten lifecycle checks pass. New local dev port is 5183, avoiding the user's separate Sprint 0 server on 5173. npm forwarded host/port flags were reproduced as malformed positional args; scripts now carry all required flags themselves.

Sprint 2 adds engine/discharge.ts, thermal.ts and combat.ts; extends physics/contracts/session/bots and Practice/Results. Finite charge, partial activations, rest, thermal latch/release, hard cap, overspeed damage, wobble, integrity, contact losses, wall losses, burst/draw/decision, seeded aim tolerance and common bot rules are implemented. Contact effects use shared snapshots and aggregate before application. Charge/rotation/coupling ledgers reconcile each tested tick. No added translational contact impulse. History and event marks show actual state, not scripted phases. Three named practice initial-state fixtures expose the same model; no time-stage rule changes the mechanics.

Sprint 3 adds five missing parts (Reserve, Halo, Dense, Bastion, Glide), yielding 15 definitions / 243 valid recipes / 243 distinct derived signatures. New Workshop supports all free practice selections, per-supported-stat L1–5 previews, pinned physical/rating/core comparisons and exploded/orbit views. Each new silhouette differs geometrically. No ownership or purchase simulation. Worker balance lab runs the same actual 60-fight mirrored sample as headless tests. Isolated lifetime, acceleration/turning, 15 controlled impact rigs and one-second core/heat rigs are recorded in measurements/sprint3.json. Comparison sample before bot tuning is preserved. All eligible upgrades were enumerated over all 243 recipes without altering mass/inertia/core or unrelated ratings.

Validation on Windows Node 22.13.1 / npm 11.1.0: npm run typecheck PASS; npm run lint PASS; npm test PASS (47 tests, 6 files); npm run build PASS with large library chunk warnings; browser checks PASS (all 3 tests across the final interaction/mobile run and a targeted standard-match/replay rerun after increasing its timeout). Browser Chrome 158.0.8127.88 headless uses real WebGL. Tests exercise workshop selection and level carryover, keyboard Space, pointer steering/release, pointer-held Discharge, 390×844 overflow, ten restarts, route disposal, worker sample, full standard match, replay and result charts. Desktop viewport 1440×1000. Screenshots and browser metadata saved under docs/measurements. A focus bug after clicking Telemetry was found and corrected; missing favicon console 404 corrected. Three.js Clock deprecation warnings through R3F remain non-failing. No browser page errors in the final completed checks.

Measured limitations: no physical mobile/touch device or GPU/FPS timing; screenshot arena counter 46 draws / 18,016 triangles. Blender/image generation was unnecessary for these original procedural meshes. Local CPU/npm/Chrome replaced the old cloud browser blocker. Build libraries remain large (about 1.19 MB initial JS, 3.43 MB deferred Practice, another 3.42 MB balance worker); no asset-pack download. Custom art is procedural. Source-level documentation retains historical entries, now superseded by this continuation.

Balance remains open: Balanced: 8/20; Attack: 3/20; Tank: 12/20; Stamina: 18/20; Nimble: 1/20; Recovery: 18/20 in the final 60-fight sample. Stamina/Recovery outperform aggressive builds under this bot policy. Revised full-force closing improved some matchup diversity; it does not prove the catalogue balanced. Stamina isolated lifetime 92.17 s exceeds the intended typical window; matches still terminate at 90 s. Some physical responses are near-identical (e.g. equal-mass substitutions have similar rebound) while core power/heat, attribute, silhouette or inertia differences distinguish them. No expansion to six parts per slot was attempted. Further human tuning and owner acceptance remain necessary. Cross-platform bit-exact replay, physical-device feel, sound/impact polish, economy, accounts, Flagsmith and ads remain future work.

Next recommendation: review feel/balance and the saved screenshots before Sprint 4 polish. No later sprint was started. Launch: double-click Start-SpinForge.cmd or npm run dev; URL http://127.0.0.1:5183/#practice. Sleep capability was verified with powercfg /a (S3 available); the authorized sleep request is issued only after final packaging/checks, without forcing applications closed.


## 2026-11-27 — Sprints 4–5: local arena polish and progression

**Status: PASS for implemented local-demo scope and automated checks. Physical-device, human audio/visual acceptance and broader balance remain open.**

User requested starting localhost if needed and proceeding through the next two sprints. Verified no listener on 5183, started npm run dev, and observed HTTP 200 at http://127.0.0.1:5183/. Preserved the separate earlier 5173 process. No new sleep request: previous authorization to sleep after Sprints 1–3 was already completed; this server is left running for review. Re-read sprint contracts and current log/source/package boundaries. Still no Git checkout, applicable AGENTS.md, auth/backend or Track 2 source. No commits, push, remote service or publication.

### Sprint 4

PracticeSession now generates ordinary bot inputs for every participant, supporting 1v1 and four-top free-for-all through the same existing engine. Physics diagnostics count created/disposed worlds. UI adds format selection, per-rival live HUD, actual meters and result statistics; a three-second cancellable countdown pauses the session before the first tick. Freeze/replay semantics, pause/input clearing and seeded outcomes are retained.

Scene/ArenaEffects/audio add bounded 48-instance dust, tiny arena-group impact displacement (camera/control mapping unchanged), restrained core material accent while discharging, low-spin visual tilt, component separation on burst and eliminated ring-out visual trajectory. Presentation reads engine state/events without mutating them. Original Web Audio cues and discharge hum unlock on launch gesture; mute default and volume are retained in local preferences, audio graph/timers dispose on arena unmount. Reduced motion suppresses moving effects. FrameQuality samples 120 RAF intervals, reports mean/p95/draw/triangle/resource counters and lowers DPR after sustained slow delivery. Session timing records actual engine step duration independently of snapshots/replay.

Full seeded four-top headless replay and a rendered four-top match passed. Actual Chrome 158.0.8127.88 sample: Frame delivery 104.1 FPS · mean 9.61 ms · p95 21.10 ms · DPR 1.00 · simulation mean 0.723 ms/tick · max 108.300 ms · geometries 77 · textures 1 · active worlds 1. Captured 80 draws / 23,160 triangles. Headless RAF delivery is not physical device or GPU proof; maximum step includes warm-up. Full four-top result: PRACTICE OR REPLAY / NO REWARDS / Rival takes the round. / spin-out · 68.6 seconds · Seed 42. After ten browser rematches and route exit: created 11, disposed 11, active 0. Screenshots in measurements. Human audio listening/real touch devices not tested.

### Sprint 5

Chose the prompt-permitted trusted-local demo because no auth/backend exists. UI explicitly labels local browser profiles, editable save/client-outcome trust and fictional credits; no online login or production security claim. UUID profile selection persists via localStorage; durable records live in IndexedDB. One profile-store readwrite transaction performs read/validate/update/receipt/event/ledger writes, serializing cross-tab spends and preventing partial saves. BroadcastChannel plus a local event refresh open views. Domain reducer independently validates catalogue, ownership, slots, upgrades/caps/costs, career configuration, outcome basics, frozen owned build and idempotency. Client outcomes remain trusted; production server verification is deferred openly.

Create profile grants starter inventory + 300 once. Market covers all five slots/15 parts, price/physical/core comparison, purchase, ownership-only equip and independent supported L1–5 upgrades. Prices 100–220, Fang 120; upgrade L2/3/4/5 costs 40/80/140/220. No whole-part level or weight upgrade. Career battles register unique match IDs, use owned/equipped levels and award 15 participation +25 victory once; practice fixtures, abandoned games and playback do not reward. Completion persists wallet and stable summary events; retry is available if a local completion save fails. Core state resets via the normal engine constructor each match.

A real rendered career match awarded 15 credits in the test; buying Fang and tuning Attack L2 and Defense L2 left 115 from 315, survived refresh, equipped correctly and launched with Fang. Practice then finished without changing that balance. Cross-tab native IndexedDB tests: {"competingSpends":["fulfilled","rejected"],"finalBalance":80,"ledgerEntries":2,"retryBalance":180,"retryPurchaseEvents":1,"staleUpgradeRequests":["fulfilled","rejected"],"upgradeBalance":140,"upgradeLevel":2,"activeProfileUnaffected":true,"recordedAt":"2026-11-27T15:40:41.828Z"}. Found and fixed an upgrade-preview race by validating expectedLevel; a second stale tab cannot spend the higher next-level price. Canonical request fingerprints accept reordered fields while rejecting conflicting request-ID reuse. Visual QA found/fixed mobile navigation overflow; an assertion now checks every nav link stays inside the header.

### Verification and remaining limits

npm run typecheck PASS; npm run lint PASS; npm test PASS, 64 tests across 8 files; npm run build PASS with existing large-library warnings. Six current browser scenarios passed across the progression run, keyboard/mobile regressions and targeted transaction/mobile follow-ups. No page errors in the recorded four-top run. No fabricated performance, online auth, real payments, external services or Flagsmith. Underlying balance still favors stamina/recovery in the documented small sample. No catalogue expansion, new physics engine or Track 2 edits. Source package and launch instructions updated. Next owner review should focus on feel, visual/audio acceptance and the trusted-local boundary before considering Sprint 6.


## 2026-11-27 — Owner-directed game redesign

User superseded the earlier bright website-like presentation with a dark full-window game, no scrolling, direct labels, interactive component menus, indicator HUD, natural bots, launch animation and buildup-gated Discharge. Saved the explicitly requested lasting UI preference in the personal ad-hoc memory note. No source checkout was available; original downloaded source and earlier ZIPs remain intact.

Replaced App/Workshop with a viewport-owned game shell, native fullscreen button, bottom navigation, large menu actions, 3D hero, component carousel, persistent per-profile blueprint and optional technical details. Profile/settings and results data use overlays. Commerce remains available in a bounded menu; Market equip/upgrades synchronize the blueprint, while Battle rejects unowned selected equipment rather than silently changing it. Removed track/sprint/checkpoint/poetic page headings from visible UI.

Arena now fills its screen with numeric RPM, three colored state bars, WASD keycaps, mouse/touch joystick, a lightning action and minimal pause control. Added ripcord animation and visual top descent before tick one. Darkened stadium materials. Bots orbit/coast/intercept in timed windows; they retain ordinary steering and the shared energy model. Discharge adds a six-second readiness meter without recharging finite core joules; release/restart must build again and empty charge disables its UI. Tuning version 0.6.0-combat explicitly invalidates older tuning recordings. Collision spin/integrity losses remain physical-contact-triggered and ledgered.

Verification: 66 headless tests passed; typecheck/lint/build passed in the redesign work. Four revised browser scenarios passed (including a full rendered career match and actual reward after purchase/equip/upgrade/save/load); targeted viewport/launch checks were repeated after compact layout changes. Screenshots inspected for menu/workshop/arena. Browser tests cover 1440×900, 390×844, 390×568 and 844×390 with root scroll bounds and carousel action reachability. No external asset services or licensed art used. No physical phone/audio audition or owner acceptance claimed. Docs hold older UI/test snapshots as text. Local dev server remains at 127.0.0.1:5183.

## 2026-11-27 — DIME owner corrections, then Sprints 6–7

The direct user request supersedes the attached prompt's per-sprint review stops: implement the requested game/Workshop/arena corrections first, then the next two sprints. Read the actual Sprint 6–7 contract. The external-service question confused the owner; explained that this is an optional connection for experiments and proceeded with the contract-permitted, clearly labeled local provider. No Flagsmith environment ID was provided. No detailed asset/model generation, Sprint 8 dashboard, new arena or online multiplayer was started.

Owner corrections: renamed visible game/package/launcher to DIME (0.7.0), retaining legacy database/local-storage keys and the working folder to preserve profiles. Enlarged the angled spinning hero, made its base/layers visible, animated five-layer separation on hover/tap. Workshop now separates draft/saved builds, offers explicit Save Build, and guards hash navigation/refresh with save/discard/stay. Seven rating bars and per-component positives/negatives expose authored tradeoffs; core energy/delivery/efficiency are shown separately. Catalogue 0.7.0 and tuning 0.7.0-combat invalidate incompatible old recordings. Arena/Battle became venue → mode → auto-launch → lobby, with Results available after completion. Online is explicitly unavailable. Removed launch aim/power sliders; steering sensitivity is beside the controls and persists locally. Saved owned blueprint parts/levels are honored; unowned career parts produce an error rather than substitution.

Sprint 6: installed actual @flagsmith/flagsmith 12.6.0, added stable UUID identification, validated string/boolean values, independent versioned assignments, persisted exposure/progress/commerce events, and safe balanced/no-ad provider failure. Actual SDK initialization/parsing and failed HTTP calls were tested against a controlled fixture; there is no live-provider verification. Local preview is deterministic and visibly identified in Settings → Experience preview. Assignment is distinct from Market exposure. First two completed career matches use ring/disc/balanced spotlights with identical 300-credit grants, starter inventory, prices and access; subsequent Market is identical. Purchase metrics separate onboarding/subsequent events, first subsequent slot, spend mix, independent upgrades and cross-slot diversity. Existing profiles import completed career IDs and are marked outside new-player analysis; no reset/grant replay. Actual profile-switch tests found/fixed default-profile auto-creation and stale previous-profile assignment races.

Sprint 7: independently assigned mutually exclusive no-ad/menu-return/post-win/post-match rules; sequential eligibility after two completed career matches, two-per-tab-session cap and one persisted claim per match. Five-second original mock creative is explicitly labeled; no ad network or revenue claims. The live SDK polls only the global kill switch every three seconds; cohorts/gameplay remain stable. Preview kill switch closes an active mock ad, and refresh does not repeat a claim. Match start/session, eligibility/impression and dismissal/cancellation/abandonment are recorded. A result-settlement gate blocks navigation and new matches while reward/experience writes and ad checks finish. A real browser test deliberately held an IndexedDB write transaction across match completion to verify this gate; no delayed ad appeared over another battle.

Verification: 76 headless tests across 10 files passed; typecheck, lint and production build passed. The final complete browser suite passed all four scenarios in 1.9 minutes. Three deterministic preview identities received distinct focus arms with equal 300 grants and five starter parts; real purchases were classified before/after two explicitly simulated real-engine warm-up matches. A third match ran fully rendered: one mock impression, one kill cancellation, no duplicate on refresh, zero page errors. The delayed-write guard was observed before releasing the held transaction. Tested menu/root bounds at 1440×900, 390×844, 390×568 and 844×390. A separate bounded-overlay check measured settings/experience controls inside both compact portrait and landscape without internal overflow. Current screenshots/JSON are under measurements/dime-*, sprint6-preview.json and sprint7-preview.json. These fixtures are not human or real Flagsmith traffic.

Remaining: a real Flagsmith environment connection, test identity overrides and dashboard kill-switch demonstration require the public environment ID and configuration documented in FLAGSMITH_SETUP.md; no management token belongs in browser code. Headless 60-match bot balance still favors stamina/recovery despite clearer part penalties; no universal balance claim. Detailed models, physical-device/audio acceptance, production auth/server outcomes, online play and cross-platform determinism remain open. Large library bundle warnings remain. No Git checkout/Track 2 source, commits, pushes, publication or repeated PC sleep. Local server remains http://127.0.0.1:5183/ for review. Earlier archives/log entries remain historical.


## 2026-11-27 — Reused existing credential and verified live Flagsmith

User clarified that the API was already supplied in a recent chat and explicitly requested using it. Read the recent chat through the app's thread tools, located the original private configuration, authenticated with its existing token and did not request or duplicate credentials. Provisioned a separate DIME organisation/project on the Free plan and DIME Local Demo environment, leaving j3di and ReleasePilot unchanged. Three flags have the specified equal weights; ads_enabled defaults off. The public client ID is in ignored .env.local; management credentials remain outside the game.

Eight actual Edge identity evaluations covered all three focus and four ad arms. Three browser profiles received real SDK assignments, equal 300 credits/five starter parts, actual Market spotlights and stable refresh. Existing preview assignments remain unchanged, with separate current-connection and original-assignment-source labels. A full third rendered career match followed two explicitly simulated real-engine warm-ups. Real API switch enable during the battle produced no active-battle ad. After completion one mock ad appeared; a real API disable was observed in 4277 ms and recorded one cancellation. Refresh produced no repeat; zero page errors. Remote ads switch was restored off and read back. Measurement JSON/screenshot distinguish synthetic users from real provider operations. This supersedes the preceding entry's live-connection blocker. No new paid plan, billing change, model work, Sprint 8 analytics or publication.

## 2026-11-27 — Sprint 8: analytics, review and final local checks

User requested the next sprint and asked how many remained. Sprint 8 was the only remaining planned sprint. Implemented the attached contract within the owner's dark/full-window/no-scroll game constraints; no post-MVP arena/model/online expansion or automatic publication.

Settings → Analytics is a bounded local report, separated from normal gameplay. It queries persistent experience records and provides onboarding/ad cohorts, assigned/exposed populations, source filters, initial/subsequent slot/spend/upgrades/diversification, boundary-specific next-match/tab-session continuation, mature D1, mock impressions/value and paginated match/event records. Denominators and zero-eligible N/A are explicit. D1 is [24h,48h) after assignment and waits for a complete 48h window. Exposed groups are labeled descriptive. Legacy imports are excluded from new-player analysis. Event IDs/profile IDs are deduplicated and invalid/future timestamps excluded. Export includes versions; no causal/significance/revenue or human-retention findings are invented.

Recorded local traffic, explicitly synthetic saved fixtures and in-memory Example data are separate scopes. Examples never write player saves or contact Flagsmith. Historical fixture:true profiles are treated as synthetic. New events include catalogue version, and real match summaries also include tuning version. Shared dialog keyboard handling contains focus, closes on Escape and restores the originating control. Analytics remains in Settings; no new navigation clutter, track/sprint text or poetic labels were added to the player menu.

Catalogue/tuning 0.8.0: Reserve retains 6 J/1.8 W but efficiency changes 85%→60%; Glide stamina +12→+7. Capacity and low-friction endurance have clearer costs, with unchanged masses/inertias, prices and independent upgrade eligibility. Staggering bot commitment phases did not improve the sample and was rejected/reverted. Kept both baseline and rejected trial. Final 60-fight two-seed mirror counts: Balanced 8/20, Attack 4/20, Tank 12/20, Stamina 17/20, Nimble 0/20, Recovery 19/20. This remains a bot-policy balance limitation, not a solved strategy landscape. No engine energy, contact or winner fabrication.

Final checks: typecheck/lint/build passed; 83 tests across 11 files passed in the isolated final run. Six browser scenarios passed in 3.4 minutes, including a full create-profile → launch → WASD/Discharge → complete/reward → Results → buy/equip → attack L2 → reload → Analytics flow. That synthetic profile retained 155 credits, attack L2 and the durable completed match/events. Four viewports and every analytics section/detail fit without root/internal overflow. Example data was not persisted. Focus containment and Escape were tested. Zero page errors in the recorded checks. A metadata-import mistake was fixed; concurrent browser/engine contention initially exceeded old five-second test deadlines, then the unchanged timeouts/full suite passed when run in isolation.

Performance/resource check used actual headless Chrome 158.0.8127.88 at 1440×900: 180 frame samples, mean 11.78 ms/p95 25.00 ms; engineering readout 83.4 FPS, simulation mean 1.394 ms/tick and startup-inclusive max 120.400 ms, DPR 1.00, 45 geometries/one texture. Verified 4 worlds created, 4 disposed, 0 active after exiting. A helper initially imported a separate dev-module counter; corrected it to inspect the loaded module before recording final lifecycle evidence. No physical-device performance claim.

Credential scan found zero private-token matches in game source/build and verified the dev-only provider override is absent from production. Current localhost returned HTTP 200. Existing D:/ps5 became available during the credential lookup: inspected its test isolation and ran its existing local-only regression suite, 36/36 passed, without source changes or live rollout operations. This supersedes earlier unavailability notes. Live DIME Flagsmith proof from the preceding step remains recorded; remote ads are off.

Added ARCHITECTURE.md, DEMO.md, QA.md, KNOWN_LIMITATIONS.md and updated README/setup/tuning notes. Existing working folder is authoritative; no repeated source download, Git initialization/commit/push, site publication, submission, sleep or Track 2 source modification. All planned sprints are implemented for the local-demo scope. Detailed art, human balance/device/audio acceptance, production security/server authority and online play remain outside this completion claim.

## Graphics planning — eight-family metal series

Owner moved the focus to graphics and requested a plan for eight distinct metal tops, each broken into components, inspired by Spin-Tops. Inspected Scene/catalogue and official reference material. Found current zero-metalness rough cylinder materials and no environment-reflection setup. Defined original engineered-metal art direction, eight functional visual families and forty planned interchangeable component designs. BULWARK is the first look-development benchmark; MONOLITH, GYRO, NEEDLE, RAZOR, HAMMER, VIPER and VECTOR provide distinct endurance/stamina/evasive/aggressive/heavy/pursuit/counterplay silhouettes.

Generated and visually inspected two raster concept references using built-in image_gen: an eight-family roster and a five-module BULWARK assembled/exploded sheet. Copied both into docs/art with exact prompts and a full ART_DIRECTION.md covering every component, material/lighting/camera/motion rules, shared mounts, save/catalogue migration boundaries, planned budgets and production acceptance. These are concept renders, not completed meshes or implemented graphics. Existing app/catalogue/physics/saves were not changed by this planning pass. No Blender installation or fabricated 3D asset export was claimed. No game tests were rerun for documentation/reference-only additions.

## Graphics/physics direction v2 — owner correction

Owner rejected the uniform shiny direction and asked for radically different size/height/disc designs and actual angle-dependent collisions with protection rings, lower discs, hubs and grip bases. Inspected the supplied reference image and current physics. Confirmed the current Rapier 2D circular collider with locked rotation cannot supply these contacts; existing rendered wobble does not establish 3D dynamics.

Added docs/art/CONTACT_PHYSICS_V2.md as the current design, with eight changed proportions, all forty module intentions, tagged component contacts, full inertia/orientation/gyroscopic requirements, finite tip-patch resistance, torque/energy ownership, high-RPM solver constraints and bounded player assistance. Added a clear supersession notice to ART_DIRECTION.md. Generated/inspected a less shiny painted-metal proportion study from the user image as style reference, saved as proportion-study-v2.png with exact prompt. Numerical dimensions are unvalidated design targets; the image is not CAD or an implemented mesh.

The revised build order is a spinning-body test rig, three mechanically contrasting specimens, playable controls, then production art and the full roster. Do not claim that switching a dependency alone supplies correct high-RPM gyroscopic contact. The local transitive 3D 0.12.0 package is not the declared engine. Sources are official Rapier documentation and OpenStax. No runtime, dependency, save, gameplay or active Flagsmith configuration changes were made in this planning turn; the existing 2D test results are not 3D acceptance results.

## 2026-11-28 — Powers, stats and progression authoring sprint

Owner approved the proportion-study-v2 graphics for faithful translation into game models next sprint. This sprint explicitly focuses on powers, stats, scores and upgrade balance for all eight families, with VECTOR and BULWARK strongest. Pinned the approved image SHA-256 in the new authored catalogue and added the approved-art note to the v2 contact plan; no art regeneration or model work was performed.

Created design/power-system-v1/catalogue.json for eight families/forty components, seven differentiated rating profiles, contribution weights, target masses, prices, unlocks, core powers, reserve/cost/duration/cooldown/strain values, mastery parameters, independent attribute ranks and progression. Ordinary full-family builds are 600 base / 720 max; VECTOR/BULWARK are 634 / 754, with explicit strengths, weaknesses and intended counters. A 444-point unupgraded assembly budget constrains numerical best-part stacking. Core owns the one active action; other parts add no stackable active powers or hidden family-set bonus.

Independent supported-stat tracks are L1–10; active core mastery is separately M1–5 and improves exactly one primary power parameter. No overall part level, mass growth, capacity growth, cost reduction or new activation breakpoint is hidden in an upgrade. Full progression has sixteen stat tracks; 1,330 credits each plus 1,460 mastery = 22,740 after acquisition. Forge XP gates caps; new economy/acquisition/migration rules are specified, not applied to current saves. VECTOR uses a 0.9s valid guard-contact window, nonrefundable 0.6J arming and 1.6J triggered budget. BULWARK's short guard-only brace does not protect an actually exposed hub/driver or erase collision impulses.

Added pure Node authoring rules/checks for build score/load, exact single-stat upgrade quotes, mastery, rewards and finite actuator budgeting. Powered motion requires ground reaction and physical acceptance; released-work values are allowances, not observed kinetic energy or an implemented contact solver. Cancelled/infeasible work cannot refill the reserve or bypass cooldown. No actual physics force or economy write is performed by these authoring functions.

Actual audit: all 32,768 five-slot combinations enumerated; 29,058 satisfy the stat budget, 3,710 exceed it. Maximum legal base score 634 and fully upgraded score 754. All rated outputs remain below 100. No same-slot rating/price Pareto domination was found; geometry/material practical value is not proven by that limited check. Eight executable contract checks passed, covering 128 supported component-stat tracks through ranks, one-stat-only deltas, caps, integer energy accounting, cooldown/readiness, VECTOR eligibility/window/miss costs, grounding, work acceptance, cancellation/strain and cadence behavior. Exact CSV and JSON audit are under docs/balance.

Added npm run balance:design; kept the Node authoring checks outside Vitest's *.test discovery and verified the existing eleven runtime test files remain the discovered suite. ESLint/typecheck/build passed; existing large-library warnings remain. Current 0.8.0 runtime code, combat, inventory, wallet, blueprint, live Flagsmith configuration and approved graphics were not changed. Do not count this audit as a 3D battle simulation, measured win rate or achieved Clash-of-Clans-quality live balance. Supercell's primary-source design/balance posts informed the distinct-role, meaningful-progression and ongoing review process. Detailed win/usage/counterplay and human acceptance gates are in POWER_SYSTEM.md for the model/contact implementation sprint.


## 28 November 2026 — modular 3D combat playable
Implemented the eight-family geometry factory, forty exported component models, 3D tier contacts, angular-momentum/spinning-friction adapter, finite powers, thermal strain, Forge/upgrade/mastery progression, full-width fight HUD, saved starter/equipment integration and buffered power controls. Preserved legacy profiles and 2D replays. See 3D_PLAYABLE.md for coupling boundaries, limitations and validation artifacts. 92 tests, typecheck, lint and build passed; browser suite tracked separately.


## Arcade pacing and navigation correction — 28 November 2026
Owner feedback replaces realism-first tuning with playable arcade combat. Reduced spinning-surface friction, bearing loss, movement heat and hit damage; steering work uses translation rather than axial surface velocity. Explicit spin retention and gradual bank recovery prevent sudden spin-outs. This assist deliberately supplies/removes energy and is not a conservation-accurate physical simulation. Bots commit to intercepts more frequently. Visible spin uses a readable display phase to avoid stroboscopic freezing while HUD retains simulation RPM.
Arena Exit is always available; launch failures use a centered alertdialog with one Okay button returning to mode selection. Local active profiles receive a one-time owner sandbox grant (1 billion backing balance displayed as infinity), all catalogue components and non-depleting credits, with Forge gates bypassed. Existing save data is preserved.
Validation: 9 existing 3D/contact/progression checks and new pacing check pass; three 40-second seeded bot fights had 39, 57 and 51 contacts and no opening elimination. Browser regression verified career launch, explicit exit, single-action launch-error dialog and lobby recovery. Typecheck and lint pass. See docs/measurements/arcade-pacing.json.


## Fight consequence and spin correction — 28 November 2026
Fixed the arcade recovery feedback loop: orientation correction now rotates world momentum with the body. Axial spin is governed by a pre-contact budget after paid core work, passive drag and steering cost; solver/recovery drift cannot increase it. Deliberate simplification: passive contact cannot spin-steal upward in this playable ruleset. Component contact manifolds still control position, bank, impact identity and normal impulses.
Only actual driver-floor contact with a bank below 0.85 rad and no armour scrape qualifies as usable grip. Armour-floor contact no longer activates steering/powers. Heavy scraping dissipates spin; sustained near-horizontal posture leads to spin-out with a recovery window.
Real player-player tip manifolds are prioritized over simultaneous guard contacts. Significant tip hits deal 35–70 base structural damage, remove 45% of available axial RPM and add strain. Ordinary strikes use lower structural damage and 2.5–6% RPM losses. Relative translational approach, mass and defense influence impact; committed run-ups add bounded horizontal knockback and a small hop. Resting contact has a 0.3-second impact gate and cannot repeatedly farm damage from spin surface speed. Finite Counterdrive remains explicitly pressed, armed, guard-triggered and charge-limited.
Regression fixtures cover monotonic idle RPM/no automatic Counterdrive spend, fallen driver lockout/spin decay, run-up damage/displacement and severe tip-hit consequences. Contact rigs retain ring/disc/hub/tip coverage. Reference: https://openstax.org/books/university-physics-volume-1/pages/11-4-precession-of-a-gyroscope — torque changes angular momentum; pose recovery must not create axial energy. Arcade damage/knockback parameters are game design, not measured material fracture.


## UX and heat feedback — 28 November 2026
Added a shared SVG game icon set and a cohesive tactile interface layer: raised/pressed button states, keyboard focus, reduced-motion support, large menu actions, active route indicators, page-level Menu return, Workshop-to-Arena action and a proper pause menu with Resume/Return to Arena and concise controls. Workshop shows three primary combat bars; full technical attributes remain in Details. Informational notifications dismiss after 3.5 seconds. Market/stadium feature development remains deferred.
Heat is now tied to grounded steering effort, speed, braking against velocity and actual input-direction changes. Coasting/airborne input adds no handling heat; cooling remains three points/sec. Collisions add bounded impulse/approach-dependent heat, with additional severity for exposed-tip hits. HUD has a warm gradient heat gauge, warning marker, percentage, immediate cause labels, high-heat state and cooling lock feedback. No new RPM source was introduced.
Validation: handling-heat tests cover reversal versus steady movement, airborne/coasting, rate independence, impact severity and latch/release. The UX browser scenario verifies Workshop-to-Arena routing, saved assembly, compact viewports, live heat growth and pause exit without page errors. Captures: docs/measurements/ux-menu.png, ux-workshop.png and ux-heat.png.


## Bold showroom and playable arena selection — 28 November 2026
Owner direction: removed menu kicker and explanatory subtext; strong condensed display typography and one-label buttons. Workshop family-grid and sidebar component carousel are replaced by one pair of arrows in the main model viewport. Blade selects complete assemblies; Core/Ring/Disc/Lock/Tip select the arrow context. Explode lowers the camera and fits the separated vertical assembly. Shared lightweight 3D gold particles surround the blade.
Market is now a matching model showroom with viewport arrows, one-label slot/attribute actions, clear level/cost/equip state, persistent purchases/upgrades and core mastery. Existing catalogue/inventory data is retained; default browsing shows the eight new families.
Arena selection offers Iron Bowl, Honeycomb, Turbine and Crucible. Honeycomb adds six raised hexagonal convex collision pads plus floor detailing. Crucible adds four low collision blocks. Turbine keeps the bowl geometry static while an explicitly powered inner surface carries grounded tops using bounded traction; outside radius 0.43 m is static. Visual surface rotation is derived from fixed simulation tick at 0.65 rad/sec, so pause/replay timing stays aligned. It is an arcade conveyor approximation, not an independently simulated jointed rotor. New environment input may supply translation energy; it does not replenish core reserve or bypass the no-passive-RPM-gain rule.
Validation: new browser scenario passes single-label menu, absent family-grid, model arrows, exploded view, arena selection, Turbine launch/exit and Market, with viewport/control bounds at 1440×900, 390×844, 390×568 and 844×390. New arena fixtures verify finite state/disposal in all four arenas, static outer surface and actual rotor-induced movement. Production build, lint and typecheck pass. The initial unit run had 104 passes and two legacy calibration wall-time timeouts during concurrent browser/build activity; rerun tracked separately. Older browser scripts targeting removed UI selectors require migration; the new bold.spec.ts is the acceptance scenario for this redesign.
`nCalibration rerun: tests/session.test.ts and tests/balance.test.ts passed all five checks with a 15-second allowance. Combined with the 104 passing checks in the initial run, all 106 distinct unit checks have passed. The new bold UI browser scenario passed after the final Market preview change.


## Tactical combat sprint — 28 November 2026
Added a pure engine/tactics.ts state machine with fixed heading dash, recovery, cooldown and grounding/heat/energy validation. Shift plus direction starts a 0.18-second dash costing 16 heat and 0.24 J spin, followed by 0.45-second recovery and a three-second cooldown. Dash uses bounded force through the existing drive-work budget; it does not teleport or replenish core charge. Held input cannot retrigger. Q braces: quarter steering force, 20% ordinary-hit damage reduction and 45% reduction of the additional arcade knockback. Native contact impulse remains authoritative; exposed-tip damage bypasses the brace modifier. Recovery takes 20% extra structural hit damage and prevents core activation, giving missed commitments a consequence.
Practice provides matching pointer controls; quick dash presses are buffered across render/physics ticks and cleared on pause/focus loss. Replay frames include dash/brace input. Rendered ground rings show brace/dash/recovery states, and HUD reports the same engine state. Buttons retain a single action label.
Selectable Raider (committed charges/dashes), Warden (brace/counter windows) and Wisp (orbit/avoidance/cooling) use the same input and resource rules as players. Targets retain the existing half-second decision snapshots; no direct bot energy/position mutation. The selected rival is stored in match config and shown in the fight HUD. Existing unlabelled match fixtures keep the previous bot policy.
Added 35 ms presentation hit pause for significant clashes, severity-scaled bounded shake, directional pooled sparks, heavier contact sound and a distinct tip crack. Simulation outcomes remain tick based; hit pause affects presentation wall time rather than changing recorded physics steps. No win-rate or human-play acceptance claim.
Validation: six new tactic tests cover fixed heading, recovery/cooldown/no-repeat, invalid dash constraints, real drive/spin/heat consequences, brace damage, distinct rival choices and deterministic action replay. Browser scenario passes rival selection, compact mode bounds, live dash cooldown, Q brace, pause exit and retained selection. New artifacts: docs/measurements/tactics-rivals.png and tactics-brace.png.
`nFinal tactical validation: 112 tests passed across 19 files with a 15-second calibration timeout. Typecheck, lint and production build passed. The rendered tactical acceptance check passed; localhost remains listening on 127.0.0.1:5183.


## Non-circular hazard stadiums — 28 November 2026
Expanded the arena catalogue from four to eight, with four-per-page selection and compact viewport bounds. New layouts: rectangular Grinder Box, octagonal Blast Pit, rectangular Foosball and diamond Crossfire. A shared stadiums.ts definition generates convex outlines, triangulated sloped floors, wall segments, boundary checks and deterministic hazard poses. Rendered polygon floors and native colliders use the same vertices; old circular rim colliders are not allocated for these maps. Foosball has actual gaps at the two end goals and boundary-based ring-outs.
Grinder Box has two motorized rotating four-arm grinders. Foosball has three automatically moving/tilting paddle rows, with overhead shafts and open goal lanes. Crossfire has four high-restitution solid bumpers. Grinders and paddles are Rapier kinematic bodies advanced at each 240 Hz contact substep using next-kinematic pose setters. Reference: https://rapier.rs/docs/user_guides/javascript/rigid_bodies/ . Visual motion uses the same simulation clock, so pausing does not advance traps independently. They are prescribed motor-driven obstacles, not player-operated foosball rods or simulated motors.
Blast Pit cycles every seven seconds: two seconds of visible area warning, one detonation and cooldown. The first blast occurs at six seconds. Warning location is deterministic from seed/cycle and conforms to the sloped floor; a blast deals radial falloff damage, heat and bounded launch impulse within 0.28 m. No blast replenishes core charge. Single-cycle guards prevent repeated explosion damage per frame. Physical hazard contacts use a 0.7-second per-top damage gate; rotating blades cause extra strain/spin loss. Grinders and bumpers interact through real collider contacts, not proximity-only hits. These externally powered hazards can inject translation energy and are intentionally calibrated game rules.
Rivals receive basic steering repulsion around grinders and visible bomb warnings, through their normal input limits. Legacy fixtures with no selected stadium keep their prior policy. Hazards emit replayable fixed-tick events for particles and synthesized sound. No live online balance claim.
Validation: 122 tests passed across twenty files with a 15-second calibration allowance, including polygon floor/index validity, non-circular boundaries, goal openings, actual goal ring-out, hazard contact events, one explosion per cycle, warning timing, all-arena finite state/disposal, and unchanged tactical/core regressions. New browser scenario passes page-two selection, compact layout bounds, all four new rendered matches and exits without page errors. Artifacts: docs/measurements/hazard-stadiums.png and stadium-*.png. Typecheck/lint/build passed; final visual rerun tracks warning projection and camera framing.
`nFinal hazard validation: final browser rerun passed all four new stadium render/launch/exit flows after warning-area projection. Non-circular camera framing now includes boundary/goal margins. Final production build passed; localhost remains on port 5183.
