import {
  hashIdentity,
  newExperience,
  addEvent,
  completeCareer,
  exposeMarket,
  claimAd,
  closeAd,
  recordCommerce,
} from "../src/domain/experiments";
import {
  createMarketProfile,
  applyEconomyOperation,
  upgradePreview,
} from "../src/domain/economy";
import type { EconomyOperation } from "../src/domain/economy";
import { PARTS, SLOTS } from "../src/domain/catalogue";
import {
  MARKET_FAMILIES,
  MARKET_PRICES,
  MARKET_OFFERS,
} from "../src/domain/market";
import { applyCohort, type Cohort } from "./cohorts";
import { matchCredits } from "../src/domain/rewards";
import {
  studyGroups,
  type StudyAgent,
  type StudyReport,
  type StudyParams,
  type Assignment,
} from "../src/domain/study";
export const STUDY_MODEL = "choice-model-2";
const DAY = 86400000,
  BASE = Date.parse("2026-01-01T00:00:00Z"),
  ASOF = BASE + 72 * 3600000;
export const randomAt = (seed: number, key: string) =>
  (() => {
    let h = hashIdentity(seed + ":" + key);
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  })();
export function validateStudy(input: unknown): StudyParams {
  const p = input as StudyParams;
  if (
    !p ||
    !Number.isSafeInteger(p.seed) ||
    p.seed < 1 ||
    p.seed > 2147483647 ||
    !Number.isSafeInteger(p.size) ||
    p.size < 24 ||
    p.size > 720 ||
    !["neutral", "spotlight", "budget"].includes(p.scenario) ||
    typeof p.mockAds !== "boolean" ||
    (p.adFriction !== undefined && typeof p.adFriction !== "boolean")
  )
    throw Error(
      "Choose 24–720 agents, a positive integer seed and a supported scenario.",
    );
  return {
    seed: p.seed,
    size: p.size,
    scenario: p.scenario,
    mockAds: p.mockAds,
    adFriction: p.adFriction === true,
  };
}
export function simulateStudy(
  params: StudyParams,
  assignments: { id: string; cohort: Assignment }[],
): StudyReport {
  validateStudy(params);
  if (assignments.length !== params.size)
    throw Error("Assignment count mismatch");
  let duplicateReceipts = 0;
  const agents: StudyAgent[] = [];
  for (const [index, { id, cohort }] of assignments.entries()) {
    const r = (key: string) => randomAt(params.seed, index + ":" + key),
      at0 = BASE + r("arrival") * 48 * 3600000,
      iso = (offset: number) => new Date(at0 + offset).toISOString();
    let profile = applyCohort(
      createMarketProfile(id, "Synthetic agent", iso(0)),
      cohort as Cohort,
    );
    const persona = ["builder", "collector", "saver", "attacker"][
        Math.floor(r("persona") * 4)
      ],
      pref = {
        core: persona === "builder" ? 2 : 1,
        ring: persona === "attacker" ? 3 : 1,
        disc: persona === "saver" ? 2 : 1,
        hub: 1,
        tip: persona === "collector" ? 2 : 1,
      };
    const experience = newExperience(
      id,
      {
        focus: cohort.focus,
        adPolicy: cohort.adPolicy ?? "none",
        adsEnabled: params.mockAds,
        source: cohort.source,
      },
      iso(0),
    );
    experience.traffic = "synthetic";
    addEvent(
      experience,
      "session:initial",
      "session_started",
      { sessionId: "first", fixture: true },
      iso(100),
    );
    const a: StudyAgent = {
      id,
      assignment: cohort,
      persona,
      exposed: false,
      focusExposed: false,
      laterBuyer: false,
      matches: 0,
      buyers: false,
      spend: 0,
      earned: 0,
      balance: profile.balance,
      attempts: 0,
      rejected: 0,
      phase: "onboarding",
      firstLaterSlot: null,
      laterSlots: [],
      upgrades: 0,
      adImpressions: 0,
      retentionMature: ASOF >= at0 + 2 * DAY,
      returnedD1: false,
      experience,
      actions: [],
    };
    const buy = (turn: number) => {
      if (r("browse:" + turn) > 0.82) return;
      a.exposed = true;
      if (a.matches < 2) a.focusExposed = true;
      exposeMarket(experience, iso(turn * 180000 + 1000));
      const intent =
        (persona === "saver" ? 0.38 : 0.67) *
        (params.scenario === "budget" ? 0.85 : 1);
      if (r("intent:" + turn) > intent) return;
      const picks: {
        op: EconomyOperation;
        item: string;
        weight: number;
        slot?: string;
      }[] = [];
      for (const [item, base] of Object.entries(MARKET_PRICES))
        if (!profile.inventory[item]) {
          const slot = PARTS[item].slot,
            spot =
              cohort.focus === "ring_first"
                ? "ring"
                : cohort.focus === "disc_first"
                  ? "disc"
                  : null;
          const carry =
            params.scenario === "spotlight" && slot === spot
              ? turn < 2
                ? 1.1
                : 0.55
              : 0;
          const price = base * (cohort.economy === "premium" ? 1.1 : 1),
            elastic = params.scenario === "budget" ? 2 : 1;
          picks.push({
            op: { type: "purchase", partId: item },
            item,
            slot,
            weight: (pref[slot] * (1 + carry)) / Math.pow(price / 140, elastic),
          });
        }
      for (const family of MARKET_FAMILIES)
        if (SLOTS.some((slot) => !profile.inventory[family + "-" + slot]))
          picks.push({
            op: { type: "purchase-blade", family },
            item: family,
            weight: persona === "collector" ? 0.7 : 0.15,
          });
      for (const offer of MARKET_OFFERS)
        if (
          !profile.marketClaims?.includes(offer.id) &&
          offer.parts.some((id) => !profile.inventory[id])
        )
          picks.push({
            op: { type: "purchase-offer", offerId: offer.id },
            item: offer.id,
            weight:
              0.28 *
              (params.scenario === "spotlight" &&
              offer.id === cohort.featuredOffer
                ? 2
                : 1),
          });
      for (const part of Object.values(profile.inventory).slice(0, 8)) {
        const stat =
          PARTS[part.definitionId].slot === "ring" ? "attack" : "stability";
        try {
          upgradePreview(profile, part.definitionId, stat);
          picks.push({
            op: { type: "upgrade", partId: part.definitionId, stat },
            item: part.definitionId,
            weight: persona === "builder" ? 0.35 : 0.04,
          });
        } catch {
          /* Ineligible/capped upgrade. */
        }
      }
      if (!picks.length) return;
      const total = picks.reduce((n, x) => n + x.weight, 0);
      let ticket = r("pick:" + turn) * total;
      const pick =
        picks.find((x) => (ticket -= x.weight) <= 0) ?? picks[picks.length - 1];
      a.attempts++;
      const opid = "choice:" + turn,
        when = iso(turn * 180000 + 2000),
        phase = a.matches < 2 ? "onboarding" : "subsequent";
      try {
        const result = applyEconomyOperation(profile, pick.op, opid, when);
        profile = result.profile;
        if (r("retry:" + turn) < 0.2) {
          const retry = applyEconomyOperation(profile, pick.op, opid, when);
          if (!retry.duplicate || retry.profile.balance !== profile.balance)
            throw Error("Receipt replay changed wallet");
          duplicateReceipts++;
        }
        const event = profile.events.at(-1)!;
        recordCommerce(
          experience,
          event.id,
          event.type,
          {
            partId: event.partId,
            slot: pick.slot,
            stat: event.stat,
            credits: -result.delta,
          },
          when,
        );
        a.spend += Math.max(0, -result.delta);
        if (pick.op.type === "upgrade") a.upgrades++;
        else if (result.delta < 0) {
          a.buyers = true;
          if (phase === "subsequent") a.laterBuyer = true;
          if (phase === "subsequent" && pick.slot) {
            a.firstLaterSlot ??= pick.slot;
            if (!a.laterSlots.includes(pick.slot)) a.laterSlots.push(pick.slot);
          }
        }
        a.actions.push({
          at: when,
          kind: pick.op.type,
          item: pick.item,
          cost: -result.delta,
          accepted: true,
          phase,
        });
      } catch (error) {
        if (
          error instanceof Error &&
          error.message === "Receipt replay changed wallet"
        )
          throw error;
        a.rejected++;
        a.actions.push({
          at: when,
          kind: pick.op.type,
          item: pick.item,
          cost: 0,
          accepted: false,
          phase,
        });
      }
    };
    buy(0);
    let adFriction = 0;
    for (let m = 1; m <= 6; m++) {
      if (r("continue:" + m) > (persona === "saver" ? 0.64 : 0.9) - adFriction)
        break;
      const matchId = id + ":m" + m,
        win = r("win:" + m) < 0.5,
        offset = m * 180000;
      addEvent(
        experience,
        "start:" + m,
        "match_started",
        { matchId, sessionId: "first", fixture: true },
        iso(offset - 70000),
      );
      completeCareer(
        experience,
        matchId,
        {
          winnerId: win ? "player" : "rival",
          sessionId: "first",
          fixture: true,
        },
        iso(offset),
      );
      a.matches++;
      const credits = matchCredits(win);
      a.earned += credits;
      profile.balance += credits;
      profile.ledger.push({
        id: matchId,
        at: iso(offset),
        delta: credits,
        balance: profile.balance,
        reason: "match-reward",
        reference: matchId,
      });
      // A local eligibility record lets the actual upgrade gate see the modeled completed matches.
      profile.matches[matchId] = {
        id: matchId,
        mode: "career",
        config: {
          seed: params.seed,
          catalogueVersion: "simulation",
          tuningVersion: STUDY_MODEL,
          builds: [],
        },
        completed: {
          winnerId: win ? "player" : "rival",
          reason: "spin-out",
          tick: 3600,
        },
        reward: credits,
      };
      const transition = {
        matchId,
        winnerId: win ? "player" : "rival",
        sessionId: "first",
        kind:
          cohort.adPolicy === "menu_return"
            ? ("menu_return" as const)
            : ("post_match" as const),
      };
      if (transition.kind !== "menu_return" || r("menu:" + m) < 0.7) {
        const claim = claimAd(
          experience,
          transition,
          params.mockAds,
          iso(offset + 500),
        );
        if (claim) {
          a.adImpressions++;
          closeAd(
            experience,
            matchId,
            r("close:" + m) < 0.94 ? "dismissed" : "abandoned",
            iso(offset + 5500),
          );
          adFriction = !params.adFriction
            ? 0
            : cohort.adPolicy === "post_match"
              ? 0.12
              : cohort.adPolicy === "post_win"
                ? 0.08
                : 0.04;
        }
      }
      buy(m);
    }
    const returnAt = at0 + DAY * (1 + r("return-time")),
      returnProb = (persona === "collector" ? 0.42 : 0.29) - adFriction;
    if (r("d1") < returnProb && returnAt <= ASOF) {
      addEvent(
        experience,
        "session:d1",
        "session_started",
        { sessionId: "d1", fixture: true },
        new Date(returnAt).toISOString(),
      );
      a.returnedD1 = true;
    }
    a.balance = profile.balance;
    a.phase = a.matches < 2 ? "onboarding" : "subsequent";
    if (
      !Number.isSafeInteger(profile.balance) ||
      profile.balance < 0 ||
      profile.ledger.reduce((n, t) => n + t.delta, 0) !== profile.balance
    )
      throw Error("Invalid synthetic wallet");
    // Keep all agent choices, and bounded experience events needed for audit/retention; never real identities.
    agents.push(a);
  }
  const sum = (
      key:
        | "spend"
        | "earned"
        | "balance"
        | "matches"
        | "attempts"
        | "rejected"
        | "adImpressions",
    ) => agents.reduce((n, a) => n + a[key], 0),
    impressions = sum("adImpressions");
  return {
    version: "study-1",
    id:
      "study-" +
      params.seed +
      "-" +
      params.scenario +
      "-" +
      params.size +
      "-" +
      Number(params.mockAds) +
      "-" +
      Number(params.adFriction),
    createdAt: new Date().toISOString(),
    traffic: "synthetic",
    params,
    virtualAsOf: new Date(ASOF).toISOString(),
    model: STUDY_MODEL,
    assumptions: [
      "Seeded agents are not people. Model assumptions create the observed choice patterns.",
      "Persona preferences are assigned independently of experiment arms.",
      "Neutral has no imposed spotlight/featured-offer effect; roster ownership and budgets still matter.",
      "Spotlight model multiplies initial focused-slot choice weight by 2.1 and later weight by 1.55; featured-offer weight doubles.",
      "Budget scenario uses inverse-square part-price weighting; premium combines +10% starting credits AND +10% prices.",
      "Modeled match outcomes are 50/50, not physical combat simulations. Match credits use the game reward rule.",
      "Mock ads run through the existing eligibility/cap/claim state machine only in this simulation. Live ads remain off. Optional adFriction subtracts 0.12/0.08/0.04 from modeled continuation after post-match/post-win/menu-return impressions.",
      "D1 is a modeled return at 24–48h; only agents observed for 48h enter its denominator.",
      "Whole blades and combos are not assigned a fabricated single-slot preference.",
      "Intervals describe Monte Carlo uncertainty under this model, not human confidence or proven conversion lift.",
    ],
    integrity: {
      walletsValid: true,
      duplicateReceipts,
      liveAssignments: agents.filter((a) => a.assignment.source === "flagsmith")
        .length,
      fallbackAssignments: agents.filter(
        (a) => a.assignment.source === "fallback",
      ).length,
      previewAssignments: agents.filter(
        (a) => a.assignment.source === "preview",
      ).length,
      repeatChecks: 0,
      repeatPasses: 0,
      configurationChanged: false,
    },
    totals: {
      agents: agents.length,
      exposed: agents.filter((a) => a.exposed).length,
      buyers: agents.filter((a) => a.buyers).length,
      spend: sum("spend"),
      earned: sum("earned"),
      balance: sum("balance"),
      matches: sum("matches"),
      attempts: sum("attempts"),
      rejected: sum("rejected"),
      impressions,
      mockValueUsd: (impressions / 1000) * 2,
      mature: agents.filter((a) => a.retentionMature).length,
      returned: agents.filter((a) => a.retentionMature && a.returnedD1).length,
    },
    groups: {
      focus: studyGroups(
        agents,
        (a) => a.assignment.focus,
        (a) => a.focusExposed,
      ),
      economy: studyGroups(agents, (a) => a.assignment.economy),
      roster: studyGroups(agents, (a) => a.assignment.roster),
      featured: studyGroups(
        agents,
        (a) => a.assignment.featuredOffer ?? "legacy",
      ),
      ads: studyGroups(
        agents,
        (a) => a.assignment.adPolicy ?? "none",
        (a) => a.adImpressions > 0,
      ),
    },
    agents: agents.map((a, i) => ({
      ...a,
      experience: { ...a.experience, events: i < 8 ? a.experience.events : [] },
    })),
  };
}
