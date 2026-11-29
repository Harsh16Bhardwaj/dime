import {operatorRoute} from './operator';
import {isOperator} from './operator-env';
import {onboardingPhase} from '../src/domain/onboarding';
import {PARTS} from '../src/domain/catalogue';
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { WebSocketServer } from "ws";
import { Store } from "./store";
import { assignCohort, applyCohort, quotedPrices } from "./cohorts";
import {
  authenticated,
  hashPassword,
  verifyPassword,
  issueSession,
  sameOrigin,
  digest,
  sessionToken,
} from "./auth";
import { Matches } from "./matches";
import { CloudGateway } from "./cloud-gateway";
import { marketControls } from "./market-controls";
import { MARKET_OFFERS } from "../src/domain/market";
const cloud =
  process.env.VERCEL === "1" || process.env.DIME_REALTIME === "cloud";
import {
  createMarketProfile,
  applyEconomyOperation,
  ownedBuild,
} from "../src/domain/economy";
import type { EconomyOperation } from "../src/domain/economy";
import { initPhysics3D } from "../src/engine/physics3d";
let environmentKey = process.env.FLAGSMITH_ENVIRONMENT_ID;
if (!environmentKey)
  try {
    environmentKey = /^VITE_FLAGSMITH_ENVIRONMENT_ID\s*=\s*["']?([^\r\n"']+)/m
      .exec(readFileSync(".env.local", "utf8"))?.[1]
      .trim();
  } catch {
    /* Preview is explicitly tagged. */
  }
if (process.env.DIME_FLAGSMITH === "off") environmentKey = undefined;
const getMarketControls = marketControls(environmentKey);
if (!cloud) await initPhysics3D();
if (!process.env.DATABASE_URL) throw Error("DATABASE_URL is required.");
export const store = new Store(process.env.DATABASE_URL);
try {
  await store.init();
} catch {
  throw Error("Database unavailable; check server configuration.");
}
export const matches = cloud ? new CloudGateway(store) : new Matches(store);
const limits = new Map<string, { count: number; until: number }>();
function limited(key: string, max: number, ms: number) {
  let value = limits.get(key);
  if (!value || value.until < Date.now()) {
    value = { count: 0, until: Date.now() + ms };
    limits.set(key, value);
  }
  if (++value.count > max) throw Error("Too many requests. Try again later.");
  if (limits.size > 10000)
    for (const [k, v] of limits) if (v.until < Date.now()) limits.delete(k);
}
const server = createServer(async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const send = (status: number, data: unknown) => {
    res.statusCode = status;
    res.end(JSON.stringify(data));
  };
  try {
    const requestUrl = new URL(req.url ?? "/", `http://${req.headers.host}`);
    const path =
      cloud && requestUrl.searchParams.has("route")
        ? "/api/" + requestUrl.searchParams.get("route")
        : requestUrl.pathname;
    if (path === "/api/health") {
      await store.one("SELECT 1");
      send(200, { ok: true, service: "dime", database: true });
      return;
    }
    if (req.method !== "GET" && !sameOrigin(req)) {
      send(403, { error: "Origin rejected." });
      return;
    }
    let body: Record<string, unknown> = {};
    if (req.method !== "GET") {
      if (!req.headers["content-type"]?.startsWith("application/json"))
        throw Error("JSON body required.");
      const parsed = (req as typeof req & { body?: unknown }).body;
      if (parsed && typeof parsed === "object") {
        if (JSON.stringify(parsed).length > 32768)
          throw Error("Request too large.");
        body = parsed as Record<string, unknown>;
      } else {
        let raw = typeof parsed === "string" ? parsed : "";
        for await (const chunk of req) {
          raw += chunk;
          if (raw.length > 32768) throw Error("Request too large.");
        }
        body = raw ? JSON.parse(raw) : {};
      }
    }
    const ip = req.socket.remoteAddress ?? "local";
    limited(ip + ":all", 300, 60000);
    const identity = await authenticated(store, req);
    const me = async (id: string) => {
      const [user, profile, stats] = await Promise.all([
        store.user(id),
        store.profile(id),
        store.stats(id),
      ]);
      return {
        user: { id, username: user!.username, email: user!.email },
        profile,
        stats,
        prices: quotedPrices(profile),
        operator:isOperator(id),
      };
    };
    if(path.startsWith('/api/ops/')){limited((identity??ip)+':ops',60,60000);await operatorRoute(store,path,req.method??'GET',body,identity,requestUrl.searchParams,send,environmentKey);return;}
    if (path === "/api/register" && req.method === "POST") {
      limited(ip + ":register", 20, 3600000);
      const username = String(body.username ?? "").trim(),
        email = String(body.email ?? "")
          .trim()
          .toLowerCase(),
        password = body.password;
      if (!/^[a-zA-Z0-9_]{3,20}$/.test(username))
        throw Error("Username must be 3–20 letters, numbers or underscores.");
      if (email.length > 254 || !/^\S+@\S+\.\S+$/.test(email))
        throw Error("Enter a valid email.");
      const encoded = await hashPassword(password as string),
        id = randomUUID(),
        at = new Date().toISOString(),
        cohort = await assignCohort(id, environmentKey),
        profile = applyCohort(createMarketProfile(id, username, at), cohort);
      try {
        await store.transaction(async () => {
          await store.run(
            "INSERT INTO dime.users VALUES(?,?,?,?,?)",
            id,
            username,
            email,
            encoded,
            at,
          );
          await store.run(
            "INSERT INTO dime.profiles(user_id,data) VALUES(?,?)",
            id,
            JSON.stringify(profile),
          );
          await store.event(
            id,
            "experiment_assigned",
            cohort,
            "assignment:market-v2",
          );
        });
      } catch {
        throw Error("Username or email is already registered.");
      }
      await issueSession(store, id, res);
      send(201, await me(id));
      return;
    }
    if (path === "/api/login" && req.method === "POST") {
      limited(ip + ":login", 15, 60000);
      const login = String(body.login ?? "")
        .trim()
        .slice(0, 254);
      const row = (await store.one(
        "SELECT id,password FROM dime.users WHERE lower(username)=lower(?) OR lower(email)=lower(?)",
        login,
        login,
      )) as { id: string; password: string } | undefined;
      const fake = "0123456789abcdef0123456789abcdef:" + "00".repeat(64);
      if (
        !(await verifyPassword(
          body.password as string,
          row?.password ?? fake,
        )) ||
        !row
      )
        throw Error("Invalid login.");
      await issueSession(store, row.id, res);
      send(200, await me(row.id));
      return;
    }
    if (!identity) {
      send(401, { error: "Sign in to continue." });
      return;
    }
    if (path === "/api/me" && req.method === "GET") {
      send(200, await me(identity));
      return;
    }
    if (path === "/api/market/config" && req.method === "GET") {
      send(200, await getMarketControls());
      return;
    }
    if (path === "/api/market/view" && req.method === "POST") {
      limited(identity + ":market-view", 60, 60000);
      const offerId = MARKET_OFFERS.find((o) => o.id === body.offerId)?.id;
      if (!offerId) throw Error("Offer unavailable.");
      const controls = await getMarketControls();
      if (!controls.dealsEnabled) throw Error("Deals are paused.");
      await store.event(
        identity,
        "offer_viewed",
        { offerId, controlsSource: controls.source },
        "view:" + offerId,
      );
      send(200, { ok: true });
      return;
    }
    if (path === "/api/logout" && req.method === "POST") {
      await store.run(
        "DELETE FROM dime.sessions WHERE token=?",
        digest(sessionToken(req)),
      );
      matches.clients.get(identity)?.close(4002, "Signed out");
      res.setHeader(
        "Set-Cookie",
        "dime_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0",
      );
      send(200, { ok: true });
      return;
    }
    if (path === "/api/economy" && req.method === "POST") {
      if (await matches.active(identity))
        throw Error("Finish your match before changing equipment.");
      const op = body.operation as EconomyOperation;
      if (
        !op ||
        ![
          "purchase",
          "purchase-blade",
          "purchase-offer",
          "upgrade",
          "mastery",
          "equip",
          "equip-build",
        ].includes(op.type)
      )
        throw Error("Operation is not allowed.");
      if (typeof body.operationId !== "string")
        throw Error("Transaction ID required.");
      const controls =
        op.type === "purchase-offer" ? await getMarketControls() : undefined;
      await store.transaction(async () => {
        const before = await store.profile(identity, true);
        if (
          controls &&
          !controls.dealsEnabled &&
          !before.receipts[body.operationId as string]
        )
          throw Error("Deals are paused. Your credits were not spent.");
        const result = applyEconomyOperation(
          before,
          op,
          body.operationId as string,
          new Date().toISOString(),
        );
        await store.save(result.profile);
        if (!result.duplicate) {
          const event = result.profile.events.at(-1);
          await store.event(
            identity,
            event?.type ?? op.type,
            {
              operation: op,
              phase:onboardingPhase(before),
              slot:event?.partId?PARTS[event.partId]?.slot:undefined,
              parts:
                event?.partIds ?? (event?.partId ? [event.partId] : undefined),
              offerId: event?.offerId,
              familyId: event?.familyId,
              credits: -result.delta,
              revision: result.profile.revision,
            },
            "economy:" + body.operationId,
          );
        }
      });
      send(200, await me(identity));
      return;
    }
    if(path==='/api/market/onboarding-exposure'&&req.method==='POST'){const p=await store.profile(identity);if(onboardingPhase(p)!=='onboarding')throw Error('Onboarding is complete.');await store.event(identity,'onboarding_exposed',{surface:'market',variant:p.marketCohort?.focus,phase:'onboarding'},'exposure:onboarding-server-v1');send(200,{ok:true});return;}
    if (path === "/api/market/exposure" && req.method === "POST") {
      await store.event(
        identity,
        "market_exposed",
        { surface: "market" },
        "exposure:market-v2",
      );
      send(200, { ok: true });
      return;
    }
    if (path === "/api/friends" && req.method === "GET") {
      const rows = (await store.all(
        "SELECT sender,recipient,status FROM dime.friendships WHERE sender=? OR recipient=?",
        identity,
        identity,
      )) as { sender: string; recipient: string; status: string }[];
      send(200, {
        friends: await Promise.all(
          rows.map(async (r) => {
            const id = r.sender === identity ? r.recipient : r.sender;
            return {
              id,
              username: (await store.user(id))!.username,
              status: r.status,
              incoming: r.recipient === identity,
              online: await matches.online(id),
              playing: !!(await matches.active(id)),
            };
          }),
        ),
      });
      return;
    }
    if (path === "/api/friends" && req.method === "POST") {
      limited(identity + ":friends", 30, 60000);
      const target = (await store.one(
        "SELECT id FROM dime.users WHERE lower(username)=lower(?)",
        String(body.username ?? ""),
      )) as { id: string } | undefined;
      if (!target || target.id === identity) throw Error("Player unavailable.");
      await store.transaction(async () => {
        if (
          await store.one(
            "SELECT 1 FROM dime.friendships WHERE (sender=? AND recipient=?) OR (sender=? AND recipient=?)",
            identity,
            target.id,
            target.id,
            identity,
          )
        )
          throw Error("Request already exists.");
        await store.run(
          "INSERT INTO dime.friendships VALUES(?,?,'pending')",
          identity,
          target.id,
        );
      });
      send(200, { ok: true });
      return;
    }
    if (path === "/api/friends/accept" && req.method === "POST") {
      const result = await store.run(
        "UPDATE dime.friendships SET status='accepted' WHERE sender=? AND recipient=? AND status='pending'",
        String(body.id),
        identity,
      );
      if (!result.changes) throw Error("Request not found.");
      send(200, { ok: true });
      return;
    }
    if (path === "/api/friends/remove" && req.method === "POST") {
      await store.run(
        "DELETE FROM dime.friendships WHERE (sender=? AND recipient=?) OR (sender=? AND recipient=?)",
        identity,
        String(body.id),
        String(body.id),
        identity,
      );
      send(200, { ok: true });
      return;
    }
    if (path === "/api/history" && req.method === "GET") {
      const rows = (await store.all(
        "SELECT id,mode,players,result,created FROM dime.matches WHERE result IS NOT NULL AND players::jsonb @> ?::jsonb ORDER BY created DESC LIMIT 30",
        JSON.stringify([identity]),
      )) as {
        id: string;
        mode: string;
        players: string;
        result: string;
        created: string;
      }[];
      const profile = await store.profile(identity);
      send(200, {
        matches: rows.map((row) => ({
          ...row,
          personalResult: profile.matches[row.id]?.completed ?? null,
          reward: profile.matches[row.id]?.reward ?? 0,
        })),
      });
      return;
    }
    if (path === "/api/equipped" && req.method === "GET") {
      send(200, { build: ownedBuild(await store.profile(identity)) });
      return;
    }
    send(404, { error: "Not found." });
  } catch (error) {
    send(400, {
      error:
        error instanceof Error && !("code" in error)
          ? error.message
          : "Request failed. Please try again.",
    });
  }
});
const wss = new WebSocketServer({ noServer: true, maxPayload: 2048 });
server.on("upgrade", async (req, socket, head) => {
  try {
    const id = await authenticated(store, req);
    if (
      !["/ws", "/api/server"].includes(
        new URL(req.url ?? "/", "http://local").pathname,
      ) ||
      !sameOrigin(req) ||
      !id
    ) {
      socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n");
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      void Promise.resolve(matches.attach(id, ws)).catch(() =>
        ws.close(1011, "Connection failed"),
      );
      let count = 0,
        windowAt = Date.now(),
        verifiedAt = Date.now(),
        commands = Promise.resolve();
      ws.on("message", (raw) => {
        commands = commands.then(async () => {
          try {
            if (Date.now() - verifiedAt > 60000) {
              if (!(await authenticated(store, req))) {
                ws.close(4002, "Session expired");
                return;
              }
              verifiedAt = Date.now();
            }
            if (Date.now() - windowAt > 1000) {
              windowAt = Date.now();
              count = 0;
            }
            if (++count > 100) {
              ws.close(1008, "Rate limited");
              return;
            }
            await matches.command(id, JSON.parse(raw.toString()));
          } catch (e) {
            ws.send(
              JSON.stringify({
                type: "error",
                message:
                  e instanceof Error && !("code" in e)
                    ? e.message
                    : "Match unavailable. Please reconnect.",
              }),
            );
          }
        });
      });
      ws.on("close", () => {
        void Promise.resolve(matches.detach(id, ws)).catch(() => {});
      });
      ws.on("error", () => {});
      ws.send(JSON.stringify({ type: "connected" }));
    });
  } catch {
    socket.destroy();
  }
});
if (!process.env.VERCEL)
  server.listen(
    Number(process.env.DIME_PORT ?? 5184),
    process.env.DIME_HOST ?? "127.0.0.1",
    () => console.log("DIME account and match server ready"),
  );
function shutdown() {
  matches.close();
  wss.close();
  server.close(() => {
    void store.close().then(() => process.exit(0));
  });
  setTimeout(() => process.exit(0), 2000).unref();
}
if (!process.env.VERCEL) {
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}
export default server;
