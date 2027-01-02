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

/** Building outline drawn on the map as a small 3D block. */
export interface Footprint {
  x: number;
  z: number;
  w: number;
  d: number;
  ry: number;
  color: string;
  kind?: "house" | "windmill" | "pagoda" | "tower";
}

export interface MapTree {
  type: string;
  x: number;
  z: number;
  s: number;
}

const TREE_COLORS: Record<string, string> = {
  sakura: "#f29ac4",
  oak: "#3f9a3a",
  maple: "#8fb83a",
  pine: "#1f6b45",
  bamboo: "#8ccf55",
  palm: "#4fae52",
  cactus: "#3f8f55",
  dead: "#6a5548",
};

/** Painted overview map generated from the terrain data, with hillshading, trees and buildings. */
export function renderWorldMap(hf: Heightfield, buildings: Footprint[] = [], trees: MapTree[] = [], grass: { x: number; z: number; r: number }[] = [], size = 768): string {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  const step = WORLD_SIZE / size;
  // Light from the north-west, like classic relief maps.
  const lx = -0.55;
  const ly = 0.68;
  const lz = -0.49;
  const e = 3;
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
      const nx = hf.heightAt(wx - e, wz) - hf.heightAt(wx + e, wz);
      const nz = hf.heightAt(wx, wz - e) - hf.heightAt(wx, wz + e);
      const ny = 2 * e;
      const len = Math.hypot(nx, ny, nz);
      const slope = Math.hypot(nx, nz) / ny;
      if (slope > 0.75 && h > 4) {
        const k = Math.min(1, (slope - 0.75) * 1.4);
        r += (150 - r) * k * 0.7;
        g += (134 - g) * k * 0.7;
        b += (122 - b) * k * 0.7;
      }
      if (h > 66 && Math.hypot(wx - 330, wz + 330) > 230) {
        const k = Math.min(1, (h - 66) / 18);
        r += (240 - r) * k;
        g += (245 - g) * k;
        b += (255 - b) * k;
      }
      const light = (nx * lx + ny * ly + nz * lz) / len;
      const shade = Math.max(0.55, Math.min(1.32, 1 + (light - ly) * 0.85)) + Math.min(0.1, h * 0.001);
      r *= shade;
      g *= shade;
      b *= shade;
      const water = hf.waterAt(wx, wz);
      if (water !== null) {
        const depth = Math.min(1, (water - h) / 9);
        const foam = depth < 0.07 ? 40 : 0;
        r = 96 - depth * 66 + foam;
        g = 196 - depth * 86 + foam;
        b = 224 - depth * 40 + foam * 0.6;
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

  const scale = size / WORLD_SIZE;
  const px = (x: number) => (x + HALF) * scale;
  const circle = (x: number, y: number, r: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  // Tall grass: where wild Pokemuns hide.
  for (const g of grass) {
    circle(px(g.x), px(g.z), Math.max(2.6, g.r * scale * 1.5), "#1f7a1f");
    circle(px(g.x) - 0.8, px(g.z) - 0.8, Math.max(1.4, g.r * scale * 0.8), "#7ed957");
  }
  // Trees as little domes with a shadow.
  for (const t of trees) {
    const color = TREE_COLORS[t.type];
    if (!color) continue;
    const x = px(t.x);
    const y = px(t.z);
    const r = (t.type === "palm" || t.type === "cactus" ? 1.3 : 1.9) * t.s;
    circle(x + r * 0.7, y + r * 0.7, r, "rgba(20,30,40,0.28)");
    circle(x, y, r, color);
    circle(x - r * 0.35, y - r * 0.35, r * 0.4, "rgba(255,255,255,0.3)");
  }
  // Buildings, slightly enlarged so they stay readable.
  const grow = 1.5;
  for (const f of buildings) {
    const x = px(f.x);
    const y = px(f.z);
    const w = f.w * scale * grow;
    const d = f.d * scale * grow;
    const block = (dx: number, dy: number, draw: () => void) => {
      ctx.save();
      ctx.translate(x + dx, y + dy);
      ctx.rotate(-f.ry);
      draw();
      ctx.restore();
    };
    block(3, 4, () => {
      ctx.fillStyle = "rgba(15,20,45,0.4)";
      ctx.fillRect(-w / 2, -d / 2, w, d);
    });
    if (f.kind === "windmill") {
      circle(x, y, w * 0.45, "#efe6d2");
      circle(x, y, w * 0.3, f.color);
      ctx.strokeStyle = "#4a3226";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x - w * 0.75, y - w * 0.75);
      ctx.lineTo(x + w * 0.75, y + w * 0.75);
      ctx.moveTo(x + w * 0.75, y - w * 0.75);
      ctx.lineTo(x - w * 0.75, y + w * 0.75);
      ctx.stroke();
      continue;
    }
    if (f.kind === "tower") {
      circle(x, y, w / 2, "#f4f1ea");
      circle(x, y, w / 3, f.color);
      circle(x, y, w / 7, "#fff2b0");
      continue;
    }
    block(0, 1.6, () => {
      ctx.fillStyle = "#e9dfc8";
      ctx.fillRect(-w / 2, -d / 2, w, d);
    });
    block(0, -1, () => {
      ctx.fillStyle = f.color;
      ctx.fillRect(-w / 2, -d / 2, w, d);
      ctx.fillStyle = "rgba(255,255,255,0.25)";
      ctx.fillRect(-w / 2, -d / 2, w, d / 2);
      ctx.strokeStyle = "rgba(40,20,20,0.75)";
      ctx.lineWidth = 1;
      ctx.strokeRect(-w / 2, -d / 2, w, d);
      if (f.kind === "pagoda") {
        ctx.strokeRect(-w / 3, -d / 3, (w * 2) / 3, (d * 2) / 3);
        ctx.fillStyle = "#f1c14e";
        ctx.fillRect(-w / 9, -d / 9, (w * 2) / 9, (d * 2) / 9);
      } else {
        ctx.beginPath();
        ctx.moveTo(-w / 2, 0);
        ctx.lineTo(w / 2, 0);
        ctx.stroke();
      }
    });
  }
  return canvas.toDataURL("image/png");
}
