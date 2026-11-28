import { initPhysics } from "./physics";
import { matchupMatrix } from "./balance";
self.onmessage = async () => {
  try { await initPhysics(); self.postMessage({ result: await matchupMatrix() }); }
  catch (e) { self.postMessage({ error: String(e) }); }
};
