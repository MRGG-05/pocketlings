import assert from "node:assert/strict";
import { test } from "node:test";
import { ARENAS } from "@/game/data/arenas";
import { BADGES, NPCS } from "@/game/data/npcs";
import { SPECIES } from "@/game/data/species";
import { Heightfield } from "@/game/world/heightfield";
import { HALF, LEGEND_SPOTS, PATHS, terrainHeight } from "@/game/world/layout";

const hf = new Heightfield();
hf.heightAt = terrainHeight;
const depth = (x: number, z: number) => Math.max(0, (hf.waterAt(x, z) ?? -99) - terrainHeight(x, z));

test("alle Wege sind zu Fuß begehbar", () => {
  const blocked: string[] = [];
  PATHS.forEach((path, n) => {
    for (let i = 0; i < path.points.length - 1; i++) {
      const [ax, az] = path.points[i];
      const [bx, bz] = path.points[i + 1];
      const steps = Math.ceil(Math.hypot(bx - ax, bz - az));
      let last = terrainHeight(ax, az);
      for (let s = 0; s <= steps; s++) {
        const x = ax + ((bx - ax) * s) / steps;
        const z = az + ((bz - az) * s) / steps;
        const h = terrainHeight(x, z);
        // The two old bridges cross the river; everything else must be dry or shallow.
        const bridge = (Math.abs(x + 72) < 14 && Math.abs(z - 51) < 14) || (Math.abs(x + 118) < 22 && Math.abs(z + 100) < 22);
        if (!bridge && (depth(x, z) > 0.95 || h - last > 1.35)) blocked.push(`path ${n} at ${x.toFixed(0)},${z.toFixed(0)} depth ${depth(x, z).toFixed(2)} rise ${(h - last).toFixed(2)}`);
        last = h;
      }
    }
  });
  assert.deepEqual(blocked.slice(0, 8), []);
});

test("acht Arenen mit Leitung, Trainern und ebenem, trockenem Kampffeld", () => {
  assert.equal(ARENAS.length, 8);
  assert.deepEqual(ARENAS.map((a) => a.badge).sort(), Object.keys(BADGES).sort());
  for (const a of ARENAS) {
    for (const id of [a.leader, ...a.juniors]) {
      const npc = NPCS.find((n) => n.id === id);
      assert.ok(npc?.team?.length, `${id} fehlt`);
      for (const c of npc.team) assert.ok(SPECIES[c.species], `${id}: ${c.species}`);
      assert.ok(depth(npc.x, npc.z) === 0, `${id} steht im Wasser`);
    }
    const heights = [-8, 0, 8].flatMap((dx) => [-8, 0, 8].map((dz) => terrainHeight(a.x + dx, a.z + dz)));
    assert.ok(Math.max(...heights) - Math.min(...heights) < 0.6, `${a.name}: ${heights.map((h) => h.toFixed(1))}`);
  }
  assert.equal(new Set(NPCS.map((n) => n.id)).size, NPCS.length);
});

test("Legenden und Bewohner stehen in der Welt und nicht im tiefen Wasser", () => {
  for (const spot of [...LEGEND_SPOTS, ...NPCS]) {
    const name = "species" in spot ? spot.species : spot.id;
    assert.ok(Math.abs(spot.x) < HALF - 30 && Math.abs(spot.z) < HALF - 30, name);
    if (name !== "mika") assert.ok(depth(spot.x, spot.z) < 0.95, `${name}: ${depth(spot.x, spot.z).toFixed(2)}`);
  }
});
