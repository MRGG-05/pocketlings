/** Reine Spielregeln: Werte, Schaden, Fangen, Erfahrung. */
import { EFFECTIVENESS, MOVES, speciesById, type Move, type Species } from "../data/species";

export interface Monster { species: string; level: number; xp: number; hp: number }

export const maxHp = (m: Pick<Monster, "species" | "level">) => Math.floor((speciesById(m.species).hp * m.level) / 25) + m.level + 14;
export const stat = (base: number, level: number) => Math.floor((base * level) / 25) + 6;
export const xpForNext = (level: number) => level * level * 3 + 12;

export function createMonster(species: string, level: number): Monster {
  return { species, level, xp: 0, hp: maxHp({ species, level }) };
}

export function movesFor(m: Monster): Move[] {
  const sp = speciesById(m.species);
  return [...MOVES.Normal, ...(sp.type === "Normal" ? [] : MOVES[sp.type].filter((mv) => mv.level <= m.level))];
}

export const effectiveness = (move: Move, target: Species) => EFFECTIVENESS[move.type]?.[target.type] ?? 1;

export interface Hit { damage: number; factor: number; missed: boolean; crit: boolean }

export function attack(att: Monster, def: Monster, move: Move, rnd: () => number = Math.random): Hit {
  if (rnd() * 100 >= move.accuracy) return { damage: 0, factor: 1, missed: true, crit: false };
  const a = speciesById(att.species), d = speciesById(def.species);
  const factor = effectiveness(move, d);
  const crit = rnd() < 0.08;
  const stab = move.type === a.type ? 1.3 : 1;
  const base = (((2 * att.level) / 5 + 2) * move.power * (stat(a.atk, att.level) / stat(d.def, def.level))) / 42 + 2;
  const damage = Math.max(1, Math.floor(base * factor * stab * (crit ? 1.6 : 1) * (0.88 + rnd() * 0.12)));
  return { damage, factor, missed: false, crit };
}

export function catchChance(target: Monster): number {
  const sp = speciesById(target.species);
  const missing = 1 - target.hp / maxHp(target);
  return Math.min(0.95, sp.catchRate * (0.45 + missing * 1.6));
}

/** Gibt XP und liefert die Anzahl erreichter Level. */
export function gainXp(m: Monster, amount: number): number {
  let ups = 0;
  m.xp += amount;
  while (m.level < 50 && m.xp >= xpForNext(m.level)) {
    m.xp -= xpForNext(m.level);
    const before = maxHp(m);
    m.level++;
    ups++;
    m.hp += maxHp(m) - before;
  }
  return ups;
}

export const xpReward = (defeated: Monster) => 8 + defeated.level * 7;
