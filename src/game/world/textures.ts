/**
 * Prozedurale, kachelbare PBR-Texturen (keine externen Assets).
 * albedo: RGB Farbe, A Hoehe (Parallax/Blending)
 * normal: RGB Tangentennormale, A Rauheit
 */
import * as THREE from "three/webgpu";
import { clamp, fbm, lerp, smooth, vnoise } from "./noise";

export interface PbrTex {
  albedo: THREE.DataTexture;
  normal: THREE.DataTexture;
}
type RGB = [number, number, number];
interface Spec {
  /** u,v in 0..1 -> Hoehe 0..1 */
  height: (u: number, v: number) => number;
  color: (h: number, u: number, v: number) => RGB;
  rough: (h: number, u: number, v: number) => number;
  bump: number;
}

const mix3 = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const P = (u: number, v: number, f: number, o = 4) => fbm(u * f, v * f, o, f);

/** Kachelbares Zellrauschen fuer Kies/Pflaster. */
function cells(u: number, v: number, n: number) {
  const x = u * n;
  const y = v * n;
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  let d1 = 9,
    d2 = 9;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const cx = (((xi + i) % n) + n) % n;
      const cy = (((yi + j) % n) + n) % n;
      const px = xi + i + vnoise(cx * 7.31 + 0.5, cy * 3.17 + 0.5);
      const py = yi + j + vnoise(cx * 2.77 + 9.5, cy * 5.53 + 4.5);
      const d = Math.hypot(x - px, y - py);
      if (d < d1) {
        d2 = d1;
        d1 = d;
      } else if (d < d2) d2 = d;
    }
  return d2 - d1;
}

const SPECS: Record<string, Spec> = {
  grass: {
    height: (u, v) => P(u, v, 8) * 0.45 + P(u + P(u, v, 16, 2) * 0.05, v, 64, 3) * 0.55,
    color: (h, u, v) => mix3(mix3([58, 120, 38], [128, 190, 52], smooth(0.3, 0.7, h)), [170, 200, 70], smooth(0.62, 0.8, P(u, v, 4)) * 0.6),
    rough: (h) => 0.92 - h * 0.15,
    bump: 2.2,
  },
  rock: {
    height: (u, v) => clamp(P(u, v, 6, 5) * 0.7 + smooth(0, 0.35, cells(u + P(u, v, 8) * 0.12, v, 7)) * 0.35),
    color: (h, u, v) => mix3(mix3([92, 88, 90], [176, 164, 150], h), [120, 130, 105], smooth(0.6, 0.75, P(u, v, 5)) * 0.5),
    rough: (h) => 0.85 - h * 0.25,
    bump: 5,
  },
  sand: {
    height: (u, v) => {
      const ripple = Math.sin((v * 14 + P(u, v, 4) * 2.2) * Math.PI * 2) * 0.5 + 0.5;
      return ripple * 0.35 + P(u, v, 128, 2) * 0.35 + P(u, v, 8) * 0.3;
    },
    color: (h, u, v) => mix3(mix3([205, 164, 104], [247, 216, 150], h), [255, 240, 205], vnoise(u * 256, v * 256, 256) > 0.82 ? 0.55 : 0),
    rough: (_h, u, v) => (vnoise(u * 256, v * 256, 256) > 0.85 ? 0.45 : 0.9),
    bump: 1.6,
  },
  snow: {
    height: (u, v) => P(u, v, 5, 5) * 0.8 + P(u, v, 96, 2) * 0.2,
    color: (h) => mix3([196, 214, 240], [252, 253, 255], h),
    rough: (_h, u, v) => (vnoise(u * 200, v * 200, 200) > 0.86 ? 0.2 : 0.65),
    bump: 1.5,
  },
  water: {
    height: (u, v) => P(u + P(u, v, 4) * 0.12, v, 8, 4),
    color: () => [255, 255, 255],
    rough: () => 0.05,
    bump: 2.4,
  },
  path: {
    height: (u, v) => {
      const c = smooth(0.02, 0.28, cells(u, v, 10));
      return clamp(c * 0.6 + P(u, v, 32, 3) * 0.4);
    },
    color: (h, u, v) => mix3([122, 90, 58], mix3([186, 152, 108], [206, 190, 162], P(u, v, 8)), smooth(0.25, 0.8, h)),
    rough: (h) => 0.95 - h * 0.25,
    bump: 3.5,
  },
};

function make(data: Uint8Array, size: number, srgb: boolean, aniso: number) {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = aniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function bake(spec: Spec, size: number, aniso: number): PbrTex {
  const hs = new Float32Array(size * size);
  const alb = new Uint8Array(size * size * 4);
  const nrm = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) hs[y * size + x] = spec.height(x / size, y / size);
  const scale = (spec.bump * size) / 256;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const k = y * size + x;
      const h = hs[k];
      const u = x / size;
      const v = y / size;
      const c = spec.color(h, u, v);
      alb[k * 4] = c[0];
      alb[k * 4 + 1] = c[1];
      alb[k * 4 + 2] = c[2];
      alb[k * 4 + 3] = clamp(h) * 255;
      const dx = (hs[y * size + ((x + 1) % size)] - hs[y * size + ((x - 1 + size) % size)]) * scale;
      const dy = (hs[((y + 1) % size) * size + x] - hs[((y - 1 + size) % size) * size + x]) * scale;
      const l = Math.hypot(dx, dy, 1);
      nrm[k * 4] = ((-dx / l) * 0.5 + 0.5) * 255;
      nrm[k * 4 + 1] = ((-dy / l) * 0.5 + 0.5) * 255;
      nrm[k * 4 + 2] = ((1 / l) * 0.5 + 0.5) * 255;
      nrm[k * 4 + 3] = clamp(spec.rough(h, u, v)) * 255;
    }
  }
  return { albedo: make(alb, size, true, aniso), normal: make(nrm, size, false, aniso) };
}

export type TextureSet = Record<"grass" | "rock" | "sand" | "snow" | "path" | "water", PbrTex>;

export async function bakeTextures(size: number, aniso: number, onProgress: (p: number) => void) {
  const out = {} as TextureSet;
  const keys = Object.keys(SPECS) as (keyof TextureSet)[];
  for (let i = 0; i < keys.length; i++) {
    onProgress(i / keys.length);
    await new Promise((r) => setTimeout(r, 0));
    out[keys[i]] = bake(SPECS[keys[i]], size, aniso);
  }
  return out;
}
