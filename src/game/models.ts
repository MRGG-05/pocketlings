/** Prozedurale Toon-Modelle mit Konturlinien fuer Pocketlings und Menschen. */
import * as THREE from "three/webgpu";
import { normalLocal, positionLocal, uniform } from "three/tsl";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

let gradient: THREE.DataTexture | null = null;
const toonCache = new Map<string, THREE.Material>();

function toon(color: number, glow = 0) {
  const key = `${color}-${glow}`;
  let m = toonCache.get(key);
  if (!m) {
    if (!gradient) {
      gradient = new THREE.DataTexture(new Uint8Array([120, 165, 235, 255]), 4, 1, THREE.RedFormat);
      gradient.magFilter = gradient.minFilter = THREE.NearestFilter;
      gradient.needsUpdate = true;
    }
    const t = new THREE.MeshToonNodeMaterial({ color, gradientMap: gradient });
    if (glow) {
      t.emissive = new THREE.Color(color);
      t.emissiveIntensity = glow;
    }
    m = t;
    toonCache.set(key, m);
  }
  return m;
}

let outlineMat: THREE.Material | null = null;
function outline() {
  if (!outlineMat) {
    const m = new THREE.MeshBasicNodeMaterial({ color: 0x1c1430, side: THREE.BackSide });
    m.positionNode = positionLocal.add(normalLocal.normalize().mul(uniform(0.022)));
    outlineMat = m;
  }
  return outlineMat;
}

export interface Rig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  legs: THREE.Group[];
  arms: THREE.Group[];
  wings: THREE.Group[];
  tail: THREE.Group | null;
  float: number;
}

type V = [number, number, number];
interface Item { g: THREE.BufferGeometry; color: number; glow: number; line: boolean }

class Builder {
  private parts = new Map<THREE.Group, Item[]>();

  add(to: THREE.Group, g: THREE.BufferGeometry, color: number, pos: V = [0, 0, 0], scale: V | number = 1, rot: V = [0, 0, 0], glow = 0, line = true) {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(...pos),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
      typeof scale === "number" ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(...scale),
    );
    const geo = g.index ? g.toNonIndexed() : g;
    geo.applyMatrix4(m);
    let list = this.parts.get(to);
    if (!list) this.parts.set(to, (list = []));
    list.push({ g: geo, color, glow, line });
  }
  ball(to: THREE.Group, color: number, r: number, pos: V, scale: V | number = 1, glow = 0, line = true) {
    this.add(to, new THREE.SphereGeometry(r, 24, 18), color, pos, scale, [0, 0, 0], glow, line);
  }
  cone(to: THREE.Group, color: number, r: number, h: number, pos: V, rot: V = [0, 0, 0], scale: V | number = 1, glow = 0) {
    this.add(to, new THREE.ConeGeometry(r, h, 16), color, pos, scale, rot, glow);
  }
  cap(to: THREE.Group, color: number, r: number, len: number, pos: V, rot: V = [0, 0, 0], scale: V | number = 1) {
    this.add(to, new THREE.CapsuleGeometry(r, len, 6, 14), color, pos, scale, rot);
  }
  /** Grosse Anime-Augen mit Glanzpunkten. */
  eyes(to: THREE.Group, z: number, y: number, gap: number, r: number, iris = 0x2a1a3e) {
    for (const s of [-1, 1]) {
      const a = s * 0.22;
      this.add(to, new THREE.SphereGeometry(r, 20, 16), 0xffffff, [s * gap, y, z], [0.85, 1.1, 0.4], [0, a, 0], 0.35);
      this.add(to, new THREE.SphereGeometry(r * 0.7, 18, 14), iris, [s * gap * 0.98, y - r * 0.08, z + r * 0.27], [0.85, 1.1, 0.35], [0, a, 0], 0, false);
      this.add(to, new THREE.SphereGeometry(r * 0.24, 10, 8), 0xffffff, [s * gap * 0.9, y + r * 0.34, z + r * 0.55], 1, [0, 0, 0], 1, false);
      this.add(to, new THREE.SphereGeometry(r * 0.11, 8, 6), 0xffffff, [s * gap * 1.08, y - r * 0.35, z + r * 0.52], 1, [0, 0, 0], 1, false);
    }
  }
  finish() {
    for (const [group, list] of this.parts) {
      const byColor = new Map<string, Item[]>();
      for (const it of list) {
        const k = `${it.color}-${it.glow}`;
        if (!byColor.has(k)) byColor.set(k, []);
        byColor.get(k)!.push(it);
      }
      const lines = list.filter((i) => i.line).map((i) => i.g.clone());
      for (const items of byColor.values()) {
        const mesh = new THREE.Mesh(mergeGeometries(items.map((i) => i.g))!, toon(items[0].color, items[0].glow));
        mesh.castShadow = true;
        group.add(mesh);
      }
      if (lines.length) group.add(new THREE.Mesh(mergeGeometries(lines)!, outline()));
    }
  }
}

function makeRig(): Rig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  const head = new THREE.Group();
  root.add(body);
  body.add(head);
  return { root, body, head, legs: [], arms: [], wings: [], tail: null, float: 0 };
}
function pivot(parent: THREE.Group, x: number, y: number, z: number) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
function legs(rig: Rig, b: Builder, color: number, gap: number, y: number, zs: number[], r = 0.11) {
  for (const z of zs)
    for (const s of [-1, 1]) {
      const l = pivot(rig.root, s * gap, y, z);
      b.cap(l, color, r, Math.max(0.01, y - r * 1.6), [0, -y / 2, 0]);
      b.ball(l, color, r * 1.15, [0, -y + r * 0.8, r * 0.6], [1, 0.75, 1.35]);
      rig.legs.push(l);
    }
}

export function buildCreature(id: number): Rig {
  const rig = makeRig();
  const b = new Builder();
  const { body, head } = rig;
  const tail = () => (rig.tail = pivot(body, 0, 0.55, -0.4));
  const at = (x: number, y: number, z: number) => head.position.set(x, y, z);

  switch (id) {
    case 1:
    case 2: {
      const big = id === 2;
      const skin = big ? 0x5fbf6a : 0x8fe07a;
      b.ball(body, skin, 0.45, [0, 0.52, 0], [1, 0.9, 1.15]);
      b.ball(body, 0xfff3c4, 0.36, [0, 0.45, 0.18], [0.9, 0.85, 0.9]);
      at(0, 0.98, 0.3);
      b.ball(head, skin, 0.4, [0, 0, 0]);
      b.eyes(head, 0.33, 0.03, 0.16, 0.12, 0x1f5c2e);
      b.ball(head, 0xff8fa8, 0.05, [0.26, -0.1, 0.27], [1, 0.6, 0.5], 0, false);
      b.ball(head, 0xff8fa8, 0.05, [-0.26, -0.1, 0.27], [1, 0.6, 0.5], 0, false);
      if (big) {
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2;
          b.ball(body, 0xff7eb6, 0.3, [Math.cos(a) * 0.42, 1.0, -0.25 + Math.sin(a) * 0.42], [1, 0.25, 0.62]);
          b.ball(body, 0x2f9e44, 0.34, [Math.cos(a + 0.45) * 0.55, 0.85, -0.2 + Math.sin(a + 0.45) * 0.55], [1, 0.16, 0.5]);
        }
        b.ball(body, 0xffd43b, 0.18, [0, 1.12, -0.25], 1, 0.3);
      } else {
        b.cap(head, 0x3f9e3f, 0.035, 0.3, [0, 0.52, 0]);
        for (const s of [-1, 1]) b.ball(head, 0x4ccf4a, 0.2, [s * 0.18, 0.72, 0], [1, 0.18, 0.6]);
      }
      legs(rig, b, skin, 0.27, 0.34, [0.25, -0.25], big ? 0.15 : 0.11);
      if (big) rig.root.scale.setScalar(1.35);
      break;
    }
    case 3:
    case 4: {
      const big = id === 4;
      const fur = big ? 0xf4511e : 0xff8a3d;
      b.ball(body, fur, 0.38, [0, 0.55, 0], [0.95, 0.95, 1.25]);
      b.ball(body, 0xfff1dc, 0.28, [0, 0.5, 0.25]);
      at(0, 1.0, 0.36);
      b.ball(head, fur, 0.38, [0, 0, 0], [1.05, 0.95, 0.95]);
      b.ball(head, 0xfff1dc, 0.2, [0, -0.12, 0.24], [1.3, 0.75, 1]);
      b.ball(head, 0x3b2430, 0.055, [0, -0.07, 0.46]);
      b.eyes(head, 0.31, 0.07, 0.16, 0.1, 0x8a2b0a);
      for (const s of [-1, 1]) {
        b.cone(head, fur, 0.17, 0.46, [s * 0.24, 0.38, 0], [0, 0, -s * 0.35], [1, 1, 0.6]);
        b.cone(head, 0x5a2a20, 0.08, 0.2, [s * 0.29, 0.53, 0.01], [0, 0, -s * 0.35], [1, 1, 0.6]);
      }
      const t = tail();
      for (const a of big ? [-0.6, 0, 0.6] : [0]) {
        b.cap(t, fur, 0.14, 0.4, [a * 0.3, 0.22, -0.25], [-0.85, 0, -a]);
        b.cone(t, 0xffb300, 0.2, 0.55, [a * 0.6, 0.65, -0.48], [-0.3, 0, -a * 0.6], 1, 1.1);
        b.cone(t, 0xfff176, 0.11, 0.34, [a * 0.6, 0.58, -0.46], [-0.3, 0, -a * 0.6], 1.05, 1.5);
      }
      if (big) for (let i = 0; i < 5; i++) b.cone(body, 0xffc107, 0.1, 0.35, [Math.sin(i * 1.26) * 0.28, 0.82 + Math.cos(i * 1.26) * 0.12, 0.25], [0.5, 0, -Math.sin(i * 1.26)], 1, 0.8);
      legs(rig, b, big ? 0x5a2a20 : fur, 0.22, 0.36, [0.28, -0.28], 0.1);
      if (big) rig.root.scale.setScalar(1.3);
      break;
    }
    case 5:
    case 6: {
      const big = id === 6;
      const skin = big ? 0x2979c9 : 0x55c7f7;
      b.ball(body, skin, 0.46, [0, 0.55, 0], [1, 0.95, 1.1]);
      b.ball(body, 0xe8fbff, 0.36, [0, 0.47, 0.2]);
      at(0, 1.02, 0.22);
      b.ball(head, skin, 0.42, [0, 0, 0], [1.1, 0.95, 1]);
      b.eyes(head, 0.35, 0.04, 0.18, 0.12, 0x0b3d91);
      b.cone(head, 0x1e88e5, 0.16, big ? 0.6 : 0.42, [0, 0.52, -0.05], [-0.3, 0, 0], [0.35, 1, 1]);
      for (const s of [-1, 1]) {
        b.cone(head, 0x90e0ff, 0.14, 0.42, [s * 0.48, 0.02, -0.05], [0, 0, -s * 1.9], [1, 1, 0.3]);
        b.ball(head, 0xff9ec0, 0.06, [s * 0.3, -0.12, 0.3], [1, 0.6, 0.5], 0, false);
      }
      const t = tail();
      b.cap(t, skin, 0.14, 0.45, [0, 0, -0.3], [1.35, 0, 0]);
      b.ball(t, 0x90e0ff, 0.3, [0, 0.1, -0.68], [0.15, 0.8, 1]);
      if (big) {
        b.ball(body, 0x8d6e63, 0.42, [0, 0.82, -0.18], [1.05, 0.65, 1.05]);
        for (let i = 0; i < 3; i++) b.cone(body, 0xd7ccc8, 0.11, 0.26, [0, 1.12 - i * 0.04, 0.02 - i * 0.22], [-0.2 * i, 0, 0]);
      }
      legs(rig, b, skin, 0.3, 0.32, [0.24, -0.24], big ? 0.16 : 0.12);
      if (big) rig.root.scale.setScalar(1.4);
      break;
    }
    case 7: {
      const fur = 0xffd83b;
      b.ball(body, fur, 0.34, [0, 0.5, 0], [1, 1.05, 1]);
      at(0, 0.92, 0.1);
      b.ball(head, fur, 0.36, [0, 0, 0], [1.1, 0.95, 1]);
      b.eyes(head, 0.3, 0.05, 0.16, 0.1);
      for (const s of [-1, 1]) {
        b.add(head, new THREE.ConeGeometry(0.13, 0.75, 4), fur, [s * 0.3, 0.52, -0.05], [1, 1, 0.4], [0, 0, -s * 0.55]);
        b.cone(head, 0x3a2a55, 0.07, 0.24, [s * 0.47, 0.8, -0.05], [0, 0, -s * 0.55]);
        b.ball(head, 0x38bdf8, 0.08, [s * 0.31, -0.1, 0.23], [1, 1, 0.5], 0.6, false);
      }
      const t = tail();
      b.add(t, new THREE.BoxGeometry(0.1, 0.45, 0.14), 0x6d4c9e, [0, 0.1, -0.1], 1, [-0.9, 0, 0]);
      b.add(t, new THREE.BoxGeometry(0.11, 0.45, 0.2), fur, [0, 0.45, -0.12], 1, [0.7, 0, 0]);
      b.add(t, new THREE.BoxGeometry(0.12, 0.5, 0.3), fur, [0, 0.75, -0.36], 1, [-0.8, 0, 0], 0.4);
      legs(rig, b, fur, 0.2, 0.28, [0.14, -0.16], 0.09);
      break;
    }
    case 8:
    case 9: {
      const big = id === 9;
      const stone = big ? 0x8d7b6d : 0xb09a86;
      b.add(body, new THREE.IcosahedronGeometry(0.52, 1), stone, [0, 0.66, 0], [1.1, 0.95, 0.95]);
      at(0, 0.82, 0.36);
      b.ball(head, stone, 0.28, [0, 0, 0], [1.15, 0.85, 0.8]);
      b.eyes(head, 0.22, 0.02, 0.13, 0.085, 0x5d2e0c);
      for (let i = 0; i < (big ? 7 : 3); i++) {
        const a = i * 2.4;
        b.add(body, new THREE.OctahedronGeometry(big ? 0.22 : 0.15), 0x6ee7ff, [Math.sin(a) * 0.34, 1.08 + (i % 3) * 0.08, -0.12 + Math.cos(a) * 0.25], [0.7, 1.7, 0.7], [Math.cos(a) * 0.4, 0, -Math.sin(a) * 0.4], 0.55);
      }
      for (const s of [-1, 1]) {
        const arm = pivot(body, s * 0.62, 0.78, 0);
        b.add(arm, new THREE.IcosahedronGeometry(0.19, 0), stone, [s * 0.05, -0.1, 0]);
        b.add(arm, new THREE.IcosahedronGeometry(0.23, 1), 0x78665a, [s * 0.14, -0.42, 0.08]);
        rig.arms.push(arm);
      }
      legs(rig, b, 0x78665a, 0.25, 0.28, [0], 0.14);
      if (big) rig.root.scale.setScalar(1.55);
      break;
    }
    case 10: {
      const c = 0x8ecbff;
      b.ball(body, c, 0.34, [0, 0.75, 0], [1, 1.05, 1.05]);
      b.ball(body, 0xfffaf0, 0.27, [0, 0.68, 0.14]);
      at(0, 1.1, 0.12);
      b.ball(head, c, 0.29, [0, 0, 0]);
      b.eyes(head, 0.23, 0.03, 0.12, 0.09);
      b.cone(head, 0xffb020, 0.09, 0.22, [0, -0.07, 0.36], [Math.PI / 2, 0, 0]);
      for (let i = 0; i < 3; i++) b.cone(head, 0x3b82f6, 0.06, 0.3, [(i - 1) * 0.08, 0.34, -0.05], [-0.4, 0, -(i - 1) * 0.5]);
      for (const s of [-1, 1]) {
        const w = pivot(body, s * 0.28, 0.82, 0);
        for (let i = 0; i < 3; i++) b.ball(w, i ? 0x5aa9f5 : c, 0.3, [s * (0.26 + i * 0.1), -i * 0.05, -i * 0.1], [1.25 - i * 0.15, 0.13, 0.55]);
        rig.wings.push(w);
      }
      const t = tail();
      for (const a of [-0.4, 0, 0.4]) b.ball(t, 0x3b82f6, 0.22, [a * 0.3, 0.15, -0.15], [0.35, 0.12, 1.2]);
      legs(rig, b, 0xffb020, 0.12, 0.42, [0], 0.04);
      rig.legs.forEach((l) => (l.position.y += 0.55));
      rig.float = 0.55;
      break;
    }
    case 11: {
      b.cap(body, 0xfff1d6, 0.26, 0.25, [0, 0.52, 0]);
      at(0, 0.62, 0.06);
      b.eyes(head, 0.23, 0, 0.11, 0.085, 0x4a1d10);
      b.add(body, new THREE.SphereGeometry(0.62, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), 0xe8453c, [0, 0.8, 0], [1, 0.8, 1]);
      b.add(body, new THREE.CircleGeometry(0.61, 28), 0xf6d9b0, [0, 0.8, 0], 1, [Math.PI / 2, 0, 0]);
      for (let i = 0; i < 7; i++) {
        const a = i * 0.95;
        const e = 0.55 + (i % 2) * 0.45;
        b.ball(body, 0xffffff, 0.1, [Math.cos(a) * 0.6 * Math.sin(e), 0.8 + 0.49 * Math.cos(e), Math.sin(a) * 0.6 * Math.sin(e)], [1, 0.6, 1]);
      }
      legs(rig, b, 0xf0d9b5, 0.16, 0.24, [0], 0.11);
      break;
    }
    case 12: {
      const c = 0xe0a458;
      b.ball(body, c, 0.34, [0, 0.4, 0], [1, 0.75, 1.55]);
      b.ball(body, 0xffe8b8, 0.26, [0, 0.33, 0.2], [1, 0.7, 1.4]);
      at(0, 0.62, 0.52);
      b.ball(head, c, 0.28, [0, 0, 0], [1.05, 0.85, 1.15]);
      b.eyes(head, 0.22, 0.1, 0.15, 0.085, 0x4e2a04);
      for (let i = 0; i < 4; i++) b.cone(body, 0x8d5524, 0.1, 0.24, [0, 0.68, 0.22 - i * 0.22]);
      const t = tail();
      for (let i = 0; i < 4; i++) b.ball(t, i % 2 ? 0x8d5524 : c, 0.2 - i * 0.035, [0, -0.15 - i * 0.02, -0.15 - i * 0.22]);
      legs(rig, b, 0x9c6b30, 0.3, 0.24, [0.3, -0.3], 0.085);
      break;
    }
    case 13: {
      const c = 0xdff6ff;
      b.ball(body, c, 0.42, [0, 0.52, 0]);
      at(0, 1.02, 0.08);
      b.ball(head, c, 0.34, [0, 0, 0]);
      b.eyes(head, 0.28, 0.03, 0.14, 0.1, 0x1565c0);
      b.cone(head, 0xffa726, 0.05, 0.14, [0, -0.1, 0.36], [Math.PI / 2, 0, 0]);
      for (let i = 0; i < 5; i++)
        b.add(head, new THREE.OctahedronGeometry(0.12), 0x67d8ff, [(i - 2) * 0.14, 0.38 - Math.abs(i - 2) * 0.05, -0.04], [0.6, 2 - Math.abs(i - 2) * 0.4, 0.6], [0, 0, -(i - 2) * 0.3], 0.5);
      for (const s of [-1, 1]) {
        const arm = pivot(body, s * 0.42, 0.68, 0);
        b.cap(arm, 0xaee6fb, 0.09, 0.22, [s * 0.08, -0.12, 0], [0, 0, s * 0.6]);
        rig.arms.push(arm);
      }
      legs(rig, b, 0x8fd3f0, 0.2, 0.24, [0], 0.12);
      break;
    }
    case 14: {
      b.ball(body, 0x3b2b2e, 0.48, [0, 0.55, -0.08], [1.05, 0.85, 1.15]);
      for (let i = 0; i < 9; i++) {
        const a = i * 2.3;
        const e = 0.35 + (i % 3) * 0.3;
        b.ball(body, 0xff6a13, 0.1, [Math.cos(a) * 0.48 * Math.sin(e), 0.55 + 0.4 * Math.cos(e), -0.08 + Math.sin(a) * 0.52 * Math.sin(e)], [1.1, 0.4, 1.1], 1.4);
      }
      at(0, 0.5, 0.48);
      b.ball(head, 0x5a3b35, 0.27, [0, 0, 0]);
      b.eyes(head, 0.21, 0.04, 0.12, 0.09, 0x7a1f00);
      for (const s of [-1, 1]) b.cone(head, 0xff8f00, 0.05, 0.35, [s * 0.14, 0.34, 0.05], [0.3, 0, -s * 0.4], 1, 0.8);
      legs(rig, b, 0x2a1d20, 0.43, 0.26, [0.28, -0.04, -0.36], 0.08);
      break;
    }
    case 15: {
      at(0, 0.95, 0);
      b.add(head, new THREE.SphereGeometry(0.45, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.62), 0xc59bff, [0, 0.05, 0], 1, [0, 0, 0], 0.25);
      b.ball(head, 0xf3d9ff, 0.34, [0, 0, 0.04], [1, 0.8, 1]);
      b.eyes(head, 0.37, 0.02, 0.14, 0.095, 0x3d1a78);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const w = pivot(body, Math.cos(a) * 0.24, 0.82, Math.sin(a) * 0.24);
        for (let k = 0; k < 4; k++) b.ball(w, k % 2 ? 0xff9ee5 : 0xc59bff, 0.07 - k * 0.01, [Math.sin(k + i) * 0.05, -0.1 - k * 0.13, 0], 1, 0.3);
        rig.wings.push(w);
      }
      rig.float = 0.4;
      break;
    }
    case 16: {
      const c = 0x41346b;
      b.ball(body, c, 0.34, [0, 0.52, 0], [0.95, 0.95, 1.2]);
      at(0, 0.96, 0.3);
      b.ball(head, c, 0.37, [0, 0, 0], [1.1, 0.95, 0.95]);
      b.eyes(head, 0.3, 0.04, 0.17, 0.12, 0xc026d3);
      for (const s of [-1, 1]) b.cone(head, c, 0.19, 0.48, [s * 0.27, 0.36, 0], [0, 0, -s * 0.45], [1, 1, 0.5]);
      b.add(head, new THREE.TorusGeometry(0.11, 0.035, 8, 20, Math.PI * 1.35), 0xfde047, [0, 0.28, 0.3], 1, [0, 0, 2.2], 1.2);
      const t = tail();
      for (let i = 0; i < 6; i++) b.ball(t, i > 3 ? 0xa78bfa : c, 0.12 - i * 0.008, [Math.sin(i * 0.7) * 0.08, i * 0.14, -0.12 - Math.sin(i * 0.5) * 0.2], 1, i > 3 ? 0.9 : 0);
      legs(rig, b, c, 0.2, 0.32, [0.24, -0.26], 0.085);
      break;
    }
    default: {
      const c = 0x5b4bd5;
      b.ball(body, c, 0.48, [0, 0.82, 0], [0.95, 1.1, 1.05]);
      b.ball(body, 0xffd98a, 0.38, [0, 0.76, 0.19], [0.85, 1.05, 0.85]);
      b.cap(body, c, 0.16, 0.3, [0, 1.3, 0.22], [0.5, 0, 0]);
      at(0, 1.62, 0.42);
      b.ball(head, c, 0.33, [0, 0, 0], [1, 0.9, 1.1]);
      b.ball(head, c, 0.2, [0, -0.09, 0.3], [1, 0.7, 1.2]);
      b.eyes(head, 0.27, 0.09, 0.17, 0.09, 0xb45309);
      for (const s of [-1, 1]) {
        b.cone(head, 0xffe8b0, 0.08, 0.45, [s * 0.18, 0.37, -0.12], [-0.6, 0, -s * 0.3]);
        const w = pivot(body, s * 0.38, 1.12, -0.18);
        b.cap(w, c, 0.05, 0.85, [s * 0.45, 0.25, 0], [0, 0, -s * 1.1]);
        for (let i = 0; i < 3; i++) b.add(w, new THREE.ConeGeometry(0.28, 0.85, 3), 0xff7a59, [s * (0.3 + i * 0.28), 0.0 + i * 0.13, -0.03], [1, 1, 0.12], [0, 0, Math.PI]);
        rig.wings.push(w);
      }
      const t = tail();
      for (let i = 0; i < 6; i++) b.ball(t, c, 0.22 - i * 0.025, [0, -0.02 - Math.sin(i * 0.5) * 0.2, -0.12 - i * 0.2]);
      b.cone(t, 0xffb300, 0.16, 0.42, [0, 0.05, -1.33], [-1.3, 0, 0], 1, 1.2);
      legs(rig, b, c, 0.3, 0.45, [0], 0.16);
      rig.root.scale.setScalar(1.3);
    }
  }
  b.finish();
  return rig;
}

export function buildHuman(o: { shirt: number; hair: number; cap?: number; pants?: number; coat?: boolean }): Rig {
  const rig = makeRig();
  const b = new Builder();
  const { body, head } = rig;
  const skin = 0xffd2ad;
  b.cap(body, o.shirt, 0.24, 0.34, [0, 1.02, 0], [0, 0, 0], [1.1, 1, 0.82]);
  b.add(body, new THREE.CylinderGeometry(0.22, o.coat ? 0.34 : 0.25, o.coat ? 0.55 : 0.2, 18), o.coat ? o.shirt : (o.pants ?? 0x2f4a7a), [0, o.coat ? 0.68 : 0.76, 0]);
  b.ball(body, 0xffffff, 0.09, [0, 1.3, 0.15], [1.5, 0.7, 0.6]);
  b.add(body, new THREE.BoxGeometry(0.4, 0.42, 0.2), 0xd97706, [0, 1.05, -0.28]);
  head.position.set(0, 1.65, 0);
  b.ball(head, skin, 0.3, [0, 0, 0]);
  b.eyes(head, 0.255, -0.01, 0.115, 0.075, 0x3b2a20);
  b.add(head, new THREE.SphereGeometry(0.33, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), o.hair, [0, 0.02, -0.03], 1, [-0.35, 0, 0]);
  for (let i = 0; i < 5; i++) b.cone(head, o.hair, 0.09, 0.26, [(i - 2) * 0.11, 0.18 - Math.abs(i - 2) * 0.02, 0.24], [2.75, 0, (i - 2) * 0.2]);
  for (let i = 0; i < 6; i++) b.cone(head, o.hair, 0.12, 0.34, [Math.sin(i - 2.5) * 0.24, -0.08, -Math.cos(i - 2.5) * 0.2], [Math.PI + 0.3, 0, (i - 2.5) * 0.12]);
  if (o.cap !== undefined) {
    b.add(head, new THREE.SphereGeometry(0.345, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.36), o.cap, [0, 0.05, 0]);
    b.add(head, new THREE.CylinderGeometry(0.2, 0.2, 0.03, 20, 1, false, -Math.PI / 2, Math.PI), o.cap, [0, 0.22, 0.24], [1.1, 1, 1], [0.18, 0, 0]);
    b.ball(head, 0xffffff, 0.06, [0, 0.29, 0.26], [1, 1, 0.4]);
  }
  for (const s of [-1, 1]) {
    const arm = pivot(body, s * 0.34, 1.24, 0);
    b.cap(arm, o.shirt, 0.085, 0.18, [s * 0.04, -0.13, 0], [0, 0, s * 0.18]);
    b.cap(arm, skin, 0.065, 0.2, [s * 0.09, -0.42, 0], [0, 0, s * 0.1]);
    b.ball(arm, skin, 0.075, [s * 0.11, -0.6, 0]);
    rig.arms.push(arm);
    const leg = pivot(rig.root, s * 0.13, 0.72, 0);
    b.cap(leg, o.pants ?? 0x2f4a7a, 0.11, 0.38, [0, -0.3, 0]);
    b.ball(leg, 0xdc2626, 0.13, [0, -0.62, 0.05], [1, 0.75, 1.5]);
    rig.legs.push(leg);
  }
  b.finish();
  return rig;
}

export function buildOrb(superBall = false) {
  const g = new THREE.Group();
  const b = new Builder();
  b.add(g, new THREE.SphereGeometry(0.22, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), superBall ? 0x2563eb : 0x10b981);
  b.add(g, new THREE.SphereGeometry(0.22, 28, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0xf8fafc);
  b.add(g, new THREE.TorusGeometry(0.22, 0.022, 8, 40), 0x1e1b4b, [0, 0, 0], 1, [Math.PI / 2, 0, 0]);
  b.ball(g, superBall ? 0xfacc15 : 0xffffff, 0.06, [0, 0, 0.215], 1, 0.6);
  b.finish();
  return g;
}

export function animateRig(r: Rig, t: number, speed: number) {
  const walk = Math.sin(t * (5 + speed * 1.2));
  const amp = Math.min(speed / 3, 1) * 0.75;
  r.legs.forEach((l, i) => (l.rotation.x = walk * amp * (i % 2 === 0 ? 1 : -1) * (i < 2 || r.legs.length < 4 ? 1 : -1)));
  r.arms.forEach((a, i) => (a.rotation.x = -walk * amp * (i ? -1 : 1) * 0.8));
  r.body.position.y = Math.abs(walk) * amp * 0.07 + Math.sin(t * 2.2) * 0.02 + (r.float ? r.float + Math.sin(t * 3) * 0.1 : 0);
  r.head.rotation.z = Math.sin(t * 1.3) * 0.04;
  r.wings.forEach((w, i) => {
    if (r.wings.length === 2) w.rotation.z = Math.sin(t * 8) * 0.45 * (i ? -1 : 1);
    else {
      w.rotation.x = Math.sin(t * 3 + i) * 0.25;
      w.rotation.z = Math.cos(t * 2.4 + i) * 0.2;
    }
  });
  if (r.tail) r.tail.rotation.y = Math.sin(t * 3.1) * 0.25;
}
