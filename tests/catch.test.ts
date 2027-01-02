import assert from "node:assert/strict";
import test from "node:test";
import { SPECIES } from "@/game/data/species";
import { catchChance } from "@/game/logic/battle";
import { createCreature, maxHp } from "@/game/logic/creatures";

test("catch chance rises as HP drops", () => {
  const foe = createCreature("muemmel", 10);
  const full = catchChance(foe, 1);
  foe.hp = Math.ceil(maxHp(foe) / 2);
  const half = catchChance(foe, 1);
  foe.hp = 1;
  const low = catchChance(foe, 1);
  assert.ok(full < half && half < low, `${full} ${half} ${low}`);
  assert.ok(low >= full * 3);
});

test("legendary creatures stay much harder to catch", () => {
  for (const spec of Object.values(SPECIES).filter((s) => s.legendary)) {
    const foe = createCreature(spec.id, 40, false);
    foe.hp = 1;
    assert.ok(catchChance(foe, 1) < 0.08, `${spec.id} ${catchChance(foe, 1)}`);
  }
});
