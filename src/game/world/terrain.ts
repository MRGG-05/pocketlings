/** Reines Weltmodell (ohne three.js): Höhe, Biome, Orte. Einheit: Meter. */
import { clamp, fbm, lerp, smooth, vnoise } from "../noise";

export const WORLD_HALF = 420;
export const SEA_LEVEL = 0;

export type Biome = "wiese" | "wald" | "gebirge" | "vulkan" | "wueste" | "kueste" | "see";

export const PLACES = {
  dorf: { x: 0, z: 30, name: "Blütendorf" },
  stadt: { x: 60, z: 245, name: "Azurhafen" },
  leuchtturm: { x: 268, z: 258, name: "Kap Leuchtfeuer" },
  wald: { x: -215, z: -5, name: "Flüsterwald" },
  see: { x: -82, z: 158, name: "Spiegelsee" },
  gebirge: { x: -18, z: -205, name: "Wolkenkamm" },
  vulkan: { x: 205, z: -150, name: "Glutberg" },
  wueste: { x: 235, z: 45, name: "Ockerschlucht" },
} as const;
export type PlaceId = keyof typeof PLACES;

export const VOLCANO = { x: 225, z: -195, r: 135 };
export const DESERT = { x: 265, z: 45, r: 135 };
export const FOREST = { x: -225, z: -10, r: 140 };
export const LAKE = { x: -120, z: 160, r: 40 };

type Pt = [number, number];
export const RIVER: Pt[] = [[-25, -150], [-62, -80], [-72, 0], [-70, 80], [-118, 158], [-190, 210], [-270, 280], [-370, 340]];
export const ROADS: Pt[][] = [
  [[0, 30], [10, 100], [35, 170], [60, 245]],
  [[0, 30], [-40, 20], [-100, 12], [-160, 0], [-215, -5]],
  [[0, 30], [70, 40], [150, 30], [235, 45]],
  [[0, 30], [-10, -50], [-5, -110], [-18, -205]],
  [[60, 245], [140, 250], [210, 262], [268, 258]],
  [[150, 30], [165, -50], [180, -110], [205, -150]],
];

function segDist(px: number, pz: number, line: Pt[]): number {
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, az] = line[i];
    const [bx, bz] = line[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz));
    const d = Math.hypot(px - ax - dx * t, pz - az - dz * t);
    if (d < best) best = d;
  }
  return best;
}

export const riverDist = (x: number, z: number) =>
  segDist(x + (vnoise(x / 30, z / 30, 5) - 0.5) * 10, z + (vnoise(x / 30, z / 30, 6) - 0.5) * 10, RIVER);
export const roadDist = (x: number, z: number) => Math.min(...ROADS.map((r) => segDist(x, z, r)));

const radial = (x: number, z: number, c: { x: number; z: number }, r: number, sx = 1) =>
  clamp(1 - Math.hypot((x - c.x) / sx, z - c.z) / r);

/** Höhe ohne Straßen-/Flussanpassung. */
function rawHeight(x: number, z: number): number {
  let h = 3 + (fbm(x / 70, z / 70, 4, 1) - 0.5) * 7;

  // Gebirge im Norden
  const m = smooth(0, 0.75, radial(x, z, { x: -10, z: -270 }, 175, 1.7)) * smooth(70, 160, Math.hypot(x - VOLCANO.x, z - VOLCANO.z));
  if (m > 0) {
    const ridge = 1 - Math.abs(fbm(x / 65, z / 65, 4, 9) * 2 - 1);
    h += m * (22 + ridge * ridge * ridge * 80) + m * (fbm(x / 14, z / 14, 3, 3) - 0.5) * 7;
  }
  // Vulkan mit Krater
  const vd = Math.hypot(x - VOLCANO.x, z - VOLCANO.z);
  if (vd < VOLCANO.r) {
    const t = 1 - vd / VOLCANO.r;
    const gullies = (fbm(Math.atan2(z - VOLCANO.z, x - VOLCANO.x) * 9, vd / 40, 3, 4) - 0.5) * 9 * t;
    h += Math.pow(t, 1.7) * 108 + gullies;
    if (vd < 28) h = lerp(60, h, smooth(11, 28, vd));
  }
  // Wüste: Dünen, Tafelberge, Schluchten
  const d = smooth(0, 0.35, radial(x, z, DESERT, DESERT.r));
  if (d > 0) {
    const dunes = Math.abs(Math.sin(x / 13 + fbm(x / 40, z / 40, 2, 7) * 6)) * 1.6;
    const n = fbm(x / 58, z / 58, 3, 21);
    const mesa = smooth(0.52, 0.57, n) * 13 + smooth(0.62, 0.66, n) * 11;
    h = lerp(h, 3 + dunes + mesa, d);
  }
  // Waldhügel
  const f = radial(x, z, FOREST, FOREST.r);
  h += f * (fbm(x / 35, z / 35, 3, 13) - 0.35) * 12;

  return h;
}

export function heightAt(x: number, z: number): number {
  let h = rawHeight(x, z);

  // Straßen glätten (in den Bergen folgen sie dem Hang)
  const rd = roadDist(x, z);
  if (rd < 12) {
    const smoothH = (rawHeight(x + 9, z) + rawHeight(x - 9, z) + rawHeight(x, z + 9) + rawHeight(x, z - 9)) / 4;
    h = lerp(smoothH, h, smooth(3, 12, rd));
  }
  // Orte einebnen
  const flat = (cx: number, cz: number, r: number, level: number) => {
    const d = Math.hypot(x - cx, z - cz);
    if (d < r * 1.5) h = lerp(level, h, smooth(r, r * 1.5, d));
  };
  flat(PLACES.dorf.x, PLACES.dorf.z, 48, 3.2);
  flat(PLACES.stadt.x, PLACES.stadt.z, 62, 2.6);

  // Inselrand -> Meer
  const coastNoise = (fbm(x / 90, z / 90, 3, 2) - 0.5) * 70;
  const edge = Math.hypot(x * 0.96, z) + coastNoise;
  h = lerp(h, -14, smooth(322, 388, edge));

  // Leuchtturm-Halbinsel
  const lx = PLACES.leuchtturm.x;
  const lz = PLACES.leuchtturm.z;
  const ld = Math.min(Math.hypot(x - lx, z - lz), segDist(x, z, [[200, 225], [lx, lz]]) + 6);
  if (ld < 48) h = Math.max(h, lerp(7.5, -14, smooth(20, 48, ld)));

  // Fluss und See
  const river = riverDist(x, z);
  if (river < 16) h = lerp(Math.min(h, -2.2), h, smooth(4.5, 16, river));
  const lake = Math.hypot(x - LAKE.x, z - LAKE.z) + (vnoise(x / 17, z / 17, 8) - 0.5) * 18;
  if (lake < LAKE.r + 14) h = lerp(Math.min(h, -4.5), h, smooth(LAKE.r - 6, LAKE.r + 14, lake));

  return h;
}

export function biomeAt(x: number, z: number): Biome {
  const h = heightAt(x, z);
  if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 26 || riverDist(x, z) < 18) return "see";
  if (radial(x, z, VOLCANO, VOLCANO.r * 0.85) > 0) return "vulkan";
  if (radial(x, z, DESERT, DESERT.r * 0.85) > 0) return "wueste";
  if (h > 16 && z < -110) return "gebirge";
  if (h < 2.2 && Math.hypot(x, z) > 270) return "kueste";
  if (radial(x, z, FOREST, FOREST.r * 0.85) > 0) return "wald";
  return "wiese";
}

export interface Splat {
  grass: number;
  sand: number;
  rock: number;
  path: number;
  snow: number;
  ash: number;
  desert: number;
}

/** Materialgewichte für Vertex-Blending. slope = 1 - normal.y */
export function splatAt(x: number, z: number, h: number, slope: number): Splat {
  const n = fbm(x / 11, z / 11, 3, 31) - 0.5;
  const desert = smooth(0.02, 0.22, radial(x, z, DESERT, DESERT.r) + n * 0.12);
  const ash = smooth(0.08, 0.3, radial(x, z, VOLCANO, VOLCANO.r) + n * 0.15);
  const snow = smooth(46, 58, h + n * 18 - slope * 14) * (1 - ash);
  const rock = clamp(smooth(0.18, 0.34, slope + n * 0.08) + smooth(26, 44, h + n * 12) * (1 - ash));
  const beach = smooth(2.1, 1.0, h + n * 1.2);
  const sand = clamp(Math.max(desert, beach));
  const path = smooth(3.4, 1.9, roadDist(x, z) + n * 2.2) * smooth(0.3, 1.0, h);
  let grass = clamp(1 - sand - ash) * (1 - rock) * (1 - snow);
  if (path > 0) grass *= 1 - path;
  return {
    grass,
    sand: sand * (1 - rock * (1 - desert * 0.2)) * (1 - path),
    rock: rock * (1 - snow) * (1 - path),
    path,
    snow,
    ash: ash * (1 - path),
    desert,
  };
}
