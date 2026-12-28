// World definition: heightmap, biomes, rivers, lakes, points of interest, paths.
import { fbm, ridged, smoothstep, lerp, clamp, setSeed } from './noise';

export const WORLD = 1536;
export const HALF = WORLD / 2;
export const CELL = 1.5;
export const NS = Math.round(WORLD / CELL) + 1; // samples per axis
export const SEA_Y = 0;
export const LAKE_Y = 2.2;

export const Biome = { Sea: 0, Beach: 1, Meadow: 2, Forest: 3, Mountain: 4, Canyon: 5, Desert: 6, Volcano: 7, Lake: 8 } as const;
export type BiomeId = (typeof Biome)[keyof typeof Biome];
export const BIOME_NAMES: Record<number, string> = {
  0: 'Offenes Meer', 1: 'Sandküste', 2: 'Kirschblüten-Wiesen', 3: 'Mori-Wald', 4: 'Kumo-Gebirge',
  5: 'Akai-Canyon', 6: 'Sunasa-Wüste', 7: 'Vulkan Mt. Honō', 8: 'Biwa-See',
};

export const VOLC = { x: 470, z: -420, r: 230 };
export const LAKE = { x: -330, z: 330, r: 118 };
const DESERT = { x: 420, z: 400 };
const CAPE = { x: 150, z: 645, r: 52 };

export interface POI { id: string; name: string; kind: 'village' | 'city' | 'lighthouse' | 'shrine' | 'camp' | 'oasis' | 'forestvillage'; x: number; z: number; r: number; y: number; }
export const POIS: POI[] = [
  { id: 'sakuraha', name: 'Sakuraha-Dorf', kind: 'village', x: 0, z: 10, r: 62, y: 0 },
  { id: 'minato', name: 'Minato-Hafenstadt', kind: 'city', x: -40, z: 430, r: 105, y: 0 },
  { id: 'lighthouse', name: 'Leuchtturm Hoshi-Misaki', kind: 'lighthouse', x: 150, z: 645, r: 26, y: 0 },
  { id: 'kumo', name: 'Kumo-Schrein', kind: 'shrine', x: 30, z: -300, r: 30, y: 0 },
  { id: 'akai', name: 'Akai-Posten', kind: 'camp', x: 370, z: 40, r: 38, y: 0 },
  { id: 'oasis', name: 'Sunasa-Oase', kind: 'oasis', x: 420, z: 400, r: 48, y: 0 },
  { id: 'mori', name: 'Mori-no-Sato', kind: 'forestvillage', x: -390, z: -70, r: 46, y: 0 },
  { id: 'honoh', name: 'Honō-Schrein', kind: 'shrine', x: 330, z: -300, r: 28, y: 0 },
];

export const PATHS: [number, number][][] = [
  [[0, 10], [-5, 150], [-20, 300], [-40, 430]],
  [[0, 10], [10, -100], [25, -220], [30, -300]],
  [[0, 10], [130, 30], [250, 50], [370, 40]],
  [[-40, 430], [40, 500], [110, 590], [150, 645]],
  [[370, 40], [390, 150], [410, 280], [420, 400]],
  [[370, 40], [380, -80], [350, -200], [330, -300]],
  [[0, 10], [-120, 0], [-250, -40], [-390, -70]],
];

const RIVER_SRC: [number, number][][] = [
  [[-30, -330], [-120, -230], [-200, -130], [-235, -10], [-190, 110], [-230, 220], [-300, 300]],
  [[-300, 372], [-290, 440], [-250, 530], [-235, 640], [-235, 740]],
];

export interface RiverPt { x: number; z: number; y: number; s: number; w: number; }

interface Reg { mount: number; volc: number; canyon: number; desert: number; forest: number; lake: number; volcD: number; mask: number; }

function regions(x: number, z: number, r: Reg) {
  const wx = x + (fbm(x / 300 + 7, z / 300 + 3, 3) - 0.5) * 170;
  const wz = z + (fbm(x / 300 + 21, z / 300 + 9, 3) - 0.5) * 170;
  const dv = Math.hypot(wx - VOLC.x, wz - VOLC.z);
  r.volcD = dv;
  r.volc = 1 - smoothstep(VOLC.r * 0.5, VOLC.r, dv);
  r.mount = smoothstep(-200, -390, wz) * (1 - smoothstep(190, 320, wx)) * (1 - r.volc);
  r.canyon = smoothstep(250, 340, wx) * (1 - smoothstep(110, 200, wz)) * smoothstep(-260, -110, wz) * (1 - r.volc);
  const dd = Math.hypot(wx - DESERT.x, wz - DESERT.z);
  r.desert = (1 - smoothstep(130, 250, dd)) * (1 - r.canyon);
  r.forest = smoothstep(-170, -290, wx) * (1 - r.mount) * (1 - smoothstep(250, 380, wz));
  const dl = Math.hypot(x - LAKE.x, z - LAKE.z) - (fbm(x / 70 + 5, z / 70 + 5, 3) - 0.5) * 80;
  r.lake = 1 - smoothstep(LAKE.r * 0.45, LAKE.r, dl);
  let d = Math.hypot(x / 690, z / 690) + (fbm(x / 210 + 40, z / 210 + 40, 4) - 0.5) * 0.3;
  const cape = Math.exp(-((x - CAPE.x) ** 2 + (z - CAPE.z) ** 2) / (2 * CAPE.r * CAPE.r));
  d -= cape * 0.35;
  r.mask = 1 - smoothstep(0.76, 0.98, d);
}

const _r: Reg = { mount: 0, volc: 0, canyon: 0, desert: 0, forest: 0, lake: 0, volcD: 0, mask: 0 };

function baseHeight(x: number, z: number): number {
  const r = _r;
  regions(x, z, r);
  const wx = x + (fbm(x / 300 + 7, z / 300 + 3, 3) - 0.5) * 170;
  const wz = z + (fbm(x / 300 + 21, z / 300 + 9, 3) - 0.5) * 170;
  let h = 4 + fbm(x / 260, z / 260, 4) * 11 + fbm(x / 55, z / 55, 3) * 1.4;
  if (r.mount > 0.001) h += r.mount * (35 + ridged(x / 230 + 11, z / 230, 5) * 270);
  if (r.volc > 0.001) {
    const cone = Math.pow(Math.max(0, 1 - r.volcD / VOLC.r), 1.45) * 175;
    h += cone + r.volc * fbm(x / 40, z / 40, 3) * 8;
    if (r.volcD < 42) h -= Math.pow(1 - r.volcD / 42, 0.7) * 58;
  }
  if (r.canyon > 0.001) {
    const t = fbm(wx / 170 + 2, wz / 170 + 2, 4);
    const s = t * 5.5, fl = Math.floor(s), fr = s - fl;
    const terr = (fl + smoothstep(0.78, 1, fr)) / 5.5;
    const g = ridged(wx / 120 + 50, wz / 120, 3);
    let ch = 12 + terr * 92 + fbm(x / 20, z / 20, 2) * 2.5;
    ch -= smoothstep(0.62, 0.9, g) * 34;
    h = lerp(h, ch, r.canyon);
  }
  if (r.desert > 0.001) {
    const dn = Math.sin((wx * 0.8 + wz * 0.45) / 17 + fbm(wx / 80, wz / 80, 3) * 7) * 0.5 + 0.5;
    const dunes = Math.pow(dn, 1.6) * 7 + fbm(wx / 150, wz / 150, 4) * 9;
    h = lerp(h, 4 + dunes, r.desert);
  }
  if (r.forest > 0.001) h += r.forest * (fbm(x / 110 + 9, z / 110, 4) * 22 - 4);
  if (r.lake > 0.001) h = lerp(h, -4.5, smoothstep(0, 1, r.lake));
  const cape = Math.exp(-((x - CAPE.x) ** 2 + (z - CAPE.z) ** 2) / (2 * CAPE.r * CAPE.r));
  h = lerp(-16, h, r.mask);
  h = Math.max(h, cape * 13 - 3.2);
  return h;
}

export class WorldMap {
  heights = new Float32Array(NS * NS);
  biomes = new Uint8Array(NS * NS);
  bed = new Uint8Array(NS * NS); // river bed mask
  path = new Uint8Array(NS * NS).fill(255); // distance to nearest path (0.1 m units, capped)
  rivers: RiverPt[][] = [];
  lakeMesh: { positions: number[]; indices: number[] } = { positions: [], indices: [] };

  constructor(public seed = 1337) {}

  async build(onProgress?: (p: number) => void) {
    setSeed(this.seed);
    const tick = () => new Promise<void>(r => setTimeout(r, 0));
    // POI base heights
    for (const p of POIS) {
      let s = 0;
      for (const [dx, dz] of [[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12]]) s += baseHeight(p.x + dx, p.z + dz);
      p.y = Math.max(s / 5, p.kind === 'lighthouse' ? 5 : 3.2);
      if (p.kind === 'city') p.y = Math.max(p.y, 4.5);
    }
    const H = this.heights;
    for (let j = 0; j < NS; j++) {
      const z = j * CELL - HALF;
      for (let i = 0; i < NS; i++) {
        const x = i * CELL - HALF;
        let h = baseHeight(x, z);
        for (const p of POIS) {
          const dx = x - p.x, dz = z - p.z;
          const d2 = dx * dx + dz * dz;
          if (d2 < (p.r * 1.7) ** 2) {
            const t = 1 - smoothstep(p.r * 0.75, p.r * 1.7, Math.sqrt(d2));
            h = lerp(h, p.y, t);
          }
        }
        H[j * NS + i] = h;
      }
      if (j % 64 === 0) { onProgress?.(0.5 * (j / NS)); await tick(); }
    }
    this.buildRivers();
    this.buildPaths();
    onProgress?.(0.6);
    await tick();
    this.buildBiomes();
    onProgress?.(0.85);
    await tick();
    this.buildLake();
    onProgress?.(1);
  }

  private buildRivers() {
    const sample = (x: number, z: number) => this.height(x, z);
    for (const src of RIVER_SRC) {
      // dense resample every 4m
      const pts: { x: number; z: number }[] = [];
      for (let k = 0; k < src.length - 1; k++) {
        const [ax, az] = src[k], [bx, bz] = src[k + 1];
        const len = Math.hypot(bx - ax, bz - az);
        const n = Math.ceil(len / 4);
        for (let i = 0; i < n; i++) {
          const t = i / n;
          // meander
          const px = lerp(ax, bx, t), pz = lerp(az, bz, t);
          const nx = -(bz - az) / len, nz = (bx - ax) / len;
          const m = (fbm(px / 60 + 3, pz / 60, 2) - 0.5) * 36;
          pts.push({ x: px + nx * m, z: pz + nz * m });
        }
      }
      const raw = pts.map(p => sample(p.x, p.z));
      // smooth + running min
      const sm = raw.map((_, i) => { let s = 0, c = 0; for (let k = -14; k <= 14; k++) { const v = raw[i + k]; if (v !== undefined) { s += v; c++; } } return s / c; });
      let run = Infinity;
      const isOutlet = src === RIVER_SRC[1];
      const wl = sm.map(v => { run = Math.min(run, v - 1.25); return run; });
      if (isOutlet) for (let i = 0; i < wl.length; i++) wl[i] = Math.min(LAKE_Y - 0.25, wl[i]);
      const out: RiverPt[] = pts.map((p, i) => ({ x: p.x, z: p.z, y: wl[i], s: i * 4, w: 3.6 + (isOutlet ? 1.4 : 0) + Math.min(2.5, i * 0.01) }));
      this.rivers.push(out);
      // carve
      const R = 16;
      for (const p of out) {
        const ci = Math.round((p.x + HALF) / CELL), cj = Math.round((p.z + HALF) / CELL);
        const rr = Math.ceil(R / CELL);
        for (let j = cj - rr; j <= cj + rr; j++) for (let i = ci - rr; i <= ci + rr; i++) {
          if (i < 0 || j < 0 || i >= NS || j >= NS) continue;
          const d = Math.hypot(i * CELL - HALF - p.x, j * CELL - HALF - p.z);
          if (d > R) continue;
          const target = p.y - 0.9 + (0.9 / (p.w * 0.8) ** 2) * d * d;
          const idx = j * NS + i;
          if (target < this.heights[idx]) { this.heights[idx] = target; if (d < p.w) this.bed[idx] = 1; }
        }
      }
    }
  }

  private buildPaths() {
    const R = 8;
    for (const pth of PATHS) for (let k = 0; k < pth.length - 1; k++) {
      const [ax, az] = pth[k], [bx, bz] = pth[k + 1];
      const len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len / 1);
      for (let s = 0; s <= n; s++) {
        const px = ax + ((bx - ax) * s) / n, pz = az + ((bz - az) * s) / n;
        const ci = Math.round((px + HALF) / CELL), cj = Math.round((pz + HALF) / CELL), rr = Math.ceil(R / CELL);
        for (let j = cj - rr; j <= cj + rr; j++) for (let i = ci - rr; i <= ci + rr; i++) {
          if (i < 0 || j < 0 || i >= NS || j >= NS) continue;
          const d = Math.hypot(i * CELL - HALF - px, j * CELL - HALF - pz);
          if (d > R) continue;
          const v = Math.round(d * 10), idx = j * NS + i;
          if (v < this.path[idx]) this.path[idx] = v;
        }
      }
    }
  }

  private buildBiomes() {
    const r = _r;
    for (let j = 0; j < NS; j++) {
      const z = j * CELL - HALF;
      for (let i = 0; i < NS; i++) {
        const x = i * CELL - HALF;
        const h = this.heights[j * NS + i];
        regions(x, z, r);
        let b: number = Biome.Meadow;
        const inLake = r.lake > 0.02 && Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r * 1.5;
        if (inLake && h < LAKE_Y - 0.1) b = Biome.Lake;
        else if (h < SEA_Y - 0.2) b = Biome.Sea;
        else if ((inLake && h < LAKE_Y + 1.0) || (h < 2.6 && r.mask < 0.995 && h >= -0.2)) b = Biome.Beach;
        else if (r.volc > 0.4) b = Biome.Volcano;
        else if (r.mount > 0.45) b = Biome.Mountain;
        else if (r.canyon > 0.45) b = Biome.Canyon;
        else if (r.desert > 0.45) b = Biome.Desert;
        else if (r.forest > 0.45) b = Biome.Forest;
        this.biomes[j * NS + i] = b;
      }
    }
  }

  /** flood-fill the lake surface from the centre, producing a mesh of flooded cells */
  private buildLake() {
    const ci = Math.round((LAKE.x + HALF) / CELL), cj = Math.round((LAKE.z + HALF) / CELL);
    const seen = new Uint8Array(NS * NS);
    const q: number[] = [cj * NS + ci];
    seen[cj * NS + ci] = 1;
    const flooded: number[] = [];
    const maxR = (LAKE.r * 1.6) / CELL;
    while (q.length) {
      const k = q.pop()!;
      const i = k % NS, j = (k / NS) | 0;
      if (this.heights[k] >= LAKE_Y) continue;
      flooded.push(k);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ni = i + dx, nj = j + dz;
        if (ni < 1 || nj < 1 || ni >= NS - 1 || nj >= NS - 1) continue;
        const nk = nj * NS + ni;
        if (seen[nk] || Math.hypot(ni - ci, nj - cj) > maxR) continue;
        seen[nk] = 1; q.push(nk);
      }
    }
    const pos = this.lakeMesh.positions, idx = this.lakeMesh.indices;
    const vmap = new Map<number, number>();
    const vert = (i: number, j: number) => {
      const key = j * NS + i;
      let v = vmap.get(key);
      if (v === undefined) { v = pos.length / 3; pos.push(i * CELL - HALF, LAKE_Y, j * CELL - HALF); vmap.set(key, v); }
      return v;
    };
    const quads = new Set<number>();
    for (const k of flooded) {
      const i = k % NS, j = (k / NS) | 0;
      // dilate by one cell so the surface slightly overlaps the shore
      for (let dj = -1; dj <= 0; dj++) for (let di = -1; di <= 0; di++) {
        const qi = i + di, qj = j + dj;
        const key = qj * NS + qi;
        if (quads.has(key)) continue;
        quads.add(key);
        const a = vert(qi, qj), b = vert(qi + 1, qj), c = vert(qi, qj + 1), d = vert(qi + 1, qj + 1);
        idx.push(a, c, b, b, c, d);
      }
    }
  }

  // ---- queries
  height(x: number, z: number) {
    const fx = (x + HALF) / CELL, fz = (z + HALF) / CELL;
    const i = clamp(Math.floor(fx), 0, NS - 2), j = clamp(Math.floor(fz), 0, NS - 2);
    const tx = clamp(fx - i, 0, 1), tz = clamp(fz - j, 0, 1);
    const H = this.heights, k = j * NS + i;
    const a = H[k], b = H[k + 1], c = H[k + NS], d = H[k + NS + 1];
    return a + (b - a) * tx + (c - a) * tz + (a - b - c + d) * tx * tz;
  }
  normal(x: number, z: number, out: { x: number; y: number; z: number }) {
    const e = CELL;
    const hl = this.height(x - e, z), hr = this.height(x + e, z), hd = this.height(x, z - e), hu = this.height(x, z + e);
    const nx = hl - hr, nz = hd - hu, ny = 2 * e;
    const l = Math.hypot(nx, ny, nz);
    out.x = nx / l; out.y = ny / l; out.z = nz / l;
    return out;
  }
  biome(x: number, z: number): number {
    const i = clamp(Math.round((x + HALF) / CELL), 0, NS - 1), j = clamp(Math.round((z + HALF) / CELL), 0, NS - 1);
    return this.biomes[j * NS + i];
  }
  isBed(x: number, z: number) {
    const i = clamp(Math.round((x + HALF) / CELL), 0, NS - 1), j = clamp(Math.round((z + HALF) / CELL), 0, NS - 1);
    return this.bed[j * NS + i] === 1;
  }
  /** water surface height at point or null */
  waterY(x: number, z: number): number | null {
    const h = this.height(x, z);
    const b = this.biome(x, z);
    if (b === Biome.Lake && h < LAKE_Y) return LAKE_Y;
    if (h < SEA_Y) return SEA_Y;
    return null;
  }
  waterDepth(x: number, z: number) {
    const w = this.waterY(x, z);
    return w === null ? 0 : w - this.height(x, z);
  }
  pathDist(x: number, z: number) {
    const i = clamp(Math.round((x + HALF) / CELL), 0, NS - 1), j = clamp(Math.round((z + HALF) / CELL), 0, NS - 1);
    const v = this.path[j * NS + i];
    return v === 255 ? 99 : v / 10;
  }
  poiDist(x: number, z: number) {
    let best = 1e9, which: POI | null = null;
    for (const p of POIS) { const d = Math.hypot(x - p.x, z - p.z) - p.r; if (d < best) { best = d; which = p; } }
    return { d: best, poi: which };
  }
}
