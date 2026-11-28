# DIME — powers, stats and progression

Design version: **power-design-1.0.0**. Status: authored and mathematically audited; not yet applied to the running 2D game or validated against the future 3D contact simulation. The rules/data under `design/power-system-v1/` are an executable specification for the following implementation sprint.

The owner approved the proportion-study-v2 graphics and asked for those designs to be translated faithfully into game models next sprint. The source image SHA-256 is pinned in catalogue.json. Preserve the silhouettes, dimensions/proportions, colors and visible design language. Resolve unseen mounts/undersides without redesigning the approved exterior. This sprint defines all forty component contributions, powers, costs and progression; it does not regenerate art or claim completed meshes.

## Design position

VECTOR and BULWARK are the two aspirational strongest builds. VECTOR has the highest skill/timing ceiling; BULWARK has the strongest forgiving defensive identity. Each receives a base rating budget of 444 points versus 420 for the other six. This is a 5.7% base rating advantage, not an automatic win or an across-the-board stat maximum. Both have explicit counter hypotheses and material/geometry vulnerabilities.

The Clash of Clans reference is the discipline of distinct roles, meaningful progression, approachable actions and ongoing balance review. Supercell describes these in its [design values](https://supercell.com/en/games/clashofclans/blog/news/fpo-clash-of-clans-design-values/) and [gameplay/balance update](https://supercell.com/en/games/clashofclans/blog/news/the-state-of-gameplay-and-whats-ahead/). This document does not claim that new unplayed numbers have already achieved Clash's balance quality.

## Ratings and what they mean

All displayed rating indices use 0–100. A rating is not a damage percentage, guaranteed win probability, hidden force multiplier or substitute for collision geometry.

| Rating | Meaning | What an upgrade may improve | What it must not silently do |
|---|---|---|---|
| Attack | Conversion of a physically valid strike into structural impact pressure | Local striking-surface integrity-damage calibration | Add a second contact impulse, hit an unreachable base, or damage without contact |
| Defence | Protection of the contacted structural surface | Its local material/brace damage tolerance | Apply ring protection to a separately exposed driver |
| Stamina | Spin economy under the relevant operating conditions | Bearing/seal/driver loss behavior | Refill charge or remove real bowl scraping losses |
| Endurance | Structural and safe operating tolerance | Integrity/lock/overspeed tolerance | Increase every other stat or become indestructible |
| Stability | Resistance to unwanted tilt caused by manufacturing/contact behavior | Alignment, bearing play and supported recovery behavior | Force the body upright or change its mass/inertia without accounting |
| Aerodynamics | Low aerodynamic loss/clean running | Surface/air-loss calibration | Change launch energy, grant levitation or ignore drag |
| Grip | Driver traction and control | Its material/contact friction response | Create free motion, erase recoil or steer in mid-air |

Mass, dimensions, center of mass and inertia are separate physical quantities. They do not grow with a stat level. The mass targets are provisional authoring constraints; actual full inertia tensors/clearances must be derived and checked with the game models. RPM follows energy and inertia; it is not a separately purchasable permanent stat.

| Build | A | Def | Stam | End | Stab | Aero | Grip | Power L1/M1 → L10/M5 | Target mass / dimensions |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| BULWARK | 44 | 84 | 66 | 74 | 82 | 44 | 50 | 634 → 754 | 64 g · 78 × 28 mm |
| MONOLITH | 55 | 70 | 48 | 86 | 72 | 42 | 47 | 600 → 720 | 74 g · 68 × 45 mm |
| GYRO | 38 | 54 | 86 | 60 | 78 | 68 | 36 | 600 → 720 | 56 g · 84 × 32 mm |
| NEEDLE | 46 | 40 | 72 | 62 | 52 | 86 | 62 | 600 → 720 | 40 g · 52 × 46 mm |
| RAZOR | 84 | 42 | 48 | 56 | 50 | 66 | 74 | 600 → 720 | 50 g · 70 × 27 mm |
| HAMMER | 86 | 62 | 38 | 76 | 60 | 34 | 64 | 600 → 720 | 78 g · 72 × 42 mm |
| VIPER | 72 | 40 | 48 | 46 | 58 | 72 | 84 | 600 → 720 | 42 g · 56 × 25 mm |
| VECTOR | 72 | 72 | 58 | 64 | 78 | 52 | 48 | 634 → 754 | 60 g · 68 × 36 mm |

## Component ownership and mixing

Eight families × five slots = forty component definitions. Every part supplies a weighted contribution to the seven assembly ratings. A full family reproduces the family row above exactly. The contribution weights below total 100% down each stat column.

| Slot | attack | defense | stamina | endurance | stability | aerodynamics | grip |
| --- | --- | --- | --- | --- | --- | --- | --- |
| core | 5% | 5% | 35% | 10% | 10% | 5% | 5% |
| ring | 60% | 50% | 5% | 15% | 5% | 40% | 5% |
| disc | 20% | 20% | 20% | 15% | 20% | 30% | 10% |
| hub | 10% | 20% | 10% | 55% | 35% | 10% | 10% |
| tip | 5% | 5% | 30% | 5% | 30% | 15% | 70% |

The core determines the active power. The ring, hub, disc and driver contribute actual shape, material/contact behavior and ratings; they do not each add another independently stacking active ability. Mixing preserves the selected core's power. There is no hidden full-family stat bonus.

**Base assembly budget: 444 points.** Sum the unupgraded contributions of the five selected parts. Reject an assembly above 444 rather than silently scaling it down or accepting it at a low level and breaking it later. Upgrade points are excluded from this load check, so a legal assembly stays legal when upgraded. UI should show a simple capacity meter and the exact replacement delta; rejected assemblies can remain a draft but cannot enter battle.

This constrains numerical stacking. It does not establish geometric compatibility or prove there is no strong physical hybrid. Real mass distribution, component reach, driver friction and mixed-part clearances remain separate validation requirements.

Power displayed before a match:

`Power = round(10 × mean(seven installed rating indices)) + mastery bonus`

Mastery bonus M1–M5 is 0 / 5 / 10 / 15 / 20. The score uses the installed build, not the entire inventory, and is frozen with the match configuration. Losing charge or integrity does not rewrite its pre-match matchmaking rating. Power is a broad progression/load indicator, not a promise that a 634 build defeats every 600 build.

Contribution order: Attack / Defence / Stamina / Endurance / Stability / Aerodynamics / Grip. Values below are additive rating points. Costs and mass targets are per individual component.

| Component ID | Contributions in order | Upgradeable tracks | Mass target | Credits | Forge |
| --- | --- | --- | --- | --- | --- |
| bulwark-core | 2.2 / 4.2 / 23.1 / 7.4 / 8.2 / 2.2 / 2.5 | stamina, endurance, stability | 8 g | 250 | 3 |
| bulwark-ring | 26.4 / 42 / 3.3 / 11.1 / 4.1 / 17.6 / 2.5 | attack, defense, endurance, aerodynamics | 24 g | 225 | 3 |
| bulwark-disc | 8.8 / 16.8 / 13.2 / 11.1 / 16.4 / 13.2 / 5 | defense, stamina, stability | 18 g | 195 | 3 |
| bulwark-hub | 4.4 / 16.8 / 6.6 / 40.7 / 28.7 / 4.4 / 5 | endurance, stability, defense | 10 g | 170 | 3 |
| bulwark-tip | 2.2 / 4.2 / 19.8 / 3.7 / 24.6 / 6.6 / 35 | grip, stamina, stability | 4 g | 140 | 3 |
| monolith-core | 2.75 / 3.5 / 16.8 / 8.6 / 7.2 / 2.1 / 2.35 | stamina, endurance, stability | 8 g | 200 | 2 |
| monolith-ring | 33 / 35 / 2.4 / 12.9 / 3.6 / 16.8 / 2.35 | attack, defense, endurance, aerodynamics | 22 g | 175 | 2 |
| monolith-disc | 11 / 14 / 9.6 / 12.9 / 14.4 / 12.6 / 4.7 | defense, stamina, stability | 22 g | 155 | 2 |
| monolith-hub | 5.5 / 14 / 4.8 / 47.3 / 25.2 / 4.2 / 4.7 | endurance, stability, defense | 17 g | 130 | 2 |
| monolith-tip | 2.75 / 3.5 / 14.4 / 4.3 / 21.6 / 6.3 / 32.9 | grip, stamina, stability | 5 g | 110 | 2 |
| gyro-core | 1.9 / 2.7 / 30.1 / 6 / 7.8 / 3.4 / 1.8 | stamina, endurance, stability | 7 g | 190 | 1 |
| gyro-ring | 22.8 / 27 / 4.3 / 9 / 3.9 / 27.2 / 1.8 | attack, defense, endurance, aerodynamics | 10 g | 170 | 1 |
| gyro-disc | 7.6 / 10.8 / 17.2 / 9 / 15.6 / 20.4 / 3.6 | defense, stamina, stability | 27 g | 145 | 1 |
| gyro-hub | 3.8 / 10.8 / 8.6 / 33 / 27.3 / 6.8 / 3.6 | endurance, stability, defense | 8 g | 125 | 1 |
| gyro-tip | 1.9 / 2.7 / 25.8 / 3 / 23.4 / 10.2 / 25.2 | grip, stamina, stability | 4 g | 105 | 1 |
| needle-core | 2.3 / 2 / 25.2 / 6.2 / 5.2 / 4.3 / 3.1 | stamina, endurance, stability | 5 g | 180 | 2 |
| needle-ring | 27.6 / 20 / 3.6 / 9.3 / 2.6 / 34.4 / 3.1 | attack, defense, endurance, aerodynamics | 12 g | 160 | 2 |
| needle-disc | 9.2 / 8 / 14.4 / 9.3 / 10.4 / 25.8 / 6.2 | defense, stamina, stability | 10 g | 140 | 2 |
| needle-hub | 4.6 / 8 / 7.2 / 34.1 / 18.2 / 8.6 / 6.2 | endurance, stability, defense | 9 g | 120 | 2 |
| needle-tip | 2.3 / 2 / 21.6 / 3.1 / 15.6 / 12.9 / 43.4 | grip, stamina, stability | 4 g | 100 | 2 |
| razor-core | 4.2 / 2.1 / 16.8 / 5.6 / 5 / 3.3 / 3.7 | stamina, endurance, stability | 6 g | 180 | 1 |
| razor-ring | 50.4 / 21 / 2.4 / 8.4 / 2.5 / 26.4 / 3.7 | attack, defense, endurance, aerodynamics | 20 g | 160 | 1 |
| razor-disc | 16.8 / 8.4 / 9.6 / 8.4 / 10 / 19.8 / 7.4 | defense, stamina, stability | 14 g | 140 | 1 |
| razor-hub | 8.4 / 8.4 / 4.8 / 30.8 / 17.5 / 6.6 / 7.4 | endurance, stability, defense | 7 g | 120 | 1 |
| razor-tip | 4.2 / 2.1 / 14.4 / 2.8 / 15 / 9.9 / 51.8 | grip, stamina, stability | 3 g | 100 | 1 |
| hammer-core | 4.3 / 3.1 / 13.3 / 7.6 / 6 / 1.7 / 3.2 | stamina, endurance, stability | 9 g | 205 | 3 |
| hammer-ring | 51.6 / 31 / 1.9 / 11.4 / 3 / 13.6 / 3.2 | attack, defense, endurance, aerodynamics | 26 g | 185 | 3 |
| hammer-disc | 17.2 / 12.4 / 7.6 / 11.4 / 12 / 10.2 / 6.4 | defense, stamina, stability | 25 g | 160 | 3 |
| hammer-hub | 8.6 / 12.4 / 3.8 / 41.8 / 21 / 3.4 / 6.4 | endurance, stability, defense | 13 g | 140 | 3 |
| hammer-tip | 4.3 / 3.1 / 11.4 / 3.8 / 18 / 5.1 / 44.8 | grip, stamina, stability | 5 g | 115 | 3 |
| viper-core | 3.6 / 2 / 16.8 / 4.6 / 5.8 / 3.6 / 4.2 | stamina, endurance, stability | 5 g | 190 | 1 |
| viper-ring | 43.2 / 20 / 2.4 / 6.9 / 2.9 / 28.8 / 4.2 | attack, defense, endurance, aerodynamics | 15 g | 170 | 1 |
| viper-disc | 14.4 / 8 / 9.6 / 6.9 / 11.6 / 21.6 / 8.4 | defense, stamina, stability | 11 g | 145 | 1 |
| viper-hub | 7.2 / 8 / 4.8 / 25.3 / 20.3 / 7.2 / 8.4 | endurance, stability, defense | 7 g | 125 | 1 |
| viper-tip | 3.6 / 2 / 14.4 / 2.3 / 17.4 / 10.8 / 58.8 | grip, stamina, stability | 4 g | 105 | 1 |
| vector-core | 3.6 / 3.6 / 20.3 / 6.4 / 7.8 / 2.6 / 2.4 | stamina, endurance, stability | 7 g | 290 | 4 |
| vector-ring | 43.2 / 36 / 2.9 / 9.6 / 3.9 / 20.8 / 2.4 | attack, defense, endurance, aerodynamics | 18 g | 255 | 4 |
| vector-disc | 14.4 / 14.4 / 11.6 / 9.6 / 15.6 / 15.6 / 4.8 | defense, stamina, stability | 19 g | 225 | 4 |
| vector-hub | 7.2 / 14.4 / 5.8 / 35.2 / 27.3 / 5.2 / 4.8 | endurance, stability, defense | 11 g | 190 | 4 |
| vector-tip | 3.6 / 3.6 / 17.4 / 3.2 / 23.4 / 7.8 / 33.6 | grip, stamina, stability | 5 g | 160 | 4 |

The CSV contains the same forty numeric definitions in machine-readable form. Values are additive assembly-rating contributions, not local damage percentages. A part can affect a base stat it cannot subsequently upgrade; selectable geometry/material and upgrade eligibility are different concepts.

## Core powers

There is one primary power control, adapting to the installed core. Six seconds of initial readiness remains. A fresh press activates one committed action; holding does not automatically repeat it. No separate universal free Discharge can be stacked on top of these core modes.

| Core | Action | Reserve / full cost | Duration | Cooldown after action | Strain | Full activations max |
| --- | --- | --- | --- | --- | --- | --- |
| BULWARK | Brace Lock | 4.8 J / 1.6 J | 1.4s | 10s | 28 | 3 |
| MONOLITH | Lockdown | 5.4 J / 1.8 J | 1.6s | 11s | 30 | 3 |
| GYRO | Cruise | 4.5 J / 1.5 J | 2s | 9s | 18 | 3 |
| NEEDLE | Recenter | 3.9 J / 1.3 J | 1.2s | 8s | 20 | 3 |
| RAZOR | Strike Drive | 4.2 J / 2.1 J | 0.45s | 7s | 34 | 2 |
| HAMMER | Ram Drive | 5.2 J / 2.6 J | 0.65s | 10s | 40 | 2 |
| VIPER | Grip Sprint | 4.8 J / 1.6 J | 1s | 8s | 26 | 3 |
| VECTOR | Counterdrive | 4.4 J / 2.2 J | 0.45s + 0.9s arm window | 10s | 34 | 2 |

### BULWARK — Brace Lock

For 1.4 seconds, reduce the calibrated integrity damage of contacts actually intercepted by the strike-ring guard by **20% at M1 → 24% at M5**. Apply this after normal material/impact processing and multiplicatively with other protection, never by adding percentages into invulnerability. Existing collision impulses, recoil and energy transfer still occur. The hub, lower disc and driver do not inherit the guard-only reduction. Steering assistance is reduced 40% during commitment. The core's energy operates the brace/latch; it is not added to axial spin.

The intended strong experience is surviving a correctly faced attack. Its intended vulnerabilities are passive long-spin pressure from GYRO and geometry-dependent undercut attacks from RAZOR. Neither is a coded type-damage multiplier.

### VECTOR — Counterdrive

Arm a **0.9-second** counter window. Arming consumes **0.6 J** and 12 strain immediately. A valid incoming contact on the owner's ring or lower guard disc at closing speed ≥0.25 m/s, with a usable ground reaction, consumes **1.6 J more** and starts a **0.45-second** actuator pulse. A driver/hub hit, slow resting touch or expired window cannot trigger it.

The triggered pulse requests 60% of its useful-work allowance for axial drive and 40% for grounded tilt correction. Efficiency improves **72% → 80%** across mastery. An opponent receives no automatic reflected damage, scripted knockback or targeting force; its response must come from real subsequent contact. Requested correction is bounded, initially targeting a maximum 20°/s rather than snapping upright; real contact feasibility can reduce it further. Steering assistance is reduced 20% during commitment.

A miss loses the arming energy and the full 10-second post-window cooldown; the remainder stays in reserve. A complete successful activation costs 2.2 J, permitting at most two from 4.4 J. GYRO can refuse favorable counters and outlast; NEEDLE is intended to create awkward heights/reach and evade clean guard collisions. The actual contacts must prove those hypotheses.

### MONOLITH — Lockdown

For 1.6 seconds, reinforce hub/lock contacts against calibrated structural damage by **24% → 28%**. This protects the lock, not every surface or the underlying momentum response. Movement assistance drops 25% during commitment. Tall leverage and poor spin economy remain; RAZOR and HAMMER are the intended threats.

### GYRO — Cruise

Release a 1.5 J budget over two seconds. **78% → 86%** can be offered as axial work, subject to real floor reaction, actuator limits and safe RPM. Steering assistance drops 30%. It does not generate charge or erase losses from the exposed oversized disc. RAZOR and VIPER are intended to force active/disc/driver contact rather than allow a free stamina race.

### NEEDLE — Recenter

Commit 1.3 J over 1.2 seconds. **62% → 70%** becomes useful-work allowance, split 20% axial / 80% grounded tilt correction. Begin with a requested correction limit of 15°/s, further bounded by available contact torque. A usable tip contact is required; no mid-air save or orientation snap. Steering assistance drops 20%. HAMMER, VIPER and MONOLITH are intended threats to its narrow/tall geometry.

### RAZOR — Strike Drive

Commit 2.1 J over 0.45 seconds. **70% → 78%** may become axial drive via a physical reaction path. Attack improves through actual surface speed and contact; there is no additional global damage multiplier. Steering assistance drops 30%, so a burst commits the player to an approach. VECTOR's timed counter and NEEDLE's evasive reach are intended answers. Only two full activations fit the reserve.

### HAMMER — Ram Drive

Commit 2.6 J over 0.65 seconds. **58% → 66%** may become useful work, split 30% axial / 70% grounded drive along the committed approach. Steering assistance drops 65%. Integrate bounded forces; do not teleport or replace velocity. The drive motor stops offering additional positive work above its proposed 1.8 m/s control-speed target; collision-induced speed can legitimately exceed that target. BULWARK and VECTOR are the intended answers. A miss spends half the core.

### VIPER — Grip Sprint

Commit 1.6 J over one second. **65% → 73%** useful-work allowance, split 25% axial / 75% grounded drive. During the action the driver may add 0.15 to its authored friction coefficient, capped at 1.02. That can also increase undesirable contact loss: more friction is not universally beneficial. It cannot supply airborne steering and leaves the exposed rubber base vulnerable. BULWARK and MONOLITH are the intended answers.

### Energy, cooldown and strain rules

- Capacity, activation cost, contact window, duration, cooldown, geometry and adverse commitment stay fixed across mastery levels. Mastery improves only the named primary parameter; it never silently adds a third RAZOR/VECTOR full cast.
- Full action cost moves from reserve into a committed budget at activation. VECTOR instead pays arming cost first and commits the remainder on a valid trigger. No in-match recharge. Unused/infeasible/cancelled committed work becomes loss; no cancellation refund loop. Pause freezes simulation time; it does not itself cancel or consume the action.
- Motion powers require a usable floor reaction; an internal motor alone cannot increase the whole top's angular momentum freely in mid-air. The real actuator limits torque/work and may accept less than the authored allowance. The design contract's released-work number is an allowance, not an observed 3D energy delivery result.
- Account exactly: initial core = reserve + committed + released useful-work allowance + loss. The physics adapter must reconcile accepted work/loss against actual body energy without also applying the old separate spin reservoir a second time.
- Strain is a **game index**, not a Celsius temperature claim. Action costs are listed above; prototype cooling is 3 points/s. Activation is blocked at strain ≥85, when its projected strain reaches 100, or while a latch is active. Latch at 100; release only at ≤60. Real drive/contact strain additions require calibration. A latched active motion action cuts out without granting unused work.
- Guard/lock powers change the explicitly game-like structural damage model. They do not delete collision energy, set restitution above one, absorb every physical impulse or simulate material fracture. Their actuator energy does not also become spin energy.
- Respect component safe-speed/force limits; never clamp physical spin to a hidden lower value while displaying a different RPM. No critical-hit RNG, invisible type bonus, time-stage strength change or Flagsmith-based stat advantage.

## Upgrades and long-term progression

Each supported component attribute has independent **L1–L10** progression. There is **no overall part level**. The core's active power separately has **M1–M5 mastery**. One upgrade changes one quoted attribute or one mastery parameter, with exact preview. Mass, collider dimensions, capacity and activation cost stay fixed.

| Attribute level | Whole-stat bonus if all eligible tracks match | Cost from previous level | Cumulative one-track cost |
| --- | --- | --- | --- |
| 1 | +0 | 0 | 0 |
| 2 | +1.8 | 30 | 30 |
| 3 | +3.4 | 45 | 75 |
| 4 | +4.8 | 65 | 140 |
| 5 | +6 | 90 | 230 |
| 6 | +7 | 120 | 350 |
| 7 | +7.9 | 160 | 510 |
| 8 | +8.7 | 210 | 720 |
| 9 | +9.4 | 270 | 990 |
| 10 | +10 | 340 | 1330 |

The bonus column is the assembly gain when all eligible component tracks for that particular stat reach that level. A single part receives its allocated share according to the eligible contribution weights. For example, ring Attack receives the whole Attack allowance; Defence is divided among ring/disc/hub. Integer largest-remainder allocation keeps totals exact and monotonic. Upgrade previews show the specific part's actual delta, not the full-system maximum.

Every part family uses the same per-attribute upgrade prices. One track costs **1,330 credits** from L1 to L10. A complete assembly has 16 supported tracks, costing 21,280 total; M1→M5 adds 1,460, for **22,740 credits** to maximize a complete build after acquisition. This is an optional long-term target, not a requirement before the game becomes enjoyable. Early levels grant most of the bonus at lower cost; late levels are smaller refinements.

| Forge | Cumulative XP | Attribute cap | Mastery cap | New families |
| --- | --- | --- | --- | --- |
| 1 | 0 | L2 | M1 | GYRO, RAZOR, VIPER |
| 2 | 400 | L4 | M2 | MONOLITH, NEEDLE |
| 3 | 1400 | L6 | M3 | BULWARK, HAMMER |
| 4 | 3600 | L8 | M4 | VECTOR |
| 5 | 8000 | L10 | M5 | Further tuning capacity |

Forge is a progression/cap unlock, not another part or a source of hidden in-match stats. It uses earned XP, not a second spendable currency. Core mastery costs M2/M3/M4/M5: **120 / 240 / 420 / 680 credits**. It is not purchased once per activation.

### Acquisition and match rewards

- New profiles retain a single 300-credit starter grant and choose one complete RAZOR, GYRO or VIPER assembly free. The choice is identical across onboarding experiment arms and recorded as a baseline selection.
- RAZOR, GYRO, VIPER unlock at Forge 1; MONOLITH/NEEDLE at Forge 2; HAMMER/BULWARK at Forge 3; VECTOR at Forge 4. Preview remains available before ownership; a locked item is not silently equipped.
- Career completion: 60 participation credits and 20 XP. Victory: +30 credits and +10 XP. The first three completed career matches per day add +30 credits each. Draw receives participation only. Practice, replay, abandoned and duplicate completions grant nothing.
- Thus a normal loss/win gives 60/90 credits; within the first-three daily bonus, 90/120. No required purchase, consumable charge refill, repair bill or paid timer. One currency, visible XP/caps, and no depletion of owned equipment.
- These are the next-version economy rules, not a claim that the current running game already pays these rewards. Reward/grant/daily-bonus writes must remain transactional and idempotent, using the existing local receipt pattern; production would require authoritative server validation.
- Existing-player migration retains wallet/ledger/owned progress. No duplicate 300-credit grant. A new-version starter choice is separately idempotent; it does not reset the selected blueprint.

## Competition and balance gates

For future rated play, consider installed power and player skill, initially limiting power separation to about 6% and freezing the equipped configuration before queueing. This does not claim online matchmaking exists today. A normalized practice/test ruleset exposes all parts and fixed ranks without career rewards so geometry and player skill can be tested separately from grind.

The requested apex builds must still have counters. Initial **unvalidated test targets**: 52–57% equal-skill overall wins for the two apex families; 45–55% for the specialists in a balanced opponent pool. Neither apex should exceed 60% across comparable skill/power segments. Declared specialist counters should be capable of favorable matchups through play. These are investigation thresholds, not generated results or conditions to enforce with hidden handicaps.

Test at L1/M1, an intermediate Forge-appropriate build and L10/M5. Start with ten seeds, mirrored spawns, four input policies and all 28 pairs: 6,720 scheduled fights across three progression checkpoints. Report seeds/policies, raw W/L/draw counts, power, levels, contact regions, energy and match duration; do not substitute the current 2D bot sample or claim independent human observations. Follow with novice, intermediate and experienced human playtests. Check four-top play separately.

Investigate long-spin dominance first if GYRO/BULWARK combinations suppress active play. Check exposed-disc contact, real driver losses, core output and geometry rather than merely increasing everyone's attack. Inspect win rate **and usage**, contact reach, burst/miss cost, encounter length and progression-tier gaps. Preserve several viable routes to success. Balance patches are versioned and applied between matches, never during a fight or differently by onboarding/ad cohort.

Power alone is not a win predictor. The mathematical audit cannot establish 3D clearance, exact material response, skill sensitivity or fun. Grade those on the planned real contact rig. All forty component definitions and the approved graphic reference must remain visible in the next-sprint handoff.

## Existing save and implementation boundary

This specification is isolated from the active 0.8.0 game: no live inventory, wallet, match, experiment assignment or combat coefficient is changed in this sprint. Next implementation adds the 3D engine/model layer and performs an explicit versioned migration. Keep an intact backup of each legacy profile and its original ledger/blueprint.

Proposed legacy part counterparts: Pulse→VECTOR core; Surge→RAZOR core; Reserve→GYRO core; Plain→VECTOR ring; Fang→RAZOR ring; Halo→BULWARK ring; Basic→VECTOR disc; Orbit→GYRO disc; Dense→HAMMER disc; Seed→VECTOR hub; Anchor→BULWARK hub; Bastion→MONOLITH hub; Pin→NEEDLE tip; Rush→VIPER tip; Glide→GYRO tip. Treat these as migration mappings, not permission to silently replace an active loadout today.

Preserve independent legacy rank investment with L1/L2/L3/L4/L5 → new L1/L3/L5/L7/L10. If targets merge, keep the maximum rank for each supported stat. Already owned/mapped upgrades are grandfathered above new acquisition/cap gates; new purchases/upgrades obey their gates. Legacy numeric effects are not directly comparable after the physics/rating redesign. Core mastery starts at M1; no new credit charge or hidden stat bundle accompanies migration.

A migrated draft exceeding 444 base points remains preserved for review, not silently weakened or swapped. Keep the old ruleset/save usable until the player explicitly saves a legal new assembly. New-match registration stores engine/catalogue/power-design versions, geometry IDs, stat ranks, mastery and original experiment provenance. Old replays retain their engine version. Never use an invalid draft in a rated/new-engine match.

## Files and reproducible checks

- `design/power-system-v1/catalogue.json`: numeric source for 8 families / 40 modules, progression, powers, costs, target masses and approved-image hash.
- `design/power-system-v1/rules.mjs`: pure build/upgrade/reward/actuator-budget contract. It applies no physical forces or actual rewards.
- `design/power-system-v1/checks.mjs`: authoring checks for independent upgrades, caps, charge/cooldowns, VECTOR hit windows, strain, cancellation and accounting.
- `design/power-system-v1/audit.mjs`: enumerates all 32,768 assemblies; checks stat-budget legality and exports the component sheet.
- `component-stats.csv`: exact forty-part contributions, prices, unlocks, mass targets and eligibility.
- `power-audit.json`: actual mathematical results and their limits; no fabricated battle win rates.

Run `npm run balance:design`. The result is an authoring check, not proof that these powers/models already work in the current game. The following sprint must pass the 3D contact and save-migration gates before enabling this catalogue in career play.


## Actual authoring-audit result

Enumerated 32,768 possible five-slot family combinations. 29,058 satisfy the base stat budget; 3,710 exceed it and are rejected. Maximum legal base displayed power is 634; maximum fully trained/mastered power is 754. No same-slot component weakly dominates another across all seven authored contributions at equal/lower price. This is a limited rating/price Pareto check; it does not include unproven physics or claim every item has equal practical value.

Eight executable contract checks pass, including the 128 supported component-stat tracks across ranks, non-stacking level changes, charge/cooldowns, hit windows, grounding, cancellation/strain and exact integer energy accounting. No physical 3D win rates have been measured. The approved-image hash matches.
