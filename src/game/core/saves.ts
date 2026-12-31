import { parseSaveData } from "@/lib/save-validation";
import type { SaveData, SaveSummary } from "../types";

const TOKEN_KEY = "pocketlings.owner.v1";
/** Eine Sicherung pro Spielplatz: `pocketlings.backup.v1.<slot>`. */
const BACKUP_PREFIX = "pocketlings.backup.v1.";
/** Altes, gemeinsames Format (ein Schlüssel für alle Plätze). Wird beim Lesen übernommen. */
const LEGACY_BACKUP_KEY = "pocketlings.backup.v1";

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

export interface Backup {
  slot: number;
  savedAt: string;
  data: SaveData;
}

const isSlot = (v: unknown): v is number => typeof v === "number" && [1, 2, 3].includes(v);

/** Liest und prüft eine Sicherung. Beschädigte Einträge werden verworfen. */
function parseBackup(raw: string | null, key: string): Backup | null {
  if (!raw) return null;
  try {
    const obj = JSON.parse(raw) as { slot?: unknown; savedAt?: unknown; data?: unknown };
    const data = parseSaveData(obj.data);
    if (!isSlot(obj.slot) || typeof obj.savedAt !== "string" || !data) throw new Error("invalid backup");
    return { slot: obj.slot, savedAt: obj.savedAt, data };
  } catch {
    try {
      localStorage.removeItem(key);
    } catch {
      // Storage disabled: nothing to clean up.
    }
    return null;
  }
}

/** Sicherung eines Spielplatzes (geprüft). */
export function readBackup(slot: number): Backup | null {
  try {
    const key = BACKUP_PREFIX + slot;
    const backup = parseBackup(localStorage.getItem(key), key);
    if (backup) return backup;
    // Altes Format übernehmen, falls es zu diesem Platz gehört.
    const legacy = parseBackup(localStorage.getItem(LEGACY_BACKUP_KEY), LEGACY_BACKUP_KEY);
    return legacy && legacy.slot === slot ? legacy : null;
  } catch {
    return null;
  }
}

/** Alle gültigen Sicherungen, neueste zuerst. */
export function readBackups(): Backup[] {
  const found: Backup[] = [];
  try {
    for (const slot of [1, 2, 3]) {
      const b = readBackup(slot);
      if (b) found.push(b);
    }
  } catch {
    return [];
  }
  return found.sort((a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt));
}

export function writeBackup(slot: number, data: SaveData) {
  try {
    const value = JSON.stringify({ slot, savedAt: new Date().toISOString(), data } satisfies Backup);
    localStorage.setItem(BACKUP_PREFIX + slot, value);
  } catch {
    // Storage full or disabled: the server copy is still attempted.
  }
}

/** Entfernt die lokale Sicherung eines Platzes (inkl. altem Format, falls es zu diesem Platz gehört). */
export function removeBackup(slot: number) {
  try {
    localStorage.removeItem(BACKUP_PREFIX + slot);
    const legacy = parseBackup(localStorage.getItem(LEGACY_BACKUP_KEY), LEGACY_BACKUP_KEY);
    if (legacy && legacy.slot === slot) localStorage.removeItem(LEGACY_BACKUP_KEY);
  } catch {
    // Storage disabled: nothing to remove.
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
