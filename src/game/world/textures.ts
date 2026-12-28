/** Prozedurale, kachelbare PBR-Texturen (Albedo + Höhe im Alpha, Normalmap). */
import * as THREE from "three/webgpu";
import { tileNoise, clamp, mulberry32 } from "./noise";

export type TextureKind = "grass" | "sand" | "rock" | "dirt" | "wood" | "plaster" | "roof" | "brick";

export interface TextureSet {
  map: THREE.DataTexture;
  normal: THREE.DataTexture;
}

function heightAndTone(kind: TextureKind, u: number, v: number): [number, number] {
  const n = (p: number, s: number) => tileNoise(u * p, v * p, p, s);
  switch (kind) {
    case "grass": {
      const blade = tileNoise(u * 96, v * 24, 96, 3) * tileNoise(u * 24, v * 96, 96, 4);
      const h = n(8, 1) * 0.3 + n(32, 2) * 0.25 + blade * 0.7;
      return [h, 0.66 + h * 0.45 + (n(4, 5) - 0.5) * 0.25];
    }
    case "sand": {
      const ripple = Math.sin((v * 22 + n(4, 2) * 2.2) * Math.PI * 2) * 0.5 + 0.5;
      const h = ripple * 0.45 + n(128, 3) * 0.3 + n(16, 4) * 0.25;
      return [h, 0.83 + h * 0.22];
    }
    case "rock": {
      const ridge = 1 - Math.abs(n(6, 1) * 2 - 1);
      const crack = 1 - Math.abs(n(14, 2) * 2 - 1);
      const h = clamp(ridge * 0.55 + n(24, 3) * 0.3 + n(96, 4) * 0.15 - Math.pow(crack, 14) * 0.5);
      return [h, 0.6 + h * 0.55];
    }
    case "dirt": {
      const pebble = Math.max(0, n(28, 1) - 0.55) * 2.6;
      const h = clamp(pebble + n(8, 2) * 0.3 + n(96, 3) * 0.2);
      return [h, 0.75 + h * 0.3];
    }
    case "wood": {
      const plank = Math.floor(u * 6);
      const gap = Math.abs((u * 6) % 1 - 0.5) > 0.47 ? 0 : 1;
      const grain = tileNoise(u * 64, v * 6, 64, plank + 2);
      const h = gap * (0.6 + grain * 0.4);
      return [h, 0.55 + h * 0.45 + ((plank * 37) % 7) * 0.015];
    }
    case "plaster": {
      const h = n(16, 1) * 0.5 + n(64, 2) * 0.5;
      return [h, 0.9 + h * 0.14];
    }
    case "roof": {
      const row = Math.floor(v * 10);
      const fx = (u * 12 + (row % 2) * 0.5) % 1;
      const fy = (v * 10) % 1;
      const curve = Math.sin(fx * Math.PI);
      const h = clamp((1 - fy) * 0.6 + curve * 0.4);
      return [h, 0.6 + h * 0.45 + n(32, 3) * 0.08];
    }
    case "brick": {
      const row = Math.floor(v * 16);
      const fx = (u * 8 + (row % 2) * 0.5) % 1;
      const fy = (v * 16) % 1;
      const mortar = fx < 0.05 || fy < 0.1 ? 0 : 1;
      const h = mortar * (0.7 + n(64, 2) * 0.3);
      return [h, mortar ? 0.8 + n(16, 4) * 0.25 : 1.05];
    }
  }
}

function makeTexture(data: Uint8Array<ArrayBuffer>, size: number, srgb: boolean, aniso: number): THREE.DataTexture {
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

export function createTextureSet(kind: TextureKind, size: number, aniso: number, strength = 3): TextureSet {
  const heights = new Float32Array(size * size);
  const albedo = new Uint8Array(size * size * 4);
  const normal = new Uint8Array(size * size * 4);
  const rnd = mulberry32(kind.length * 991);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const [h, tone] = heightAndTone(kind, x / size, y / size);
      heights[i] = h;
      const c = clamp(tone * 0.86 + (rnd() - 0.5) * 0.05) * 255;
      albedo[i * 4] = c;
      albedo[i * 4 + 1] = c;
      albedo[i * 4 + 2] = c;
      albedo[i * 4 + 3] = clamp(h) * 255;
    }
  }
  const scale = strength * (size / 512);
  for (let y = 0; y < size; y++) {
    const up = ((y + 1) % size) * size, down = ((y - 1 + size) % size) * size, row = y * size;
    for (let x = 0; x < size; x++) {
      const dx = (heights[row + ((x + 1) % size)] - heights[row + ((x - 1 + size) % size)]) * scale;
      const dy = (heights[up + x] - heights[down + x]) * scale;
      const l = Math.hypot(dx, dy, 1);
      const i = (row + x) * 4;
      normal[i] = (-dx / l) * 127 + 128;
      normal[i + 1] = (-dy / l) * 127 + 128;
      normal[i + 2] = (1 / l) * 127 + 128;
      normal[i + 3] = 255;
    }
  }
  return { map: makeTexture(albedo, size, true, aniso), normal: makeTexture(normal, size, false, aniso) };
}

export function canvasTexture(size: number, draw: (c: CanvasRenderingContext2D, s: number) => void): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  draw(cv.getContext("2d")!, size);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
