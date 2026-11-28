# Architecture

DIME is a browser-local game. No login server, payment service, ad network or multiplayer server is implied.

- `domain/catalogue.ts` owns fifteen immutable component definitions, fixed physical specifications and independently supported stat levels. `domain/build.ts` validates assemblies and derives physical/rating coefficients. Versioned catalogue/tuning values reject incompatible recordings.
- `engine/physics.ts` owns fixed-step Rapier translation/contact and the axial spin state. Combat, finite-charge Discharge, thermal/wobble and the energy ledger are shared by player/bots. `session.ts` handles timing, input recording/replay and disposal. Rendering reads snapshots; animation and sound do not decide outcomes.
- `ui/App.tsx` owns saved/draft blueprint, lobby/match/result transitions, route guards and bounded overlays. `Scene.tsx` provides procedural meshes; detailed art is deferred. Shared modal keyboard handling contains focus and restores it after closing.
- `domain/economy.ts` is the local validation/idempotency reducer. `services/repository.ts` serializes read/validate/write through IndexedDB readwrite transactions. Profiles, inventory, wallet ledger and career registration/rewards are durable per browser origin. Saves/client outcomes remain editable; production would require authenticated authoritative server validation.
- `services/flags.ts` initializes the actual Flagsmith SDK using a public environment ID and stable profile UUID. Assignment is validated/persisted once per experiment version. Runtime polling applies only the ads kill switch. Management credentials remain in their original private configuration outside this game. No trait payload includes profile names or wallet/build contents.
- `domain/experiments.ts`, `experienceStore.ts` and `useExperience.ts` record assignment, actual exposure, purchase phase, career completions, sessions and idempotent ad claims. Claim-before-display prevents refresh duplicates. Result settlement blocks new-match/navigation races. Practice/replay cannot complete onboarding or earn rewards.
- `domain/analytics.ts` is a pure, deduplicated report query. It separates original assignment source from traffic type; legacy imports are excluded from new-player cohort analysis. Reports are browser-local. `analyticsExamples.ts` generates clearly labeled illustrative events in memory only: it never writes saves or calls Flagsmith.

## Analytics definitions

Assigned and exposed counts are distinct. The population selector explicitly chooses one; exposed comparisons are descriptive because eligibility differs. Filters separate Flagsmith, preview and fallback assignments. Recorded local play is unverified traffic, not proof of humans. Synthetic-marked profiles and historical engine-fixture profiles are a separate scope; example data is a third, temporary view.

Onboarding ends after two unique completed career matches. Later purchases, slot spend and independent stat upgrades exclude initial purchases. First later slot uses timestamp order; repeated event IDs are deduplicated. Diversity is mean distinct later purchased slots among later buyers, with its buyer denominator shown. Match counts exclude practice/replay instrumentation.

Onboarding continuation means a start/session after onboarding completion. Ad assigned-population continuation follows the third completed match; ad exposed-population continuation follows the first impression. The denominator is profiles with that boundary. Counts are observed so far, not mature-window retention estimates. A session is a tab-session UUID, retained across refresh; another tab/session has another UUID.

D1 means a session in [24h, 48h) after assignment. Only profiles whose entire 48h window has elapsed enter the denominator. Immature profiles are shown separately. Zero eligible users displays N/A. No lift, significance, causal result or actual revenue is inferred. Mock value assumes $2 per 1,000 impressions and is explicitly simulated. All ads use fictional creative; this value never enters player credits.

New events carry catalogue version; match summaries also carry tuning version. Historical events can have unknown versions. The exported report lists versions; mixed builds must be stratified before interpreting effects. There is no population-scale backend or native Flagsmith Experimentation metrics ingestion in this prototype: live Flagsmith manages feature assignments, while this report queries local application events.

## Current boundaries

No physical-device FPS/touch/audio acceptance, online accounts, anti-cheat, human preference effect, final game balance or production security is claimed. Procedural art and one arena remain intentional current scope. Track 2 source was not supplied in this game directory and its remote release workflow was not modified.
