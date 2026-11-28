# SpinForge — Sprints 1–3 local checkpoint

Original 3D spinning-top practice game. This preserves the supplied Sprint 1 engine and adds combat, finite Discharge, thermal/structural safety, replay telemetry, and a modular workshop. Catalogue 0.3.0; tuning 0.3.0-combat.

## Start on this Windows PC

Double-click **Start-SpinForge.cmd**. Or open a terminal in this folder:

```powershell
npm ci
npm run dev
```

Open **http://127.0.0.1:5183/#practice**. The earlier Sprint 0 server on port 5173 is separate. Port 5183 is explicit in the scripts; avoid forwarding additional npm flags with this PowerShell/npm setup. Keep the server terminal open. After waking the PC, use the launcher again if needed. The delivered source does not depend on a persistent agent process.

Node 22.12+ required. This checkpoint was tested on Windows with Node 22.13.1 / npm 11.1.0. No accounts, purchases, remote gameplay services, real ads or feature flags are included in these phases. Practice grants no rewards. Workshop selections, matches and results are in memory until reload.

## Play and inspect

1. In **Workshop**, choose one of six presets or select any of the three variants in each of five slots. All 15 parts are free for practice. Independent eligible L1–5 attribute previews carry into the match; unsupported attributes show N/A. Compare against a pinned assembly. Mass/inertia/core characteristics do not change with attribute level.
2. Orbit, zoom and explode the 3D assembly. The turntable is a visual preview. Core/ring/disc/hub/tip variants change geometry as well as color.
3. Enter **Practice arena**, choose seed/power/aim, and launch against the same Ember rival. WASD/arrows or the analog pad apply physical force; release to coast. Hold **Space** or **Discharge** to spend finite core energy. There is no other boost.
4. Watch actual RPM, core joules, integrity, temperature, safe RPM and limiter reasons. Thermal cutoff requires cooling below 85°C plus release/new press. A minimum 0.20-second rest prevents rapid repeated activation. Core charge never recharges during a match.
5. **Telemetry** shows the spin ledger, forces, contacts, wobble and stress. Charts use 90-second horizontal axes; green marks are Discharge starts and orange marks are contact. Escape pauses. Blur/hidden tab clears controls and pauses; resume explicitly.
6. Finish by spin-out, physical gap exit, burst or 90-second decision. Timeout uses 50% remaining launch-spin fraction plus 50% integrity fraction, excludes unused core charge, and ties within 1e-6 draw. Simultaneous elimination produces a draw. Results include build, energy, core, temperature, damage and history. Replay uses the frozen config and recorded input ticks; JSON export is available. Importing arbitrary recordings is deferred.

## Three repeatable Discharge demonstrations

Use seed 42 and a chosen build; select a fixture before restarting. These are explicitly controlled practice initial states, not claims that a full match has already elapsed.

- **Early overdrive** starts the player at 10,000 RPM. Hold Discharge immediately and observe RPM exceeding the state-dependent safe range, then stress accumulating. Endurance, inertia and core choice change the outcome. Releasing Discharge does not erase overspeed stress.
- **Pre-impact strike** starts at 6,800 RPM on a closing trajectory. Pulse Space just before contact. Compare with an identical seeded run without Discharge; momentum affects bounded damage only on actual contact. A missed approach still spends charge.
- **Cool recovery** starts at 3,000 RPM and ambient temperature. Hold Discharge promptly, before elimination, and compare RPM gain with the early fixture. It is deliberately vulnerable to the approaching rival. Headless fixtures additionally test hot/damaged recovery, cutoff/recovery and high/low inertia.

## Checks and measurements

```powershell
npm run typecheck
npm run lint
npm test
npm run build
npm run test:browser
```

47 headless tests cover prior control/CCD/replay behavior plus core energy accounting, heat/rest/cutoff, overspeed, bounded contact damage, simultaneous burst/draw, all 243 recipes and all eligible per-stat upgrades. The balance test writes docs/measurements/sprint3.json and runs 60 actual bot fights (two seeds, both spawn assignments). It takes tens of seconds on this PC. The Workshop simulator runs the same sample in a disposable local worker.

Browser checks use installed Chrome on Windows, or PLAYWRIGHT_CHROME_PATH when supplied. On another platform install the matching Playwright Chromium browser with `npx playwright install chromium`. Tests exercise real WebGL, workshop selection, keyboard/pointer Discharge, pointer release, mobile viewport overflow, ten restarts, the worker matrix, a completed standard fight and its replay/results.

Actual JSON and screenshots are in **docs/measurements/**. Chrome 158.0.8127.88 ran headlessly at 1440×1000 and 390×844. Mobile checks used mouse-generated pointer input at the mobile viewport, not a physical touch device. No FPS, GPU timing, real-device responsiveness or owner game-feel acceptance is claimed. The observed arena counter was 46 draws / 18,016 triangles in captured play; this is not a whole-session performance benchmark. Three.js emits a non-failing Clock deprecation warning through R3F. Production builds retain large Three/Rapier library chunk warnings.

## Calibration limits

243/243 recipes validate and have distinct derived signatures; this does not prove 243 distinct play styles. Mass spans 44.0–58.5 g. The isolated starter spin-out rig measured 74.60 s; Stamina measured 92.17 s (the isolated rig intentionally runs beyond the 90-second battle limit). Sample results still favor Stamina and Recovery over aggressive presets. This is a documented balance defect for further human playtesting, not a balanced-game claim. Capacity/power/efficiency preserve the specified core sidegrades. The earlier bot sample and revised approach sample are both retained; no part expansion beyond 15 was attempted.

Exact equations and authored values are in docs/TUNING.md; actual run details and limits are in docs/IMPLEMENTATION_LOG.md. Rendering is 3D; physical translation is Rapier 2D with custom axial rotation, heat and structural state. No second custom translational impulse is applied. Fixed 60 Hz simulation and 15 Hz HUD stay separate from React rendering. Same-build replay is tested; cross-platform bit-exact WASM determinism is not promised.

Routes: /#home, /#workshop, /#practice, /#results. Source modules separate domain/build, physics, energy, combat, thermal, discharge, bots, replay, session and worker balance tooling. No Git checkout or Track 2 source was supplied, so no commit/push or Track 2 regression claim is made. Later Sprints 4–8 remain outside this checkpoint.
