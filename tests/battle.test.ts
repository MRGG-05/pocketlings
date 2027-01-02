// Regression tests for battle rules (HANDOFF finding 9).
import assert from "node:assert/strict";
import { test } from "node:test";
import { Battle } from "@/game/logic/battle";
import { createCreature } from "@/game/logic/creatures";

const pp = (c: { moves: { pp: number }[] }) => c.moves.reduce((sum, m) => sum + m.pp, 0);

test("the opponent uses up its PP like the player does", () => {
  const battle = new Battle([createCreature("flammi", 30, false)], [createCreature("blubbi", 30, false)]);
  const before = pp(battle.foe);
  battle.turn({ kind: "move", index: 0 });
  assert.ok(pp(battle.foe) < before, "foe PP unchanged");
});

test("escaping is never impossible, even against a much faster opponent", () => {
  const random = Math.random;
  Math.random = () => 0.2; // below the 25 % floor
  try {
    const battle = new Battle([createCreature("flammi", 2, false)], [createCreature("blubbi", 60, false)]);
    const events = battle.turn({ kind: "run" });
    assert.equal(battle.result, "fled", JSON.stringify(events));
  } finally {
    Math.random = random;
  }
});
