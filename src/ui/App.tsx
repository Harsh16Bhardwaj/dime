import { onboardingPhase } from "../domain/onboarding";
import { Tutorial } from "./Tutorial";
import { uiSound } from "./feedback";
import { useAccount } from "../services/useAccount";
import { useOnline } from "../services/useOnline";
import { AccountDialog } from "./AccountDialog";
import { FriendsPanel } from "./FriendsPanel";
import { LobbyPanel } from "./LobbyPanel";
import { NetworkMatch } from "./NetworkMatch";
import { ownsBuild } from "../domain/market";
import { ARENAS } from "../engine/arenas";
import type { ArenaId } from "../engine/arenas";
import { GameIcon } from "./GameIcon";
import { baseBudget, familyOf } from "../domain/families";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useExperience } from "../services/useExperience";
import type { AdClaim } from "../domain/experiments";
import type { EconomyOperation } from "../domain/economy";
import { ExperiencePanel } from "./ExperiencePanel";
import { Analytics } from "./Analytics";
import { installModalKeyboard } from "./modalKeyboard";
import { MockAd } from "./MockAd";
import { Scene } from "./Scene";
import { Workshop } from "./Workshop";
import { ServerResults } from "./ServerResults";
import { Results } from "./Results";
import { Market } from "./Market";
import { ProfileBar } from "./ProfileBar";
import { useProfiles } from "../services/useProfiles";
import { ownedBuild } from "../domain/economy";
import { STARTER, PARTS, SLOTS } from "../domain/catalogue";
import type { BladeBuild } from "../domain/catalogue";
import { deriveBuild } from "../domain/build";
import type { MatchConfig } from "../engine/contracts";
import type { PracticeReport } from "./Practice";
const Practice = lazy(() =>
  import("./Practice").then((m) => ({ default: m.Practice })),
);
const ExperimentLab = lazy(() =>
  import("./ExperimentLab").then((m) => ({ default: m.ExperimentLab })),
);
const routes = [
  "home",
  "workshop",
  "arena",
  "market",
  "results",
  "lab",
] as const;
type Route = (typeof routes)[number];
const fromHash = (): Route => {
  const h = location.hash.slice(1);
  return h === "practice" || h === "battle"
    ? "arena"
    : routes.includes(h as Route)
      ? (h as Route)
      : "home";
};
const labels = {
  home: "Menu",
  workshop: "Workshop",
  arena: "Arena",
  market: "Market",
  results: "Results",
  lab: "Lab",
};

export function App() {
  const [tutorial, setTutorial] = useState(
    () => localStorage.getItem("dime-tutorial-v2") !== "done",
  );
  const finishTutorial = () => {
    localStorage.setItem("dime-tutorial-v2", "done");
    setTutorial(false);
  };
  useEffect(installModalKeyboard, []);
  useEffect(() => {
    const tap = (e: MouseEvent) => {
      const target = (e.target as HTMLElement).closest("button,a");
      if (
        target &&
        !target.hasAttribute("disabled") &&
        target.getAttribute("aria-disabled") !== "true"
      )
        uiSound();
    };
    document.addEventListener("click", tap, true);
    return () => document.removeEventListener("click", tap, true);
  }, []);
  const autoProfile = useRef(false);
  const guest = useProfiles(),
    auth = useAccount(),
    account = auth.profile
      ? { ...guest, profile: auth.profile, act: auth.act }
      : guest,
    loaded = useRef("");
  const online = useOnline(auth.profile?.id);
  const [joining, setJoining] = useState(false),
    [roomCode, setRoomCode] = useState("");
  const [authOpen, setAuthOpen] = useState(false),
    [friendsOpen, setFriendsOpen] = useState(false);
  useEffect(() => {
    if (online?.session) setFriendsOpen(false);
  }, [online?.session?.id]);
  const experience = useExperience(
    account.profile?.id,
    Object.values(account.profile?.matches ?? {})
      .filter((m) => m.completed)
      .map((m) => m.id),
  );
  const [ad, setAd] = useState<{ claim: AdClaim; target?: Route } | null>(null);
  const settlingRef = useRef(false),
    adOpen = useRef(false),
    [settling, setSettling] = useState(false);
  const setBusy = useCallback((v: boolean) => {
    settlingRef.current = v;
    setSettling(v);
  }, []);
  const lastCompleted = useRef<{
    matchId: string;
    winnerId: string | null;
    profileId: string;
  } | null>(null);
  const [route, setRoute] = useState<Route>(fromHash),
    routeRef = useRef<Route>(route);
  const [dialog, setDialog] = useState<
      "settings" | "profile" | "experience" | "analytics" | null
    >(null),
    [pending, setPending] = useState<Route | null>(null);
  const [report, setReport] = useState<PracticeReport | null>(null),
    [notice, setNotice] = useState("");
  const [muted, setMuted] = useState(
    () => localStorage.getItem("spinforge-muted") === "true",
  );
  const [quality, setQuality] = useState<"auto" | "low">(() =>
      localStorage.getItem("dime-quality") === "low" ? "low" : "auto",
    ),
    [reducedMotion, setReducedMotion] = useState(
      () => localStorage.getItem("dime-reduced-motion") === "true",
    ),
    [hover, setHover] = useState(false);
  const [build, setBuild] = useState<BladeBuild>(structuredClone(STARTER)),
    [saved, setSaved] = useState<BladeBuild>(structuredClone(STARTER));
  const [arenaPage, setArenaPage] = useState(0);
  const [rivalStyle, setRivalStyle] = useState<"raider" | "warden" | "wisp">(
    "raider",
  );
  const [arenaId, setArenaId] = useState<ArenaId>("classic");
  const [stage, setStage] = useState<"venue" | "mode">("venue"),
    [playing, setPlaying] = useState(false),
    [active, setActive] = useState(false),
    [mode, setMode] = useState<"practice" | "career">("practice"),
    [format, setFormat] = useState<2 | 4>(2);
  const dirty = JSON.stringify(build) !== JSON.stringify(saved),
    guard = useRef({ dirty, active });
  guard.current = {
    dirty,
    active: active || !!online?.session || !!online?.lobby,
  };
  const commitRoute = useCallback((r: Route) => {
    routeRef.current = r;
    setRoute(r);
    history.replaceState(null, "", "#" + r);
  }, []);
  const navigate = useCallback(
    (r: Route) => {
      if (settlingRef.current || adOpen.current) {
        history.replaceState(null, "", "#" + routeRef.current);
        return;
      }
      if (guard.current.dirty || guard.current.active) {
        window.dispatchEvent(new Event("blur"));
        setPending(r);
        history.replaceState(null, "", "#" + routeRef.current);
        return;
      }
      if (
        r === "home" &&
        lastCompleted.current?.profileId === account.profile?.id
      ) {
        const t = lastCompleted.current;
        if (t) {
          setBusy(true);
          void experience
            .transition({
              matchId: t.matchId,
              winnerId: t.winnerId,
              kind: "menu_return",
            })
            .then((claim) => {
              if (claim) {
                adOpen.current = true;
                setAd({ claim, target: r });
              } else {
                setPlaying(false);
                commitRoute(r);
              }
            })
            .catch(() => commitRoute(r))
            .finally(() => setBusy(false));
          return;
        }
      }
      setPlaying(false);
      commitRoute(r);
    },
    [commitRoute, account.profile?.id, experience.transition, setBusy],
  );
  useEffect(() => {
    const f = () => navigate(fromHash());
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, [navigate]);
  useEffect(() => {
    const f = (e: BeforeUnloadEvent) => {
      if (guard.current.dirty || guard.current.active) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    addEventListener("beforeunload", f);
    return () => removeEventListener("beforeunload", f);
  }, []);
  useEffect(() => {
    if (
      !autoProfile.current &&
      !guest.loading &&
      !guest.profile &&
      !guest.profiles.length &&
      !guest.error
    ) {
      autoProfile.current = true;
      void account.create("Player", true).catch((e) => setNotice(String(e)));
    }
  }, [
    guest.loading,
    guest.profile,
    guest.profiles.length,
    guest.error,
    guest.create,
  ]);
  useEffect(() => {
    if (!account.profile || loaded.current === account.profile.id) return;
    loaded.current = account.profile.id;
    let b = ownedBuild(account.profile);
    try {
      const cached = JSON.parse(
        localStorage.getItem("spinforge-blueprint:" + account.profile.id) ??
          "null",
      );
      if (cached) {
        deriveBuild(cached);
        if (!auth.profile || ownsBuild(auth.profile, cached)) b = cached;
      }
    } catch {
      /* Retain valid equipped build. */
    }
    setBuild(b);
    setSaved(b);
  }, [account.profile]);
  const save = async () => {
    try {
      deriveBuild(build);
      if (baseBudget(build) > 444) throw Error("Assembly exceeds power budget");
      if (!account.profile || !ownsBuild(account.profile, build))
        throw Error("Buy this equipment in Market");
      setBusy(true);
      const next = await account.act(account.profile.id, {
        type: "equip-build",
        build,
      });
      const equipped = ownedBuild(next);
      localStorage.setItem(
        "spinforge-blueprint:" + next.id,
        JSON.stringify(equipped),
      );
      setBuild(equipped);
      setSaved(equipped);
      return true;
    } catch (e) {
      setNotice((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const register = async (config: MatchConfig) => {
    if (!account.profile) throw new Error("Select a profile.");
    const id = crypto.randomUUID();
    for (const s of SLOTS)
      if (!account.profile.inventory[config.builds[0][s].definitionId])
        throw new Error(
          `Buy ${PARTS[config.builds[0][s].definitionId].name} in Market, or choose Practice.`,
        );
    for (const s of SLOTS)
      if (account.profile.equipped[s] !== config.builds[0][s].definitionId)
        await account.act(account.profile.id, {
          type: "equip",
          partId: config.builds[0][s].definitionId,
          slot: s,
        });
    await account.act(
      account.profile.id,
      { type: "register-match", matchId: id, mode: "career", config },
      "start:" + id,
    );
    await experience.started(account.profile.id, id).catch(() => {});
    return id;
  };
  const finish = useCallback(
    (r: PracticeReport) => {
      setReport(r);
      setActive(false);
      setPlaying(false);
      setStage("mode");
      if (
        r.mode === "career" &&
        !r.isReplay &&
        r.profileId &&
        r.matchId &&
        r.snapshot.result
      ) {
        const profileId = r.profileId,
          matchId = r.matchId,
          result = r.snapshot.result;
        setBusy(true);
        setNotice("Saving result…");
        void (async () => {
          await account.act(
            profileId,
            { type: "reward", matchId, result },
            "reward:" + matchId,
          );
          await experience.completed(profileId, matchId, {
            result,
            build: r.replay.config.builds[0],
            maxRpm: r.snapshot.blades[0].maxRpm,
            chargeUsed: r.snapshot.blades[0].ledger.consumedChargeJ,
            catalogueVersion: r.replay.config.catalogueVersion,
            tuningVersion: r.replay.config.tuningVersion,
          });
          lastCompleted.current = {
            profileId,
            matchId,
            winnerId: result.winnerId,
          };
          setNotice("Battle credits saved");
          const claim = await experience.transition({
            matchId,
            winnerId: result.winnerId,
            kind: "post_match",
          });
          if (claim) {
            adOpen.current = true;
            setAd({ claim });
          }
        })()
          .catch((e) => setNotice(String(e)))
          .finally(() => setBusy(false));
      }
    },
    [account.act, experience.completed, experience.transition, setBusy],
  );
  const closeAdvertisement = useCallback(
    (reason: "dismissed" | "cancelled" | "abandoned") => {
      if (!ad) return;
      const current = ad;
      adOpen.current = false;
      setAd(null);
      void experience
        .close(current.claim.matchId, reason)
        .catch((e) => setNotice(String(e)));
      if (current.target) commitRoute(current.target);
    },
    [ad, experience.close, commitRoute],
  );
  useEffect(() => {
    if (ad && !experience.adsEnabled) closeAdvertisement("cancelled");
  }, [ad, experience.adsEnabled, closeAdvertisement]);
  const trackedAct = useCallback(
    async (id: string, op: EconomyOperation, operationId?: string) => {
      const p = await account.act(id, op, operationId);
      if (["claim-family", "equip", "equip-build"].includes(op.type)) {
        const next = ownedBuild(p);
        setBuild(next);
        setSaved(next);
        localStorage.setItem("spinforge-blueprint:" + id, JSON.stringify(next));
      } else if (op.type === "upgrade" || op.type === "mastery") {
        const next = structuredClone(saved);
        for (const slot of SLOTS)
          if (next[slot].definitionId === op.partId)
            next[slot] = structuredClone(p.inventory[op.partId]);
        setBuild(next);
        setSaved(next);
        localStorage.setItem("spinforge-blueprint:" + id, JSON.stringify(next));
      }
      const event = p.events[p.events.length - 1];
      if (
        event &&
        [
          "purchase",
          "purchase-blade",
          "purchase-offer",
          "upgrade",
          "equip",
          "equip-build",
        ].includes(op.type)
      )
        await experience.commerce(id, event).catch(() => {});
      return p;
    },
    [account.act, experience.commerce, saved],
  );
  const battleBuild = Object.fromEntries(
    SLOTS.map((s) => [
      s,
      account.profile?.inventory[saved[s].definitionId] ?? saved[s],
    ]),
  ) as BladeBuild;
  const noop = useCallback(() => {}, []);
  const start = (m: "practice" | "career", f: 2 | 4) => {
    if (settlingRef.current || adOpen.current) return;
    setMode(m);
    setFormat(f);
    setPlaying(true);
  };
  return (
    <div
      className={`game-shell route-${route} ${reducedMotion ? "reduced-motion" : ""} ${playing || online?.session ? "match-open" : online?.lobby ? "room-open" : ""}`}
    >
      {auth.loading && <div className="game-loading account-loading">DIME</div>}
      {tutorial && !auth.loading && route !== "lab" && (
        <Tutorial
          build={saved}
          onClose={finishTutorial}
          onPractice={() => {
            finishTutorial();
            commitRoute("arena");
            start("practice", 2);
          }}
        />
      )}
      <header className="game-top">
        <a href="#home" className="game-logo">
          D<span>I</span>ME<i>◆</i>
        </a>
        <div className="game-location">
          {route === "home" ? "" : labels[route]}
        </div>
        <div className="game-top-actions">
          <button
            disabled={dirty || active || !!online?.session || !!online?.lobby}
            onClick={() => navigate("lab")}
          >
            LAB
          </button>
          <button
            disabled={active || !!online?.session || dirty || !!online?.lobby}
            onClick={() => setTutorial(true)}
          >
            HELP
          </button>
          {auth.profile && (
            <button
              disabled={active}
              onClick={() => setFriendsOpen(!friendsOpen)}
            >
              FRIENDS
            </button>
          )}
          <button
            disabled={dirty || active || !!online?.session || settling}
            onClick={() => setAuthOpen(true)}
            className="profile-chip"
          >
            ◉ {auth.profile?.name ?? "SIGN IN"}
            <small>
              {account.profile?.sandboxCredits
                ? "∞"
                : (account.profile?.balance ?? 0)}{" "}
              CR
            </small>
          </button>
          <button
            disabled={dirty || active || !!online?.session || settling}
            aria-label="Settings"
            onClick={() => setDialog("settings")}
          >
            ⚙
          </button>
          <button
            aria-label="Fullscreen"
            onClick={() => {
              if (document.fullscreenElement) void document.exitFullscreen();
              else
                void document.documentElement
                  .requestFullscreen()
                  .catch(() => {});
            }}
          >
            ⛶
          </button>
        </div>
      </header>
      {playing && (
        <button className="arena-exit" onClick={() => navigate("arena")}>
          ‹ ARENA / EXIT
        </button>
      )}
      {!playing && !online?.session && !online?.lobby && route !== "home" && (
        <button className="screen-back" onClick={() => navigate("home")}>
          ‹ MENU
        </button>
      )}
      <main className="game-screen">
        {online?.session ? (
          <NetworkMatch
            key={online.session.id}
            client={online}
            onExit={() => {
              setPlaying(false);
              setActive(false);
              commitRoute("arena");
            }}
            muted={muted}
            quality={quality}
            reducedMotion={reducedMotion}
          />
        ) : online?.lobby && auth.profile ? (
          <LobbyPanel
            client={online}
            profile={auth.profile}
            act={trackedAct}
            onFriends={() => setFriendsOpen(true)}
          />
        ) : route === "lab" ? (
          <Suspense fallback={<div className="game-loading">LAB</div>}>
            <ExperimentLab
              operator={auth.data?.operator === true}
              onSignIn={() => setAuthOpen(true)}
            />
          </Suspense>
        ) : route === "home" ? (
          <section className="game-menu">
            <div
              className="menu-art"
              onPointerEnter={() => setHover(true)}
              onPointerLeave={() => setHover(false)}
              onClick={() => setHover(!hover)}
            >
              <Scene
                mode="workshop"
                hero
                build={saved}
                exploded={hover}
                rotate
                quality={quality}
                reducedMotion={reducedMotion}
                onMetrics={noop}
              />
            </div>
            <div className="menu-main">
              <h1>
                D<span>I</span>ME
              </h1>
              <a className="menu-play" href="#arena">
                <GameIcon name="arena" />
                <div>ENTER ARENA</div>
                <GameIcon name="arrow" />
              </a>
              <a className="menu-option" href="#workshop">
                <GameIcon name="workshop" />
                <div>WORKSHOP</div>
                <GameIcon name="arrow" />
              </a>
              <div className="menu-small">
                <a href="#market">MARKET</a>
                <button onClick={() => setDialog("settings")}>SETTINGS</button>
              </div>
            </div>
            <div className="menu-build">
              <strong>{familyOf(saved.ring.definitionId).toUpperCase()}</strong>
            </div>
          </section>
        ) : route === "workshop" ? (
          <Workshop
            profile={account.profile}
            onPlay={() => navigate("arena")}
            build={build}
            onBuild={setBuild}
            onSave={() => void save()}
            dirty={dirty}
            quality={quality}
            reducedMotion={reducedMotion}
            onMetrics={noop}
          />
        ) : route === "arena" ? (
          playing ? (
            <Suspense
              fallback={<div className="game-loading">LOADING ARENA</div>}
            >
              <Practice
                rivalStyle={rivalStyle}
                arenaId={arenaId}
                onExit={() => {
                  setActive(false);
                  setPlaying(false);
                  setStage("mode");
                }}
                mode={mode}
                initialFormat={format}
                autoLaunch
                onActiveChange={setActive}
                profile={account.profile ?? undefined}
                register={register}
                muted={muted}
                volume={0.4}
                quality={quality}
                reducedMotion={reducedMotion}
                onMetrics={noop}
                onResult={finish}
                build={mode === "career" ? battleBuild : saved}
              />
            </Suspense>
          ) : (
            <section className="arena-lobby">
              <div>
                <h1>
                  {stage === "venue"
                    ? "ARENA"
                    : ARENAS.find((a) => a.id === arenaId)!.name}
                </h1>
                {report && (
                  <p className="last-outcome">
                    {report.snapshot.result?.winnerId === "player"
                      ? "Victory"
                      : report.snapshot.result?.winnerId
                        ? "Defeat"
                        : "Draw"}{" "}
                    · {(report.snapshot.tick / 60).toFixed(1)}s{" "}
                    <button
                      disabled={settling}
                      onClick={() => navigate("results")}
                    >
                      Results
                    </button>
                  </p>
                )}
              </div>
              {stage === "venue" ? (
                <>
                  <div className="arena-catalog">
                    {ARENAS.slice(arenaPage * 4, arenaPage * 4 + 4).map((a) => (
                      <button
                        key={a.id}
                        className={"arena-tile arena-" + a.id}
                        style={
                          { "--arena-color": a.color } as React.CSSProperties
                        }
                        onClick={() => {
                          setArenaId(a.id);
                          setStage("mode");
                        }}
                      >
                        <div className="bowl-emblem">
                          <i />
                          <i />
                          <i />
                        </div>
                        <strong>{a.name}</strong>
                      </button>
                    ))}
                  </div>
                  <div className="arena-pages">
                    <button
                      aria-label="Previous arenas"
                      onClick={() => setArenaPage((arenaPage + 1) % 2)}
                    >
                      ‹
                    </button>
                    <span>{arenaPage + 1} / 2</span>
                    <button
                      aria-label="Next arenas"
                      onClick={() => setArenaPage((arenaPage + 1) % 2)}
                    >
                      ›
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="rival-choices" aria-label="Rival">
                    {(["raider", "warden", "wisp"] as const).map((r) => (
                      <button
                        key={r}
                        aria-pressed={rivalStyle === r}
                        onClick={() => setRivalStyle(r)}
                      >
                        {r.toUpperCase()}
                      </button>
                    ))}
                  </div>
                  <div className="mode-cards">
                    <button
                      disabled={settling}
                      onClick={() => {
                        if (!auth.profile) {
                          setAuthOpen(true);
                          return;
                        }
                        online?.send({
                          type: "offline",
                          arena: arenaId,
                          rivalStyle,
                        });
                      }}
                    >
                      <span>
                        <GameIcon name="arena" />
                      </span>
                      <strong>Offline</strong>
                    </button>
                    <button
                      disabled={settling}
                      onClick={() => start("practice", 4)}
                    >
                      <span>
                        <GameIcon name="core" />
                      </span>
                      <strong>Sandbox</strong>
                    </button>
                    <button
                      disabled={settling}
                      onClick={() => start("practice", 2)}
                    >
                      <span>
                        <GameIcon name="results" />
                      </span>
                      <strong>Practice</strong>
                    </button>
                    <button
                      onClick={() => {
                        if (!auth.profile) {
                          setAuthOpen(true);
                          return;
                        }
                        online?.send({ type: "queue", arena: arenaId });
                      }}
                    >
                      <span>
                        <GameIcon name="home" />
                      </span>
                      <strong>Online</strong>
                    </button>
                  </div>
                  <div className="room-entry">
                    <button
                      onClick={() => {
                        if (!auth.profile) {
                          setAuthOpen(true);
                          return;
                        }
                        online?.send({ type: "room-create", arena: arenaId });
                      }}
                    >
                      HOST
                    </button>
                    <button
                      onClick={() => {
                        if (!auth.profile) {
                          setAuthOpen(true);
                          return;
                        }
                        setJoining(true);
                      }}
                    >
                      JOIN
                    </button>
                  </div>
                  <button
                    className="lobby-back"
                    onClick={() => setStage("venue")}
                  >
                    ‹ Arenas
                  </button>
                </>
              )}
            </section>
          )
        ) : route === "market" ? (
          experience.state ? (
            <Market
              key={account.profile?.id}
              profile={account.profile}
              act={trackedAct}
              authenticated={!!auth.profile}
              onSignIn={() => setAuthOpen(true)}
              focus={
                (auth.profile
                  ? onboardingPhase(auth.profile) === "onboarding"
                    ? auth.profile.marketCohort?.focus
                    : undefined
                  : undefined) ??
                (!auth.profile && experience.state.completed.length < 2
                  ? experience.state.assignment.focus
                  : undefined)
              }
              onExposure={experience.expose}
              quality={quality}
              reducedMotion={reducedMotion}
              onMetrics={noop}
            />
          ) : (
            <div className="game-loading">LOADING COMPONENTS</div>
          )
        ) : auth.profile ? (
          <ServerResults profile={auth.profile} />
        ) : (
          <Results report={report} />
        )}
      </main>
      {joining && (
        <div className="game-scrim">
          <section
            className="game-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Join room"
          >
            <button
              className="dialog-close"
              aria-label="Close join"
              onClick={() => setJoining(false)}
            >
              ×
            </button>
            <h2>JOIN</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                online?.send({ type: "room-join", code: roomCode });
                setJoining(false);
              }}
            >
              <input
                className="room-code-input"
                aria-label="Room code"
                autoComplete="off"
                maxLength={6}
                minLength={6}
                required
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              />
              <button className="game-primary">JOIN</button>
            </form>
          </section>
        </div>
      )}
      {authOpen && (
        <AccountDialog account={auth} onClose={() => setAuthOpen(false)} />
      )}
      {friendsOpen && online && (
        <FriendsPanel
          client={online}
          arena={arenaId}
          onClose={() => setFriendsOpen(false)}
        />
      )}
      {online?.waiting && (
        <div className="game-scrim">
          <section
            className="game-dialog"
            role="dialog"
            aria-label="Matchmaking"
          >
            <h2>FINDING RIVAL</h2>
            <button className="game-primary" onClick={() => online.leave()}>
              CANCEL
            </button>
          </section>
        </div>
      )}
      {online?.notice && (
        <div className="game-status" role="status">
          {online.notice}
        </div>
      )}
      {online?.error && (
        <div className="game-scrim">
          <section
            className="game-dialog"
            role="alertdialog"
            aria-label="Connection"
          >
            <p>{online.error}</p>
            <button className="game-primary" onClick={() => online.dismiss()}>
              Okay
            </button>
          </section>
        </div>
      )}
      {online?.invite && (
        <div className="game-scrim">
          <section
            className="game-dialog"
            role="dialog"
            aria-label="Match invitation"
          >
            <h2>{online.invite.from}</h2>
            <button
              disabled={active || !!online.session}
              onClick={() => {
                online.send({
                  type: "accept-invite",
                  token: online.invite!.token,
                });
                online.dismiss();
              }}
            >
              ACCEPT
            </button>
            <button onClick={() => online.dismiss()}>DECLINE</button>
          </section>
        </div>
      )}
      <nav className="game-nav" aria-label="Game navigation">
        {routes
          .filter((r) => r !== "lab")
          .map((r) => (
            <a
              key={r}
              href={`#${r}`}
              aria-disabled={dirty || active || !!online?.session || settling}
              aria-current={route === r ? "page" : undefined}
            >
              <span aria-hidden="true">
                <GameIcon name={r} />
              </span>
              {labels[r]}
            </a>
          ))}
      </nav>
      {notice && (
        <div className="game-scrim">
          <section
            className="game-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-label="Notice"
          >
            <p>{notice}</p>
            <button className="game-primary" onClick={() => setNotice("")}>
              Okay
            </button>
          </section>
        </div>
      )}
      {pending && (
        <div className="game-scrim">
          <section
            className="game-dialog"
            role="dialog"
            aria-modal="true"
            aria-label={dirty ? "Unsaved build" : "Leave match"}
          >
            <h2>
              {dirty
                ? "Save your build?"
                : online?.lobby && !online.session
                  ? "Leave room?"
                  : "Leave this match?"}
            </h2>
            <p>
              {dirty
                ? "Save before leaving the workshop."
                : "Leaving ends this match without a reward."}
            </p>
            <div className="guard-actions">
              {dirty && (
                <button
                  className="game-primary"
                  onClick={() => {
                    if (baseBudget(build) > 444) {
                      setNotice("Assembly exceeds power budget");
                      return;
                    }
                    void save().then((ok) => {
                      if (ok) {
                        setPending(null);
                        commitRoute(pending);
                      }
                    });
                  }}
                >
                  Save & continue
                </button>
              )}
              <button
                onClick={() => {
                  if (dirty) setBuild(structuredClone(saved));
                  if (online?.session) online.leave();
                  if (online?.lobby) online.send({ type: "room-leave" });
                  setActive(false);
                  setPlaying(false);
                  setPending(null);
                  commitRoute(pending);
                }}
              >
                {dirty ? "Discard changes" : "Leave"}
              </button>
              <button data-dialog-close onClick={() => setPending(null)}>
                Stay
              </button>
            </div>
          </section>
        </div>
      )}
      {ad && <MockAd onClose={closeAdvertisement} />}
      {dialog === "analytics" && <Analytics onClose={() => setDialog(null)} />}
      {dialog && dialog !== "analytics" && (
        <div className="game-scrim">
          <section
            role="dialog"
            aria-modal="true"
            aria-label={
              dialog === "settings"
                ? "Settings"
                : dialog === "experience"
                  ? "Experience preview"
                  : "Profile"
            }
            className="game-dialog"
          >
            <button
              className="dialog-close"
              onClick={() => setDialog(null)}
              aria-label="Close"
            >
              ×
            </button>
            <h2>
              {dialog === "settings"
                ? "Settings"
                : dialog === "experience"
                  ? "Experience preview"
                  : "Profile"}
            </h2>
            {dialog === "experience" ? (
              <ExperiencePanel experience={experience} />
            ) : dialog === "profile" ? (
              <ProfileBar account={account} />
            ) : (
              <div className="settings-list">
                {import.meta.env.DEV && (
                  <>
                    <button onClick={() => setDialog("analytics")}>
                      Analytics
                    </button>
                    <button onClick={() => setDialog("experience")}>
                      Experience preview
                    </button>
                  </>
                )}
                <label>
                  Sound
                  <button
                    onClick={() => {
                      setMuted(!muted);
                      localStorage.setItem("spinforge-muted", String(!muted));
                    }}
                  >
                    {muted ? "OFF" : "ON"}
                  </button>
                </label>
                <label>
                  Graphics
                  <select
                    value={quality}
                    onChange={(e) => {
                      setQuality(e.target.value as "auto" | "low");
                      localStorage.setItem("dime-quality", e.target.value);
                    }}
                  >
                    <option value="auto">Auto</option>
                    <option value="low">Low</option>
                  </select>
                </label>
                <label>
                  Reduced motion
                  <input
                    type="checkbox"
                    checked={reducedMotion}
                    onChange={(e) => {
                      setReducedMotion(e.target.checked);
                      localStorage.setItem(
                        "dime-reduced-motion",
                        String(e.target.checked),
                      );
                    }}
                  />
                </label>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
