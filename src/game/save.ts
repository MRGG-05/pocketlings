/** Format des Spielstands, von Client und API gemeinsam genutzt. */
import type { Monster } from "./logic/battle";
import { SPECIES } from "./data/species";
import type { Season } from "./world/weather";

export interface SaveData {
  v: 1;
  team: Monster[];
  items: { capsule: number; potion: number };
  coins: number;
  seen: string[];
  caught: string[];
  beaten: string[];
  visited: string[];
  pos: { x: number; z: number };
  season: Season;
  hour: number;
}

export const SLOT_PATTERN = /^[0-9a-f-]{36}$/;

export function isSaveData(d: unknown): d is SaveData {
  if (!d || typeof d !== "object") return false;
  const s = d as SaveData;
  const num = (n: unknown) => typeof n === "number" && Number.isFinite(n);
  const ids = new Set(SPECIES.map((x) => x.id));
  const list = (l: unknown) => Array.isArray(l) && l.length <= 64 && l.every((x) => typeof x === "string" && x.length < 40);
  return (
    s.v === 1 &&
    Array.isArray(s.team) && s.team.length > 0 && s.team.length <= 6 &&
    s.team.every((m) => !!m && ids.has(m.species) && num(m.level) && m.level >= 1 && m.level <= 50 && num(m.hp) && num(m.xp)) &&
    !!s.items && num(s.items.capsule) && num(s.items.potion) && num(s.coins) &&
    list(s.seen) && list(s.caught) && list(s.beaten) && list(s.visited) &&
    !!s.pos && num(s.pos.x) && num(s.pos.z) && num(s.hour) &&
    ["spring", "summer", "autumn", "winter"].includes(s.season)
  );
}
