# DIME 0.9 validation

Checked on 28 November 2026. This records automated evidence, not a claim of final human balance or production load capacity.

- 151 unit tests across 30 files passed. TypeScript, ESLint and the production client/server bundle passed. The build still reports large 3D/physics chunks.
- Real Neon/HTTP/WebSocket integration passed for registration/login, atomic duplicate purchases, saved inventory/wallet, friend requests, direct invites, queue matching, CPU play, result settlement and logout. One run failed on DNS resolution; the integration rerun passed.
- Four clients passed room creation/joining, side switching, unauthorized actions, friend removal/re-add, invite recipient checks, host transfer, kick/rejoin, readiness, 2v2, teammate survival after a forfeit, personal results/rewards and return to room.
- The same room test passed through two separate realtime gateways and one leased cloud match worker using an isolated QA namespace. That does not establish large-scale capacity.
- Three browser acceptance flows passed: account/shop/two-player match; four-browser room/2v2; and deals/wallet/reload/mobile/landscape bounds. The shop test was updated to select the purchased offer explicitly after refresh because featured offers now differ across accounts; its rerun passed.
- Real Flagsmith evaluations of 24 opaque synthetic identities returned stable repeated assignments across all three rosters, both economies and both featured offers. Deals were enabled; ads remained disabled. The remote-read cache, disabled state and provider failure behavior have unit coverage. The shared production kill switch was not flipped during acceptance testing.
- The synthetic 56-match sweep completed with bounded numerical state, median 62.58 seconds, zero rounds below ten seconds and zero contact-free rounds. Gyro won 5/14 fixtures, Bulwark 12/14, Vector 6/14 and Needle 1/14. Those small, fixed bot samples identify further balance work; they do not estimate player win rates.
- A regression fixture verifies that four seconds of pre-contact Needle steering retains over 85% of launch RPM and spends under 15% of initial spin energy on driving. This covers the stale ground-contact torque defect.
- The private operator report separates reserved synthetic accounts, live/fallback/preview assignments, legacy merchandising defaults, offer views/claims, spend, match earnings and remaining credits. Synthetic activity is not presented as player conversion, and small player counts cannot establish lift.
- A credential scan passed across 224 source/build files before publishing source. Private environment files are ignored and excluded from hosting source.

Local game: http://localhost:5183/. The upgrade is deployed at https://dime-kappa.vercel.app/ (Vercel deployment `dpl_5awMAFsMZoG7g343HFeygMTu5tWj`, source `87f58e1`). Commit-author attribution was resolved using the verified hosting-owner email. Fresh public server acceptance passed all three account/reward/storefront scenarios and the four-client private-room scenario. Public browser acceptance is recorded below.

Fresh public browser acceptance: all three flows passed against the production URL (account/two-player game, four-browser team room, shop/deals and responsive bounds). The public page returned HTTP 200 and served the expected `index-jlKhB2Cx.js` release asset.
