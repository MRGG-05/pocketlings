/* eslint-disable @typescript-eslint/no-explicit-any */
/** Terrain-Chunks mit LOD und TSL-PBR-Material. */
import * as THREE from "three/webgpu";
import {
  abs, attribute, cameraPosition, clamp, float, max, mix, mx_noise_float, normalWorldGeometry, normalize,
  positionWorld, sin, smoothstep, texture, transformNormalToView, vec2, vec3,
} from "three/tsl";
import { heightAt, splatAt, WORLD_HALF } from "./terrain";
import { LAYER, type SurfaceTextures } from "./textures";
import { U } from "./uniforms";

export const CHUNK = 120;
const PER_SIDE = Math.ceil((WORLD_HALF * 2) / CHUNK);

export function createTerrainMaterial(tex: SurfaceTextures, parallax: boolean): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial();
  const splat = attribute("splat", "vec4") as any; // grass, sand, rock, path
  const splat2 = attribute("splat2", "vec3") as any; // snow, ash, desert
  const pw = positionWorld as any;
  const nW = normalize(normalWorldGeometry) as any;
  const view = normalize(cameraPosition.sub(pw)) as any;

  const scale = [0.21, 0.13, 0.085, 0.24, 0.12, 0.1];
  const sampleA = (l: number, uv: any) => (texture(tex.albedo, uv) as any).depth(float(l).toInt());
  const sampleN = (l: number, uv: any) => (texture(tex.normal, uv) as any).depth(float(l).toInt());

  // Parallax: UV entlang der Blickrichtung nach Höhenwert verschieben
  let base: any = pw.xz;
  if (parallax) {
    const hPath = sampleA(LAYER.path, pw.xz.mul(scale[LAYER.path])).a;
    const hRock = sampleA(LAYER.rock, pw.xz.mul(scale[LAYER.rock])).a;
    const h = mix(hRock, hPath, splat.w);
    const amount = splat.w.mul(0.16).add(splat.z.mul(0.5)).add(0.05);
    base = pw.xz.add(view.xz.div(max(view.y, float(0.4))).mul(h.sub(0.55)).mul(amount));
  }

  const weights = [splat.x, splat.y, splat.z, splat.w, splat2.x, splat2.y];
  const albedos = scale.map((s, l) => sampleA(l, base.mul(s)));
  const normals = scale.map((s, l) => sampleN(l, base.mul(s)));

  // Triplanar für steile Felswände
  const side = smoothstep(0.25, 0.6, float(1).sub(nW.y));
  const rockX = sampleA(LAYER.rock, vec2(pw.z, pw.y).mul(scale[LAYER.rock]));
  const rockZ = sampleA(LAYER.rock, vec2(pw.x, pw.y).mul(scale[LAYER.rock]));
  const wall = mix(rockZ, rockX, smoothstep(0.35, 0.65, abs(nW.x).div(abs(nW.x).add(abs(nW.z)).add(0.001))));
  albedos[LAYER.rock] = mix(albedos[LAYER.rock], wall, side);

  // Höhenbasiertes Blending
  let sum: any = float(0.0001);
  let col: any = vec3(0);
  let nrm: any = vec3(0);
  let rough: any = float(0);
  let height: any = float(0);
  weights.forEach((w, l) => {
    const k = w.mul(albedos[l].a.add(0.35).pow(4));
    sum = sum.add(k);
    col = col.add(albedos[l].rgb.mul(k));
    nrm = nrm.add(normals[l].rgb.mul(2).sub(1).mul(k));
    rough = rough.add(normals[l].a.mul(k));
    height = height.add(albedos[l].a.mul(k));
  });
  col = col.div(sum);
  nrm = nrm.div(sum);
  rough = rough.div(sum);
  height = height.div(sum);

  // Makro-Variation gegen Kachelmuster
  const macro = mx_noise_float(pw.xz.mul(0.035)).mul(0.16).add(1);
  col = col.mul(macro);

  // Canyon-Schichten in der Wüste
  const bands = sin(pw.y.mul(1.15).add(mx_noise_float(pw.xz.mul(0.08)).mul(1.5))).mul(0.5).add(0.5);
  const strata = mix(vec3(0.52, 0.16, 0.06), vec3(0.82, 0.45, 0.17), bands);
  col = mix(col, strata.mul(height.add(0.6)), splat2.z.mul(smoothstep(0.1, 0.35, float(1).sub(nW.y))).mul(0.92));

  // Nässe und Pfützen (nicht in Wüste/Vulkan)
  const dryZone = float(1).sub(max(splat2.z, splat2.y));
  const wet = U.wetness.mul(dryZone);
  const puddleNoise = mx_noise_float(pw.xz.mul(0.17)).add(mx_noise_float(pw.xz.mul(0.61)).mul(0.35));
  const flat = smoothstep(0.975, 0.996, nW.y);
  const puddle = smoothstep(-0.05, 0.14, puddleNoise.sub(height.mul(0.25)).add(splat.w.mul(0.2)))
    .mul(flat).mul(smoothstep(0.35, 0.85, wet)).mul(float(1).sub(splat.y));
  col = col.mul(mix(float(1), float(0.6), wet));
  col = mix(col, col.mul(0.45).add(vec3(0.01, 0.02, 0.03)), puddle);

  // Schnee im Winter
  const snowCover = U.snow.mul(dryZone).mul(smoothstep(0.74, 0.92, nW.y.add(height.mul(0.12))));
  col = mix(col, vec3(0.82, 0.86, 0.94), snowCover);

  // Detail-Normalen (Bump)
  const ripple = vec2(
    mx_noise_float(vec3(pw.xz.mul(5), U.time.mul(3))),
    mx_noise_float(vec3(pw.xz.mul(5).add(19), U.time.mul(3))),
  ).mul(U.rain).mul(0.12);
  const strength = float(0.85).mul(float(1).sub(puddle)).mul(float(1).sub(snowCover.mul(0.6)));
  const bumped = normalize(nW.add(vec3(nrm.x, 0, nrm.y).mul(strength)));
  const water: any = normalize(vec3(ripple.x.mul(puddle), 1, ripple.y.mul(puddle)) as any);
  const n = normalize(mix(bumped, water, puddle));

  mat.colorNode = col;
  mat.normalNode = transformNormalToView(n);
  mat.roughnessNode = clamp(mix(mix(rough, rough.mul(0.45), wet), float(0.02), puddle), 0.02, 1);
  mat.metalnessNode = float(0);
  mat.aoNode = mix(float(0.62), float(1), smoothstep(0.1, 0.6, height));

  // Lava in den Rissen des Vulkankegels
  const crack = smoothstep(0.42, 0.24, sampleA(LAYER.ash, pw.xz.mul(0.035)).a);
  const flow = smoothstep(0.1, 0.45, mx_noise_float(vec2(pw.x.mul(0.06), pw.z.mul(0.06))));
  const hot = splat2.y.mul(smoothstep(30, 90, pw.y));
  const pulse = sin(U.time.mul(1.4).add(pw.y.mul(0.2))).mul(0.25).add(0.9);
  mat.emissiveNode = vec3(3.2, 0.7, 0.05).mul(crack).mul(flow).mul(hot).mul(pulse);
  return mat;
}

function buildGeometry(cx: number, cz: number, segments: number): THREE.BufferGeometry {
  const n = segments + 1;
  const step = CHUNK / segments;
  const total = n * n + n * 4;
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const s1 = new Float32Array(total * 4);
  const s2 = new Float32Array(total * 3);
  const index: number[] = [];

  const put = (i: number, x: number, z: number, drop: number) => {
    const h = heightAt(x, z);
    const e = 1.2;
    const nx = heightAt(x - e, z) - heightAt(x + e, z);
    const nz = heightAt(x, z - e) - heightAt(x, z + e);
    const len = Math.hypot(nx, 2 * e, nz);
    pos.set([x, h - drop, z], i * 3);
    nor.set([nx / len, (2 * e) / len, nz / len], i * 3);
    const s = splatAt(x, z, h, 1 - (2 * e) / len);
    s1.set([s.grass, s.sand, s.rock, s.path], i * 4);
    s2.set([s.snow, s.ash, s.desert], i * 3);
  };

  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) put(j * n + i, cx + i * step, cz + j * step, 0);
  for (let j = 0; j < segments; j++)
    for (let i = 0; i < segments; i++) {
      const a = j * n + i;
      index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
    }

  // Schürzen verdecken Risse zwischen LOD-Stufen
  let v = n * n;
  const edges: [number, number, boolean][] = [];
  for (let i = 0; i < n; i++) edges.push([i, 0, false]);
  for (let i = 0; i < n; i++) edges.push([i, segments, true]);
  for (let j = 0; j < n; j++) edges.push([0, j, true]);
  for (let j = 0; j < n; j++) edges.push([segments, j, false]);
  edges.forEach(([i, j, flip], k) => {
    put(v, cx + i * step, cz + j * step, 6);
    if (k % n !== 0) {
      const [pi, pj] = edges[k - 1];
      const a = pj * n + pi;
      const b = j * n + i;
      if (flip) index.push(a, v - 1, b, b, v - 1, v);
      else index.push(a, b, v - 1, b, v, v - 1);
    }
    v++;
  });

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setAttribute("splat", new THREE.BufferAttribute(s1, 4));
  g.setAttribute("splat2", new THREE.BufferAttribute(s2, 3));
  g.setIndex(index);
  g.computeBoundingSphere();
  return g;
}

export class Terrain {
  group = new THREE.Group();
  private chunks: { mesh: THREE.Mesh; x: number; z: number; lods: (THREE.BufferGeometry | null)[]; level: number }[] = [];

  constructor(material: THREE.Material, private detail: number[]) {
    for (let j = 0; j < PER_SIDE; j++)
      for (let i = 0; i < PER_SIDE; i++) {
        const x = -WORLD_HALF + i * CHUNK;
        const z = -WORLD_HALF + j * CHUNK;
        const low = buildGeometry(x, z, detail[2]);
        const mesh = new THREE.Mesh(low, material);
        mesh.receiveShadow = true;
        mesh.castShadow = true;
        this.group.add(mesh);
        this.chunks.push({ mesh, x, z, lods: [null, null, low], level: 2 });
      }
  }

  setMaterial(material: THREE.Material) {
    for (const c of this.chunks) c.mesh.material = material;
  }

  /** Baut pro Aufruf höchstens `budget` neue Geometrien, um Ruckler zu vermeiden. */
  update(px: number, pz: number, budget = 1) {
    const sorted = this.chunks
      .map((c) => ({ c, d: Math.hypot(Math.max(c.x - px, 0, px - c.x - CHUNK), Math.max(c.z - pz, 0, pz - c.z - CHUNK)) }))
      .sort((a, b) => a.d - b.d);
    for (const { c, d } of sorted) {
      const want = d < 45 ? 0 : d < 200 ? 1 : 2;
      if (want === c.level) continue;
      if (!c.lods[want]) {
        if (budget <= 0) continue;
        budget--;
        c.lods[want] = buildGeometry(c.x, c.z, this.detail[want]);
      }
      c.mesh.geometry = c.lods[want]!;
      c.level = want;
    }
  }
}
