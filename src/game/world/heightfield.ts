import type { BiomeId } from "../types";
import {
  HALF,
  LAKE,
  RIVER,
  RIVER_HALF_WIDTH,
  VOLCANO,
  WORLD_SIZE,
  FLATS,
  autumnMask,
  biomeAt,
  heathMask,
  islandAt,
  snowMask,
  swampMask,
  canyonMask,
  coastDistance,
  desertMask,
  forestMask,
  lakeDistance,
  pathDistance,
  streetDistance,
  terrainHeight,
} from "./layout";
import { clamp, fbm, smoothstep } from "./noise";

export interface Walkable {
  contains(x: number, z: number): boolean;
  height(x: number, z: number): number;
}

export const RES = 1281;
export const CELL = WORLD_SIZE / (RES - 1);

const nextFrame = () => new Promise<void>((r) => setTimeout(r, 0));

export class Heightfield {
  readonly heights = new Float32Array(RES * RES);
  /** R grass, G forest floor, B dirt path, A cobblestone */
  readonly splatA = new Uint8Array(RES * RES * 4);
  /** R sand, G canyon rock, B volcanic rock, A snow */
  readonly splatB = new Uint8Array(RES * RES * 4);
  readonly walkables: Walkable[] = [];
  private hit = { d: 0, y: 0 };

  async generate(onProgress: (p: number) => void) {
    for (let j = 0; j < RES; j++) {
      const z = -HALF + j * CELL;
      for (let i = 0; i < RES; i++) {
        this.heights[j * RES + i] = terrainHeight(-HALF + i * CELL, z);
      }
      if (j % 64 === 0) {
        onProgress((j / RES) * 0.65);
        await nextFrame();
      }
    }
    const w = new Float32Array(8);
    const mix = (layer: number, a: number) => {
      if (a <= 0) return;
      for (let k = 0; k < 8; k++) w[k] *= 1 - a;
      w[layer] += a;
    };
    for (let j = 0; j < RES; j++) {
      const z = -HALF + j * CELL;
      for (let i = 0; i < RES; i++) {
        const x = -HALF + i * CELL;
        const h = this.heights[j * RES + i];
        const hx = this.heights[j * RES + Math.min(RES - 1, i + 1)] - this.heights[j * RES + Math.max(0, i - 1)];
        const hz = this.heights[Math.min(RES - 1, j + 1) * RES + i] - this.heights[Math.max(0, j - 1) * RES + i];
        const slope = Math.hypot(hx, hz) / (2 * CELL);
        const n = fbm(x / 9, z / 9, 2);
        w.fill(0);
        w[0] = 1;

        mix(1, forestMask(x, z) * 0.92 * smoothstep(-0.55, 0.15, fbm(x / 23, z / 23, 2) + 0.25));
        const des = desertMask(x, z);
        mix(4, smoothstep(0.05, 0.6, des + n * 0.12));
        const cd = coastDistance(x, z);
        if (cd > -40) mix(4, smoothstep(2.5, 1.5, h + n * 0.5));
        const can = canyonMask(x, z);
        mix(5, smoothstep(0.1, 0.6, can + n * 0.1));
        if (can > 0.5) mix(4, smoothstep(8.5, 6.5, h) * 0.75);
        const autumn = autumnMask(x, z);
        if (autumn > 0) mix(1, autumn * 0.7 * smoothstep(-0.35, 0.3, fbm(x / 21, z / 21, 2)));
        const heath = heathMask(x, z) * (1 - des);
        if (heath > 0) mix(2, heath * 0.5 * smoothstep(0.05, 0.45, fbm(x / 17, z / 17, 2)));
        const swamp = swampMask(x, z);
        if (swamp > 0) {
          mix(1, swamp * 0.8);
          mix(2, swamp * 0.45 * smoothstep(0, 0.4, n));
        }
        const snow = snowMask(x, z);
        if (snow > 0) mix(7, snow * smoothstep(2.4, 1.2, slope) * 0.97);
        const isle = islandAt(x, z);
        if (isle) {
          if (isle.island.biome === "ash") mix(6, isle.mask * smoothstep(1.6, 3.4, h));
          else mix(1, isle.mask * 0.45 * smoothstep(3.5, 5, h));
        }

        const vd = Math.hypot(x - VOLCANO.x, z - VOLCANO.z);
        mix(6, smoothstep(212, 140, vd + fbm(x / 30, z / 30, 3) * 45));
        if (vd > 170) mix(7, smoothstep(55, 78, h + fbm(x / 26, z / 26, 3) * 16) * smoothstep(1.9, 0.9, slope));

        const ld = lakeDistance(x, z);
        if (ld < LAKE.r + 4) mix(4, smoothstep(LAKE.r + 4, LAKE.r - 2, ld) * 0.9);
        RIVER.query(x, z, 12, this.hit);
        if (this.hit.d < RIVER_HALF_WIDTH + 2.5) {
          mix(4, smoothstep(RIVER_HALF_WIDTH + 2.5, RIVER_HALF_WIDTH, this.hit.d) * 0.85);
          mix(2, 0.25);
        }

        const pd = pathDistance(x, z, 7) + n * 0.7;
        if (pd < 4 && h > 0.6) mix(2, smoothstep(2.7, 1.5, pd));

        const village = Math.hypot(x, z - 62);
        const town = Math.hypot(x + 60, z - 385);
        if (village < 60 || town < 60) {
          const sd = streetDistance(x, z, 6) + n * 0.35;
          if (sd < 3) mix(3, smoothstep(2.4, 1.7, sd));
        }
        mix(3, smoothstep(12.5, 11, village + n * 1.2));
        mix(3, smoothstep(17, 15, Math.hypot(x + 60, z - 389) + n * 1.5));
        mix(3, smoothstep(10, 8.5, Math.hypot(x - 224, z - 468) + n));
        mix(3, smoothstep(11, 9.5, Math.hypot(x - 268, z + 200) + n));
        for (const [fx, fz, fr] of FLATS) {
          if (Math.abs(x - fx) < 18 && Math.abs(z - fz) < 18) mix(3, smoothstep(fr > 32 ? 13 : 16, fr > 32 ? 11 : 14, Math.hypot(x - fx, z - fz) + n * 1.3));
        }

        const o = (j * RES + i) * 4;
        for (let k = 0; k < 4; k++) {
          this.splatA[o + k] = Math.round(clamp(w[k], 0, 1) * 255);
          this.splatB[o + k] = Math.round(clamp(w[k + 4], 0, 1) * 255);
        }
      }
      if (j % 64 === 0) {
        onProgress(0.65 + (j / RES) * 0.35);
        await nextFrame();
      }
    }
  }

  heightAt(x: number, z: number): number {
    const u = clamp((x + HALF) / CELL, 0, RES - 1.001);
    const v = clamp((z + HALF) / CELL, 0, RES - 1.001);
    const i = Math.floor(u);
    const j = Math.floor(v);
    const fu = u - i;
    const fv = v - j;
    const k = j * RES + i;
    const h = this.heights;
    // Same triangle split as the terrain mesh.
    if (fu + fv <= 1) return h[k] + (h[k + 1] - h[k]) * fu + (h[k + RES] - h[k]) * fv;
    return h[k + RES + 1] + (h[k + RES] - h[k + RES + 1]) * (1 - fu) + (h[k + 1] - h[k + RES + 1]) * (1 - fv);
  }

  /** Height of the walkable surface (terrain, bridge or pier). */
  groundAt(x: number, z: number): number {
    let h = this.heightAt(x, z);
    for (const w of this.walkables) if (w.contains(x, z)) h = Math.max(h, w.height(x, z));
    return h;
  }

  slopeAt(x: number, z: number) {
    const e = CELL;
    return Math.hypot(this.heightAt(x + e, z) - this.heightAt(x - e, z), this.heightAt(x, z + e) - this.heightAt(x, z - e)) / (2 * e);
  }

  normalAt(x: number, z: number, e = CELL): [number, number, number] {
    const nx = this.heightAt(x - e, z) - this.heightAt(x + e, z);
    const nz = this.heightAt(x, z - e) - this.heightAt(x, z + e);
    const l = Math.hypot(nx, 2 * e, nz);
    return [nx / l, (2 * e) / l, nz / l];
  }

  /** Water surface height at a position, or null on dry land. */
  waterAt(x: number, z: number): number | null {
    const h = this.heightAt(x, z);
    if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 10 && h < LAKE.level) return LAKE.level;
    RIVER.query(x, z, RIVER_HALF_WIDTH + 2, this.hit);
    if (this.hit.d < RIVER_HALF_WIDTH + 2 && h < this.hit.y) return this.hit.y;
    if (h < 0) return 0;
    return null;
  }

  biome(x: number, z: number): BiomeId {
    return biomeAt(x, z, this.heightAt(x, z));
  }
}
