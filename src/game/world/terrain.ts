/** Chunk-Terrain mit 3 LOD-Stufen und TSL-Splat-Material. */
/* eslint-disable @typescript-eslint/no-explicit-any */
import * as THREE from "three/webgpu";
import {
  abs, cameraPosition, clamp, float, max, mix, mx_noise_float, normalWorldGeometry, normalize,
  positionWorld, sin, smoothstep, texture, time, transformNormalToView, vec2, vec3,
} from "three/tsl";
import { U } from "../render/uniforms";
import { CELL, GRID, HALF, WORLD, heightAt, type Fields } from "./map";
import { vnoise } from "./noise";
import type { TextureSet } from "./textures";

export interface FieldTextures {
  height: THREE.DataTexture;
  splat: THREE.DataTexture;
  aux: THREE.DataTexture;
}

export function makeFieldTextures(f: Fields): FieldTextures {
  const half = new Uint16Array(f.height.length);
  for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(f.height[i]);
  const mk = (data: any, format: THREE.PixelFormat, type: THREE.TextureDataType) => {
    const t = new THREE.DataTexture(data, GRID, GRID, format, type);
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  };
  return {
    height: mk(half, THREE.RedFormat, THREE.HalfFloatType),
    splat: mk(f.splat, THREE.RGBAFormat, THREE.UnsignedByteType),
    aux: mk(f.aux, THREE.RGBAFormat, THREE.UnsignedByteType),
  };
}

/** Welt-XZ -> UV der gebackenen Feldtexturen. */
export const fieldUv = (xz: any) => xz.add(HALF).div(CELL).add(0.5).div(GRID);

export function terrainMaterial(tex: TextureSet, fields: FieldTextures, parallax: boolean) {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0 });
  const wp: any = positionWorld.xz;
  const uvW = fieldUv(wp);
  const splat: any = texture(fields.splat, uvW);
  const aux: any = texture(fields.aux, uvW);
  const gn: any = normalWorldGeometry.normalize();
  const view: any = cameraPosition.sub(positionWorld).normalize();

  let off: any = vec2(0, 0);
  if (parallax) {
    const h0 = texture(tex.path.albedo, wp.mul(0.22)).a;
    off = view.xz.div(max(view.y, 0.35)).mul(h0.sub(0.5)).mul(mix(float(0.015), float(0.06), splat.a));
  }
  const layer = (t: THREE.Texture, s: number) => texture(t, wp.mul(s).sub(off)) as any;

  const macro = mx_noise_float(vec3(wp.mul(0.018), 0)).mul(0.5).add(0.5);
  const meso = mx_noise_float(vec3(wp.mul(0.11), 3)).mul(0.5).add(0.5);

  // Gras
  const gA = layer(tex.grass.albedo, 0.23);
  const gN = layer(tex.grass.normal, 0.23);
  // zweite, gedrehte Skala gegen sichtbare Kachelung
  const gFar: any = texture(tex.grass.albedo, vec2(wp.y, wp.x).mul(0.037));
  const farMix = smoothstep(15, 110, cameraPosition.distance(positionWorld)).mul(0.7).add(0.2);
  let col: any = mix(gA.rgb, gFar.rgb, farMix).mul(U.grassTint)
    .mul(mix(vec3(0.82, 0.92, 0.8), vec3(1.18, 1.12, 0.85), macro))
    .mul(mix(float(0.9), float(1.12), meso))
    .mul(mix(vec3(1, 1, 1), vec3(0.62, 0.78, 0.66), aux.g));
  let rough: any = gN.a;
  let nxy: any = gN.xy.mul(2).sub(1);

  const blend = (w: any, h: any) => smoothstep(0.35, 0.65, w.add(h.sub(0.5).mul(0.45)));

  // Sand
  const sA = layer(tex.sand.albedo, 0.16);
  const sN = layer(tex.sand.normal, 0.16);
  const tS = blend(splat.r, sA.a);
  const sandCol = sA.rgb.mul(mix(vec3(1, 1, 1), vec3(1.0, 0.66, 0.48), aux.b)).mul(mix(float(0.92), float(1.06), macro));
  col = mix(col, sandCol, tS);
  rough = mix(rough, sN.a, tS);
  nxy = mix(nxy, sN.xy.mul(2).sub(1), tS);

  // Wege
  const pA = layer(tex.path.albedo, 0.22);
  const pN = layer(tex.path.normal, 0.22);
  const tP = blend(splat.a, float(1).sub(pA.a));
  col = mix(col, pA.rgb, tP);
  rough = mix(rough, pN.a, tP);
  nxy = mix(nxy, pN.xy.mul(2).sub(1), tP);

  // Fels, an Steilhaengen triplanar
  const rTop = layer(tex.rock.albedo, 0.11);
  const rN = layer(tex.rock.normal, 0.11);
  const rX: any = texture(tex.rock.albedo, positionWorld.zy.mul(0.09));
  const rZ: any = texture(tex.rock.albedo, positionWorld.xy.mul(0.09));
  const bw = abs(gn).pow(vec3(4));
  const bsum = bw.x.add(bw.y).add(bw.z);
  let rockCol: any = rTop.rgb.mul(bw.y).add(rX.rgb.mul(bw.x)).add(rZ.rgb.mul(bw.z)).div(bsum);
  const band = sin(positionWorld.y.mul(0.9).add(macro.mul(5)));
  const strata = mix(vec3(1.25, 0.56, 0.32), vec3(1.5, 1.05, 0.68), smoothstep(-0.4, 0.4, band));
  rockCol = rockCol.mul(mix(vec3(1, 1, 1), strata, aux.b)).mul(mix(vec3(1, 1, 1), vec3(0.34, 0.27, 0.27), aux.a));
  const slope = float(1).sub(gn.y);
  const tR = max(blend(splat.g, rTop.a), smoothstep(0.17, 0.34, slope.add(rTop.a.sub(0.5).mul(0.14))));
  col = mix(col, rockCol, tR);
  rough = mix(rough, rN.a, tR);
  nxy = mix(nxy, rN.xy.mul(2).sub(1).mul(1.4), tR);

  // Schnee (Gipfel + Winter)
  const nA = layer(tex.snow.albedo, 0.1);
  const nN = layer(tex.snow.normal, 0.1);
  const winter = U.snow.mul(float(1).sub(aux.a)).mul(float(1).sub(splat.r));
  const tN = blend(clamp(max(splat.b, winter.mul(meso.mul(0.5).add(0.7))), 0, 1), nA.a).mul(smoothstep(0.55, 0.8, gn.y));
  col = mix(col, nA.rgb, tN);
  rough = mix(rough, nN.a, tN);
  nxy = mix(nxy, nN.xy.mul(2).sub(1), tN);

  // Naesse und Pfuetzen
  const puddleN = mx_noise_float(vec3(wp.mul(0.13), 7)).add(mx_noise_float(vec3(wp.mul(0.41), 11)).mul(0.35));
  const puddle = smoothstep(0.12, 0.3, puddleN)
    .mul(smoothstep(0.965, 0.995, gn.y))
    .mul(smoothstep(0.35, 0.9, U.wet))
    .mul(float(1).sub(tS.mul(0.8)))
    .mul(float(1).sub(tN));
  col = col.mul(mix(float(1), float(0.64), U.wet.mul(float(1).sub(tN))));
  col = mix(col, col.mul(0.45), puddle);
  rough = mix(rough, rough.mul(0.45), U.wet);
  rough = mix(rough, float(0.03), puddle);

  // Regenringe
  const cellUv = wp.mul(1.6);
  const c = cellUv.fract().sub(0.5);
  const rnd = mx_noise_float(vec3(cellUv.floor().mul(7.13), 0)).mul(3);
  const ph = time.mul(1.4).add(rnd).fract();
  const d = c.length();
  const ring = sin(d.sub(ph.mul(0.5)).mul(60)).mul(smoothstep(0.08, 0.0, abs(d.sub(ph.mul(0.5))))).mul(float(1).sub(ph));
  const ripple = c.div(d.add(0.001)).mul(ring).mul(U.rain).mul(puddle).mul(0.6);

  const detail = nxy.mul(float(0.85).mul(float(1).sub(puddle))).add(ripple);
  const n = normalize(gn.add(vec3(detail.x, 0, detail.y)));
  m.normalNode = transformNormalToView(n) as any;
  m.colorNode = col;
  m.roughnessNode = clamp(rough, 0.02, 1);

  const flow = mx_noise_float(vec3(wp.mul(0.16), time.mul(0.25))).mul(0.5).add(0.5);
  const lava = smoothstep(0.25, 0.8, aux.r);
  m.emissiveNode = mix(vec3(1.6, 0.16, 0.0), vec3(5.0, 1.7, 0.15), smoothstep(0.35, 0.75, flow)).mul(lava);
  return m;
}

const SIZE = 100;
const PER = WORLD / SIZE;
const LODS = [96, 40, 14];

function buildChunk(cx: number, cz: number, seg: number) {
  const n = seg + 3; // inkl. Schuerze
  const pos = new Float32Array(n * n * 3);
  const nor = new Float32Array(n * n * 3);
  const step = SIZE / seg;
  const x0 = -HALF + cx * SIZE;
  const z0 = -HALF + cz * SIZE;
  let k = 0;
  for (let j = 0; j < n; j++) {
    const jj = Math.min(Math.max(j - 1, 0), seg);
    for (let i = 0; i < n; i++) {
      const ii = Math.min(Math.max(i - 1, 0), seg);
      const x = x0 + ii * step;
      const z = z0 + jj * step;
      const skirt = i === 0 || j === 0 || i === n - 1 || j === n - 1;
      let y = heightAt(x, z);
      const e = 1.6;
      const nx = heightAt(x - e, z) - heightAt(x + e, z);
      const nz = heightAt(x, z - e) - heightAt(x, z + e);
      const l = Math.hypot(nx, 2 * e, nz);
      // Mikro-Geometrie an Felsflanken (nur naechste LOD)
      if (seg === LODS[0] && 2 * e / l < 0.85 && y > 0.5) y += (vnoise(x * 0.9, z * 0.9) - 0.5) * 0.35;
      pos[k] = x;
      pos[k + 1] = skirt ? y - 4 : y;
      pos[k + 2] = z;
      nor[k] = nx / l;
      nor[k + 1] = (2 * e) / l;
      nor[k + 2] = nz / l;
      k += 3;
    }
  }
  const idx = new Uint32Array((n - 1) * (n - 1) * 6);
  let t = 0;
  for (let j = 0; j < n - 1; j++)
    for (let i = 0; i < n - 1; i++) {
      const a = j * n + i;
      idx.set([a, a + n, a + 1, a + 1, a + n, a + n + 1], t);
      t += 6;
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}

type Chunk = { mesh: THREE.Mesh; cx: number; cz: number; lod: number; geo: (THREE.BufferGeometry | null)[] };

export class Terrain {
  group = new THREE.Group();
  private chunks: Chunk[] = [];

  constructor(material: THREE.Material) {
    for (let cz = 0; cz < PER; cz++)
      for (let cx = 0; cx < PER; cx++) {
        const g = buildChunk(cx, cz, LODS[2]);
        const mesh = new THREE.Mesh(g, material);
        mesh.receiveShadow = true;
        mesh.castShadow = true;
        mesh.matrixAutoUpdate = false;
        this.group.add(mesh);
        this.chunks.push({ mesh, cx, cz, lod: 2, geo: [null, null, g] });
      }
  }

  /** Hoechstens `budget` neue Geometrien pro Aufruf erzeugen. */
  update(x: number, z: number, detail: number, budget = 1) {
    const need: { c: Chunk; want: number; d: number }[] = [];
    for (const c of this.chunks) {
      const d = Math.hypot(-HALF + (c.cx + 0.5) * SIZE - x, -HALF + (c.cz + 0.5) * SIZE - z);
      const want = d < 130 * detail ? 0 : d < 330 * detail ? 1 : 2;
      c.mesh.castShadow = d < 260;
      if (want !== c.lod) need.push({ c, want, d });
      // weit entfernte Hi-Res-Geometrie freigeben
      if (d > 420 && c.geo[0] && c.lod !== 0) {
        c.geo[0].dispose();
        c.geo[0] = null;
      }
    }
    need.sort((a, b) => a.d - b.d);
    for (const { c, want } of need) {
      if (!c.geo[want]) {
        if (budget <= 0) continue;
        budget--;
        c.geo[want] = buildChunk(c.cx, c.cz, LODS[want]);
      }
      c.mesh.geometry = c.geo[want]!;
      c.lod = want;
    }
  }
}
