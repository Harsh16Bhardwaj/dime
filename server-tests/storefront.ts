import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Store } from "../server/store";
import { offerQuote } from "../src/domain/market";
const base = process.env.DIME_TEST_URL ?? "http://127.0.0.1:5184",
  store = new Store(process.env.DATABASE_URL!);
let id = "",
  cookie = "";
async function request(path: string, data?: unknown) {
  const r = await fetch(base + "/api" + path, {
    method: data === undefined ? "GET" : "POST",
    headers: {
      Origin: base,
      Cookie: cookie,
      "Content-Type": "application/json",
    },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  return {
    status: r.status,
    body: await r.json(),
    cookie: r.headers.get("set-cookie")?.split(";")[0],
  };
}
test("live cohort storefront applies a real offer atomically and persists its one-time claim", async () => {
  try {
    const name = "qs_" + randomUUID().replaceAll("-", "").slice(0, 12),
      r = await request("/register", {
        username: name,
        email: name + "@example.test",
        password: "Shop_test_483!",
      });
    assert.equal(r.status, 201);
    id = r.body.user.id;
    cookie = r.cookie!;
    const controls = await request("/market/config");
    assert.equal(controls.body.source, "flagsmith");
    assert.equal(controls.body.dealsEnabled, true);
    assert.equal(
      (await request("/market/view", { offerId: "strike-v1" })).status,
      200,
    );
    await request("/market/view", { offerId: "strike-v1" });
    assert.equal(
      (await request("/market/view", { offerId: "forged-offer" })).status,
      400,
    );
    const profile = r.body.profile;
    assert.ok(
      ["strike-v1", "fort-v1"].includes(profile.marketCohort.featuredOffer),
    );
    const q = offerQuote(profile, "strike-v1");
    assert.ok(["standard", "premium"].includes(profile.marketCohort.economy));
    assert.equal(profile.marketCohort.source, "flagsmith");
    await request("/market/exposure", {});
    await request("/market/exposure", {});
    const operation = {
      operation: { type: "purchase-offer", offerId: "strike-v1" },
      operationId: randomUUID(),
    };
    const results = await Promise.all([
      request("/economy", operation),
      request("/economy", operation),
    ]);
    for (const result of results) {
      assert.equal(result.status, 200, JSON.stringify(result.body));
      assert.equal(result.body.profile.balance, profile.balance - q.cost);
      assert.ok(result.body.profile.marketClaims.includes("strike-v1"));
    }
    assert.equal(
      (await request("/economy", { ...operation, operationId: randomUUID() }))
        .status,
      400,
    );
    const saved = (await request("/me")).body.profile;
    assert.deepEqual(saved.marketCohort, profile.marketCohort);
    assert.equal(
      (
        await store.one<{ n: string }>(
          "SELECT count(*)::text AS n FROM dime.telemetry WHERE user_id=? AND type='offer_viewed'",
          id,
        )
      )?.n,
      "1",
    );
    assert.equal(
      saved.ledger.reduce((n: number, t: { delta: number }) => n + t.delta, 0),
      saved.balance,
    );
    assert.equal(
      (
        await store.one<{ n: string }>(
          "SELECT count(*)::text AS n FROM dime.telemetry WHERE user_id=? AND type='offer-purchased'",
          id,
        )
      )?.n,
      "1",
    );
    assert.equal(
      (
        await store.one<{ n: string }>(
          "SELECT count(*)::text AS n FROM dime.telemetry WHERE user_id=? AND type='market_exposed'",
          id,
        )
      )?.n,
      "1",
    );
  } finally {
    if (id)
      await store.transaction(async () => {
        await store.run("DELETE FROM dime.telemetry WHERE user_id=?", id);
        await store.run("DELETE FROM dime.sessions WHERE user_id=?", id);
        await store.run("DELETE FROM dime.profiles WHERE user_id=?", id);
        await store.run("DELETE FROM dime.users WHERE id=?", id);
      });
    await store.close();
  }
});
