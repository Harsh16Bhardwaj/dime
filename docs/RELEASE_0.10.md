# DIME 0.10: learn, reliable powers and four new blades

The first visit opens a four-part interactive lesson: MOVE, CLASH, HEAT and POWER. Skip is available; HELP replays it. PRACTICE enters free practice, which does not spend credits or earn rewards. The tutorial never changes an account wallet or real core reserve.

Win by stopping, bursting or knocking out rivals. WASD/arrows or the joystick steer. Shift dashes and Q braces. Hits to an exposed tip cause major damage. Integrity is the large bar; RPM is spin speed; CORE is finite power energy; HEAT is mechanical strain.

Hits, hard turns, dashes and powers add heat. Coasting cools it. At 100% strain, drive force drops to 35% and powers lock until strain cools to 60%. A cast is also refused at 85% strain or if its heat cost would reach 100%. The bars have explanations and the HUD reports the current cause.

Powers unlock six seconds after launch. Space or POWER activates the equipped core and disc. Each core has a different energy cost, heat cost, duration and cooldown. Core does not refill during the round. LOW CORE means the remaining reserve cannot pay for another complete cast; missed counter arming still consumes energy. Vector arms a counter rather than giving an immediate boost; an eligible incoming hit must arrive within its new 1.8-second window. ARMED, ACTIVE, WAIT, TOO HOT, NEED GRIP, RECOVERING, LOW CORE and CORE EMPTY now come from the same authoritative rules in both modes. Brief upright ground-contact gaps have 120ms of forgiveness; sustained flight does not grant power.

## Multiplayer

Action counters survive both gateway and database movement-packet coalescing. The match authority consumes each action once. Held keys cannot manufacture repeated casts. Inputs acknowledge their applied sequence. NET measures input acknowledgement round trip; a delayed snapshot stream reports CONNECTION SLOW.

The client buffers 90ms of remote snapshots and bounds extrapolation to 100ms, with no extrapolation before launch or after results. It rejects older snapshots and keeps visual estimates separate from authoritative physics, core and results. Active gateway/worker polling is 40ms; idle cadence is unchanged. Gateway input/heartbeat/delivery queries overlap, and worker room-status writes occur only on changes. This reduces serial database waits but still uses the existing PostgreSQL bridge; it does not eliminate geographic latency or replace it with direct UDP.

## New roster

| Blade | Role | Core | Disc | Base price |
| --- | --- | --- | --- | --- |
| Aurora | Cooling/endurance, wide exposed disc | Cold Start | FROST: faster cooling during power | 1120 CR |
| Titan | Heavy guard, broad eight-shoulder ring | Iron Guard | FORTIFY: ring protection and knockback resistance | 1400 CR |
| Wraith | Light evasive, narrow swept ring | Rebound | PHASE: first-hit sidestep | 1050 CR |
| Comet | Swept burst attacker, two full casts | Meteor Drive | PUNCH: paid strike impulse | 1260 CR |

All four have 420-point base budgets, distinct masses/proportions, five interchangeable components, existing stat upgrades/mastery rules and real server-priced purchases. Premium cohort prices still apply. No existing starter inventory, credits, ownership or saved levels are reset. Original design-v1 fixtures remain separate; runtime uses design/power-system-v2/catalogue.json.

Four seeded synthetic bouts against Razor lasted 40.0–81.7 seconds with 18–23 contacts. All four lost that single fixture. This is useful regression evidence, not a human balance claim or justification for their price. Wider balance and physical-device playtesting remain necessary.

## Acceptance

159 unit tests passed, including one-frame action delivery, no duplicate spending, explicit lock reasons, stale snapshot rejection, bounded smoothing and all new assemblies. Existing account/shop/team browser flows passed; tutorial and all-four-market-preview checks passed separately. A cross-region local database diagnostic measured 2560ms for power acknowledgement; it is deliberately reported separately from the hosted acceptance target of 1500ms. The hosted two-seat test acknowledged the coalesced power presses in 437ms and spent core once per player. This is one synthetic fixture, not a latency guarantee. All five public browser flows, three account/economy/reward server scenarios and the four-client room scenario passed.
