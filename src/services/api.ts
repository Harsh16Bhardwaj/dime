import type { LocalProfile } from "../domain/economy";
export interface AccountData {
  operator?:boolean;
  user: { id: string; username: string; email: string };
  profile: LocalProfile;
  stats: { wins: number; losses: number; draws: number };
  prices: Record<string, number>;
}
export async function api<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch("/api" + path, {
    credentials: "same-origin",
    ...(body !== undefined
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  let data;
  try {
    data = await response.json();
  } catch {
    throw Error("Server unavailable. Please try again.");
  }
  if (!response.ok) throw Error(data.error ?? "Server unavailable.");
  return data as T;
}
