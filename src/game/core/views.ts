import { MOVES } from "../data/moves";
import { SPECIES } from "../data/species";
import { maxHp, statValue, xpProgress } from "../logic/creatures";
import type { CreatureInstance } from "../types";
import type { CreatureView } from "./store";

export function creatureView(c: CreatureInstance): CreatureView {
  const spec = SPECIES[c.species];
  return {
    uid: c.uid,
    species: c.species,
    name: spec.name,
    level: c.level,
    hp: c.hp,
    maxHp: maxHp(c),
    status: c.status,
    xpPct: xpProgress(c),
    types: spec.types,
    shiny: c.shiny,
    stats: { atk: statValue(c, "atk"), def: statValue(c, "def"), spd: statValue(c, "spd") },
    moves: c.moves.map((m) => {
      const move = MOVES[m.id];
      return {
        id: m.id,
        name: move.name,
        type: move.type,
        pp: m.pp,
        maxPp: move.pp,
        power: move.power,
        accuracy: move.accuracy,
        description: move.description,
      };
    }),
  };
}
