import type { Inventory, Pocketling } from "./battle";

/** Client-side save model. The server stores the same shape in Postgres. */
export interface GameSave {
  name: string;
  pos: { x: number; z: number };
  party: Pocketling[];
  box: Pocketling[];
  inventory: Inventory;
}

const ID_KEY = "pocketlings.playerId";

/** Stable browser profile id, created once and stored in localStorage. */
export function getPlayerId(): string {
  let id = window.localStorage.getItem(ID_KEY);
  if (!id || id.length < 8) {
    id =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
    window.localStorage.setItem(ID_KEY, id);
  }
  return id;
}

async function readJson<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
  return data;
}

export async function fetchSave(id: string): Promise<GameSave | null> {
  const res = await fetch(`/api/save?id=${encodeURIComponent(id)}`, { cache: "no-store" });
  const data = await readJson<{ save: GameSave | null }>(res);
  return data.save;
}

export async function putSave(id: string, save: GameSave): Promise<void> {
  const res = await fetch("/api/save", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ id, save }),
  });
  await readJson<{ ok: boolean }>(res);
}

export async function deleteSave(id: string): Promise<void> {
  const res = await fetch(`/api/save?id=${encodeURIComponent(id)}`, { method: "DELETE" });
  await readJson<{ ok: boolean }>(res);
}
