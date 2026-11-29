import "./operator-env";
import { createHash } from "node:crypto";
import type { FlagView } from "../src/domain/study";
export const FLAG_IDS = {
  onboarding_focus_v1: 307678,
  ad_policy_v1: 307679,
  ads_enabled: 307680,
  market_roster_v2: 308033,
  market_economy_v2: 308034,
  market_featured_v1: 308263,
  market_deals_enabled: 308264,
  dime_shop_entry_v1: 308397,
} as const;
export const EDITABLE = [
  "dime_demo_probe",
  "market_deals_enabled",
  "market_roster_v2",
  "market_economy_v2",
  "market_featured_v1",
];
export function fingerprint(value: unknown) {
  return createHash("sha256")
    .update(JSON.stringify(value))
    .digest("hex")
    .slice(0, 20);
}
interface Definition {
  environment_default: {
    enabled: boolean;
    value: unknown;
    variants: { id: number; weight: number }[];
  };
  segment_overrides: unknown[];
}
interface Feature {
  id: number;
  name: string;
  multivariate_options: {
    id: number;
    string_value: string;
    default_percentage_allocation: number;
  }[];
}
export class FlagAdmin {
  constructor(
    private request: typeof fetch = fetch,
    private key = process.env.FLAGSMITH_MANAGEMENT_KEY,
    private env = process.env.FLAGSMITH_ENVIRONMENT_ID,
    private scheme = process.env.FLAGSMITH_AUTH_SCHEME ?? "Api-Key",
  ) {}
  private async api(path: string, body?: unknown) {
    if (!this.key || !this.env)
      throw Error("Flagsmith operator configuration is missing.");
    const response = await this.request(
      "https://api.flagsmith.com/api/" + path,
      {
        method: body ? "PATCH" : "GET",
        headers: {
          Authorization: this.scheme + " " + this.key,
          "Content-Type": "application/json",
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(15000),
      },
    );
    if (!response.ok)
      throw Error(
        "Flagsmith management request failed (" + response.status + ").",
      );
    return response.json();
  }
  async read() {
    const project = (await this.api("v1/projects/56844/")) as {
      name: string;
      organisation: number;
    };
    if (project.name !== "DIME" || project.organisation !== 42489)
      throw Error("Unexpected Flagsmith project.");
    const list = (await this.api("v1/projects/56844/features/")) as
      Feature[] | { results: Feature[] };
    const features = Array.isArray(list) ? list : list.results;
    const selected = features.filter(
      (f) => Object.hasOwn(FLAG_IDS, f.name) || f.name === "dime_demo_probe",
    );
    const views = await Promise.all(
      selected.map(async (f) => {
        const d = (await this.api(
          "__future__/environments/" + this.env + "/features/" + f.id + "/",
        )) as Definition;
        return this.view(f, d);
      }),
    );
    return views;
  }
  private view(f: Feature, d: Definition): FlagView {
    const value = {
      name: f.name,
      id: f.id,
      enabled: d.environment_default.enabled,
      value: d.environment_default.value,
      variants: (d.environment_default.variants ?? [])
        .map((v) => ({
          id: v.id,
          value:
            f.multivariate_options.find((o) => o.id === v.id)?.string_value ??
            "unknown",
          weight: v.weight,
        }))
        .sort((a, b) => a.id - b.id),
    };
    return {
      ...value,
      fingerprint: fingerprint(value),
      editable:
        EDITABLE.includes(f.name) && !(d.segment_overrides ?? []).length,
    };
  }
  async update(input: {
    name: string;
    expected: string;
    enabled?: boolean;
    weights?: Record<string, number>;
  }) {
    if (!EDITABLE.includes(input.name))
      throw Error("This flag is read-only in DIME.");
    const before = (await this.read()).find((f) => f.name === input.name);
    if (!before || !before.editable)
      throw Error("Flag unavailable or has segment overrides.");
    if (before.fingerprint !== input.expected)
      throw Error("Flag changed. Refresh before applying.");
    let body: unknown;
    if (before.variants.length) {
      if (
        !input.weights ||
        typeof input.weights !== "object" ||
        Object.keys(input.weights).length !== before.variants.length ||
        before.variants.some(
          (v) =>
            !Number.isFinite(input.weights![v.value]) ||
            input.weights![v.value] < 0 ||
            input.weights![v.value] > 100 ||
            Math.abs(
              input.weights![v.value] * 100 -
                Math.round(input.weights![v.value] * 100),
            ) > 1e-7,
        ) ||
        Math.abs(
          Object.values(input.weights).reduce((a, b) => a + b, 0) - 100,
        ) > 1e-7
      )
        throw Error("Use all variants with weights totalling exactly 100%.");
      body = {
        environment_default: {
          variants: before.variants.map((v) => ({
            id: v.id,
            weight: input.weights![v.value],
          })),
        },
      };
    } else {
      if (typeof input.enabled !== "boolean")
        throw Error("Choose an enabled state.");
      body = { environment_default: { enabled: input.enabled } };
    }
    await this.api(
      "__future__/environments/" + this.env + "/features/" + before.id + "/",
      body,
    );
    const after = (await this.read()).find((f) => f.id === before.id)!;
    const confirmed = before.variants.length
      ? after.variants.every(
          (v) => Math.abs(v.weight - input.weights![v.value]) < 1e-7,
        )
      : after.enabled === input.enabled;
    if (!confirmed)
      throw Error("Provider readback does not match. Refresh before retrying.");
    return { before, after };
  }
}
