// Deterministic noise helpers (value noise based, tileable variants for textures)
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export function smoothstep(e0: number, e1: number, x: number) {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let SEED = 1337;
export function setSeed(s: number) { SEED = s | 0; }

export function h2(ix: number, iy: number) {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(SEED, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function vnoise(x: number, y: number) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = h2(ix, iy), b = h2(ix + 1, iy), c = h2(ix, iy + 1), d = h2(ix + 1, iy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm(x: number, y: number, oct = 5, lac = 2, gain = 0.5) {
  let s = 0, a = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += a * vnoise(x * f, y * f); n += a; a *= gain; f *= lac; }
  return s / n;
}

export function ridged(x: number, y: number, oct = 5) {
  let s = 0, a = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) {
    const v = 1 - Math.abs(vnoise(x * f, y * f) * 2 - 1);
    s += a * v * v; n += a; a *= 0.5; f *= 2.03;
  }
  return s / n;
}

// ---- tileable (periodic) noise for textures
function h2p(ix: number, iy: number, p: number) {
  return h2(((ix % p) + p) % p, ((iy % p) + p) % p);
}
export function vnoiseT(x: number, y: number, p: number) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = h2p(ix, iy, p), b = h2p(ix + 1, iy, p), c = h2p(ix, iy + 1, p), d = h2p(ix + 1, iy + 1, p);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** tileable fbm; (x,y) in [0,1) tile space, base frequency `freq` lattice cells per tile */
export function fbmT(x: number, y: number, freq: number, oct = 5, gain = 0.5) {
  let s = 0, a = 0.5, n = 0, f = freq;
  for (let i = 0; i < oct; i++) { s += a * vnoiseT(x * f, y * f, f); n += a; a *= gain; f *= 2; }
  return s / n;
}
export function ridgedT(x: number, y: number, freq: number, oct = 5) {
  let s = 0, a = 0.5, n = 0, f = freq;
  for (let i = 0; i < oct; i++) {
    const v = 1 - Math.abs(vnoiseT(x * f, y * f, f) * 2 - 1);
    s += a * v * v; n += a; a *= 0.5; f *= 2;
  }
  return s / n;
}
