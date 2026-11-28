# SpinForge — Definitive Track 1 Game & Engineering Handoff

**Revision 2.0 | Browser-first 3D arena combat | Hackathon MVP**

This document supersedes all earlier SpinForge drafts. The name is provisional. All numerical values are initial gameplay calibration targets, not measured or manufacturer-rated physics. Follow the companion `SpinForge_Codex_Prompt.md` for implementation order.

## 1. Product vision and non-negotiables

Create an original, skill-based spinning-top battle game inspired by the spirit of early-2000s spinning-top anime: clear arenas, colorful recognizable blades, strategic launches, readable collisions, momentum shifts and dramatic comebacks. The reference is the original era associated with Tyson, Max, Kai and Ray, not a request to reproduce characters, logos, licensed blade designs, music or footage. Use original names, assets and silhouettes.

The player builds a weak starter blade, controls it directly during battles, earns fictional credits, purchases individual components, tunes independently upgradeable attributes and discovers preferred combat styles. A full game loop must be fun without feature flags. Flagsmith later controls two independent product experiments: onboarding equipment exposure and advertisement placement. Do not turn this into an AI release-management or Track 2 project.

**Required:** genuinely 3D browser visuals; a spacious, clean stadium; joystick/WASD directional force; continuously calculated RPM in the thousands; finite stored-energy core and tactical Discharge; meaningful combinations; per-attribute upgrades rather than whole-part or whole-rig levels; 1v1 vs bot and four-top free-for-all; account, wallet, inventory and experiments in later sprints. No real payments, real ad network, online multiplayer, character likenesses or unbounded special powers in MVP. Preserve existing Track 2 code.

Core loop: select components → tune attributes → launch → steer, collide and discharge → win/lose → inspect performance → earn credits → improve the build. Target ~45–90 seconds per battle (hard limit 90s initially); fast restart; allow a practice mode without economy or experiment outcomes.

## 2. Physical blade architecture

Five independently selectable slots. The new **Discharge Core** is a separate central energy reservoir, not the old structural energy core renamed. The structural role moves to the Hub/Lock.

| Slot | Mechanical role | Visual role | Typical tradeoff |
|---|---|---|---|
| Discharge Core | Stores finite energy; governs capacity, power, efficiency, thermal characteristics | Small colored central insert, visible on top | More energy vs mass, heat or delivery speed |
| Strike Ring | Contact profile, attack, defense, drag | Colorful outer sculpted ring/lobes | Aggressive contact vs drag and self-stress |
| Weight Disc | Mass distribution, rotational inertia, knockback resistance | Stacked lower disk, distinct profiles | Rim-heavy stores more energy at equal RPM but launches slower at equal energy |
| Hub / Lock | Structural integrity, balance, load tolerance; houses the core | Compact central chassis around core | Reinforcement vs mass/COM |
| Drive Tip | Traction, steering, bearing losses, stability | Lower pointed, rounded or flat tip | Grip vs spin loss |

All five parts visibly assemble into one blade. Inventory permits owning one instance per item ID in MVP; equipment slots reference owned instances. Every variant has original silhouette and color recipe, not recolor-only duplicates. Component mass and axial inertia are always explicit physical values, never random or stat-level multipliers. Weight is manipulable through selecting light/heavy discs and other components; optionally expose discrete disc ballast presets (light/center/rim) later if explicitly approved, with real mass/inertia changes and tradeoffs. No direct paid Weight +1 upgrade. Avoid silently adding a ballast slot.

Start with 3 variants in each of 5 slots = 243 assemblies; 6 each = 7,776; 8 each = 32,768 base assemblies, before upgrades. Target six per slot if balance and visual milestones pass; do not claim all are distinct. The first three per slot are required; more are catalogue data, not new combat classes.

## 3. Stats and component model

### Player-facing ratings

| Stat | Effect in battle | Upgrade allowed? |
|---|---|---|
| Attack | Conversion of effective contact into enemy spin loss and structural damage | Yes |
| Defense | Mitigates incoming contact damage; capped, not invulnerability | Yes |
| Stamina | Reduces passive/bearing spin loss and improves spin persistence | Yes |
| Endurance | Maximum integrity and structural load tolerance | Yes |
| Stability | Resists impact-induced tilt, improves wobble recovery | Yes |
| Aerodynamics | Reduces speed-dependent rotational drag | Yes |
| Grip | Increases available traction and directional responsiveness, with work/drag cost | Yes |
| Weight (g) | Actual sum of component masses; affects acceleration and inertia | No direct upgrade; component choice |

Do not display or implement Mobility/Recoil as upgradeable ratings. Natural movement and kickback are emergent physical quantities. RPM, integrity, charge and heat are live state, not static upgrades. Core capacity (J), discharge power (W), efficiency and cooling are technical equipment characteristics, visible in comparison; fixed per core variant in MVP, not extra upgradeable player-facing ratings. All seven supported ratings remain independently upgradeable on eligible parts; not every part has every eligible rating. Show unsupported rows as N/A, not buttons. Use a shared modifier schema with optional additive modifiers defaulting to zero. Base physical quantities remain valid positive numbers.

| Part | Eligible upgrades (initial contract) |
|---|---|
| Discharge Core | Stamina, Endurance, Stability |
| Strike Ring | Attack, Defense, Endurance, Aerodynamics |
| Weight Disc | Defense, Stamina, Stability |
| Hub / Lock | Endurance, Stability, Defense |
| Drive Tip | Grip, Stamina, Stability |

Each attribute level 1–5 on each owned component (not on assembled blade; no overall part level). Level applies only to chosen stat's authored upgrade contribution. `effectiveModifier = baseModifier + upgradeStep * (level - 1)`; base penalties remain; every eligible stat has positive step even if base modifier is zero. Fixed reference ranges for displayed 0–100 ratings; do not rescale based on inventory. Define one authoritative mapping from normalized ratings to engine coefficients with caps, no double-counting (e.g. stamina reduces bearing loss, aero controls air drag). Upgrading Grip must not magically improve Attack. Upgrading Endurance may raise both structural capacity and safe RPM through explicit physical mapping; do not covertly change mass/inertia.

Physical definition: massKg, outerRadiusM, axialInertiaKgM2 (or geometry-derived), COM heightM, contact profile, restitution, grip, bearing torque, rotational drag, structural/load tolerance, core specs if slot core, visual recipe. Derive total mass and axial inertia by summation (parallel-axis correction for intentional offset masses), weighted COM, radius from outer geometry, defensive coefficients from stats. Treat axial inertia separately from planar body's yaw inertia. No physics coefficient set to zero where positivity is required. Version catalogue and tuning; validate finite numbers, positive mass/radius/I, core efficiency 0–1, legal slot and upgrade caps. Store inventory upgrade maps, not mutated definitions.

### Catalogue plan (first three of each required)

| Slot | MVP | Extension after tests |
|---|---|---|
| Core | Pulse (balanced), Surge (high power/heat), Reserve (high capacity/slow release) | Coolwell (efficient), Snap (short intense), Steady (safe sustained) |
| Ring | Plain, Fang (attack/glancing stress), Halo (defense/smooth) | Razor (aero), Ram (wide/heavy), Vortex (angled contact) |
| Disc | Basic, Orbit (rim inertia), Dense (mass) | Feather (light), Lowline (low COM), Split (offset tradeoff) |
| Hub | Seed, Anchor (stable), Bastion (durable/heavy) | Featherlock, Flex, Balance |
| Tip | Pin, Rush (high grip/high loss), Glide (low friction/low control) | Brace, Drift, Pivot |

Starter is small/basic-looking and balanced but not guaranteed to lose. Every nonstarter has a specific tradeoff, including expensive items. For example, Fang improves contact damage but incurs higher self-stress; Halo reduces impact but lacks aggression; Orbit stores more energy at equal RPM and resists loss but is harder to accelerate with a fixed launch budget; Dense is harder to displace but turns slowly; Rush is responsive but drains spin; Glide lasts longer but is hard to steer. Use headless matched tests to show these differences. Avoid duplicated variants and global tier multipliers.

## 4. Physics model, units and RPM

### Engineering choice

Use real 3D rendering with Three.js and React Three Fiber; physics remains a constrained planar simulation using Rapier 2D WASM for translational forces/collisions on XZ, plus an explicit rotational energy, thermal, wobble and structural model. The stadium is 3D, with bowl slopes represented by an analytic inward acceleration and visual height function. This is an arcade approximation, not a gyroscope simulator. Do not fake combat with scripted winners or teleport movement. Full Rapier 3D is a future option if planar prototype fails documented gameplay tests; do not build two engines at once. Do not set Rapier body spin to thousands of RPM: its body solves horizontal contacts; visual spin and true gameplay axial spin are independently integrated. A 3D renderer does not require full 3D rigid-body physics.

Use fixed 60 Hz simulation (CCD enabled where appropriate); render interpolated positions. Maintain engine state independently of React. Track angle modulo 2π, velocity, spin energy, omega, RPM, integrity, wobble, temperature, stress exposure, core charge and active status. Calculate RPM from physics **every tick**; the HUD updates at 10–20 Hz from current snapshots, with no invented timer or decorative random RPM. At high speed aliasing is inevitable: use shader/texture radial spin blur and speed-dependent visual interpolation, not slower fake physical speed. Replays store seed/config/input-by-tick; avoid promising bit-exact cross-platform WASM determinism.

### Reference dimensions and physical calibration

| Quantity | Proposed baseline |
|---|---|
| Blade diameter | 0.065 m (visual sizes vary moderately) |
| Total mass | 0.045 kg (range 0.030–0.075 kg) |
| Axial inertia I | 0.000020 kg·m² (range roughly 0.000010–0.000040, verify against geometry) |
| Arena diameter | 1.8 m, ~28 blade diameters; tune 1.5–2.1 m |
| Launch energy budget | 10 J, max power fraction 1.0; spin allocation ~0.85, remaining translational budget capped |
| Typical launch RPM | 6,000–9,000, determined by energy and inertia rather than hardcoded |
| Reference safe RPM | 10,000; per-build tolerance, thermal derating |
| Emergency absolute limit | 15,000 RPM; excess input energy stays stored or is accounted as heat, never silently deleted |
| Spin-out | Below 350 RPM for 0.45s, or zero energy; no resurrection after elimination |
| Max integrity | 100 reference; component-dependent |
| Reference ambient temperature | 25°C; model temperature is a game abstraction |
| Standard initial core charge | Full at launch, e.g. 4 J independently budgeted |

Baseline `E_spin = 0.5 * I * omega²`, `omega = sqrt(2 * max(E_spin,0)/I)`, `RPM = abs(omega) * 60/(2π)`, `L = I * omega`, `theta += omega * dt`. Never independently mutate RPM and energy: energy is authoritative. At I=0.000020, 8,000 RPM is ~7.02 J, 10,000 RPM ~10.97 J. 8.5 J gives ~8,804 RPM. High RPM does not automatically mean more rotational energy across builds: inertia matters. Core charge is distinct from launch energy. Allow CW only in MVP; direction is a future field.

Passive loss per tick: `tauLoss = bearingTorque + linearDrag*omega + quadraticDrag*omega²`; `lossJ = min(E_spin, tauLoss*omega*dt)`; subtract. Stamina tunes bearingTorque, Aerodynamics quadraticDrag, wobble and heat modify the appropriate loss; use positive finite coefficients. Initial calibration bearing torque 0.00008 N·m, linear drag 0.00000020 N·m·s, quadratic drag 0.00000000010 N·m·s², tune from no-input spin tests. Aim for plausible 35–85 seconds depending on build, not exact real-top physics. Avoid multiplicative stacking that makes spin infinite.

### Steering, launch and arena

- Mobile/tablet virtual joystick with pointer capture, dead zone 0.12, release/cancel resets to zero; desktop WASD/arrows and optional actual gamepad later. Map direction to camera-relative ground plane; analog magnitude 0–1; normalize diagonal input. The joystick applies force, never directly sets position or instant velocity. Let players coast when released. Discharge is separate button/Space, not a second arbitrary boost.
- Launch chooses aim and timing/power; physics uses the budget above. Bot uses seeded aim and power. Spawn separated. Camera shows whole playing area and all fighters; use modest zoom, never lose controlled blade. Clear arena bounds and ring-out exits. No invisible death walls.
- `driveForce = input * maxForce * gripFactor * spinFactor * wobbleFactor`; cap by traction and safe speeds. Deduct positive work `max(0, dot(F,v))*dt/efficiency` plus a small steering/bearing cost; scale force to available energy budget BEFORE integration (account work at low v with predicted/midpoint velocity or conservative cap). No energy refund from braking. Higher mass reduces acceleration; grip improves steering but increases loss during hard input. Spin affects steering, not teleport speed. Bowl acceleration bounded and damped; do not add extra scripted velocity every frame. Calibrate ~0.6–1.8 m/s peak travel, readable interactions in 1.8 m arena. Bots use same controls, energy budgets, collisions and core rules.
- Arena bowl height is a visual function h(r), with bounded inward force approximate slope. Use circular or segmented wall colliders and clearly marked ring-out pockets. Exit requires physical crossing through a gap/pocket, not arbitrary near-edge removal. No mid-air movement required initially.

### Collision and damage

Rapier resolves physical translation once. Collect contact events/forces; convert force × dt to impulse only if API reports force; verify installed API, aggregate per unordered pair and fixed tick. Ignore resting overlap, require approach speed/impact threshold; use contact episode + ~0.10s repeat cooldown with genuine separation/re-impact. Snapshot both participants before applying gameplay damage; multi-hit processing independent of iteration order, aggregate then clamp. CCD for high-speed bodies. No second knockback impulse on top of solver. Wobble, damage and spin losses use bounded impact severity.

`S = clamp(J / Jref,0,2)` with initial Jref=0.035 N·s; geometry factor 0.7–1.3 from ring contact phase/lobe profile; use smooth/bounded profiles and test high-RPM phase aliasing (average contact behavior if underresolved). `spinFactor = clamp((L/Lref)^0.5, 0.2, 1.5)`; `Lref=Iref*omega(8000 RPM)`; `strike = S*attack*geometry*spinFactor`. Enemy integrity damage ~`6*strike*(1-defense)`; opposing spin loss ~`0.35 J*strike*(1-defense)`; attacker self-loss ~`0.12 J*S*geometry` and bounded self-stress. These are arcade tuning coefficients, not literal energy exchange; never add spin energy from collision in MVP. Opponent damage cannot be delivered by speed alone without actual contact; high RPM pre-impact can improve available rotational momentum/impact effectiveness, but no automatic linear velocity or guaranteed hit. Geometry and stats must affect head-on/glancing contact differences; preserve symmetry on identical builds. Wall hits have smaller separate loss and wobble. Elimination outcomes: spin-out, burst (integrity 0), ring-out (boundary exit), timeout (rank by documented score e.g. 0.5*remaining spin fraction + 0.5*integrity fraction; exclude unused charge, tie within epsilon). Four-way last active wins; simultaneous last elimination is a draw. Exactly one result event.

## 5. Discharge — signature tactical mechanic

The central core contains a fictional precharged energy store, with a drive coupling that converts stored energy into axial rotation. It cannot recharge during a battle in MVP. This is a sci-fi gameplay device grounded in energy accounting, not a claim that real spinning tops contain such mechanisms. Reset charge/heat for each new match; no carryover stress or consumable purchases. Discharge is available to every player from day one; different cores provide sidegrades.

| Core | Capacity | Max release power | Base efficiency | Identity |
|---|---:|---:|---:|---|
| Pulse (starter) | 4 J | 3 W | 0.80 | Balanced |
| Surge | 3.6 J | 6 W | 0.70 | Short, risky high-power release |
| Reserve | 6 J | 1.8 W | 0.85 | Slower sustained recovery, heavier |

Hold dedicated Discharge button (Space desktop) to release at the core's rated power; release to stop. Support short taps and partial reserve use. Use tick-driven input, min 0.20 s rest between activations to prevent accidental repeat; held button may sustain until empty or safety cut. Charge meter shows actual stored energy, not cooldown timer. Core glow/color accent is restrained, no neon field; soft sound ramps with spin. Bots have bounded simple discharge heuristics and same rules.

### Energy, heat, stress and safety logic

1. Determine requested transfer `Q=min(coreRemainingJ, powerW*dt)`. Derate delivery if heat is elevated or damage high; do not debit untransferred charge. `eta = clamp(baseEfficiency * heatFactor * integrityFactor, 0.35,0.95)`. Example heatFactor = 1 below 55°C, falling linearly to 0.60 at 100°C; integrityFactor = 0.70+0.30*integrity/maxIntegrity. `actualQ = min(Q, max(0,Ehard-Espin)/eta)` after derating. `Ehard=.5*I*omegaHard²`. Subtract actualQ from charge, add eta*actualQ to spin energy; lost energy is coupling heat, not extra rotation. If already at hard cap, transfer zero; show limiter. No direct translation or flat RPM bonus.
2. `safeRPM = baseSafeRPM * clamp(1 - 0.003*max(0,T-50),0.7,1) * (0.8+0.2*integrityFraction)`; baseSafeRPM from build load tolerance (initial ~9,000–11,500). Display safe range/overspeed warning, not hidden randomness. Soft limit is deliberately exceedable; absolute limit is not. Excess centrifugal load grows roughly with omega²: `overload=max(0,(RPM/safeRPM)^2-1)`.
3. Thermal state `T += [kHeat*(couplingLossJ + bearingLossJ*heatFraction + collisionHeatJ) - coolingRate*(T-ambient)*dt]`, with kHeat in °C/J and all source terms in J; use a small fraction of contact loss as retained heat, not whole impact twice. Starter calibration kHeat=12°C/J, coolingRate=0.035/s; tune so typical safe use does not overheat, sustained abuse can. Heat generated by steering loss, friction and discharge; elapsed time alone does not imply overheating. Heat can cool late in a low-input match. Wobble increases friction and heating; stability improves recovery. Thermal thresholds: warm 55°C, hot 80°C, cutoff 100°C; restart only below 85°C and after button release/new press. Thermal cutoff blocks transfer but preserves remaining charge. Temperature is an arcade modeled internal temperature, not real-world claim.
4. `stressRate = kOver*overload^2*(1+kHot*heatExcess)*(1+kWobble*wobble)`; start kOver=12 integrity/s, kHot=.7, kWobble=.5, heatExcess=clamp((T-55)/45,0,1). Subtract dt*stressRate from integrity, and accumulate wobble. Add separate bounded impact damage and stress during collisions. At higher RPM, stronger load risk persists even after discharge is released. Do not punish merely holding at low RPM if cool. Integrity damage can burst the blade; allow risk, not guaranteed catastrophic outcome. Endurance increases max integrity and safe load; no infinite tolerance. High heat also reduces discharge efficiency and slightly increases bearing loss. Clamp all values and report invalid state.
5. Update RPM after all energy changes every tick; maintain debug ledger of initial spin + transferred rotational energy − passive/drive/contact losses = remaining spin (within floating tolerance). Charge decreases exactly by consumed energy; no new charge from friction, impacts, victory, joystick or cooldown. Hard limiter applies to actual input. Do not let eliminated blades revive, even if charge remains.

### Three genuine tactics, not scripted stages

- **Early overdrive:** high initial RPM plus reserve energy can exceed the safe range, increasing contact effectiveness and angular momentum while imposing centrifugal stress and heat. At I=2e-5, 9,500 RPM + 3.2 J effective transfer ≈10,925 RPM; damage depends on tolerance and duration. A full early release is a gamble, not optimal universally.
- **Pre-impact strike:** hold Discharge just before closing a collision to replenish rotational energy and increase spin-based strike factor; time it against opponent trajectory. It does not independently dash, guarantee collision, or multiply attack with a separate ability buff. If missed, the player spends charge for little benefit.
- **Late recovery:** a low-RPM top gains a larger RPM increment from the same energy transfer, because E scales with RPM². At I=2e-5, 3,000 RPM + 3.2 J ≈6,179 RPM. A cool, healthy blade can recover effectively; a hot, wobbling or damaged one may be inefficient, derated or cut off. Recovery must happen before spin-out; no free heal. Holding charge for later is often viable but not automatically optimal.

The same equations govern all timing. Do not implement `if early then damage`, `if late then overheat` logic. Add a practice debug panel with RPM/time, charge, heat, integrity and event marks. Compare early/mid/late releases, cooled vs overheated, high vs low inertia, tap vs hold; require meaningful observable differences and energy ledger tests. Core abilities beyond Discharge (reverse spin, shockwaves, signature effects) are future hooks only.

## 6. Art direction and presentation

**A bright, clean, nostalgic sports-anime arena, not a futuristic robot/neon arena.** Use stylized molded plastic, matte/satin finish, colored component shells, readable solid shapes, subtle outlines, white or warm gray/beige floor, broad circular bowl, uncomplicated rim, clear markings and daylight-like lighting. No industrial metal aesthetic, chrome reflections, neon grids, cyberpunk glow, cluttered stadium props, excessive bloom or particle fog. Material defaults roughness ~0.65–0.85 and low/zero metalness. Optional restrained metallic-looking internal weights only if not dominating the aesthetic. Original visual identity; do not replicate licensed tops or characters. Visual reference is the original anime era's playful color and clear staging, not copied assets.

3D stadium occupies most of screen; use 3/4 overhead perspective or orthographic with shallow perspective-like staging. Tops should be readable at default zoom: at desktop ~30–55 px diameter depending on viewport; if needed tune arena ratio/camera together, never secretly shrink playable arena. Four spawn positions separated. Simple background, optional distant out-of-focus audience only later and only if it doesn't clutter. Workshop shows exploded assembly/rotatable preview with each slot named. Procedural low-poly geometry first, then original GLB assets if useful. Shared ring/core meshes and palette variants; variants must differ in silhouettes and mechanical roles. Collision sparks, dust puffs, radial streaks, sharp impact cues, controlled camera shake and brief emphasis on major hits; not constant effects. High RPM blur must not obscure blade identity. Wobble increases as spin falls, burst scatters parts, ring-out shows exit trajectory. Visual animation must not alter engine timing. Sound from original/generated assets or licensed-safe sources; mute, reduced motion and volume controls.

HUD: large continuously derived numerical RPM (e.g. 8,240 RPM), RPM trend indicator; integrity bar; core charge meter (J or %); heat gauge (normal/warm/hot/cutoff); optional overspeed warning; timer and opponent RPM/integrity; player marker; unobstructed joystick at bottom left, Discharge bottom right. No standalone generic stamina bar required if RPM and spin state are clear; if shown, label spin energy fraction (not linear RPM). Desktop shows controls. Results: winner/reason, credits, RPM history, core discharge moments, max RPM, hits, damage, thermal/overspeed stress, part build and rematch. Keep analytics optional and not visible during gameplay.

## 7. Architecture, performance and correctness

React + TS + Vite (adapt existing repo), Three.js + React Three Fiber, Rapier 2D WASM, Web Audio API, Vitest and Playwright, optional Node backend + SQL or existing backend. No new large framework or 3D asset pack without justification. R3F useFrame updates mesh refs, not React setState per frame; use interpolation from engine snapshots; separate low-rate HUD store. Render and simulation loops have clear single ownership. Dispose geometries/materials only when ownership permits; remove listeners, timers, audio, Rapier world on unmount. Pause simulation when tab hidden or game paused, cap catch-up 5 ticks; no instant fast-forward. On WebGL failure show helpful diagnostic rather than silent Canvas 2D substitute. Adaptive DPR ~1–1.5, simple lights, one modest shadow pass or blob shadows, capped particles, reused meshes, no heavy postprocessing. Initial budgets: ≤150 draw calls in arena, ≤100k visible triangles, ≤2 MB compressed custom gameplay assets excluding libraries; desktop target 60 FPS, low-tier target 30 FPS, measure and disclose device/browser and actual results, not claims. Test desktop and mobile viewport and real device if available.

Engine modules: `domain/catalogue`, `domain/build`, `domain/economy`, `engine/physics`, `engine/energy`, `engine/discharge`, `engine/thermal`, `engine/combat`, `engine/bots`, `engine/replay`, `ui/arena`, `ui/workshop`, `ui/shop`, `ui/results`, `services/auth`, `services/repository`, `services/flags`, `services/events`, `analytics`. Adapt conventions. Types: ComponentDefinition, OwnedPart{statLevels}, BladeBuild, DerivedStats, CoreSpec, BladeState, ControlInput, MatchConfig, MatchResult, GameEvent, WalletTransaction, ExperimentAssignment. Pure interfaces `createMatch`, `step(dt,inputs)`, `snapshot`, `drainEvents`, `dispose`; seeded RNG; replay tick input; freeze versioned config/build at start. Use same engine for bot and player. Simulate headlessly without renderer/network. Provide debug toggles, contact, force, energy accounting, RPM, heat, charge. No infinite loops, NaN, negative balances/energy, duplicate contacts/rewards, or winner based on array ordering. Tests for single and four participants; mirrored seeds and frame-cadence independence. Validate catalogue pairwise differences and sampling of 243+ combinations; report near-duplicate behavior, no guarantee all distinct. Use matched bot control/seed, metrics for acceleration, turning, isolated spin time, impact damage, knockback, charge curve and win matrix. Every variant must produce a measurable intended advantage and disadvantage. Test statistical balance as tuning, not certainty.

## 8. Progression and economy (separate sprint)

Accounts, stable ID, persistent wallet and inventory. Grant starter set + 300 credits once. Example participation 15 credits, victory bonus 25; practice no rewards. Fictional credit packs may be a future simulated purchase experiment; no payment integration. Shop categories five slots, compare stats/weight/core specs, price, tradeoffs, preview. Common 100–180, specialized 200–350, advanced 400–650. Price reflects specialization, not guaranteed strength. All eligible attributes purchased separately: L1 default, L2–5 cost e.g. 80/140/240/400 × tier factor rounded; propose lower early costs after playtest, e.g. 40/80/140/220 to allow meaningful early choices. Upgrade steps authored by stat, e.g. 2–4 rating points per level, cap L5; preserve weaknesses and caps. No all-stat upgrade button. Preview exactly what changes, include unchanged weight and core capacity. Save ownership and upgrades on account. Use server-side transactional ledger/idempotency for purchases, upgrades, initial grants, rewards; reject insufficient balance/invalid slot/unsupported upgrade/max level. Never trust client rewards as production secure: hackathon trusted-local mode can be explicit if no backend, with documented exploit boundary. No pay-to-win real money. Do not fake persistent account when backend unavailable; label demo local mode.

## 9. Track 1 Flagsmith experiments (after combat/economy)

Flagsmith is the experience configuration system, not the analytics database or AI agent. Use stable account identity, weighted multivariate flags, independent experiment assignments, versioned exposure records, typed provider defaults, safe boundary refresh and remote kill switch. No mid-match balance/flags changes; snapshot config. Use actual Flagsmith if credentials available; no secrets in frontend (client SDK key only as intended); server management tokens never exposed. Mock mode explicitly labeled, not claimed live. Provide actual setup instructions and assignment sanity tests.

**Experiment A: formation of equipment preference.** `onboarding_focus_v1` arms ring_first, disc_first, balanced control. Same 300 credits, comparable item costs/value, same starter build and tutorial effort. During first two completed matches, spotlight and present ring choices vs disc choices vs balanced; optional initial purchase must be clearly recorded and not forced. Then identical full catalogue, same UI and prices. Measure subsequent first purchase slot, category spend share, independent stat upgrade choices, cross-slot diversification/entropy, first three/next five matches progression, repeat use, retention. Separate initial forced/spotlight purchase from post-onboarding outcomes; if a group buys a ring earlier this isn't evidence of lasting preference. No uneven reward grants or ads during initial test unless factorial explicitly planned. Sticky assignments; version new experiment rather than reshuffle active users. Track assigned vs exposed.

**Experiment B: mutually exclusive ad placement.** `ad_policy_v1` arms none (control), menu_return, post_win, post_match. Optional random eligible transition only if time permits; do not stack rules for one user. Same mock ad creative and length; initial ~5 s with close, max 1 per match/transition and 2 per session, no ad during active fight, no ad on initial onboarding, cap/frequency applied consistently; `ads_enabled` global kill switch cancels pending ad and closes safely where implemented, never triggers one. Menu_return means returning after a completed match (not all navigation). Post_win only on victory, post_match any result. Eligibility differs, so report assigned-cohort effect and exposed-user descriptives separately, not naive causal comparison by exposure. Log eligible, shown, dismissed, abandonment, next match started, session end, impressions/user, simulated revenue. Track D1 retention only for mature cohorts; use session continuation for live demo. Respect users and provide exit. No real ad vendor or intrusive payment flows.

Run A and B sequentially or assign independently with explicit 3×4 factorial analysis; label small cells and interaction confounding. Dashboard: sample sizes, denominator definitions, exposed vs assigned, purchase category mix, upgrade stat mix, return/continuation, D1 mature cohort, simulated ad revenue (explicit per-impression assumption), match outcomes, build distribution. No fabricated findings, no claimed significance with tiny samples. Synthetic fixtures clearly separate from actual events. Admin-only dashboard, minimal account identifiers, no sensitive traits. Real events have stable IDs, timestamps, experiment assignment/version, match/build/slot context; sample high-volume physics events, log summaries. Suggested events: session_started, experiment_assigned, experiment_exposed, onboarding_completed, part_viewed/purchased/equipped, stat_upgraded, match_started/completed, discharge_started/stopped/limited, match_summary, ad_eligible/impression/dismissed, session_ended. Do not treat flag evaluation as actual exposure.

## 10. Deliverable gates and references

Follow companion prompt. Sprints 0–4 combat and visuals first, 5 economy, 6 onboarding, 7 ads, 8 dashboard and submission. Each sprint ends with actual tests, local demo instructions, unresolved issues and user review. Prioritize 1v1 feel, Discharge balance, clean visuals and actual Flagsmith integration over quantity. No claim of finished gameplay or test results in this design document.

Physics background: OpenStax, [rotational energy and inertia](https://openstax.org/books/university-physics-volume-1/pages/10-4-moment-of-inertia-and-rotational-kinetic-energy), [angular momentum](https://openstax.org/books/university-physics-volume-1/pages/10-5-angular-momentum-and-its-conservation). The centrifugal-load scaling, energy accounting and torque model are physical inspirations; exact numerical stress/heat/damage rules are game design approximations.

Engineering references: [R3F performance pitfalls](https://r3f.docs.pmnd.rs/advanced/pitfalls), [R3F scaling performance](https://r3f.docs.pmnd.rs/advanced/scaling-performance), [Rapier rigid bodies](https://rapier.rs/docs/user_guides/javascript/rigid_bodies/), [Rapier contact events](https://rapier.rs/docs/user_guides/javascript/advanced_collision_detection_js/), [Rapier CCD](https://rapier.rs/docs/user_guides/javascript/rigid_body_ccd/). Verify actual installed package APIs before implementation.
