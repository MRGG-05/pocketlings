// @ts-nocheck
// Chunked LOD terrain with PBR splat material (TSL): parallax, normal maps, wetness, puddles, snow, seasons.
import * as THREE from 'three/webgpu';
import {
  Fn, texture, uv, attribute, vec2, vec3, vec4, float, mix, uniform, smoothstep, positionWorld, normalMap,
  parallaxDirection, floor, fract, sin, dot, length, abs, time, clamp as tclamp,
} from 'three/tsl';
import { WorldMap, WORLD, HALF, Biome, SEA_Y } from './map';
import { fbm, smoothstep as sstep, clamp } from './noise';
import type { TextureBank } from './textures';

export const CS = 96; // chunk size (m)
const SEG = [64, 32, 16, 8];
const NCH = WORLD / CS;

export interface TerrainUniforms {
  wet: ReturnType<typeof uniform>; rain: ReturnType<typeof uniform>; snow: ReturnType<typeof uniform>;
  snowLine: ReturnType<typeof uniform>; frost: ReturnType<typeof uniform>; grass: ReturnType<typeof uniform>;
  parallax: ReturnType<typeof uniform>;
}

export function createTerrainUniforms(): TerrainUniforms {
  return {
    wet: uniform(0), rain: uniform(0), snow: uniform(0), snowLine: uniform(260), frost: uniform(0),
    grass: uniform(new THREE.Color(1, 1, 1)), parallax: uniform(0.14),
  };
}

const SC = [0.17, 0.085, 0.12, 0.16];

export function createTerrainMaterial(bank: TextureBank, U: TerrainUniforms) {
  const m = new THREE.MeshStandardNodeMaterial();
  const wuv = uv();
  const tint = attribute('tint', 'vec4');
  const splat = attribute('splat', 'vec4');
  const L = bank.terrain;

  const hs = L.map((l, i) => texture(l.albedo, wuv.mul(SC[i])).a);
  const hBlend = hs[0].mul(splat.x).add(hs[1].mul(splat.y)).add(hs[2].mul(splat.z)).add(hs[3].mul(splat.w));
  const pd = parallaxDirection;
  const off = pd.xy.div(pd.z.abs().max(0.35)).mul(hBlend.sub(0.5)).mul(U.parallax as unknown as ReturnType<typeof float>);
  const uvP = wuv.sub(off);

  const alb = L.map((l, i) => texture(l.albedo, uvP.mul(SC[i])));
  const nrm = L.map((l, i) => texture(l.normal, uvP.mul(SC[i])));
  const sp = [splat.x, splat.y, splat.z, splat.w];
  const w = alb.map((a, i) => sp[i].mul(a.a.mul(0.7).add(0.3)));
  const sum = w[0].add(w[1]).add(w[2]).add(w[3]).add(1e-4);
  const ww = w.map(x => x.div(sum));

  const rockSide = texture(L[1].albedo, vec2(positionWorld.x.add(positionWorld.z.mul(0.7)), positionWorld.y).mul(SC[1]));
  const rockRgb = mix(rockSide.rgb, alb[1].rgb, smoothstep(0.42, 0.82, tint.a));
  let albedo = alb[0].rgb.mul(U.grass as unknown as ReturnType<typeof vec3>).mul(ww[0])
    .add(rockRgb.mul(ww[1])).add(alb[2].rgb.mul(ww[2])).add(alb[3].rgb.mul(ww[3]));
  albedo = albedo.mul(tint.rgb);
  let nBlend = nrm[0].rgb.mul(ww[0]).add(nrm[1].rgb.mul(ww[1])).add(nrm[2].rgb.mul(ww[2])).add(nrm[3].rgb.mul(ww[3]));
  let rough = nrm[0].a.mul(ww[0]).add(nrm[1].a.mul(ww[1])).add(nrm[2].a.mul(ww[2])).add(nrm[3].a.mul(ww[3]));

  const flat = tint.a;
  const wp = positionWorld.xz;
  const nz = texture(bank.noise, wp.mul(0.011));
  const nz2 = texture(bank.noise, wp.mul(0.047).add(vec2(0.37, 0.11)));
  albedo = albedo.mul(mix(float(0.78), float(1.22), nz.g.mul(0.6).add(nz.r.mul(0.4))));
  const wet = U.wet as unknown as ReturnType<typeof float>;
  const rain = U.rain as unknown as ReturnType<typeof float>;
  // puddles collect in low-lying flat spots
  const pn = nz.r.mul(0.65).add(nz2.g.mul(0.35));
  const thr = float(0.88).sub(wet.mul(0.3));
  const puddle = smoothstep(thr, thr.add(0.05), pn).mul(smoothstep(0.88, 0.97, flat)).mul(smoothstep(0.35, 0.8, wet)).mul(float(1).sub(ww[2].mul(0.5)));

  const ripples = Fn(([p, t]: [ReturnType<typeof vec2>, ReturnType<typeof float>]) => {
    const g = p.mul(2.6);
    const cell = floor(g);
    const f = fract(g).sub(0.5);
    const rnd = fract(sin(dot(cell, vec2(12.9898, 78.233))).mul(43758.5453));
    const ph = fract(t.mul(0.85).add(rnd));
    const r = length(f);
    const ring = smoothstep(0.07, 0.0, abs(r.sub(ph.mul(0.48)))).mul(float(1).sub(ph));
    return f.div(r.max(0.001)).mul(ring);
  });
  const rip = ripples(wp, time as unknown as ReturnType<typeof float>);

  // snow / frost
  const snowLine = U.snowLine as unknown as ReturnType<typeof float>;
  const snowMask = tclamp(
    (U.snow as unknown as ReturnType<typeof float>).mul(smoothstep(snowLine, snowLine.add(26), positionWorld.y.add(nz2.b.mul(14)))).mul(smoothstep(0.5, 0.85, flat))
      .add((U.frost as unknown as ReturnType<typeof float>).mul(smoothstep(0.75, 0.95, flat)).mul(0.55)), 0, 1);

  albedo = mix(albedo, vec3(0.93, 0.96, 1.0), snowMask);
  albedo = albedo.mul(mix(float(1), float(0.62), wet.mul(0.85)));
  albedo = albedo.mul(mix(float(1), float(0.55), puddle));
  rough = mix(rough, float(0.3), wet.mul(0.65));
  rough = mix(rough, float(0.62), snowMask);
  rough = mix(rough, float(0.025), puddle);

  const flatN = vec3(0.5, 0.5, 1.0);
  nBlend = mix(nBlend, flatN, puddle.mul(0.97).max(snowMask.mul(0.55)));
  nBlend = vec3(nBlend.xy.add(rip.mul(rain.mul(puddle).mul(0.32))), nBlend.z);

  m.colorNode = vec4(albedo, 1);
  m.roughnessNode = rough;
  m.metalnessNode = float(0);
  m.normalNode = normalMap(nBlend, vec2(1.0));
  m.name = 'terrain';
  return m;
}

interface Chunk { cx: number; cz: number; mesh: THREE.Mesh; lod: number; }

const _n = { x: 0, y: 1, z: 0 };
const layerOf = new Float32Array(4);

function buildGeometry(map: WorldMap, cx: number, cz: number, lod: number) {
  const segs = SEG[lod], n = segs + 1, step = CS / segs;
  const ox = cx * CS - HALF, oz = cz * CS - HALF;
  const nv = n * n + 4 * n;
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uvs = new Float32Array(nv * 2);
  const tint = new Float32Array(nv * 4), splat = new Float32Array(nv * 4);
  const SKIRT = 6 + lod * 3;

  const fill = (vi: number, x: number, z: number, lx: number, lz: number) => {
    const y = map.height(x, z);
    map.normal(x, z, _n);
    pos[vi * 3] = lx; pos[vi * 3 + 1] = y; pos[vi * 3 + 2] = lz;
    nor[vi * 3] = _n.x; nor[vi * 3 + 1] = _n.y; nor[vi * 3 + 2] = _n.z;
    uvs[vi * 2] = x; uvs[vi * 2 + 1] = z;
    // biome weights (smoothed over 5 taps)
    layerOf.fill(0);
    const taps: [number, number][] = [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]];
    let tr = 0, tg = 0, tb = 0;
    for (const [dx, dz] of taps) {
      const b = map.biome(x + dx, z + dz);
      let c: [number, number, number] = [1, 1, 1];
      switch (b) {
        case Biome.Meadow: { const f = fbm(x / 40, z / 40, 2); c = [0.9 + f * 0.2, 1.0 + f * 0.05, 0.72 + f * 0.1]; layerOf[0] += 1; break; }
        case Biome.Forest: c = [0.72, 0.86, 0.68]; layerOf[0] += 0.8; layerOf[3] += 0.2; break;
        case Biome.Mountain: { const r = sstep(30, 95, y); layerOf[1] += r; layerOf[0] += 1 - r; c = [0.88 - 0.02 * r, 0.9, 0.97]; break; }
        case Biome.Canyon: {
          const band = (y * 0.11 + fbm(x / 60, z / 60, 2) * 1.6) % 1;
          const a = band < 0.33 ? [1.0, 0.52, 0.3] : band < 0.66 ? [0.86, 0.38, 0.24] : [0.98, 0.72, 0.48];
          c = [a[0], a[1], a[2]]; layerOf[1] += 0.8; layerOf[2] += 0.2; break;
        }
        case Biome.Desert: c = [1.0, 0.93, 0.7]; layerOf[2] += 1; break;
        case Biome.Volcano: c = [0.42, 0.38, 0.38]; layerOf[3] += 0.65; layerOf[1] += 0.35; break;
        case Biome.Beach: c = [1.0, 0.96, 0.86]; layerOf[2] += 1; break;
        default: c = [0.7, 0.75, 0.7]; layerOf[2] += 0.6; layerOf[3] += 0.4;
      }
      tr += c[0]; tg += c[1]; tb += c[2];
    }
    const slope = 1 - _n.y;
    const rs = sstep(0.17, 0.4, slope);
    let sum = layerOf[0] + layerOf[1] + layerOf[2] + layerOf[3] + 1e-5;
    for (let k = 0; k < 4; k++) layerOf[k] = (layerOf[k] / sum) * (1 - rs);
    layerOf[1] += rs;
    // dirt paths + river beds
    if (y > SEA_Y + 0.2) {
      const pd = map.pathDist(x, z);
      let pw = 1 - sstep(1.7, 4.2, pd);
      if (map.isBed(x, z)) pw = Math.max(pw, 0.85);
      const poi = map.poiDist(x, z);
      if (poi.poi && poi.poi.kind !== 'lighthouse' && poi.d < 0 && poi.d > -poi.poi.r) pw = Math.max(pw, 0.35 * sstep(0, 14, -poi.d) * sstep(0.3, 0.7, fbm(x / 6, z / 6, 2)));
      if (pw > 0) {
        for (let k = 0; k < 4; k++) layerOf[k] *= 1 - pw * 0.92;
        layerOf[3] += pw * 0.92;
      }
    }
    sum = layerOf[0] + layerOf[1] + layerOf[2] + layerOf[3] + 1e-5;
    for (let k = 0; k < 4; k++) splat[vi * 4 + k] = layerOf[k] / sum;
    tint[vi * 4] = tr / 5; tint[vi * 4 + 1] = tg / 5; tint[vi * 4 + 2] = tb / 5; tint[vi * 4 + 3] = _n.y;
  };

  let vi = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++, vi++) fill(vi, ox + i * step, oz + j * step, i * step, j * step);
  const idx: number[] = [];
  for (let j = 0; j < segs; j++) for (let i = 0; i < segs; i++) {
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  // skirts hide LOD cracks
  const edges: number[][] = [[], [], [], []];
  for (let i = 0; i < n; i++) { edges[0].push(i); edges[1].push((n - 1) * n + i); edges[2].push(i * n); edges[3].push(i * n + n - 1); }
  edges.forEach((e, ei) => {
    const base = vi;
    for (const src of e) {
      for (const arr of [pos, nor, uvs, tint, splat]) {
        const sz = arr === pos || arr === nor ? 3 : arr === uvs ? 2 : 4;
        for (let k = 0; k < sz; k++) arr[vi * sz + k] = arr[src * sz + k];
      }
      pos[vi * 3 + 1] -= SKIRT;
      vi++;
    }
    for (let k = 0; k < e.length - 1; k++) {
      const a = e[k], b = e[k + 1], c = base + k, d = base + k + 1;
      if (ei === 0 || ei === 3) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  g.setAttribute('tint', new THREE.BufferAttribute(tint, 4));
  g.setAttribute('splat', new THREE.BufferAttribute(splat, 4));
  g.setIndex(idx);
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

export class Terrain {
  group = new THREE.Group();
  chunks: Chunk[] = [];
  material: THREE.MeshStandardNodeMaterial;
  uniforms = createTerrainUniforms();
  viewDistance = 900;
  shadowDistance = 200;
  private queue: Chunk[] = [];

  constructor(public map: WorldMap, bank: TextureBank) {
    this.material = createTerrainMaterial(bank, this.uniforms);
    for (let cz = 0; cz < NCH; cz++) for (let cx = 0; cx < NCH; cx++) {
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.material);
      mesh.position.set(cx * CS - HALF, 0, cz * CS - HALF);
      mesh.receiveShadow = true;
      mesh.visible = false;
      this.group.add(mesh);
      this.chunks.push({ cx, cz, mesh, lod: -1 });
    }
  }

  private wantLod(d: number) { return d < 150 ? 0 : d < 330 ? 1 : d < 650 ? 2 : 3; }

  private ensure(c: Chunk, lod: number) {
    if (c.lod === lod) return;
    const old = c.mesh.geometry;
    c.mesh.geometry = buildGeometry(this.map, c.cx, c.cz, lod);
    c.lod = lod;
    old.dispose();
  }

  /** initial synchronous build around a position (progressively async) */
  async prime(px: number, pz: number, onProgress?: (p: number) => void) {
    const order = this.chunks.map(c => ({ c, d: Math.hypot(c.cx * CS + CS / 2 - HALF - px, c.cz * CS + CS / 2 - HALF - pz) })).sort((a, b) => a.d - b.d);
    let k = 0;
    for (const { c, d } of order) {
      this.ensure(c, d > this.viewDistance + 100 ? 3 : this.wantLod(d));
      if (++k % 12 === 0) { onProgress?.(k / order.length); await new Promise(r => setTimeout(r, 0)); }
    }
    this.update(px, pz, 100);
  }

  update(px: number, pz: number, budget = 2) {
    let built = 0;
    for (const c of this.chunks) {
      const cxm = c.cx * CS + CS / 2 - HALF, czm = c.cz * CS + CS / 2 - HALF;
      const d = Math.hypot(cxm - px, czm - pz);
      const vis = d < this.viewDistance + CS;
      if (c.mesh.visible !== vis) c.mesh.visible = vis;
      if (!vis) continue;
      let want = this.wantLod(d);
      // hysteresis
      if (c.lod >= 0 && Math.abs(want - c.lod) === 1) {
        const edge = [150, 330, 650][Math.min(want, c.lod)];
        if (Math.abs(d - edge) < 18) want = c.lod;
      }
      if (want !== c.lod && built < budget) { this.ensure(c, want); built++; }
      c.mesh.castShadow = c.lod <= 1 && d < this.shadowDistance;
    }
  }
}
