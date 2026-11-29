import type { LocalProfile } from "./economy";
import type { ExperienceState } from "./experiments";
export type Assignment = NonNullable<LocalProfile["marketCohort"]>;
export type StudyScenario = "neutral" | "spotlight" | "budget";
export interface StudyParams {
  seed: number;
  size: number;
  scenario: StudyScenario;
  mockAds: boolean;
  adFriction?: boolean;
}
export interface StudyAgent {
  id: string;
  assignment: Assignment;
  persona: string;
  exposed: boolean;
  focusExposed: boolean;
  laterBuyer: boolean;
  matches: number;
  buyers: boolean;
  spend: number;
  earned: number;
  balance: number;
  attempts: number;
  rejected: number;
  phase: "onboarding" | "subsequent";
  firstLaterSlot: string | null;
  laterSlots: string[];
  upgrades: number;
  adImpressions: number;
  retentionMature: boolean;
  returnedD1: boolean;
  experience: ExperienceState;
  actions: {
    at: string;
    kind: string;
    item: string;
    cost: number;
    accepted: boolean;
    phase: string;
  }[];
}
export interface StudyGroup {
  arm: string;
  assigned: number;
  exposed: number;
  buyers: number;
  spend: number;
  matches: number;
  impressions: number;
  fourMatches: number;
  thirdMatches: number;
  laterBuyers: number;
  eligibleTwo: number;
  laterConversion: {
    value: number | null;
    low: number | null;
    high: number | null;
  };
  firstSlots: Record<string, number>;
  rejected: number;
  mature: number;
  returned: number;
  conversion: { value: number | null; low: number | null; high: number | null };
}
export interface StudyReport {
  version: "study-1";
  id: string;
  createdAt: string;
  traffic: "synthetic";
  params: StudyParams;
  virtualAsOf: string;
  model: string;
  assumptions: string[];
  integrity: {
    walletsValid: boolean;
    duplicateReceipts: number;
    liveAssignments: number;
    fallbackAssignments: number;
    previewAssignments: number;
    repeatChecks: number;
    repeatPasses: number;
    configurationChanged: boolean;
  };
  totals: {
    agents: number;
    exposed: number;
    buyers: number;
    spend: number;
    earned: number;
    balance: number;
    matches: number;
    attempts: number;
    rejected: number;
    impressions: number;
    mockValueUsd: number;
    mature: number;
    returned: number;
  };
  groups: Record<
    "focus" | "economy" | "roster" | "featured" | "ads",
    StudyGroup[]
  >;
  agents: StudyAgent[];
  flagSnapshot?: FlagView[];
}
export interface FlagView {
  name: string;
  id: number;
  enabled: boolean;
  value: unknown;
  variants: { id: number; value: string; weight: number }[];
  fingerprint: string;
  editable: boolean;
}
export function interval(success: number, n: number) {
  if (!n) return { value: null, low: null, high: null };
  const p = success / n,
    z = 1.96,
    d = 1 + (z * z) / n,
    c = (p + (z * z) / (2 * n)) / d,
    r = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return { value: p, low: Math.max(0, c - r), high: Math.min(1, c + r) };
}
export function studyGroups(
  agents: StudyAgent[],
  get: (a: StudyAgent) => string,
  exposure: (a: StudyAgent) => boolean = (a) => a.exposed,
): StudyGroup[] {
  return [...new Set(agents.map(get))].sort().map((arm) => {
    const rows = agents.filter((a) => get(a) === arm),
      firstSlots: Record<string, number> = {};
    for (const a of rows)
      if (a.firstLaterSlot)
        firstSlots[a.firstLaterSlot] = (firstSlots[a.firstLaterSlot] ?? 0) + 1;
    const sum = (key: "spend" | "matches" | "adImpressions" | "rejected") =>
      rows.reduce((n, a) => n + a[key], 0);
    return {
      arm,
      assigned: rows.length,
      exposed: rows.filter(exposure).length,
      buyers: rows.filter((a) => a.buyers).length,
      spend: sum("spend"),
      matches: sum("matches"),
      impressions: sum("adImpressions"),
      fourMatches: rows.filter((a) => a.matches >= 4).length,
      thirdMatches: rows.filter((a) => a.matches >= 3).length,
      eligibleTwo: rows.filter((a) => a.matches >= 2).length,
      laterConversion: interval(
        rows.filter((a) => a.laterBuyer).length,
        rows.filter((a) => a.matches >= 2).length,
      ),
      laterBuyers: rows.filter((a) => a.laterBuyer).length,
      firstSlots,
      rejected: sum("rejected"),
      mature: rows.filter((a) => a.retentionMature).length,
      returned: rows.filter((a) => a.retentionMature && a.returnedD1).length,
      conversion: interval(rows.filter((a) => a.buyers).length, rows.length),
    };
  });
}
