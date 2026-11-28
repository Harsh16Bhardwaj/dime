# DIME 0.9

Live game: https://dime-kappa.vercel.app/
Source repository: https://github.com/Harsh16Bhardwaj/dime (private).

## Play with friends

1. Create an account or sign in.
2. Open Arena, select a stadium, then HOST. Share the six-character code or use INVITE with an accepted friend.
3. Select DUEL, TEAMS (2v2), or FFA. Team players can JOIN either side while a seat is available. Every player presses READY; the host presses START.
4. The host can transfer leadership with LEAD or remove a player with KICK while waiting. Disconnecting hosts are replaced after the reconnect grace period. Teams lock during a match.
5. Completed matches return to the room. Leaving during a team match removes that player's top while teammates continue. Forfeits give no credits or Forge XP and count as a loss.

The room experience takes familiar browser-game conventions—private codes, invitations, host authority, sides, readiness and return-to-room—and implements them for DIME's spinning-top matches. It does not copy Deadshot assets or claim to reproduce every FPS feature. Mid-match joining/spectating is not implemented.

## Camera and controls

AUTO follows the active field and zooms into close encounters; WIDE frames the stadium; LOW brings the camera down to the tops. Framing accounts for all living players, and camera-relative steering follows the chosen view. WASD/arrows or joystick steer; Shift dashes; Q braces; Space powers the equipped core and disc. SENS adjusts steering. Camera and sensitivity preferences persist locally.

Core reserves remain finite. Discs add these effects during a core power:

| Disc | Ability | Effect |
| --- | --- | --- |
| Bulwark | AEGIS | Reduces ordinary ring/disc damage. |
| Monolith | ANCHOR | Reduces impact knockback. |
| Gyro | VENT | Cools faster during a power. Its exposed wide disc takes heavier hits. |
| Needle | SLIP | Sidesteps the first powered hit. |
| Razor | REND | Enhances the first powered strike. |
| Hammer | SHOVE | Adds a paid impulse to the first powered strike. |
| Viper | SCORCH | Heats the opponent on the first powered strike. |
| Vector | REFLECT | Reflects part of the first powered hit. |

Triggered disc effects can fire once per activation. Tip hits retain their major damage/spin penalty. Friendly contact can jostle teammates but does not apply friendly impact damage. Blade mounts, visible component positions, collision tiers and mass/centre-of-mass calculations share the same assembly placement.

## Shop and currency

BLADES buys complete builds; PARTS buys individual components and supported upgrades; DEALS offers fixed combos with real server-calculated discounts. Already owned parts are removed from combo prices, and existing upgraded parts are retained. Deals are one claim per account and cannot overdraw the wallet. There are no fake timers, invented scarcity or random loot odds. Credits are fictional, with no real-money purchase or withdrawal.

The three starter rosters, standard/premium purchase-price/starting-credit treatments, and STRIKE/FORT featured-offer selection remain stable account assignments from live Flagsmith. A separate server-enforced `market_deals_enabled` switch pauses new deal claims within 30 seconds; ordinary purchases and committed receipts remain available. They are not reshuffled by refresh. PostgreSQL records deduplicated assignment, exposure, purchases, claims, spend and match results. The operator report separates live, preview and fallback assignments, excludes reserved test accounts by default, and breaks out offer viewers/claims, spend, earnings and remaining credits. No player preference or causal conclusion is inferred from synthetic tests.

## Validation and scope

Unit tests cover contacts, steering energy, heat, finite powers, disc effects, placement, camera bounds, market receipts, host permissions, readiness, teams, forfeits and per-player outcomes. Integration tests exercise real HTTP/WebSocket connections and Neon transactions. Browser tests use separate authenticated contexts for room controls and 2v2, market buying, saved results and mobile/landscape bounds. Test accounts are temporary and deleted by exact IDs.

`design/simulate-duels.ts` is an explicitly synthetic seeded bot sweep. Initial and follow-up tuning samples are retained under `docs/measurements/`; they are not human playtest results or proof of final competitive balance. Physical-device performance and broader latency/load testing remain separate work.

The presenter route and exact flag behavior are documented in [DEMO.md](DEMO.md).
