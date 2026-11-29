# DIME 0.11 — Experiment demo

- Native Flagsmith Experimentation test with keyed variants, SDK exposure/conversion events, managed warehouse and captured provider inference.
- Public Lab with a working isolated Market demo, exportable evidence, four sensitivity studies and a readable short-screen layout.
- Separate operator login: protected observed-player reporting, bounded live simulation runs, scoped remote flag changes, verified readback and audit/rollback.
- New account onboarding now actually opens the assigned part category. Measurements distinguish first-two-match exposure from subsequent purchases and exclude legacy cohorts from prospective reports.
- Captioned walkthrough, three-minute narration plan and submission evidence map. No real-human preference or revenue claims.

Game: https://dime-kappa.vercel.app/
Lab: https://dime-kappa.vercel.app/#lab
Video: https://dime-kappa.vercel.app/demo/

[Submission](SUBMISSION.md) · [Demo script](DEMO_SUBMISSION.md) · [Evidence](EVIDENCE.md) · [Checks](measurements/release-0.11-checks.json)

Validation: 165 existing unit tests passed plus the native-evidence replay test; account/economy/friends/reward integrations passed; four-client room/team integration passed; rendered account/shop/two-player and Lab paths passed. The native browser purchase was accepted by the event-ingestion endpoint with HTTP 202. Lint, typecheck and build passed. The existing lazy physics bundle remains large; mobile GPU/network quality can affect first practice launch. Production validation is recorded separately after deployment.

The portal requires owner sign-in before its fields appear. The form has not been submitted. GitHub source was private at release preparation; arrange judge access before final submission. Operator secrets are available only in the ignored local private access file.
