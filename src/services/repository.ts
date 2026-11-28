import { applyEconomyOperation, createMarketProfile } from "../domain/economy";
import type { EconomyOperation, LocalProfile } from "../domain/economy";
const DB_NAME = "spinforge-local-v1";
let opening: Promise<IDBDatabase> | undefined;
function db() {
  if (!opening) opening = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore("profiles", { keyPath: "id" });
    request.onerror = () => { opening = undefined; reject(request.error); };
    request.onblocked = () => { opening = undefined; reject(new Error("Close older SpinForge tabs to update local storage.")); };
    request.onsuccess = () => { const database = request.result; database.onversionchange = () => { database.close(); opening = undefined; }; resolve(database); };
  });
  return opening;
}
export async function listProfiles(): Promise<LocalProfile[]> {
  const database = await db();
  return new Promise((resolve, reject) => {
    const tx = database.transaction("profiles", "readonly"), request = tx.objectStore("profiles").getAll();
    tx.oncomplete = () => resolve(request.result.filter((p:LocalProfile)=>!p.archived)); tx.onabort = () => reject(tx.error);
  });
}
export async function readProfile(id: string): Promise<LocalProfile | undefined> {
  const database = await db();
  return new Promise((resolve, reject) => {
    const tx = database.transaction("profiles", "readonly"), request = tx.objectStore("profiles").get(id);
    tx.oncomplete = () => resolve(request.result); tx.onabort = () => reject(tx.error);
  });
}
async function mutate(id: string, transform: (value: LocalProfile | undefined) => LocalProfile) {
  const database = await db();
  return new Promise<LocalProfile>((resolve, reject) => {
    // Overlapping readwrite transactions on this store serialize across tabs, not just promises.
    const tx = database.transaction("profiles", "readwrite"), store = tx.objectStore("profiles"), request = store.get(id);
    let value: LocalProfile, failure: unknown;
    request.onsuccess = () => { try { value = transform(request.result);
      if(request.result&&!request.result.marketVersion&&value.marketVersion===2){store.put({...request.result,id:id+':before-market-v2',archived:true});localStorage.removeItem('spinforge-blueprint:'+id);}
      store.put(value); }
      catch (error) { failure = error; tx.abort(); } };
    tx.onabort = () => reject(failure ?? tx.error ?? new Error("Local transaction aborted."));
    tx.oncomplete = () => { window.dispatchEvent(new Event("spinforge-profile-updated"));
      if (typeof BroadcastChannel !== "undefined") { const channel = new BroadcastChannel(DB_NAME); channel.postMessage(id); channel.close(); }
      resolve(structuredClone(value)); };
  });
}
export function newProfile(name: string, id: string = crypto.randomUUID()) {
  return mutate(id, existing => existing ?? createMarketProfile(id, name, new Date().toISOString()));
}
export function migrateMarketProfile(id:string){
 return mutate(id,existing=>{
  if(!existing)throw new Error('Profile not found.');if(existing.marketVersion===2)return existing;
  const next=createMarketProfile(existing.id,existing.name,new Date().toISOString());
  if(!existing.sandboxCredits){next.inventory={...existing.inventory,...next.inventory};next.balance=existing.balance;next.ledger=existing.ledger;next.events=existing.events;next.receipts=existing.receipts;next.matches=existing.matches;}
  next.revision=existing.revision+1;return next;
 });
}
export function transact(profileId: string, operation: EconomyOperation, operationId: string = crypto.randomUUID()) {
  return mutate(profileId, existing => {
    if (!existing) throw new Error("Choose a local profile first.");
    return applyEconomyOperation(existing, operation, operationId, new Date().toISOString()).profile;
  });
}
export function subscribeProfiles(callback: () => void) {
  const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(DB_NAME) : null;
  channel?.addEventListener("message", callback);
  window.addEventListener("spinforge-profile-updated", callback);
  return () => { channel?.close(); window.removeEventListener("spinforge-profile-updated", callback); };
}
