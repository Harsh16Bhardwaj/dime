import { it, expect } from "vitest";
import { FlagAdmin } from "../server/flag-admin";
it("scopes flag management, verifies readback and refuses stale or read-only changes", async () => {
  let enabled = false,
    patches = 0;
  const request: typeof fetch = async (input, init) => {
    const url = String(input);
    if (url.endsWith("/projects/56844/"))
      return new Response(
        JSON.stringify({ name: "DIME", organisation: 42489 }),
      );
    if (url.endsWith("/features/"))
      return new Response(
        JSON.stringify([
          {
            name: "market_deals_enabled",
            id: 308264,
            multivariate_options: [],
          },
        ]),
      );
    if (init?.method === "PATCH") {
      patches++;
      enabled = JSON.parse(String(init.body)).environment_default.enabled;
    }
    return new Response(
      JSON.stringify({
        environment_default: {
          enabled,
          value: { type: "string", value: "" },
          variants: [],
        },
        segment_overrides: [],
      }),
    );
  };
  const admin = new FlagAdmin(request, "unit-key", "unit-environment");
  const before = (await admin.read())[0];
  await expect(
    admin.update({
      name: "ads_enabled",
      expected: before.fingerprint,
      enabled: true,
    }),
  ).rejects.toThrow("read-only");
  await expect(
    admin.update({ name: before.name, expected: "stale", enabled: true }),
  ).rejects.toThrow("changed");
  expect(patches).toBe(0);
  const result = await admin.update({
    name: before.name,
    expected: before.fingerprint,
    enabled: true,
  });
  expect(result.before.enabled).toBe(false);
  expect(result.after.enabled).toBe(true);
  expect(patches).toBe(1);
});
it("rejects malformed weight totals instead of silently changing allocations", async () => {
  let patches = 0;
  const request: typeof fetch = async (input, init) => {
    const url = String(input);
    if (url.endsWith("/projects/56844/"))
      return new Response(
        JSON.stringify({ name: "DIME", organisation: 42489 }),
      );
    if (url.endsWith("/features/"))
      return new Response(
        JSON.stringify([
          {
            name: "market_economy_v2",
            id: 308034,
            multivariate_options: [
              { id: 1, string_value: "standard" },
              { id: 2, string_value: "premium" },
            ],
          },
        ]),
      );
    if (init?.method === "PATCH") patches++;
    return new Response(
      JSON.stringify({
        environment_default: {
          enabled: true,
          value: { type: "string", value: "standard" },
          variants: [
            { id: 1, weight: 50 },
            { id: 2, weight: 50 },
          ],
        },
        segment_overrides: [],
      }),
    );
  };
  const admin = new FlagAdmin(request, "unit-key", "unit-environment"),
    f = (await admin.read())[0];
  await expect(
    admin.update({
      name: f.name,
      expected: f.fingerprint,
      weights: { standard: 80, premium: 80 },
    }),
  ).rejects.toThrow("100%");
  expect(patches).toBe(0);
});
