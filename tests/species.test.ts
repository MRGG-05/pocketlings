import assert from "node:assert/strict";
import { test } from "node:test";
import { MOVES } from "@/game/data/moves";
import { DEX_ORDER, SPAWNS, SPECIES, STARTERS } from "@/game/data/species";
import { LEGEND_SPOTS } from "@/game/world/layout";

test("115 Arten mit fortlaufenden Nummern und bekannten Attacken", () => {
  assert.equal(DEX_ORDER.length, 115);
  DEX_ORDER.forEach((id, i) => assert.equal(SPECIES[id].dex, i + 1, id));
  for (const s of Object.values(SPECIES)) for (const [, move] of s.learnset) assert.ok(MOVES[move], `${s.id}: ${move}`);
});

test("jede Fundstelle nennt eine echte Art mit passenden Leveln", () => {
  for (const [biome, table] of Object.entries(SPAWNS)) {
    assert.ok(table.some((e) => !e.when), `${biome}: immer mindestens eine Art`);
    for (const e of table) assert.ok(SPECIES[e.species] && e.min <= e.max && e.weight > 0, `${biome}: ${e.species}`);
  }
});

test("jede Art ist im Spiel zu bekommen", () => {
  const found = new Set([...STARTERS, "ignaron", "nimbara", ...LEGEND_SPOTS.map((l) => l.species)]);
  for (const table of Object.values(SPAWNS)) for (const e of table) found.add(e.species);
  for (let i = 0; i < 3; i++) for (const s of Object.values(SPECIES)) if (found.has(s.id) && s.evolvesTo) found.add(s.evolvesTo.id);
  assert.deepEqual(DEX_ORDER.filter((id) => !found.has(id)), []);
});
