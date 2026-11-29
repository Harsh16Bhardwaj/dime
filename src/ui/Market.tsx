import { uiSound } from "./feedback";
import { discAbility } from "../domain/discs";
import { useEffect, useState } from "react";
import {
  POWER_SPEC,
  familyOf,
  FAMILY_COLORS,
  familyBuild,
} from "../domain/families";
import { ELIGIBLE, PARTS, SLOTS } from "../domain/catalogue";
import type { Slot, Stat } from "../domain/catalogue";
import { ownedBuild, upgradePreview, forgeLevel } from "../domain/economy";
import type { LocalProfile, EconomyOperation } from "../domain/economy";
import {
  MARKET_FAMILIES,
  MARKET_PRICES,
  MARKET_OFFERS,
  bladeQuote,
  offerQuote,
} from "../domain/market";
import { deriveBuild } from "../domain/build";
import { api } from "../services/api";
import { Scene } from "./Scene";
import { ShopToken } from "./ShopToken";
const names = {
  core: "CORE",
  ring: "RING",
  disc: "DISC",
  hub: "LOCK",
  tip: "TIP",
};
export function Market({
  profile,
  act,
  authenticated,
  onSignIn,
  quality,
  reducedMotion,
  onMetrics,
  focus,
  onExposure,
  sandbox = false,
  initialTab,
}: {
  profile: LocalProfile | null;
  act: (
    id: string,
    op: EconomyOperation,
    operationId?: string,
  ) => Promise<LocalProfile>;
  authenticated: boolean;
  onSignIn: () => void;
  quality: "auto" | "low";
  reducedMotion: boolean;
  onMetrics: (c: number, t: number) => void;
  focus?: "ring_first" | "disc_first" | "balanced";
  onExposure?: () => void;
  sandbox?: boolean;
  initialTab?: "blades" | "deals";
}) {
  const [tab, setTab] = useState<"blades" | "parts" | "deals">(
      () => initialTab ?? (focus && focus !== "balanced" ? "parts" : "blades"),
    ),
    [slot, setSlot] = useState<Slot>(focus === "disc_first" ? "disc" : "ring"),
    [familyIndex, setFamilyIndex] = useState(() =>
      profile
        ? Math.max(
            0,
            MARKET_FAMILIES.findIndex((f) => {
              const q = bladeQuote(profile, f);
              return !q.owned && q.cost <= profile.balance;
            }),
          )
        : 3,
    ),
    [offerId, setOfferId] = useState<string>(
      profile?.marketCohort?.featuredOffer ?? MARKET_OFFERS[0].id,
    ),
    [dealsEnabled, setDealsEnabled] = useState(!authenticated || sandbox),
    [stat, setStat] = useState<Stat>("attack"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [bought, setBought] = useState(false);
  useEffect(() => {
    if (profile && focus && (focus === "balanced" || tab === "parts")) {
      onExposure?.();
      if (authenticated && !sandbox)
        void api("/market/onboarding-exposure", {}).catch(() => {});
    }
  }, [profile?.id, focus, tab, authenticated, onExposure]);
  useEffect(() => {
    if (authenticated && !sandbox)
      void api("/market/exposure", {}).catch(() => {});
  }, [authenticated, profile?.id]);
  useEffect(() => {
    if (!authenticated || sandbox) return;
    let live = true;
    const refresh = () =>
      void api<{ dealsEnabled: boolean }>("/market/config")
        .then((c) => {
          if (live) setDealsEnabled(c.dealsEnabled);
        })
        .catch(() => {
          if (live) setDealsEnabled(false);
        });
    refresh();
    const timer = setInterval(refresh, 30000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [authenticated]);
  useEffect(() => {
    if (authenticated && !sandbox && tab === "deals" && dealsEnabled)
      void api("/market/view", { offerId }).catch(() => {});
  }, [authenticated, tab, offerId, dealsEnabled]);
  useEffect(() => {
    if (!bought) return;
    const timer = setTimeout(() => setBought(false), 1400);
    return () => clearTimeout(timer);
  }, [bought]);
  if (!profile)
    return (
      <section className="empty-results">
        <h2>MARKET</h2>
      </section>
    );
  const family = MARKET_FAMILIES[familyIndex],
    quote = bladeQuote(profile, family),
    selectedId = family + "-" + slot,
    owned = profile.inventory[selectedId],
    deal = offerQuote(profile, offerId),
    isPart = tab === "parts",
    isDeal = tab === "deals";
  const price =
    Math.round(
      (MARKET_PRICES[selectedId] *
        (profile.marketCohort?.economy === "premium" ? 1.1 : 1)) /
        5,
    ) * 5;
  const previewBuild = isPart
    ? {
        ...ownedBuild(profile),
        [slot]: owned ?? { definitionId: selectedId, statLevels: {} },
      }
    : isDeal
      ? structuredClone(ownedBuild(profile))
      : quote.build;
  if (isDeal && deal.offer.kind === "blades")
    Object.assign(previewBuild, familyBuild(deal.offer.families[0]));
  if (isDeal && deal.offer.kind !== "blades")
    for (const id of deal.offer.parts) {
      const def = PARTS[id];
      previewBuild[def.slot] = profile.inventory[id] ?? {
        definitionId: id,
        statLevels: {},
      };
    }
  for (const s of SLOTS)
    if (profile.inventory[previewBuild[s].definitionId])
      previewBuild[s] = profile.inventory[previewBuild[s].definitionId];
  const d = deriveBuild(previewBuild),
    forge = forgeLevel(profile).level,
    equipped = isPart
      ? profile.equipped[slot] === selectedId
      : SLOTS.every((s) => profile.equipped[s] === quote.build[s].definitionId),
    isOwned = isDeal
      ? deal.owned || deal.claimed
      : isPart
        ? !!owned
        : quote.owned,
    cost = isDeal ? deal.cost : isPart ? price : quote.cost;
  const power = POWER_SPEC.families.find(
    (f) => f.id === familyOf(previewBuild.core.definitionId),
  )!;
  let upgrade: ReturnType<typeof upgradePreview> | undefined;
  try {
    if (owned && isPart) upgrade = upgradePreview(profile, selectedId, stat);
  } catch {
    /* Level cap. */
  }
  const run = async (op: EconomyOperation) => {
    if (!authenticated) {
      onSignIn();
      return;
    }
    setBusy(true);
    try {
      await act(profile.id, op);
      setError("");
      if (op.type.startsWith("purchase")) {
        setBought(true);
        uiSound("buy");
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section
      className={
        "market-showroom shop-showroom tab-" +
        tab +
        " " +
        (bought ? "purchase-success" : "")
      }
    >
      <div className="market-view">
        <Scene
          mode="workshop"
          build={previewBuild}
          companion={
            isDeal && deal.offer.kind === "blades"
              ? familyBuild(deal.offer.families[1]!)
              : undefined
          }
          quality={quality}
          reducedMotion={reducedMotion}
          rotate
          onMetrics={onMetrics}
        />
        <div className="forge-blade-name">
          <h2>{isDeal ? deal.offer.name : family.toUpperCase()}</h2>
          <span>
            {isDeal
              ? deal.offer.discount + "% OFF"
              : isPart
                ? names[slot]
                : ["vector", "bulwark"].includes(family)
                  ? "ELITE"
                  : "BLADE"}
          </span>
        </div>
        {!isDeal && (
          <>
            <button
              className="showroom-arrow previous"
              aria-label="Previous market blade"
              onClick={() =>
                setFamilyIndex(
                  (familyIndex + MARKET_FAMILIES.length - 1) %
                    MARKET_FAMILIES.length,
                )
              }
            >
              ‹
            </button>
            <button
              className="showroom-arrow next"
              aria-label="Next market blade"
              onClick={() =>
                setFamilyIndex((familyIndex + 1) % MARKET_FAMILIES.length)
              }
            >
              ›
            </button>
          </>
        )}
        <div className="market-ownership">
          {bought
            ? "ACQUIRED"
            : isDeal
              ? "SAVE " + deal.saved + " CR"
              : equipped
                ? "EQUIPPED"
                : isOwned
                  ? "OWNED"
                  : cost + " CR"}
        </div>
      </div>
      <aside className="market-console shop-console">
        <div className="shop-wallet" key={profile.balance}>
          <i>◈</i>
          <strong>{profile.balance.toLocaleString()}</strong>
          <span>CR</span>
        </div>
        <div className="shop-tabs">
          {(["blades", "parts", "deals"] as const).map((t) => (
            <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
              {t.toUpperCase()}
            </button>
          ))}
        </div>
        {isDeal ? (
          <>
            <div className="shop-cards deals-grid">
              {[...MARKET_OFFERS]
                .sort(
                  (a, b) =>
                    Number(b.id === profile.marketCohort?.featuredOffer) -
                    Number(a.id === profile.marketCohort?.featuredOffer),
                )
                .map((o) => {
                  const q = offerQuote(profile, o.id);
                  return (
                    <article
                      key={o.id}
                      className={offerId === o.id ? "selected" : ""}
                      data-owned={q.claimed || q.owned}
                    >
                      <span className="deal-ribbon">−{o.discount}%</span>
                      <button
                        aria-label={"Select " + o.name}
                        onClick={() => setOfferId(o.id)}
                      >
                        <div className="combo-tokens">
                          {o.families.map((f) => (
                            <ShopToken key={f} family={f} />
                          ))}
                        </div>
                        <span>{o.name}</span>
                      </button>
                      <div className="card-price">
                        {q.claimed ? (
                          "CLAIMED"
                        ) : q.owned ? (
                          "OWNED"
                        ) : (
                          <>
                            <s>{q.base}</s>
                            <strong>{q.cost} CR</strong>
                          </>
                        )}
                      </div>
                    </article>
                  );
                })}
            </div>
            <div className="offer-parts">
              {deal.offer.kind === "blades"
                ? deal.offer.families.map((f) => (
                    <span key={f}>{f.toUpperCase()}</span>
                  ))
                : deal.offer.parts.map((id) => (
                    <span key={id}>
                      {familyOf(id).toUpperCase()} {names[PARTS[id].slot]}
                    </span>
                  ))}
            </div>
          </>
        ) : isPart ? (
          <>
            <div className="shop-part-slots">
              {SLOTS.map((s) => (
                <button
                  key={s}
                  className={
                    (focus === "ring_first" && s === "ring") ||
                    (focus === "disc_first" && s === "disc")
                      ? "spotlit"
                      : ""
                  }
                  aria-pressed={slot === s}
                  onClick={() => {
                    setSlot(s);
                    setStat(ELIGIBLE[s][0]);
                  }}
                >
                  {names[s]}
                </button>
              ))}
            </div>
            <h3 className="shop-part-title">
              {family.toUpperCase()} {names[slot]}
            </h3>
            {slot === "disc" && (
              <p className="disc-perk">
                <strong>{discAbility(previewBuild).name}</strong>
                {discAbility(previewBuild).description}
              </p>
            )}
            <div className="showroom-stats">
              {(["attack", "defense", "stamina"] as const).map((s) => (
                <label key={s}>
                  <span>{s}</span>
                  <meter min={0} max={100} value={d.ratings[s]} />
                </label>
              ))}
            </div>
            {owned && (
              <div className="market-upgrades">
                <div className="attribute-choices">
                  {ELIGIBLE[slot].map((s) => (
                    <button
                      key={s}
                      aria-pressed={stat === s}
                      onClick={() => setStat(s)}
                    >
                      {s === "aerodynamics" ? "AERO" : s.toUpperCase()}
                    </button>
                  ))}
                </div>
                <div className="upgrade-level">
                  L{owned.statLevels[stat] ?? 1}
                  <span>→</span>L
                  {upgrade?.nextLevel ?? owned.statLevels[stat] ?? 1}
                </div>
                <button
                  disabled={
                    busy ||
                    !upgrade ||
                    profile.balance < (upgrade?.cost ?? Infinity)
                  }
                  onClick={() =>
                    void run({
                      type: "upgrade",
                      partId: selectedId,
                      stat,
                      expectedLevel: upgrade!.level,
                    })
                  }
                >
                  {upgrade
                    ? "UPGRADE"
                    : (owned.statLevels[stat] ?? 1) >= 10
                      ? "MAX"
                      : `FORGE ${forge + 1}`}
                </button>
                {upgrade && (
                  <strong className="upgrade-price">{upgrade.cost} CR</strong>
                )}
                {slot === "core" && (
                  <button
                    disabled={
                      busy ||
                      (owned.mastery ?? 1) >=
                        POWER_SPEC.forges[forge - 1].masteryCap ||
                      profile.balance <
                        (POWER_SPEC.masteryCosts[(owned.mastery ?? 1) - 1] ??
                          Infinity)
                    }
                    onClick={() =>
                      void run({
                        type: "mastery",
                        partId: selectedId,
                        expectedLevel: owned.mastery ?? 1,
                      })
                    }
                  >
                    MASTERY
                  </button>
                )}
              </div>
            )}
          </>
        ) : (
          <>
            <div className="shop-cards blade-grid">
              {MARKET_FAMILIES.slice(
                Math.floor(familyIndex / 4) * 4,
                Math.floor(familyIndex / 4) * 4 + 4,
              ).map((f) => {
                const q = bladeQuote(profile, f);
                return (
                  <article
                    key={f}
                    className={family === f ? "selected" : ""}
                    style={
                      {
                        "--offer-color": FAMILY_COLORS[f][1],
                      } as React.CSSProperties
                    }
                    data-owned={q.owned}
                  >
                    <button
                      aria-label={"Select " + f.toUpperCase()}
                      onClick={() => setFamilyIndex(MARKET_FAMILIES.indexOf(f))}
                    >
                      <ShopToken family={f} />
                      <span>{f.toUpperCase()}</span>
                    </button>
                    <div className="card-price">
                      {q.owned ? "OWNED" : <strong>{q.cost} CR</strong>}
                    </div>
                  </article>
                );
              })}
            </div>
            <div className="shop-power">
              <strong>{power.power.name.toUpperCase()}</strong>
              <div className="showroom-stats">
                {(["attack", "defense", "stamina"] as const).map((s) => (
                  <label key={s}>
                    <span>{s}</span>
                    <meter min={0} max={100} value={d.ratings[s]} />
                  </label>
                ))}
              </div>
            </div>
          </>
        )}
        <div className="shop-buy">
          <div className="shop-total">
            {isDeal && !isOwned && <s>{deal.base} CR</s>}
            <strong>
              {isOwned ? (isDeal ? "CLAIMED" : "OWNED") : cost + " CR"}
            </strong>
          </div>
          {!authenticated ? (
            <button className="game-primary" onClick={onSignIn}>
              SIGN IN
            </button>
          ) : !isOwned ? (
            <button
              className="game-primary"
              disabled={
                busy || profile.balance < cost || (isDeal && !dealsEnabled)
              }
              onClick={() =>
                void run(
                  isDeal
                    ? { type: "purchase-offer", offerId }
                    : isPart
                      ? { type: "purchase", partId: selectedId }
                      : { type: "purchase-blade", family },
                )
              }
            >
              {busy ? "WAIT" : isDeal && !dealsEnabled ? "PAUSED" : "BUY"}
            </button>
          ) : !isDeal ? (
            <button
              className="game-primary"
              disabled={busy || equipped}
              onClick={() =>
                void run(
                  isPart
                    ? { type: "equip", partId: selectedId, slot }
                    : { type: "equip-build", build: quote.build },
                )
              }
            >
              {equipped ? "EQUIPPED" : "EQUIP"}
            </button>
          ) : (
            <button className="game-primary" disabled>
              CLAIMED
            </button>
          )}
        </div>
      </aside>
      {error && (
        <div className="game-scrim">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-label="Market error"
            className="game-dialog"
          >
            <h2>UNAVAILABLE</h2>
            <p>{error}</p>
            <button className="game-primary" onClick={() => setError("")}>
              Okay
            </button>
          </section>
        </div>
      )}
    </section>
  );
}
