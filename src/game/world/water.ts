import {
  abs,
  cameraPosition,
  cos,
  dot,
  exp,
  float,
  floor,
  fract,
  hash,
  length,
  max,
  mix,
  modelWorldMatrix,
  normalize,
  positionLocal,
  positionWorld,
  pow,
  reflect,
  reflector,
  saturate,
  sin,
  smoothstep,
  step,
  texture,
  uv,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import {
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  DataTexture,
  DataUtils,
  DoubleSide,
  Group,
  HalfFloatType,
  LinearFilter,
  Mesh,
  MeshBasicNodeMaterial,
  Object3D,
  PlaneGeometry,
  RedFormat,
  Vector3,
} from "three/webgpu";
import type { Camera } from "three/webgpu";
import { RES, type Heightfield } from "./heightfield";
import { HALF, LAKE, RIVER_HALF_WIDTH, RIVER_POINTS, VOLCANO } from "./layout";
import { skyGradient } from "./sky";
import { causticLines, cloudShadow } from "./sky-effects";
import { worldToUV } from "./terrain";
import type { DetailTextures } from "./textures";
import { U } from "./uniforms";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type N = any;

export function createHeightTexture(hf: Heightfield) {
  const data = new Uint16Array(RES * RES);
  for (let i = 0; i < data.length; i++) data[i] = DataUtils.toHalfFloat(hf.heights[i]);
  const tex = new DataTexture(data, RES, RES, RedFormat, HalfFloatType);
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

const WAVES = [
  { dir: [0.35, -0.94], length: 27, amp: 0.2, speed: 1.15 },
  { dir: [-0.42, -0.9], length: 15, amp: 0.1, speed: 1.5 },
  { dir: [0.86, -0.5], length: 8.5, amp: 0.05, speed: 2.1 },
];

function waveSum(p: N): { h: N; dx: N; dz: N } {
  let h: N = float(0);
  let dx: N = float(0);
  let dz: N = float(0);
  for (const w of WAVES) {
    const k = (Math.PI * 2) / w.length;
    const l = Math.hypot(w.dir[0], w.dir[1]);
    const x = w.dir[0] / l;
    const z = w.dir[1] / l;
    const phase: N = p.x.mul(x * k).add(p.y.mul(z * k)).sub(U.time.mul(w.speed));
    h = h.add(sin(phase).mul(w.amp));
    const d: N = cos(phase).mul(w.amp * k);
    dx = dx.add(d.mul(x));
    dz = dz.add(d.mul(z));
  }
  const windScale: N = U.windStrength.mul(0.9).add(0.55);
  return { h: h.mul(windScale), dx: dx.mul(windScale), dz: dz.mul(windScale) };
}

const lightOnWater = (): N => U.skyLight.mul(0.55).add(U.sunColor.mul(max(U.sunDir.y, 0)).mul(U.sunStrength).mul(0.85)).add(0.015);

interface WaterOptions {
  heightTex: DataTexture;
  detail: DetailTextures;
  waves: boolean;
  reflection?: N;
  flow?: boolean;
  level?: number;
}

export function createWaterMaterial(opts: WaterOptions) {
  const material = new MeshBasicNodeMaterial({ transparent: true });

  if (opts.waves) {
    const world: N = (modelWorldMatrix as N).mul(vec4(positionLocal, 1)).xz;
    const ground: N = (texture(opts.heightTex, worldToUV(world)) as N).level(0).r;
    const inside: N = step(abs(world.x), HALF).mul(step(abs(world.y), HALF));
    const depth: N = mix(float(18), ground.negate(), inside);
    const calm: N = smoothstep(0.3, 4.5, depth).mul(smoothstep(140, 330, length(world.sub(U.camPos.xz))).oneMinus());
    material.positionNode = (positionLocal as N).add(vec3(0, waveSum(world).h.mul(calm), 0));
  }

  const wp: N = positionWorld;
  const t: N = U.time;
  const inside: N = step(abs(wp.x), HALF).mul(step(abs(wp.z), HALF));
  const ground: N = mix(float(-18), (texture(opts.heightTex, worldToUV(wp.xz)) as N).r, inside);
  const depth: N = wp.y.sub(ground);
  const dist: N = length(cameraPosition.sub(wp));

  const nm = (uvNode: N): N => (texture(opts.detail.waterNormal, uvNode) as N).xy.mul(2).sub(1);
  const flowUv: N = uv();
  const n1: N = opts.flow
    ? nm(flowUv.mul(vec2(0.9, 0.09)).sub(vec2(0, t.mul(0.17))))
    : nm(wp.xz.div(11).add(vec2(t.mul(0.017), t.mul(0.011))));
  const n2: N = opts.flow
    ? nm(flowUv.mul(vec2(2.1, 0.21)).sub(vec2(t.mul(0.02), t.mul(0.3))))
    : nm(wp.xz.div(29).sub(vec2(t.mul(0.009), t.mul(-0.014))));
  const n3: N = nm(wp.xz.div(3.3).add(vec2(t.mul(-0.031), t.mul(0.043))));
  const ripplesAmount: N = U.windStrength.mul(0.42).add(0.55);
  let slope: N = n1.mul(0.2).add(n2.mul(0.2)).add(n3.mul(0.09).mul(smoothstep(12, 70, dist).oneMinus())).mul(ripplesAmount);

  // Rain rings.
  const cellUv: N = wp.xz.mul(1.4);
  const cell: N = floor(cellUv).add(4096);
  const seed: N = hash(cell.x.add(cell.y.mul(8191)));
  const phase: N = fract(t.mul(1.3).add(seed));
  const centre: N = fract(cellUv).sub(0.5);
  const d: N = length(centre);
  const ring: N = d.sub(phase.mul(0.4));
  const rainWave: N = sin(ring.mul(52)).mul(smoothstep(0, 0.08, abs(ring)).oneMinus()).mul(float(1).sub(phase));
  slope = slope.add(centre.div(d.add(0.001)).mul(rainWave).mul(U.rain.mul(0.5)));

  let waveHeight: N = float(0);
  if (opts.waves) {
    const w = waveSum(wp.xz);
    const calm: N = smoothstep(0.3, 4.5, depth).mul(smoothstep(140, 330, dist).oneMinus());
    waveHeight = w.h.mul(calm);
    slope = slope.add(vec2(w.dx, w.dz).mul(calm).negate());
  }
  const flatten: N = smoothstep(120, 700, dist).mul(0.75);
  const normal: N = normalize(vec3(slope.x.mul(float(1).sub(flatten)), 1, slope.y.mul(float(1).sub(flatten))));

  const view: N = normalize(cameraPosition.sub(wp));
  const nv: N = max(dot(normal, view), 0);
  const fresnel: N = saturate(float(0.025).add(pow(float(1).sub(nv), 5).mul(0.975)));
  const refl: N = reflect(view.negate(), normal);
  const up: N = vec3(refl.x, abs(refl.y), refl.z);

  let reflection: N = skyGradient(up);
  if (opts.reflection) {
    opts.reflection.uvNode = opts.reflection.uvNode.add(normal.xz.mul(0.07));
    reflection = mix(opts.reflection.rgb, reflection, smoothstep(150, 420, dist));
  }

  const shade: N = cloudShadow(wp, opts.detail.clouds);
  const light: N = lightOnWater().mul(shade.mul(0.55).add(0.45));
  const depthMix: N = float(1).sub(exp(max(depth, 0).mul(-0.24)));
  let body: N = mix(vec3(0.075, 0.62, 0.56), vec3(0.006, 0.095, 0.27), depthMix).mul(light);
  body = body.add(vec3(0.05, 0.3, 0.3).mul(light).mul(saturate(waveHeight.mul(2.6))));

  const sparkle: N = pow(max(dot(refl, U.sunDir), 0), 420).mul(10).mul(U.sunStrength);
  const moonGlint: N = pow(max(dot(refl, U.moonDir), 0), 260).mul(1.6).mul(U.nightFactor);

  const foamNoise: N = (texture(opts.detail.macro, wp.xz.div(8).add(vec2(t.mul(0.018), t.mul(0.013)))) as N).r;
  const foamCells: N = (texture(opts.detail.macro, wp.xz.div(3.7).sub(vec2(t.mul(0.03), t.mul(0.008)))) as N).a;
  const shoreFoam: N = smoothstep(0.04, 0.75, depth).oneMinus().mul(smoothstep(0.42, 0.7, foamNoise.add(smoothstep(0, 0.42, depth).oneMinus().mul(0.45))));
  const bands: N = smoothstep(0.82, 1.0, sin(depth.mul(5.4).add(t.mul(1.8)).add(foamNoise.mul(4))))
    .mul(smoothstep(0.35, 1.8, depth).oneMinus())
    .mul(smoothstep(0.3, 0.6, foamCells));
  const foam: N = saturate(shoreFoam.add(bands.mul(0.6))).mul(opts.flow ? 0.55 : 1);

  // Sun glitter path and caustic light patterns in clear shallow water.
  const flicker: N = nm(wp.xz.div(1.6).add(vec2(t.mul(0.09), t.mul(-0.07))));
  const glitter: N = pow(max(dot(refl, U.sunDir), 0), 48)
    .mul(smoothstep(0.35, 0.7, abs(flicker.x).add(abs(flicker.y))))
    .mul(U.sunStrength)
    .mul(shade);
  const shallow: N = smoothstep(0.03, 0.4, depth).mul(smoothstep(0.9, 3.2, depth).oneMinus());
  const caustic: N = causticLines(
    nm(wp.xz.div(5.3).add(vec2(t.mul(0.045), t.mul(0.021)))),
    nm(wp.xz.div(3.7).sub(vec2(t.mul(0.033), t.mul(0.052)))),
  ).mul(shallow).mul(smoothstep(40, 110, dist).oneMinus());

  let color: N = mix(body, reflection, fresnel);
  color = color.add(vec3(0.7, 1.0, 0.85).mul(light).mul(caustic).mul(0.6));
  color = color.add(U.sunColor.mul(sparkle.add(glitter.mul(2.4)))).add(vec3(0.6, 0.72, 1).mul(moonGlint));
  color = mix(color, vec3(0.92, 0.96, 1).mul(light.mul(1.05)), foam);

  const alpha: N = saturate(
    float(1).sub(exp(max(depth, 0).mul(-0.95))).add(fresnel.mul(0.55)).add(foam).add(caustic.mul(0.4)),
  ).mul(smoothstep(-0.03, 0.07, depth));

  // Distant ocean outside the island fades into the fog.
  material.colorNode = vec4(color, 1);
  material.opacityNode = alpha;
  return material;
}

interface RibbonPoint {
  p: Vector3;
  dist: number;
}

function ribbon(points: RibbonPoint[], halfWidth: (i: number) => number) {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const dir = new Vector3();
  for (let i = 0; i < points.length; i++) {
    const a = points[Math.max(0, i - 1)].p;
    const b = points[Math.min(points.length - 1, i + 1)].p;
    dir.set(b.x - a.x, 0, b.z - a.z).normalize();
    const w = halfWidth(i);
    const { p, dist } = points[i];
    pos.push(p.x - dir.z * w, p.y, p.z + dir.x * w, p.x + dir.z * w, p.y, p.z - dir.x * w);
    uvs.push(0, dist, 1, dist);
    if (i > 0) {
      const k = i * 2;
      idx.push(k - 2, k - 1, k, k, k - 1, k + 1);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function densify(points: [number, number, number][], step: number): RibbonPoint[] {
  const out: RibbonPoint[] = [];
  let acc = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, az, ay] = points[i];
    const [bx, bz, by] = points[i + 1];
    const len = Math.hypot(bx - ax, bz - az, by - ay);
    const n = Math.max(1, Math.ceil(len / step));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push({ p: new Vector3(ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t), dist: acc + len * t });
    }
    acc += len;
  }
  const last = points[points.length - 1];
  out.push({ p: new Vector3(last[0], last[2], last[1]), dist: acc });
  return out;
}

function waterfallMaterial(detail: DetailTextures) {
  const material = new MeshBasicNodeMaterial({ transparent: true, side: DoubleSide, depthWrite: false });
  const u: N = uv();
  const t: N = U.time;
  const a: N = (texture(detail.macro, vec2(u.x.mul(1.7), u.y.mul(0.07).sub(t.mul(0.62)))) as N).r;
  const b: N = (texture(detail.macro, vec2(u.x.mul(3.3), u.y.mul(0.16).sub(t.mul(1.05)))) as N).g;
  const streak: N = smoothstep(0.36, 0.78, a.mul(0.62).add(b.mul(0.48)));
  const color: N = mix(vec3(0.22, 0.66, 0.82), vec3(1.05, 1.08, 1.12), streak).mul(lightOnWater().mul(1.05));
  material.colorNode = vec4(color, 1);
  material.opacityNode = saturate(streak.mul(0.35).add(0.66)).mul(smoothstep(0, 0.16, u.x)).mul(smoothstep(0.84, 1, u.x).oneMinus());
  return material;
}

function lavaMaterial(detail: DetailTextures, ribbonUv: boolean) {
  const material = new MeshBasicNodeMaterial({ side: DoubleSide });
  const t: N = U.time;
  const base: N = ribbonUv ? (uv() as N).mul(vec2(0.55, 0.035)) : (positionWorld as N).xz.div(26);
  const flow: N = ribbonUv ? vec2(0, t.mul(0.028).negate()) : vec2(t.mul(0.008), t.mul(0.005));
  const a: N = (texture(detail.macro, base.add(flow)) as N).r;
  const b: N = (texture(detail.macro, base.mul(2.7).add(flow.mul(2.1))) as N).a;
  const crust: N = smoothstep(0.34, 0.62, a.mul(0.66).add(float(1).sub(b).mul(0.36)));
  const pulse: N = sin(t.mul(1.4).add((positionWorld as N).x.mul(0.21))).mul(0.16).add(1);
  let color: N = mix(vec3(5.2, 1.35, 0.1).mul(pulse), vec3(0.085, 0.032, 0.028), crust);
  if (ribbonUv) {
    const edge: N = abs((uv() as N).x.sub(0.5)).mul(2);
    color = mix(color, vec3(0.1, 0.03, 0.02), smoothstep(0.7, 1, edge));
  }
  material.colorNode = vec4(color, 1);
  return material;
}

export class Water {
  readonly group = new Group();
  private sea: Mesh;
  private seaMaterials: MeshBasicNodeMaterial[] = [];
  private reflectionNode: N = null;
  readonly reflectionTarget: Object3D | null = null;
  /** Switched off by the graphics settings without rebuilding the material. */
  reflectionOn = true;
  private seaNear = true;
  private ticks = 0;
  private hf: Heightfield;
  readonly waterfallBase = new Vector3(-71.6, 20.4, -296);

  constructor(
    hf: Heightfield,
    heightTex: DataTexture,
    detail: DetailTextures,
    planarReflection: boolean,
    reflectionScale: number,
  ) {
    this.hf = hf;
    const seaGeo = new PlaneGeometry(1, 1, 200, 200);
    seaGeo.rotateX(-Math.PI / 2);
    // Concentrate vertices near the camera while still reaching the horizon.
    const pos = seaGeo.attributes.position as BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) * 2;
      const z = pos.getZ(i) * 2;
      const r = Math.max(Math.abs(x), Math.abs(z));
      const k = r > 0 ? (180 * r + 1700 * Math.pow(r, 4)) / r : 0;
      pos.setXYZ(i, x * k, 0, z * k);
    }
    seaGeo.computeBoundingSphere();

    if (planarReflection) {
      this.reflectionNode = reflector({ resolutionScale: reflectionScale });
      const target = this.reflectionNode.target as Object3D;
      target.rotateX(-Math.PI / 2);
      this.group.add(target);
      this.reflectionTarget = target;
      // The mirror re-renders the scene: skip that whenever no sea is around.
      const base = this.reflectionNode.reflector;
      const original = base.updateBefore.bind(base);
      let drawn = false;
      base.updateBefore = (frame: N) => {
        if (drawn && !(this.reflectionOn && this.seaNear)) return;
        drawn = true;
        return original(frame);
      };
    }
    const seaMaterial = createWaterMaterial({ heightTex, detail, waves: true, reflection: this.reflectionNode ?? undefined });
    this.seaMaterials.push(seaMaterial);
    this.sea = new Mesh(seaGeo, seaMaterial);
    this.sea.frustumCulled = false;
    this.group.add(this.sea);

    const lakeGeo = new CircleGeometry(LAKE.r + 9, 96);
    lakeGeo.rotateX(-Math.PI / 2);
    const lake = new Mesh(lakeGeo, createWaterMaterial({ heightTex, detail, waves: false }));
    lake.position.set(LAKE.x, LAKE.level, LAKE.z);
    this.group.add(lake);

    // River: split into flowing stretches and the waterfall.
    const riverMat = createWaterMaterial({ heightTex, detail, waves: false, flow: true });
    const fallMat = waterfallMaterial(detail);
    const points = densify(RIVER_POINTS, 3);
    let segment: RibbonPoint[] = [];
    let steep = false;
    const flush = () => {
      if (segment.length > 1) {
        const mesh = new Mesh(ribbon(segment, () => (steep ? 4.6 : RIVER_HALF_WIDTH + 1.6)), steep ? fallMat : riverMat);
        this.group.add(mesh);
      }
    };
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const mx = (a.p.x + b.p.x) / 2;
      const mz = (a.p.z + b.p.z) / 2;
      const hidden = Math.hypot(mx - LAKE.x, mz - LAKE.z) < LAKE.r - 6 || mz > 432;
      const isSteep = Math.abs(b.p.y - a.p.y) > Math.hypot(b.p.x - a.p.x, b.p.z - a.p.z) * 1.2;
      if (hidden || isSteep !== steep) {
        flush();
        segment = [];
        steep = isSteep;
      }
      if (hidden) continue;
      const lift = (p: RibbonPoint): RibbonPoint => ({ p: new Vector3(p.p.x, p.p.y - 0.06, p.p.z), dist: p.dist });
      if (segment.length === 0) segment.push(lift(a));
      segment.push(lift(b));
    }
    flush();

    // Lava lake and streams on the Glutberg.
    const craterY = hf.heightAt(VOLCANO.x, VOLCANO.z) + 3.2;
    const pool = new CircleGeometry(VOLCANO.craterRadius, 48);
    pool.rotateX(-Math.PI / 2);
    const poolMesh = new Mesh(pool, lavaMaterial(detail, false));
    poolMesh.position.set(VOLCANO.x, craterY, VOLCANO.z);
    this.group.add(poolMesh);

    const streamMat = lavaMaterial(detail, true);
    for (const [angle, reach, wobble] of [
      [2.25, 150, 0.16],
      [3.7, 105, 0.2],
      [0.75, 90, 0.14],
    ]) {
      const pts: RibbonPoint[] = [];
      let dist = 0;
      let prev: Vector3 | null = null;
      for (let r = 27; r <= reach; r += 2.2) {
        const a = angle + Math.sin(r * 0.07) * wobble + Math.sin(r * 0.19 + angle) * wobble * 0.3;
        const x = VOLCANO.x + Math.cos(a) * r;
        const z = VOLCANO.z + Math.sin(a) * r;
        let y = -Infinity;
        for (let s = -1.5; s <= 1.5; s += 1.5) y = Math.max(y, hf.heightAt(x - Math.sin(a) * s, z + Math.cos(a) * s));
        const p = new Vector3(x, y + 0.45, z);
        if (prev) dist += p.distanceTo(prev);
        prev = p;
        pts.push({ p, dist });
      }
      this.group.add(new Mesh(ribbon(pts, (i) => 1.4 + (i / pts.length) * 1.8), streamMat));
    }
  }

  /** Leaves grass, small props and particles (layer 1) out of the mirror image. */
  excludeFromReflection(camera: Camera) {
    this.reflectionNode?.reflector.getVirtualCamera(camera).layers.set(0);
  }

  update(camX: number, camZ: number) {
    this.sea.position.set(Math.round(camX / 8) * 8, 0, Math.round(camZ / 8) * 8);
    if (this.ticks++ % 20 === 0) this.seaNear = this.hasSeaNear(camX, camZ);
  }

  private hasSeaNear(x: number, z: number): boolean {
    for (const r of [0, 25, 55, 100, 160, 230]) {
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2;
        if (this.hf.heightAt(x + Math.cos(a) * r, z + Math.sin(a) * r) < -0.2) return true;
      }
    }
    return false;
  }

  dispose() {
    this.reflectionNode?.reflector?.dispose?.();
  }
}
