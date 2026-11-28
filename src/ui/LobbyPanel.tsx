import { useState } from "react";
import type { OnlineClient } from "../services/online";
import type { LocalProfile, EconomyOperation } from "../domain/economy";
import { ARENAS } from "../engine/arenas";
import { ownedFamilies } from "../domain/market";
import { familyBuild } from "../domain/families";
export function LobbyPanel({
  client,
  profile,
  act,
  onFriends,
}: {
  client: OnlineClient;
  profile: LocalProfile;
  act: (id: string, op: EconomyOperation) => Promise<LocalProfile>;
  onFriends: () => void;
}) {
  const room = client.lobby!,
    self = room.members.find((m) => m.id === profile.id)!,
    host = room.host === profile.id,
    waiting = room.phase === "waiting";
  const [gear, setGear] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [copied, setCopied] = useState(false);
  const command = (data: Record<string, unknown>) => client.send(data);
  return (
    <section className="room-screen" aria-label="Private room">
      <header className="room-heading">
        <div>
          <h1>ROOM</h1>
          <button
            className="room-code"
            aria-label="Copy room code"
            onClick={() => {
              void navigator.clipboard
                .writeText(room.code)
                .then(() => setCopied(true))
                .catch(() => setError("Copy this code: " + room.code));
            }}
          >
            {copied ? "COPIED" : room.code}
          </button>
        </div>
        <div className="room-heading-actions">
          <button disabled={!waiting} onClick={onFriends}>
            INVITE
          </button>
          <button onClick={() => command({ type: "room-leave" })}>LEAVE</button>
        </div>
      </header>
      <div className="room-options">
        <select
          aria-label="Room arena"
          disabled={!host || !waiting}
          value={room.arena}
          onChange={(e) =>
            command({ type: "room-settings", arena: e.target.value })
          }
        >
          {ARENAS.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
        <div>
          {(["duel", "teams", "ffa"] as const).map((mode) => (
            <button
              key={mode}
              disabled={!host || !waiting}
              aria-pressed={room.mode === mode}
              onClick={() => command({ type: "room-settings", mode })}
            >
              {mode.toUpperCase()}
            </button>
          ))}
        </div>
      </div>
      <div
        className={"room-sides " + (room.mode === "ffa" ? "free-for-all" : "")}
      >
        {(room.mode === "teams" ? [0, 1] : [0]).map((team) => (
          <section key={team} className={"room-side side-" + team}>
            <header>
              <h2>
                {room.mode === "teams"
                  ? team === 0
                    ? "AZURE"
                    : "EMBER"
                  : "PLAYERS"}
              </h2>
              {room.mode === "teams" && (
                <button
                  disabled={
                    !waiting ||
                    self.team === team ||
                    room.members.filter((m) => m.team === team).length >= 2
                  }
                  onClick={() => command({ type: "room-team", team })}
                >
                  JOIN
                </button>
              )}
            </header>
            <div className="room-members">
              {Array.from(
                {
                  length: room.mode === "duel" || room.mode === "teams" ? 2 : 4,
                },
                (_, i) => {
                  const member = (
                    room.mode === "teams"
                      ? room.members.filter((m) => m.team === team)
                      : room.members
                  )[i];
                  return member ? (
                    <article
                      key={member.id}
                      data-self={member.id === profile.id}
                    >
                      <div className="member-mark">
                        {member.name.slice(0, 1).toUpperCase()}
                      </div>
                      <div>
                        <strong>{member.name}</strong>
                        <span>
                          {room.host === member.id
                            ? "HOST"
                            : member.online
                              ? member.ready
                                ? "READY"
                                : "WAITING"
                              : "OFFLINE"}
                        </span>
                      </div>
                      <i
                        className={
                          member.ready ? "ready-light" : "waiting-light"
                        }
                      />
                      {host && member.id !== profile.id && waiting && (
                        <div className="member-actions">
                          <button
                            aria-label={"Make " + member.name + " host"}
                            onClick={() =>
                              command({ type: "room-host", id: member.id })
                            }
                          >
                            LEAD
                          </button>
                          <button
                            aria-label={"Kick " + member.name}
                            onClick={() =>
                              command({ type: "room-kick", id: member.id })
                            }
                          >
                            KICK
                          </button>
                        </div>
                      )}
                    </article>
                  ) : (
                    <article className="empty-seat" key={"empty" + i}>
                      <span>OPEN</span>
                    </article>
                  );
                },
              )}
            </div>
          </section>
        ))}
      </div>
      <footer className="room-footer">
        <button
          disabled={!waiting || self.ready || busy}
          onClick={() => setGear(true)}
        >
          GEAR
        </button>
        <button
          className={self.ready ? "room-ready active" : "room-ready"}
          disabled={!waiting || busy}
          onClick={() => command({ type: "room-ready", ready: !self.ready })}
        >
          {self.ready ? "UNREADY" : "READY"}
        </button>
        {host && (
          <button
            className="game-primary"
            disabled={!room.canStart || busy}
            onClick={() => command({ type: "room-start" })}
          >
            START
          </button>
        )}
        {!waiting && <strong>IN MATCH</strong>}
      </footer>
      {gear && (
        <div className="game-scrim">
          <section
            className="game-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Room gear"
          >
            <button
              className="dialog-close"
              aria-label="Close gear"
              disabled={busy}
              onClick={() => setGear(false)}
            >
              ×
            </button>
            <h2>GEAR</h2>
            <div className="room-gear">
              {ownedFamilies(profile).map((f) => (
                <button
                  key={f}
                  disabled={busy}
                  onClick={() => {
                    setBusy(true);
                    void act(profile.id, {
                      type: "equip-build",
                      build: familyBuild(f),
                    })
                      .then(() => setGear(false))
                      .catch((e) => setError((e as Error).message))
                      .finally(() => setBusy(false));
                  }}
                >
                  {f.toUpperCase()}
                </button>
              ))}
            </div>
          </section>
        </div>
      )}
      {error && (
        <div className="game-scrim">
          <section
            className="game-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-label="Room error"
          >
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
