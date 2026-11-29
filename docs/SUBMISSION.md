# DIME — Toggle Wars submission

Captioned demo: https://dime-kappa.vercel.app/demo/

**Track 1: real A/B experiment with explicitly simulated traffic.**

- Game: https://dime-kappa.vercel.app/
- Experiment demo: https://dime-kappa.vercel.app/#lab
- Source: https://github.com/Harsh16Bhardwaj/dime (currently private; judges need access)
- Native experiment: DIME synthetic shop entry, Flagsmith experiment **2056**, feature `dime_shop_entry_v1`, primary metric `dime_native_purchase` (occurrence).

## Pitch

DIME is a 3D spinning-top arena game with persistent accounts, modular equipment, an earned-credit market and authoritative multiplayer. We use Flagsmith to ask a specific product question: does showing an affordable component combo before a complete blade make the first shop purchase more accessible?

The experiment is native to Flagsmith, including keyed variants, SDK exposure events, a purchase metric, the managed warehouse and provider-computed results. Our game includes a public evidence dashboard and an isolated shop demo. A protected operator dashboard manages scoped flags with stale-state protection, readback verification, an audit trail and rollback.

## Primary experiment

**Hypothesis:** within a declared spending-cap model, opening on a 310-credit combo instead of a 700-credit complete blade increases the probability of a first successful purchase.

Control opens BLADES on NEEDLE. Treatment opens DEALS on STRIKE. Both have the same 700-credit wallet, three starter blades, prices and inventory. The initial shop tab changes; all tabs remain reachable. The synthetic batch uses one initial card inspection per visit, so it deliberately measures affordability under that policy, not browsing behavior or human persuasion.

360 separate synthetic identities were assigned by the running Flagsmith experiment. An independent seeded spending cap between 200 and 850 credits is generated before the purchase decision. The shared game economy must accept a receipt before `dime_native_purchase` is emitted. No database player account, reward, win or wallet is fabricated. SDK events carry real send times and synthetic metadata.

| Arm | Exposed | Successful purchases | Rate |
| --- | ---: | ---: | ---: |
| Blades first | 181 | 40 | 22.1% |
| Deals first | 179 | 155 | 86.6% |

The native provider snapshot at 2026-11-29 03:13:02 UTC reports 291.8% relative lift, a 95% credible interval of 182.0%–401.7%, and chance to beat control greater than 99.99%. These are **synthetic results that follow the affordability model**, not estimates of real audience conversion. All 360 SDK ingestion batches returned HTTP 202. Provider exposure and conversion counts match the receipt evidence. No identities were excluded in that exposure snapshot. The provider's SRM p-value is null; we do not claim an SRM test passed.

**Decision:** the integration is working and ready for a real pilot. Do not promote the simulated winner as proven player preference. Pre-register a real-player metric and guardrails, hold other economics fixed, and choose audience size from pilot baseline rates. Browser sandbox visits occur after this frozen batch and can increase later provider counts; exports are timestamped snapshots, not a live scoreboard.

## Supporting sensitivity studies

The RESULTS/RUNS views contain four explicitly modeled scenarios: neutral, spotlight-sensitive, budget-sensitive and mock ads with assumed friction. They use 360 real Flagsmith cohort evaluations with pinned assignments for sensitivity replays. These scenarios are separate from native experiment 2056. Their Wilson intervals are descriptive; they are not Flagsmith Bayesian intervals. They validate receipts, budgets, eligibility and measurement plumbing. They do not discover player preferences. Real observed-player records are operator-only and kept separate from test identities, simulations and legacy cohorts.

## Demo package

Follow [the three-minute script](DEMO_SUBMISSION.md). Read [the evidence index](EVIDENCE.md). The normal game is public; the operator account is handed over privately and must never be included in source, screenshots or recordings. Real ads remain off. No real currency or paid purchase is involved.

Before submitting: use the hosted demo URL above (or upload the supplied WebM if the form requires a video platform), grant judges repository access (or publish an audited repository), check the portal's required team/contact fields, and verify the site in a fresh browser. The portal form itself has not been submitted.

## Official references

[Toggle Wars brief](https://www.wemakedevs.org/hackathons/flagsmith), [native setup](https://docs.flagsmith.com/experimentation/set-up-with-a-coding-agent), [result interpretation](https://docs.flagsmith.com/experimentation/analyse-an-experiment), [submission portal](https://www.wemakedevs.org/hackathons/flagsmith/submit).
