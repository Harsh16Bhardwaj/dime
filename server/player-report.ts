import type { Store } from "./store";
import { isOperator } from "./operator-env";
import { interval } from "../src/domain/study";
export async function playerReport(store: Store) {
  const rows = await store.all<{
    user_id: string;
    data: string;
    wins: number;
    losses: number;
  }>(
    "SELECT p.* FROM dime.profiles p JOIN dime.users u ON u.id=p.user_id WHERE u.email NOT LIKE ?",
    "%@example.test",
  );
  const players = rows.filter((r) => !isOperator(r.user_id));
  const eligible = players.filter((r) => {
    const p = JSON.parse(r.data);
    return (
      p.marketCohort?.source === "flagsmith" &&
      p.marketCohort?.focusSource === "flagsmith"
    );
  });
  const groups: Record<
    string,
    {
      arm: string;
      assigned: number;
      exposed: number;
      eligibleTwo: number;
      buyers: number;
      laterBuyers: number;
      spend: number;
      firstSlots: Record<string, number>;
      conversion: ReturnType<typeof interval>;
    }
  > = {};
  for (const row of eligible) {
    const p = JSON.parse(row.data),
      arm = p.marketCohort.focus,
      g = (groups[arm] ??= {
        arm,
        assigned: 0,
        exposed: 0,
        eligibleTwo: 0,
        buyers: 0,
        laterBuyers: 0,
        spend: 0,
        firstSlots: {},
        conversion: interval(0, 0),
      });
    g.assigned++;
    const events = await store.all<{ type: string; data: string }>(
        "SELECT type,data FROM dime.telemetry WHERE user_id=? ORDER BY created,id",
        row.user_id,
      ),
      done = Object.values(p.matches ?? {}).filter(
        (m) =>
          !!(m as { completed?: { reason: string } }).completed &&
          (m as { completed: { reason: string } }).completed.reason !==
            "disconnect",
      ).length;
    g.eligibleTwo += Number(done >= 2);
    g.exposed += Number(events.some((e) => e.type === "onboarding_exposed"));
    const buys = events.filter((e) =>
      ["part-purchased", "blade-purchased", "offer-purchased"].includes(e.type),
    );
    g.buyers += Number(buys.length > 0);
    g.spend += buys.reduce(
      (n, e) => n + Number(JSON.parse(e.data).credits ?? 0),
      0,
    );
    const later = buys.filter((e) => JSON.parse(e.data).phase === "subsequent");
    g.laterBuyers += Number(later.length > 0);
    const first = later.find((e) => e.type === "part-purchased");
    if (first) {
      const slot = JSON.parse(first.data).slot;
      if (slot) g.firstSlots[slot] = (g.firstSlots[slot] ?? 0) + 1;
    }
    g.conversion = interval(g.laterBuyers, g.eligibleTwo);
  }
  return {
    traffic: "players",
    at: new Date().toISOString(),
    accounts: players.length,
    eligibleAccounts: eligible.length,
    excludedLegacy: players.length - eligible.length,
    groups: Object.values(groups),
    note: "Observed server records only. Legacy/missing focus-source assignments excluded; no retroactive randomization. Small samples do not establish preferences or lift. D1 and ad revenue are not inferred from login or local-browser records.",
  };
}
