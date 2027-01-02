import assert from "node:assert/strict";
import { test } from "node:test";
import { buildTileGrid, classifyTile, COLS, TILE, type HeightSource } from "@/game/core/map";
import { Heightfield } from "@/game/world/heightfield";
import { HALF, LAKE, PATHS, terrainHeight, VOLCANO } from "@/game/world/layout";

// The real terrain and water rules, without building the full height grid.
const world = { heightAt: terrainHeight, hit: { d: 0, y: 0 }, waterAt: Heightfield.prototype.waterAt } as unknown as HeightSource;

test("Karte zeigt See, Lavakrater und Wege an den Stellen der Welt", () => {
  assert.ok(["water", "deep"].includes(classifyTile(world, LAKE.x, LAKE.z)));
  assert.equal(classifyTile(world, VOLCANO.x, VOLCANO.z), "lava");
  for (const path of PATHS) {
    for (const [x, z] of [path.points[0], path.points[path.points.length - 1]]) {
      const kind = classifyTile(world, x, z);
      assert.ok(["path", "street", "bridge"].includes(kind), `Weg bei ${x}/${z} ist ${kind}`);
    }
  }
});

test("Hohes Gras erscheint auf der Karte, aber nicht im Wasser", () => {
  const tile = (x: number, z: number) => Math.floor((z + HALF) / TILE) * COLS + Math.floor((x + HALF) / TILE);
  const meadow = { x: 44, z: 20, r: 6 };
  const { kinds } = buildTileGrid(world, [meadow, { x: LAKE.x, z: LAKE.z, r: 6 }]);
  assert.equal(kinds.length, COLS * COLS);
  assert.equal(kinds[tile(meadow.x, meadow.z)], "tall");
  assert.notEqual(kinds[tile(LAKE.x, LAKE.z)], "tall");
});
