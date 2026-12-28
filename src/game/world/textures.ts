/** Prozedurale, kachelbare PBR-Texturen als Array-Texturen (Albedo+Höhe, Normal+Rauheit). */
import * as THREE from "three/webgpu";
import { clamp, fbm, hash2, lerp, smooth } from "../noise";

export const LAYER = { grass: 0, sand: 1, rock: 2, path: 3, snow: 4, ash: 5 } as const;

type Sample = { h: number; r: number; g: number; b: number; rough: number };

function worley(x: number, y: number, period: number, seed: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  let f1 = 9;
  let f2 = 9;
  let id = 0;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const cx = (((xi + i) % period) + period) % period;
      const cy = (((yi + j) % period) + period) % period;
      const dx = xi + i + hash2(cx, cy, seed) - x;
      const dy = yi + j + hash2(cx, cy, seed + 1) - y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < f1) {
        f2 = f1;
        f1 = d;
        id = hash2(cx, cy, seed + 2);
      } else if (d < f2) f2 = d;
    }
  return { f1, f2, id };
}

const mix3 = (a: number[], b: number[], t: number) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const out = (c: number[], h: number, rough: number): Sample => ({ r: c[0], g: c[1], b: c[2], h, rough });

const GENERATORS: ((u: number, v: number) => Sample)[] = [
  // Wiese
  (u, v) => {
    const clump = fbm(u * 8, v * 8, 3, 1, 8);
    const blade = fbm(u * 96 + clump * 3, v * 40, 2, 2, 96);
    const fine = fbm(u * 128, v * 128, 2, 3, 128);
    const h = clamp(clump * 0.45 + blade * 0.4 + fine * 0.15);
    let c = mix3([74, 150, 50], [150, 212, 72], clamp((h - 0.3) * 2));
    c = mix3(c, [178, 214, 72], smooth(0.68, 0.8, fbm(u * 5, v * 5, 3, 4, 5)));
    return out(c, h, 0.88 - blade * 0.15);
  },
  // Sand mit Windrippeln
  (u, v) => {
    const warp = fbm(u * 4, v * 4, 3, 11, 4);
    const ripple = Math.sin((v * 22 + warp * 3) * Math.PI * 2) * 0.5 + 0.5;
    const grain = fbm(u * 180, v * 180, 2, 12, 180);
    const h = ripple * 0.55 + grain * 0.3 + warp * 0.15;
    return out(mix3([214, 164, 94], [248, 213, 142], h), h, 0.92 - grain * 0.12);
  },
  // Fels mit Schichten
  (u, v) => {
    const n = fbm(u * 6, v * 6, 5, 21, 6);
    const ridge = 1 - Math.abs(fbm(u * 10, v * 10, 4, 22, 10) * 2 - 1);
    const strata = fbm(u * 2, v * 18, 2, 23, 18);
    const h = clamp(n * 0.6 + ridge * ridge * 0.4);
    let c = mix3([92, 88, 102], [178, 168, 160], h);
    c = mix3(c, [150, 128, 112], smooth(0.45, 0.75, strata));
    return out(c, h, 0.72 + (1 - ridge) * 0.2);
  },
  // Kopfsteinpflaster / Weg
  (u, v) => {
    const w = worley(u * 12, v * 12, 12, 31);
    const gap = smooth(0.02, 0.16, w.f2 - w.f1);
    const grain = fbm(u * 64, v * 64, 3, 32, 64);
    const h = clamp(gap * (0.65 + (1 - w.f1) * 0.25) + grain * 0.18);
    const stone = mix3([188, 160, 122], [226, 204, 164], w.id);
    const c = mix3([128, 100, 70], stone, gap).map((k) => k * (0.88 + grain * 0.24));
    return out(c, h, 0.95 - gap * 0.3);
  },
  // Schnee
  (u, v) => {
    const n = fbm(u * 5, v * 5, 4, 41, 5);
    const grain = fbm(u * 200, v * 200, 1, 42, 200);
    const h = n * 0.85 + grain * 0.15;
    return out(mix3([206, 222, 248], [250, 252, 255], h), h, grain > 0.82 ? 0.2 : 0.62);
  },
  // Vulkanasche mit Rissen
  (u, v) => {
    const w = worley(u * 7, v * 7, 7, 51);
    const crack = smooth(0.0, 0.14, w.f2 - w.f1);
    const n = fbm(u * 24, v * 24, 4, 52, 24);
    const h = clamp(crack * 0.6 + n * 0.4);
    return out(mix3([66, 52, 58], [156, 126, 118], n * crack), h, 0.82 + (1 - crack) * 0.1);
  },
];

export interface SurfaceTextures {
  albedo: THREE.DataArrayTexture;
  normal: THREE.DataArrayTexture;
}

export async function createSurfaceTextures(
  size: number,
  anisotropy: number,
  progress: (p: number) => void,
): Promise<SurfaceTextures> {
  const layers = GENERATORS.length;
  const albedo = new Uint8Array(size * size * 4 * layers);
  const normal = new Uint8Array(size * size * 4 * layers);
  const height = new Float32Array(size * size);

  for (let l = 0; l < layers; l++) {
    const gen = GENERATORS[l];
    const off = l * size * size * 4;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const s = gen(x / size, y / size);
        const i = off + (y * size + x) * 4;
        albedo[i] = s.r;
        albedo[i + 1] = s.g;
        albedo[i + 2] = s.b;
        albedo[i + 3] = s.h * 255;
        normal[i + 3] = s.rough * 255;
        height[y * size + x] = s.h;
      }
    }
    const strength = (size / 256) * 3.2 * (l === LAYER.snow ? 0.4 : 1);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = (height[y * size + ((x + 1) % size)] - height[y * size + ((x - 1 + size) % size)]) * strength;
        const dy = (height[((y + 1) % size) * size + x] - height[((y - 1 + size) % size) * size + x]) * strength;
        const len = Math.hypot(dx, dy, 1);
        const i = off + (y * size + x) * 4;
        normal[i] = (-dx / len) * 127.5 + 127.5;
        normal[i + 1] = (-dy / len) * 127.5 + 127.5;
        normal[i + 2] = (1 / len) * 127.5 + 127.5;
      }
    }
    progress((l + 1) / layers);
    await new Promise((r) => setTimeout(r, 0));
  }

  const make = (data: Uint8Array, srgb: boolean) => {
    const t = new THREE.DataArrayTexture(data, size, size, layers);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = anisotropy;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return { albedo: make(albedo, true), normal: make(normal, false) };
}
