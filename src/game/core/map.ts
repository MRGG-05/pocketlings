/**
 * The in-game map: a hand-made pixel tile map in the style of classic monster-catching games.
 * It is painted from the world data (terrain, water, paths, trees, buildings, tall grass);
 * the 3D world itself is not affected.
 */
import { biomeAt, HALF, pathDistance, streetDistance, VOLCANO, WORLD_SIZE } from "../world/layout";

/** World units per map tile. */
export const TILE = 8;
/** Pixels per tile in the rendered image. */
const PX = 12;
export const COLS = WORLD_SIZE / TILE;
/** Edge length of the rendered image in pixels. */
export const MAP_PIXELS = COLS * PX;

/** Building on the map. */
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

export interface GrassSpot {
  x: number;
  z: number;
  r: number;
}

export interface HeightSource {
  heightAt(x: number, z: number): number;
  waterAt(x: number, z: number): number | null;
}

export type TileKind = "grass" | "forest" | "tall" | "path" | "street" | "bridge" | "water" | "deep" | "sand" | "canyon" | "rock" | "ash" | "snow" | "lava";

const WET: TileKind[] = ["water", "deep"];
const NO_PLANTS = new Set<TileKind>(["water", "deep", "lava", "path", "street", "bridge"]);

export function classifyTile(hf: HeightSource, x: number, z: number): TileKind {
  const volcano = Math.hypot(x - VOLCANO.x, z - VOLCANO.z);
  if (volcano < VOLCANO.craterRadius + 2) return "lava";
  const h = hf.heightAt(x, z);
  const onPath = pathDistance(x, z, TILE) < TILE * 0.62;
  const water = hf.waterAt(x, z);
  if (water !== null) return onPath ? "bridge" : water - h > 4 ? "deep" : "water";
  if (onPath) return streetDistance(x, z, TILE) < TILE * 0.62 ? "street" : "path";
  if (h > 66 && volcano > 230) return "snow";
  const steep = Math.hypot(hf.heightAt(x - 4, z) - hf.heightAt(x + 4, z), hf.heightAt(x, z - 4) - hf.heightAt(x, z + 4)) / 8;
  switch (biomeAt(x, z, h)) {
    case "volcano":
      return h > 6 ? "ash" : "grass";
    case "mountain":
      return steep > 0.5 || h > 38 ? "rock" : "grass";
    case "desert":
      return "sand";
    case "canyon":
      return "canyon";
    case "coast":
    case "sea":
      return h < 1.6 ? "sand" : "grass";
    case "forest":
      return "forest";
    default:
      return steep > 0.9 && h > 4 ? "rock" : "grass";
  }
}

export function buildTileGrid(hf: HeightSource, grass: GrassSpot[] = []) {
  const kinds: TileKind[] = new Array(COLS * COLS);
  const heights = new Float32Array(COLS * COLS);
  const center = (i: number) => -HALF + (i + 0.5) * TILE;
  for (let j = 0; j < COLS; j++) {
    for (let i = 0; i < COLS; i++) {
      kinds[j * COLS + i] = classifyTile(hf, center(i), center(j));
      heights[j * COLS + i] = hf.heightAt(center(i), center(j));
    }
  }
  // Tall grass: where wild Pokemuns hide.
  const index = (v: number) => Math.max(0, Math.min(COLS - 1, Math.floor((v + HALF) / TILE)));
  for (const g of grass) {
    const r = Math.max(g.r * 1.4, TILE * 0.8);
    for (let j = index(g.z - r); j <= index(g.z + r); j++) {
      for (let i = index(g.x - r); i <= index(g.x + r); i++) {
        if (Math.hypot(center(i) - g.x, center(j) - g.z) <= r && !NO_PLANTS.has(kinds[j * COLS + i])) kinds[j * COLS + i] = "tall";
      }
    }
  }
  return { kinds, heights };
}

// ---------------------------------------------------------------- painting

type Ctx = CanvasRenderingContext2D;

const BASE: Record<TileKind, string> = {
  grass: "#8ed878",
  forest: "#72c263",
  tall: "#5cb44e",
  path: "#d6f0b4",
  street: "#e9e4c6",
  bridge: "#c38c55",
  water: "#52bfcb",
  deep: "#3da6c0",
  sand: "#eeda9a",
  canyon: "#d9905a",
  rock: "#bd9060",
  ash: "#84706a",
  snow: "#eef6ff",
  lava: "#ff7b2c",
};

/** Stable pseudo random number in [0, 1) for a tile. */
const hash = (i: number, j: number, k = 0) => {
  let h = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(k + 7, 1103515245);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

const fill = (c: Ctx, color: string, x: number, y: number, w: number, h: number) => {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
};

function shade(hex: string, f: number) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(f >= 0 ? v + (255 - v) * f : v * (1 + f))));
  return `rgb(${ch(n >> 16)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
}

function paintGround(c: Ctx, kinds: TileKind[], heights: Float32Array) {
  const at = (i: number, j: number) => kinds[Math.max(0, Math.min(COLS - 1, j)) * COLS + Math.max(0, Math.min(COLS - 1, i))];
  // Terraces: a new cliff step every 24 units of height.
  const level = (i: number, j: number) => {
    const h = heights[Math.max(0, Math.min(COLS - 1, j)) * COLS + Math.max(0, Math.min(COLS - 1, i))];
    return h > 18 ? Math.floor((h - 18) / 24) + 1 : 0;
  };
  for (let j = 0; j < COLS; j++) {
    for (let i = 0; i < COLS; i++) {
      const kind = at(i, j);
      const x = i * PX;
      const y = j * PX;
      const r = hash(i, j);
      fill(c, BASE[kind], x, y, PX, PX);
      if (kind === "grass" || kind === "forest") {
        const dark = kind === "grass" ? "#68bd60" : "#56a84d";
        if (r < 0.2) {
          const ox = x + 2 + Math.floor(hash(i, j, 1) * 5);
          const oy = y + 3 + Math.floor(hash(i, j, 2) * 5);
          fill(c, dark, ox, oy, 1, 2);
          fill(c, dark, ox + 1, oy + 2, 1, 1);
          fill(c, dark, ox + 2, oy - 1, 1, 3);
          fill(c, dark, ox + 3, oy + 2, 1, 1);
          fill(c, dark, ox + 4, oy, 1, 2);
        } else if (r > 0.955 && kind === "grass") {
          const petal = ["#ff9bd0", "#b993ff", "#ffd84d", "#93bdff"][Math.floor(hash(i, j, 3) * 4)];
          const ox = x + 2 + Math.floor(hash(i, j, 4) * 4);
          const oy = y + 2 + Math.floor(hash(i, j, 5) * 4);
          fill(c, "#5aa851", ox, oy + 5, 5, 1);
          fill(c, petal, ox, oy, 2, 2);
          fill(c, petal, ox + 3, oy, 2, 2);
          fill(c, petal, ox, oy + 3, 2, 2);
          fill(c, petal, ox + 3, oy + 3, 2, 2);
          fill(c, "#fff6c9", ox + 2, oy + 2, 1, 1);
        } else if (r > 0.6) {
          fill(c, shade(BASE[kind], 0.18), x + Math.floor(hash(i, j, 1) * 10), y + Math.floor(hash(i, j, 2) * 10), 2, 2);
        }
      } else if (kind === "tall") {
        for (const [dx, dy] of [[0, 1], [6, 0], [3, 6], [9, 5]]) {
          const ox = x + dx;
          const oy = y + dy;
          const w = Math.min(6, PX - dx);
          fill(c, "#2f8a3c", ox, oy + 2, w, 4);
          fill(c, "#2f8a3c", ox + 1, oy + 1, Math.max(1, w - 2), 1);
          fill(c, "#7fd262", ox + 1, oy + 2, 1, 2);
          fill(c, "#55ac4a", ox + 3, oy + 2, 1, 2);
          fill(c, "#236f33", ox, oy + 5, w, 1);
        }
        if (at(i, j - 1) !== "tall") for (let p = 0; p < PX; p += 4) fill(c, "#2f8a3c", x + p, y - 1, 3, 2);
        if (at(i, j + 1) !== "tall") fill(c, "#236f33", x, y + PX - 1, PX, 2);
        if (at(i - 1, j) !== "tall") fill(c, "#2f8a3c", x - 1, y + 2, 2, PX - 3);
        if (at(i + 1, j) !== "tall") fill(c, "#2f8a3c", x + PX - 1, y + 2, 2, PX - 3);
      } else if (kind === "path") {
        if (r < 0.45) fill(c, "#c2e49c", x + Math.floor(hash(i, j, 1) * 10), y + Math.floor(hash(i, j, 2) * 10), 2, 1);
        // jagged grass edges
        const sides = [
          [at(i, j - 1), (p: number, d: number) => [x + p, y, 2, d]],
          [at(i, j + 1), (p: number, d: number) => [x + p, y + PX - d, 2, d]],
          [at(i - 1, j), (p: number, d: number) => [x, y + p, d, 2]],
          [at(i + 1, j), (p: number, d: number) => [x + PX - d, y + p, d, 2]],
        ] as const;
        for (const [next, rect] of sides) {
          if (next === "path" || next === "street" || next === "bridge") continue;
          for (let p = 0; p < PX; p += 3) {
            const [rx, ry, rw, rh] = rect(p, hash(i, j, p) > 0.5 ? 3 : 1);
            fill(c, BASE.grass, rx, ry, rw, rh);
          }
        }
      } else if (kind === "street") {
        fill(c, "#cfc7a2", x, y + PX - 1, PX, 1);
        fill(c, "#cfc7a2", x + (j % 2 ? 3 : 9), y, 1, PX);
        if (r < 0.3) fill(c, "#f6f2da", x + 2, y + 2, 3, 2);
      } else if (kind === "bridge") {
        const sideways = ["path", "street", "bridge"].includes(at(i - 1, j)) || ["path", "street", "bridge"].includes(at(i + 1, j));
        for (let p = 0; p < PX; p += 4) fill(c, "#8c5d36", sideways ? x + p : x, sideways ? y : y + p, sideways ? 1 : PX, sideways ? PX : 1);
        if (sideways) {
          fill(c, "#6b4427", x, y, PX, 2);
          fill(c, "#6b4427", x, y + PX - 2, PX, 2);
        } else {
          fill(c, "#6b4427", x, y, 2, PX);
          fill(c, "#6b4427", x + PX - 2, y, 2, PX);
        }
      } else if (kind === "water" || kind === "deep") {
        if (r < 0.28) {
          const ox = x + Math.floor(hash(i, j, 1) * 6);
          const oy = y + 2 + Math.floor(hash(i, j, 2) * 7);
          fill(c, "#a6ecee", ox, oy, 4, 1);
          fill(c, "#a6ecee", ox + 4, oy + 1, 2, 1);
        }
        // shore: dark rim and foam towards land
        const land = (k: TileKind) => !WET.includes(k) && k !== "bridge";
        if (land(at(i, j - 1))) {
          fill(c, "#2c7486", x, y, PX, 3);
          fill(c, "#e3fbfb", x, y + 3, PX, 1);
        }
        if (land(at(i, j + 1))) fill(c, "#e3fbfb", x, y + PX - 2, PX, 2);
        if (land(at(i - 1, j))) fill(c, "#e3fbfb", x, y, 2, PX);
        if (land(at(i + 1, j))) fill(c, "#e3fbfb", x + PX - 2, y, 2, PX);
      } else if (kind === "sand") {
        if (r < 0.35) fill(c, "#d9bf76", x + Math.floor(hash(i, j, 1) * 10), y + Math.floor(hash(i, j, 2) * 10), 2, 1);
        if (r > 0.9) fill(c, "#fbeec0", x + 3, y + 4, 5, 1);
      } else if (kind === "canyon") {
        fill(c, "#c1743f", x, y + 3 + (i % 2), PX, 1);
        fill(c, "#c1743f", x, y + 9 - (i % 2), PX, 1);
        if (r < 0.2) fill(c, "#f0b077", x + Math.floor(hash(i, j, 1) * 8), y + 5, 4, 2);
      } else if (kind === "rock") {
        if (r < 0.3) fill(c, "#a4784b", x + Math.floor(hash(i, j, 1) * 8), y + Math.floor(hash(i, j, 2) * 10), 4, 1);
        if (r > 0.9) {
          fill(c, "#6d4c31", x + 2, y + 5, 8, 5);
          fill(c, "#9a9aa4", x + 3, y + 3, 6, 5);
          fill(c, "#c9c9d2", x + 4, y + 4, 2, 2);
        }
      } else if (kind === "ash") {
        if (r < 0.3) fill(c, "#6a5752", x + Math.floor(hash(i, j, 1) * 9), y + Math.floor(hash(i, j, 2) * 9), 3, 2);
        if (r > 0.82 && r < 0.88) {
          fill(c, "#4b3b39", x + 2, y + 5, 8, 5);
          fill(c, "#9b857d", x + 3, y + 3, 6, 5);
          fill(c, "#bea9a0", x + 4, y + 4, 2, 2);
        }
        if (r > 0.95) {
          fill(c, "#f2803a", x + 4, y + 5, 3, 1);
          fill(c, "#ffc04d", x + 5, y + 6, 2, 1);
        }
      } else if (kind === "snow") {
        if (r < 0.25) fill(c, "#c8dcf2", x + Math.floor(hash(i, j, 1) * 9), y + Math.floor(hash(i, j, 2) * 10), 3, 1);
      } else if (kind === "lava") {
        fill(c, "#ffd23f", x + Math.floor(r * 7), y + Math.floor(hash(i, j, 1) * 7), 4, 3);
        if (at(i, j - 1) !== "lava") fill(c, "#6b2c1c", x, y, PX, 3);
        if (at(i, j + 1) !== "lava") fill(c, "#6b2c1c", x, y + PX - 3, PX, 3);
        if (at(i - 1, j) !== "lava") fill(c, "#6b2c1c", x, y, 3, PX);
        if (at(i + 1, j) !== "lava") fill(c, "#6b2c1c", x + PX - 3, y, 3, PX);
      }

      // Cliff faces where the ground drops towards the viewer, thin edges at the sides.
      if (!WET.includes(kind) && kind !== "lava" && kind !== "bridge") {
        const here = level(i, j);
        const snowy = kind === "snow";
        if (level(i, j + 1) < here) {
          fill(c, snowy ? "#7f97b8" : "#7a4f2e", x, y + PX - 5, PX, 5);
          fill(c, snowy ? "#a9bfdc" : "#9c6a3e", x + 2, y + PX - 4, 2, 3);
          fill(c, snowy ? "#a9bfdc" : "#9c6a3e", x + 8, y + PX - 4, 2, 3);
          fill(c, snowy ? "#ffffff" : "#d9b27c", x, y + PX - 6, PX, 1);
          fill(c, "rgba(40,20,10,0.55)", x, y + PX - 1, PX, 1);
        }
        if (level(i - 1, j) < here) fill(c, "rgba(70,40,20,0.42)", x, y, 2, PX);
        if (level(i + 1, j) < here) fill(c, "rgba(70,40,20,0.42)", x + PX - 2, y, 2, PX);
      }
    }
  }
}

// ---------------------------------------------------------------- trees

interface Foliage {
  line: string;
  dark: string;
  body: string;
  light: string;
}

const FOLIAGE: Record<string, Foliage> = {
  oak: { line: "#1d5a2d", dark: "#2f8236", body: "#46a83e", light: "#86d65a" },
  maple: { line: "#4c6a1c", dark: "#6f9a28", body: "#93c23a", light: "#cbe866" },
  sakura: { line: "#9e4775", dark: "#d9709f", body: "#f49ac6", light: "#ffd4ea" },
  pine: { line: "#123f30", dark: "#1f6247", body: "#2d805a", light: "#57b07b" },
};

function sprite(w: number, h: number, draw: (c: Ctx) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d")!);
  return canvas;
}

function ellipse(c: Ctx, cx: number, cy: number, rx: number, ry: number, pick: (nx: number, ny: number, d: number) => string) {
  for (let y = Math.floor(cy - ry); y < cy + ry; y++) {
    for (let x = Math.floor(cx - rx); x < cx + rx; x++) {
      const nx = (x + 0.5 - cx) / rx;
      const ny = (y + 0.5 - cy) / ry;
      const d = nx * nx + ny * ny;
      if (d <= 1) fill(c, pick(nx, ny, d), x, y, 1, 1);
    }
  }
}

/** A tree sprite, `s` pixels wide. */
function treeSprite(type: string, s: number): HTMLCanvasElement {
  const u = s / 24;
  const R = (v: number) => Math.max(1, Math.round(v * u));
  return sprite(s, s + R(3), (c) => {
    ellipse(c, s / 2, s - R(1), s * 0.42, s * 0.14, () => "rgba(24,70,36,0.38)");
    if (type === "cactus") {
      fill(c, "#2d6b3f", R(9), R(5), R(6), R(18));
      fill(c, "#4aa55c", R(10), R(6), R(3), R(16));
      fill(c, "#2d6b3f", R(4), R(9), R(5), R(3));
      fill(c, "#2d6b3f", R(4), R(6), R(3), R(5));
      fill(c, "#2d6b3f", R(15), R(12), R(5), R(3));
      fill(c, "#2d6b3f", R(17), R(9), R(3), R(5));
      return;
    }
    fill(c, "#5c3a1f", R(10), R(16), R(4), R(8));
    fill(c, "#8a5a30", R(11), R(16), R(2), R(7));
    if (type === "dead") {
      fill(c, "#6b4a33", R(10), R(6), R(3), R(12));
      fill(c, "#6b4a33", R(5), R(8), R(6), R(2));
      fill(c, "#6b4a33", R(5), R(4), R(2), R(5));
      fill(c, "#6b4a33", R(13), R(11), R(6), R(2));
      fill(c, "#6b4a33", R(17), R(6), R(2), R(6));
      return;
    }
    if (type === "palm") {
      for (const [dx, dy] of [[-8, 1], [8, 1], [-6, -5], [6, -5], [0, -7]]) {
        for (let t = 0; t <= 1; t += 0.1) {
          fill(c, t > 0.6 ? "#57c04c" : "#2f8f40", R(12 + dx * t - 2), R(10 + dy * t + t * t * 3), R(4), R(3));
        }
      }
      fill(c, "#8a5a30", R(10), R(9), R(4), R(4));
      return;
    }
    if (type === "bamboo") {
      for (const x of [6, 11, 16]) {
        fill(c, "#6aa83a", R(x), R(3), R(3), R(20));
        fill(c, "#c4e76a", R(x), R(3), R(1), R(20));
        for (const y of [8, 14]) fill(c, "#4d7f2a", R(x), R(y), R(3), R(1));
        fill(c, "#8fd052", R(x + 2), R(4), R(5), R(2));
        fill(c, "#8fd052", R(x - 4), R(7), R(5), R(2));
      }
      return;
    }
    const pal = FOLIAGE[type] ?? FOLIAGE.oak;
    if (type === "pine") {
      for (const [top, bottom, half] of [[6, 20, 11], [3, 15, 9], [0, 9, 7]]) {
        const y0 = R(top);
        const y1 = R(bottom);
        for (let y = y0; y < y1; y++) {
          const w = Math.max(1, Math.round(((y - y0 + 1) / (y1 - y0)) * R(half)));
          fill(c, pal.line, s / 2 - w, y, w * 2, 1);
          if (w > 1 && y < y1 - 1) {
            fill(c, pal.body, s / 2 - w + 1, y, w - 1, 1);
            fill(c, pal.dark, s / 2, y, w - 1, 1);
            fill(c, pal.light, s / 2 - w + 1, y, Math.max(1, Math.round(w / 3)), 1);
          }
        }
      }
      return;
    }
    ellipse(c, s / 2, R(10), s * 0.49, R(10), (nx, ny, d) => {
      if (d > 0.8) return pal.line;
      const lit = -nx - ny * 1.4;
      if (lit > 0.75) return pal.light;
      if (ny > 0.38) return pal.dark;
      return pal.body;
    });
    // leaf clusters
    for (const [lx, ly] of [[6, 8], [13, 5], [16, 10], [9, 13], [15, 15]]) {
      fill(c, pal.light, R(lx), R(ly), R(3), R(1));
      fill(c, pal.line, R(lx), R(ly + 2), R(3), R(1));
    }
  });
}

// ---------------------------------------------------------------- buildings

const OUTLINE = "#4a2e22";

function paintHouse(c: Ctx, cx: number, cy: number, w: number, color: string) {
  const h = 38;
  const x = Math.round(cx - w / 2);
  const y = Math.round(cy - h * 0.62);
  fill(c, "rgba(24,60,30,0.35)", x + 3, y + h - 3, w, 6);
  // wall, door, windows
  fill(c, OUTLINE, x + 2, y + 18, w - 4, h - 18);
  fill(c, "#f6e8c3", x + 3, y + 19, w - 6, h - 20);
  fill(c, "#d9c394", x + 3, y + h - 4, w - 6, 3);
  const door = x + Math.round(w / 2) - 4;
  fill(c, OUTLINE, door, y + h - 14, 8, 14);
  fill(c, "#c6502f", door + 1, y + h - 13, 6, 12);
  fill(c, "#ffd86a", door + 5, y + h - 8, 1, 2);
  if (w >= 34) {
    for (const wx of [x + 6, x + w - 13]) {
      fill(c, OUTLINE, wx, y + 24, 7, 7);
      fill(c, "#8ed4f0", wx + 1, y + 25, 5, 5);
      fill(c, "#ffffff", wx + 1, y + 25, 2, 2);
    }
  }
  // roof with shingle rows
  for (let r = 0; r <= 21; r++) {
    const inset = Math.max(0, Math.round((1 - r / 14) * 7)) - 2;
    fill(c, OUTLINE, x + inset, y + r, w - inset * 2, 1);
    if (r > 0 && r < 21) {
      fill(c, r % 4 === 0 ? shade(color, -0.28) : r < 5 ? shade(color, 0.35) : color, x + inset + 1, y + r, w - inset * 2 - 2, 1);
      fill(c, shade(color, 0.22), x + inset + 1, y + r, 3, 1);
    }
  }
  fill(c, shade(color, -0.45), x - 1, y + 19, w + 2, 2);
  // chimney
  fill(c, OUTLINE, x + w - 14, y - 5, 9, 11);
  fill(c, "#a4572f", x + w - 13, y - 2, 7, 7);
  fill(c, "#f3ead0", x + w - 13, y - 4, 7, 2);
}

function paintTower(c: Ctx, cx: number, cy: number) {
  const x = Math.round(cx - 8);
  const y = Math.round(cy - 34);
  ellipse(c, cx + 3, cy + 10, 13, 5, () => "rgba(24,60,30,0.35)");
  fill(c, OUTLINE, x, y + 14, 16, 31);
  for (let r = 0; r < 29; r++) fill(c, Math.floor(r / 7) % 2 ? "#e0503f" : "#fdfaf0", x + 1, y + 15 + r, 14, 1);
  fill(c, "rgba(0,0,0,0.18)", x + 11, y + 15, 4, 29);
  fill(c, OUTLINE, x - 2, y + 12, 20, 4);
  fill(c, OUTLINE, x + 2, y + 4, 12, 9);
  fill(c, "#ffe86b", x + 3, y + 5, 10, 7);
  fill(c, "#fffbe0", x + 4, y + 6, 3, 3);
  fill(c, OUTLINE, x + 1, y, 14, 5);
  fill(c, "#d63a3a", x + 2, y + 1, 12, 3);
  fill(c, OUTLINE, x + 7, y - 4, 2, 4);
}

function paintWindmill(c: Ctx, cx: number, cy: number, color: string) {
  ellipse(c, cx + 3, cy + 12, 17, 6, () => "rgba(24,60,30,0.35)");
  ellipse(c, cx, cy + 1, 13, 14, (_x, _y, d) => (d > 0.8 ? OUTLINE : "#f3e7c9"));
  fill(c, OUTLINE, cx - 4, cy + 5, 8, 10);
  fill(c, "#8a5a30", cx - 3, cy + 6, 6, 9);
  ellipse(c, cx, cy - 10, 12, 8, (_x, ny, d) => (d > 0.75 ? OUTLINE : ny < -0.25 ? shade(color, 0.3) : color));
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    for (let t = 2; t < 17; t++) {
      fill(c, OUTLINE, cx + dx * t - 2, cy - 7 + dy * t - 2, 5, 5);
    }
    for (let t = 3; t < 16; t++) fill(c, t % 4 === 0 ? "#b98a55" : "#fff6dc", cx + dx * t - 1, cy - 7 + dy * t - 1, 3, 3);
  }
  fill(c, OUTLINE, cx - 3, cy - 10, 6, 6);
  fill(c, "#ffd86a", cx - 1, cy - 8, 2, 2);
}

function paintPagoda(c: Ctx, cx: number, cy: number, color: string) {
  ellipse(c, cx + 3, cy + 12, 22, 7, () => "rgba(24,60,30,0.35)");
  const floor = (y: number, body: number, roof: number) => {
    fill(c, OUTLINE, cx - body / 2, y, body, 11);
    fill(c, "#f6e8c3", cx - body / 2 + 1, y + 1, body - 2, 9);
    fill(c, "#c6502f", cx - 3, y + 2, 6, 8);
    for (let r = 0; r < 7; r++) {
      const w = roof - (6 - r) * 3;
      fill(c, r === 6 ? OUTLINE : r === 0 ? shade(color, 0.4) : r % 3 === 0 ? shade(color, -0.25) : color, cx - w / 2, y - 6 + r, w, 1);
    }
    fill(c, shade(color, -0.4), cx - roof / 2 - 2, y - 2, 3, 2);
    fill(c, shade(color, -0.4), cx + roof / 2 - 1, y - 2, 3, 2);
  };
  floor(cy + 2, 26, 44);
  floor(cy - 13, 20, 34);
  floor(cy - 27, 14, 26);
  fill(c, "#f1c14e", cx - 1, cy - 42, 3, 10);
  fill(c, "#fff2a8", cx - 3, cy - 40, 7, 2);
}

// ---------------------------------------------------------------- map

/** Places trees and buildings, sorted from back to front. */
function paintObjects(c: Ctx, kinds: TileKind[], buildings: Footprint[], trees: MapTree[]) {
  const toPx = (v: number) => ((v + HALF) / TILE) * PX;
  const objects: { y: number; draw: () => void }[] = [];

  const built = new Set<number>();
  for (const f of buildings) {
    if (f.kind === "tower" && f.w < 6) continue; // turret attached to a house
    const cx = Math.round(toPx(f.x));
    const cy = Math.round(toPx(f.z));
    const ci = Math.floor(cx / PX);
    const cj = Math.floor(cy / PX);
    for (let j = cj - 2; j <= cj + 2; j++) for (let i = ci - 2; i <= ci + 2; i++) built.add(j * COLS + i);
    objects.push({
      y: cy + 14,
      draw: () => {
        if (f.kind === "tower") paintTower(c, cx, cy);
        else if (f.kind === "windmill") paintWindmill(c, cx, cy, f.color);
        else if (f.kind === "pagoda") paintPagoda(c, cx, cy, f.color);
        else paintHouse(c, cx, cy, f.w >= 9 ? 46 : f.w >= 6 ? 36 : 28, f.color);
      },
    });
  }

  // Count trees per tile; dense areas become big overlapping canopies.
  const perTile = new Map<number, MapTree[]>();
  for (const t of trees) {
    const i = Math.floor((t.x + HALF) / TILE);
    const j = Math.floor((t.z + HALF) / TILE);
    if (i < 0 || j < 0 || i >= COLS || j >= COLS) continue;
    const k = j * COLS + i;
    if (NO_PLANTS.has(kinds[k]) || built.has(k)) continue;
    const list = perTile.get(k);
    if (list) list.push(t);
    else perTile.set(k, [t]);
  }
  const big = new Map<string, HTMLCanvasElement>();
  const small = new Map<string, HTMLCanvasElement>();
  const get = (cache: Map<string, HTMLCanvasElement>, type: string, size: number) => {
    let s = cache.get(type);
    if (!s) cache.set(type, (s = treeSprite(type, size)));
    return s;
  };
  for (let j = 0; j < COLS; j += 2) {
    const offset = (j / 2) % 2;
    for (let i = -offset; i < COLS; i += 2) {
      const block: { tree: MapTree; i: number; j: number }[] = [];
      for (const [di, dj] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        if (i + di < 0 || i + di >= COLS) continue;
        for (const tree of perTile.get((j + dj) * COLS + i + di) ?? []) block.push({ tree, i: i + di, j: j + dj });
      }
      if (block.length >= 2) {
        const counts = new Map<string, number>();
        for (const b of block) counts.set(b.tree.type, (counts.get(b.tree.type) ?? 0) + 1);
        const type = [...counts].sort((a, b) => b[1] - a[1])[0][0];
        const s = get(big, type, 26);
        const x = (i + 1) * PX - s.width / 2;
        const y = (j + 2) * PX - s.height + 2;
        objects.push({ y: y + s.height, draw: () => c.drawImage(s, x, y) });
      } else if (block.length === 1) {
        const b = block[0];
        const s = get(small, b.tree.type, 16);
        const x = b.i * PX + PX / 2 - s.width / 2;
        const y = (b.j + 1) * PX - s.height + 2;
        objects.push({ y: y + s.height, draw: () => c.drawImage(s, x, y) });
      }
    }
  }

  objects.sort((a, b) => a.y - b.y);
  for (const o of objects) o.draw();
}

export function renderWorldMap(hf: HeightSource, buildings: Footprint[] = [], trees: MapTree[] = [], grass: GrassSpot[] = []): string {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = MAP_PIXELS;
  const c = canvas.getContext("2d")!;
  c.imageSmoothingEnabled = false;
  const { kinds, heights } = buildTileGrid(hf, grass);
  paintGround(c, kinds, heights);
  paintObjects(c, kinds, buildings, trees);
  return canvas.toDataURL("image/png");
}
