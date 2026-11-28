# SpinForge — Sprint 1 practice checkpoint

Original 3D spinning-top arena built with React, TypeScript, Vite, Three.js, React Three Fiber and Rapier 2D. **Practice now runs real fixed-step movement, planar contacts and energy-derived RPM.** Combat damage, heat, Discharge, accounts, economy and Flagsmith experiments remain later sprints.

## Run on your computer

Use Node.js 22.12+ (Node 24.22.3 used for checks here). Stop the old Sprint 0 server with **Ctrl+C** before starting this version on the same port. Extract this source archive into its own folder, then open a terminal in its `spinforge` folder:

```sh
npm ci
npm run dev
```

Open **http://localhost:5173/#practice**. Dev port 5173 and strict-port handling are now in the script; no forwarded command-line flags are required. This also avoids the argument forwarding issue seen in your PowerShell output.

On Windows, double-click **Start-SpinForge.cmd** instead. It installs dependencies if Rapier is absent, then runs `npm run dev:open`. Keep the terminal window open. The Windows launcher is not execution-tested in this Linux workspace.

`/workspace/spinforge` is the Codex cloud path, not a path on your computer. Cloud browser tooling still fails at startup, so no remote preview or server is claimed to be running. Use the extracted local project.

## Play the checkpoint

1. Open **Practice arena**. Choose a seed, launch power and aim, then select **Launch match**. If you want to use Ember yourself, select it in Workshop before entering Practice.
2. Steer with **WASD**, **arrow keys**, or the analog pad. Directions map to the arena camera. Release to coast; diagonal movement is normalized. There is no teleport or generic boost.
3. RPM is calculated from rotational energy and component inertia every simulation tick. The HUD samples it at 15 Hz. Steering spends spin energy. Integrity is visibly a placeholder; Discharge/heat/damage are not implemented.
4. Pause with **Escape** or **Pause**. Leaving the window or hiding the tab also pauses and clears controls. Resume explicitly. No long hidden-tab catch-up occurs.
5. Watch for a physical ring-out through an orange rim gap or spin-out below 350 RPM for 0.45 seconds. Timeout is 90 seconds; ranking uses remaining spin fraction (50%) plus unchanged integrity fraction (50%), with ties within 10⁻⁶ drawn. Practice gives no credits.
6. After a result, use **Rematch**, **Replay inputs**, or **View results**. Replay uses the frozen launch/build config and recorded per-tick inputs, including bot inputs. Live steering is ignored during replay. **Save replay JSON** exports a recording; importing external JSON is not implemented.
7. Enable **Telemetry** to inspect actual force, velocity, RPM energy, passive/drive loss ledger, contact impulses, step count and recent events. Paused telemetry describes the last simulated tick.

Routes: `/#home` (static equipment/arena overview), `/#workshop` (orbit/exploded component preview), `/#practice` (live simulation), `/#results` (last completed result in this page session). Page refresh clears in-memory matches/results. No persistent account is implied.

## Validation

```sh
npm run typecheck
npm run lint
npm test
npm run build
```

The meaningful headless tests cover physical/upgrade validation, seeded inputs, fixed-step energy/RPM, force-based steering/coasting/mass, diagonal cancellation/deadzone, conservative steering work at rest, empty energy, 30/60/120 Hz render cadence, catch-up limits, identical same-build replay, CCD contacts at 1/10/15 m/s, closed-rim bounce, actual pocket exit, resting-overlap contact suppression, delayed spin-out, simultaneous draws, timeout, exactly-once result emission and ten session disposal/pause/replay cycles.

`npm test -- tests/session.test.ts --reporter=verbose --silent=false` prints the calibration measurement. These are **headless engine results, not GPU or browser performance measurements**.

## Manual browser review still needed

Browser tooling fails before opening a page (`the gaas-browser node_repl sandbox cannot be disabled`). No screenshots, console inspection, desktop/mobile rendering, real-device controls, visual interpolation, FPS or draw/triangle budgets were verified here.

- At 1440×900, launch and inspect actual top movement/RPM. Hold one key then release; verify coasting. Hold opposite keys and diagonal combinations. Click a slider while playing; ensure keys edit it instead of steering.
- While steering, switch tabs/windows, then resume. Check for cleared inputs. Escape/Pause should stop the timer and physics.
- At 390×844, use the pad, release outside its bounds and cancel a touch; verify clearing and no stuck steering. Check the HUD, overlays and telemetry for overflow. Blades retain physical scale; close inspection remains available in Workshop.
- Repeat rematch ten times, change routes and return; inspect browser console for errors and verify no duplicate loops, input listeners or stale worlds.
- Finish a round and replay it. The same launch and controls should reproduce the result on the same build. This is not a bit-exact cross-platform Rapier guarantee.
- Exercise low quality/reduced motion and WebGL failure. Physics should be independent of visual motion settings. Context loss pauses the match and asks for reload.

## Architecture and boundaries

- `src/domain/catalogue.ts`, `build.ts`: versioned five-slot definitions and legal independent stat levels; physical mass/inertia are equipment properties. Only two preview assemblies exist; no 243-build balance claim.
- `src/engine/physics.ts`: frozen match config, Rapier world, physical rim, per-tick force/energy integration, contact event aggregation, elimination and result lifecycle.
- `energy.ts`, `input.ts`, `bots.ts`: passive loss, steering energy budget, normalized/camera-relative input, deterministic bot using the same input API.
- `clock.ts`, `session.ts`, `replay.ts`: fixed 60 Hz ownership, interpolated snapshot pair, 15 Hz HUD publication, pause/reset, input recording and headless replay.
- `src/ui/Scene.tsx`: real 3D meshes, static/light bowl, live interpolated positions and energy-derived axial phase with radial blur. No per-frame React state updates.
- `src/ui/Practice.tsx`, `Results.tsx`, `App.tsx`: launch/controls/HUD/results and preserved workshop/home. Physics loads only when Practice is opened.
- `docs/TUNING.md`, `docs/IMPLEMENTATION_LOG.md`: actual calibration, decisions, checks and open gates. Original design/master prompt remain unchanged.

No commits, pushes, deployment, paid services, external accounts, real ads or Track 2 changes. Browser approval and game-feel tuning remain open. Next: Sprint 2 combat and Discharge after this checkpoint is reviewed.
