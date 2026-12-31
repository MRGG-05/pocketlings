import type { SaveData, SaveSummary } from "../types";

const TOKEN_KEY = "pocketlings.owner.v1";
const BACKUP_KEY = "pocketlings.backup.v1";

/** Anonymous device identity used to group save slots on the server. */
export function ownerToken(): string {
  try {
    let token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      token = crypto.randomUUID
        ? crypto.randomUUID()
        : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
      localStorage.setItem(TOKEN_KEY, token);
    }
    return token;
  } catch {
    return "anonymous-session-0000";
  }
}

interface Backup {
  slot: number;
  savedAt: string;
  data: SaveData;
}

export function readBackup(): Backup | null {
  try {
    const raw = localStorage.getItem(BACKUP_KEY);
    return raw ? (JSON.parse(raw) as Backup) : null;
  } catch {
    return null;
  }
}

export function writeBackup(slot: number, data: SaveData) {
  try {
    localStorage.setItem(BACKUP_KEY, JSON.stringify({ slot, savedAt: new Date().toISOString(), data } satisfies Backup));
  } catch {
    // Storage full or disabled: the server copy is still attempted.
  }
}

export async function listSaves(): Promise<SaveSummary[]> {
  const res = await fetch(`/api/saves?owner=${encodeURIComponent(ownerToken())}`, { cache: "no-store" });
  if (!res.ok) throw new Error("Spielstände konnten nicht geladen werden.");
  const body = (await res.json()) as { saves: SaveSummary[] };
  return body.saves;
}

export async function fetchSave(id: string): Promise<{ slot: number; data: SaveData }> {
  const res = await fetch(`/api/saves/${id}?owner=${encodeURIComponent(ownerToken())}`, { cache: "no-store" });
  if (!res.ok) throw new Error("Spielstand nicht gefunden.");
  return (await res.json()) as { slot: number; data: SaveData };
}

export async function putSave(slot: number, data: SaveData): Promise<void> {
  const res = await fetch("/api/saves", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ owner: ownerToken(), slot, data }),
    keepalive: true,
  });
  if (!res.ok) throw new Error("Speichern fehlgeschlagen.");
}

export async function removeSave(id: string): Promise<void> {
  const res = await fetch(`/api/saves/${id}?owner=${encodeURIComponent(ownerToken())}`, { method: "DELETE" });
  if (!res.ok) throw new Error("Löschen fehlgeschlagen.");
}
