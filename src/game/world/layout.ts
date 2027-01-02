import type { BiomeId } from "../types";
import { clamp, fbm, lerp, ridged, smoothstep } from "./noise";

export const WORLD_SIZE = 1920;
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
  { id: "ahornweiler", name: "Ahornweiler", x: -720, z: -60, r: 70 },
  { id: "ahornwald", name: "Ahornwald", x: -730, z: -220, r: 230 },
  { id: "frostdorf", name: "Frostdorf", x: -180, z: -750, r: 70 },
  { id: "frostland", name: "Frostland", x: 200, z: -790, r: 300 },
  { id: "voltheim", name: "Voltheim", x: 760, z: 158, r: 70 },
  { id: "donnerheide", name: "Donnerheide", x: 760, z: -160, r: 260 },
  { id: "nebelbrueck", name: "Nebelbrück", x: -730, z: 338, r: 65 },
  { id: "nebelmoor", name: "Nebelmoor", x: -700, z: 380, r: 200 },
  { id: "palmendorf", name: "Palmendorf", x: -420, z: 650, r: 130 },
  { id: "lagune", name: "Lagunenriff", x: 40, z: 722, r: 90 },
  { id: "aschekegel", name: "Aschekegel", x: 500, z: 690, r: 150 },
  { id: "mondturm", name: "Mondturm", x: -30, z: -376, r: 40 },
];

export const ISLANDS = [
  { x: -420, z: 660, r: 130, biome: "island" as const },
  { x: 40, z: 722, r: 84, biome: "island" as const },
  { x: 500, z: 690, r: 145, biome: "ash" as const },
];
export const ASH_CONE = { x: 548, z: 712, r: 88 };

/** Level ground for towns and arena courts: x, z, radius, height. */
export const FLATS: [number, number, number, number][] = [
  [-288, -8, 30, 9.5], [18, 378, 26, 3.1], [424, 26, 28, 6], [6, -346, 26, 39],
  [760, 146, 30, 14], [-730, 318, 30, 2], [436, 662, 28, 4.5], [-180, -756, 30, 10],
  [-720, -60, 45, 9], [760, 172, 40, 14], [-730, 346, 38, 2], [-180, -742, 40, 10], [-420, 648, 40, 4],
];

/** Where the legendary Pokemuns wait. */
export const LEGEND_SPOTS: { species: string; x: number; z: number; level: number; night?: boolean }[] = [
  { species: "aurorix", x: 300, z: -800, level: 45 },
  { species: "ahornkoenig", x: -800, z: -250, level: 42 },
  { species: "voltaris", x: 800, z: -60, level: 44 },
  { species: "nebulon", x: -800, z: 430, level: 40 },
  { species: "leviathor", x: 40, z: 722, level: 46 },
  { species: "magmarex", x: 470, z: 748, level: 50 },
  { species: "lunaris", x: -30, z: -366, level: 48, night: true },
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
  new Polyline([[-385, 22], [-470, 4], [-560, -20], [-650, -50], [-720, -60]]),
  new Polyline([[-720, -60], [-770, -200], [-760, -420], [-700, -590], [-560, -700], [-360, -752], [-180, -742]]),
  new Polyline([[-180, -742], [40, -790], [300, -780], [560, -720], [720, -560], [760, -340], [720, -120], [760, 158]]),
  new Polyline([[424, 40], [520, 66], [600, 110], [690, 150], [760, 172]]),
  new Polyline([[-82, 388], [-138, 378], [-190, 372], [-300, 384], [-440, 370], [-580, 352], [-690, 340], [-730, 346]]),
  new Polyline([[-730, 346], [-740, 200], [-730, 60], [-720, -60]]),
  new Polyline([[-190, 372], [-232, 440], [-272, 520], [-340, 590], [-420, 648]]),
  new Polyline([[238, 408], [258, 438], [320, 536], [400, 606], [436, 662]]),
  new Polyline([[-420, 648], [-300, 660], [-150, 704], [-20, 718]]),
];
/** Sandbars that carry the island paths across the sea. */
export const CAUSEWAYS: Polyline[] = PATHS.slice(-3);
export const VILLAGE_STREETS: Polyline[] = [
  new Polyline([[-22, 44], [-8, 56], [0, 62], [12, 56], [16, 47]]),
  new Polyline([[0, 62], [20, 66], [27, 70]]),
  new Polyline([[0, 62], [-20, 74], [-30, 80]]),
  new Polyline([[0, 62], [-2, 86], [-6, 96]]),
  new Polyline([[0, 62], [16, 88], [22, 96]]),
  new Polyline([[-82, 388], [-60, 388], [-38, 385]]),
  new Polyline([[-60, 355], [-60, 422]]),
  new Polyline([[-752, -60], [-688, -60]]),
  new Polyline([[732, 172], [790, 172]]),
  new Polyline([[-760, 346], [-700, 346]]),
  new Polyline([[-212, -742], [-148, -742]]),
  new Polyline([[-450, 648], [-390, 648]]),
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
  // The west and east peninsulas reach further south.
  const coastZ = 430 + fbm(x / 90, 3.3, 3) * 20 + smoothstep(620, 760, Math.abs(x)) * 85;
  const rim = Math.max(Math.abs(x) / 920, Math.max(-z, 0) / 920) + fbm(x / 130, z / 130, 3) * 0.035;
  return Math.max(z - coastZ, (rim - 0.945) * 920);
}

const edge = (v: number, from: number, width: number) => smoothstep(from, from + width, v);
export const snowMask = (x: number, z: number) => (z > -560 ? 0 : edge(-z + fbm(x / 80, z / 80, 3) * 40, 610, 70));
export const autumnMask = (x: number, z: number) =>
  x > -500 ? 0 : edge(-x + fbm(x / 75, z / 75, 3) * 40, 545, 65) * edge(-z, -230, 60) * (1 - snowMask(x, z));
export const swampMask = (x: number, z: number) =>
  x > -460 || z < 170 ? 0 : edge(-x + fbm(x / 70, z / 70, 3) * 40, 505, 75) * edge(z + fbm(x / 55, z / 55, 2) * 30, 205, 60);
export const heathMask = (x: number, z: number) =>
  x < 540 ? 0 : edge(x + fbm(x / 70, z / 70, 3) * 40, 590, 70) * (1 - snowMask(x, z));

/** 0..1 inside an island, plus which one it is. */
export function islandAt(x: number, z: number) {
  if (z < 520) return null;
  for (const island of ISLANDS) {
    const d = Math.hypot(x - island.x, z - island.z) + fbm(x / 34, z / 34, 3) * 16;
    if (d < island.r) return { island, d, mask: smoothstep(island.r, island.r - 42, d) };
  }
  return null;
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
    const warp = fbm(x / 90, z / 90, 3) * 2.6;
    // Dunes flatten out where a road crosses them.
    const dune = Math.pow(1 - Math.abs(Math.sin(x * 0.045 + z * 0.018 + warp)), 2.2) * 6 * smoothstep(3, 16, pathDistance(x, z, 16));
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

  const snow = snowMask(x, z);
  if (snow > 0) {
    const far = smoothstep(-815, -885, z);
    const rough = 9 + fbm(x / 120, z / 120, 3) * 7 + ridged(x / 90 + 5, z / 90, 3) * 5 + (far > 0 ? far * ridged(x / 110, z / 110, 4) * 55 : 0);
    h = lerp(h, rough, snow * (1 - Math.min(1, mm * 1.6)));
  }
  const autumn = autumnMask(x, z);
  if (autumn > 0) h = lerp(h, 9 + fbm(x / 95, z / 95, 3) * 7.5, autumn * (1 - Math.min(1, mm * 1.6)));
  const heath = heathMask(x, z) * (1 - desertMask(x, z));
  if (heath > 0) {
    // Terraced highland; roads climb it on gentle ramps.
    const rise = 13 + fbm(x / 110, z / 110, 3) * 8;
    const ledges = lerp(rise, terrace(rise, 3.5), smoothstep(5, 16, pathDistance(x, z, 16)));
    h = lerp(h, ledges, heath * (vd < 236 ? smoothstep(150, 236, vd) : 1));
  }
  const swamp = swampMask(x, z);
  if (swamp > 0) h = lerp(h, 1.15 + fbm(x / 34, z / 34, 3) * 2.6, swamp);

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

  const isle = islandAt(x, z);
  if (isle) {
    const { island, mask } = isle;
    let top = 3.6 + fbm(x / 40, z / 40, 3) * 2.4 + smoothstep(island.r * 0.75, 0, isle.d) * 3;
    if (island.biome === "ash") {
      const cd2 = Math.hypot(x - ASH_CONE.x, z - ASH_CONE.z);
      if (cd2 < ASH_CONE.r) top += Math.pow(1 - cd2 / ASH_CONE.r, 1.4) * 58 - smoothstep(16, 5, cd2) * 12;
    } else if (island.r < 100) {
      // The lagoon: shallow water you can wade into.
      top = lerp(top, -0.55, smoothstep(40, 24, isle.d));
    }
    h = lerp(h, top, mask);
  }
  if (z > 400 && h < 0.9) {
    for (const c of CAUSEWAYS) {
      c.query(x, z, 11, hit);
      if (hit.d < 11) h = Math.max(h, lerp(h, 0.9 + fbm(x / 9, z / 9, 2) * 0.25, smoothstep(11, 4.5, hit.d)));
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

  for (const [fx, fz, fr, fh] of FLATS) {
    if (Math.abs(x - fx) > fr * 1.5 || Math.abs(z - fz) > fr * 1.5) continue;
    const d = dist(x, z, fx, fz);
    if (d < fr * 1.5) h = lerp(h, fh, smoothstep(fr * 1.5, fr, d));
  }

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
  // A ford carries the western road across the river.
  if (Math.abs(x + 138) < 16 && Math.abs(z - 378) < 16) h = Math.max(h, lerp(h, 0.12, smoothstep(16, 7, dist(x, z, -138, 378))));
  return h;
}

export function biomeAt(x: number, z: number, h: number): BiomeId {
  if (swampMask(x, z) > 0.5 && h > -1.6) return "swamp";
  if (h < -0.6) return "sea";
  const isle = islandAt(x, z);
  if (isle) return isle.island.biome;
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
  if (snowMask(x, z) > 0.5) return "snow";
  if (autumnMask(x, z) > 0.5) return "autumn";
  if (heathMask(x, z) > 0.5) return "heath";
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
  snow: "Frostland",
  autumn: "Ahornwald",
  heath: "Donnerheide",
  swamp: "Nebelmoor",
  island: "Inselreich",
  ash: "Aschekegel",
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
