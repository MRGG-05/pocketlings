// Open-world ground details: instanced low-poly props with vertex colours,
// scattered per biome and culled by distance around the player.
import { attribute, cos, float, mix, normalWorld, positionLocal, saturate, sin, smoothstep, vec3, vec4 } from "three/tsl";
import {
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Euler,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  MeshStandardNodeMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { NPCS } from "../data/npcs";
import type { Colliders } from "./colliders";
import type { Heightfield } from "./heightfield";
import { LANDMARK_AREAS } from "./landmarks";
import { HALF, LAKE, RIVER, pathDistance } from "./layout";
import { fbm, mulberry32, simplex2 } from "./noise";
import { PICKUPS } from "./structures";
import { U } from "./uniforms";
import { inView, type View, viewChanged } from "./view-cull";

type N = any;
type Rnd = () => number;
type Paint = number | ((p: Vector3) => number);

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const tmp = new Color();

function matrix(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return new Matrix4().compose(V(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz)), V(sx, sy, sz));
}

/**
 * Turns a primitive into a mergeable piece with vertex colour, wind weight
 * (grows with height above `swayFrom`) and night glow.
 */
function piece(geo: BufferGeometry, color: Paint, m?: Matrix4, sway = 0, glow = 0, swayFrom = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (m) g.applyMatrix4(m);
  if (!g.attributes.normal) g.computeVertexNormals();
  const pos = g.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const fx = new Float32Array(pos.count * 2);
  const p = V();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    tmp.set(typeof color === "function" ? color(p) : color).toArray(colors, i * 3);
    fx[i * 2] = sway * Math.max(0, p.y - swayFrom);
    fx[i * 2 + 1] = glow;
  }
  g.setAttribute("color", new BufferAttribute(colors, 3));
  g.setAttribute("aFx", new BufferAttribute(fx, 2));
  if (g.attributes.uv) g.deleteAttribute("uv");
  return g;
}

/** Flat triangle list (blades, fronds) with soft upward normals. */
function blades(tris: number[], color: Paint, sway: number) {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(tris), 3));
  const n = new Float32Array(tris.length);
  for (let i = 0; i < n.length; i += 3) n.set([0, 1, 0], i);
  g.setAttribute("normal", new BufferAttribute(n, 3));
  return piece(g, color, undefined, sway);
}

const merge = (list: BufferGeometry[]) => mergeGeometries(list)!;

// ---------------------------------------------------------------------------
// Models (authored in metres, standing on y = 0)
// ---------------------------------------------------------------------------

function fern(rnd: Rnd) {
  const tris: number[] = [];
  for (let f = 0; f < 9; f++) {
    const a = (f / 9) * Math.PI * 2 + rnd() * 0.5;
    const len = 0.6 + rnd() * 0.35;
    const lift = 0.3 + rnd() * 0.25;
    const at = (t: number, side: number) => {
      const w = 0.14 * Math.sin(Math.PI * Math.min(0.95, t + 0.12)) * side;
      return [Math.cos(a) * len * t - Math.sin(a) * w, Math.sin(t * 2.4) * lift + 0.02, Math.sin(a) * len * t + Math.cos(a) * w];
    };
    for (let k = 0; k < 5; k++) {
      const t0 = k / 5;
      const t1 = (k + 1) / 5;
      tris.push(...at(t0, -1), ...at(t0, 1), ...at(t1, 0), ...at(t0, -1), ...at(t1, -0.9), ...at(t1, 0), ...at(t0, 1), ...at(t1, 0), ...at(t1, 0.9));
    }
  }
  return blades(tris, (p) => (p.y > 0.3 ? 0x7ccf4a : p.y > 0.15 ? 0x4f9e38 : 0x2f6d2c), 0.25);
}

function mushrooms(rnd: Rnd, cap: number, dots: boolean, glow = 0) {
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const s = i === 0 ? 1 : 0.45 + rnd() * 0.35;
    const x = i === 0 ? 0 : Math.cos(i * 2.2) * (0.18 + rnd() * 0.12);
    const z = i === 0 ? 0 : Math.sin(i * 2.2) * (0.18 + rnd() * 0.12);
    const h = 0.26 * s;
    parts.push(piece(new CylinderGeometry(0.035 * s, 0.055 * s, h, 7), 0xf3e9d2, matrix(x, h / 2, z), 0, glow * 0.3));
    parts.push(piece(new SphereGeometry(0.15 * s, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), cap, matrix(x, h - 0.01, z, 0, 0, 0, 1, 0.75, 1), 0, glow));
    parts.push(piece(new CircleGeometry(0.15 * s, 12), 0xe8d5b0, matrix(x, h - 0.012, z, Math.PI / 2), 0, glow * 0.6));
    if (dots) {
      for (let d = 0; d < 4; d++) {
        const a = d * 1.7 + i;
        parts.push(piece(new IcosahedronGeometry(0.022 * s, 0), 0xffffff, matrix(x + Math.cos(a) * 0.085 * s, h + 0.082 * s, z + Math.sin(a) * 0.085 * s, 0, 0, 0, 1, 0.5, 1)));
      }
    }
  }
  return merge(parts);
}

function log() {
  const bark = (p: Vector3) => (Math.abs(p.x) > 1.19 ? 0xc99a64 : p.y > 0.46 && simplex2(p.x * 2.4, p.z * 5) > 0.05 ? 0x5f8a34 : 0x6e4a30);
  const parts = [
    piece(new CylinderGeometry(0.27, 0.31, 2.4, 11, 6), bark, matrix(0, 0.25, 0, 0, 0, Math.PI / 2)),
    piece(new CylinderGeometry(0.07, 0.11, 0.5, 6), 0x6e4a30, matrix(0.35, 0.55, 0.1, 0.5, 0, -0.3)),
    piece(new IcosahedronGeometry(0.2, 1), 0x6fa83c, matrix(-0.55, 0.5, 0, 0, 0, 0, 1.6, 0.35, 1)),
  ];
  for (const x of [-1.21, 1.21]) {
    parts.push(piece(new CircleGeometry(0.17, 12), 0x9a6c3f, matrix(x, 0.25, 0, 0, x > 0 ? Math.PI / 2 : -Math.PI / 2, 0)));
  }
  return merge(parts);
}

function stump(rnd: Rnd) {
  const parts = [
    piece(new CylinderGeometry(0.3, 0.4, 0.55, 11, 1, true), 0x6b4730, matrix(0, 0.24, 0)),
    piece(new CircleGeometry(0.3, 14), 0xd2a66c, matrix(0, 0.516, 0, -Math.PI / 2)),
    piece(new CircleGeometry(0.19, 14), 0xb8864f, matrix(0, 0.518, 0, -Math.PI / 2)),
    piece(new CircleGeometry(0.09, 10), 0xd2a66c, matrix(0, 0.52, 0, -Math.PI / 2)),
  ];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + rnd();
    parts.push(piece(new ConeGeometry(0.11, 0.55, 6), 0x5e3d29, matrix(Math.cos(a) * 0.45, 0.05, Math.sin(a) * 0.45, Math.sin(a) * 1.35, 0, -Math.cos(a) * 1.35)));
  }
  return merge(parts);
}

function flowerBush(rnd: Rnd, petal: number) {
  const parts: BufferGeometry[] = [];
  const blobs: [number, number, number, number][] = [
    [0, 0.34, 0, 0.42],
    [0.34, 0.24, 0.1, 0.28],
    [-0.3, 0.22, -0.14, 0.27],
    [0.05, 0.22, -0.32, 0.24],
  ];
  const leaves: number[] = [];
  for (const [x, y, z, r] of blobs) {
    // Lumpy core plus many small leaf tips, so the bush reads as foliage.
    const core = new IcosahedronGeometry(r * 0.86, 2);
    const pos = core.attributes.position;
    const q = V();
    for (let i = 0; i < pos.count; i++) {
      q.fromBufferAttribute(pos, i);
      q.multiplyScalar(1 + simplex2(q.x * 11 + x * 7, q.z * 11 + q.y * 9) * 0.2);
      pos.setXYZ(i, q.x, q.y, q.z);
    }
    core.computeVertexNormals();
    parts.push(piece(core, (p) => (p.y > y + r * 0.35 ? 0x5fae3c : p.y > y - r * 0.2 ? 0x438a32 : 0x2b5f27), matrix(x, y, z, 0, rnd() * 6, 0, 1, 0.85, 1), 0.06));
    for (let i = 0; i < 46; i++) {
      const u = rnd() * Math.PI * 2;
      const v = Math.acos(1 - rnd() * 1.6);
      const dx = Math.cos(u) * Math.sin(v);
      const dy = Math.cos(v);
      const dz = Math.sin(u) * Math.sin(v);
      const cx = x + dx * r * 0.82;
      const cy = y + dy * r * 0.7;
      const cz = z + dz * r * 0.82;
      const w = 0.05 + rnd() * 0.035;
      leaves.push(cx - dz * w, cy, cz + dx * w, cx + dz * w, cy, cz - dx * w, cx + dx * 0.14, cy + dy * 0.12 + 0.03, cz + dz * 0.14);
    }
    for (let i = 0; i < 9; i++) {
      const u = rnd() * Math.PI * 2;
      const v = rnd() * 1.25;
      const fx = x + Math.cos(u) * Math.sin(v) * r;
      const fy = y + Math.cos(v) * r * 0.86;
      const fz = z + Math.sin(u) * Math.sin(v) * r;
      parts.push(piece(new IcosahedronGeometry(0.055, 0), petal, matrix(fx, fy, fz, rnd(), rnd(), rnd(), 1, 0.6, 1), 0.06));
      if (i % 3 === 0) parts.push(piece(new IcosahedronGeometry(0.024, 0), 0xffe066, matrix(fx, fy + 0.035, fz), 0.06));
    }
  }
  parts.push(blades(leaves, (p) => (p.y > 0.45 ? 0x86d455 : p.y > 0.22 ? 0x5cae3e : 0x3c7d30), 0.07));
  return merge(parts);
}

/** Stems with five-petal blossoms; `spike` builds lupine-like flower candles. */
function flowerClump(rnd: Rnd, petals: number[], spike = false) {
  const parts: BufferGeometry[] = [];
  const leaves: number[] = [];
  for (let i = 0; i < 13; i++) {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * 0.5;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const h = (spike ? 0.38 : 0.24) + rnd() * 0.22;
    const color = petals[i % petals.length];
    parts.push(piece(new CylinderGeometry(0.007, 0.009, h, 4), 0x4c8a32, matrix(x, h / 2, z), 0.2));
    leaves.push(x, 0.02, z, x + 0.13 * Math.cos(a), 0.14, z + 0.13 * Math.sin(a), x + 0.03, 0.02, z + 0.03);
    if (spike) {
      for (let k = 0; k < 5; k++) {
        parts.push(piece(new IcosahedronGeometry(0.038 - k * 0.005, 0), color, matrix(x, h - 0.02 + k * 0.045, z), 0.2));
      }
    } else {
      for (let k = 0; k < 5; k++) {
        const b = (k / 5) * Math.PI * 2;
        parts.push(piece(new IcosahedronGeometry(0.034, 0), color, matrix(x + Math.cos(b) * 0.038, h, z + Math.sin(b) * 0.038, 0, -b, 0, 1.3, 0.35, 0.9), 0.2));
      }
      parts.push(piece(new IcosahedronGeometry(0.022, 0), 0xffc61a, matrix(x, h + 0.014, z), 0.2));
    }
  }
  parts.push(blades(leaves, 0x58a437, 0.12));
  return merge(parts);
}

function tallGrass(rnd: Rnd, base: number, tip: number) {
  const tris: number[] = [];
  for (let i = 0; i < 22; i++) {
    const a = rnd() * Math.PI * 2;
    const r = rnd() * 0.32;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const h = 0.45 + rnd() * 0.45;
    const lx = Math.cos(a) * (0.08 + rnd() * 0.18);
    const lz = Math.sin(a) * (0.08 + rnd() * 0.18);
    const wx = -Math.sin(a) * 0.028;
    const wz = Math.cos(a) * 0.028;
    tris.push(x - wx, 0, z - wz, x + wx, 0, z + wz, x + lx, h, z + lz);
  }
  return blades(tris, (p) => (p.y > 0.45 ? tip : p.y > 0.2 ? 0x6aa832 : base), 0.3);
}

function reeds(rnd: Rnd) {
  const parts: BufferGeometry[] = [];
  const tris: number[] = [];
  for (let i = 0; i < 18; i++) {
    const a = rnd() * Math.PI * 2;
    const r = rnd() * 0.55;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const h = 0.8 + rnd() * 0.8;
    const lx = (rnd() - 0.5) * 0.3;
    const lz = (rnd() - 0.5) * 0.3;
    tris.push(x - 0.022, -0.35, z, x + 0.022, -0.35, z, x + lx, h, z + lz);
    tris.push(x, -0.35, z - 0.022, x, -0.35, z + 0.022, x + lx, h, z + lz);
    if (i % 4 === 0) {
      parts.push(piece(new CylinderGeometry(0.012, 0.012, h + 0.45, 4), 0x6f8f3a, matrix(x, (h + 0.45) / 2 - 0.2, z), 0.14));
      parts.push(piece(new CylinderGeometry(0.045, 0.045, 0.26, 7), 0x7a4a26, matrix(x, h + 0.2, z), 0.14));
      parts.push(piece(new ConeGeometry(0.012, 0.14, 4), 0xd9c27a, matrix(x, h + 0.4, z), 0.14));
    }
  }
  parts.push(blades(tris, (p) => (p.y > 0.8 ? 0xb8cf5a : p.y > 0.25 ? 0x6fa63a : 0x3f7430), 0.16));
  return merge(parts);
}

function lilyPads(rnd: Rnd, flower: boolean) {
  const parts: BufferGeometry[] = [];
  const spots: [number, number, number][] = [
    [0, 0, 0.42],
    [0.62, 0.25, 0.3],
    [-0.35, 0.55, 0.26],
    [-0.45, -0.4, 0.34],
  ];
  for (const [x, z, r] of spots) {
    parts.push(
      piece(new CircleGeometry(r, 18, rnd() * 6, Math.PI * 1.82), (p) => (Math.hypot(p.x - x, p.z - z) > r * 0.6 ? 0x2f8a3a : 0x55b04a), matrix(x, 0.02 + rnd() * 0.008, z, -Math.PI / 2)),
    );
  }
  if (flower) {
    for (let ring = 0; ring < 2; ring++) {
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + ring * 0.45;
        const tilt = 0.95 - ring * 0.5;
        parts.push(
          piece(new ConeGeometry(0.055, 0.22, 5), ring ? 0xffe3f0 : 0xff86bd, matrix(Math.cos(a) * (0.085 - ring * 0.04), 0.1 + ring * 0.03, Math.sin(a) * (0.085 - ring * 0.04), Math.sin(a) * tilt, 0, -Math.cos(a) * tilt, 1, 1, 0.45), 0, 0.12),
        );
      }
    }
    parts.push(piece(new IcosahedronGeometry(0.05, 0), 0xffd23e, matrix(0, 0.14, 0), 0, 0.2));
  }
  return merge(parts);
}

function pebbles(rnd: Rnd, shades: number[]) {
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const s = 0.04 + rnd() * rnd() * 0.16;
    const a = rnd() * Math.PI * 2;
    const r = rnd() * 0.6;
    parts.push(piece(new IcosahedronGeometry(s, 0), shades[i % shades.length], matrix(Math.cos(a) * r, s * 0.35, Math.sin(a) * r, rnd() * 3, rnd() * 3, 0, 1.2, 0.7, 1)));
  }
  return merge(parts);
}

function beachTreasures() {
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    parts.push(piece(new ConeGeometry(0.075, 0.3, 6), 0xff8a4a, matrix(Math.sin(a) * 0.13, 0.045, Math.cos(a) * 0.13, Math.PI / 2, 0, -a, 1, 1, 0.5)));
  }
  parts.push(piece(new IcosahedronGeometry(0.085, 1), 0xff9f5a, matrix(0, 0.045, 0, 0, 0, 0, 1, 0.55, 1)));
  const shell = (x: number, z: number, c: number) => {
    for (let k = 0; k < 6; k++) {
      const a = (k / 5 - 0.5) * 2.2;
      parts.push(piece(new ConeGeometry(0.035, 0.17, 5), k % 2 ? 0xffffff : c, matrix(x + Math.sin(a) * 0.07, 0.035, z + Math.cos(a) * 0.07, Math.PI / 2, 0, -a, 1, 1, 0.6)));
    }
  };
  shell(0.55, 0.2, 0xffc2d4);
  shell(-0.4, -0.45, 0xcdb4ff);
  return merge(parts);
}

function dryBush(rnd: Rnd) {
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 14; i++) {
    const a = rnd() * Math.PI * 2;
    const tilt = 0.3 + rnd() * 0.9;
    const len = 0.4 + rnd() * 0.45;
    const dx = Math.cos(a) * Math.sin(tilt);
    const dz = Math.sin(a) * Math.sin(tilt);
    parts.push(piece(new CylinderGeometry(0.006, 0.02, len, 4), i % 3 ? 0x8a6a42 : 0xb89a62, matrix((dx * len) / 2, (Math.cos(tilt) * len) / 2, (dz * len) / 2, Math.sin(a) * tilt, 0, -Math.cos(a) * tilt), 0.12));
  }
  return merge(parts);
}

function bones() {
  const c = 0xf1e9d6;
  const parts = [
    piece(new SphereGeometry(0.26, 12, 10), c, matrix(0, 0.16, 0.75, 0.3, 0, 0, 0.9, 0.75, 1.15)),
    piece(new SphereGeometry(0.06, 8, 6), 0x3a2e24, matrix(0.11, 0.22, 0.97)),
    piece(new SphereGeometry(0.06, 8, 6), 0x3a2e24, matrix(-0.11, 0.22, 0.97)),
    piece(new ConeGeometry(0.07, 0.55, 7), c, matrix(0.34, 0.28, 0.7, 0, 0, -1.1)),
    piece(new ConeGeometry(0.07, 0.55, 7), c, matrix(-0.34, 0.28, 0.7, 0, 0, 1.1)),
  ];
  for (let i = 0; i < 5; i++) {
    const s = 1 - i * 0.12;
    for (const side of [-1, 1]) {
      parts.push(piece(new CylinderGeometry(0.022, 0.035, 0.6 * s, 6), c, matrix(side * 0.2 * s, 0.22 * s, 0.25 - i * 0.24, 0, 0, side * 0.75)));
    }
    parts.push(piece(new IcosahedronGeometry(0.07 * s, 0), c, matrix(0, 0.05, 0.25 - i * 0.24)));
  }
  return merge(parts);
}

function crystals(rnd: Rnd, a: number, b: number, glow: number) {
  const parts = [piece(new IcosahedronGeometry(0.34, 0), 0x6a6570, matrix(0, 0.05, 0, 0, 0, 0, 1.4, 0.55, 1.2))];
  for (let i = 0; i < 6; i++) {
    const ang = i * 1.9 + rnd();
    const tilt = i === 0 ? 0.08 : 0.35 + rnd() * 0.45;
    const h = i === 0 ? 1.05 : 0.35 + rnd() * 0.5;
    const r = i === 0 ? 0 : 0.22;
    parts.push(piece(new CylinderGeometry(0.001, 0.09 + rnd() * 0.04, h, 6), i % 2 ? a : b, matrix(Math.cos(ang) * r, h * 0.45, Math.sin(ang) * r, Math.sin(ang) * tilt, 0, -Math.cos(ang) * tilt), 0, glow));
  }
  return merge(parts);
}

function snowRock(rnd: Rnd) {
  const g = new IcosahedronGeometry(0.8, 2);
  const pos = g.attributes.position;
  const p = V();
  const seed = rnd() * 9;
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    const k = 1 + simplex2(p.x * 2 + seed, p.y * 2 + p.z * 1.4) * 0.3;
    pos.setXYZ(i, p.x * k * 1.2, p.y * k * 0.7 + 0.2, p.z * k);
  }
  g.computeVertexNormals();
  return piece(g, (q) => (q.y > 0.42 + simplex2(q.x * 3, q.z * 3) * 0.14 ? 0xf2f6ff : q.y > 0.1 ? 0x8b8d98 : 0x666a74));
}

function lavaRock(rnd: Rnd) {
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const s = 0.16 + rnd() * 0.3;
    const x = (rnd() - 0.5) * 0.9;
    const z = (rnd() - 0.5) * 0.9;
    parts.push(piece(new IcosahedronGeometry(s, 0), 0x2a2026, matrix(x, s * 0.45, z, rnd(), rnd(), rnd())));
    parts.push(piece(new IcosahedronGeometry(s * 0.45, 0), 0xff5a0a, matrix(x, s * 0.95, z, rnd(), rnd(), rnd(), 1.2, 0.4, 0.5), 0, 1));
  }
  return merge(parts);
}

// ---------------------------------------------------------------------------
// Scattering and culling
// ---------------------------------------------------------------------------

function propMaterial() {
  const mat = new MeshStandardNodeMaterial({ metalness: 0, roughness: 0.75, side: DoubleSide });
  const fx: N = attribute("aFx", "vec2");
  const base: N = attribute("color", "vec3");
  const p: N = positionLocal;
  // Instancing runs before positionNode, so p is already in world space.
  const wind: N = sin(U.time.mul(1.9).add(p.x.mul(0.55)).add(p.z.mul(0.4))).add(cos(U.time.mul(3.1).add(p.z.mul(1.1))).mul(0.35));
  const amp: N = fx.x.mul(U.windStrength).mul(0.22);
  mat.positionNode = p.add(vec3(wind.mul(amp).mul(U.windDir.x.add(0.25)), float(0), wind.mul(amp).mul(U.windDir.y.add(0.25))));
  const snow: N = U.snowCover.mul(smoothstep(0.45, 0.9, (normalWorld as N).y));
  const color: N = mix(base.mul(float(1).sub(U.wetness.mul(0.28))), vec3(0.86, 0.9, 0.98), saturate(snow.mul(0.85)));
  mat.colorNode = vec4(color, 1);
  mat.roughnessNode = mix(float(0.78), float(0.32), U.wetness);
  mat.emissiveNode = base.mul(fx.y.mul(U.nightFactor.mul(1.5).add(0.12)));
  return mat;
}

interface Field {
  mesh: InstancedMesh;
  matrices: Float32Array;
  xz: Float32Array;
  radius: number;
}

interface Kind {
  geo: BufferGeometry;
  radius: number;
  shadow?: boolean;
  collider?: number;
}

export class Props {
  readonly group = new Group();
  private fields: Field[] = [];
  private lastX = Infinity;
  private lastZ = Infinity;
  private scale = 1;
  private view: View | null = null;
  readonly total: number;

  constructor(
    private hf: Heightfield,
    private colliders: Colliders,
  ) {
    const rnd = mulberry32(9001);
    const kinds: Record<string, Kind> = {
      fern: { geo: fern(rnd), radius: 62 },
      redShroom: { geo: mushrooms(rnd, 0xe8413c, true), radius: 55 },
      brownShroom: { geo: mushrooms(rnd, 0xa86a35, false), radius: 55 },
      glowShroom: { geo: mushrooms(rnd, 0x49d8ff, true, 1), radius: 80 },
      log: { geo: log(), radius: 110, shadow: true, collider: 0.55 },
      stump: { geo: stump(rnd), radius: 95, shadow: true, collider: 0.4 },
      pinkBush: { geo: flowerBush(rnd, 0xff6fae), radius: 90, shadow: true },
      whiteBush: { geo: flowerBush(rnd, 0xfdf6ff), radius: 90, shadow: true },
      blueBush: { geo: flowerBush(rnd, 0x6f8cff), radius: 90, shadow: true },
      tallGrass: { geo: tallGrass(rnd, 0x3f7f2a, 0xc6e05a), radius: 60 },
      tulips: { geo: flowerClump(rnd, [0xff3b30, 0xff8a1e, 0xffd21e]), radius: 62 },
      daisies: { geo: flowerClump(rnd, [0xffffff, 0xffffff, 0xff9ec8]), radius: 62 },
      lupines: { geo: flowerClump(rnd, [0x7a4cff, 0x4c7dff, 0xd14cff], true), radius: 66 },
      dryGrass: { geo: tallGrass(rnd, 0x8a6f34, 0xe8cf78), radius: 70 },
      reeds: { geo: reeds(rnd), radius: 95 },
      lily: { geo: lilyPads(rnd, false), radius: 100 },
      lilyFlower: { geo: lilyPads(rnd, true), radius: 120 },
      pebbles: { geo: pebbles(rnd, [0x9b978e, 0xc4beb0, 0x77736c]), radius: 48 },
      redPebbles: { geo: pebbles(rnd, [0xb5684a, 0xd9996a, 0x8c4b38]), radius: 55 },
      beach: { geo: beachTreasures(), radius: 55 },
      dryBush: { geo: dryBush(rnd), radius: 80 },
      bones: { geo: bones(), radius: 110, shadow: true },
      iceCrystal: { geo: crystals(rnd, 0x9fe8ff, 0x5fc6f5, 0.45), radius: 130, shadow: true, collider: 0.5 },
      darkCrystal: { geo: crystals(rnd, 0x8a4fd0, 0x4a2a7a, 0.55), radius: 130, shadow: true, collider: 0.5 },
      snowRock: { geo: snowRock(rnd), radius: 150, shadow: true, collider: 0.85 },
      lavaRock: { geo: lavaRock(rnd), radius: 110 },
    };
    const spots = this.scatter(Object.keys(kinds));
    const material = propMaterial();
    let total = 0;
    for (const [name, kind] of Object.entries(kinds)) {
      const list = spots.get(name)!;
      const count = list.length / 16;
      if (!count) continue;
      total += count;
      const matrices = new Float32Array(list);
      const xz = new Float32Array(count * 2);
      for (let i = 0; i < count; i++) {
        xz[i * 2] = matrices[i * 16 + 12];
        xz[i * 2 + 1] = matrices[i * 16 + 14];
        if (kind.collider) this.colliders.addCircle(xz[i * 2], xz[i * 2 + 1], kind.collider);
      }
      const mesh = new InstancedMesh(kind.geo, material, count);
      mesh.frustumCulled = false;
      mesh.castShadow = !!kind.shadow;
      mesh.receiveShadow = true;
      mesh.count = 0;
      this.group.add(mesh);
      this.fields.push({ mesh, matrices, xz, radius: kind.radius });
    }
    this.total = total;
  }

  /** Deterministic scatter over the island; returns instance matrices per kind. */
  private scatter(names: string[]) {
    const out = new Map<string, number[]>(names.map((n) => [n, []]));
    const rnd = mulberry32(7331);
    const hf = this.hf;
    const m = new Matrix4();
    const q = new Quaternion();
    const up = V(0, 1, 0);
    const put = (name: string, x: number, y: number, z: number, s: number) => {
      q.setFromAxisAngle(up, rnd() * Math.PI * 2);
      m.compose(V(x, y, z), q, V(s, s, s));
      out.get(name)!.push(...m.elements);
    };
    const reserved = (x: number, z: number) =>
      Math.hypot(x, z - 62) < 46 ||
      Math.hypot(x + 60, z - 385) < 48 ||
      Math.hypot(x - 224, z - 468) < 14 ||
      Math.hypot(x - 268, z + 200) < 15 ||
      Math.hypot(x - 456, z - 6) < 15 ||
      Math.hypot(x - 388, z - 82) < 8 ||
      LANDMARK_AREAS.some(([ax, az, r]) => Math.hypot(x - ax, z - az) < r) ||
      // Keep trainers, villagers and items free.
      NPCS.some((n) => Math.abs(n.x - x) < 6 && Math.abs(n.z - z) < 6) ||
      PICKUPS.some((n) => Math.abs(n.x - x) < 3 && Math.abs(n.z - z) < 3);

    const step = 4.3;
    for (let gz = -HALF + 14; gz < HALF - 14; gz += step) {
      for (let gx = -HALF + 14; gx < HALF - 14; gx += step) {
        const x = gx + rnd() * step;
        const z = gz + rnd() * step;
        const roll = rnd();
        const size = 0.75 + rnd() * 0.55;
        const h = hf.heightAt(x, z);
        if (h < -1.8 || reserved(x, z)) continue;
        const water = hf.waterAt(x, z);
        if (water !== null) {
          const depth = water - h;
          const lake = Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 12;
          const fresh = lake || RIVER.query(x, z, 10, { d: 0, y: 0 }).d < 10;
          if (!fresh) continue;
          if (depth < 0.55 && roll < 0.55) put("reeds", x, water - 0.05, z, size);
          else if (lake && depth > 0.6 && depth < 3.6 && roll < 0.2) put(roll < 0.06 ? "lilyFlower" : "lily", x, water + 0.015, z, size * 1.2);
          continue;
        }
        const slope = hf.slopeAt(x, z);
        if (slope > 0.7) continue;
        const road = pathDistance(x, z, 4);
        if (road < 1.7) continue;
        if (road < 3) {
          if (roll < 0.13) put("pebbles", x, h - 0.02, z, size);
          continue;
        }
        const biome = hf.biome(x, z);
        const patch = fbm(x / 21 + 5, z / 21 - 2, 2);
        switch (biome) {
          case "forest":
            if (roll < (patch > 0.1 ? 0.5 : 0.14)) put("fern", x, h - 0.02, z, size * 1.2);
            else if (roll > 0.955) put(roll > 0.985 ? "redShroom" : "brownShroom", x, h - 0.02, z, size * 1.3);
            else if (roll > 0.94) put("glowShroom", x, h - 0.02, z, size * 1.4);
            else if (roll > 0.928) put("log", x, h - 0.06, z, size);
            else if (roll > 0.916) put("stump", x, h - 0.05, z, size);
            break;
          case "meadow":
          case "village": {
            const bloom = ["pinkBush", "whiteBush", "blueBush"][Math.abs(Math.floor(x / 37) + Math.floor(z / 37)) % 3];
            const field = ["tulips", "daisies", "lupines"][Math.abs(Math.floor(x / 29) * 2 + Math.floor(z / 29)) % 3];
            if (roll < (patch > 0.24 ? 0.12 : 0.018)) put(bloom, x, h - 0.05, z, size);
            else if (roll < (fbm(x / 26 - 4, z / 26 + 8, 2) > 0.14 ? 0.55 : 0.04)) put(field, x, h - 0.02, z, size * 1.15);
            else if (roll > (patch < -0.18 ? 0.72 : 0.96)) put("tallGrass", x, h - 0.03, z, size);
            else if (roll > 0.955) put("pebbles", x, h - 0.02, z, size);
            else if (roll > 0.953 && biome === "meadow") put(rnd() < 0.5 ? "log" : "stump", x, h - 0.05, z, size);
            break;
          }
          case "river":
          case "lake":
            if (h - (biome === "lake" ? LAKE.level : h - 1) < 0.5 && roll < 0.22) put("reeds", x, h, z, size * 0.85);
            else if (roll > 0.92) put("tallGrass", x, h - 0.03, z, size);
            else if (roll > 0.88) put("pebbles", x, h - 0.02, z, size);
            break;
          case "coast":
            if (roll < 0.11 && h < 2) put("beach", x, h + 0.01, z, size);
            else if (roll > 0.9) put("pebbles", x, h - 0.02, z, size);
            else if (roll > 0.82 && h > 1.2) put("dryGrass", x, h - 0.03, z, size);
            break;
          case "desert":
            if (roll < 0.035) put("dryBush", x, h - 0.04, z, size * 1.2);
            else if (roll > 0.965) put("redPebbles", x, h - 0.03, z, size);
            else if (roll > 0.962) put("bones", x, h - 0.04, z, size);
            else if (roll > 0.93 && patch > 0.15) put("dryGrass", x, h - 0.03, z, size * 0.8);
            break;
          case "canyon":
            if (roll < 0.04) put("dryBush", x, h - 0.04, z, size);
            else if (roll > 0.93) put("redPebbles", x, h - 0.03, z, size * 1.3);
            else if (roll > 0.89) put("dryGrass", x, h - 0.03, z, size);
            break;
          case "mountain":
            if (roll < 0.035) put("snowRock", x, h - 0.25, z, size * (roll < 0.008 ? 2.2 : 1));
            else if (roll > 0.993 && h > 30) put("iceCrystal", x, h - 0.05, z, size * 1.3);
            else if (roll > 0.95 && h < 40) put("tallGrass", x, h - 0.03, z, size * 0.8);
            break;
          case "volcano":
            if (roll < 0.022) put("lavaRock", x, h - 0.05, z, size * 1.3);
            else if (roll > 0.99) put("darkCrystal", x, h - 0.1, z, size * 1.4);
            break;
        }
      }
    }
    return out;
  }

  setDistanceScale(scale: number) {
    this.scale = scale;
    this.lastX = Infinity;
  }

  update(x: number, z: number, view: View | null = null) {
    if (!viewChanged(this.view, view) && Math.hypot(x - this.lastX, z - this.lastZ) < 8) return;
    this.view = view;
    this.lastX = x;
    this.lastZ = z;
    for (const f of this.fields) {
      const r2 = (f.radius * this.scale) ** 2;
      const target = f.mesh.instanceMatrix.array as Float32Array;
      let n = 0;
      for (let i = 0; i < f.xz.length / 2; i++) {
        const dx = f.xz[i * 2] - x;
        const dz = f.xz[i * 2 + 1] - z;
        const d2 = dx * dx + dz * dz;
        if (d2 > r2) continue;
        if (view && d2 > 10 * 10 && !inView(view, f.xz[i * 2], f.xz[i * 2 + 1])) continue;
        target.set(f.matrices.subarray(i * 16, i * 16 + 16), n * 16);
        n++;
      }
      f.mesh.count = n;
      f.mesh.visible = n > 0;
      f.mesh.instanceMatrix.clearUpdateRanges();
      if (n) f.mesh.instanceMatrix.addUpdateRange(0, n * 16);
      f.mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
