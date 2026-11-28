# DIME experience configuration

## Current connection status

The existing credential from the recent “Plan hackathon track strategy” chat was located in its original ignored local configuration and reused. Created isolated **DIME** organisation/project on the **Free** plan and **DIME Local Demo** environment. The other projects were left untouched. Only a public client-side environment ID was written to the game's ignored local `.env.local`; the management token was not copied into the game, browser bundle, report or source archive.

The actual `@flagsmith/flagsmith` 12.6.0 SDK reads live assignments. Eight synthetic UUID evaluations returned all three focus arms and four ad policies; three profiles were checked in the browser with equal grants and refresh-stable assignments. A fully rendered post-onboarding match produced one mock impression; the real remote kill switch cancelled it in 4277 ms, and refresh did not repeat it. Ads were restored **off**. Evidence: `measurements/flagsmith-connection.json`, `flagsmith-live-identities.json`, `flagsmith-live-browser.json` and `dime-flagsmith-live.png`. This is live feature-management evidence using synthetic test traffic, not real player preference or ad revenue evidence.

Settings → Experience preview shows **LIVE · Connected to Flagsmith** for new live assignments. Previously enrolled preview/fallback assignments remain sticky and show **LIVE · Saved local assignment retained**. Their original source remains attached to events; they are not relabeled as remotely assigned. If no ID is configured, the labeled local preview remains available, with mock ads off by default.

## Connection and reproduction

1. The local game is already connected to **DIME / DIME Local Demo**. For another checkout, copy that environment’s **client-side environment ID** from the Flagsmith dashboard, not a management API token or server key.
2. Copy `.env.example` to `.env.local` and set `VITE_FLAGSMITH_ENVIRONMENT_ID` to that public environment ID. Restart `npm run dev` because Vite reads environment values at startup.
3. Configure `onboarding_focus_v1` as an enabled multivariate string flag: `ring_first`, `disc_first`, `balanced`, initially equal weights (33.33/33.33/33.34). Configure `ad_policy_v1`: `none`, `menu_return`, `post_win`, `post_match`, initially equal weights (25 each). Configure `ads_enabled` as a boolean flag, **off by default**.
4. Current tests sampled the real weighted assignments; they did not create identity overrides. Exact test UUIDs/arms are recorded in `measurements/flagsmith-live-identities.json`. For a different predictable demo, identity overrides can set three focus and four ad test profiles. The SDK identifies using the stable browser profile UUID. Names, wallet contents and detailed game state are not sent as traits.
5. Use fresh test profiles for each onboarding arm. First two completed career matches spotlight the selected category in Market; all parts, prices, 300-credit grant and starter components remain equal. Purchases are optional. The Market actually rendering the spotlight records exposure once; flag assignment alone is not exposure.
6. After two completions, Market is identical for all arms. Ads are excluded during those first two matches. Begin ad testing on the third completed career match; enable the kill switch only for the ad experiment. `menu_return` waits for a deliberate return to Menu after an eligible completed match; `post_win` requires a victory; `post_match` accepts any completed outcome; `none` never shows one. No rules stack. Maximum one per match transition, two impressions per browser session. Replay, abandoned matches, initial menus and free practice cannot generate rewards/onboarding completions or ads.
7. Turn `ads_enabled` off while the mock ad is visible. SDK polling checks every three seconds; false or a polling error closes the ad safely and cancels its transition. It never triggers an ad. This kill switch is the only live setting applied asynchronously; gameplay/balance and cohort assignments never change mid-match.
8. Refresh after an impression: the claim is persisted before display, so refresh cannot show the same ad again. Interrupted visible ads are marked abandoned when resuming that session. In normal operation the mock creative lasts five seconds and can be dismissed early; impression metadata's five seconds is the creative's planned duration, with actual dismissal time available from event timestamps.

## Assignment, versions and failure behavior

Assignments are persisted per profile and version; changing provider weights does not reshuffle an already assigned profile. A production follow-up must use a new experiment version and explicit migration to change assignment rules for existing users. Do not delete a player's save just to obtain a different arm. New provider failures use balanced/no-ad fallback; an existing assignment remains stable and ads are disabled on runtime network errors. No default flag or cached result grants credits or changes stats.

Existing local profiles import their prior completed career match IDs when first enrolled. They do not replay onboarding, receive a new starter grant or trigger ads on refresh. `legacy_progress_imported` marks these users as excluded from new-player preference-formation analysis.

No management key is included in browser code. Since this remains a trusted browser-local demo, users can edit their own saves/preview configuration. These cohorts/events are not production anti-fraud controls or evidence of causation.

## Events and analysis boundaries

Assignment/exposure records carry profile UUID, experiment versions, arm, provider source and timestamps. Economic events use their committed stable event IDs and log slot, independent attribute, level, credits and phase. Initial/spotlight purchases are separate from subsequent purchases. The preview query reports first subsequent purchased slot, spend by slot, distinct purchased slots, upgrade choices and completed matches. Session and match start events support continuation queries. Wallet persistence remains authoritative locally; a metrics write failure does not undo a successful purchase.

Match completion is deduplicated by match ID. Ad eligibility, impression, dismissal, cancellation and abandonment are persisted and tagged with the assigned policy. Claims serialize in an IndexedDB readwrite transaction, including concurrent tabs. Refresh does not reconstruct an ad opportunity from a past match. One tab's session ID persists across refresh; another tab is a separate session.

Experiments run sequentially per player: first onboarding, then ad placement. Do not treat exposed-user ad metrics as causal cohort effects because eligibility differs by rule. No significance, D1 retention, simulated revenue findings or population conclusions are claimed. Sprint 8 adds Settings → Analytics for a browser-local report with population/source/traffic filters, mature D1 cohorts and explicit simulated-value assumptions. It does not upload metrics into Flagsmith’s native Experimentation beta service.

Official SDK reference: https://github.com/flagsmith/flagsmith-js-client

## Verification

The development preview browser suite sets `sessionStorage.dime-test-preview=true` through an initialization script; this only selects the preview provider in Vite development builds. Normal tabs remain live, and production ignores this test setting. Live browser verification ran in a fresh context without that setting, against the real provider and real management switch.

`npm test` includes real SDK initialization against a labeled HTTP fixture, failure fallback, all three focus arms/four ad rules, exposure and completion deduplication, initial/subsequent purchase distinction, cooldown/cap/kill behavior and the existing physics/economy suite. `npm run test:browser` checks real Market surfaces, persistent identities, no-scroll layout, save/leave guards, an actual rendered post-onboarding match, mock-ad display, kill and refresh behavior. Some browser fixtures execute real engine matches headlessly to prepare prior progress; they are explicitly labeled simulated test fixtures, not human/live-provider traffic.

## Account-based market experiment (current)

`market_roster_v2` and `market_economy_v2` are now live in DIME project 56844 / environment 121614. The server evaluates an opaque account UUID at registration, persists the returned valid values and never changes an existing account's wallet/roster when weights change. Rosters have 33.33/33.33/33.34 allocations; standard/premium have 50/50. Preview or remote failure retains an explicit original source tag. No email, username or password is sent to Flagsmith.

`docs/measurements/market-flagsmith-live.json` records 18 synthetic UUID probes, all three roster values, both economy values and ads off. `scripts/provision-market.mjs` accepts a management-credential file path when explicitly used by an operator, validates the dedicated DIME project/Free organisation and creates only missing market flags. It preserves existing configurations and never prints the credential or copies it into game environment files. A first immediate post-provision read can precede edge propagation; verify returned SDK values before enrolling live traffic.

Use `npm run market:report` for PostgreSQL account-market observations. The older onboarding/ad experiment and browser-local Analytics are historical separate populations. Do not combine their events or treat synthetic probes as players. Premium raises prices and the starter grant together; this is one combined treatment.
