/** Kartenlayout und Höhenfunktion der Insel. Reine Logik ohne three.js. */
import { clamp, fbm, lerp, noise2, smooth } from "./noise";

export const HALF = 420;
export const WATER_LEVEL = 0;

export type BiomeId = "meadow" | "forest" | "mountain" | "canyon" | "desert" | "volcano" | "coast";

export interface Place {
  id: string;
  name: string;
  x: number;
  z: number;
  /** Radius der eingeebneten Fläche */
  r: number;
  h: number;
}

export const PLACES: Place[] = [
  { id: "kirschhain", name: "Kirschhain", x: 0, z: 30, r: 38, h: 4 },
  { id: "azurhafen", name: "Azurhafen", x: 165, z: 235, r: 58, h: 2.6 },
  { id: "tannfels", name: "Tannfels", x: -95, z: -165, r: 28, h: 13 },
  { id: "oase", name: "Oasendorf", x: 215, z: 70, r: 26, h: 4.5 },
  { id: "leuchtturm", name: "Leuchtturm Sturmkap", x: -175, z: 285, r: 16, h: 9 },
  { id: "bergsee", name: "Bergsee", x: -35, z: -200, r: 0, h: 0 },
  { id: "spiegelsee", name: "Spiegelsee", x: -135, z: 45, r: 0, h: 0 },
  { id: "schlucht", name: "Rotschlucht", x: 215, z: -85, r: 0, h: 0 },
  { id: "glutkegel", name: "Glutkegel", x: 250, z: -255, r: 0, h: 0 },
];

export const VOLCANO = { x: 265, z: -265, radius: 140, height: 92, crater: 24, lavaY: 66 };

type Pt = [number, number];

export const RIVER: Pt[] = [
  [-35, -200], [5, -160], [48, -110], [70, -50], [55, 10], [62, 70], [95, 130], [88, 195], [70, 260], [65, 330],
];

export const PATHS: Pt[][] = [
  [[0, 30], [22, 62], [78, 100], [125, 170], [165, 235]],
  [[0, 30], [-20, -30], [-55, -90], [-95, -165]],
  [[0, 30], [30, 26], [92, 32], [150, 55], [215, 70]],
  [[0, 30], [-45, 70], [-70, 140], [-120, 215], [-175, 285]],
  [[215, 70], [225, 0], [205, -85], [225, -160], [245, -190]],
  [[-45, 70], [-90, 85], [-135, 100]],
];

function segDist(px: number, pz: number, line: Pt[]): number {
  let best = 1e9;
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, az] = line[i], [bx, bz] = line[i + 1];
    const dx = bx - ax, dz = bz - az;
    const t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz));
    const ex = px - ax - dx * t, ez = pz - az - dz * t;
    const d = ex * ex + ez * ez;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

export const pathDistance = (x: number, z: number) => {
  const wx = x + noise2(x * 0.05, z * 0.05, 41) * 4;
  const wz = z + noise2(x * 0.05, z * 0.05, 42) * 4;
  let d = 1e9;
  for (const p of PATHS) d = Math.min(d, segDist(wx, wz, p));
  return d;
};

export const riverDistance = (x: number, z: number) =>
  segDist(x + noise2(x * 0.03, z * 0.03, 51) * 9, z + noise2(x * 0.03, z * 0.03, 52) * 9, RIVER);

export interface Regions {
  mountain: number;
  forest: number;
  desert: number;
  canyon: number;
  volcano: number;
}

export function regions(x: number, z: number): Regions {
  const wx = x + fbm(x * 0.012, z * 0.012, 3, 5) * 50;
  const wz = z + fbm(x * 0.012, z * 0.012, 3, 6) * 50;
  const volcano = 1 - smooth(VOLCANO.radius * 0.75, VOLCANO.radius * 1.15, Math.hypot(wx - VOLCANO.x, wz - VOLCANO.z));
  const mountain = smooth(-130, -270, wz) * (1 - volcano);
  const canyon = (1 - smooth(65, 115, Math.hypot(wx - 225, (wz + 85) * 1.15))) * (1 - volcano);
  const desert = smooth(95, 170, wx) * smooth(-175, -110, wz) * (1 - smooth(130, 185, wz)) * (1 - volcano);
  const forest = smooth(-50, -115, wx) * (1 - smooth(150, 220, wz)) * (1 - mountain);
  return { mountain, forest, desert, canyon, volcano };
}

export function heightAt(x: number, z: number): number {
  const reg = regions(x, z);
  let h = 3.6 + fbm(x * 0.018, z * 0.018, 4, 2) * 6;

  // Hügel im Wald
  h += reg.forest * (fbm(x * 0.03, z * 0.03, 4, 9) * 8 + 2.5);

  // Wüstendünen
  if (reg.desert > 0) {
    const dune = 1 - Math.abs(noise2(x * 0.035 + noise2(x * 0.01, z * 0.01, 7) * 2, z * 0.018, 8));
    h = lerp(h, 3 + dune * dune * 6, reg.desert);
  }
  // Canyon: terrassierte Tafelberge
  if (reg.canyon > 0) {
    const n = fbm(x * 0.028, z * 0.028, 4, 12) + 0.12;
    const step = smooth(-0.04, 0.02, n) * 9 + smooth(0.14, 0.19, n) * 9 + smooth(0.3, 0.34, n) * 7;
    h = lerp(h, 3 + step + noise2(x * 0.2, z * 0.2, 13) * 0.3, reg.canyon);
  }
  // Gebirge
  if (reg.mountain > 0) {
    const ridge = 1 - Math.abs(fbm(x * 0.0105, z * 0.0105, 5, 21) * 1.7);
    const peak = Math.pow(clamp(ridge), 2.6) * 92 + fbm(x * 0.05, z * 0.05, 4, 22) * 8;
    h += reg.mountain * reg.mountain * peak + reg.mountain * 9;
  }
  // Vulkan
  const dv = Math.hypot(x - VOLCANO.x, z - VOLCANO.z);
  if (dv < VOLCANO.radius * 1.2) {
    const t = clamp(1 - (dv - VOLCANO.crater) / (VOLCANO.radius - VOLCANO.crater));
    let cone = Math.pow(t, 1.7) * VOLCANO.height;
    const gully = Math.abs(noise2(Math.atan2(z - VOLCANO.z, x - VOLCANO.x) * 9, dv * 0.02, 31));
    cone -= (1 - smooth(0, 0.35, gully)) * 5 * t * (1 - t) * 4;
    if (dv < VOLCANO.crater) cone = lerp(VOLCANO.lavaY - 8, VOLCANO.height, smooth(VOLCANO.crater * 0.45, VOLCANO.crater, dv));
    h = Math.max(h, cone + fbm(x * 0.07, z * 0.07, 3, 33) * 4 * t);
  }

  // Wege sanft glätten
  const pd = pathDistance(x, z);
  if (pd < 7) h = lerp(h, h * 0.5 + 2.2, (1 - smooth(2, 7, pd)) * (1 - smooth(10, 24, h)));

  // Ortschaften einebnen
  for (const p of PLACES) {
    if (!p.r) continue;
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.r * 1.7) h = lerp(h, p.h, 1 - smooth(p.r, p.r * 1.7, d));
  }

  // Inselrand und Südküste
  const coastNoise = fbm(x * 0.015, z * 0.015, 3, 61) * 34;
  const cape = 1 - smooth(20, 55, Math.hypot(x + 175, z - 285));
  const bay = 1 - smooth(58, 75, Math.hypot(x - 165, z - 235));
  const south = smooth(265, 315, z + coastNoise) * (1 - cape) * (1 - bay);
  const edge = smooth(355, 415, Math.max(Math.abs(x), Math.abs(z)) + coastNoise * 0.6);
  h = lerp(h, -13, Math.max(south, edge));

  // Seen
  const lake = (cx: number, cz: number, r: number) => {
    const d = Math.hypot(x - cx, z - cz) + noise2(x * 0.06, z * 0.06, 71) * 8;
    h = lerp(h, -4.5, 1 - smooth(r * 0.65, r * 1.35, d));
  };
  lake(-135, 45, 32);
  lake(-35, -200, 26);
  lake(248, 86, 10);

  // Fluss
  const rd = riverDistance(x, z);
  if (rd < 26) h = lerp(h, Math.min(h, -2.4), 1 - smooth(5, 26, rd));

  return h;
}

export function normalAt(x: number, z: number, e = 1.2): [number, number, number] {
  const dx = heightAt(x - e, z) - heightAt(x + e, z);
  const dz = heightAt(x, z - e) - heightAt(x, z + e);
  const l = Math.hypot(dx, 2 * e, dz);
  return [dx / l, (2 * e) / l, dz / l];
}

export function biomeAt(x: number, z: number): BiomeId {
  const r = regions(x, z);
  const h = heightAt(x, z);
  if (r.volcano > 0.5) return "volcano";
  if (h < 2 && (z > 225 || Math.abs(x) > 340)) return "coast";
  if (r.canyon > 0.5) return "canyon";
  if (r.desert > 0.5) return "desert";
  if (r.mountain > 0.4) return "mountain";
  if (r.forest > 0.5) return "forest";
  return z > 240 ? "coast" : "meadow";
}

export const BIOME_NAMES: Record<BiomeId, string> = {
  meadow: "Blütenwiesen",
  forest: "Flüsterwald",
  mountain: "Frostgrat-Gebirge",
  canyon: "Rotschlucht",
  desert: "Sonnensand-Wüste",
  volcano: "Glutkegel",
  coast: "Azurküste",
};

/** Brücken dort, wo Wege den Fluss kreuzen. */
export function findBridges(): { x: number; z: number; angle: number; length: number }[] {
  const out: { x: number; z: number; angle: number; length: number }[] = [];
  for (const path of PATHS) {
    let start: Pt | null = null;
    let last: Pt = path[0];
    for (let i = 0; i < path.length - 1; i++) {
      const [ax, az] = path[i], [bx, bz] = path[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      for (let s = 0; s < len; s += 1) {
        const x = ax + ((bx - ax) * s) / len, z = az + ((bz - az) * s) / len;
        const wet = heightAt(x, z) < 1.2 && riverDistance(x, z) < 22;
        if (wet && !start) start = [x, z];
        if (!wet && start) {
          const dx = last[0] - start[0], dz = last[1] - start[1];
          out.push({ x: (start[0] + last[0]) / 2, z: (start[1] + last[1]) / 2, angle: Math.atan2(dx, dz), length: Math.hypot(dx, dz) + 7 });
          start = null;
        }
        last = [x, z];
      }
    }
  }
  return out;
}
