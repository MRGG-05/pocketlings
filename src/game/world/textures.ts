// Procedural, tileable PBR texture generation (albedo+height, normal+roughness packed in RGBA)
import * as THREE from 'three/webgpu';
import { fbmT, ridgedT, h2, smoothstep, clamp, lerp } from './noise';

export interface PBRSet { albedo: THREE.DataTexture; normal: THREE.DataTexture; }
export type Kind = 'grass' | 'rock' | 'sand' | 'dirt' | 'bark' | 'tiles' | 'plaster' | 'planks' | 'water' | 'stone';

const tick = () => new Promise<void>(r => setTimeout(r, 0));

// anisotropic tileable fbm (separate lattice periods per axis)
function vT2(x: number, y: number, px: number, py: number) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const m = (a: number, p: number) => ((a % p) + p) % p;
  const a = h2(m(ix, px), m(iy, py)), b = h2(m(ix + 1, px), m(iy, py)), c = h2(m(ix, px), m(iy + 1, py)), d = h2(m(ix + 1, px), m(iy + 1, py));
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbmA(x: number, y: number, fx: number, fy: number, oct = 4) {
  let s = 0, a = 0.5, n = 0, ax = fx, ay = fy;
  for (let i = 0; i < oct; i++) { s += a * vT2(x * ax, y * ay, ax, ay); n += a; a *= 0.5; ax *= 2; ay *= 2; }
  return s / n;
}
const mix3 = (a: number[], b: number[], t: number): [number, number, number] => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

type Px = { h: number; c: [number, number, number]; r: number };

function pixel(kind: Kind, u: number, v: number): Px {
  switch (kind) {
    case 'grass': {
      const big = fbmT(u, v, 14, 5), fine = fbmT(u, v, 96, 2), patch = fbmT(u, v, 2, 3);
      const h = big * 0.5 + fine * 0.5;
      let c = mix3([0.07, 0.22, 0.04], [0.36, 0.6, 0.13], smoothstep(0.25, 0.78, h));
      c = mix3(c, [0.58, 0.58, 0.2], smoothstep(0.58, 0.82, patch) * 0.25);
      return { h, c, r: 0.88 - h * 0.12 };
    }
    case 'rock': {
      const h = ridgedT(u, v, 3, 5) * 0.55 + fbmT(u, v, 14, 5) * 0.45;
      const crack = smoothstep(0.1, 0.0, Math.abs(fbmT(u, v, 9, 3) - 0.5));
      const b = clamp(0.26 + 0.5 * h - crack * 0.18);
      let c: [number, number, number] = [b * 1.02, b * 0.98, b * 0.93];
      c = mix3(c, [0.22, 0.32, 0.15], smoothstep(0.66, 0.82, fbmT(u, v, 5, 3)) * 0.4);
      return { h: h - crack * 0.3, c, r: 0.9 - h * 0.1 };
    }
    case 'sand': {
      const rip = Math.sin((u * 8 + fbmT(u, v, 4, 3) * 1.6) * Math.PI * 2) * 0.5 + 0.5;
      const fine = fbmT(u, v, 96, 2);
      const h = rip * 0.55 + fine * 0.45;
      return { h, c: mix3([0.74, 0.62, 0.4], [0.92, 0.82, 0.6], h), r: 0.96 };
    }
    case 'dirt': {
      const h = fbmT(u, v, 8, 6);
      const st = smoothstep(0.74, 0.8, fbmT(u, v, 26, 2));
      let c = mix3([0.2, 0.13, 0.08], [0.4, 0.29, 0.19], h);
      c = mix3(c, [0.45, 0.43, 0.4], st * 0.7);
      return { h: h + st * 0.3, c, r: 0.92 };
    }
    case 'bark': {
      const g = fbmA(u, v, 10, 2, 5);
      const ridge = 1 - Math.abs(fbmA(u, v, 7, 1, 4) * 2 - 1);
      const h = g * 0.5 + ridge * 0.5;
      return { h, c: mix3([0.16, 0.1, 0.07], [0.45, 0.32, 0.22], h), r: 0.93 };
    }
    case 'tiles': {
      const rows = 8, cols = 6;
      const row = Math.floor(v * rows);
      const gx = u * cols + (row % 2) * 0.5;
      const col = Math.floor(gx);
      const fx = gx - col, fy = v * rows - row;
      const id = h2(((col % cols) + cols) % cols, row);
      const edge = smoothstep(0, 0.1, fx) * smoothstep(0, 0.1, 1 - fx) * smoothstep(0, 0.12, fy);
      const h = edge * (0.45 + fy * 0.55);
      const k = 0.78 + id * 0.4;
      return { h, c: [0.13 * k * (0.6 + edge * 0.4), 0.16 * k * (0.6 + edge * 0.4), 0.21 * k * (0.6 + edge * 0.4)], r: 0.42 + (1 - edge) * 0.4 };
    }
    case 'plaster': {
      const h = fbmT(u, v, 14, 5);
      return { h: h * 0.6, c: mix3([0.86, 0.82, 0.72], [0.95, 0.92, 0.84], h), r: 0.9 };
    }
    case 'planks': {
      const n = 5, id = Math.floor(u * n), fx = u * n - id;
      const gap = smoothstep(0.0, 0.04, fx) * smoothstep(0.0, 0.04, 1 - fx);
      const grain = fbmA(u, v + h2(id, 3) * 4, 5, 18, 4);
      const h = gap * (0.5 + grain * 0.5);
      const k = 0.8 + h2(id, 7) * 0.35;
      return { h, c: mix3([0.28 * k, 0.17 * k, 0.1 * k], [0.52 * k, 0.34 * k, 0.2 * k], grain * gap), r: 0.82 };
    }
    case 'stone': {
      const gx = u * 4, gy = v * 4, cx = Math.floor(gx), cy = Math.floor(gy);
      const fx = gx - cx, fy = gy - cy;
      const m = smoothstep(0, 0.06, Math.min(fx, 1 - fx, fy, 1 - fy));
      const id = h2(cx, cy);
      const n = fbmT(u, v, 24, 4);
      const b = (0.45 + id * 0.25) * (0.85 + n * 0.3);
      return { h: m * (0.6 + n * 0.4), c: [b * 0.95, b * 0.93, b * 0.88], r: 0.88 };
    }
    case 'water': {
      const a = fbmT(u, v, 8, 5), b = ridgedT(u, v, 6, 3);
      return { h: a * 0.6 + b * 0.4, c: [0.2, 0.4, 0.5], r: 0.05 };
    }
  }
}

export async function makePBR(kind: Kind, size: number, aniso: number, normalStrength = 3): Promise<PBRSet> {
  const hs = new Float32Array(size * size);
  const alb = new Uint8Array(size * size * 4);
  const nrm = new Uint8Array(size * size * 4);
  const rough = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const p = pixel(kind, x / size, v);
      const k = y * size + x;
      hs[k] = p.h; rough[k] = p.r;
      alb[k * 4] = clamp(p.c[0]) * 255; alb[k * 4 + 1] = clamp(p.c[1]) * 255; alb[k * 4 + 2] = clamp(p.c[2]) * 255;
      alb[k * 4 + 3] = clamp(p.h) * 255;
    }
    if (y % 128 === 127) await tick();
  }
  const S = normalStrength * (size / 256);
  for (let y = 0; y < size; y++) {
    const y0 = ((y - 1 + size) % size) * size, y1 = ((y + 1) % size) * size;
    for (let x = 0; x < size; x++) {
      const x0 = (x - 1 + size) % size, x1 = (x + 1) % size;
      const dx = (hs[y * size + x1] - hs[y * size + x0]) * S;
      const dy = (hs[y1 + x] - hs[y0 + x]) * S;
      const l = Math.hypot(dx, dy, 1);
      const k = (y * size + x) * 4;
      nrm[k] = (-dx / l * 0.5 + 0.5) * 255; nrm[k + 1] = (-dy / l * 0.5 + 0.5) * 255; nrm[k + 2] = (1 / l * 0.5 + 0.5) * 255;
      nrm[k + 3] = clamp(rough[y * size + x]) * 255;
    }
    if (y % 128 === 127) await tick();
  }
  const mk = (data: Uint8Array, srgb: boolean) => {
    const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = aniso;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return { albedo: mk(alb, true), normal: mk(nrm, false) };
}

/** tileable greyscale noise texture used for puddle masks / water detail (R: low freq, G: mid, B: high) */
export function makeNoiseTexture(size = 256) {
  const d = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, k = (y * size + x) * 4;
    d[k] = fbmT(u, v, 4, 5) * 255; d[k + 1] = fbmT(u + 0.31, v + 0.17, 12, 4) * 255; d[k + 2] = fbmT(u, v, 40, 3) * 255; d[k + 3] = 255;
  }
  const t = new THREE.DataTexture(d, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

export interface TextureBank {
  terrain: PBRSet[]; // grass, rock, sand, dirt
  bark: PBRSet; tiles: PBRSet; plaster: PBRSet; planks: PBRSet; stone: PBRSet; water: PBRSet;
  noise: THREE.DataTexture;
}

export async function makeTextureBank(res: number, aniso: number, progress?: (p: number) => void): Promise<TextureBank> {
  const terrain: PBRSet[] = [];
  const kinds: Kind[] = ['grass', 'rock', 'sand', 'dirt'];
  let done = 0; const total = 11;
  const step = () => { done++; progress?.(done / total); };
  for (const k of kinds) { terrain.push(await makePBR(k, res, aniso, k === 'sand' ? 2 : 3)); step(); await tick(); }
  const pr = Math.max(256, res >> 1);
  const bark = await makePBR('bark', pr, aniso, 4); step();
  const tiles = await makePBR('tiles', pr, aniso, 5); step();
  const plaster = await makePBR('plaster', pr, aniso, 2); step();
  const planks = await makePBR('planks', pr, aniso, 4); step();
  const stone = await makePBR('stone', pr, aniso, 4); step();
  const water = await makePBR('water', 512, aniso, 5); step();
  const noise = makeNoiseTexture(256); step();
  return { terrain, bark, tiles, plaster, planks, stone, water, noise };
}
