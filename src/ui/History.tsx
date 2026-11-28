import type { MatchSnapshot, GameEvent } from "../engine/contracts";
export function History({ history, events = [] }: { history: readonly MatchSnapshot[]; events?: readonly GameEvent[] }) {
  const modern=history.some(s=>s.blades[0].strain!==undefined);
  const metrics = [{ key: "rpm", name: "RPM", max: 15000, color: "#315bd6" },
    { key: "chargeJ", name: "Core J", max: 6, color: "#5a963e" },
    { key: modern?"strain":"heatC", name: modern?"Heat %":"Heat °C", max: modern?100:110, color: "#cd6740" },
    { key: "integrity", name: "Integrity", max: 130, color: "#8959aa" }] as const;
  return <div className="history-charts">{metrics.map(m => <figure key={m.key}>
    <figcaption>{m.name} · player · 0–{m.max} · 0–90 s</figcaption>
    <svg viewBox="0 0 360 80" role="img" aria-label={`${m.name} over match time, zero to ninety seconds`}>
      <path d="M0 1V79H360" fill="none" stroke="#bdcac9" />
      {events.filter(e => e.participantId === "player" && (e.type === "discharge-started" || e.type === "contact")).slice(-100).map(e =>
        <line key={e.id} x1={e.tick / 5400 * 360} x2={e.tick / 5400 * 360} y1="2" y2="78" stroke={e.type === "contact" ? "#df7846" : "#8aad59"} opacity="0.3"><title>{e.type} at {(e.tick / 60).toFixed(2)}s</title></line>)}
      <polyline fill="none" stroke={m.color} strokeWidth="2" points={history.map(s =>
        `${s.tick / 5400 * 360},${79 - Math.min(1, (s.blades[0][m.key]??0) / m.max) * 76}`).join(" ")} />
    </svg></figure>)}</div>;
}
