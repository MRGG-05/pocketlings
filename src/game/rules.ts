/** Reine Spielregeln: Werte, Schaden, Fangen, Erfahrung, Speicherstand-Prüfung. */
import { MOVES, SPECIES, species, STRONG, WEAK, type Element, type Move } from "./data";

export interface Pocketling {
  species: number;
  level: number;
  xp: number;
  hp: number;
}

export interface SaveData {
  version: 1;
  team: Pocketling[];
  box: Pocketling[];
  seen: number[];
  caught: number[];
  capsules: number;
  potions: number;
  coins: number;
  defeated: string[];
  visited: string[];
  pos: { x: number; z: number };
}

export const newSave = (): SaveData => ({
  version: 1, team: [], box: [], seen: [], caught: [], capsules: 10, potions: 3, coins: 200,
  defeated: [], visited: ["dorf"], pos: { x: 0, z: 42 },
});

export const maxHp = (p: { species: number; level: number }) =>
  Math.floor((species(p.species).hp * 2 * p.level) / 100) + p.level + 10;
export const stat = (p: Pocketling, key: "atk" | "def" | "speed") =>
  Math.floor((species(p.species)[key] * 2 * p.level) / 100) + 5;
export const create = (id: number, level: number): Pocketling => ({ species: id, level, xp: 0, hp: maxHp({ species: id, level }) });

export function movesOf(p: Pocketling): Move[] {
  const type = species(p.species).type;
  const list = [MOVES.Normal[0], MOVES[type][0]];
  if (p.level >= 7) list.push(MOVES[type][1]);
  if (p.level >= 11) list.push(MOVES.Normal[1]);
  return list;
}

export function effectiveness(attack: Element, defend: Element): number {
  if (STRONG[attack].includes(defend)) return 2;
  return WEAK[attack].includes(defend) ? 0.5 : 1;
}

export type WeatherBoost = "sonnig" | "bewölkt" | "regen";

export interface Hit {
  damage: number;
  effect: number;
  missed: boolean;
}

export function attack(a: Pocketling, d: Pocketling, move: Move, weather: WeatherBoost, rnd: () => number = Math.random): Hit {
  const effect = effectiveness(move.type, species(d.species).type);
  if (rnd() * 100 >= move.accuracy) return { damage: 0, effect, missed: true };
  const stab = move.type === species(a.species).type ? 1.35 : 1;
  const sky =
    weather === "regen" ? (move.type === "Wasser" ? 1.25 : move.type === "Feuer" ? 0.75 : 1)
    : weather === "sonnig" && move.type === "Feuer" ? 1.2 : 1;
  const base = (((2 * a.level) / 5 + 2) * move.power * (stat(a, "atk") / stat(d, "def"))) / 50 + 2;
  return { damage: Math.max(1, Math.floor(base * stab * sky * effect * (0.88 + rnd() * 0.12))), effect, missed: false };
}

/** Wahrscheinlichkeit, mit einer Kapsel zu fangen. */
export function catchChance(target: Pocketling): number {
  const rate = species(target.species).catchRate;
  const hpFactor = 1 - (target.hp / maxHp(target)) * 0.7;
  return Math.min(0.97, rate * 2.6 * hpFactor);
}

export const xpNeeded = (level: number) => 12 + level * level * 3;
export const xpReward = (enemy: Pocketling) => 10 + enemy.level * 7;

export interface Growth {
  levels: number;
  evolvedFrom: number | null;
}

export function gainXp(p: Pocketling, xp: number): Growth {
  let levels = 0;
  let evolvedFrom: number | null = null;
  p.xp += xp;
  while (p.level < 50 && p.xp >= xpNeeded(p.level)) {
    p.xp -= xpNeeded(p.level);
    const before = maxHp(p);
    p.level++;
    levels++;
    const sp = species(p.species);
    if (sp.evolvesTo && sp.evolvesAt && p.level >= sp.evolvesAt) {
      evolvedFrom = p.species;
      p.species = sp.evolvesTo;
    }
    if (p.hp > 0) p.hp += maxHp(p) - before;
  }
  return { levels, evolvedFrom };
}

export const heal = (team: Pocketling[]) => team.forEach((p) => (p.hp = maxHp(p)));

/** Prüft und bereinigt einen Speicherstand aus unsicherer Quelle. */
export function parseSave(input: unknown): SaveData | null {
  if (!input || typeof input !== "object") return null;
  const o = input as Record<string, unknown>;
  if (o.version !== 1 || !Array.isArray(o.team) || !Array.isArray(o.box)) return null;
  const int = (v: unknown, min: number, max: number) =>
    typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.floor(v))) : min;
  const mon = (v: unknown): Pocketling | null => {
    const m = v as Record<string, unknown> | null;
    if (!m || typeof m.species !== "number" || !SPECIES[m.species - 1]) return null;
    const p = { species: m.species, level: int(m.level, 1, 50), xp: int(m.xp, 0, 100000), hp: 0 };
    p.hp = int(m.hp, 0, maxHp(p));
    return p;
  };
  const mons = (v: unknown[], max: number) => v.slice(0, max).map(mon).filter((m): m is Pocketling => m !== null);
  const ids = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((i): i is number => !!SPECIES[(i as number) - 1]))] : []);
  const strings = (v: unknown) => (Array.isArray(v) ? v.filter((s): s is string => typeof s === "string" && s.length < 30).slice(0, 40) : []);
  const pos = (o.pos ?? {}) as Record<string, unknown>;
  const coord = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.min(400, Math.max(-400, v)) : 0);
  return {
    version: 1,
    team: mons(o.team, 6),
    box: mons(o.box, 200),
    seen: ids(o.seen),
    caught: ids(o.caught),
    capsules: int(o.capsules, 0, 999),
    potions: int(o.potions, 0, 999),
    coins: int(o.coins, 0, 999999),
    defeated: strings(o.defeated),
    visited: strings(o.visited),
    pos: { x: coord(pos.x), z: coord(pos.z) },
  };
}
