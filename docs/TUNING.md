# Sprint 0 values — authored, not combat calibrated

Catalogue `0.1.0`; tuning `0.1.0-proposed`. All game coefficients are initial design choices. No matches, spin-duration tests, collision tests or balance measurements have run in Sprint 0.

| Quantity | Implemented foundation value | Status |
|---|---|---|
| Bowl radius | 0.9 m | Procedural visual geometry |
| Bowl height | 0.075 × (r / 0.9)² m | Visual only; no bowl force yet |
| Nominal blade diameter | 0.065 m | Contract; variant silhouettes vary slightly |
| Starter mass | 0.045 kg | Sum of five explicit component masses |
| Starter axial inertia | 0.00001971 kg·m² | Authored sum; not measured physics |
| Ember mass | 0.0475 kg | Sum of explicit component masses |
| Ember axial inertia | 0.00002337 kg·m² | Authored sum |
| Pulse core | 4 J, 3 W, 80%, cooling 0.035/s | Fixed comparison data; no discharge simulation |
| Surge core | 3.6 J, 6 W, 70%, cooling 0.035/s | Fixed comparison data; no discharge simulation |
| Independent upgrade step | +3 rating points / level | Levels 1–5 on eligible stats; no purchase controls |
| Starter normalized ratings | 50 each | Fixed reference baseline; 0–100 clamp |
| Renderer DPR | device DPR clamped 1–1.5; Low = 1 | User-selected cap; not FPS-driven adaptation |
| Planned simulation / HUD | 60 Hz / 15 Hz | Contract only |
| Planned launch budget / spin fraction | 10 J / 0.85 | Not used to animate a launch |
| Planned absolute limit | 15,000 RPM | Contract only |

`coefficients()` is the single proposed rating mapping: Attack .6 + .008r; Defense .1 + .005r; bearing torque .00012 − .0000008r N·m; quadratic drag 1.5e−10 − 1e−12r; max integrity 70 + .6r; safe RPM 9,000 + 20r; wobble recovery .3 + .008r /s; grip .5 + .01r. Stamina and aero act on distinct loss coefficients. These values have not been applied to a battle.

For reference, the tested formula maps 8.5 J at I=2e−5 kg·m² to approximately 8,804 RPM. The UI does not present that reference calculation as a live measurement.

The sample catalogue has **10 component definitions and two authored preview assemblies**. It does not claim the 15-part/243-combination Sprint 3 milestone or distinct balanced behavior for any assembly. All axial inertias satisfy the enclosing-radius bound I ≤ mr²; exact mesh-density integration is deferred. Render meshes are stylized approximations, not manufactured mass distributions.

No physics model or product experiment was changed. Directional control, collision/thermal/discharge calibration, performance profiling and low-tier device testing remain future work.

## Sprint 1 — actual engine calibration (supersedes Sprint 0 loss coefficients)

Version `0.2.0-practice`; catalogue remains `0.1.0`. Physics is planar Rapier 2D 0.21.0, fixed 1/60 seconds. These are arcade model values, not a literal gyroscope simulator.

| Quantity | Implemented value |
|---|---|
| Starter launch at power 90% | 10 × 0.9² × 0.85 = 6.885 J spin; RPM computed from I |
| Launch linear speed | 1.05 × power m/s; also bounded by remaining launch energy |
| Unused launch budget | Unused; not converted into an extra boost or core charge |
| Drive force baseline | 0.085 N × grip × spin factor × speed taper |
| Speed taper | Reduces positive drive work toward zero by 1.8 m/s; does not directly clamp/set velocity |
| Bowl acceleration | −1.15 × planar position m/s² inside r < 1 m |
| Translational drag acceleration | −0.65 × speed × velocity |
| Drive efficiency | 72%; positive predicted work only, including drive acceleration at rest |
| Steering loss | 0.004 W × applied force / 0.085 N |
| Bearing torque mapping | 0.00018 − 0.0000012 × stamina N·m; starter 0.00012 N·m |
| Linear spin drag | 2e−7 N·m·s |
| Quadratic spin drag | 1.5e−10 − 1e−12 × aerodynamics; starter 1e−10 |
| Rim | 96 static tangent cuboids at r 0.915 m, half-thickness 0.025 m |
| Pockets | Four gaps, each 0.18 radians; same angular placement as visual rim |
| Ring-out | Center crosses r > 0.915 + 0.025 + actual component radius |
| Restitution / blade friction | 0.65 / 0.2; solver handles translation once |
| CCD | Hard CCD + 0.55 m predictive range, 4 maximum CCD substeps |
| Contact bookkeeping | Collision-start episodes, ≥0.08 m/s approach, 0.10 s pair repeat floor; no gameplay impulse added |
| Spin-out | Below 350 RPM for 0.45 s, or zero spin energy |
| HUD / catch-up | 15 Hz publication / maximum 5 fixed ticks per frame; pause clears clock residue |

The initial starter bearing torque (0.00008 N·m) left 516.53 RPM after the 90-second timeout. Headless integration estimated approximately 94.33 seconds to delayed spin-out, beyond the intended practice duration. Retuned the shared stamina-to-bearing mapping to the value above; no mass/inertia changes or special timed elimination were used.

Observed calibration, Linux cloud Node 24.22.3, headless Vitest run:

- Identical idle starter pair at 90% power: simultaneous spin-out at **74.6 s**.
- Default Cobalt/Ember setup, seed 42, same bot control policy on both: **74.1667 s**, rival won by spin-out, **4 contact events**, maximum observed speed **0.99361 m/s**.
- The two scenarios together used approximately **536.8 ms** in one run. This includes snapshot/test overhead, is machine/run dependent, and is not a browser frame-time/FPS benchmark.
- Head-on equal-build collisions passed at **1, 10 and 15 m/s** without crossing; closed-rim high-speed bounce and physical exit through a gap passed. This is tested scenario coverage, not proof for every possible trajectory.
- 30/60/120 Hz frame feeds produced identical snapshots after 240 fixed ticks. Same-build replays matched snapshots exactly in tests; no cross-platform bit-exact promise.

Standard CCD alone missed a 10 m/s paired crossing in this installed Rapier version. The predictive range above repaired the reproduced case and passed the high-speed tests. No custom extra collision impulse or forced repositioning was added.

The rotational ledger covers initial spin minus passive and drive sinks. It does not claim total-system energy conservation: launch's unallocated energy, external bowl force, translation drag, solver restitution/friction and future combat sinks are separate modeled effects. There is no spin gain, core recharge, integrity damage, heat integration or Discharge yet. Current integrity and core charge are explicitly unchanged placeholders.


## Sprints 2–3 — current authored calibration (supersedes earlier checkpoints)

Catalogue 0.3.0 / tuning 0.3.0-combat. One shared model applies to bot and player. No physics coefficient is changed by timing labels or match stages. Radius, mass and inertia remain explicit per component; geometry is a stylized approximation, not density-integrated CAD.

- Core Pulse: 4 J / 3 W / 0.80 efficiency / 0.035 s^-1 cooling. Surge: 3.6 J / 6 W / 0.70 / 0.035. Reserve: 6 J / 1.8 W / 0.85 / 0.032, 8 g and -3 grip.
- Coupling power is derated by heatFactor * integrityFactor. heatFactor=1 below 55°C then linear to 0.6 at 100°C. integrityFactor=0.7+0.3*health. eta=clamp(baseEfficiency*heatFactor*integrityFactor,0.35,0.95). actualQ=min(charge,deratedPower*dt,(Ehard-Espin)/eta). Hard=15,000 RPM. Transfer is eta*actualQ; couplingLoss=(1-eta)*actualQ. No recharge or eliminated-state revival.
- Rest 0.20 s between activations; thermal cutoff at 100°C; cooling below 85°C and release/new press required. Holding at the hard limit preserves charge.
- Heat: 12°C/J * (coupling loss + 0.15 passive loss + 0.15 drive loss + 0.12 actual contact spin loss), minus coreCooling*(T-25)*dt. Retained heat fractions are arcade abstractions. Passive loss multiplier=1+1.5*wobble+0.003*max(0,T-55). Drive multiplier includes 1-0.45*wobble.
- safeRPM=(9000+20*endurance)*clamp(1-0.003*max(0,T-50),0.7,1)*(0.8+0.2*health). overload=max(0,(RPM/safeRPM)^2-1). stressDamage=dt*12*overload^2*(1+0.7*clamp((T-55)/45,0,1))*(1+0.5*wobble), bounded by remaining integrity. Wobble gains 0.16*overload*dt and recovers at (0.3+0.008*stability)*wobble*dt.
- Contact severity=min(J/0.035,2); spinFactor=clamp(sqrt(L/(2e-5*omega(8000))),0.2,1.5). Profile Plain=1, Fang=1.2, Halo=0.85; multiply by 0.85+0.15*normalApproach/relativeSpeed and bound 0.7–1.3. Underresolved high-RPM phase is averaged rather than aliased into random lobe hits. Damage=6*severity*attack*profile*spinFactor*(1-defense); opposing spin sink=0.35*sameStrike. Self-loss=0.12*severity*selfStress, self-damage=0.35*severity*selfStress; selfStress Fang=1.3, Halo=0.8, Plain=1. Wall losses capped at 0.12 J and 1 integrity per contact episode.
- Effects for simultaneous contacts are calculated from a shared post-transfer/pre-contact snapshot, accumulated, then applied once/clamped. Rapier translation remains the sole contact solver; contact-force magnitude is converted to impulse by multiplying by fixed dt, as documented by the installed Rapier API.
- Seeded launch aim tolerance = ±0.06*(1-stability/100) radians around requested aim; it never adds launch energy. Bot approach now maintains full directional magnitude while closing, rather than weakening with distance. Same steering/Discharge API and constraints as the player.
- Ledger: initial + coupled transfer - passive - drive - actual contact sink = remaining spin. Consumed charge = coupled transfer + coupling loss. Translational/bowl/solver energies remain outside this axial ledger; no total real-world conservation claim.

### Actual Windows measurements

| Preset | Mass g | Launch RPM at 90% | Isolated idle s | First-step acceleration m/s² | 1 s isolated coupling J |
|---|---:|---:|---:|---:|---:|
| Balanced | 45.0 | 7982 | 74.60 | 1.699 | 2.40 |
| Attack | 45.5 | 7880 | 72.92 | 1.832 | 2.52 |
| Tank | 56.0 | 7502 | 81.43 | 1.325 | 2.40 |
| Stamina | 47.5 | 7257 | 92.17 | 1.369 | 2.40 |
| Nimble | 45.0 | 7980 | 71.98 | 1.852 | 2.52 |
| Recovery | 49.0 | 7386 | 84.48 | 1.514 | 1.53 |

Raw data: measurements/sprint3.json, generated 2026-11-27T12:53:38.649Z. The isolated axial rig uses the same loss/thermal equations and continues up to 180 s; battles stop at 90 s. Launch power stays identical for comparisons. Turning metric is velocity after 0.5 s forward + 0.25 s perpendicular steering; controlled impact rigs use a 1 m/s head-on approach and 12 ticks. All 15 single-part substitutions are recorded. These are model measurements, not manufacturer physics or GPU performance.

60 bot fights, seeds 42 and 137 with spawn assignments reversed: Balanced: 8/20; Attack: 3/20; Tank: 12/20; Stamina: 18/20; Nimble: 1/20; Recovery: 18/20. Earlier weak-approach baseline is retained in measurements/sprint3-before-bot-tuning.json. Recovery initially won 20/20; full-force closing plus seeded stability tolerance yields the current sample. Recovery/Stamina remain dominant in this small policy-specific sample; offensive presets need further human calibration. No claim of universal strategy dominance or statistical significance. Retain the 15-part catalogue until this issue is reviewed.

Examples recomputed: at I=2e-5, 9500 RPM + 3.2 J is 10928.426 RPM (the design's ~10925 is approximate); 3000 RPM + 3.2 J is approximately 6179 RPM. Fixed-energy RPM gain is greater at low initial RPM.


## Sprints 4–5 — presentation and economy

Physics coefficients/catalogue masses and tuning version remain unchanged. Generic session inputs now cover all three bots in four-top mode; replay stores all inputs. Countdown holds simulation paused for 3 seconds, then starts normal fixed 60 Hz ticks without catch-up. VFX never alter the energy ledger. Dust pool 48 instances, lifetime 0.42 s; shake displacement at most 0.0015 m / 8 ticks, disabled with reduced motion. Low-spin tilt is visual only. DPR clamp 1–1.5; samples 120 frames, minimum 8 seconds between automatic changes; mean >26 ms reduces DPR 0.25, mean <17 ms can restore it. No GPU timing claim.

Local economy version 1: starter grant 300 once per UUID; participation reward 15, victory bonus 25; draw 15; practice/replay/abandoned match 0. All credits fictional. Prices: Pulse/Plain/Basic/Seed/Pin 100; Surge/Bastion 180; Reserve 220; Fang/Anchor/Glide 120; Halo 140; Orbit 130; Dense 150; Rush 100. Existing starter parts are already owned; duplicate purchases rejected. L2–5 attribute costs 40/80/140/220. Each eligible level adds the catalogue's authored 3-point contribution only to that attribute; mass/inertia/core specs stay fixed. Expected current level is checked before an upgrade to preserve the quoted cost across tabs. No cost/stat is selected by match outcome or class winner.

Actual cross-tab and frame/CPU numbers are in measurements/sprint5-transactions.json and sprint4-browser.json; these are observations, not proposed targets. Underlying 243-recipe balance measurements remain provisional and are regenerated by the headless balance test.

## Owner redesign — current tuning 0.6.0-combat
Discharge readiness starts at zero and increases by dt/6 only outside active discharge. Activation consumes readiness; holding sustains the existing power/efficiency/heat model until release/empty/cutoff. A subsequent activation needs another six seconds of readiness. This is a coupling readiness gate, not regenerated core energy. Finite joules and the spin/coupling energy ledger are unchanged. Bots use the same gate. Bots now alternate 2.5-second orbit/coast/intercept/recovery windows with physical edge recovery and velocity damping rather than full-time normalized pursuit. Old 0.3.0 bot-win samples are historical; npm test regenerates the sample for the new policy. Launch visuals occur while simulation is paused before tick one. No numerical RPM or collision result is fabricated for animation.

## DIME — catalogue 0.7.0 / tuning 0.7.0-combat

All selectable nonstarter parts now expose authored costs as well as benefits. Catalogue masses, inertias and core specs remain fixed; supported upgrades still affect only the independently chosen attribute. Reserve: stamina +7, grip -7, endurance -3. Surge: attack +4, stamina -5, stability -8. Fang: attack +14, aerodynamics -10, defense -6. Dense: attack +5, defense +6, grip -7, aerodynamics -9. Orbit: stability +3, stamina +5, attack -4, defense -3. Bastion: endurance +15, defense +4, stability -8, stamina -6. Anchor: stability +12, endurance -4, attack -2. Glide: stamina +12, grip -15, stability -6, attack -4. Rush: grip +14, attack +3, stamina -10, stability -4. Halo retains defense +12, attack -9 and aerodynamics +5. Starter parts remain neutral baselines.

The latest regenerated 60-fight two-seed mirrored bot sample records Balanced 8/20, Attack 4/20, Tank 12/20, Stamina 16/20, Nimble 0/20 and Recovery 20/20. This makes the remaining bot-policy/balance limitation concrete; sidegrade penalties alone have not solved stamina dominance. Do not present this catalogue as universally balanced. Full rigs, all 243 recipe signatures and matchup cells are in measurements/sprint3.json, generated 2026-11-27T16:59:47.163Z. Historical values above describe their earlier tuning versions. No experiment variant changes physics, prices or component value.


## Sprint 8 — catalogue 0.8.0 / tuning 0.8.0-combat

Reserve retains 6 J capacity and 1.8 W delivery, but conversion efficiency is now 60% (previously 85%). Its maximum transferable energy is 3.6 J versus Pulse's 3.2 J, with slower delivery, additional mass and greater coupling heat. This gives capacity an explicit cost instead of pairing the largest reservoir with the highest efficiency. Glide's stamina contribution is +7 rather than +12; its grip/stability/attack penalties remain. Physical masses/inertias, upgrade eligibility/costs and all experiment item prices remain fixed across cohorts. New event payloads carry catalogue version and match summaries carry tuning version; historical/mixed-build exports must be stratified before interpretation.

A staggered-bot-phase trial did not improve the dominance issue and was reverted. The original and rejected trial are preserved in measurements/sprint8-before-bots.json and sprint8-rejected-bot-trial.json. Final two-seed mirrored 60-fight wins: Balanced 8/20; Attack 4/20; Tank 12/20; Stamina 17/20; Nimble 0/20; Recovery 19/20. This small bot-policy sample still strongly favors stamina/recovery and does not establish human balance. Attack/control specialists require further human playtesting; no scripted outcomes, free energy or enforced win-rate targets were added. Current rigs/matchups are in measurements/sprint3.json, version-tagged and regenerated by npm test.
