/**
 * Weltkarte: reine Daten + Funktionen (kein three.js), damit Physik, Terrain,
 * Vegetation, Minimap und Spawns dieselbe Quelle nutzen.
 * Einheiten: Meter. x = Osten, z = Sueden. Meeresspiegel y = 0.
 */
import { clamp, fbm, lerp, ridged, smooth, vnoise } from "./noise";

export const WORLD = 1600;
export const HALF = WORLD / 2;
export const GRID = 801; // 2 m Raster
export const CELL = WORLD / (GRID - 1);
export const LAKE = { x: -200, z: -230, r: 85 };
export const VOLCANO = { x: 470, z: -470, r: 280, craterR: 48, lavaY: 92 };

export type Biome =
  | "wiese"
  | "wald"
  | "berge"
  | "canyon"
  | "wueste"
  | "vulkan"
  | "kueste"
  | "wasser";

export const BIOME_NAMES: Record<Biome, string> = {
  wiese: "Blütenwiesen",
  wald: "Flüsterwald",
  berge: "Nebelgebirge",
  canyon: "Rotschlucht",
  wueste: "Sonnendünen",
  vulkan: "Glutberg",
  kueste: "Küste",
  wasser: "Gewässer",
};

export interface Poi {
  id: string;
  name: string;
  x: number;
  z: number;
  r: number; // Radius der eingeebneten Flaeche
  h: number; // Zielhoehe
}

export const POIS: Poi[] = [
  { id: "dorf", name: "Blütenhain", x: 0, z: 0, r: 75, h: 6 },
  { id: "stadt", name: "Azurin-Stadt", x: 40, z: 450, r: 110, h: 4 },
  { id: "bergdorf", name: "Wolkenrast", x: -40, z: -440, r: 55, h: 34 },
  { id: "walddorf", name: "Mooshütten", x: -430, z: -60, r: 45, h: 9 },
  { id: "oase", name: "Oasendorf", x: 440, z: 300, r: 45, h: 5 },
  { id: "leuchtturm", name: "Leuchtturm-Kap", x: -430, z: 590, r: 30, h: 8 },
  { id: "glutfeld", name: "Glutfeld", x: 360, z: -270, r: 34, h: 24 },
  { id: "schlucht", name: "Rotschlucht-Lager", x: 390, z: -20, r: 30, h: 8 },
];

export const poi = (id: string) => POIS.find((p) => p.id === id)!;

type Pt = [number, number];

export const PATHS: Pt[][] = [
  [[0, 0], [10, 90], [50, 200], [30, 320], [40, 450]],
  [[0, 0], [-20, -110], [10, -230], [-20, -340], [-40, -440]],
  [[0, 0], [-72, 8], [-145, -5], [-210, -20], [-320, -70], [-430, -60]],
  [[0, 0], [120, 10], [230, -30], [320, -10], [390, -20]],
  [[390, -20], [370, -120], [330, -200], [360, -270]],
  [[390, -20], [420, 120], [400, 220], [440, 300]],
  [[440, 300], [330, 380], [180, 440], [40, 450]],
  [[40, 450], [-100, 500], [-250, 480], [-360, 540], [-430, 590]],
];

export const RIVER: Pt[] = [
  [-90, -370], [-150, -300], [-200, -230], [-170, -140], [-115, -60],
  [-105, 40], [-140, 150], [-160, 260], [-210, 370], [-205, 480], [-220, 700],
];

function segDist(px: number, pz: number, a: Pt, b: Pt) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const t = clamp(((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz));
  return Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t);
}

export function polyDist(x: number, z: number, line: Pt[]) {
  let d = 1e9;
  for (let i = 0; i < line.length - 1; i++) d = Math.min(d, segDist(x, z, line[i], line[i + 1]));
  return d;
}

export const pathDist = (x: number, z: number) => Math.min(...PATHS.map((p) => polyDist(x, z, p)));

/** Weiche Kreismaske mit verrauschtem Rand. */
function region(x: number, z: number, cx: number, cz: number, r: number, soft = 90) {
  const d = Math.hypot(x - cx, z - cz) + (fbm(x * 0.012, z * 0.012, 3) - 0.5) * 120;
  return 1 - smooth(r - soft, r + soft * 0.4, d);
}

export function weights(x: number, z: number) {
  const mountain =
    (1 - smooth(-440, -290, z + (fbm(x * 0.01, 3, 3) - 0.5) * 90)) *
    (1 - smooth(220, 360, x)) *
    smooth(-690, -560, x);
  return {
    mountain,
    forest: region(x, z, -430, -40, 250),
    canyon: region(x, z, 440, -60, 190, 60),
    desert: region(x, z, 480, 300, 250),
    volcano: region(x, z, VOLCANO.x, VOLCANO.z, VOLCANO.r, 110),
  };
}

function rawHeight(x: number, z: number) {
  const w = weights(x, z);
  let h = 4 + fbm(x * 0.008, z * 0.008, 4) * 11 - 2.5;
  h += w.forest * (fbm(x * 0.02, z * 0.02, 3) * 9 - 2);

  if (w.mountain > 0) {
    const r = ridged(x * 0.0055, z * 0.0055, 5);
    const far = smooth(-330, -700, z);
    h += w.mountain * (18 + r * r * 150 * (0.35 + far));
  }
  if (w.desert > 0) {
    const warp = fbm(x * 0.01, z * 0.01, 3) * 9;
    const dune = Math.pow(Math.abs(Math.sin(x * 0.035 + z * 0.012 + warp)), 1.6);
    h = lerp(h, 3 + dune * 8 + fbm(x * 0.03, z * 0.03, 2) * 2, w.desert);
  }
  if (w.canyon > 0) {
    const n = Math.abs(fbm(x * 0.012 + 40, z * 0.012, 3) - 0.5);
    const wall = smooth(0.035, 0.1, n);
    let mesa = 6 + wall * 34 + (fbm(x * 0.04, z * 0.04, 3) - 0.5) * 6;
    const step = 7;
    const s = mesa / step;
    mesa = (Math.floor(s) + smooth(0.55, 0.95, s - Math.floor(s))) * step;
    h = lerp(h, mesa, w.canyon);
  }
  if (w.volcano > 0) {
    const d = Math.hypot(x - VOLCANO.x, z - VOLCANO.z);
    const t = clamp(1 - d / 270);
    let cone = 8 + Math.pow(t, 1.7) * 165 + (ridged(x * 0.02, z * 0.02, 4) - 0.5) * 22 * smooth(0, 0.5, t);
    if (d < VOLCANO.craterR + 16) {
      const inner = smooth(VOLCANO.craterR - 14, VOLCANO.craterR + 16, d);
      cone = lerp(VOLCANO.lavaY - 8, cone, inner);
    }
    h = lerp(h, cone, w.volcano);
  }
  return h;
}

export function computeHeight(x: number, z: number) {
  let h = rawHeight(x, z);

  // Wege ebnen Huegel leicht ein
  const pd = pathDist(x, z);
  if (pd < 14) {
    const soft = 4 + fbm(x * 0.008, z * 0.008, 4) * 11 - 2.5;
    const w = weights(x, z);
    if (w.mountain < 0.3 && w.canyon > 0.2) h = lerp(h, 8, (1 - smooth(5, 14, pd)) * w.canyon);
    else if (w.mountain < 0.05) h = lerp(h, soft, (1 - smooth(4, 14, pd)) * 0.5);
  }

  for (const p of POIS) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.r * 1.7) h = lerp(p.h, h, smooth(p.r * 0.75, p.r * 1.7, d));
  }

  // Fluss und See
  const rd = polyDist(x, z, RIVER) + (vnoise(x * 0.05, z * 0.05) - 0.5) * 7;
  if (rd < 34) h = Math.min(h, lerp(-3.2, h, smooth(6, 34, rd)));
  const ld = Math.hypot(x - LAKE.x, z - LAKE.z) + (fbm(x * 0.02, z * 0.02, 3) - 0.5) * 50;
  if (ld < LAKE.r + 30) h = Math.min(h, lerp(-7, h, smooth(LAKE.r - 25, LAKE.r + 30, ld)));

  // Meer rund um die Insel; Sueden mit Stadtkueste und Kap
  const n = (fbm(x * 0.006, z * 0.006, 4) - 0.5) * 110;
  const edge = Math.max(Math.abs(x) - 660, Math.abs(z) - 690) + n;
  let south = z - 565 + n * 0.55;
  const cape = Math.hypot(x + 430, z - 590);
  if (cape < 75) south = Math.min(south, cape - 62);
  const sea = smooth(-25, 55, Math.max(edge, south));
  if (sea > 0) h = lerp(h, -13, sea);
  return h;
}

/* ---------- gebackene Raster ---------- */
export interface Fields {
  height: Float32Array;
  splat: Uint8Array; // r Sand, g Fels, b Schnee, a Weg
  aux: Uint8Array; // r Lava, g Wald, b Canyon, a Asche
}

let fields: Fields | null = null;

function bakeRow(f: Fields, j: number) {
  const z = -HALF + j * CELL;
  for (let i = 0; i < GRID; i++) {
    const x = -HALF + i * CELL;
    const k = j * GRID + i;
    const h = computeHeight(x, z);
    f.height[k] = h;
    const w = weights(x, z);
    const beach = 1 - smooth(0.9, 2.6, h);
    const sand = clamp(Math.max(beach, w.desert, w.canyon * 0.75));
    const rock = clamp(Math.max(w.volcano * 0.9, w.mountain * smooth(38, 70, h)));
    const snow = clamp(w.mountain * smooth(72, 92, h + (fbm(x * 0.03, z * 0.03, 3) - 0.5) * 24));
    const pd = pathDist(x, z) + (vnoise(x * 0.25, z * 0.25) - 0.5) * 1.6;
    let path = (1 - smooth(2.2, 4.2, pd)) * (h > 0.5 ? 1 : 0);
    for (const p of POIS) {
      const d = Math.hypot(x - p.x, z - p.z);
      if (d < 18) path = Math.max(path, 1 - smooth(12, 18, d));
    }
    f.splat[k * 4] = sand * 255;
    f.splat[k * 4 + 1] = rock * 255;
    f.splat[k * 4 + 2] = snow * 255;
    f.splat[k * 4 + 3] = path * 255;

    const vd = Math.hypot(x - VOLCANO.x, z - VOLCANO.z);
    let lava = 0;
    if (vd < 230 && vd > VOLCANO.craterR - 4) {
      const a = Math.atan2(z - VOLCANO.z, x - VOLCANO.x);
      const flow = Math.abs(Math.sin(a * 3 + fbm(x * 0.02, z * 0.02, 3) * 5));
      lava = (1 - smooth(0.04, 0.16, flow)) * (1 - smooth(120, 230, vd)) * smooth(VOLCANO.craterR - 4, VOLCANO.craterR + 8, vd);
      if (pd < 7) lava = 0;
    }
    f.aux[k * 4] = lava * 255;
    f.aux[k * 4 + 1] = w.forest * 255;
    f.aux[k * 4 + 2] = w.canyon * 255;
    f.aux[k * 4 + 3] = w.volcano * 255;
  }
}

export async function bakeFields(onProgress: (p: number) => void): Promise<Fields> {
  if (fields) return fields;
  const f: Fields = {
    height: new Float32Array(GRID * GRID),
    splat: new Uint8Array(GRID * GRID * 4),
    aux: new Uint8Array(GRID * GRID * 4),
  };
  let last = performance.now();
  for (let j = 0; j < GRID; j++) {
    bakeRow(f, j);
    if (performance.now() - last > 60) {
      onProgress(j / GRID);
      await new Promise((r) => setTimeout(r, 0));
      last = performance.now();
    }
  }
  fields = f;
  return f;
}

/** Bilineare Terrainhoehe aus dem gebackenen Raster. */
export function heightAt(x: number, z: number): number {
  if (!fields) return computeHeight(x, z);
  const gx = clamp((x + HALF) / CELL, 0, GRID - 1.001);
  const gz = clamp((z + HALF) / CELL, 0, GRID - 1.001);
  const i = gx | 0;
  const j = gz | 0;
  const tx = gx - i;
  const tz = gz - j;
  const h = fields.height;
  const k = j * GRID + i;
  return lerp(lerp(h[k], h[k + 1], tx), lerp(h[k + GRID], h[k + GRID + 1], tx), tz);
}

export function slopeAt(x: number, z: number) {
  return Math.hypot(heightAt(x + 1.5, z) - heightAt(x - 1.5, z), heightAt(x, z + 1.5) - heightAt(x, z - 1.5)) / 3;
}

export function biomeAt(x: number, z: number): Biome {
  const h = heightAt(x, z);
  if (h < 0.2) return "wasser";
  const w = weights(x, z);
  if (w.volcano > 0.45) return "vulkan";
  if (w.mountain > 0.4) return "berge";
  if (w.canyon > 0.45) return "canyon";
  if (w.desert > 0.45) return "wueste";
  if (w.forest > 0.45) return "wald";
  if (h < 2.4) return "kueste";
  return "wiese";
}
