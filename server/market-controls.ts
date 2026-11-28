export interface MarketControls {
  dealsEnabled: boolean;
  source: "flagsmith" | "preview" | "fallback";
}
/** Remote kill switch: bounded cache, coalesced reads, fail closed on provider errors. */
export function marketControls(
  key?: string,
  request: typeof fetch = fetch,
  now = Date.now,
) {
  let cached: MarketControls | undefined,
    until = 0,
    pending: Promise<MarketControls> | undefined;
  return async (): Promise<MarketControls> => {
    if (!key) return { dealsEnabled: true, source: "preview" };
    if (cached && now() < until) return cached;
    if (pending) return pending;
    pending = (async () => {
      let value: MarketControls;
      try {
        const response = await request(
          "https://edge.api.flagsmith.com/api/v1/flags/",
          {
            headers: { "X-Environment-Key": key },
            signal: AbortSignal.timeout(4000),
          },
        );
        if (!response.ok) throw Error("Provider unavailable");
        const flags = (await response.json()) as {
          feature: { name: string };
          enabled: boolean;
        }[];
        const flag = flags.find(
          (f) => f.feature.name === "market_deals_enabled",
        );
        value = flag
          ? { dealsEnabled: flag.enabled === true, source: "flagsmith" }
          : { dealsEnabled: false, source: "fallback" };
      } catch {
        value = { dealsEnabled: false, source: "fallback" };
      }
      cached = value;
      until = now() + (value.source === "fallback" ? 5000 : 30000);
      return value;
    })();
    try {
      return await pending;
    } finally {
      pending = undefined;
    }
  };
}
