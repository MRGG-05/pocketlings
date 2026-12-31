export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (e0: number, e1: number, x: number) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

const perm = new Uint8Array(512);
{
  const rnd = mulberry32(1337);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
}

const grad = [1, 1, -1, 1, 1, -1, -1, -1, 1, 0, -1, 0, 0, 1, 0, -1];
const F2 = 0.5 * (Math.sqrt(3) - 1);
const G2 = (3 - Math.sqrt(3)) / 6;

export function simplex2(x: number, y: number): number {
  const s = (x + y) * F2;
  const i = Math.floor(x + s);
  const j = Math.floor(y + s);
  const t = (i + j) * G2;
  const x0 = x - i + t;
  const y0 = y - j + t;
  const i1 = x0 > y0 ? 1 : 0;
  const j1 = 1 - i1;
  const x1 = x0 - i1 + G2;
  const y1 = y0 - j1 + G2;
  const x2 = x0 - 1 + 2 * G2;
  const y2 = y0 - 1 + 2 * G2;
  const ii = i & 255;
  const jj = j & 255;
  let n = 0;
  let t0 = 0.5 - x0 * x0 - y0 * y0;
  if (t0 > 0) {
    const g = (perm[ii + perm[jj]] & 7) * 2;
    t0 *= t0;
    n += t0 * t0 * (grad[g] * x0 + grad[g + 1] * y0);
  }
  let t1 = 0.5 - x1 * x1 - y1 * y1;
  if (t1 > 0) {
    const g = (perm[ii + i1 + perm[jj + j1]] & 7) * 2;
    t1 *= t1;
    n += t1 * t1 * (grad[g] * x1 + grad[g + 1] * y1);
  }
  let t2 = 0.5 - x2 * x2 - y2 * y2;
  if (t2 > 0) {
    const g = (perm[ii + 1 + perm[jj + 1]] & 7) * 2;
    t2 *= t2;
    n += t2 * t2 * (grad[g] * x2 + grad[g + 1] * y2);
  }
  return 70 * n;
}

export function fbm(x: number, y: number, octaves: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += simplex2(x, y) * amp;
    norm += amp;
    amp *= 0.5;
    x = x * 2.03 + 17.1;
    y = y * 2.03 - 9.3;
  }
  return sum / norm;
}

export function ridged(x: number, y: number, octaves: number): number {
  let sum = 0;
  let amp = 0.55;
  let norm = 0;
  let prev = 1;
  for (let o = 0; o < octaves; o++) {
    let n = 1 - Math.abs(simplex2(x, y));
    n *= n;
    sum += n * amp * prev;
    norm += amp;
    prev = clamp(n * 1.4, 0, 1);
    amp *= 0.5;
    x = x * 2.11 + 3.7;
    y = y * 2.11 + 1.9;
  }
  return clamp(sum / norm, 0, 1);
}

/** Tileable value noise in [0,1]; `period` lattice cells across the texture. */
export function valueNoiseTile(size: number, period: number, seed: number): Float32Array {
  const rnd = mulberry32(seed);
  const lattice = new Float32Array(period * period);
  for (let i = 0; i < lattice.length; i++) lattice[i] = rnd();
  const out = new Float32Array(size * size);
  const xi0 = new Int32Array(size);
  const xi1 = new Int32Array(size);
  const xf = new Float32Array(size);
  for (let x = 0; x < size; x++) {
    const u = (x * period) / size;
    const i = Math.floor(u);
    const f = u - i;
    xi0[x] = i % period;
    xi1[x] = (i + 1) % period;
    xf[x] = f * f * (3 - 2 * f);
  }
  for (let y = 0; y < size; y++) {
    const v = (y * period) / size;
    const j = Math.floor(v);
    let f = v - j;
    f = f * f * (3 - 2 * f);
    const r0 = (j % period) * period;
    const r1 = ((j + 1) % period) * period;
    for (let x = 0; x < size; x++) {
      const a = lattice[r0 + xi0[x]];
      const b = lattice[r0 + xi1[x]];
      const c = lattice[r1 + xi0[x]];
      const d = lattice[r1 + xi1[x]];
      const top = a + (b - a) * xf[x];
      const bottom = c + (d - c) * xf[x];
      out[y * size + x] = top + (bottom - top) * f;
    }
  }
  return out;
}

/** Tileable Worley noise: f1/f2 distances (in cell units) and a random id per cell. */
export function worleyTile(size: number, cells: number, seed: number) {
  const rnd = mulberry32(seed);
  const px = new Float32Array(cells * cells);
  const py = new Float32Array(cells * cells);
  const pid = new Float32Array(cells * cells);
  for (let i = 0; i < cells * cells; i++) {
    px[i] = 0.1 + rnd() * 0.8;
    py[i] = 0.1 + rnd() * 0.8;
    pid[i] = rnd();
  }
  const f1 = new Float32Array(size * size);
  const f2 = new Float32Array(size * size);
  const id = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = (y * cells) / size;
    const cy = Math.floor(v);
    for (let x = 0; x < size; x++) {
      const u = (x * cells) / size;
      const cx = Math.floor(u);
      let d1 = 99;
      let d2 = 99;
      let best = 0;
      for (let oy = -1; oy <= 1; oy++) {
        const gy = cy + oy;
        const wy = ((gy % cells) + cells) % cells;
        for (let ox = -1; ox <= 1; ox++) {
          const gx = cx + ox;
          const wx = ((gx % cells) + cells) % cells;
          const k = wy * cells + wx;
          const dx = gx + px[k] - u;
          const dy = gy + py[k] - v;
          const d = dx * dx + dy * dy;
          if (d < d1) {
            d2 = d1;
            d1 = d;
            best = pid[k];
          } else if (d < d2) d2 = d;
        }
      }
      const i = y * size + x;
      f1[i] = Math.sqrt(d1);
      f2[i] = Math.sqrt(d2);
      id[i] = best;
    }
  }
  return { f1, f2, id };
}
