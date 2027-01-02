import { buildRegions } from "./regions";
import {
  attribute,
  float,
  mix,
  normalMap,
  positionWorld,
  sin,
  smoothstep,
  texture,
  uv,
  vec3,
  vec4,
} from "three/tsl";
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Group,
  IcosahedronGeometry,
  Material,
  Matrix4,
  Mesh,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  Color,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Footprint } from "../core/map";
import type { Colliders } from "./colliders";
import { buildLandmarks, type HouseOptions } from "./landmarks";
import type { Heightfield } from "./heightfield";
import { PATHS, RIVER, RIVER_POINTS } from "./layout";
import { mulberry32, simplex2 } from "./noise";
import type { PropTextures, Surface } from "./textures";
import { U } from "./uniforms";


type N = any;

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);

function surface(tex: Surface | null, color: number, roughness = 0.8, metalness = 0, glow = 0) {
  const mat = new MeshStandardNodeMaterial({ metalness });
  const c = new Color(color);
  let base: N = vec3(c.r, c.g, c.b);
  if (tex) base = base.mul((texture(tex.map, uv()) as N).rgb);
  mat.colorNode = vec4(base.mul(float(1).sub(U.wetness.mul(0.28))), 1);
  mat.roughnessNode = mix(float(roughness), float(Math.min(roughness, 0.24)), U.wetness);
  if (tex) mat.normalNode = normalMap(texture(tex.normalMap, uv()));
  if (glow > 0) mat.emissiveNode = base.mul(glow);
  return mat;
}

function glowMaterial(color: number, dayLevel: number, nightLevel: number) {
  const mat = new MeshStandardNodeMaterial({ metalness: 0.05, roughness: 0.12 });
  const c = new Color(color);
  mat.colorNode = vec4(mix(vec3(0.09, 0.16, 0.24), vec3(c.r, c.g, c.b).mul(0.6), U.nightFactor), 1);
  const flicker: N = sin(U.time.mul(3).add((positionWorld as N).x.mul(1.7))).mul(0.05).add(1);
  mat.emissiveNode = vec3(c.r, c.g, c.b).mul(mix(float(dayLevel), float(nightLevel), smoothstep(0.1, 0.7, U.nightFactor))).mul(flicker);
  return mat;
}

/** Box with UVs in metres so that textures keep a coherent scale. */
function box(w: number, h: number, d: number, uvScale = 2) {
  const g = new BoxGeometry(w, h, d);
  const uvA = g.attributes.uv as BufferAttribute;
  const dims = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  for (let f = 0; f < 6; f++) {
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uvA.setXY(i, uvA.getX(i) * (dims[f][0] / uvScale), uvA.getY(i) * (dims[f][1] / uvScale));
    }
  }
  return g;
}

function cylinder(rTop: number, rBottom: number, h: number, segments = 12, open = false) {
  const g = new CylinderGeometry(rTop, rBottom, h, segments, 1, open);
  const uvA = g.attributes.uv as BufferAttribute;
  const circ = Math.PI * (rTop + rBottom);
  for (let i = 0; i < uvA.count; i++) uvA.setXY(i, uvA.getX(i) * (circ / 2), uvA.getY(i) * (h / 2));
  return g;
}

/** Collects geometry per material and merges it into as few draw calls as possible. */
export class Builder {
  /** Keyed by material and map block, so that far-away blocks can be skipped. */
  private parts = new Map<string, { mat: Material; geos: BufferGeometry[] }>();
  frame = new Matrix4();

  at(x: number, y: number, z: number, ry = 0) {
    this.frame.compose(V(x, y, z), new Quaternion().setFromAxisAngle(V(0, 1, 0), ry), V(1, 1, 1));
  }

  add(mat: Material, geo: BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    const m = new Matrix4().compose(V(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz)), V(sx, sy, sz));
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(m).applyMatrix4(this.frame);
    for (const name of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(name)) g.deleteAttribute(name);
    g.computeBoundingBox();
    const box = g.boundingBox!;
    const key = `${mat.uuid}:${Math.round((box.min.x + box.max.x) / 280)}:${Math.round((box.min.z + box.max.z) / 280)}`;
    let entry = this.parts.get(key);
    if (!entry) this.parts.set(key, (entry = { mat, geos: [] }));
    entry.geos.push(g);
  }

  build(group: Group, shadows = true) {
    for (const { mat, geos } of this.parts.values()) {
      const merged = mergeGeometries(geos);
      if (!merged) continue;
      merged.computeBoundingSphere();
      const mesh = new Mesh(merged, mat);
      mesh.castShadow = shadows && !(mat as MeshBasicNodeMaterial).transparent;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
    this.parts.clear();
  }
}

/** Curved gable roof with upturned eaves, ridge along the local X axis. */
function curvedRoof(width: number, depth: number, rise: number, overhang: number, thickness = 0.14) {
  const nx = 14;
  const nt = 10;
  const halfW = width / 2 + overhang * 0.8;
  const halfD = depth / 2 + overhang;
  const drop = (overhang * rise) / (depth / 2);
  const height = (t: number, x: number) =>
    -drop + (rise + drop) * Math.pow(1 - t, 1.45) + Math.pow(t, 5) * 0.28 + Math.pow(Math.abs(x) / halfW, 4) * 0.32 * (0.35 + t * 0.65);
  const pos: number[] = [];
  const uvs: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[], ua: number[], ub: number[], uc: number[], ud: number[]) => {
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    uvs.push(...ua, ...ub, ...uc, ...ua, ...uc, ...ud);
  };
  const slant = Math.hypot(halfD, rise + drop);
  for (const side of [1, -1]) {
    const point = (i: number, j: number, off: number) => {
      const x = -halfW + (i / nx) * halfW * 2;
      const t = j / nt;
      return [x, height(t, x) + off, side * t * halfD];
    };
    const tex = (i: number, j: number) => [((i / nx) * halfW * 2) / 2.2, ((1 - j / nt) * slant) / 2.2];
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nt; j++) {
        const top = [point(i, j, thickness), point(i, j + 1, thickness), point(i + 1, j + 1, thickness), point(i + 1, j, thickness)];
        const bot = [point(i, j, 0), point(i + 1, j, 0), point(i + 1, j + 1, 0), point(i, j + 1, 0)];
        const t = [tex(i, j), tex(i, j + 1), tex(i + 1, j + 1), tex(i + 1, j)];
        if (side > 0) {
          quad(top[0], top[1], top[2], top[3], t[0], t[1], t[2], t[3]);
          quad(bot[0], bot[1], bot[2], bot[3], t[0], t[3], t[2], t[1]);
        } else {
          quad(top[0], top[3], top[2], top[1], t[0], t[3], t[2], t[1]);
          quad(bot[0], bot[3], bot[2], bot[1], t[0], t[1], t[2], t[3]);
        }
      }
      // Eave edge.
      const e0 = point(i, nt, 0);
      const e1 = point(i + 1, nt, 0);
      const e2 = point(i + 1, nt, thickness);
      const e3 = point(i, nt, thickness);
      if (side > 0) quad(e0, e1, e2, e3, [0, 0], [0.3, 0], [0.3, 0.06], [0, 0.06]);
      else quad(e1, e0, e3, e2, [0, 0], [0.3, 0], [0.3, 0.06], [0, 0.06]);
    }
    // Gable edges.
    for (const i of [0, nx]) {
      for (let j = 0; j < nt; j++) {
        const a = point(i, j, 0);
        const b = point(i, j + 1, 0);
        const c = point(i, j + 1, thickness);
        const d = point(i, j, thickness);
        const flip = (i === 0) === side > 0;
        if (flip) quad(a, b, c, d, [0, 0], [0.3, 0], [0.3, 0.06], [0, 0.06]);
        else quad(b, a, d, c, [0, 0], [0.3, 0], [0.3, 0.06], [0, 0.06]);
      }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  geo.computeVertexNormals();
  return { geo, height, halfW, halfD };
}

/** Triangular wall below a gable roof (at x = 0, spanning the z axis). */
function gable(depth: number, rise: number, profile: (t: number, x: number) => number, halfD: number) {
  const pos: number[] = [];
  const uvs: number[] = [];
  const n = 8;
  const half = depth / 2;
  for (let i = 0; i < n; i++) {
    for (const s of [1, -1]) {
      const z0 = s * (i / n) * half;
      const z1 = s * ((i + 1) / n) * half;
      const y0 = Math.max(0, profile(Math.abs(z0) / halfD, 0) + 0.02);
      const y1 = Math.max(0, profile(Math.abs(z1) / halfD, 0) + 0.02);
      const a = [0, 0, z0];
      const b = [0, 0, z1];
      const c = [0, y1, z1];
      const d = [0, y0, z0];
      const tris = s > 0 ? [a, c, b, a, d, c] : [a, b, c, a, c, d];
      for (const v of tris) {
        pos.push(...v);
        uvs.push(v[2] / 2, v[1] / 2);
      }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  geo.computeVertexNormals();
  return geo;
}

export interface SignPost {
  x: number;
  z: number;
  title: string;
  text: string;
}

export interface Pickup {
  id: string;
  x: number;
  z: number;
  item: string;
  count: number;
}

export const PICKUPS: Pickup[] = [
  { id: "p1", x: 28, z: 108, item: "trank", count: 1 },
  { id: "p2", x: -120, z: 70, item: "kugel", count: 3 },
  { id: "p3", x: -330, z: 60, item: "supertrank", count: 1 },
  { id: "p4", x: -262, z: -38, item: "superkugel", count: 3 },
  { id: "p5", x: -168, z: -58, item: "bonbon", count: 1 },
  { id: "p6", x: 462, z: 8, item: "ultrakugel", count: 2 },
  { id: "p7", x: 398, z: 92, item: "beleber", count: 1 },
  { id: "p8", x: 325, z: 296, item: "bonbon", count: 1 },
  { id: "p9", x: -33, z: -372, item: "ultrakugel", count: 2 },
  { id: "p10", x: 236, z: 478, item: "bonbon", count: 1 },
  { id: "p11", x: -152, z: 368, item: "superkugel", count: 3 },
  { id: "p12", x: 226, z: -168, item: "hypertrank", count: 1 },
  { id: "p13", x: -46, z: -222, item: "kraut", count: 2 },
  { id: "p14", x: 120, z: 20, item: "kugel", count: 5 },
];

export class Structures {
  readonly group = new Group();
  readonly signs: SignPost[] = [];
  readonly lanterns: Vector3[] = [];
  readonly flames: Vector3[] = [];
  readonly chimneys: Vector3[] = [];
  /** Building outlines for the world map. */
  readonly footprints: Footprint[] = [];
  private beam = new Group();
  private fountainY = 0;
  private m: Record<string, Material>;
  private rnd = mulberry32(31);

  constructor(
    private hf: Heightfield,
    private colliders: Colliders,
    props: PropTextures,
  ) {
    this.m = {
      plaster: surface(props.plaster, 0xfff6e8, 0.86),
      plasterBlue: surface(props.plaster, 0xd9ecf7, 0.86),
      plasterPink: surface(props.plaster, 0xffe3e6, 0.86),
      plasterYellow: surface(props.plaster, 0xffedbf, 0.86),
      wood: surface(props.wood, 0xffffff, 0.68),
      woodDark: surface(props.wood, 0x8a6a58, 0.7),
      roofRed: surface(props.roof, 0xe0533d, 0.5, 0.05),
      roofBlue: surface(props.roof, 0x3f7fd6, 0.45, 0.08),
      roofTeal: surface(props.roof, 0x2fa89a, 0.45, 0.08),
      roofPink: surface(props.roof, 0xf2719a, 0.45, 0.05),
      roofOrange: surface(props.roof, 0xf08a35, 0.5, 0.05),
      roofSlate: surface(props.roof, 0x5a6478, 0.42, 0.1),
      stone: surface(props.brick, 0xd8d2c6, 0.82),
      stoneDark: surface(props.brick, 0x8c847c, 0.85),
      sandstone: surface(props.brick, 0xe8c48c, 0.86),
      redstone: surface(props.brick, 0xc0704a, 0.86),
      vermilion: surface(null, 0xe5432b, 0.45),
      white: surface(null, 0xf6f4ee, 0.6),
      red: surface(null, 0xd63a3a, 0.5),
      dark: surface(null, 0x2a2a33, 0.55),
      gold: surface(null, 0xf1c14e, 0.28, 0.8),
      metal: surface(null, 0x8a93a3, 0.35, 0.85),
      green: surface(null, 0x3fae5a, 0.7),
      blue: surface(null, 0x3a78d0, 0.6),
      yellow: surface(null, 0xf4c430, 0.6),
      flowerA: surface(null, 0xff6f9f, 0.7, 0, 0.08),
      flowerB: surface(null, 0xffd23e, 0.7, 0, 0.08),
      flowerC: surface(null, 0x9d6cff, 0.7, 0, 0.08),
      glass: glowMaterial(0xffbe63, 0.02, 2.4),
      lantern: glowMaterial(0xffa640, 0.05, 4.2),
      orb: glowMaterial(0xff6a1f, 2.2, 4.5),
      water: surface(null, 0x2fb7c9, 0.04, 0.1),
      straw: surface(null, 0xd9b354, 0.92),
      soil: surface(null, 0x6b4a30, 0.95),
      leafLight: surface(null, 0x9fd35a, 0.75),
      pumpkin: surface(null, 0xef7a1a, 0.55),
    };
    this.buildVillage();
    this.buildTown();
    this.buildLighthouse();
    this.buildBridge();
    this.buildWilderness();
    this.rotors = this.buildLandmarks();
    this.buildNewRegions();
  }

  private rotors: Group[] = [];

  private buildLandmarks() {
    const b = new Builder();
    return buildLandmarks({
      hf: this.hf,
      colliders: this.colliders,
      group: this.group,
      b,
      createBuilder: () => new Builder(),
      m: this.m,
      lanterns: this.lanterns,
      flames: this.flames,
      box,
      cylinder,
      roof: curvedRoof,
      gable,
      house: (o) => this.house(b, o),
      fence: (points) => this.fence(b, points),
      signpost: (x, z, title, text, ry) => this.signpost(b, x, z, title, text, ry),
      footprint: (f) => this.footprints.push(f),
    }).rotors;
  }

  private buildNewRegions() {
    const b = new Builder();
    const paints = new Map<string, Material>();
    buildRegions({
      b,
      hf: this.hf,
      colliders: this.colliders,
      m: this.m,
      paint: (color, glow = 0) => {
        const key = `${color}:${glow}`;
        let mat = paints.get(key);
        if (!mat) paints.set(key, (mat = surface(null, color, 0.7, 0, glow)));
        return mat;
      },
      house: (x, z, ry, roof, walls, sign, floors) => this.house(b, { x, z, ry, w: sign ? 8.6 : 7.2, d: sign ? 6.6 : 5.8, h: 3.2, roof, walls, sign, floors }),
      signpost: (x, z, title, text, ry) => this.signpost(b, x, z, title, text, ry),
      lantern: (x, z) => this.stoneLantern(b, x, z),
      footprint: (x, z, w, d, ry, color) => this.footprints.push({ x, z, w, d, ry, color }),
    });
    b.build(this.group);
  }

  private ground(x: number, z: number) {
    return this.hf.heightAt(x, z);
  }

  private house(b: Builder, o: HouseOptions) {
    const m = this.m;
    const { w, d } = o;
    const tall = o.floors === 2;
    const h = o.h + (tall ? 2.3 : 0);
    const shutterColors: Record<string, string> = { roofRed: "red", roofBlue: "blue", roofTeal: "green", roofPink: "flowerA", roofOrange: "yellow", roofSlate: "blue" };
    const shutter = m[shutterColors[o.roof] ?? "green"];
    let base = -Infinity;
    for (const [cx, cz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
      [0, 0],
    ]) {
      base = Math.max(base, this.ground(o.x + (cx * w) / 2, o.z + (cz * d) / 2));
    }
    b.at(o.x, base, o.z, o.ry);
    this.colliders.addBox(o.x, o.z, w + 0.5, d + 0.5, o.ry);
    const roofColors: Record<string, string> = { roofRed: "#d9503c", roofBlue: "#3f7fd6", roofTeal: "#2fa89a", roofPink: "#ef6f9a", roofOrange: "#ee8a35", roofSlate: "#5a6478" };
    this.footprints.push({ x: o.x, z: o.z, w, d, ry: o.ry, color: roofColors[o.roof] ?? "#c96a4a" });

    b.add(m.stone, box(w + 0.35, 1.6, d + 0.35), 0, -0.45, 0);
    const wallBase = 0.35;
    b.add(m[o.walls ?? "plaster"], box(w, h, d), 0, wallBase + h / 2, 0);
    // Timber framing.
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) b.add(m.woodDark, box(0.24, h, 0.24), (sx * w) / 2, wallBase + h / 2, (sz * d) / 2);
    }
    for (const y of [wallBase + 0.12, wallBase + h - 0.1]) {
      b.add(m.woodDark, box(w + 0.14, 0.18, d + 0.14), 0, y, 0);
    }
    const rise = Math.min(2.6, d * 0.34);
    const roof = curvedRoof(w, d, rise, 0.75);
    b.add(m[o.roof], roof.geo, 0, wallBase + h, 0);
    for (const sx of [-1, 1]) {
      b.add(m[o.walls ?? "plaster"], gable(d, rise, roof.height, roof.halfD), (sx * w) / 2, wallBase + h, 0);
      b.add(m.woodDark, box(0.12, rise * 0.85, 0.12), sx * (w / 2 + 0.03), wallBase + h + rise * 0.42, 0);
      b.add(m.woodDark, cylinder(0.1, 0.16, 0.6, 8), sx * (roof.halfW - 0.15), wallBase + h + rise + 0.42, 0, 0, 0, -sx * 0.5);
    }
    b.add(m.woodDark, box(roof.halfW * 2 - 0.3, 0.24, 0.3), 0, wallBase + h + rise + 0.18, 0);
    // Ridge tiles, rafter ends under the eaves and round gable windows.
    for (let x = -roof.halfW + 0.3; x < roof.halfW - 0.2; x += 0.34) {
      b.add(m[o.roof], cylinder(0.13, 0.15, 0.3, 8), x, wallBase + h + roof.height(0, x) + 0.27, 0, 0, 0, Math.PI / 2);
    }
    for (let x = -w / 2 + 0.3; x <= w / 2 - 0.25; x += 0.62) {
      for (const sz of [-1, 1]) b.add(m.wood, box(0.1, 0.11, 0.5), x, wallBase + h - 0.03, sz * (d / 2 + 0.24));
    }
    for (const sx of [-1, 1]) {
      const gx = sx * (w / 2 + 0.09);
      const gy = wallBase + h + rise * 0.36;
      b.add(m.glass, cylinder(0.3, 0.3, 0.08, 18), gx, gy, 0, 0, 0, Math.PI / 2);
      b.add(m.woodDark, new TorusGeometry(0.32, 0.06, 8, 24), gx + sx * 0.03, gy, 0, 0, Math.PI / 2);
      b.add(m.woodDark, box(0.05, 0.6, 0.05), gx + sx * 0.05, gy, 0);
      b.add(m.woodDark, box(0.05, 0.05, 0.6), gx + sx * 0.05, gy, 0);
      // Diagonal braces of the timber frame.
      for (const sz of [-1, 1]) {
        b.add(m.woodDark, box(0.07, Math.hypot(1, o.h - 0.4), 0.13), sx * (w / 2 + 0.02), wallBase + o.h / 2, sz * (d / 2 - 0.62), -sz * Math.atan2(1, o.h - 0.4));
      }
    }
    // Flower pots beside the door and a rain barrel around the corner.
    for (const sx of [-1, 1]) {
      const px = sx * 1.45;
      b.add(m.redstone, cylinder(0.24, 0.17, 0.42, 10), px, wallBase - 0.02, d / 2 + 0.42);
      b.add(m.green, new IcosahedronGeometry(0.27, 1), px, wallBase + 0.34, d / 2 + 0.42);
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05;
        b.add(m[i % 2 ? "flowerA" : "flowerB"], new IcosahedronGeometry(0.06, 0), px + Math.cos(a) * 0.19, wallBase + 0.42 + (i % 3) * 0.07, d / 2 + 0.42 + Math.sin(a) * 0.19);
      }
    }
    b.add(m.wood, cylinder(0.34, 0.3, 0.95, 14), -w / 2 - 0.42, wallBase + 0.14, d / 2 - 0.7);
    for (const y of [-0.1, 0.4]) b.add(m.metal, cylinder(0.35, 0.35, 0.05, 14, true), -w / 2 - 0.42, wallBase + y, d / 2 - 0.7);
    b.add(m.water, new CircleGeometry(0.3, 16), -w / 2 - 0.42, wallBase + 0.62, d / 2 - 0.7, -Math.PI / 2);

    // Door with porch roof and step.
    const front = d / 2;
    b.add(m.woodDark, box(1.34, 2.28, 0.1), 0, wallBase + 1.12, front + 0.02);
    b.add(m.wood, box(1.1, 2.12, 0.12), 0, wallBase + 1.06, front + 0.05);
    b.add(m.gold, new SphereGeometry(0.06, 8, 6), 0.35, wallBase + 1.02, front + 0.14);
    b.add(m.stone, box(1.8, 0.2, 0.8), 0, wallBase - 0.12, front + 0.4);
    b.add(m.stone, box(2.1, 0.2, 1.1), 0, wallBase - 0.3, front + 0.55);
    b.add(m[o.roof], box(2.2, 0.1, 1.05), 0, wallBase + 2.55, front + 0.42, 0.34);
    for (const sx of [-1, 1]) b.add(m.woodDark, box(0.1, 0.1, 0.9), sx * 0.95, wallBase + 2.35, front + 0.4, -0.5);
    b.add(m.lantern, box(0.24, 0.34, 0.24), 0.95, wallBase + 1.85, front + 0.2);
    b.add(m.dark, box(0.3, 0.06, 0.3), 0.95, wallBase + 2.05, front + 0.2);

    const window = (x: number, y: number, z: number, ry: number, flowers: boolean) => {
      const q = new Quaternion().setFromAxisAngle(V(0, 1, 0), ry);
      const local = (dx: number, dy: number, dz: number) => V(dx, dy, dz).applyQuaternion(q).add(V(x, y, z));
      const part = (mat: Material, geo: BufferGeometry, dx: number, dy: number, dz: number) => {
        const p = local(dx, dy, dz);
        b.add(mat, geo, p.x, p.y, p.z, 0, ry, 0);
      };
      part(m.woodDark, box(1.26, 1.16, 0.08), 0, 0, 0.01);
      part(m.glass, box(1.08, 0.98, 0.08), 0, 0, 0.035);
      part(m.wood, box(0.07, 1, 0.05), 0, 0, 0.09);
      part(m.wood, box(1.08, 0.07, 0.05), 0, 0, 0.09);
      part(m.woodDark, box(1.45, 0.1, 0.2), 0, -0.62, 0.08);
      part(m.woodDark, box(1.45, 0.12, 0.16), 0, 0.64, 0.06);
      for (const sx of [-1, 1]) {
        part(shutter, box(0.32, 1.04, 0.07), sx * 0.81, 0, 0.05);
        for (let k = -2; k <= 2; k++) part(m.woodDark, box(0.24, 0.03, 0.03), sx * 0.81, k * 0.18, 0.095);
      }
      if (flowers) {
        part(m.wood, box(1.3, 0.22, 0.3), 0, -0.8, 0.18);
        const colors = ["flowerA", "flowerB", "flowerC"];
        for (let i = 0; i < 7; i++) {
          part(m.green, new IcosahedronGeometry(0.13, 0), -0.54 + i * 0.18, -0.68, 0.2);
          part(m[colors[i % 3]], new IcosahedronGeometry(0.075, 0), -0.54 + i * 0.18, -0.57 + (i % 2) * 0.05, 0.24);
        }
      }
    };
    const wy = wallBase + 1.6;
    if (w >= 6) for (const sx of [-1, 1]) window(sx * (w / 2 - 1.25), wy, front, 0, true);
    for (const sx of [-1, 1]) window((sx * w) / 2, wy, 0, (sx * Math.PI) / 2, false);
    window(-w / 4, wy, -front, Math.PI, false);
    window(w / 4, wy, -front, Math.PI, false);

    if (tall) {
      const upper = wallBase + o.h + 1.05;
      b.add(m.woodDark, box(w + 0.18, 0.2, d + 0.18), 0, wallBase + o.h, 0);
      for (const sx of [-1, 1]) {
        window(sx * (w / 2 - 1.25), upper, front, 0, false);
        window((sx * w) / 2, upper, 0, (sx * Math.PI) / 2, false);
      }
      window(0, upper, -front, Math.PI, true);
      // Balcony above the porch.
      const by = wallBase + o.h + 0.08;
      b.add(m.wood, box(2.3, 0.12, 0.95), 0, by, front + 0.5);
      for (let x = -1.05; x <= 1.06; x += 0.35) b.add(m.wood, box(0.07, 0.7, 0.07), x, by + 0.4, front + 0.93);
      b.add(m.woodDark, box(2.3, 0.1, 0.12), 0, by + 0.78, front + 0.93);
      b.add(m.woodDark, box(1, 1.9, 0.08), 0, by + 1.0, front + 0.02);
      b.add(m.glass, box(0.8, 1.66, 0.1), 0, by + 0.96, front + 0.03);
    }

    if (o.chimney !== false) {
      const cx = w * 0.28;
      b.add(m.redstone, box(0.6, rise + 1.1, 0.6), cx, wallBase + h + (rise + 1.1) / 2, -d * 0.2);
      b.add(m.stoneDark, box(0.76, 0.16, 0.76), cx, wallBase + h + rise + 1.15, -d * 0.2);
      this.chimneys.push(V(cx, wallBase + h + rise + 1.35, -d * 0.2).applyMatrix4(b.frame));
    }

    if (o.sign) {
      const sy = wallBase + h + 0.1;
      if (o.sign === "heart") {
        b.add(m.white, cylinder(0.78, 0.78, 0.16, 28), 0, sy, front + 0.62, Math.PI / 2);
        for (const sx of [-1, 1]) b.add(m.red, new SphereGeometry(0.24, 16, 10), sx * 0.19, sy + 0.14, front + 0.71, 0, 0, 0, 1, 1, 0.45);
        b.add(m.red, new ConeGeometry(0.4, 0.55, 4), 0, sy - 0.2, front + 0.71, 0, 0, Math.PI, 1, 1, 0.3);
      } else if (o.sign === "shop") {
        b.add(m.yellow, box(2.8, 0.82, 0.14), 0, sy + 0.05, front + 0.66);
        b.add(m.red, new SphereGeometry(0.3, 16, 10), -0.85, sy + 0.05, front + 0.75, 0, 0, 0, 1, 1, 0.4);
        b.add(m.white, box(0.62, 0.08, 0.08), -0.85, sy + 0.05, front + 0.86);
        for (let i = 0; i < 3; i++) b.add(m.blue, box(0.32, 0.4, 0.08), -0.1 + i * 0.48, sy + 0.05, front + 0.75);
        // Striped awning.
        for (let i = 0; i < 10; i++) {
          b.add(m[i % 2 ? "white" : "blue"], box(w / 10, 0.08, 1.7), -w / 2 + (i + 0.5) * (w / 10), wallBase + 2.72, front + 0.8, 0.28);
        }
      } else {
        b.add(m.white, cylinder(0.74, 0.74, 0.16, 28), 0, sy, front + 0.62, Math.PI / 2);
        b.add(m.green, new SphereGeometry(0.34, 16, 10), 0, sy, front + 0.72, 0, 0, 0.7, 1.4, 0.7, 0.35);
      }
    }
  }

  private stoneLantern(b: Builder, x: number, z: number) {
    const m = this.m;
    const y = this.ground(x, z);
    b.at(x, y, z);
    b.add(m.stone, cylinder(0.34, 0.42, 0.24, 6), 0, 0.1, 0);
    b.add(m.stone, cylinder(0.12, 0.16, 0.95, 8), 0, 0.68, 0);
    b.add(m.stone, cylinder(0.34, 0.24, 0.16, 6), 0, 1.22, 0);
    b.add(m.lantern, box(0.32, 0.34, 0.32), 0, 1.47, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(m.stone, box(0.07, 0.36, 0.07), sx * 0.18, 1.47, sz * 0.18);
    b.add(m.stoneDark, new ConeGeometry(0.52, 0.34, 6), 0, 1.82, 0);
    b.add(m.stoneDark, new SphereGeometry(0.1, 10, 8), 0, 2.04, 0);
    this.colliders.addCircle(x, z, 0.4);
    this.lanterns.push(V(x, y + 1.55, z));
  }

  private torii(b: Builder, x: number, z: number, ry: number, scale = 1) {
    const m = this.m;
    const y = this.ground(x, z);
    b.at(x, y, z, ry);
    const half = 2.6 * scale;
    for (const sx of [-1, 1]) {
      b.add(m.vermilion, cylinder(0.22 * scale, 0.27 * scale, 4.8 * scale, 14), sx * half, 2.3 * scale, 0, 0, 0, sx * 0.03);
      b.add(m.stoneDark, cylinder(0.38 * scale, 0.42 * scale, 0.5, 12), sx * half, 0.1, 0);
      const cx = x + Math.cos(ry) * sx * half;
      const cz = z - Math.sin(ry) * sx * half;
      this.colliders.addCircle(cx, cz, 0.35 * scale);
    }
    b.add(m.vermilion, box(half * 2 + 0.8, 0.28 * scale, 0.26 * scale), 0, 3.75 * scale, 0);
    b.add(m.vermilion, box(0.22, 0.8 * scale, 0.2), 0, 4.2 * scale, 0);
    const segs = 9;
    for (let i = 0; i < segs; i++) {
      const t = (i / (segs - 1)) * 2 - 1;
      const px = t * (half + 0.9 * scale);
      const py = 4.75 * scale + Math.pow(Math.abs(t), 3) * 0.42 * scale;
      const tilt = Math.sign(t) * Math.pow(Math.abs(t), 2) * 0.28;
      const len = ((half + 0.9 * scale) * 2) / (segs - 1) + 0.08;
      b.add(m.vermilion, box(len, 0.24 * scale, 0.42 * scale), px, py, 0, 0, 0, tilt);
      b.add(m.dark, box(len, 0.16 * scale, 0.52 * scale), px, py + 0.2 * scale, 0, 0, 0, tilt);
    }
  }

  private signpost(b: Builder, x: number, z: number, title: string, text: string, ry = 0) {
    const y = this.ground(x, z);
    b.at(x, y, z, ry);
    b.add(this.m.woodDark, box(0.14, 1.3, 0.14), 0, 0.6, 0);
    b.add(this.m.wood, box(1.2, 0.62, 0.1), 0, 1.35, 0.04);
    b.add(this.m.woodDark, box(1.34, 0.12, 0.18), 0, 1.72, 0.04);
    this.colliders.addCircle(x, z, 0.3);
    this.signs.push({ x, z, title, text });
  }

  private fence(b: Builder, points: [number, number][]) {
    for (let i = 0; i < points.length - 1; i++) {
      const [ax, az] = points[i];
      const [bx, bz] = points[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      const n = Math.max(1, Math.round(len / 1.5));
      const ry = -Math.atan2(bz - az, bx - ax);
      for (let k = 0; k <= n; k++) {
        const x = ax + ((bx - ax) * k) / n;
        const z = az + ((bz - az) * k) / n;
        b.at(x, this.ground(x, z), z, ry);
        b.add(this.m.white, box(0.13, 0.95, 0.13), 0, 0.4, 0);
        b.add(this.m.white, new ConeGeometry(0.11, 0.16, 4), 0, 0.95, 0);
        this.colliders.addCircle(x, z, 0.28);
        if (k < n) {
          b.add(this.m.white, box(len / n, 0.09, 0.05), len / n / 2, 0.68, 0);
          b.add(this.m.white, box(len / n, 0.09, 0.05), len / n / 2, 0.36, 0);
          this.colliders.addCircle(x + (bx - ax) / n / 2, z + (bz - az) / n / 2, 0.3);
        }
      }
    }
  }

  private bench(b: Builder, x: number, z: number, ry: number) {
    b.at(x, this.ground(x, z), z, ry);
    b.add(this.m.wood, box(1.8, 0.1, 0.55), 0, 0.46, 0);
    b.add(this.m.wood, box(1.8, 0.42, 0.08), 0, 0.84, -0.27, -0.15);
    for (const sx of [-1, 1]) b.add(this.m.dark, box(0.1, 0.46, 0.5), sx * 0.75, 0.22, 0);
    this.colliders.addBox(x, z, 1.8, 0.6, ry);
  }

  private stall(b: Builder, x: number, z: number, ry: number, color: string) {
    const m = this.m;
    b.at(x, this.ground(x, z), z, ry);
    b.add(m.wood, box(2.6, 0.9, 1.1), 0, 0.45, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(m.woodDark, box(0.1, 2.3, 0.1), sx * 1.25, 1.15, sz * 0.5);
    for (let i = 0; i < 8; i++) b.add(m[i % 2 ? "white" : color], box(0.36, 0.08, 1.6), -1.26 + i * 0.36, 2.36, 0.1, 0.22);
    const fruit = ["red", "yellow", "green", "flowerA"];
    for (let i = 0; i < 24; i++) {
      b.add(m[fruit[Math.floor(i / 6)]], new IcosahedronGeometry(0.12, 1), -1.05 + (i % 12) * 0.19, 1.0, i < 12 ? 0.1 : -0.22);
    }
    this.colliders.addBox(x, z, 2.7, 1.2, ry);
  }

  private crates(b: Builder, x: number, z: number) {
    const y = this.ground(x, z);
    b.at(x, y, z, this.rnd() * 3);
    b.add(this.m.wood, box(0.9, 0.9, 0.9, 1), 0, 0.45, 0);
    b.add(this.m.woodDark, box(0.7, 0.7, 0.7, 1), 0.2, 1.25, 0.05, 0, 0.5);
    b.add(this.m.wood, cylinder(0.42, 0.42, 1, 14), 1.1, 0.5, 0.2);
    b.add(this.m.metal, cylinder(0.44, 0.44, 0.07, 14, true), 1.1, 0.75, 0.2);
    b.add(this.m.metal, cylinder(0.44, 0.44, 0.07, 14, true), 1.1, 0.25, 0.2);
    this.colliders.addCircle(x, z, 0.7);
    this.colliders.addCircle(x + 1, z, 0.55);
  }

  private buildVillage() {
    const b = new Builder();
    const m = this.m;
    const face = (x: number, z: number, cx = 0, cz = 62) => Math.atan2(cx - x, cz - z);
    this.house(b, { x: -19, z: 39, ry: face(-19, 39, -8, 56), w: 11, d: 8, h: 3.9, roof: "roofTeal", sign: "lab", chimney: false });
    // Observatory dome on the lab.
    b.at(-28, this.ground(-28, 36), 36);
    b.add(m.white, cylinder(3, 3.2, 5.2, 24), 0, 2.3, 0);
    b.add(m.metal, new SphereGeometry(3.1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), 0, 4.9, 0);
    b.add(m.dark, cylinder(0.34, 0.44, 3.4, 12), 0.6, 6.9, 0.9, 0.75, 0, -0.35);
    b.add(m.glass, box(1, 1, 0.1), 0, 2.4, 3.1);
    this.colliders.addCircle(-28, 36, 3.4);

    this.house(b, { x: 15, z: 41, ry: face(15, 41, 14, 60), w: 10.5, d: 7.4, h: 3.6, roof: "roofPink", walls: "plasterPink", sign: "heart" });
    this.house(b, { x: 28, z: 69, ry: face(28, 69, 0, 64), w: 8.6, d: 6.6, h: 3.4, roof: "roofBlue", walls: "plasterBlue", sign: "shop" });
    this.house(b, { x: -31, z: 72, ry: face(-31, 72), w: 7.6, d: 6, h: 3, roof: "roofRed", floors: 2 });
    this.house(b, { x: -25, z: 91, ry: face(-25, 91), w: 7, d: 5.8, h: 3, roof: "roofOrange", walls: "plasterYellow" });
    this.house(b, { x: -8, z: 103, ry: face(-8, 103), w: 8, d: 6.2, h: 3.1, roof: "roofTeal" });
    this.house(b, { x: 23, z: 101, ry: face(23, 101), w: 7.4, d: 6, h: 3, roof: "roofRed", walls: "plasterPink" });
    this.house(b, { x: 36, z: 87, ry: face(36, 87), w: 6.8, d: 5.6, h: 3, roof: "roofOrange" });
    this.house(b, { x: 35, z: 45, ry: face(35, 45), w: 7, d: 5.6, h: 3, roof: "roofSlate", walls: "plasterBlue", floors: 2 });

    // Fountain at the village square.
    const fy = this.ground(0, 62);
    this.fountainY = fy;
    b.at(0, fy, 62);
    b.add(m.stone, cylinder(3, 3.2, 0.7, 28, true), 0, 0.3, 0);
    b.add(m.stone, new TorusGeometry(2.92, 0.22, 10, 40), 0, 0.66, 0, Math.PI / 2);
    b.add(m.water, new CircleGeometry(2.85, 40), 0, 0.52, 0, -Math.PI / 2);
    b.add(m.stone, cylinder(0.35, 0.55, 2, 12), 0, 1.2, 0);
    b.add(m.stone, cylinder(1.2, 0.6, 0.34, 24), 0, 2.2, 0);
    b.add(m.water, new CircleGeometry(1.08, 28), 0, 2.385, 0, -Math.PI / 2);
    b.add(m.gold, new SphereGeometry(0.34, 20, 14), 0, 2.85, 0);
    this.colliders.addCircle(0, 62, 3.35);
    this.flames.push(V(0, fy + 2.8, 62));

    this.torii(b, 3.5, 21, 0.06);
    for (const [x, z] of [
      [-5, 50],
      [7, 72],
      [-9, 68],
      [10, 53],
      [-1.5, 28],
      [8.5, 28],
      [-3, 91],
      [9, 118],
      [-1, 148],
    ]) {
      this.stoneLantern(b, x, z);
    }
    this.bench(b, -6.5, 62, Math.PI / 2);
    this.bench(b, 6.5, 66, -Math.PI / 2);
    this.stall(b, 19, 79, -2.4, "red");
    this.stall(b, -17, 63, 1.8, "green");
    this.crates(b, 26, 61);
    this.fence(b, [
      [-40, 62],
      [-40, 84],
      [-34, 98],
      [-20, 110],
    ]);
    this.fence(b, [
      [32, 101],
      [44, 92],
      [44, 76],
    ]);
    this.signpost(b, 7, 33, "Wegweiser", "↑ Nebelgipfel · Glutberg ↗\n← Flüsterwald · Spiegelsee ↖\n→ Goldsand-Wüste\n↓ Azurhafen", 0);
    this.signpost(b, -12, 80, "Sakurahain", "Das Dorf der tausend Blüten.\nSei freundlich zu allen Pokemuns!", 0.6);
    this.signpost(b, -55, 62, "Kirschbrücke", "Westwärts liegt der Flüsterwald.", 0.2);
    b.build(this.group);
  }

  private buildTown() {
    const b = new Builder();
    const m = this.m;
    const face = (x: number, z: number) => Math.atan2(-60 - x, 388 - z);
    this.house(b, { x: -84, z: 374, ry: 0.35, w: 9.6, d: 7, h: 3.5, roof: "roofPink", walls: "plasterPink", sign: "heart" });
    this.house(b, { x: -37, z: 372, ry: -0.45, w: 8.6, d: 6.6, h: 3.4, roof: "roofBlue", sign: "shop" });
    this.house(b, { x: -97, z: 399, ry: face(-97, 399), w: 7.4, d: 6, h: 3, roof: "roofRed", walls: "plasterYellow", floors: 2 });
    this.house(b, { x: -23, z: 396, ry: face(-23, 396), w: 7.4, d: 6, h: 3, roof: "roofTeal", walls: "plasterBlue" });
    this.house(b, { x: -74, z: 358, ry: 0.2, w: 7, d: 5.6, h: 3, roof: "roofOrange" });
    this.house(b, { x: -41, z: 351, ry: -0.6, w: 7, d: 5.6, h: 3.2, roof: "roofBlue", walls: "plasterPink", floors: 2 });
    this.house(b, { x: -12, z: 376, ry: -1, w: 6.8, d: 5.4, h: 2.9, roof: "roofSlate", walls: "plasterYellow" });
    this.house(b, { x: -106, z: 372, ry: 0.9, w: 6.8, d: 5.4, h: 2.9, roof: "roofTeal" });

    // Wooden pier.
    const deck = 1.45;
    const z0 = 408;
    const z1 = 474;
    b.at(-60, 0, 0);
    for (let z = z0; z < z1; z += 0.62) b.add(m.wood, box(5.2, 0.14, 0.56, 1.6), 0, deck - 0.07, z + 0.3);
    for (const sx of [-1, 1]) b.add(m.woodDark, box(0.24, 0.24, z1 - z0), sx * 2.3, deck - 0.24, (z0 + z1) / 2);
    for (let z = z0 + 2; z <= z1; z += 8) {
      for (const sx of [-1, 1]) {
        b.add(m.woodDark, cylinder(0.2, 0.22, 7, 10), sx * 2.5, deck - 3, z);
        b.add(m.woodDark, cylinder(0.13, 0.15, 1, 8), sx * 2.5, deck + 0.45, z);
        this.colliders.addCircle(-60 + sx * 2.55, z, 0.2);
      }
    }
    for (const z of [z0 + 20, z1 - 2]) {
      b.add(m.dark, box(0.12, 2.4, 0.12), 2.35, deck + 1.2, z);
      b.add(m.lantern, box(0.34, 0.42, 0.34), 2.35, deck + 2.55, z);
      b.add(m.dark, new ConeGeometry(0.34, 0.22, 4), 2.35, deck + 2.87, z, 0, Math.PI / 4);
      this.lanterns.push(V(-57.65, deck + 2.55, z));
    }
    this.hf.walkables.push({
      contains: (x, z) => Math.abs(x + 60) < 2.55 && z > z0 - 1 && z < z1,
      height: (_x, z) => (z < z0 + 1.5 ? Math.min(deck, this.ground(-60, z0 - 1) + ((z - z0 + 1) / 2.5) * 0.6) : deck),
    });

    // Little boats.
    const boat = (x: number, z: number, ry: number, sail: string) => {
      b.at(x, 0.05, z, ry);
      b.add(m.wood, new SphereGeometry(1, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0, 0.55, 0, 0, 0, 0, 1.25, 0.95, 3);
      b.add(m.white, new TorusGeometry(1, 0.08, 8, 40), 0, 0.55, 0, Math.PI / 2, 0, 0, 1.26, 3, 1);
      b.add(m.woodDark, box(2.1, 0.08, 4.4), 0, 0.36, 0);
      b.add(m.woodDark, cylinder(0.08, 0.1, 4, 8), 0, 2.4, 0.3);
      b.add(m[sail], new ConeGeometry(1.5, 3, 3), 0, 2.75, -0.45, 0, 0, 0, 0.06, 1, 1);
      this.colliders.addCircle(x, z, 2);
    };
    boat(-52, 446, 0.2, "white");
    boat(-69, 458, -0.3, "red");
    boat(-50, 470, 1.2, "yellow");

    this.crates(b, -66, 405);
    this.crates(b, -50, 403);
    this.stall(b, -74, 394, 1.9, "blue");
    for (const [x, z] of [
      [-64, 366],
      [-55, 380],
      [-68, 398],
      [-50, 396],
    ]) {
      this.stoneLantern(b, x, z);
    }
    this.bench(b, -52, 408, 0);
    this.signpost(b, -66, 352, "Azurhafen", "Die Stadt am Azurmeer.\nÖstlich weist der Leuchtturm den Weg.", -0.2);
    b.build(this.group);
  }

  private buildLighthouse() {
    const b = new Builder();
    const m = this.m;
    const x = 224;
    const z = 469;
    const y = this.ground(x, z);
    b.at(x, y, z);
    b.add(m.stone, cylinder(5, 5.6, 2, 20), 0, 0.2, 0);
    const tiers = 6;
    const height = 24;
    for (let i = 0; i < tiers; i++) {
      const r0 = 3.9 - (i / tiers) * 1.6;
      const r1 = 3.9 - ((i + 1) / tiers) * 1.6;
      b.add(m[i % 2 ? "red" : "white"], cylinder(r1, r0, height / tiers, 28), 0, 1.2 + (i + 0.5) * (height / tiers), 0);
      if (i > 0 && i < 5) {
        for (const a of [0.4, Math.PI + 0.4]) {
          const r = (r0 + r1) / 2;
          b.add(m.glass, box(0.6, 0.9, 0.2), Math.sin(a) * r, 1.2 + (i + 0.5) * (height / tiers), Math.cos(a) * r, 0, a);
        }
      }
    }
    b.add(m.woodDark, box(1.5, 2.4, 0.4), -2.1, 2.3, -3.1, 0, -2.55);
    const top = 1.2 + height;
    b.add(m.stoneDark, cylinder(3.4, 3, 0.45, 28), 0, top + 0.2, 0);
    b.add(m.metal, new TorusGeometry(3.25, 0.07, 8, 48), 0, top + 1.45, 0, Math.PI / 2);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      b.add(m.metal, cylinder(0.05, 0.05, 1.05, 6), Math.cos(a) * 3.25, top + 0.95, Math.sin(a) * 3.25);
    }
    b.add(m.lantern, cylinder(1.5, 1.5, 2.2, 16), 0, top + 1.55, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      b.add(m.dark, box(0.14, 2.3, 0.14), Math.cos(a) * 1.55, top + 1.55, Math.sin(a) * 1.55);
    }
    b.add(m.red, new ConeGeometry(2.3, 1.9, 28), 0, top + 3.6, 0);
    b.add(m.gold, new SphereGeometry(0.34, 16, 10), 0, top + 4.75, 0);
    this.colliders.addCircle(x, z, 5.4);
    this.footprints.push({ x, z, w: 9, d: 9, ry: 0, color: "#d63a3a", kind: "tower" });

    const beamMat = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, fog: false });
    const along: N = attribute("along", "float");
    beamMat.colorNode = vec4(vec3(1.0, 0.86, 0.55), 1);
    beamMat.opacityNode = float(1).sub(along).pow(1.6).mul(0.2).mul(U.nightFactor.add(U.cloudDark.mul(0.35)));
    for (const dir of [1, -1]) {
      const cone = new CylinderGeometry(7, 0.9, 90, 24, 1, true);
      const posA = cone.attributes.position;
      const alongA = new Float32Array(posA.count);
      for (let i = 0; i < posA.count; i++) alongA[i] = (posA.getY(i) + 45) / 90;
      cone.setAttribute("along", new BufferAttribute(alongA, 1));
      cone.rotateZ((-Math.PI / 2) * dir);
      cone.translate(45 * dir, 0, 0);
      const mesh = new Mesh(cone, beamMat);
      mesh.frustumCulled = false;
      this.beam.add(mesh);
    }
    this.beam.position.set(x, y + top + 1.6, z);
    this.group.add(this.beam);
    this.lanterns.push(V(x, y + top + 1.6, z));

    this.house(b, { x: 239, z: 450, ry: -0.9, w: 6.4, d: 5.2, h: 2.8, roof: "roofRed" });
    this.fence(b, [
      [202, 448],
      [196, 462],
      [204, 478],
      [220, 486],
    ]);
    this.signpost(b, 208, 441, "Möwenkap", "Der alte Leuchtturm.\nSeit 100 Jahren brennt hier jede Nacht ein Licht.", -0.3);
    this.bench(b, 207, 474, -2.2);
    b.build(this.group);
  }

  private buildBridge() {
    // Find where the forest road crosses the river.
    const path = PATHS[1].points;
    const out = { d: 0, y: 0 };
    let cx = -72;
    let cz = 51;
    let dx = -1;
    let dz = 0;
    let best = Infinity;
    for (let i = 0; i < path.length - 1; i++) {
      const [ax, az] = path[i];
      const [bx, bz] = path[i + 1];
      for (let t = 0; t <= 1; t += 0.02) {
        const x = ax + (bx - ax) * t;
        const z = az + (bz - az) * t;
        RIVER.query(x, z, 8, out);
        if (out.d < best) {
          best = out.d;
          cx = x;
          cz = z;
          const l = Math.hypot(bx - ax, bz - az);
          dx = (bx - ax) / l;
          dz = (bz - az) / l;
        }
      }
    }
    RIVER.query(cx, cz, 8, out);
    const water = best < 8 ? out.y : RIVER_POINTS[8][2];
    const half = 10.5;
    const hA = Math.max(this.ground(cx - dx * half, cz - dz * half), water + 0.7);
    const hB = Math.max(this.ground(cx + dx * half, cz + dz * half), water + 0.7);
    const deck = (t: number) => hA + (hB - hA) * t + Math.sin(Math.PI * t) * 1.25 + 0.05;
    const width = 4.2;
    const b = new Builder();
    const ry = Math.atan2(dx, dz);
    const planks = 40;
    for (let i = 0; i < planks; i++) {
      const t = (i + 0.5) / planks;
      const d = -half + t * half * 2;
      const slope = Math.atan2(deck(Math.min(1, t + 0.02)) - deck(Math.max(0, t - 0.02)), 0.04 * half * 2);
      b.at(cx + dx * d, deck(t), cz + dz * d, ry);
      b.add(this.m.wood, box(width, 0.16, (half * 2) / planks - 0.03, 1.5), 0, -0.08, 0, -slope);
      for (const sx of [-1, 1]) {
        b.add(this.m.vermilion, box(0.2, 0.34, (half * 2) / planks + 0.04), (sx * width) / 2, -0.12, 0, -slope);
        b.add(this.m.vermilion, box(0.14, 0.12, (half * 2) / planks + 0.05), (sx * width) / 2, 0.98, 0, -slope);
        if (i % 6 === 2) {
          b.add(this.m.vermilion, box(0.18, 1.05, 0.18), (sx * width) / 2, 0.5, 0);
          b.add(this.m.gold, new SphereGeometry(0.13, 10, 8), (sx * width) / 2, 1.12, 0);
        }
      }
    }
    for (const d of [-4, 4]) {
      b.at(cx + dx * d, water, cz + dz * d, ry);
      for (const sx of [-1, 1]) b.add(this.m.stoneDark, box(0.6, 4, 0.6), sx * 1.6, -0.7, 0);
    }
    this.hf.walkables.push({
      contains: (x, z) => {
        const rx = x - cx;
        const rz = z - cz;
        return Math.abs(rx * dx + rz * dz) < half && Math.abs(rx * dz - rz * dx) < width / 2;
      },
      height: (x, z) => deck(((x - cx) * dx + (z - cz) * dz + half) / (half * 2)),
    });
    // Railings.
    for (let d = -half + 1; d <= half - 1; d += 0.7) {
      for (const s of [-1, 1]) {
        this.colliders.addCircle(cx + dx * d + dz * s * (width / 2 + 0.25), cz + dz * d - dx * s * (width / 2 + 0.25), 0.22);
      }
    }
    b.build(this.group);
  }

  private buildWilderness() {
    const b = new Builder();
    const m = this.m;
    const rnd = this.rnd;

    // Glutschrein at the foot of the volcano.
    {
      const x = 268;
      const z = -200;
      const y = this.ground(x, z);
      b.at(x, y, z, -0.6);
      b.add(m.stoneDark, cylinder(6, 6.6, 0.8, 10), 0, -0.2, 0);
      b.add(m.stoneDark, box(2.2, 1.1, 1.4), 0, 0.7, -2.6);
      b.add(m.gold, cylinder(0.55, 0.7, 0.24, 12), 0, 1.36, -2.6);
      b.add(m.orb, new IcosahedronGeometry(0.46, 2), 0, 1.92, -2.6);
      for (const sx of [-1, 1]) {
        b.add(m.stone, cylinder(0.24, 0.34, 1.5, 8), sx * 3.2, 0.9, -1.2);
        b.add(m.dark, cylinder(0.55, 0.3, 0.34, 10), sx * 3.2, 1.8, -1.2);
        const p = V(sx * 3.2, 2.05, -1.2).applyMatrix4(b.frame);
        this.flames.push(p);
        this.lanterns.push(p.clone());
        this.colliders.addCircle(p.x, p.z, 0.5);
      }
      const altar = V(0, 0, -2.6).applyMatrix4(b.frame);
      this.colliders.addCircle(altar.x, altar.z, 1.3);
      this.torii(b, x - Math.sin(-0.6) * -8 - 6, z + 6, -0.75, 1.15);
      for (let i = 0; i < 9; i++) {
        const a = 2.4 + i * 0.5 + rnd() * 0.2;
        const px = x + Math.cos(a) * 10.5;
        const pz = z - Math.abs(Math.sin(a)) * 9.5;
        b.at(px, this.ground(px, pz), pz, rnd() * 6);
        b.add(m.stoneDark, new ConeGeometry(0.7 + rnd() * 0.5, 2.4 + rnd() * 2.4, 5), 0, 1.1, 0, (rnd() - 0.5) * 0.3, 0, (rnd() - 0.5) * 0.3);
        this.colliders.addCircle(px, pz, 0.8);
      }
    }

    // Desert ruins.
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const x = 456 + Math.cos(a) * 12;
      const z = 6 + Math.sin(a) * 12;
      const y = this.ground(x, z);
      const h = i % 3 === 0 ? 1.6 + rnd() : 4 + rnd() * 1.4;
      b.at(x, y, z, rnd() * 0.3);
      b.add(m.sandstone, box(1.5, 0.5, 1.5), 0, 0.1, 0);
      b.add(m.sandstone, cylinder(0.52, 0.6, h, 14), 0, h / 2, 0, (rnd() - 0.5) * 0.08, 0, (rnd() - 0.5) * 0.08);
      if (i % 3) b.add(m.sandstone, box(1.35, 0.4, 1.35), 0, h + 0.2, 0);
      this.colliders.addCircle(x, z, 0.75);
      if (i === 4) {
        b.at(x + 3, this.ground(x + 3, z + 2), z + 2, 0.7);
        b.add(m.sandstone, cylinder(0.55, 0.55, 3.6, 14), 0, 0.45, 0, 0, 0, Math.PI / 2);
        this.colliders.addCircle(x + 3, z + 2, 1.2);
      }
    }
    b.at(456, this.ground(456, 6), 6);
    b.add(m.sandstone, box(4, 0.5, 4), 0, 0.05, 0);
    b.add(m.sandstone, box(2.6, 0.5, 2.6), 0, 0.5, 0);
    b.add(m.gold, new IcosahedronGeometry(0.5, 0), 0, 1.5, 0);
    this.colliders.addCircle(456, 6, 1.8);

    // Oasis pond.
    {
      const y = this.ground(388, 82);
      b.at(388, y, 82);
      b.add(m.water, new CircleGeometry(6.5, 48), 0, 0.14, 0, -Math.PI / 2, 0, 0, 1.15, 0.9, 1);
      b.add(m.stone, new TorusGeometry(6.6, 0.34, 8, 56), 0, 0.02, 0, Math.PI / 2, 0, 0, 1.15, 0.9, 1);
    }

    // Natural stone arch across the canyon trail.
    {
      const x = 339;
      const z = 250;
      const y = this.ground(x, z);
      const arch = new TorusGeometry(15, 3.1, 14, 40, Math.PI);
      const pos = arch.attributes.position;
      const p = V();
      for (let i = 0; i < pos.count; i++) {
        p.fromBufferAttribute(pos, i);
        const k = simplex2(p.x * 0.3, p.y * 0.3 + p.z * 0.5) * 0.9;
        pos.setXYZ(i, p.x * (1 + k * 0.05), p.y + k * 0.6, p.z * (1 + k * 0.35));
      }
      arch.computeVertexNormals();
      b.at(x, y - 2, z, 0.12);
      b.add(m.redstone, arch);
      this.colliders.addCircle(x - 15, z + 1.8, 3.2);
      this.colliders.addCircle(x + 15, z - 1.8, 3.2);
    }
    this.signpost(b, 353, 142, "Rotfels-Canyon", "Vorsicht: steile Wände!\nDer Pfad führt durch die Schlucht.", -0.2);

    // Summit shrine in the mountains.
    this.torii(b, -30, -362, 0, 0.9);
    this.stoneLantern(b, -34, -368);
    this.stoneLantern(b, -26, -368);
    this.signpost(b, -25, -348, "Nebelgipfel", "Hier beginnen die Wolken.", -0.4);

    // Lanterns and signs along the roads.
    for (const [x, z] of [
      [-4, 200],
      [-22, 270],
      [-44, 332],
      [-112, 43],
      [-205, 28],
      [66, 61],
      [170, 45],
      [96, -44],
      [172, -110],
    ]) {
      this.stoneLantern(b, x + 2.6, z);
    }
    this.signpost(b, 205, -130, "Glutschrein", "Nur wer drei Siegel trägt,\ndarf den Wächter wecken.", -0.5);
    this.signpost(b, -286, 20, "Flüsterwald", "Lausche den Blättern.\nManche Pokemuns zeigen sich nur nachts.", 0.3);
    this.signpost(b, 392, 46, "Goldsand-Wüste", "Trink genug Wasser!\nDie Oase liegt südwestlich der Ruinen.", -0.2);
    this.signpost(b, -92, -104, "Spiegelsee", "Ruhe, bitte – hier spiegelt sich der Himmel.", 0.8);
    b.build(this.group);
  }

  get fountain() {
    return V(0, this.fountainY + 2.8, 62);
  }

  update(dt: number) {
    this.beam.rotation.y += dt * 0.55;
    for (const r of this.rotors) r.rotation.z += dt * (0.25 + U.windStrength.value * 0.9);
    this.beam.visible = U.nightFactor.value > 0.05 || U.cloudDark.value > 0.4;
  }
}
