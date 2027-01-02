import { parseSaveData } from "@/lib/save-validation";
import type { SaveData, SaveSummary } from "../types";

const TOKEN_KEY = "pocketlings.owner.v1";
/** Legacy key (one backup for all slots); now the prefix of one key per slot. */
const BACKUP_KEY = "pocketlings.backup.v1";
const BROKEN_KEY = "pocketlings.backup.broken";
export const SLOTS = [1, 2, 3] as const;

const slotKey = (slot: number) => `${BACKUP_KEY}.${slot}`;

let sessionToken: string | null = null;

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
    // No storage: a random identity for this visit instead of one shared by everybody.
    return (sessionToken ??= `session-${Math.random().toString(36).slice(2, 12)}-${Date.now().toString(36)}`);
  }
}

export interface Backup {
  slot: number;
  savedAt: string;
  data: SaveData;
  /** false until the server confirmed exactly this state (undefined: legacy backup). */
  synced?: boolean;
}

function parseBackup(raw: string): Backup | null {
  try {
    const value = JSON.parse(raw) as Partial<Backup> | null;
    if (!value || !SLOTS.includes(value.slot as 1) || typeof value.savedAt !== "string") return null;
    const data = parseSaveData(value.data);
    return data ? { slot: value.slot!, savedAt: value.savedAt, data, synced: value.synced } : null;
  } catch {
    return null;
  }
}

/** Keeps unreadable data aside instead of deleting it, so nothing is lost for good. */
function quarantine(key: string, raw: string, suffix: string) {
  localStorage.setItem(`${BROKEN_KEY}.${suffix}`, raw);
  localStorage.removeItem(key);
}

/** Moves the old shared backup into the key of its slot. Returns false if it was broken. */
function migrateLegacy(): boolean {
  const raw = localStorage.getItem(BACKUP_KEY);
  if (!raw) return true;
  const legacy = parseBackup(raw);
  if (!legacy) {
    quarantine(BACKUP_KEY, raw, "legacy");
    return false;
  }
  const current = localStorage.getItem(slotKey(legacy.slot));
  const existing = current ? parseBackup(current) : null;
  if (!existing || existing.savedAt < legacy.savedAt) localStorage.setItem(slotKey(legacy.slot), raw);
  localStorage.removeItem(BACKUP_KEY);
  return true;
}

/** All valid local backups; `broken` lists what had to be set aside. */
export function readBackups(): { backups: Backup[]; broken: string[] } {
  const backups: Backup[] = [];
  const broken: string[] = [];
  try {
    if (!migrateLegacy()) broken.push("alte Sicherung");
    for (const slot of SLOTS) {
      const raw = localStorage.getItem(slotKey(slot));
      if (!raw) continue;
      const backup = parseBackup(raw);
      if (backup && backup.slot === slot) backups.push(backup);
      else {
        quarantine(slotKey(slot), raw, String(slot));
        broken.push(`Platz ${slot}`);
      }
    }
  } catch {
    // Storage unavailable (private mode): only server saves exist.
  }
  return { backups, broken };
}

export const readBackup = (slot: number): Backup | null => readBackups().backups.find((b) => b.slot === slot) ?? null;

/** Returns the timestamp of the backup, or null if the browser refused to store it. */
export function writeBackup(slot: number, data: SaveData): string | null {
  try {
    const savedAt = new Date().toISOString();
    localStorage.setItem(slotKey(slot), JSON.stringify({ slot, savedAt, data, synced: false } satisfies Backup));
    return savedAt;
  } catch {
    return null; // Storage full or disabled: the server copy is still attempted.
  }
}

/** Marks a backup as stored on the server (only if it was not replaced meanwhile). */
export function markSynced(slot: number, savedAt: string) {
  try {
    const raw = localStorage.getItem(slotKey(slot));
    const value = raw ? (JSON.parse(raw) as Backup) : null;
    if (value?.savedAt === savedAt) localStorage.setItem(slotKey(slot), JSON.stringify({ ...value, synced: true }));
  } catch {
    // Not critical: the backup simply keeps priority over the server copy.
  }
}

export function removeBackup(slot: number) {
  try {
    localStorage.removeItem(slotKey(slot));
    const raw = localStorage.getItem(BACKUP_KEY);
    if (raw && parseBackup(raw)?.slot === slot) localStorage.removeItem(BACKUP_KEY);
  } catch {
    // Storage unavailable: nothing to remove.
  }
}

/** True if the local backup holds progress the server copy does not have. */
export function localWins(server: SaveSummary, backup: Backup): boolean {
  if (backup.synced === false) return true;
  if (backup.synced === true) return false;
  return Date.parse(backup.savedAt) > Date.parse(server.updatedAt);
}

const summarize = (id: string, b: Backup): SaveSummary => ({
  id,
  slot: b.slot,
  playerName: b.data.playerName,
  badges: b.data.badges.length,
  dexCaught: b.data.caught.length,
  playSeconds: Math.round(b.data.playSeconds),
  updatedAt: b.savedAt,
});

/** One entry per slot (server or this device, whichever is newer), newest first. */
export function mergeSaves(server: SaveSummary[], backups: Backup[]): SaveSummary[] {
  const merged: SaveSummary[] = [];
  for (const slot of SLOTS) {
    const s = server.find((e) => e.slot === slot);
    const b = backups.find((e) => e.slot === slot);
    if (b && (!s || localWins(s, b))) merged.push(summarize(s?.id ?? `local-${slot}`, b));
    else if (s) merged.push(s);
  }
  return merged.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

/** The single-file version is opened from disk: there is no server to talk to. */
export const offline = () => typeof location !== "undefined" && location.protocol === "file:";
const requireServer = () => {
  if (offline()) throw new Error("Kein Server (Spieldatei).");
};

export async function listSaves(): Promise<SaveSummary[]> {
  requireServer();
  const res = await fetch(`/api/saves?owner=${encodeURIComponent(ownerToken())}`, { cache: "no-store", signal: AbortSignal.timeout(8_000) });
  if (!res.ok) throw new Error("Spielstände konnten nicht geladen werden.");
  const body = (await res.json()) as { saves: SaveSummary[] };
  return body.saves;
}

export async function fetchSave(id: string): Promise<{ slot: number; data: SaveData }> {
  requireServer();
  const res = await fetch(`/api/saves/${id}?owner=${encodeURIComponent(ownerToken())}`, { cache: "no-store", signal: AbortSignal.timeout(8_000) });
  if (!res.ok) throw new Error("Spielstand nicht gefunden.");
  return (await res.json()) as { slot: number; data: SaveData };
}

export async function putSave(slot: number, data: SaveData): Promise<void> {
  requireServer();
  const body = JSON.stringify({ owner: ownerToken(), slot, data });
  const res = await fetch("/api/saves", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body,
    // Browsers reject keepalive requests above 64 KB.
    keepalive: body.length < 30_000,
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error("Speichern fehlgeschlagen.");
}

export async function removeSave(id: string): Promise<void> {
  requireServer();
  const res = await fetch(`/api/saves/${id}?owner=${encodeURIComponent(ownerToken())}`, { method: "DELETE" });
  if (!res.ok && res.status !== 404) throw new Error("Löschen fehlgeschlagen.");
}

// --- Transfer as a file -----------------------------------------------------

export interface SlotSave {
  slot: number;
  savedAt: string;
  data: SaveData;
}

export interface ImportStep {
  incoming: SlotSave;
  current: SlotSave | null;
  action: "add" | "replace" | "skip";
}

export function buildSaveFile(slots: SlotSave[]): string {
  return JSON.stringify({ app: "pocketlings", format: 1, exportedAt: new Date().toISOString(), slots });
}

/** The valid slots of an exported file, or null if it is not a Pocketlings save file. */
export function parseSaveFile(text: string): SlotSave[] | null {
  try {
    const value = JSON.parse(text) as { app?: unknown; format?: unknown; slots?: unknown };
    if (value?.app !== "pocketlings" || value.format !== 1 || !Array.isArray(value.slots)) return null;
    const out: SlotSave[] = [];
    for (const entry of value.slots) {
      const b = parseBackup(JSON.stringify(entry));
      if (b && !out.some((o) => o.slot === b.slot)) out.push({ slot: b.slot, savedAt: b.savedAt, data: b.data });
    }
    return out.length ? out.sort((a, b) => a.slot - b.slot) : null;
  } catch {
    return null;
  }
}

/** Newer wins: an older file never replaces newer progress. */
export function planImport(incoming: SlotSave[], current: SlotSave[]): ImportStep[] {
  return incoming.map((entry) => {
    const existing = current.find((c) => c.slot === entry.slot) ?? null;
    const action = !existing ? "add" : Date.parse(existing.savedAt) >= Date.parse(entry.savedAt) ? "skip" : "replace";
    return { incoming: entry, current: existing, action };
  });
}

/** Writes the planned slots; a replaced state is kept aside, so nothing is lost. */
export function applyImport(steps: ImportStep[]): number {
  let written = 0;
  for (const { incoming, current, action } of steps) {
    if (action === "skip") continue;
    if (current) localStorage.setItem(`${BACKUP_KEY}.replaced.${incoming.slot}`, JSON.stringify(current));
    localStorage.setItem(slotKey(incoming.slot), JSON.stringify({ ...incoming, synced: false } satisfies Backup));
    written++;
  }
  return written;
}
