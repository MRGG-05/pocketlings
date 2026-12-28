import assert from "node:assert/strict";
import { test } from "node:test";
import { findArena } from "../src/game/arena";
import { heightAt } from "../src/game/world/terrain";

test("Kampffläche liegt auch bei Start im Fluss an Land", () => {
  for (const [x, z] of [[-72, 0], [-70, 80], [-120, 160]]) {
    const a = findArena(x, z, 0, heightAt);
    for (const d of [0, 1.8, 6.2]) assert.ok(heightAt(a.x + Math.sin(a.angle) * d, a.z + Math.cos(a.angle) * d) > 0.35);
  }
});
