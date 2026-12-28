import { fbm, smoothstep } from "./noise";

/**
 * Pocketlings world layout. Units are metres-ish. The map spans
 * x and z in [-200, 200]; the sea lies east (x > ~130) and south (z > ~170).
 *
 *  - North: mountain range with a river source and a lake below it
 *  - North-east: Ember Peak volcano
 *  - North-west: pine forest (Pinecrest)
 *  - Centre: rolling meadows (Brightmeadow) and a red canyon
 *  - South-west: dunes (Dunehollow)
 *  - East coast: Harbor Bay city and the Gull Point lighthouse
 */

export const WORLD_SIZE = 400;
export const HALF_WORLD = WORLD_SIZE / 2;

export type BiomeKey =
  | "meadow"
  | "forest"
  | "mountain"
  | "canyon"
  | "desert"
  | "volcano"
  | "beach"
  | "mud";

export interface BiomeWeights {
  meadow: number;
  forest: number;
  mountain: number;
  canyon: number;
  desert: number;
  volcano: number;
  beach: number;
  mud: number;
}

export interface TerrainSample {
  /** Ground height (y). */
  h: number;
  /** 0..1 sea coverage. */
  sea: number;
  /** 0..1 snow coverage on high mountains. */
  snow: number;
  /** Soft biome weights (sum may exceed 1; normalise when blending). */
  w: BiomeWeights;
}

export type LandmarkKind = "village" | "city" | "lighthouse" | "volcano";

export interface Landmark {
  id: string;
  name: string;
  kind: LandmarkKind;
  x: number;
  z: number;
  /** Flattened ground height for buildings. */
  ground: number;
  /** Radius used for flattening, clearings and HUD location. */
  radius: number;
}

export const RIVER_PATH: [number, number][] = [
  [-20, -112],
  [-8, -80],
  [12, -60],
  [30, -30],
  [48, -6],
  [70, 10],
  [96, 22],
  [120, 28],
];

export const CANYON_PATH: [number, number][] = [
  [-70, -10],
  [-45, 20],
  [-30, 48],
  [-18, 80],
];

export const LAKE = { x: -50, z: -60, r: 22 } as const;
export const VOLCANO = { x: 86, z: -104, r: 42 } as const;

export const LANDMARKS: Landmark[] = [
  { id: "brightmeadow", name: "Brightmeadow", kind: "village", x: 6, z: 24, ground: 3.2, radius: 16 },
  { id: "pinecrest", name: "Pinecrest", kind: "village", x: -92, z: -70, ground: 3.0, radius: 16 },
  { id: "dunehollow", name: "Dunehollow", kind: "village", x: -128, z: 118, ground: 2.6, radius: 16 },
  { id: "harbor-bay", name: "Harbor Bay", kind: "city", x: 104, z: 52, ground: 2.8, radius: 24 },
  { id: "gull-point", name: "Gull Point Lighthouse", kind: "lighthouse", x: 122, z: -40, ground: 2.2, radius: 6 },
  { id: "ember-peak", name: "Ember Peak", kind: "volcano", x: VOLCANO.x, z: VOLCANO.z, ground: 0, radius: VOLCANO.r },
];

/** Distance from a point to a polyline. */
export function distToPolyline(x: number, z: number, pts: readonly [number, number][]): number {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const len2 = dx * dx + dz * dz || 1;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / len2));
    const px = ax + dx * t - x;
    const pz = az + dz * t - z;
    best = Math.min(best, Math.hypot(px, pz));
  }
  return best;
}

/** Full terrain evaluation: height, sea/snow coverage and biome weights. */
export function sampleTerrain(x: number, z: number): TerrainSample {
  // Domain warp keeps biome borders organic.
  const warp = (fbm(x * 0.01 + 40, z * 0.01 - 20, 3, 11) - 0.5) * 36;
  const wx = x + warp;
  const wz = z + warp * 0.6;

  const sea = Math.max(
    smoothstep(126, 138, wx + (fbm(z * 0.03, 7, 3, 5) - 0.5) * 22),
    smoothstep(168, 178, wz + (fbm(x * 0.03, 3, 3, 9) - 0.5) * 18),
  );

  const volcanoD = Math.hypot(x - VOLCANO.x, z - VOLCANO.z);
  const volcano = 1 - smoothstep(VOLCANO.r * 0.7, VOLCANO.r, volcanoD);

  const mountain =
    smoothstep(-102, -134, wz + (fbm(x * 0.02, 9, 4, 21) - 0.5) * 40) *
    (1 - smoothstep(48, 74, x));

  const desert = smoothstep(-32, -70, wx) * smoothstep(18, 56, wz) * (1 - mountain);

  const canyon = 1 - smoothstep(5, 12, distToPolyline(x, z, CANYON_PATH));

  const river = 1 - smoothstep(2.6, 5.4, distToPolyline(x, z, RIVER_PATH));

  const lakeD = Math.hypot(x - LAKE.x, z - LAKE.z);
  const lake = 1 - smoothstep(LAKE.r - 3, LAKE.r + 1, lakeD);

  const forestNoise = smoothstep(0.5, 0.64, fbm(x * 0.022 + 100, z * 0.022, 4, 33));
  const forestZone = smoothstep(-30, -60, x) * smoothstep(-10, -40, z);
  const forest =
    Math.min(1, Math.max(forestNoise, forestZone)) *
    (1 - mountain) *
    (1 - desert) *
    (1 - volcano) *
    (1 - canyon) *
    (1 - river) *
    (1 - lake) *
    (1 - sea);

  // Base height: gentle rolling hills.
  let h = 2.5 + (fbm(x * 0.015, z * 0.015, 4, 3) - 0.5) * 9;
  h += forest * 1.4;

  // Mountains: ridged noise on top of a plateau.
  const ridge = Math.pow(1 - Math.abs(2 * fbm(x * 0.035, z * 0.035, 4, 77) - 1), 2);
  h += mountain * (12 + ridge * 56);

  // Dunes in the desert.
  const dunes = 3 + Math.sin(x * 0.09 + fbm(x * 0.02, z * 0.02, 2, 4) * 6) * 0.9 + Math.sin(z * 0.07) * 0.6;
  h += (dunes - h) * desert;

  // Volcano cone with a crater.
  const cone = Math.pow(Math.max(0, 1 - volcanoD / VOLCANO.r), 1.3) * 72;
  h += cone;
  h -= (1 - smoothstep(5, 11, volcanoD)) * 10;

  // Red canyon carved into the meadows.
  h -= canyon * 9;

  // River and lake beds.
  h += (-1.4 - h) * river;
  h += (-2.6 - h) * lake;

  // Flatten village and lighthouse ground so buildings sit level.
  for (const l of LANDMARKS) {
    if (l.kind === "volcano") continue;
    const d = Math.hypot(x - l.x, z - l.z);
    const m = 1 - smoothstep(l.radius * 0.55, l.radius, d);
    h += (l.ground - h) * m;
  }

  // Sea floor.
  h += (-8 - h) * sea;

  const snow = smoothstep(46, 60, h) * (1 - volcano) * (1 - sea);
  const beach =
    smoothstep(104, 124, wx) *
    (1 - smoothstep(1.0, 3.2, h)) *
    (1 - sea) *
    (1 - river) *
    (1 - lake);
  const mud = Math.max(river, lake);

  const w: BiomeWeights = {
    meadow: 0,
    forest,
    mountain,
    canyon,
    desert,
    volcano,
    beach,
    mud,
  };
  w.meadow = Math.max(0, 1 - (forest + mountain + canyon + desert + volcano + beach + mud));

  return { h, sea, snow, w };
}

/** Dominant biome label for HUD and tests. */
export function dominantBiome(s: TerrainSample): BiomeKey | "sea" {
  if (s.sea > 0.5) return "sea";
  let best: BiomeKey = "meadow";
  let bestW = -1;
  (Object.keys(s.w) as BiomeKey[]).forEach((key) => {
    if (s.w[key] > bestW) {
      bestW = s.w[key];
      best = key;
    }
  });
  return best;
}

/** Nearest landmark and its distance. */
export function nearestLandmark(x: number, z: number): { landmark: Landmark; distance: number } {
  let best = LANDMARKS[0];
  let bestD = Infinity;
  for (const l of LANDMARKS) {
    const d = Math.hypot(x - l.x, z - l.z);
    if (d < bestD) {
      bestD = d;
      best = l;
    }
  }
  return { landmark: best, distance: bestD };
}
