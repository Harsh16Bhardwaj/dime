# DIME — accounts, progression and multiplayer

These three implementation sprints build on the existing eight-family 3D game. Development labels do not appear in the player interface.

## Sprint A — accounts and persistent economy

Implemented: Neon PostgreSQL schema/migration; username/email/password registration and login; salted scrypt credentials; hashed opaque sessions; origin checks and rate limits; persistent inventory, equipped build, levels, wallet transactions, operation receipts and W/L/D. Three complete starter blades replace the temporary unlimited-credit sandbox. The workshop offers owned parts and saves to the account. Guest practice remains independent and old browser saves are retained.

Acceptance: register and sign in case-insensitively; reload retains inventory/equipment; simultaneous retries charge once; invalid ownership and client-submitted rewards are rejected; password plaintext is never stored. Integration and rendered browser checks exercise the live database using temporary accounts.

## Sprint B — market and measured progression

Implemented: 40 family parts and eight complete-blade offers; missing-part-only bundle pricing; preserve existing upgrades; supported-stat upgrades, Forge caps and core mastery; live Flagsmith starter roster and combined price/grant assignment; sticky versioned cohorts; deduplicated assignment/exposure/purchase/match telemetry. A private operator report aggregates without PII and separates original assignment sources. Account UI includes Forge progress and a paginated credit ledger. Results show persisted server duels.

Acceptance: each cohort starts with exactly three families and can afford a fourth basic family; bundle sum matches individual prices; no negative balance; idempotent purchase receipts and complete ledger sums; fallback cannot masquerade as live. Eighteen synthetic live UUID probes returned all three rosters and both economy arms; ads remained disabled. This is integration evidence, not a measured player behavior result.

## Sprint C — real duels and social play

Implemented: authenticated WebSocket connections; same-stadium matchmaking; friend requests/acceptance/removal and presence; private friend invitations; server-generated CPU opponents and randomized launch positions; shared 60 Hz Rapier simulation; 15 Hz snapshots plus contact events; bounded/ordered inputs and stale-input neutralization; seat-correct HUD and outcomes; launch countdown; reconnect grace; server-settled wins/losses and rewards. Practice, Sandbox, Offline and Online are distinct choices. Match data and input frames are saved in PostgreSQL. No fake online opponent is substituted when the queue is empty.

Acceptance: two independently authenticated browsers buy/save equipment and join one room; controls run against the same server state; equipment cannot change mid-match; invite permissions are enforced; quitting yields the correct opponent win; rewards cannot be fabricated by submitting a result. Test also covers queue pairing, CPU mode and private invitations. Finished results become navigable only after the transaction commits.

## Reward rules

Completed duel: 60 credits, plus 30 for a win. Completed duel: 20 Forge XP, plus 10 for a win. Draws receive the base amounts. Disconnects and voluntary forfeits: zero currency and zero XP, with the appropriate loss/win counters. Practice and Sandbox never alter the account. Currency sinks are acquisition, stat levels and core mastery. No purchased real-money currency, gambling stake or cash payout is implemented.

## Boundaries and next release

The match host is one Node process and game rooms are memory-resident. Persistent account/economy state is transactional; unfinished matches cannot resume across a server restart. Public deployment, email verification/recovery, multi-node room routing, reconnect across host failures, latency compensation, ranking/season design and large-player-load validation remain release work. Local CPU/opponent selection varies by unlocked progression tier; it is not skill-based online ranking. Historical local preview/ad analytics are separate from the account experiment.

The market experiment's combined price/grant change preserves initial purchasing power. Its current descriptive report supports comparing the combined treatment; it cannot isolate a price-only or grant-only causal effect. Record real player sessions before interpreting study outcomes.
