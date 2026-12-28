import { SPECIES } from "./species";

/** Server-side validation for save data. Never trust the client payload. */

export const ID_RE = /^[A-Za-z0-9-]{8,64}$/;
/** Largest coordinate accepted for the trainer position. */
export const WORLD_LIMIT = 190;
export const MAX_PARTY = 6;
export const MAX_BOX = 300;

export type SaveRecord = Record<string, unknown>;

export interface SaveData {
  name: string;
  pos: { x: number; z: number };
  party: SaveRecord[];
  box: SaveRecord[];
  inventory: { pocketBalls: number; superBalls: number; potions: number };
}

function isNum(v: unknown, lo: number, hi: number): boolean {
  return typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi;
}

function isPocketling(v: unknown): boolean {
  if (!v || typeof v !== "object") return false;
  const o = v as SaveRecord;
  return (
    typeof o.uid === "string" &&
    o.uid.length <= 64 &&
    typeof o.speciesId === "string" &&
    Boolean(SPECIES[o.speciesId]) &&
    typeof o.name === "string" &&
    o.name.length <= 24 &&
    isNum(o.level, 1, 100) &&
    isNum(o.xp, 0, 1e9) &&
    isNum(o.hp, 0, 1e6) &&
    isNum(o.maxHp, 1, 1e6) &&
    isNum(o.atk, 0, 1e6) &&
    isNum(o.def, 0, 1e6) &&
    isNum(o.spd, 0, 1e6)
  );
}

/** Returns clean save data, or null when the payload is invalid. */
export function sanitizeSave(raw: unknown): SaveData | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const pos = (r.pos ?? {}) as Record<string, unknown>;
  if (!isNum(pos.x, -WORLD_LIMIT, WORLD_LIMIT) || !isNum(pos.z, -WORLD_LIMIT, WORLD_LIMIT)) return null;
  if (!Array.isArray(r.party) || r.party.length > MAX_PARTY || !r.party.every(isPocketling)) return null;
  if (!Array.isArray(r.box) || r.box.length > MAX_BOX || !r.box.every(isPocketling)) return null;
  const inv = (r.inventory ?? {}) as Record<string, unknown>;
  if (!isNum(inv.pocketBalls, 0, 999) || !isNum(inv.superBalls, 0, 999) || !isNum(inv.potions, 0, 999)) return null;
  return {
    name: typeof r.name === "string" ? r.name.slice(0, 24) : "Trainer",
    pos: { x: Number(pos.x), z: Number(pos.z) },
    party: r.party as SaveRecord[],
    box: r.box as SaveRecord[],
    inventory: {
      pocketBalls: Number(inv.pocketBalls),
      superBalls: Number(inv.superBalls),
      potions: Number(inv.potions),
    },
  };
}
