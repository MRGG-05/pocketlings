import {
  CanvasTexture,
  DataArrayTexture,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RGBAFormat,
  RepeatWrapping,
  SRGBColorSpace,
  Texture,
  UnsignedByteType,
} from "three/webgpu";
import { clamp, mulberry32, smoothstep, valueNoiseTile, worleyTile } from "./noise";

/** Terrain texture layer indices. */
export const LAYER = {
  grass: 0,
  forest: 1,
  dirt: 2,
  cobble: 3,
  sand: 4,
  canyon: 5,
  basalt: 6,
  snow: 7,
  cliff: 8,
} as const;
const LAYERS = 9;

const nextFrame = () => new Promise<void>((r) => setTimeout(r, 0));

type RGB = [number, number, number];
const mixRGB = (a: RGB, b: RGB, t: number, out: RGB) => {
  const k = clamp(t, 0, 1);
  out[0] = a[0] + (b[0] - a[0]) * k;
  out[1] = a[1] + (b[1] - a[1]) * k;
  out[2] = a[2] + (b[2] - a[2]) * k;
  return out;
};

interface Sample {
  color: RGB;
  height: number;
  rough: number;
}

export interface TerrainTextures {
  albedo: DataArrayTexture;
  normal: DataArrayTexture;
}

function normalsFromHeight(height: Float32Array, size: number, strength: number) {
  const out = new Float32Array(size * size * 2);
  for (let y = 0; y < size; y++) {
    const ym = ((y - 1 + size) % size) * size;
    const yp = ((y + 1) % size) * size;
    const yc = y * size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx =
        height[ym + xp] + 2 * height[yc + xp] + height[yp + xp] - height[ym + xm] - 2 * height[yc + xm] - height[yp + xm];
      const dy =
        height[yp + xm] + 2 * height[yp + x] + height[yp + xp] - height[ym + xm] - 2 * height[ym + x] - height[ym + xp];
      const nx = -dx * strength;
      const ny = -dy * strength;
      const l = Math.hypot(nx, ny, 1);
      out[(yc + x) * 2] = nx / l;
      out[(yc + x) * 2 + 1] = ny / l;
    }
  }
  return out;
}

function arrayTexture(data: Uint8Array<ArrayBuffer>, size: number, srgb: boolean, anisotropy: number) {
  const tex = new DataArrayTexture(data, size, size, LAYERS);
  tex.format = RGBAFormat;
  tex.type = UnsignedByteType;
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = anisotropy;
  if (srgb) tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export async function createTerrainTextures(
  size: number,
  anisotropy: number,
  onProgress: (p: number) => void,
): Promise<TerrainTextures> {
  const s = size;
  const px = s * s;
  const n4 = valueNoiseTile(s, 4, 11);
  const n8 = valueNoiseTile(s, 8, 12);
  const n16 = valueNoiseTile(s, 16, 13);
  const n32 = valueNoiseTile(s, 32, 14);
  const n64 = valueNoiseTile(s, 64, 15);
  const n128 = valueNoiseTile(s, 128, 16);
  onProgress(0.1);
  await nextFrame();
  const wA = worleyTile(s, 7, 21);
  const wB = worleyTile(s, 19, 22);
  onProgress(0.2);
  await nextFrame();

  const fbmAt = (p: number) => n4[p] * 0.42 + n8[p] * 0.26 + n16[p] * 0.16 + n32[p] * 0.1 + n64[p] * 0.06;
  const at = (field: Float32Array, x: number, y: number) =>
    field[((((y % s) + s) % s) | 0) * s + ((((x % s) + s) % s) | 0)];

  const albedo = new Uint8Array(px * 4 * LAYERS);
  const normal = new Uint8Array(px * 4 * LAYERS);
  const height = new Float32Array(px);
  const rough = new Float32Array(px);
  const c: RGB = [0, 0, 0];
  const c2: RGB = [0, 0, 0];

  const layers: { strength: number; fn: (p: number, x: number, y: number, o: Sample) => void }[] = [
    {
      // grass
      strength: 1.7,
      fn: (p, x, y, o) => {
        const f = fbmAt(p);
        const wob = n8[p] * s * 0.03 + n32[p] * s * 0.008;
        const blade = at(n128, x * 3 + wob, y * 0.6 + n16[p] * 20);
        const blade2 = at(n64, x * 4 - wob, y * 1.1 + 37);
        mixRGB([74, 142, 40], [134, 200, 64], f * 1.5 - 0.3 + (blade - 0.5) * 0.9, o.color);
        if (blade2 > 0.72) mixRGB(o.color, [176, 216, 82], (blade2 - 0.72) * 2.4, o.color);
        if (blade < 0.28) mixRGB(o.color, [48, 104, 34], (0.28 - blade) * 2.2, o.color);
        o.height = blade * 0.55 + blade2 * 0.25 + f * 0.2;
        o.rough = 0.8 + n16[p] * 0.15;
      },
    },
    {
      // forest floor with leaf litter
      strength: 2.2,
      fn: (p, x, y, o) => {
        const f = fbmAt(p);
        mixRGB([50, 76, 30], [106, 92, 48], f * 1.8 - 0.4 + (n64[p] - 0.5) * 0.5, o.color);
        o.height = f * 0.4 + n64[p] * 0.2;
        const leaf = wB.f1[p];
        if (leaf < 0.48 && wB.id[p] > 0.45) {
          const pick = wB.id[p];
          const lc: RGB = pick > 0.82 ? [170, 110, 44] : pick > 0.66 ? [86, 122, 40] : [122, 92, 46];
          mixRGB(o.color, lc, smoothstep(0.48, 0.36, leaf) * (0.75 + n32[p] * 0.25), o.color);
          o.height += (0.48 - leaf) * 1.1;
        }
        if (at(n128, x * 2, y * 2) > 0.82) mixRGB(o.color, [96, 150, 52], 0.6, o.color);
        o.rough = 0.88;
      },
    },
    {
      // dirt path with pebbles
      strength: 2.4,
      fn: (p, _x, _y, o) => {
        const f = fbmAt(p);
        mixRGB([164, 120, 78], [204, 166, 114], f * 1.7 - 0.35 + (n128[p] - 0.5) * 0.35, o.color);
        o.height = f * 0.35 + n64[p] * 0.1;
        o.rough = 0.86;
        const d = wB.f1[p];
        if (d < 0.3 && wB.id[p] > 0.62) {
          const t = smoothstep(0.3, 0.2, d);
          mixRGB(o.color, wB.id[p] > 0.8 ? [190, 178, 160] : [140, 118, 96], t, o.color);
          o.height += t * (0.45 - d);
          o.rough = 0.66;
        }
      },
    },
    {
      // cobblestone
      strength: 3.2,
      fn: (p, _x, _y, o) => {
        const edge = wA.f2[p] - wA.f1[p];
        const stone = smoothstep(0.05, 0.16, edge + (n32[p] - 0.5) * 0.06);
        const id = wA.id[p];
        mixRGB([156, 146, 134], [208, 194, 170], id, c2);
        if (id > 0.75) mixRGB(c2, [184, 154, 134], 0.6, c2);
        mixRGB(c2, [128, 118, 108], (n64[p] - 0.5) * 0.9 + (n16[p] - 0.5) * 0.5, c2);
        mixRGB([96, 86, 70], c2, stone, o.color);
        if (stone < 0.5 && n8[p] > 0.6) mixRGB(o.color, [86, 122, 52], (n8[p] - 0.6) * 2.5, o.color);
        o.height = stone * (0.68 + 0.24 * clamp(edge * 1.6, 0, 1)) + n64[p] * 0.08;
        o.rough = stone > 0.5 ? 0.55 + n32[p] * 0.2 : 0.95;
      },
    },
    {
      // rippled sand
      strength: 1.6,
      fn: (p, _x, y, o) => {
        const f = fbmAt(p);
        const ripple = Math.sin((y / s) * Math.PI * 2 * 13 + n8[p] * 7 + n4[p] * 6);
        mixRGB([222, 182, 118], [248, 218, 156], f * 1.6 - 0.3 + ripple * 0.14 + (n128[p] - 0.5) * 0.45, o.color);
        o.height = 0.45 + ripple * 0.26 + n128[p] * 0.16 + f * 0.1;
        o.rough = 0.78 + n64[p] * 0.14;
      },
    },
    {
      // layered red canyon rock
      strength: 2.6,
      fn: (p, x0, y, o) => {
        const v = y / s + (n8[p] - 0.5) * 0.045 + (n32[p] - 0.5) * 0.012;
        const band = Math.sin(v * Math.PI * 2 * 6) * 0.6 + Math.sin(v * Math.PI * 2 * 15) * 0.4;
        mixRGB([170, 76, 44], [224, 136, 80], band * 0.55 + 0.5, o.color);
        if (Math.sin(v * Math.PI * 2 * 9 + 1.3) > 0.82) mixRGB(o.color, [236, 180, 128], 0.7, o.color);
        // Schmale, unterbrochene senkrechte Klüfte statt eines Wabenmusters.
        const joint = at(wA.f2, x0 * 3 + n16[p] * 40, y) - at(wA.f1, x0 * 3 + n16[p] * 40, y);
        const crack = smoothstep(0.06, 0.01, joint + (n64[p] - 0.5) * 0.05) * smoothstep(0.5, 0.68, n8[p]);
        mixRGB(o.color, [110, 48, 32], crack * 0.45 + (n64[p] - 0.5) * 0.4, o.color);
        o.height = 0.35 + band * 0.22 + fbmAt(p) * 0.45 - crack * 0.3;
        o.rough = 0.84;
      },
    },
    {
      // dark volcanic basalt
      strength: 3,
      fn: (p, _x, _y, o) => {
        const edge = wB.f2[p] - wB.f1[p];
        const crack = smoothstep(0.1, 0.01, edge + (n64[p] - 0.5) * 0.08);
        mixRGB([48, 42, 42], [88, 74, 68], fbmAt(p) * 1.6 - 0.3 + wB.id[p] * 0.3, o.color);
        mixRGB(o.color, [22, 16, 16], crack, o.color);
        if (crack > 0.55 && n8[p] > 0.68) mixRGB(o.color, [190, 70, 24], (n8[p] - 0.68) * 2.4, o.color);
        if (n128[p] > 0.84) mixRGB(o.color, [120, 96, 88], 0.5, o.color);
        o.height = (1 - crack) * 0.55 + n32[p] * 0.25 + wB.id[p] * 0.2;
        o.rough = 0.62 + n16[p] * 0.25;
      },
    },
    {
      // snow
      strength: 1.1,
      fn: (p, _x, _y, o) => {
        const f = fbmAt(p);
        mixRGB([214, 228, 246], [250, 252, 255], f * 1.7 - 0.3, o.color);
        const sparkle = n128[p] > 0.85;
        if (sparkle) mixRGB(o.color, [255, 255, 255], 0.8, o.color);
        o.height = f * 0.8 + n64[p] * 0.2;
        o.rough = sparkle ? 0.18 : 0.55 + n32[p] * 0.15;
      },
    },
    {
      // grey cliff rock
      strength: 3.1,
      fn: (p, x0, y, o) => {
        const f = fbmAt(p);
        const strata = at(n16, n8[p] * s * 0.2, y * 3 + n32[p] * 30);
        mixRGB([110, 104, 98], [170, 158, 140], f * 1.2 - 0.2 + (strata - 0.5) * 0.7, o.color);
        const joint = at(wA.f2, x0 * 2 + n16[p] * 30, y) - at(wA.f1, x0 * 2 + n16[p] * 30, y);
        const crack = smoothstep(0.07, 0.01, joint + (n32[p] - 0.5) * 0.09) * smoothstep(0.42, 0.62, n8[p]);
        mixRGB(o.color, [66, 60, 58], crack * 0.6, o.color);
        if (n8[p] > 0.64 && n64[p] > 0.5) mixRGB(o.color, [118, 136, 82], (n8[p] - 0.64) * 2.2, o.color);
        o.height = f * 0.45 + wA.f1[p] * 0.25 + strata * 0.3 - crack * 0.35;
        o.rough = 0.8 + n16[p] * 0.12;
      },
    },
  ];

  const sample: Sample = { color: c, height: 0, rough: 0.8 };
  for (let l = 0; l < layers.length; l++) {
    const { fn, strength } = layers[l];
    const base = l * px * 4;
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const p = y * s + x;
        fn(p, x, y, sample);
        height[p] = clamp(sample.height, 0, 1);
        rough[p] = clamp(sample.rough, 0.05, 1);
        const o = base + p * 4;
        albedo[o] = sample.color[0];
        albedo[o + 1] = sample.color[1];
        albedo[o + 2] = sample.color[2];
        albedo[o + 3] = height[p] * 255;
      }
    }
    const normals = normalsFromHeight(height, s, strength * (s / 1024) * 1.1);
    for (let p = 0; p < px; p++) {
      const o = base + p * 4;
      normal[o] = normals[p * 2] * 127.5 + 127.5;
      normal[o + 1] = normals[p * 2 + 1] * 127.5 + 127.5;
      normal[o + 2] = rough[p] * 255;
      normal[o + 3] = (0.62 + 0.38 * smoothstep(0.05, 0.7, height[p])) * 255;
    }
    onProgress(0.2 + ((l + 1) / LAYERS) * 0.8);
    await nextFrame();
  }

  return {
    albedo: arrayTexture(albedo, s, true, anisotropy),
    normal: arrayTexture(normal, s, false, anisotropy),
  };
}

function dataTexture(data: Uint8Array<ArrayBuffer>, size: number, anisotropy: number) {
  const tex = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType);
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export interface DetailTextures {
  macro: DataTexture;
  waterNormal: DataTexture;
  clouds: DataTexture;
}

export function createDetailTextures(anisotropy: number): DetailTextures {
  const s = 512;
  const fbmTile = (periods: number[], seed: number) => {
    const out = new Float32Array(s * s);
    let amp = 0.5;
    let norm = 0;
    periods.forEach((p, i) => {
      const n = valueNoiseTile(s, p, seed + i * 7);
      for (let k = 0; k < out.length; k++) out[k] += n[k] * amp;
      norm += amp;
      amp *= 0.55;
    });
    for (let k = 0; k < out.length; k++) out[k] /= norm;
    return out;
  };

  const a = fbmTile([4, 8, 16, 32, 64], 101);
  const b = fbmTile([6, 12, 24, 48, 96], 202);
  const c = fbmTile([3, 6, 12, 48], 303);
  const w = worleyTile(s, 9, 404);
  const w2 = worleyTile(s, 21, 405);
  const contrast = (v: number) => clamp((v - 0.5) * 1.9 + 0.5, 0, 1);

  const macro = new Uint8Array(s * s * 4);
  const clouds = new Uint8Array(s * s * 4);
  for (let p = 0; p < s * s; p++) {
    macro[p * 4] = contrast(a[p]) * 255;
    macro[p * 4 + 1] = contrast(b[p]) * 255;
    macro[p * 4 + 2] = contrast(c[p]) * 255;
    macro[p * 4 + 3] = clamp(w2.f1[p], 0, 1) * 255;
    const puff = 1 - clamp(w.f1[p] * 1.05, 0, 1);
    const puff2 = 1 - clamp(w2.f1[p] * 1.05, 0, 1);
    clouds[p * 4] = clamp(contrast(a[p]) * 0.62 + puff * 0.3 + puff2 * 0.14, 0, 1) * 255;
    clouds[p * 4 + 1] = clamp(contrast(b[p]) * 0.7 + puff2 * 0.35, 0, 1) * 255;
    clouds[p * 4 + 2] = contrast(c[p]) * 255;
    clouds[p * 4 + 3] = 255;
  }

  const water = fbmTile([8, 16, 32, 64], 505);
  const normals = normalsFromHeight(water, s, 5);
  const waterData = new Uint8Array(s * s * 4);
  for (let p = 0; p < s * s; p++) {
    waterData[p * 4] = normals[p * 2] * 127.5 + 127.5;
    waterData[p * 4 + 1] = normals[p * 2 + 1] * 127.5 + 127.5;
    waterData[p * 4 + 2] = 255;
    waterData[p * 4 + 3] = water[p] * 255;
  }

  return {
    macro: dataTexture(macro, s, anisotropy),
    waterNormal: dataTexture(waterData, s, anisotropy),
    clouds: dataTexture(clouds, s, anisotropy),
  };
}

// ---------------------------------------------------------------------------
// Canvas textures for buildings and foliage
// ---------------------------------------------------------------------------

function canvas(size: number) {
  const el = document.createElement("canvas");
  el.width = el.height = size;
  return [el, el.getContext("2d", { willReadFrequently: true })!] as const;
}

function canvasTexture(el: HTMLCanvasElement, srgb: boolean, anisotropy: number): Texture {
  const tex = new CanvasTexture(el);
  tex.wrapS = RepeatWrapping;
  tex.wrapT = RepeatWrapping;
  tex.anisotropy = anisotropy;
  if (srgb) tex.colorSpace = SRGBColorSpace;
  return tex;
}

function normalCanvas(src: HTMLCanvasElement, strength: number, anisotropy: number) {
  const size = src.width;
  const data = src.getContext("2d")!.getImageData(0, 0, size, size).data;
  const height = new Float32Array(size * size);
  for (let p = 0; p < size * size; p++) height[p] = (data[p * 4] * 0.4 + data[p * 4 + 1] * 0.5 + data[p * 4 + 2] * 0.1) / 255;
  const n = normalsFromHeight(height, size, strength);
  const [el, ctx] = canvas(size);
  const img = ctx.createImageData(size, size);
  for (let p = 0; p < size * size; p++) {
    img.data[p * 4] = n[p * 2] * 127.5 + 127.5;
    // Canvas textures are flipped vertically on upload, so invert the green channel.
    img.data[p * 4 + 1] = -n[p * 2 + 1] * 127.5 + 127.5;
    img.data[p * 4 + 2] = 255;
    img.data[p * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvasTexture(el, false, anisotropy);
}

function speckle(ctx: CanvasRenderingContext2D, size: number, count: number, rnd: () => number, alpha: number) {
  for (let i = 0; i < count; i++) {
    const v = rnd() > 0.5 ? 255 : 40;
    ctx.fillStyle = `rgba(${v},${v},${v},${alpha * rnd()})`;
    const r = 1 + rnd() * 3;
    ctx.fillRect(rnd() * size, rnd() * size, r, r);
  }
}

export interface Surface {
  map: Texture;
  normalMap: Texture;
}

export interface PropTextures {
  plaster: Surface;
  wood: Surface;
  roof: Surface;
  brick: Surface;
  bark: Surface;
  leafBroad: Texture;
  leafBlossom: Texture;
  leafMaple: Texture;
  leafPine: Texture;
  leafBamboo: Texture;
}

export function createPropTextures(anisotropy: number): PropTextures {
  const rnd = mulberry32(77);
  const surface = (size: number, strength: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void): Surface => {
    const [el, ctx] = canvas(size);
    draw(ctx, size);
    return { map: canvasTexture(el, true, anisotropy), normalMap: normalCanvas(el, strength, anisotropy) };
  };

  const plaster = surface(512, 0.9, (ctx, s) => {
    ctx.fillStyle = "#f4ead6";
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 260; i++) {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, rnd() > 0.5 ? "rgba(255,255,255,0.2)" : "rgba(190,165,130,0.16)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.save();
      ctx.translate(rnd() * s, rnd() * s);
      ctx.scale(10 + rnd() * 40, 10 + rnd() * 30);
      ctx.fillStyle = g;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }
    speckle(ctx, s, 5000, rnd, 0.14);
  });

  const wood = surface(512, 2, (ctx, s) => {
    const planks = 6;
    for (let i = 0; i < planks; i++) {
      const y = (i * s) / planks;
      const l = 40 + rnd() * 9;
      ctx.fillStyle = `hsl(26 48% ${l}%)`;
      ctx.fillRect(0, y, s, s / planks);
      for (let g = 0; g < 26; g++) {
        ctx.strokeStyle = `hsla(22 50% ${l - 12 + rnd() * 20}% / 0.55)`;
        ctx.lineWidth = 1 + rnd() * 2;
        ctx.beginPath();
        const gy = y + rnd() * (s / planks);
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(s * 0.33, gy + rnd() * 10 - 5, s * 0.66, gy + rnd() * 10 - 5, s, gy);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(45,25,12,0.85)";
      ctx.fillRect(0, y, s, 4);
      ctx.fillRect(rnd() * s, y, 4, s / planks);
    }
    speckle(ctx, s, 1800, rnd, 0.12);
  });

  const roof = surface(512, 2.8, (ctx, s) => {
    const rows = 8;
    const cols = 10;
    ctx.fillStyle = "#777";
    ctx.fillRect(0, 0, s, s);
    for (let r = rows; r >= -1; r--) {
      const y = (r * s) / rows;
      for (let c = -1; c <= cols; c++) {
        const x = ((c + (r % 2 ? 0.5 : 0)) * s) / cols;
        const w = s / cols;
        const h = (s / rows) * 1.35;
        const v = 200 + rnd() * 50;
        const g = ctx.createLinearGradient(x, 0, x + w, 0);
        g.addColorStop(0, `rgb(${v * 0.55},${v * 0.55},${v * 0.55})`);
        g.addColorStop(0.45, `rgb(${v},${v},${v})`);
        g.addColorStop(1, `rgb(${v * 0.6},${v * 0.6},${v * 0.6})`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x + 2, y);
        ctx.lineTo(x + 2, y + h - w * 0.4);
        ctx.quadraticCurveTo(x + w / 2, y + h + w * 0.12, x + w - 2, y + h - w * 0.4);
        ctx.lineTo(x + w - 2, y);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "rgba(30,30,30,0.6)";
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }
    speckle(ctx, s, 2500, rnd, 0.14);
  });

  const brick = surface(512, 2.6, (ctx, s) => {
    ctx.fillStyle = "#8d857a";
    ctx.fillRect(0, 0, s, s);
    const rows = 8;
    for (let r = 0; r < rows; r++) {
      let x = r % 2 ? -40 : 0;
      while (x < s) {
        const w = 80 + rnd() * 50;
        const l = 62 + rnd() * 16;
        ctx.fillStyle = `hsl(36 ${10 + rnd() * 10}% ${l}%)`;
        ctx.beginPath();
        ctx.roundRect(x + 4, (r * s) / rows + 4, w - 8, s / rows - 8, 12);
        ctx.fill();
        x += w;
      }
    }
    speckle(ctx, s, 5000, rnd, 0.2);
  });

  const bark = surface(256, 3.4, (ctx, s) => {
    ctx.fillStyle = "#7a5338";
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 170; i++) {
      ctx.strokeStyle = rnd() > 0.5 ? "rgba(46,28,18,0.75)" : "rgba(172,130,94,0.5)";
      ctx.lineWidth = 1 + rnd() * 5;
      const x = rnd() * s;
      const y = rnd() * s;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + rnd() * 12 - 6, y + 25, x + rnd() * 10 - 5, y + 30 + rnd() * 60);
      ctx.stroke();
    }
    speckle(ctx, s, 900, rnd, 0.2);
  });

  const leafTexture = (draw: (ctx: CanvasRenderingContext2D, s: number) => void) => {
    const [el, ctx] = canvas(256);
    draw(ctx, 256);
    const tex = canvasTexture(el, true, anisotropy);
    return tex;
  };

  const leaf = (ctx: CanvasRenderingContext2D, x: number, y: number, len: number, wid: number, rot: number, shade: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.beginPath();
    ctx.moveTo(-len / 2, 0);
    ctx.quadraticCurveTo(0, -wid, len / 2, 0);
    ctx.quadraticCurveTo(0, wid, -len / 2, 0);
    ctx.fill();
    ctx.strokeStyle = `rgba(90,90,90,0.55)`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-len / 2, 0);
    ctx.lineTo(len / 2, 0);
    ctx.stroke();
    ctx.restore();
  };

  // Leaf clusters are drawn in grey tones so that materials can tint them per season.
  const scatter = (s: number, count: number, fn: (x: number, y: number) => void) => {
    for (let i = 0; i < count; i++) {
      const a = rnd() * Math.PI * 2;
      const r = Math.sqrt(rnd()) * s * 0.38;
      fn(s / 2 + Math.cos(a) * r, s / 2 + Math.sin(a) * r);
    }
  };

  const leafBroad = leafTexture((ctx, s) => {
    scatter(s, 70, (x, y) => leaf(ctx, x, y, 46 + rnd() * 18, 18, rnd() * 7, 178 + rnd() * 77));
  });
  const leafBlossom = leafTexture((ctx, s) => {
    scatter(s, 62, (x, y) => {
      const shade = 215 + rnd() * 40;
      const r = 11 + rnd() * 7;
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2 + x;
        ctx.beginPath();
        ctx.ellipse(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7, r * 0.72, r * 0.52, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "rgb(170,170,170)";
      ctx.beginPath();
      ctx.arc(x, y, r * 0.3, 0, Math.PI * 2);
      ctx.fill();
    });
  });
  const leafMaple = leafTexture((ctx, s) => {
    scatter(s, 55, (x, y) => {
      const shade = 180 + rnd() * 75;
      const rot = rnd() * 7;
      for (let p = 0; p < 5; p++) leaf(ctx, x + Math.cos(rot + p * 1.25) * 11, y + Math.sin(rot + p * 1.25) * 11, 30, 8, rot + p * 1.25, shade);
    });
  });
  const leafPine = leafTexture((ctx, s) => {
    scatter(s, 260, (x, y) => {
      const shade = 150 + rnd() * 105;
      ctx.strokeStyle = `rgb(${shade},${shade},${shade})`;
      ctx.lineWidth = 3.4;
      const a = Math.PI / 2 + (x - s / 2) / s + (rnd() - 0.5) * 1.3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * 30, y + Math.sin(a) * 30);
      ctx.stroke();
    });
  });
  const leafBamboo = leafTexture((ctx, s) => {
    scatter(s, 34, (x, y) => leaf(ctx, x, y, 86 + rnd() * 30, 13, Math.PI / 2 + (rnd() - 0.5) * 1.6, 175 + rnd() * 80));
  });

  return { plaster, wood, roof, brick, bark, leafBroad, leafBlossom, leafMaple, leafPine, leafBamboo };
}
