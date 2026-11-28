import { expect, it, vi } from "vitest";
import { marketControls } from "../server/market-controls";
it("shares remote reads and observes the deals kill switch after the bounded cache expires", async () => {
  let now = 0,
    enabled = true;
  const request = vi.fn(
    async () =>
      new Response(
        JSON.stringify([
          { feature: { name: "market_deals_enabled" }, enabled },
        ]),
      ),
  );
  const get = marketControls("public-test-key", request, () => now);
  const values = await Promise.all([get(), get(), get()]);
  expect(request).toHaveBeenCalledTimes(1);
  expect(values.every((v) => v.dealsEnabled && v.source === "flagsmith")).toBe(
    true,
  );
  enabled = false;
  now = 30001;
  expect((await get()).dealsEnabled).toBe(false);
  expect(request).toHaveBeenCalledTimes(2);
});
it("fails closed for missing or unavailable remote flags, then retries without changing cohort prices", async () => {
  let now = 0;
  const request = vi
    .fn<typeof fetch>()
    .mockRejectedValueOnce(Error("Offline"))
    .mockResolvedValueOnce(new Response("[]"));
  const get = marketControls("public-test-key", request, () => now);
  expect(await get()).toEqual({ dealsEnabled: false, source: "fallback" });
  now = 5001;
  expect(await get()).toEqual({ dealsEnabled: false, source: "fallback" });
  expect((await marketControls()()).source).toBe("preview");
});
