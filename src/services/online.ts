import type { LobbyState } from "../domain/lobby";
import type { RenderSession } from "../engine/session";
import type {
  ControlInput,
  MatchConfig,
  MatchSnapshot,
  GameEvent,
} from "../engine/contracts";
export class RemoteSession implements RenderSession {
  engine: { config: MatchConfig };
  current: MatchSnapshot;
  previous: MatchSnapshot;
  events: GameEvent[] = [];
  paused = false;
  pauseReason = "";
  alpha = 1;
  launchProgress = 0;
  presentation = {
    fps: 0,
    meanFrameMs: 0,
    p95FrameMs: 0,
    dpr: 1,
    calls: 0,
    triangles: 0,
    geometries: 0,
    textures: 0,
  };
  renderCurrent: MatchSnapshot | undefined;
  renderPrevious: MatchSnapshot | undefined;
  renderAlpha = 1;
  readonly network = { latencyMs: 0, snapshotAgeMs: 0 };
  private samples: { at: number; snapshot: MatchSnapshot }[] = [];
  private sent = new Map<number, number>();
  private inputAge = 0;
  private sinceSnapshot = 0;
  private seq = 0;
  private pendingDash = false;
  private pendingPower = false;
  private published = -1;
  private powerSeq = 0;
  private dashSeq = 0;
  private powerHeld = false;
  private dashHeld = false;
  private readonly order: number[];
  private readonly teams?: readonly number[];
  constructor(
    readonly id: string,
    readonly seat: number,
    config: MatchConfig,
    snapshot: MatchSnapshot,
    private send: (data: unknown) => void,
    private now = () => performance.now(),
  ) {
    this.teams = config.teams;
    const rest = config.builds.map((_, i) => i).filter((i) => i !== seat);
    if (config.teams)
      rest.sort(
        (a, b) =>
          Number(config.teams![a] === config.teams![seat]) -
          Number(config.teams![b] === config.teams![seat]),
      );
    this.order = [seat, ...rest];
    this.engine = {
      config: {
        ...config,
        builds: this.order.map((i) => config.builds[i]),
        teams: config.teams
          ? this.order.map((i) =>
              config.teams![i] === config.teams![seat] ? 0 : 1,
            )
          : undefined,
        playerNames: config.playerNames
          ? this.order.map((i) => config.playerNames![i])
          : undefined,
      },
    };
    this.current = this.map(snapshot);
    this.previous = this.current;
    this.samples = [{ at: this.now(), snapshot: this.current }];
  }
  private alias(id: string | undefined | null) {
    if (!id) return id;
    const original =
        id === "player"
          ? 0
          : id === "rival"
            ? 1
            : id.startsWith("blade-")
              ? Number(id.slice(6)) - 1
              : -1,
      index = this.order.indexOf(original);
    return index === 0
      ? "player"
      : index === 1
        ? "rival"
        : index > 1
          ? "blade-" + (index + 1)
          : id;
  }
  private map(snapshot: MatchSnapshot): MatchSnapshot {
    const clone = structuredClone(snapshot);
    clone.blades = this.order.map((i) => ({
      ...clone.blades[i],
      id: this.alias(clone.blades[i].id)!,
      team: this.teams
        ? this.teams[i] === this.teams[this.seat]
          ? 0
          : 1
        : undefined,
    }));
    if (clone.result) {
      clone.result.winnerId = this.alias(clone.result.winnerId) ?? null;
      if (clone.result.winnerTeam !== undefined && this.teams) {
        const won = clone.result.winnerTeam === this.teams[this.seat];
        clone.result.winnerTeam = won ? 0 : 1;
        clone.result.winnerId = won ? "player" : "rival";
      }
    }
    return clone;
  }
  update(snapshot: MatchSnapshot, events: GameEvent[] = []) {
    if (snapshot.tick < this.current.tick) return;
    this.previous = this.current;
    this.current = this.map(snapshot);
    const now = this.now();
    this.samples.push({ at: now, snapshot: this.current });
    this.samples = this.samples.slice(-40);
    const ack = this.current.blades[0].inputSeq;
    if (ack !== undefined && this.sent.has(ack)) {
      this.network.latencyMs = Math.round(now - this.sent.get(ack)!);
      for (const seq of this.sent.keys()) if (seq <= ack) this.sent.delete(seq);
    }
    this.sinceSnapshot = 0;
    this.events.push(
      ...events.map((e) => ({
        ...e,
        participantId: this.alias(e.participantId) ?? undefined,
        otherId: this.alias(e.otherId) ?? undefined,
      })),
    );
    this.events = this.events.slice(-500);
  }
  advance(dt: number, input: ControlInput, onHud: (s: MatchSnapshot) => void) {
    this.launchProgress =
      this.current.tick > 0 ? 1 : Math.min(1, this.launchProgress + dt / 3);
    if (this.current.tick === 0 && this.launchProgress < 1)
      onHud({ ...this.current });
    const now = this.now(),
      target = now - 90;
    this.network.snapshotAgeMs = now - this.samples[this.samples.length - 1].at;
    const right = this.samples.findIndex((s) => s.at >= target);
    if (this.current.result) {
      this.renderPrevious = this.renderCurrent = this.current;
      this.renderAlpha = 1;
    } else if (right > 0) {
      const a = this.samples[right - 1],
        b = this.samples[right];
      this.renderPrevious = a.snapshot;
      this.renderCurrent = b.snapshot;
      this.renderAlpha = Math.min(
        1,
        Math.max(0, (target - a.at) / Math.max(1, b.at - a.at)),
      );
    } else {
      const latest = this.samples[right === 0 ? 0 : this.samples.length - 1],
        lead = Math.max(0, Math.min(0.1, (target - latest.at) / 1000));
      this.renderPrevious = latest.snapshot;
      this.renderCurrent = {
        ...latest.snapshot,
        blades: latest.snapshot.blades.map((b) => ({
          ...b,
          xM: b.xM + (b.active && latest.snapshot.tick > 0 ? b.vxMps * lead : 0),
          zM: b.zM + (b.active && latest.snapshot.tick > 0 ? b.vzMps * lead : 0),
        })),
      };
      this.renderAlpha = 1;
    }
    this.sinceSnapshot += dt;
    this.alpha = Math.min(1, this.sinceSnapshot / (4 / 60));
    this.inputAge += dt;
    if (input.discharge && !this.powerHeld) this.powerSeq++;
    if (input.dash && !this.dashHeld) this.dashSeq++;
    this.powerHeld = input.discharge;
    this.dashHeld = !!input.dash;
    this.pendingDash ||= !!input.dash;
    this.pendingPower ||= input.discharge;
    if (this.inputAge >= 1 / 30 && !this.current.result) {
      this.inputAge = 0;
      this.sent.set(this.seq + 1, now);
      if (this.sent.size > 120)
        this.sent.delete(this.sent.keys().next().value!);
      this.send({
        type: "input",
        matchId: this.id,
        seq: ++this.seq,
        powerSeq: this.powerSeq,
        dashSeq: this.dashSeq,
        input: {
          ...input,
          dash: this.pendingDash,
          discharge: input.discharge || this.pendingPower,
        },
      });
      this.pendingDash = false;
      this.pendingPower = false;
    }
    if (this.published !== this.current.tick || this.current.result) {
      this.published = this.current.tick;
      onHud(this.current);
    }
  }
}
export interface Invite {
  token: string;
  from: string;
  arena: string;
  roomCode?: string;
}
export class OnlineClient {
  socket: WebSocket | null = null;
  session: RemoteSession | null = null;
  connected = false;
  waiting = false;
  error = "";
  notice = "";
  invite: Invite | null = null;
  finished = false;
  lobby: LobbyState | null = null;
  private noticeTimer: ReturnType<typeof setTimeout> | undefined;
  private listeners = new Set<() => void>();
  private stopped = false;
  private retry: ReturnType<typeof setTimeout> | undefined;
  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }
  private notify() {
    for (const fn of this.listeners) fn();
  }
  connect() {
    this.stopped = false;
    const ws = new WebSocket(
      `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`,
    );
    this.socket = ws;
    ws.onopen = () => {
      if (this.socket !== ws) return;
      this.connected = true;
      this.error = "";
      this.notify();
    };
    ws.onmessage = (e) => {
      if (this.socket !== ws) return;
      const m = JSON.parse(e.data);
      if (m.type === "match") {
        this.session = new RemoteSession(
          m.id,
          m.seat,
          m.config,
          m.snapshot,
          (d) => this.send(d),
        );
        this.waiting = false;
        this.finished = false;
        this.notify();
      }
      if (m.type === "snapshot" && this.session && this.session.id === m.id)
        this.session.update(m.snapshot, m.events);
      if (m.type === "finished" && this.session && this.session.id === m.id) {
        this.session.update(m.snapshot);
        this.finished = true;
        this.notify();
        window.dispatchEvent(new Event("dime-account-refresh"));
      }
      if (m.type === "lobby") {
        this.lobby = m.lobby;
        this.waiting = false;
        this.notify();
      }
      if (m.type === "waiting") {
        this.waiting = true;
        this.notify();
      }
      if (m.type === "idle") {
        this.session = null;
        this.waiting = false;
        this.finished = false;
        this.notify();
      }
      if (m.type === "error") {
        this.error = m.message;
        this.notify();
      }
      if (m.type === "notice") {
        this.notice = m.message;
        clearTimeout(this.noticeTimer);
        this.noticeTimer = setTimeout(() => {
          this.notice = "";
          this.notify();
        }, 2800);
        this.notify();
      }
      if (m.type === "invite") {
        this.invite = m;
        this.notify();
      }
    };
    ws.onclose = (e) => {
      if (this.socket !== ws) return;
      this.connected = false;
      this.notify();
      if (!this.stopped && ![4001, 4002].includes(e.code))
        this.retry = setTimeout(() => this.connect(), 2000);
    };
    ws.onerror = () => {};
  }
  send(data: unknown) {
    if (this.socket?.readyState === 1) this.socket.send(JSON.stringify(data));
    else {
      this.error = "Connecting to match server…";
      this.notify();
    }
  }
  dismiss() {
    this.error = "";
    this.invite = null;
    this.notify();
  }
  leave() {
    this.send({ type: "leave" });
    this.session = null;
    this.waiting = false;
    this.finished = false;
    this.notify();
  }
  close() {
    clearTimeout(this.noticeTimer);
    this.stopped = true;
    clearTimeout(this.retry);
    const socket = this.socket;
    this.socket = null;
    this.connected = false;
    socket?.close();
    this.listeners.clear();
  }
}
