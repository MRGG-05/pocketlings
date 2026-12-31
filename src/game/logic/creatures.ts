import { MOVES } from "../data/moves";
import { SPECIES } from "../data/species";
import type { CreatureInstance, MoveSlot, StatKey } from "../types";

export const MAX_LEVEL = 60;

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export function maxHp(c: Pick<CreatureInstance, "species" | "level">): number {
  const base = SPECIES[c.species].base.hp;
  return Math.floor((2 * base * c.level) / 100) + c.level + 10;
}

export function statValue(c: Pick<CreatureInstance, "species" | "level">, key: StatKey): number {
  const base = SPECIES[c.species].base[key];
  return Math.floor((2 * base * c.level) / 100) + 5;
}

export function xpForLevel(level: number): number {
  if (level <= 1) return 0;
  return Math.floor(0.8 * level * level * level);
}

export function movesAtLevel(speciesId: string, level: number): MoveSlot[] {
  const known = SPECIES[speciesId].learnset
    .filter(([lv]) => lv <= level)
    .map(([, id]) => id);
  const unique = Array.from(new Set(known)).slice(-4);
  return unique.map((id) => ({ id, pp: MOVES[id].pp }));
}

export function createCreature(speciesId: string, level: number, shinyRoll = true): CreatureInstance {
  const shiny = shinyRoll && Math.random() < 1 / 80;
  const c: CreatureInstance = {
    uid: uid(),
    species: speciesId,
    level,
    xp: xpForLevel(level),
    hp: 0,
    moves: movesAtLevel(speciesId, level),
    status: null,
    shiny,
  };
  c.hp = maxHp(c);
  return c;
}

export function healFull(c: CreatureInstance) {
  c.hp = maxHp(c);
  c.status = null;
  for (const m of c.moves) m.pp = MOVES[m.id].pp;
}

export interface LevelResult {
  levels: number[];
  learned: string[];
}

function learnMove(c: CreatureInstance, moveId: string): boolean {
  if (c.moves.some((m) => m.id === moveId)) return false;
  const move = MOVES[moveId];
  if (c.moves.length < 4) {
    c.moves.push({ id: moveId, pp: move.pp });
    return true;
  }
  // Replace the weakest damaging move if the new one is stronger, otherwise the first status move.
  let worst = 0;
  let worstScore = Infinity;
  c.moves.forEach((slot, i) => {
    const m = MOVES[slot.id];
    const score = m.power === 0 ? 35 : m.power;
    if (score < worstScore) {
      worstScore = score;
      worst = i;
    }
  });
  if (move.power !== 0 && move.power < worstScore) return false;
  c.moves[worst] = { id: moveId, pp: move.pp };
  return true;
}

export function gainXp(c: CreatureInstance, amount: number): LevelResult {
  const result: LevelResult = { levels: [], learned: [] };
  if (c.level >= MAX_LEVEL) return result;
  c.xp += amount;
  while (c.level < MAX_LEVEL && c.xp >= xpForLevel(c.level + 1)) {
    const before = maxHp(c);
    c.level += 1;
    if (c.hp > 0) c.hp += maxHp(c) - before;
    result.levels.push(c.level);
    for (const [lv, id] of SPECIES[c.species].learnset) {
      if (lv === c.level && learnMove(c, id)) result.learned.push(id);
    }
  }
  return result;
}

export function pendingEvolution(c: CreatureInstance): string | null {
  const evo = SPECIES[c.species].evolvesTo;
  return evo && c.level >= evo.level ? evo.id : null;
}

export function evolve(c: CreatureInstance, into: string): string[] {
  const before = maxHp(c);
  c.species = into;
  if (c.hp > 0) c.hp = Math.max(1, c.hp + (maxHp(c) - before));
  const learned: string[] = [];
  for (const [lv, id] of SPECIES[into].learnset) {
    if (lv <= c.level && lv >= c.level - 2 && learnMove(c, id)) learned.push(id);
  }
  return learned;
}

export function xpProgress(c: CreatureInstance): number {
  const cur = xpForLevel(c.level);
  const next = xpForLevel(c.level + 1);
  return Math.max(0, Math.min(1, (c.xp - cur) / Math.max(1, next - cur)));
}
