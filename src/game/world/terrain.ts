import {
  abs,
  cameraPosition,
  cameraViewMatrix,
  float,
  floor,
  fract,
  hash,
  int,
  length,
  max,
  mix,
  normalGeometry,
  normalize,
  positionWorld,
  saturate,
  select,
  sin,
  smoothstep,
  texture,
  transformNormalByViewMatrix,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshStandardNodeMaterial,
  RGBAFormat,
  Sphere,
  UnsignedByteType,
  Vector3,
} from "three/webgpu";
import { CELL, RES, type Heightfield } from "./heightfield";
import { HALF, VOLCANO } from "./layout";
import { LAYER, type DetailTextures, type TerrainTextures } from "./textures";
import { U } from "./uniforms";


type N = any;

export function createSplatTexture(data: Uint8Array<ArrayBuffer>) {
  const tex = new DataTexture(data, RES, RES, RGBAFormat, UnsignedByteType);
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/** UV into splat/height textures for a world xz node. */
export const worldToUV = (xz: N): N => xz.add(HALF).div(CELL).add(0.5).div(RES);

export function createTerrainMaterial(
  splatA: DataTexture,
  splatB: DataTexture,
  tex: TerrainTextures,
  detail: DetailTextures,
  parallax: boolean,
) {
  const wp: N = positionWorld;
  const uvS = worldToUV(wp.xz);
  const wa: N = texture(splatA, uvS);
  const wb: N = texture(splatB, uvS);
  const gn: N = normalGeometry;
  const slope: N = float(1).sub(gn.y);
  const macro: N = texture(detail.macro, wp.xz.div(210));
  const macro2: N = texture(detail.macro, wp.xz.div(37));

  // Splat weights, with cliff rock taking over on slopes. Computed before the
  // layer samples so inactive layers can skip their texture fetches entirely.
  const rocky: N = smoothstep(0.17, 0.34, slope.add(macro2.g.sub(0.5).mul(0.14)));
  const ownRock: N = saturate(wb.g.add(wb.b));
  const cliffW: N = rocky.mul(float(1).sub(ownRock));
  const keep: N = float(1).sub(cliffW);
  const weights: N[] = [
    wa.r.mul(keep),
    wa.g.mul(keep),
    wa.b.mul(float(1).sub(cliffW.mul(0.7))),
    wa.a,
    wb.r.mul(keep),
    wb.g,
    wb.b,
    wb.a.mul(float(1).sub(cliffW.mul(0.85))),
    cliffW,
  ];

  const toCam: N = cameraPosition.sub(wp);
  const dist: N = length(toCam);
  const viewW: N = toCam.div(dist);
  const parallaxDir: N = viewW.xz.div(max(viewW.y, 0.38)).mul(smoothstep(18, 45, dist).oneMinus());

  const sampleAlbedo = (uv: N, layer: N): N => (texture(tex.albedo, uv) as N).depth(layer);
  const sampleNormal = (uv: N, layer: N): N => (texture(tex.normal, uv) as N).depth(layer);

  const scales = [1 / 3.4, 1 / 4.2, 1 / 3.6, 1 / 3.1, 1 / 6, 1 / 11, 1 / 6.5, 1 / 7, 1 / 8];
  const depthMetres: Record<number, number> = { [LAYER.dirt]: 0.07, [LAYER.cobble]: 0.11, [LAYER.cliff]: 0.14 };

  const layers = scales.map((scale, i) => {
    // Only fetch textures for splat layers that actually contribute here;
    // the guard mirrors the 0.01 threshold used by the blend scores below.
    const active: N = weights[i].greaterThan(0.01);
    let uv: N = wp.xz.mul(scale);
    if (parallax && depthMetres[i]) {
      const k = depthMetres[i] * scale;
      const h0: N = select(active, sampleAlbedo(uv, int(i)).a, float(0.5));
      const uv1 = uv.add(parallaxDir.mul(h0.sub(0.5).mul(k)));
      const h1: N = select(active, sampleAlbedo(uv1, int(i)).a, float(0.5));
      uv = uv.add(parallaxDir.mul(h1.sub(0.5).mul(k)));
    }
    const a: N = select(active, sampleAlbedo(uv, int(i)), vec4(0));
    const n: N = select(active, sampleNormal(uv, int(i)), vec4(0));
    return { color: a.rgb as N, height: a.a as N, nrm: n.xy.mul(2).sub(1) as N, rough: n.z as N, ao: n.w as N };
  });

  // Large second octave hides tiling on grass and sand.
  const grassFar: N = select(
    weights[LAYER.grass].greaterThan(0.01),
    sampleAlbedo(wp.xz.mul(1 / 19).add(0.37), int(LAYER.grass)).rgb,
    vec3(0),
  );
  layers[LAYER.grass].color = mix(layers[LAYER.grass].color, grassFar, smoothstep(12, 70, dist).mul(0.65));

  // Steep faces are mapped from the side to avoid stretching.
  const steep: N = smoothstep(0.12, 0.42, slope);
  const sideIdx: N = int(
    select(wb.g.greaterThan(0.3), float(LAYER.canyon), select(wb.b.greaterThan(0.3), float(LAYER.basalt), float(LAYER.cliff))),
  );
  const sideScale: N = select(wb.g.greaterThan(0.3), float(1 / 12), float(1 / 9));
  const useX: N = smoothstep(-0.12, 0.12, abs(gn.x).sub(abs(gn.z)));
  // Side-wall textures only matter on steep faces; flat ground skips the four fetches.
  const sideOn: N = steep.greaterThan(0.01);
  const sxA: N = select(sideOn, sampleAlbedo(wp.zy.mul(sideScale), sideIdx), vec4(0));
  const szA: N = select(sideOn, sampleAlbedo(wp.xy.mul(sideScale), sideIdx), vec4(0));
  const sxN: N = select(sideOn, sampleNormal(wp.zy.mul(sideScale), sideIdx), vec4(0));
  const szN: N = select(sideOn, sampleNormal(wp.xy.mul(sideScale), sideIdx), vec4(0));
  const sideColor: N = mix(szA.rgb, sxA.rgb, useX);
  const sideHeight: N = mix(szA.a, sxA.a, useX);
  const sideRough: N = mix(szN.z, sxN.z, useX);
  const sideAo: N = mix(szN.w, sxN.w, useX);
  const sidePerturb: N = mix(
    vec3(szN.x.mul(2).sub(1), szN.y.mul(2).sub(1), 0),
    vec3(0, sxN.y.mul(2).sub(1), sxN.x.mul(2).sub(1)),
    useX,
  );

  // Flat canyon ground is reddish sand, the walls show the strata.
  const canyon = layers[LAYER.canyon];
  const strata: N = sin(wp.y.mul(0.82).add(macro2.r.mul(3))).mul(0.5).add(0.5);
  const canyonFloor: N = layers[LAYER.sand].color.mul(vec3(0.94, 0.64, 0.46));
  canyon.color = mix(canyonFloor, sideColor.mul(mix(vec3(0.86, 0.78, 0.76), vec3(1.14, 1.06, 0.92), strata)), steep);
  canyon.height = mix(layers[LAYER.sand].height, sideHeight, steep);
  for (const i of [LAYER.basalt, LAYER.cliff]) {
    layers[i].color = mix(layers[i].color, sideColor, steep);
    layers[i].height = mix(layers[i].height, sideHeight, steep);
    layers[i].rough = mix(layers[i].rough, sideRough, steep);
    layers[i].ao = mix(layers[i].ao, sideAo, steep);
  }

  // Splat weights (see above) drive both the layer samples and the blending.

  // Height based blending for crisp, natural material transitions.
  const scores: N[] = weights.map((w, i) => select(w.greaterThan(0.01), layers[i].height.mul(0.34).add(w), float(0)));
  let top: N = scores[0];
  for (let i = 1; i < scores.length; i++) top = max(top, scores[i]);
  const floorV: N = top.sub(0.17);
  const blends: N[] = scores.map((s) => max(s.sub(floorV), 0).mul(select(s.greaterThan(0), float(1), float(0))));
  let total: N = float(0.0001);
  for (const b of blends) total = total.add(b);
  const weighted = (pick: (l: (typeof layers)[number]) => N, zero: N) => {
    let acc: N = zero;
    blends.forEach((b, i) => {
      acc = acc.add(pick(layers[i]).mul(b));
    });
    return acc.div(total);
  };

  let albedo: N = weighted((l) => l.color, vec3(0));
  let rough: N = weighted((l) => l.rough, float(0));
  const ao: N = weighted((l) => l.ao, float(0));
  const nrm: N = weighted((l) => l.nrm, vec2(0));
  const rockBlend: N = saturate(blends[LAYER.cliff].add(blends[LAYER.canyon]).add(blends[LAYER.basalt]).div(total));
  let perturb: N = mix(vec3(nrm.x, 0, nrm.y), sidePerturb, steep.mul(rockBlend));

  // Colour variation and seasons.
  const greenery: N = saturate(wa.r.add(wa.g)).mul(keep);
  albedo = albedo.mul(mix(0.84, 1.14, macro.r));
  albedo = mix(albedo, albedo.mul(vec3(1.24, 1.1, 0.66)), smoothstep(0.52, 0.86, macro.g).mul(greenery).mul(0.8));
  albedo = mix(albedo, albedo.mul(U.grassTint), greenery);
  // Each region has its own ground colour.
  const rx: N = wp.x.add(macro.g.sub(0.5).mul(90));
  const rz: N = wp.z.add(macro.r.sub(0.5).mul(90));
  const autumnTint: N = smoothstep(545, 610, rx.negate()).mul(smoothstep(-230, -170, rz.negate())).mul(smoothstep(-680, -610, rz));
  albedo = mix(albedo, albedo.mul(vec3(2.1, 0.92, 0.3)), autumnTint.mul(greenery));
  albedo = mix(albedo, albedo.mul(vec3(1.35, 0.98, 1.25)), smoothstep(590, 660, rx).mul(greenery));
  albedo = mix(albedo, albedo.mul(vec3(0.5, 0.66, 0.6)), smoothstep(505, 580, rx.negate()).mul(smoothstep(205, 265, rz)));

  const flat: N = smoothstep(0.78, 0.94, gn.y);
  const snow: N = saturate(
    U.snowCover.mul(flat).mul(smoothstep(0.22, 0.66, macro2.g.add(U.snowCover.mul(0.3)))).mul(float(1).sub(wb.r.mul(0.9))),
  );
  albedo = mix(albedo, vec3(0.84, 0.89, 0.97), snow.mul(0.92));
  rough = mix(rough, float(0.55), snow);

  // Layered rock and permanent snow caps on the high peaks (not on the volcano).
  const awayFromVolcano: N = smoothstep(190, 250, length(wp.xz.sub(vec2(VOLCANO.x, VOLCANO.z))));
  const band: N = sin(wp.y.mul(0.21).add(macro.b.mul(6))).mul(0.5).add(0.5);
  const highRock: N = rockBlend.mul(smoothstep(18, 40, wp.y));
  albedo = mix(albedo, albedo.mul(mix(vec3(0.78, 0.74, 0.72), vec3(1.2, 1.12, 1.0), band)), highRock);
  albedo = mix(albedo, albedo.mul(vec3(0.7, 0.92, 0.55)), smoothstep(0.62, 0.86, macro2.g).mul(highRock).mul(smoothstep(40, 70, wp.y).oneMinus()));
  const alpine: N = smoothstep(56, 80, wp.y.add(macro2.g.sub(0.5).mul(18)).add(macro.r.sub(0.5).mul(24)));
  const cap: N = alpine.mul(smoothstep(0.34, 0.7, gn.y.add(macro2.r.sub(0.5).mul(0.35)))).mul(awayFromVolcano);
  albedo = mix(albedo, vec3(0.86, 0.91, 0.99), cap.mul(0.93));
  rough = mix(rough, float(0.5), cap);

  // Wet shoreline, rain wetness and puddles.
  const shore: N = smoothstep(0.2, 1.0, wp.y).oneMinus().mul(smoothstep(-1.5, -0.2, wp.y));
  albedo = albedo.mul(mix(float(1), float(0.72), shore));
  rough = mix(rough, float(0.28), shore.mul(0.8));

  const porous: N = float(1).sub(snow);
  const wet: N = U.wetness.mul(porous);
  albedo = albedo.mul(mix(float(1), float(0.62), wet.mul(float(1).sub(wb.a))));
  rough = mix(rough, rough.mul(0.38), wet);

  const puddleNoise: N = texture(detail.macro, wp.xz.div(29).add(0.21)).b;
  const threshold: N = float(0.74).sub(U.puddles.mul(0.24));
  const puddle: N = smoothstep(threshold, threshold.add(0.07), puddleNoise)
    .mul(smoothstep(0.972, 0.994, gn.y))
    .mul(saturate(U.puddles.mul(2.5)))
    .mul(float(1).sub(wb.a))
    .mul(float(1).sub(wb.r.mul(0.85)))
    .mul(float(1).sub(wa.r.mul(0.45)))
    .mul(porous);
  albedo = albedo.mul(mix(float(1), float(0.6), puddle));
  rough = mix(rough, float(0.015), puddle);
  // Puddles mirror the sky, stronger at flat viewing angles (also without screen reflections).
  const toEye: N = normalize((cameraPosition as N).sub(wp));
  const grazing: N = float(1).sub(saturate(toEye.y));
  const mirrored: N = U.skyLight.mul(puddle).mul(grazing.mul(grazing).mul(grazing).mul(0.6).add(0.12));

  // Rain ripples: expanding rings in a jittered grid.
  const ripple = (scale: number, offset: number): N => {
    const g: N = wp.xz.mul(scale).add(offset);
    const cell: N = floor(g).add(4096);
    const seed: N = hash(cell.x.add(cell.y.mul(8191)));
    const phase: N = fract(U.time.mul(1.25).add(seed));
    const centre: N = fract(g).sub(0.5).sub(vec2(seed.sub(0.5), fract(seed.mul(17)).sub(0.5)).mul(0.3));
    const d: N = length(centre);
    const ring: N = d.sub(phase.mul(0.36));
    const wave: N = sin(ring.mul(58)).mul(smoothstep(0, 0.07, abs(ring)).oneMinus()).mul(float(1).sub(phase));
    return centre.div(d.add(0.001)).mul(wave);
  };
  const rings: N = ripple(1.7, 0).add(ripple(2.3, 0.43)).mul(U.rain.mul(0.55));
  perturb = mix(perturb, vec3(rings.x, 0, rings.y), puddle);
  perturb = perturb.mul(float(1).sub(snow.mul(0.6)));

  const worldN: N = normalize(gn.add(perturb.mul(float(1).sub(smoothstep(90, 260, dist).mul(0.7)))));

  const material = new MeshStandardNodeMaterial({ metalness: 0 });
  material.colorNode = vec4(albedo, 1);
  material.roughnessNode = saturate(rough);
  material.normalNode = transformNormalByViewMatrix(worldN, cameraViewMatrix);
  material.aoNode = mix(float(1), ao, 0.85);
  material.emissiveNode = mirrored;
  return material;
}

const CHUNK_CELLS = 64;
const CHUNKS = (RES - 1) / CHUNK_CELLS;

interface Chunk {
  i: number;
  j: number;
  cx: number;
  cz: number;
  minH: number;
  maxH: number;
  mesh: Mesh | null;
  lod: number;
  cache: (BufferGeometry | undefined)[];
}

export class Terrain {
  readonly group = new Group();
  private chunks: Chunk[] = [];
  private indices: BufferAttribute[] = [];
  private lastX = Infinity;
  private lastZ = Infinity;
  lodBias = 1;
  drawDistance = 900;

  constructor(
    private hf: Heightfield,
    public material: MeshStandardNodeMaterial,
  ) {
    for (let j = 0; j < CHUNKS; j++) {
      for (let i = 0; i < CHUNKS; i++) {
        let minH = Infinity;
        let maxH = -Infinity;
        for (let y = 0; y <= CHUNK_CELLS; y += 2) {
          for (let x = 0; x <= CHUNK_CELLS; x += 2) {
            const h = hf.heights[(j * CHUNK_CELLS + y) * RES + i * CHUNK_CELLS + x];
            minH = Math.min(minH, h);
            maxH = Math.max(maxH, h);
          }
        }
        if (maxH < -9) continue;
        this.chunks.push({
          i,
          j,
          cx: -HALF + (i + 0.5) * CHUNK_CELLS * CELL,
          cz: -HALF + (j + 0.5) * CHUNK_CELLS * CELL,
          minH,
          maxH,
          mesh: null,
          lod: -1,
          cache: [],
        });
      }
    }
  }

  private index(lod: number) {
    if (this.indices[lod]) return this.indices[lod];
    const n = CHUNK_CELLS >> lod;
    const row = n + 1;
    const out: number[] = [];
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const a = y * row + x;
        const b = a + row;
        const c = a + 1;
        out.push(a, b, c, c, b, b + 1);
      }
    }
    // Skirts hide the cracks between different levels of detail.
    const base = row * row;
    const edges = [
      (k: number) => k,
      (k: number) => n * row + (n - k),
      (k: number) => (n - k) * row,
      (k: number) => k * row + n,
    ];
    edges.forEach((edge, e) => {
      for (let k = 0; k < n; k++) {
        const t0 = edge(k);
        const t1 = edge(k + 1);
        const s0 = base + e * row + k;
        const s1 = s0 + 1;
        out.push(t0, t1, s0, t1, s1, s0);
      }
    });
    this.indices[lod] = new BufferAttribute(new Uint16Array(out), 1);
    return this.indices[lod];
  }

  private geometry(chunk: Chunk, lod: number) {
    const cached = chunk.cache[lod];
    if (cached) return cached;
    const step = 1 << lod;
    const n = CHUNK_CELLS >> lod;
    const row = n + 1;
    const count = row * row + row * 4;
    const pos = new Float32Array(count * 3);
    const nor = new Float32Array(count * 3);
    const h = this.hf.heights;
    const sample = (gi: number, gj: number) => h[Math.min(RES - 1, Math.max(0, gj)) * RES + Math.min(RES - 1, Math.max(0, gi))];
    for (let y = 0; y <= n; y++) {
      for (let x = 0; x <= n; x++) {
        const gi = chunk.i * CHUNK_CELLS + x * step;
        const gj = chunk.j * CHUNK_CELLS + y * step;
        const o = (y * row + x) * 3;
        pos[o] = -HALF + gi * CELL;
        pos[o + 1] = sample(gi, gj);
        pos[o + 2] = -HALF + gj * CELL;
        const nx = sample(gi - 1, gj) - sample(gi + 1, gj);
        const nz = sample(gi, gj - 1) - sample(gi, gj + 1);
        const len = Math.hypot(nx, 2 * CELL, nz);
        nor[o] = nx / len;
        nor[o + 1] = (2 * CELL) / len;
        nor[o + 2] = nz / len;
      }
    }
    const edges = [
      (k: number) => k,
      (k: number) => n * row + (n - k),
      (k: number) => (n - k) * row,
      (k: number) => k * row + n,
    ];
    const depth = 2 + step * 1.5;
    edges.forEach((edge, e) => {
      for (let k = 0; k <= n; k++) {
        const src = edge(k) * 3;
        const dst = (row * row + e * row + k) * 3;
        pos[dst] = pos[src];
        pos[dst + 1] = pos[src + 1] - depth;
        pos[dst + 2] = pos[src + 2];
        nor[dst] = nor[src];
        nor[dst + 1] = nor[src + 1];
        nor[dst + 2] = nor[src + 2];
      }
    });
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(pos, 3));
    geo.setAttribute("normal", new BufferAttribute(nor, 3));
    geo.setIndex(this.index(lod));
    const size = CHUNK_CELLS * CELL;
    geo.boundingSphere = new Sphere(
      new Vector3(chunk.cx, (chunk.minH + chunk.maxH) / 2, chunk.cz),
      Math.hypot(size * 0.71, (chunk.maxH - chunk.minH) / 2 + 8),
    );
    chunk.cache[lod] = geo;
    return geo;
  }

  update(x: number, z: number, force = false) {
    if (!force && Math.hypot(x - this.lastX, z - this.lastZ) < 6) return;
    this.lastX = x;
    this.lastZ = z;
    const b = this.lodBias;
    for (const c of this.chunks) {
      const d = Math.hypot(Math.max(Math.abs(c.cx - x) - 40, 0), Math.max(Math.abs(c.cz - z) - 40, 0));
      const lod = d < 70 * b ? 0 : d < 175 * b ? 1 : d < 360 * b ? 2 : 3;
      const visible = d < this.drawDistance;
      if (!visible) {
        if (c.mesh) c.mesh.visible = false;
        continue;
      }
      if (!c.mesh) {
        c.mesh = new Mesh(this.geometry(c, lod), this.material);
        c.mesh.receiveShadow = true;
        c.mesh.matrixAutoUpdate = false;
        c.lod = lod;
        this.group.add(c.mesh);
      } else if (c.lod !== lod) {
        c.mesh.geometry = this.geometry(c, lod);
        c.lod = lod;
      }
      c.mesh.visible = true;
      c.mesh.castShadow = lod <= 1;
    }
  }
}
