import assert from "node:assert/strict";
import { test } from "node:test";
import { MOVES } from "@/game/data/moves";
import { DEX_ORDER, SPAWNS, SPECIES } from "@/game/data/species";

test("50 Arten mit fortlaufenden Nummern und bekannten Attacken", () => {
  assert.equal(DEX_ORDER.length, 50);
  DEX_ORDER.forEach((id, i) => assert.equal(SPECIES[id].dex, i + 1, id));
  for (const s of Object.values(SPECIES)) for (const [, move] of s.learnset) assert.ok(MOVES[move], `${s.id}: ${move}`);
});

test("jede Fundstelle nennt eine echte Art mit passenden Leveln", () => {
  for (const [biome, table] of Object.entries(SPAWNS)) {
    assert.ok(table.some((e) => !e.when), `${biome}: immer mindestens eine Art`);
    for (const e of table) assert.ok(SPECIES[e.species] && e.min <= e.max && e.weight > 0, `${biome}: ${e.species}`);
  }
});
