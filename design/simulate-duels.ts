import { writeFileSync } from "node:fs";
import { createMatch3D, initPhysics3D } from "../src/engine/physics3d";
import { FAMILIES, familyBuild, powerFor } from "../src/domain/families";
import { botInput } from "../src/engine/bots";
import { CATALOGUE_VERSION } from "../src/domain/catalogue";
import { TUNING } from "../src/engine/tuning";
import type { ArenaId } from "../src/engine/arenas";
await initPhysics3D();
const rows: Record<string, unknown>[] = [],
  wins: Record<string, number> = {},
  played: Record<string, number> = {};
const started = performance.now();
for (let a = 0; a < FAMILIES.length; a++)
  for (let b = a + 1; b < FAMILIES.length; b++)
    for (const seed of [101, 307]) {
      const names = [FAMILIES[a].id, FAMILIES[b].id],
        builds = names.map(familyBuild),
        arena: ArenaId = seed === 101 ? "classic" : "rotor",
        e = createMatch3D({
          engineVersion: "3d-1",
          seed,
          catalogueVersion: CATALOGUE_VERSION,
          tuningVersion: TUNING.version,
          builds,
          arenaId: arena,
        });
      let contacts = 0,
        casts = 0,
        maxHeat = 0;
      try {
        for (let tick = 0; tick < 5401; tick++) {
          const s = e.snapshot();
          if (s.result) break;
          e.step(1 / 60, {
            player: botInput(s, "player", seed, "raider", arena),
            rival: botInput(s, "rival", seed, "raider", arena),
          });
          const snapshot = e.snapshot();
          for (const [i, state] of snapshot.blades.entries()) {
            if (
              ![
                state.xM,
                state.zM,
                state.rpm,
                state.heatC,
                state.chargeJ,
                state.integrity,
              ].every(Number.isFinite) ||
              state.rpm > 15020 ||
              state.chargeJ < 0 ||
              state.chargeJ > powerFor(builds[i]).coreJ + 1e-8
            )
              throw Error("Invalid bounded state in " + names.join("/"));
            maxHeat = Math.max(maxHeat, state.strain ?? 0);
          }
          for (const event of e.drainEvents()) {
            if (event.type === "contact") contacts++;
            if (event.type === "discharge-started") casts++;
          }
        }
        const s = e.snapshot();
        if (!s.result) throw Error("Match did not finish");
        const winner =
          s.result.winnerId === "player"
            ? names[0]
            : s.result.winnerId === "rival"
              ? names[1]
              : null;
        for (const n of names) played[n] = (played[n] ?? 0) + 1;
        if (winner) wins[winner] = (wins[winner] ?? 0) + 1;
        rows.push({
          names,
          arena,
          seed,
          seconds: s.tick / 60,
          winner,
          reason: s.result.reason,
          contacts,
          casts,
          maxHeat: Number(maxHeat.toFixed(1)),
        });
      if(rows.length%8===0)console.log(JSON.stringify({completed:rows.length,total:56}));
      } finally {
        e.dispose();
      }
    }
const durations = rows.map((r) => r.seconds as number).sort((a, b) => a - b),
  report = {
    at: new Date().toISOString(),
    traffic:
      "Synthetic seeded bot fixtures, not human matches or population balance conclusions",
    tuningVersion: TUNING.version,
    samples: rows.length,
    elapsedMs: Math.round(performance.now() - started),
    medianSeconds: durations[Math.floor(durations.length / 2)],
    underTenSeconds: durations.filter((t) => t < 10).length,
    zeroContactMatches: rows.filter((r) => r.contacts === 0).length,
    winRates: Object.fromEntries(
      FAMILIES.map((f) => [
        f.id,
        { wins: wins[f.id] ?? 0, played: played[f.id] ?? 0 },
      ]),
    ),
    rows,
  };
writeFileSync(
  "docs/measurements/duel-simulation-0.9.json",
  JSON.stringify(report, null, 2),
);
console.log(JSON.stringify({ ...report, rows: undefined }));
