# Evidence map

| Claim | Evidence |
| --- | --- |
| Native experiment exists and is running | `measurements/native-experiment-setup.json` and `../public/native-provider.json` |
| Real assignments and accepted SDK ingestion | `../public/native-traffic.json`, per-identity records and 360 HTTP 202 batches |
| Provider-computed counts and Bayesian inference | `../public/native-provider.json`, timestamped experiment/results/warehouse snapshot |
| Receipts use actual game costs and operations | `../scripts/generate-native-traffic.ts`, `../src/domain/economy.ts`, `../src/domain/market.ts` |
| Same shop component in an isolated browser demo | `../src/ui/NativeSandbox.tsx` and `../src/ui/Market.tsx` |
| Sensitivity assumptions and cohorts | `../public/demo-studies.json`, four `demo-study*.json` files |
| Bounded protected flag operations | `../server/operator.ts`, `../server/flag-admin.ts`, database audit |
| No real-human preference claim | persistent dashboard labels, `SUBMISSION.md`, exported assumptions |
| Responsive UI and sandbox path | `../browser-tests/lab.spec.ts`, `measurements/lab-*.png`, `measurements/native-sandbox.png` |

Do not treat test output as proof of real player engagement. The native batch is one frozen synthetic study; later manual sandbox visits can change live provider counts. The saved provider snapshot is labeled captured and should be compared only at its recorded timestamp.

Reproduction: configure your own private Flagsmith environment and project IDs before using the provisioning script. On this configured computer, `npx tsx --env-file=.env.server scripts/capture-native-results.ts` only captures the provider's current state; `--refresh` asks the provider to compute it and must respect its five-minute minimum. The traffic generator refuses to overwrite an existing batch to prevent accidental re-enrollment inflation.
