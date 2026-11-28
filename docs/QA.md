# Verification — DIME 0.8.0

Implemented through Sprint 8 for the trusted local-demo scope. This is a working-folder update, not a new download or published release.

| Check | Observed result |
|---|---|
| TypeScript | Passed |
| ESLint | Passed |
| Headless game/domain suite | 83 passed across 11 files; final isolated run 32.61 seconds |
| Browser acceptance | 6 passed in 3.4 minutes |
| Production build | Passed; existing Three/Rapier large-chunk warnings remain |
| Existing Track 2 regression suite | 36 passed in D:/ps5; no Track 2 source changes or remote rollout operations |
| Local HTTP | 200 at http://127.0.0.1:5183/ |
| Credential boundary | No management-token matches in game files/build; public client configuration only; dev provider override absent from production |

Browser acceptance covers four no-scroll viewports, actual profile creation, saved Workshop/exit guards, lobby, launch, steering, finite-charge Discharge, a full career reward, buying/equipping Fang, attack L2, reload and analytics event/match visibility. The recorded test ended with 155 fictional credits and 2.40 J after the tested Discharge activation. All browser acceptance traffic is synthetic and isolated from personal browser saves. The full actual live provider/kill-switch proof is separately recorded in flagsmith-live-browser.json; it ended with remote ads off.

Analytics checks cover assigned/exposed and source filters, first later purchase/spend/upgrade/diversity definitions, immature D1 cohorts, legacy exclusions, event deduplication and synthetic separation. Example data is deterministic, temporary and explicitly illustrative; it is not a simulation of human behavior or the physics engine. Keyboard focus stays inside overlays; Escape closes/restores focus. Full report details fit 1440×900, 390×844, 390×568 and 844×390 without root or internal scrolling.

Current headless Chrome performance observation is in measurements/sprint8-performance.json: 180 frame samples, 11.78 ms mean / 25.00 ms p95. Engineering readout: 83.4 FPS delivery, simulation mean 1.394 ms/tick, max 120.400 ms including startup, DPR 1.00, 45 geometries, one texture. Four actual session worlds were created and disposed, with zero active after leaving. These are local dev/headless observations, not physical-device/GPU performance guarantees.

A metadata-import error in the measurement test was corrected. Running multiple browsers concurrently with the heavy simulations exceeded the old five-second test timeouts; the final isolated full suite passed without loosening assertions or timeouts. No semantic simulation assertion failed in those contention runs. A performance helper initially read a second dev-module instance; the final check uses the loaded physics module and verifies 4 created / 4 disposed / 0 active rather than accepting a meaningless zero counter.

The two-seed 60-fight balance sample remains policy-specific: Balanced 8/20, Attack 4/20, Tank 12/20, Stamina 17/20, Nimble 0/20, Recovery 19/20. Do not claim final balance or human preference effects. See TUNING.md, ARCHITECTURE.md, DEMO.md and KNOWN_LIMITATIONS.md. No public repository, publication or hackathon submission was performed.
