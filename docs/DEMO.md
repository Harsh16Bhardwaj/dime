# DIME demo

Play: https://dime-kappa.vercel.app/

The first visit opens LEARN. It demonstrates movement, clashes, heat and power; PRACTICE enters a free session. HELP replays it. The current roster also includes Aurora, Titan, Wraith and Comet; see RELEASE_0.10.md for their tradeoffs.

## Four-minute route

1. Start on the menu, open Workshop and switch blades. Explore the component layers, select a saved owned build, then enter Market.
2. Show BLADES, PARTS and DEALS. A new account owns three full blades and has 700 or 770 credits. Select STRIKE, show the actual saving, buy once and refresh. The wallet and ownership persist. Owned components are deducted from combo prices; their upgrades survive.
3. Open Arena and HOST. Select TEAMS, share the code with three teammates and have everyone join. Show side switching, READY, LEAD and KICK while waiting. Start 2v2. Use AUTO, LOW or WIDE, dash, brace and the equipped power. Completed matches return to the room.
4. Show Results and the earned credits. For the engineering portion, show the Flagsmith controls and the server economy report below.

## Flagsmith walkthrough

Use the existing DIME project. Do not display management credentials, database strings or private environment files during screen sharing.

| Flag | Purpose | When applied |
| --- | --- | --- |
| `market_roster_v2` | Balanced, assault or endurance starter inventory | New account; saved permanently |
| `market_economy_v2` | Standard or premium prices and starting credits | New account; saved permanently |
| `market_featured_v1` | STRIKE or FORT as the initial featured deal | New account; saved permanently |
| `market_deals_enabled` | Live pause/resume of deal claims | Server checks within 30 seconds |

Changing a roster or price flag does not retroactively change a player's inventory, wallet or prices. Existing accounts without a featured assignment use STRIKE. The feature experiment changes presentation, not discounts or combat strength.

The deals switch affects new claims; committed transaction retries still return their original receipt. When the provider is unavailable the server pauses deal claims and retries the provider after five seconds. Ordinary blade/part buying and existing owned gear remain available. The market polls controls every 30 seconds, so an already open screen may lag the authority by a polling interval; the server always checks claims.

For a live switch demonstration, turn `market_deals_enabled` off in Flagsmith, wait 30 seconds and refresh Market: BUY becomes PAUSED. Turn it back on immediately after the demonstration. Do this outside an audience purchase session. Other flags and ads stay unchanged; ads remain disabled.

## Evidence

- `node scripts/check-market-flags.mjs`: checks real remote assignments for opaque synthetic identities, stable repeat evaluations, all assignment arms and the enabled deals switch.
- `npm run market:report`: private operator CLI using the server environment. Reports account/exposure/buyer counts, spend, match earnings, remaining credits and offer views/claims, separated by assignment source and cohort. Reserved `example.test` accounts are excluded; pass `-- --synthetic` to report only test fixtures. It does not reveal emails or usernames.
- `npm run test:server`, `npm run test:rooms`: temporary accounts, real HTTP/WebSockets, real database transactions and settlement.
- `npm run test:browser -- browser-tests/online.spec.ts browser-tests/shop.spec.ts browser-tests/rooms.spec.ts`: separate browser contexts and responsive checks.
- `npm run sim:duels`: 56 seeded synthetic bot games. Latest recorded median 62.6 seconds, no rounds under ten seconds and no contact-free rounds. These are tuning fixtures, not human playtest results.

Offer-view events are deduplicated once per account and offer. Purchases and match rewards are written transactionally with deduplicated receipts. Counts are descriptive; the sample does not establish conversion lift or statistical significance. No real revenue is collected.

## Practical limits

Private rooms support DUEL, 2v2 TEAMS and 2–4 player FFA. Players join/switch before a match; mid-match joining and spectating are not implemented. Rooms are held by one authoritative match worker. Physical-device performance, large-audience load, email verification and password recovery remain future work. This is a working game demo, not a claim of complete Deadshot parity or final competitive balance.
