import { useCallback, useEffect, useState } from "react";
import type { EconomyOperation, LocalProfile } from "../domain/economy";
import { listProfiles, newProfile, readProfile, subscribeProfiles, transact, migrateMarketProfile } from "./repository";
const ACTIVE_KEY = "spinforge-active-profile-v1";
export function useProfiles() {
  const [profile, setProfile] = useState<LocalProfile | null>(null), [profiles, setProfiles] = useState<LocalProfile[]>([]),
    [error, setError] = useState(""), [loading, setLoading] = useState(true);
  const refresh = useCallback(async () => {
    try { const all = await listProfiles(), id = localStorage.getItem(ACTIVE_KEY);
      let selected=all.find(p=>p.id===id);if(selected&&selected.marketVersion!==2)selected=await migrateMarketProfile(selected.id);
      setProfiles(all.map(p=>p.id===selected?.id?selected:p));setProfile(selected??null); setError(""); }
    catch (e) { setError(`Local save unavailable: ${String(e)}`); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void refresh(); return subscribeProfiles(() => { void refresh(); }); }, [refresh]);
  const choose = useCallback(async (id: string) => {
    if (id && !await readProfile(id)) throw new Error("Local profile not found.");
    localStorage.setItem(ACTIVE_KEY, id); await refresh();
  }, [refresh]);
  const create = useCallback(async (name: string, onlySelectIfEmpty = false) => {
    const saved = await newProfile(name); if (!onlySelectIfEmpty || !localStorage.getItem(ACTIVE_KEY)) localStorage.setItem(ACTIVE_KEY, saved.id); await refresh(); return saved;
  }, [refresh]);
  const act = useCallback(async (id: string, operation: EconomyOperation, operationId?: string) => {
    const saved = await transact(id, operation, operationId);
    if (localStorage.getItem(ACTIVE_KEY) === id) setProfile(saved);
    return saved;
  }, []);
  return { profile, profiles, error, loading, choose, create, act, refresh };
}
