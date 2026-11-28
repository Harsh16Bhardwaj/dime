# DIME demo

Run in the existing local folder; no new download is required. Double-click Start-DIME.cmd or run npm run dev, then open http://127.0.0.1:5183/. Use the same origin for saved profiles.

1. On Menu, hover/tap the large assembly to separate its five layers. Enter Workshop, change a component, attempt to leave, then choose Save & continue. Re-enter and verify the saved blueprint. Details retains the technical specifications.
2. Open Profile and create a local player. The starter grant is 300 fictional credits once. Close the overlay and enter Market. Purchases are optional. Settings → Experience preview shows connection, original assignment and progress.
3. In Flagsmith, use DIME → DIME Local Demo. The three focus values use equal weights and four ad values use equal weights. The UUID/arm observations in measurements/flagsmith-live-identities.json are actual service evaluations of synthetic test identities. Creating arbitrary new profiles samples those weights; their names do not determine the result.
4. Choose Arena → Starting Bowl → Duel. Observe the ripcord countdown. Steer with WASD or the joystick. Wait for lightning readiness, hold Space/the lightning control, then release. Core joules decrease; readiness rebuilds, while the core remains finite. Sensitivity is beside the controls.
5. Finish a match, return to the arena lobby and inspect Results. Career grants 15 participation plus 25 for a victory once; Practice grants nothing. Buy/equip Fang in Market, upgrade attack alone, then inspect another stat and fixed mass to verify they did not also increase. Refresh and verify the exact level/save. Career refuses unowned blueprint components.
6. Complete two career matches. The initial spotlight ends; full catalogue/prices remain identical across arms. Subsequent purchases are tagged separately. Early purchases, abandoned games and Practice do not count as subsequent behavior/onboarding completions.
7. Settings → Analytics opens the local report. Recorded play, saved test fixtures and temporary Example data are separate. Inspect the three focus cohorts, first later slot, spend, stat choices and diversification. Switch Assigned/Exposed and observe the denominator change. Continuation & D1 reports immature cohorts honestly; a fresh profile cannot establish D1.
8. For ads, start with ads_enabled OFF. The first two career completions are always excluded. On a post_match profile, enable it in Flagsmith during a third match: no ad should appear over gameplay. At completion a five-second mock creative appears. Turn ads_enabled OFF remotely; polling cancels it. Refresh must not repeat it. none never shows one; menu_return waits for a deliberate Menu return; post_win requires victory. The cap is two per tab session and one per match.
9. Inspect Analytics → Ads, Matches and Events. The assumed $2/1k mock value is simulated, not income. Export is an explicit local JSON download. Example events are illustrative and never written to player saves. Recorded local traffic is editable and cannot support production or causal claims.
10. Restore ads_enabled OFF. Verify save/reload and the keyboard overlay close/focus behavior. Detailed models, further human balancing, physical-device/audio acceptance and online play remain future review work.

## Developer reproduction

- npm ci
- npm run typecheck
- npm run lint
- npm test
- npm run build
- npm run test:browser

Use Windows Chrome by default; PLAYWRIGHT_CHROME_PATH overrides its path. The deterministic preview acceptance files initialize a development-only preview setting, leaving ordinary tabs connected live. The default suite makes no management-API mutations. Preview/analytics test profiles are explicitly synthetic. The separate live-service report records actual remote switch operations and their final off state; do not claim preview fixtures as live traffic. Test-browser contexts are isolated and temporary, so their sample profiles are not automatically imported into your personal browser.

No repository or public submission is created automatically. Publishing code/video or submitting a hackathon entry remains a separate user action.
