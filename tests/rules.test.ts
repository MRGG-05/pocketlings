import assert from "node:assert/strict";
import { test } from "node:test";
import { SPECIES } from "../src/game/data";
import { attack, catchChance, create, effectiveness, gainXp, maxHp, movesOf, newSave, parseSave, xpNeeded } from "../src/game/rules";
import { biomeAt, heightAt, PLACES, type PlaceId } from "../src/game/world/terrain";

test("Arten-IDs sind fortlaufend und Entwicklungen existieren", () => {
  SPECIES.forEach((s, i) => {
    assert.equal(s.id, i + 1);
    if (s.evolvesTo) assert.ok(SPECIES[s.evolvesTo - 1]);
  });
});

test("Typvorteile wirken auf den Schaden", () => {
  assert.equal(effectiveness("Wasser", "Feuer"), 2);
  assert.equal(effectiveness("Feuer", "Wasser"), 0.5);
  const a = create(3, 10);
  const d = create(1, 10);
  const water = movesOf(a)[1];
  const normal = movesOf(a)[0];
  const rnd = () => 0.5;
  assert.ok(attack(a, d, water, "sonnig", rnd).damage > attack(a, d, normal, "sonnig", rnd).damage);
});

test("Fangchance steigt mit sinkenden KP", () => {
  const p = create(7, 8);
  const full = catchChance(p);
  p.hp = 1;
  assert.ok(catchChance(p) > full);
});

test("Erfahrung führt zu Level-Aufstieg und Entwicklung", () => {
  const p = create(1, 13);
  const g = gainXp(p, xpNeeded(13));
  assert.equal(p.level, 14);
  assert.equal(p.species, 2);
  assert.equal(g.evolvedFrom, 1);
  assert.equal(p.hp, maxHp(p));
});

test("parseSave verwirft Unsinn und begrenzt Werte", () => {
  assert.equal(parseSave(null), null);
  assert.equal(parseSave({ version: 2 }), null);
  const save = parseSave({ ...newSave(), coins: 1e12, team: [{ species: 999 }, { species: 1, level: 999, hp: 99999 }] })!;
  assert.equal(save.coins, 999999);
  assert.equal(save.team.length, 1);
  assert.equal(save.team[0].level, 50);
  assert.equal(save.team[0].hp, maxHp(save.team[0]));
});

test("Orte liegen an Land und in passenden Biomen", () => {
  for (const id of Object.keys(PLACES) as PlaceId[]) {
    if (id === "see") continue;
    assert.ok(heightAt(PLACES[id].x, PLACES[id].z) > 0.5, id);
  }
  assert.equal(biomeAt(PLACES.wueste.x, PLACES.wueste.z), "wueste");
  assert.equal(biomeAt(PLACES.vulkan.x, PLACES.vulkan.z), "vulkan");
  assert.ok(heightAt(380, 380) < 0, "außen liegt Meer");
  assert.ok(heightAt(-18, -235) > 30, "Gebirge ist hoch");
});
