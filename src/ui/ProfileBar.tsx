import { useState } from "react";
import type { useProfiles } from "../services/useProfiles";
export function ProfileBar({ account }: { account: ReturnType<typeof useProfiles> }) {
  const [name, setName] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState("");
  return <section className="profile-bar" aria-label="Local player profile">
    <div><span className="eyebrow">LOCAL PROFILE / BROWSER SAVE</span>
      <strong>{account.profile?.name ?? "Build your first blade."}</strong>
      <p>{account.profile ? `${account.profile.id.slice(0, 8)} · saved on this browser` : "Starter components + 300 fictional credits once per profile."}</p></div>
    {account.profile && <a href="#market" className="wallet" aria-label="Credit balance">{account.profile.balance} <small>credits</small></a>}
    <label>Switch local profile<select aria-label="Active local profile" disabled={account.loading || busy} value={account.profile?.id ?? ""}
      onChange={e => { setError(""); void account.choose(e.target.value).catch(e => setError(String(e))); }}>
      <option value="">Choose profile</option>{account.profiles.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
    <form onSubmit={async e => { e.preventDefault(); setBusy(true); setError("");
      try { await account.create(name); setName(""); } catch (e) { setError(String(e)); } finally { setBusy(false); } }}>
      <label>New local profile<input aria-label="New profile name" value={name} maxLength={24} onChange={e => setName(e.target.value)} placeholder="Your arena name" /></label>
      <button disabled={busy || account.loading || !name.trim()}>Create profile</button>
    </form>
    {(error || account.error) && <p role="alert">{error || account.error}</p>}
    <small className="local-mode-note">Trusted local demo · no online login. Saves are editable by the browser owner; credits have no monetary value.</small>
  </section>;
}
