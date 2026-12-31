import { MOVES } from "@/game/data/moves";
import { SPECIES } from "@/game/data/species";
import type { CreatureInstance, SaveData } from "@/game/types";

export const isOwnerToken = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9-]{8,64}$/.test(value);

export const isUuid = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isFiniteNumber = (v: unknown) => typeof v === "number" && Number.isFinite(v);
const isCount = (v: unknown) => isFiniteNumber(v) && (v as number) >= 0 && (v as number) < 1e9;
const isStringList = (v: unknown) => Array.isArray(v) && v.length <= 500 && v.every((x) => typeof x === "string" && x.length < 64);

function isCreature(v: unknown): v is CreatureInstance {
  return (
    isObject(v) &&
    typeof v.uid === "string" &&
    typeof v.species === "string" &&
    Object.hasOwn(SPECIES, v.species) &&
    isFiniteNumber(v.level) &&
    (v.level as number) >= 1 &&
    (v.level as number) <= 100 &&
    isCount(v.hp) &&
    isCount(v.xp) &&
    Array.isArray(v.moves) &&
    v.moves.length <= 4 &&
    v.moves.every((m) => isObject(m) && typeof m.id === "string" && Object.hasOwn(MOVES, m.id) && isCount(m.pp))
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
  if (!isObject(inventory) || !Object.values(inventory).every(isCount)) return null;
  if (!isCount(value.money) || !isCount(value.playSeconds)) return null;
  for (const key of ["seen", "caught", "badges", "defeated", "visited", "collected"] as const) {
    if (!isStringList(value[key])) return null;
  }
  if (!isObject(value.flags) || !isObject(value.appearance) || !isObject(value.respawn)) return null;
  return value as unknown as SaveData;
}
