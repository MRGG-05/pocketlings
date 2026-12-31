import { RES, type Heightfield } from "../world/heightfield";
import { HALF, WORLD_SIZE } from "../world/layout";

const LAYERS: [number, number, number][] = [
  [116, 190, 74], // grass
  [62, 128, 60], // forest
  [214, 180, 124], // path
  [190, 182, 170], // cobble
  [240, 212, 146], // sand
  [204, 112, 70], // canyon
  [92, 74, 74], // basalt
  [240, 246, 255], // snow
];

/** Painted overview map generated from the terrain data. */
export function renderWorldMap(hf: Heightfield, size = 512): string {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  const step = WORLD_SIZE / size;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const wx = -HALF + x * step;
      const wz = -HALF + y * step;
      const h = hf.heightAt(wx, wz);
      const i = Math.round(((wx + HALF) / WORLD_SIZE) * (RES - 1));
      const j = Math.round(((wz + HALF) / WORLD_SIZE) * (RES - 1));
      const o = (j * RES + i) * 4;
      let r = 0;
      let g = 0;
      let b = 0;
      let total = 0;
      for (let k = 0; k < 8; k++) {
        const w = k < 4 ? hf.splatA[o + k] : hf.splatB[o + k - 4];
        r += LAYERS[k][0] * w;
        g += LAYERS[k][1] * w;
        b += LAYERS[k][2] * w;
        total += w;
      }
      r /= total || 1;
      g /= total || 1;
      b /= total || 1;
      const slope = hf.slopeAt(wx, wz);
      if (slope > 0.75 && h > 4) {
        const k = Math.min(1, (slope - 0.75) * 1.4);
        r += (146 - r) * k * 0.7;
        g += (128 - g) * k * 0.7;
        b += (112 - b) * k * 0.7;
      }
      const shade = 1 + Math.max(-0.35, Math.min(0.3, (hf.heightAt(wx - 5, wz - 5) - h) * -0.055)) + Math.min(0.12, h * 0.0012);
      r *= shade;
      g *= shade;
      b *= shade;
      const water = hf.waterAt(wx, wz);
      if (water !== null) {
        const depth = Math.min(1, (water - h) / 9);
        r = 96 - depth * 66;
        g = 196 - depth * 86;
        b = 224 - depth * 40;
      }
      if (Math.hypot(wx - 330, wz + 330) < 20) {
        r = 255;
        g = 112;
        b = 30;
      }
      const d = (y * size + x) * 4;
      img.data[d] = r;
      img.data[d + 1] = g;
      img.data[d + 2] = b;
      img.data[d + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL("image/png");
}
