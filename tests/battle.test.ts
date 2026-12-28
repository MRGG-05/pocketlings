import assert from "node:assert/strict";
import { test } from "node:test";
import { Battle } from "../src/game/battle";
import { create, newSave } from "../src/game/rules";

const setup = (trainer: string | null = null, rnd = () => 0.01) => {
  const save = newSave();
  save.team.push(create(3, 10));
  return { save, battle: new Battle(save, [create(1, 5)], trainer, "sonnig", rnd) };
};

test("Angriffe führen zum Sieg und geben Münzen", () => {
  const { save, battle } = setup();
  const coins = save.coins;
  for (let i = 0; i < 20 && !battle.outcome; i++) battle.act({ type: "move", index: 1 });
  assert.equal(battle.outcome, "won");
  assert.ok(save.coins > coins);
});

test("Fangen fügt das Pocketling zum Team hinzu", () => {
  const { save, battle } = setup();
  battle.act({ type: "capsule" });
  assert.equal(battle.outcome, "caught");
  assert.equal(save.team.length, 2);
  assert.equal(save.capsules, 9);
  assert.deepEqual(save.caught, [1]);
});

test("Im Duell sind Fangen und Flucht gesperrt", () => {
  const { save, battle } = setup("Mika");
  battle.act({ type: "capsule" });
  battle.act({ type: "run" });
  assert.equal(battle.outcome, null);
  assert.equal(save.capsules, 10);
});

test("Ohne fitte Pocketlings ist der Kampf verloren", () => {
  const save = newSave();
  save.team.push({ ...create(1, 2), hp: 1 });
  const battle = new Battle(save, [create(4, 40)], null, "regen", () => 0.01);
  battle.act({ type: "move", index: 0 });
  assert.equal(battle.outcome, "lost");
});
