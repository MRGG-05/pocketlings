import {
  attribute,
  cameraPosition,
  cameraViewMatrix,
  cos,
  dot,
  float,
  floor,
  length,
  max,
  mix,
  mod,
  normalize,
  positionGeometry,
  positionWorld,
  pow,
  select,
  sin,
  smoothstep,
  step,
  texture,
  transformNormalByViewMatrix,
  varying,
  vec3,
  vec4,
} from "three/tsl";
import {
  BufferAttribute,
  DataTexture,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshStandardNodeMaterial,
} from "three/webgpu";
import { mulberry32 } from "./noise";
import { worldToUV } from "./terrain";
import type { DetailTextures } from "./textures";
import { U } from "./uniforms";

 
type N = any;

interface Maps {
  splatA: DataTexture;
  height: DataTexture;
  detail: DetailTextures;
}

function instanced(positions: number[], extra: Record<string, [number[], number]>, count: number, tile: number, seed: number) {
  const geo = new InstancedBufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  for (const [name, [data, size]] of Object.entries(extra)) {
    geo.setAttribute(name, new BufferAttribute(new Float32Array(data), size));
  }
  const rnd = mulberry32(seed);
  const side = Math.ceil(Math.sqrt(count));
  const offsets = new Float32Array(count * 2);
  const randoms = new Float32Array(count * 4);
  const cell = tile / side;
  // Jittered grid, shuffled so that lowering the instance count thins evenly.
  const order = Array.from({ length: side * side }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  for (let i = 0; i < count; i++) {
    const c = order[i];
    offsets[i * 2] = ((c % side) + rnd()) * cell;
    offsets[i * 2 + 1] = (Math.floor(c / side) + rnd()) * cell;
    randoms.set([rnd(), rnd(), rnd(), rnd()], i * 4);
  }
  geo.setAttribute("aOffset", new InstancedBufferAttribute(offsets, 2));
  geo.setAttribute("aRand", new InstancedBufferAttribute(randoms, 4));
  geo.instanceCount = count;
  return geo;
}

/** Shared placement of a camera following, endlessly wrapping vegetation tile. */
function placement(maps: Maps, tile: number) {
  const off: N = attribute("aOffset", "vec2");
  const rnd: N = attribute("aRand", "vec4");
  const centre: N = U.playerPos.xz;
  const half = float(tile * 0.5);
  const w: N = (mod as N)(off.sub(centre).add(half), float(tile)).sub(half).add(centre);
  const uvS: N = worldToUV(w);
  const splat: N = (texture(maps.splatA, uvS) as N).level(0);
  const ground: N = (texture(maps.height, uvS) as N).level(0).r;
  const d: N = length(w.sub(centre));
  const fade: N = smoothstep(tile * 0.31, tile * 0.49, d).oneMinus();
  return { rnd, w, splat, ground, fade };
}

function grassMaterial(maps: Maps, tile: number) {
  const { rnd, w, splat, ground, fade } = placement(maps, tile);
  const lush: N = splat.r.add(splat.g.mul(0.45));
  const visible: N = step(rnd.w.mul(0.8).add(0.16), lush).mul(step(0.3, ground));
  const clump: N = (texture(maps.detail.macro, w.div(17)) as N).level(0).g;
  const tone: N = (texture(maps.detail.macro, w.div(210)) as N).level(0).g;
  const s: N = visible.mul(fade);

  const p: N = positionGeometry;
  const angle: N = rnd.x.mul(6.2831);
  const c: N = cos(angle);
  const sn: N = sin(angle);
  const rx: N = p.x.mul(c).sub(p.z.mul(sn));
  const rz: N = p.x.mul(sn).add(p.z.mul(c));
  // Knöchel- bis halbe Schienbeinhöhe, passend zur Figurengröße.
  const tall: N = float(0.16).add(rnd.y.mul(0.14)).add(clump.mul(clump).mul(0.2)).mul(float(1).sub(U.snowCover.mul(0.45)));

  const gust: N = sin(U.time.mul(1.1).add(w.x.mul(0.047)).add(w.y.mul(0.031))).mul(0.5).add(0.5);
  const sway: N = sin(U.time.mul(2.1).add(w.x.mul(0.31)).add(w.y.mul(0.23)).add(rnd.z.mul(2)))
    .mul(0.55)
    .add(sin(U.time.mul(3.7).add(w.x.mul(0.83)).sub(w.y.mul(0.57))).mul(0.22));
  const bend: N = sway.mul(0.35).add(gust.mul(0.7)).mul(U.windStrength).mul(p.y.mul(p.y)).mul(0.3);

  const toBlade: N = w.sub(U.playerPos.xz);
  const l: N = length(toBlade);
  const push: N = smoothstep(0.2, 1.15, l).oneMinus();
  const shove: N = toBlade.div(l.add(0.001)).mul(push.mul(0.45).mul(p.y));

  const position: N = vec3(
    w.x.add(rx.add(U.windDir.x.mul(bend)).add(shove.x).mul(s)),
    ground.sub(0.05).add(p.y.mul(tall).mul(float(1).sub(push.mul(0.62))).mul(s)),
    w.y.add(rz.add(U.windDir.y.mul(bend)).add(shove.y).mul(s)),
  );

  const root: N = vec3(0.075, 0.2, 0.028);
  const tipFresh: N = vec3(0.34, 0.62, 0.085);
  const tipWarm: N = vec3(0.6, 0.66, 0.13);
  let tip: N = mix(tipFresh, tipWarm, smoothstep(0.52, 0.85, tone));
  tip = mix(tip, vec3(0.13, 0.34, 0.07), splat.g);
  let color: N = mix(root, tip, pow(p.y, 0.85)).mul(rnd.z.mul(0.34).add(0.83)).mul(U.grassTint);
  color = mix(color, vec3(0.8, 0.86, 0.95), U.snowCover.mul(p.y).mul(0.85));
  color = color.mul(float(1).sub(U.wetness.mul(0.25)));
  const vColor: N = varying(color);
  const vTip: N = varying(p.y);

  const material = new MeshStandardNodeMaterial({ side: DoubleSide, metalness: 0 });
  material.positionNode = position;
  material.colorNode = vec4(vColor, 1);
  material.roughnessNode = mix(float(0.88), float(0.4), U.wetness);
  material.normalNode = transformNormalByViewMatrix(vec3(0, 1, 0), cameraViewMatrix);
  // Light shining through the blades when looking towards the sun.
  const view: N = normalize((positionWorld as N).sub(cameraPosition));
  const back: N = pow(max(dot(view, U.sunDir), 0), 4).mul(U.sunStrength);
  material.emissiveNode = vColor.mul(U.sunColor).mul(back.mul(vTip).mul(0.55));
  return material;
}

function tuftGeometry() {
  const pos: number[] = [];
  const blade = (angle: number, ox: number, oz: number, h: number, lean: number) => {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const pt = (x: number, y: number, z: number) => [ox + x * c - z * s, y, oz + x * s + z * c];
    const a = pt(-0.029, 0, 0);
    const b = pt(0.029, 0, 0);
    const d = pt(-0.021, 0.55 * h, lean * 0.35);
    const e = pt(0.021, 0.55 * h, lean * 0.35);
    const t = pt(0, h, lean);
    pos.push(...a, ...b, ...d, ...d, ...b, ...e, ...d, ...e, ...t);
  };
  blade(0.2, 0, 0, 1, 0.16);
  blade(2.3, 0.07, 0.04, 0.8, 0.22);
  blade(4.4, -0.05, 0.07, 0.68, 0.18);
  blade(1.4, -0.07, -0.06, 0.88, 0.12);
  blade(3.4, 0.06, -0.08, 0.6, 0.24);
  return pos;
}

function flowerGeometry() {
  const pos: number[] = [];
  const part: number[] = [];
  const push = (kind: number, ...tris: number[][]) => {
    for (const v of tris) {
      pos.push(...v);
      part.push(kind);
    }
  };
  push(0, [-0.008, 0, 0], [0.008, 0, 0], [0, 0.3, 0]);
  push(0, [0, 0, -0.008], [0, 0, 0.008], [0, 0.3, 0]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const p = (ang: number, r: number, y: number) => [Math.cos(ang) * r, y, Math.sin(ang) * r];
    push(1, [0, 0.3, 0], p(a - 0.45, 0.06, 0.315), p(a, 0.095, 0.33));
    push(1, [0, 0.3, 0], p(a, 0.095, 0.33), p(a + 0.45, 0.06, 0.315));
    push(2, [0, 0.332, 0], p(a, 0.028, 0.318), p(a + 1.05, 0.028, 0.318));
  }
  return { pos, part };
}

function flowerMaterial(maps: Maps, tile: number) {
  const { rnd, w, splat, ground, fade } = placement(maps, tile);
  const cluster: N = (texture(maps.detail.macro, w.div(31).add(0.4)) as N).level(0).b;
  const visible: N = step(0.6, splat.r)
    .mul(step(0.3, ground))
    .mul(smoothstep(0.5, 0.7, cluster.add(rnd.w.mul(0.18))))
    .mul(step(rnd.w, U.flowerAmount));
  const s: N = visible.mul(fade).mul(rnd.y.mul(0.6).add(0.75));
  const p: N = positionGeometry;
  const sway: N = sin(U.time.mul(2).add(w.x.mul(0.4)).add(w.y.mul(0.3))).mul(U.windStrength).mul(p.y).mul(0.14);
  const position: N = vec3(
    w.x.add(p.x.add(sway).mul(s)),
    ground.sub(0.02).add(p.y.mul(s).mul(float(0.8).add(rnd.x.mul(0.6)))),
    w.y.add(p.z.add(sway.mul(0.5)).mul(s)),
  );
  // Patches share a colour, chosen by a coarse grid.
  const patch: N = floor(w.x.div(11)).mul(7).add(floor(w.y.div(11)).mul(13));
  const pick: N = mod(patch.add(step(0.82, rnd.z).mul(2)), float(5));
  const petal: N = select(
    pick.lessThan(1),
    vec3(1.0, 0.26, 0.48),
    select(
      pick.lessThan(2),
      vec3(0.96, 0.95, 0.9),
      select(pick.lessThan(3), vec3(1.0, 0.68, 0.02), select(pick.lessThan(4), vec3(0.46, 0.22, 0.92), vec3(0.95, 0.07, 0.05))),
    ),
  );
  const part: N = attribute("aPart", "float");
  const color: N = select(part.lessThan(0.5), vec3(0.09, 0.3, 0.04), select(part.lessThan(1.5), petal, vec3(1.0, 0.55, 0.03)));
  const vColor: N = varying(color);
  const material = new MeshStandardNodeMaterial({ side: DoubleSide, metalness: 0, roughness: 0.6 });
  material.positionNode = position;
  material.colorNode = vec4(vColor, 1);
  material.normalNode = transformNormalByViewMatrix(vec3(0, 1, 0), cameraViewMatrix);
  material.emissiveNode = vColor.mul(0.07).mul(float(1).sub(U.nightFactor));
  return material;
}

const GRASS_TILE = 84;
const FLOWER_TILE = 70;
const MAX_TUFTS = 52000;
const MAX_FLOWERS = 3600;

export class Vegetation {
  readonly group = new Group();
  private grassGeo: InstancedBufferGeometry;
  private flowerGeo: InstancedBufferGeometry;
  private grass: Mesh;
  private flowers: Mesh;

  constructor(maps: Maps) {
    this.grassGeo = instanced(tuftGeometry(), {}, MAX_TUFTS, GRASS_TILE, 5);
    this.grass = new Mesh(this.grassGeo, grassMaterial(maps, GRASS_TILE));
    const flower = flowerGeometry();
    this.flowerGeo = instanced(flower.pos, { aPart: [flower.part, 1] }, MAX_FLOWERS, FLOWER_TILE, 9);
    this.flowers = new Mesh(this.flowerGeo, flowerMaterial(maps, FLOWER_TILE));
    for (const m of [this.grass, this.flowers]) {
      m.frustumCulled = false;
      m.receiveShadow = true;
      this.group.add(m);
    }
  }

  setDensity(density: number) {
    this.grassGeo.instanceCount = Math.floor(MAX_TUFTS * Math.max(0, Math.min(1, density)));
    this.flowerGeo.instanceCount = Math.floor(MAX_FLOWERS * Math.max(0.15, Math.min(1, density)));
    this.grass.visible = density > 0.01;
  }
}
