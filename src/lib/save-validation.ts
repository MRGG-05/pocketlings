import { MOVES } from "@/game/data/moves";
import { SPECIES } from "@/game/data/species";
import { MAX_LEVEL } from "@/game/logic/creatures";
import type { CreatureInstance, SaveData } from "@/game/types";

export const isOwnerToken = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9-]{8,64}$/.test(value);

export const isUuid = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

// Unknown values would crash the status badges in the UI.
const STATUSES = ["burn", "paralyze", "sleep", "freeze"];

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isFiniteNumber = (v: unknown) => typeof v === "number" && Number.isFinite(v);
const isStringList = (v: unknown) => Array.isArray(v) && v.length <= 500 && v.every((x) => typeof x === "string" && x.length < 64);

function isCreature(v: unknown): v is CreatureInstance {
  return (
    isObject(v) &&
    typeof v.uid === "string" &&
    typeof v.species === "string" &&
    Object.hasOwn(SPECIES, v.species) &&
    isFiniteNumber(v.level) &&
    (v.level as number) >= 1 &&
    (v.level as number) <= 100 && // clamped to MAX_LEVEL afterwards
    isFiniteNumber(v.hp) &&
    isFiniteNumber(v.xp) &&
    Array.isArray(v.moves) &&
    v.moves.length <= 4 &&
    v.moves.every((m) => isObject(m) && typeof m.id === "string" && Object.hasOwn(MOVES, m.id) && isFiniteNumber(m.pp)) &&
    (v.status == null || STATUSES.includes(v.status as string))
  );
}

/** Structural validation of an uploaded save game. */
export function parseSaveData(value: unknown): SaveData | null {
  if (!isObject(value) || value.version !== 1) return null;
  if (JSON.stringify(value).length > 250_000) return null;
  const { playerName, team, box, position, world, inventory } = value;
  if (typeof playerName !== "string" || !playerName.trim() || playerName.length > 32) return null;
  if (!Array.isArray(team) || team.length > 6 || !team.every(isCreature)) return null;
  if (!Array.isArray(box) || box.length > 400 || !box.every(isCreature)) return null;
  if (!isObject(position) || !isFiniteNumber(position.x) || !isFiniteNumber(position.z)) return null;
  if (!isObject(world) || !isFiniteNumber(world.time)) return null;
  if (!isObject(inventory) || !Object.values(inventory).every(isFiniteNumber)) return null;
  if (!isFiniteNumber(value.money) || !isFiniteNumber(value.playSeconds)) return null;
  for (const key of ["seen", "caught", "badges", "defeated", "visited", "collected"] as const) {
    if (!isStringList(value[key])) return null;
  }
  if (!isObject(value.flags) || !isObject(value.appearance) || !isObject(value.respawn)) return null;
  return sanitize(value as unknown as SaveData);
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const unique = (list: string[]) => [...new Set(list)];

/** Out-of-range numbers are corrected, never a reason to drop a whole save. */
function sanitize(data: SaveData): SaveData {
  const creature = (c: CreatureInstance): CreatureInstance => ({
    ...c,
    level: clamp(Math.round(c.level), 1, MAX_LEVEL),
    hp: clamp(c.hp, 0, 9999),
    xp: clamp(c.xp, 0, 1e8),
    moves: c.moves.map((m) => ({ ...m, pp: clamp(m.pp, 0, 99) })),
  });
  return {
    ...data,
    team: data.team.map(creature),
    box: data.box.map(creature),
    money: clamp(data.money, 0, 999_999_999),
    playSeconds: clamp(data.playSeconds, 0, 1e9),
    inventory: Object.fromEntries(Object.entries(data.inventory).map(([k, v]) => [k, clamp(Math.round(v), 0, 9999)])),
    position: { ...data.position, x: clamp(data.position.x, -2000, 2000), z: clamp(data.position.z, -2000, 2000) },
    seen: unique(data.seen),
    caught: unique(data.caught),
    badges: unique(data.badges),
  };
}
