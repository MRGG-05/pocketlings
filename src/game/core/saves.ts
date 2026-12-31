/**
 * Spielstände. Jeder der drei Plätze hat eine eigene, geprüfte Sicherung im
 * Browser. Ein Server (Next.js + PostgreSQL) ist optional und wird zusätzlich
 * beschrieben, wenn er antwortet.
 */
import { parseSaveData } from "@/lib/save-validation";
import type { SaveData, SaveSummary } from "../types";
import { STANDALONE } from "./platform";

export const SLOTS = [1, 2, 3] as const;

const TOKEN_KEY = "pocketlings.owner.v1";
const LEGACY_KEY = "pocketlings.backup.v1";
const slotKey = (slot: number) => `pocketlings.slot.v1.${slot}`;

/** false, sobald kein Server antwortet (oder im Standalone-Build). */
let serverEnabled = !STANDALONE;

export const hasServer = () => serverEnabled;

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

/* ------------------------------------------------------------ lokal */

export interface LocalSave {
  slot: number;
  savedAt: string;
  data: SaveData;
}

function parseEntry(raw: string | null): LocalSave | null {
  if (!raw) return null;
  try {
    const entry = JSON.parse(raw) as Partial<LocalSave>;
    const data = parseSaveData(entry.data);
    if (!data || typeof entry.slot !== "number" || !SLOTS.includes(entry.slot as 1 | 2 | 3)) return null;
    return { slot: entry.slot, savedAt: typeof entry.savedAt === "string" ? entry.savedAt : new Date(0).toISOString(), data };
  } catch {
    return null;
  }
}

/** Alte Einzel-Sicherung (ein Schlüssel für alle Plätze) einmalig übernehmen. */
function migrateLegacy() {
  const raw = localStorage.getItem(LEGACY_KEY);
  if (!raw) return;
  const entry = parseEntry(raw);
  if (entry && !localStorage.getItem(slotKey(entry.slot))) localStorage.setItem(slotKey(entry.slot), JSON.stringify(entry));
  // Kaputte Daten bleiben zur Rettung unter anderem Namen erhalten.
  if (!entry) localStorage.setItem(`${LEGACY_KEY}.defekt`, raw);
  localStorage.removeItem(LEGACY_KEY);
}

export function readLocal(slot: number): LocalSave | null {
  try {
    migrateLegacy();
    return parseEntry(localStorage.getItem(slotKey(slot)));
  } catch {
    return null;
  }
}

export function writeLocal(slot: number, data: SaveData): boolean {
  try {
    localStorage.setItem(slotKey(slot), JSON.stringify({ slot, savedAt: new Date().toISOString(), data } satisfies LocalSave));
    return true;
  } catch {
    return false; // Speicher voll oder gesperrt
  }
}

function removeLocal(slot: number) {
  try {
    migrateLegacy();
    localStorage.removeItem(slotKey(slot));
  } catch {
    // ohne Speicher gibt es nichts zu löschen
  }
}

function localSummary(entry: LocalSave): SaveSummary {
  const d = entry.data;
  return {
    id: `local-${entry.slot}`,
    slot: entry.slot,
    playerName: d.playerName,
    badges: d.badges.length,
    dexCaught: new Set(d.caught).size,
    playSeconds: d.playSeconds,
    updatedAt: entry.savedAt,
  };
}

/* ------------------------------------------------------------ server */

async function api(path: string, init?: RequestInit): Promise<Response | null> {
  if (!serverEnabled) return null;
  try {
    const res = await fetch(path, { cache: "no-store", signal: AbortSignal.timeout(6000), ...init });
    // 503 = Datenbank nicht eingerichtet, 404 = keine API vorhanden
    if (res.status === 503 || (res.status === 404 && path.startsWith("/api/saves?"))) serverEnabled = false;
    return res.ok ? res : null;
  } catch {
    return null;
  }
}

async function listServer(): Promise<SaveSummary[]> {
  const res = await api(`/api/saves?owner=${encodeURIComponent(ownerToken())}`);
  if (!res) return [];
  try {
    return ((await res.json()) as { saves: SaveSummary[] }).saves ?? [];
  } catch {
    return [];
  }
}

/* ------------------------------------------------------------ öffentlich */

const time = (s: SaveSummary) => Date.parse(s.updatedAt) || 0;

/** Alle belegten Plätze, neuester zuerst. Wirft nie. */
export async function listSaves(): Promise<SaveSummary[]> {
  const bySlot = new Map<number, SaveSummary>();
  for (const slot of SLOTS) {
    const local = readLocal(slot);
    if (local) bySlot.set(slot, localSummary(local));
  }
  for (const remote of await listServer()) {
    const local = bySlot.get(remote.slot);
    if (!local || time(remote) > time(local) + 1000) bySlot.set(remote.slot, remote);
  }
  return [...bySlot.values()].sort((a, b) => time(b) - time(a));
}

/** Lädt den Stand zu einem Listeneintrag; fällt auf die lokale Sicherung zurück. */
export async function loadSave(summary: SaveSummary): Promise<SaveData | null> {
  if (!summary.id.startsWith("local-")) {
    const res = await api(`/api/saves/${summary.id}?owner=${encodeURIComponent(ownerToken())}`);
    if (res) {
      try {
        const data = parseSaveData(((await res.json()) as { data: unknown }).data);
        if (data) return data;
      } catch {
        // fällt unten auf die lokale Sicherung zurück
      }
    }
  }
  return readLocal(summary.slot)?.data ?? null;
}

/** Speichert lokal und, falls vorhanden, auf dem Server. */
export async function storeSave(slot: number, data: SaveData): Promise<{ local: boolean; server: boolean }> {
  const local = writeLocal(slot, data);
  const res = await api("/api/saves", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ owner: ownerToken(), slot, data }),
  });
  return { local, server: !!res };
}

/** Löscht einen Platz überall, damit nichts wieder auftaucht. */
export async function deleteSlot(slot: number): Promise<boolean> {
  removeLocal(slot);
  let ok = true;
  for (const remote of await listServer()) {
    if (remote.slot !== slot) continue;
    const res = await api(`/api/saves/${remote.id}?owner=${encodeURIComponent(ownerToken())}`, { method: "DELETE" });
    ok &&= !!res;
  }
  return ok;
}
