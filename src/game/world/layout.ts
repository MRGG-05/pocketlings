import type { BiomeId } from "../types";
import { clamp, fbm, lerp, ridged, smoothstep } from "./noise";

export const WORLD_SIZE = 1280;
export const HALF = WORLD_SIZE / 2;
export const LAKE = { x: -150, z: -130, r: 58, level: 9 };
export const VOLCANO = { x: 330, z: -330, craterRadius: 20 };

export interface Location {
  id: string;
  name: string;
  x: number;
  z: number;
  r: number;
}

export const LOCATIONS: Location[] = [
  { id: "sakurahain", name: "Sakurahain", x: 0, z: 62, r: 62 },
  { id: "azurhafen", name: "Azurhafen", x: -60, z: 385, r: 60 },
  { id: "moewenkap", name: "Leuchtturm Möwenkap", x: 222, z: 462, r: 45 },
  { id: "spiegelsee", name: "Spiegelsee", x: -150, z: -130, r: 80 },
  { id: "fluesterwald", name: "Flüsterwald", x: -300, z: 15, r: 170 },
  { id: "nebelgipfel", name: "Nebelgipfel-Gebirge", x: -60, z: -400, r: 190 },
  { id: "glutschrein", name: "Glutschrein", x: 268, z: -200, r: 30 },
  { id: "glutberg", name: "Glutberg", x: 330, z: -330, r: 185 },
  { id: "goldsand", name: "Goldsand-Wüste", x: 430, z: 40, r: 170 },
  { id: "rotfels", name: "Rotfels-Canyon", x: 330, z: 285, r: 165 },
];

type Point = [number, number, number?];

export class Polyline {
  private segs: number[][] = [];
  readonly points: Point[];
  constructor(points: Point[]) {
    this.points = points;
    for (let i = 0; i < points.length - 1; i++) {
      const [ax, az, ay = 0] = points[i];
      const [bx, bz, by = 0] = points[i + 1];
      this.segs.push([ax, az, ay, bx, bz, by, Math.min(ax, bx), Math.max(ax, bx), Math.min(az, bz), Math.max(az, bz)]);
    }
  }
  /** Distance and interpolated height of the closest point, limited to maxDist. */
  query(x: number, z: number, maxDist: number, out: { d: number; y: number }) {
    out.d = Infinity;
    out.y = 0;
    let best = maxDist * maxDist;
    for (const s of this.segs) {
      if (x < s[6] - maxDist || x > s[7] + maxDist || z < s[8] - maxDist || z > s[9] + maxDist) continue;
      const dx = s[3] - s[0];
      const dz = s[4] - s[1];
      const t = clamp(((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      const ex = x - (s[0] + dx * t);
      const ez = z - (s[1] + dz * t);
      const d2 = ex * ex + ez * ez;
      if (d2 < best) {
        best = d2;
        out.d = Math.sqrt(d2);
        out.y = s[2] + (s[5] - s[2]) * t;
      }
    }
    return out;
  }
}

/** River control points: [x, z, water surface height]. */
export const RIVER_POINTS: [number, number, number][] = [
  [-60, -345, 40],
  [-69, -306, 34],
  [-70.6, -299.5, 33],
  [-71.4, -297, 20.5],
  [-96, -242, 15.5],
  [-124, -182, 10],
  [-150, -130, 9],
  [-128, -78, 8.6],
  [-92, -32, 7.2],
  [-71, 30, 5.6],
  [-74, 70, 5.2],
  [-86, 130, 4.4],
  [-112, 232, 2.9],
  [-132, 322, 1.4],
  [-141, 402, 0.25],
  [-148, 470, 0.05],
];
export const RIVER = new Polyline(RIVER_POINTS);
export const RIVER_HALF_WIDTH = 5.5;

export const PATHS: Polyline[] = [
  new Polyline([[0, 62], [3, 110], [8, 160], [-8, 232], [-34, 308], [-56, 355], [-60, 388]]),
  new Polyline([[-8, 62], [-45, 56], [-72, 51], [-100, 45], [-150, 35], [-212, 24], [-292, 14], [-385, 22]]),
  new Polyline([[-8, 30], [-40, -48], [-86, -92], [-95, -112]]),
  new Polyline([[2, 40], [8, -12], [-5, -90], [-20, -180], [-30, -264], [-36, -322], [-30, -358]]),
  new Polyline([[10, 62], [70, 58], [115, 54], [200, 45], [300, 35], [424, 40]]),
  new Polyline([[380, 37], [366, 108], [352, 150], [345, 215], [325, 285]]),
  new Polyline([[8, 40], [55, -5], [100, -42], [178, -118], [246, -180], [268, -198]]),
  new Polyline([[-30, 394], [20, 402], [70, 401], [140, 405], [196, 414], [210, 438], [217, 455]]),
  new Polyline([[325, 288], [300, 340], [272, 385], [238, 408], [204, 413]]),
];
export const VILLAGE_STREETS: Polyline[] = [
  new Polyline([[-22, 44], [-8, 56], [0, 62], [12, 56], [16, 47]]),
  new Polyline([[0, 62], [20, 66], [27, 70]]),
  new Polyline([[0, 62], [-20, 74], [-30, 80]]),
  new Polyline([[0, 62], [-2, 86], [-6, 96]]),
  new Polyline([[0, 62], [16, 88], [22, 96]]),
  new Polyline([[-82, 388], [-60, 388], [-38, 385]]),
  new Polyline([[-60, 355], [-60, 422]]),
];

export const GORGES: Polyline[] = [
  new Polyline([[196, 312], [240, 286], [285, 270], [325, 288], [372, 262], [430, 300], [478, 368]]),
  new Polyline([[366, 108], [352, 150], [345, 215], [325, 288]]),
  new Polyline([[325, 288], [300, 340], [272, 385], [238, 408]]),
];

/** A carved pass through the mountains so the summit road stays walkable. */
const MOUNTAIN_ROAD = new Polyline([
  [-5, -92, 9.5],
  [-20, -180, 16],
  [-30, -264, 26],
  [-36, -322, 35],
  [-30, -358, 40],
]);

const hit = { d: 0, y: 0 };
const dist = (x: number, z: number, cx: number, cz: number) => Math.hypot(x - cx, z - cz);

export function mountainMask(x: number, z: number) {
  const md = Math.hypot((x + 90) / 1.75, z + 448);
  if (md > 290) return 0;
  return smoothstep(232, 40, md + fbm(x / 90, z / 90, 3) * 45);
}
export const desertMask = (x: number, z: number) =>
  Math.abs(x - 430) > 240 || Math.abs(z - 40) > 240 ? 0 : smoothstep(200, 135, dist(x, z, 430, 40) + fbm(x / 70, z / 70, 2) * 25);
export const canyonMask = (x: number, z: number) =>
  Math.abs(x - 330) > 230 || Math.abs(z - 285) > 230 ? 0 : smoothstep(188, 138, dist(x, z, 330, 285) + fbm(x / 50, z / 50, 3) * 25);
export const forestMask = (x: number, z: number) =>
  Math.abs(x + 300) > 240 || Math.abs(z - 15) > 240 ? 0 : smoothstep(198, 140, dist(x, z, -300, 15) + fbm(x / 60, z / 60, 3) * 35);
export const lakeDistance = (x: number, z: number) => dist(x, z, LAKE.x, LAKE.z) + fbm(x / 30, z / 30, 3) * 8;

export function coastDistance(x: number, z: number) {
  const coastZ = 430 + fbm(x / 90, 3.3, 3) * 20;
  const rim = Math.max(Math.abs(x) / 620, Math.max(-z, 0) / 628) + fbm(x / 130, z / 130, 3) * 0.04;
  return Math.max(z - coastZ, (rim - 0.905) * 600);
}

function terrace(h: number, step: number) {
  const t = h / step;
  const f = Math.floor(t);
  return (f + smoothstep(0.55, 0.92, t - f)) * step;
}

export function terrainHeight(x: number, z: number): number {
  let h = 7.2 + fbm(x / 190, z / 190, 4) * 5.5 + fbm(x / 47 + 11, z / 47 - 3, 3) * 1.1;

  const forest = forestMask(x, z);
  if (forest > 0) h += forest * (fbm(x / 62, z / 62, 3) * 3 + 1.6);

  const mm = mountainMask(x, z);
  if (mm > 0) {
    const r = ridged(x / 160 + 3.1, z / 160 - 7.7, 5);
    h += mm * (16 + r * 150 * mm);
  }

  const vd = dist(x, z, VOLCANO.x, VOLCANO.z);
  if (vd < 236) {
    const ang = Math.atan2(z - VOLCANO.z, x - VOLCANO.x);
    const ridges = fbm(Math.cos(ang) * 7 + 20, Math.sin(ang) * 7 + vd / 95, 3);
    const cone = Math.pow(Math.max(0, 1 - Math.max(vd, 30) / 235), 1.6) * 165;
    h += cone * (1 + ridges * 0.1) + ridges * 6 * smoothstep(232, 110, vd) * smoothstep(20, 50, vd);
    if (vd < 32) h -= smoothstep(32, 12, vd) * 24;
  }

  const des = desertMask(x, z);
  if (des > 0) {
    // Sanfte Dünen mit weichem Grat; steile Zacken würden sonst wie Fels wirken.
    const warp = fbm(x / 120, z / 120, 2) * 1.8;
    const s = Math.sin(x * 0.03 + z * 0.012 + warp);
    const dune = Math.pow(Math.max(0, 1 - Math.sqrt(s * s + 0.04)) / 0.8, 1.6) * 4.2;
    h = lerp(h, 5.4 + dune + fbm(x / 40, z / 40, 2) * 0.8, des);
  }

  const can = canyonMask(x, z);
  if (can > 0) {
    let gorge = Infinity;
    for (const g of GORGES) gorge = Math.min(gorge, g.query(x, z, 60, hit).d);
    gorge += fbm(x / 18, z / 18, 3) * 5;
    const mesa = ridged(x / 75, z / 75, 3);
    let ch = 27 + fbm(x / 80, z / 80, 3) * 7 + smoothstep(0.56, 0.74, mesa) * 15;
    ch = lerp(6, ch, smoothstep(8, 27, gorge));
    h = lerp(h, terrace(ch, 5.5), can);
  }

  MOUNTAIN_ROAD.query(x, z, 26, hit);
  if (hit.d < 26) h = lerp(h, hit.y + fbm(x / 20, z / 20, 2) * 0.5, smoothstep(26, 6, hit.d));

  // Coastline: beach, then sea floor.
  const cd = coastDistance(x, z);
  if (cd > -46) {
    if (cd < 0) h = lerp(h, Math.min(h, 1.15), smoothstep(-46, -6, cd));
    else h = Math.max(-18, Math.min(h, 1.15) - cd * 0.19 + fbm(x / 25, z / 25, 2) * 0.5);
  }

  // Lighthouse cape jutting into the sea.
  if (x > 140 && x < 300 && z > 370 && z < 520) {
    const ax = 204;
    const az = 402;
    const bx = 228;
    const bz = 474;
    const t = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1);
    const sd = Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t) - 29 - fbm(x / 16, z / 16, 3) * 6;
    const mask = smoothstep(9, -5, sd);
    if (mask > 0) {
      const target = lerp(5, 13.5, clamp((z - 405) / 45, 0, 1)) + fbm(x / 22, z / 22, 2) * 0.5;
      h = lerp(h, target, mask);
    }
  }

  // Flattened building areas.
  const vil = dist(x, z, 0, 62);
  if (vil < 92) h = lerp(h, 7, smoothstep(90, 52, vil));
  const town = dist(x, z, -60, 385);
  if (town < 78) h = lerp(h, 3.1, smoothstep(76, 46, town) * smoothstep(432, 416, z));
  const tower = dist(x, z, 224, 468);
  if (tower < 20) h = lerp(h, 14, smoothstep(20, 10, tower));
  const shrine = dist(x, z, 268, -200);
  if (shrine < 30) h = lerp(h, 22, smoothstep(30, 12, shrine));

  // Spiegelsee basin.
  const ld = lakeDistance(x, z);
  if (ld < LAKE.r + 30) {
    const target =
      ld < LAKE.r ? lerp(LAKE.level + 0.2, LAKE.level - 5, smoothstep(LAKE.r, LAKE.r * 0.45, ld)) : LAKE.level + 0.5 + (ld - LAKE.r) * 0.18;
    h = lerp(h, target, smoothstep(LAKE.r + 30, LAKE.r + 4, ld));
  }

  // River channel.
  if (ld > LAKE.r - 3) {
    RIVER.query(x, z, 24, hit);
    if (hit.d < 24) {
      const hw = RIVER_HALF_WIDTH;
      const target =
        hit.d < hw ? hit.y - 2 + Math.pow(hit.d / hw, 2) * 1.6 : hit.y + 0.4 + (hit.d - hw) * 0.34;
      const t = smoothstep(24, hw + 2.5, hit.d);
      const carved = lerp(h, target, t);
      h = z > 395 ? Math.min(h, carved) : carved;
    }
  }
  return h;
}

export function biomeAt(x: number, z: number, h: number): BiomeId {
  if (h < -0.6) return "sea";
  if (dist(x, z, 0, 62) < 58) return "village";
  if (dist(x, z, -60, 385) < 56) return "town";
  if (dist(x, z, LAKE.x, LAKE.z) < LAKE.r + 12) return "lake";
  RIVER.query(x, z, 11, hit);
  if (hit.d < 11) return "river";
  if (dist(x, z, VOLCANO.x, VOLCANO.z) < 180) return "volcano";
  if (mountainMask(x, z) > 0.22 || h > 55) return "mountain";
  if (desertMask(x, z) > 0.5) return "desert";
  if (canyonMask(x, z) > 0.5) return "canyon";
  if (forestMask(x, z) > 0.45) return "forest";
  if (h < 2.3) return "coast";
  return "meadow";
}

export const BIOME_NAMES: Record<BiomeId, string> = {
  meadow: "Blumenwiesen",
  forest: "Flüsterwald",
  village: "Sakurahain",
  town: "Azurhafen",
  coast: "Sonnenküste",
  sea: "Azurmeer",
  lake: "Spiegelsee",
  river: "Klarfluss",
  desert: "Goldsand-Wüste",
  canyon: "Rotfels-Canyon",
  mountain: "Nebelgipfel",
  volcano: "Glutberg",
};

export function locationName(x: number, z: number, h: number): string {
  let best: Location | null = null;
  let bestScore = 1;
  for (const l of LOCATIONS) {
    const score = dist(x, z, l.x, l.z) / l.r;
    if (score < bestScore) {
      bestScore = score;
      best = l;
    }
  }
  return best ? best.name : BIOME_NAMES[biomeAt(x, z, h)];
}

export function pathDistance(x: number, z: number, max = 6) {
  let d = Infinity;
  for (const p of PATHS) d = Math.min(d, p.query(x, z, max, hit).d);
  for (const p of VILLAGE_STREETS) d = Math.min(d, p.query(x, z, max, hit).d);
  return d;
}

export function streetDistance(x: number, z: number, max = 6) {
  let d = Infinity;
  for (const p of VILLAGE_STREETS) d = Math.min(d, p.query(x, z, max, hit).d);
  return d;
}
