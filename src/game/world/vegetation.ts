/** Instanzierte Baeume, Felsen und GPU-Gras. */
/* eslint-disable @typescript-eslint/no-explicit-any */
import * as THREE from "three/webgpu";
import {
  attribute, cos, float, instancedBufferAttribute, mix, mod, mx_noise_float, normalWorld, positionGeometry,
  positionLocal, positionWorld, sin, cameraPosition, dot, max, smoothstep, texture, time, vec3, abs,
} from "three/tsl";
import { U } from "../render/uniforms";
import { at, blob, leafCloud, merge, paint } from "./geo";
import { HALF, POIS, VOLCANO, biomeAt, heightAt, pathDist, slopeAt, polyDist, RIVER } from "./map";
import { rng } from "./noise";
import { addCircle } from "./collision";
import { fieldUv, type FieldTextures } from "./terrain";

export function vegetationMaterial() {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0, side: THREE.DoubleSide });
  const kind: any = attribute("kind", "float");
  const col: any = attribute("color", "vec3");
  const isLeaf = kind.greaterThan(0.5).and(kind.lessThan(1.5));
  const isBloom = kind.greaterThan(1.5).and(kind.lessThan(2.5));
  const foliage = smoothstep(0.2, 0.8, kind);
  const noise = mx_noise_float(positionWorld.mul(0.9)).mul(0.22).add(1);
  let c: any = isLeaf.select(col.mul(U.leafTint), col);
  c = isBloom.select(col.mul(U.blossom), c);
  c = c.mul(noise);
  const snow = U.snow.mul(smoothstep(0.15, 0.75, normalWorld.y));
  c = mix(c, vec3(0.88, 0.92, 1.0), snow.mul(0.85));
  m.colorNode = c;
  m.roughnessNode = mix(float(0.85), float(0.35), U.wet);
  // Durchscheinendes Laub
  m.emissiveNode = c.mul(foliage).mul(0.07).mul(float(1).sub(U.night));
  const sway = sin(time.mul(1.7).add(positionLocal.x.mul(0.35)).add(positionLocal.z.mul(0.27)).add(positionLocal.y.mul(0.5)));
  const s2 = cos(time.mul(1.2).add(positionLocal.z.mul(0.41)));
  // Sichtkorridor Kamera -> Ziel freistellen (nur im Hauptbild, nicht im Schattenpass)
  const seg: any = U.seeTarget.xz.sub(cameraPosition.xz);
  const rel: any = positionWorld.xz.sub(cameraPosition.xz);
  const t: any = dot(rel, seg).div(max(dot(seg, seg) as any, 0.01));
  const away: any = rel.sub(seg.mul(t.clamp(0, 1))).length();
  const hidden = away.lessThan(U.seeRadius).and(t.lessThan(U.seeEnd)).and(positionWorld.y.greaterThan(U.seeTarget.y.sub(0.6)));
  m.maskNode = hidden.not();
  m.maskShadowNode = float(1).greaterThan(0);
  m.positionNode = positionLocal.add(vec3(sway, 0, s2).mul(foliage).mul(0.07).mul(U.wind));
  return m;
}

/* ---------- Baumformen ---------- */
type Lod = 0 | 1;

function broadleaf(lod: Lod, leafColor: number, kind: number, seed: number) {
  const r = rng(seed);
  const parts = [paint(at(new THREE.CylinderGeometry(0.18, 0.38, 3, lod ? 5 : 10), 0, 1.5, 0), 0x6b4429, 0, 0.3)];
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + r();
    parts.push(paint(at(new THREE.CylinderGeometry(0.07, 0.13, 1.8, 5), Math.cos(a) * 0.55, 3, Math.sin(a) * 0.55, Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7), 0x6b4429));
  }
  const blobs: [number, number, number, number][] = [[0, 4.7, 0, 1.55], [1.2, 3.9, 0.3, 1.1], [-1.1, 4, -0.4, 1.15], [0.2, 3.9, 1.2, 1.0], [-0.2, 4.1, -1.25, 1.05]];
  for (const [x, y, z, s] of blobs) {
    parts.push(paint(at(blob(s * (lod ? 1 : 0.82), lod ? 0 : 2, 0.45, seed + x), x, y, z), leafColor, kind, 0.55));
    parts.push(paint(at(leafCloud(s, lod ? 8 : 280, lod ? 0.6 : 0.14, r), x, y, z), leafColor, kind, 0.5));
  }
  return merge(parts);
}

function pine(lod: Lod, seed: number) {
  const r = rng(seed);
  const parts = [paint(at(new THREE.CylinderGeometry(0.1, 0.3, 2.4, lod ? 5 : 9), 0, 1.2, 0), 0x5d3b25)];
  const tiers = 5;
  for (let i = 0; i < tiers; i++) {
    const rad = 2.0 - i * 0.33;
    const g = new THREE.ConeGeometry(rad, 1.9 - i * 0.1, lod ? 9 : 28, 1, true);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++)
      if (p.getY(k) < 0) {
        const j = 0.78 + ((k % 2) * 0.3) + r() * 0.1;
        p.setXYZ(k, p.getX(k) * j, p.getY(k) - (k % 2) * 0.2, p.getZ(k) * j);
      }
    g.computeVertexNormals();
    parts.push(paint(at(g, 0, 2.3 + i * 0.95, 0, 0, i * 0.7, 0), 0x2f7a45, 3, 0.7));
  }
  return merge(parts);
}

function bamboo(lod: Lod, seed: number) {
  const r = rng(seed);
  const parts: THREE.BufferGeometry[] = [];
  for (let s = 0; s < 5; s++) {
    const x = (r() - 0.5) * 2.2;
    const z = (r() - 0.5) * 2.2;
    const h = 5 + r() * 3;
    parts.push(paint(at(new THREE.CylinderGeometry(0.07, 0.1, h, lod ? 5 : 8), x, h / 2, z), 0x7fae3c, 0, 0.35));
    for (let y = 1; y < h; y += 1.1) if (!lod) parts.push(paint(at(new THREE.TorusGeometry(0.095, 0.022, 4, 8), x, y, z, Math.PI / 2), 0x5c8a2c));
    for (let i = 0; i < 3; i++)
      parts.push(paint(at(leafCloud(0.55, lod ? 8 : 40, 0.3, r), x + (r() - 0.5) * 0.6, h - i * 0.9, z + (r() - 0.5) * 0.6, 0, 0, 0, [1, 0.45, 1]), 0x74b83a, 1, 0.4));
  }
  return merge(parts);
}

function palm(lod: Lod) {
  const parts: THREE.BufferGeometry[] = [];
  let x = 0;
  for (let i = 0; i < 8; i++) {
    x += i * 0.035;
    parts.push(paint(at(new THREE.CylinderGeometry(0.19 - i * 0.008, 0.25 - i * 0.008, 0.75, lod ? 6 : 10), x, 0.36 + i * 0.7, 0, 0, 0, -i * 0.045), 0x9a7446, 0, 0.5));
  }
  for (let f = 0; f < 8; f++) {
    const g = new THREE.PlaneGeometry(3.4, 0.9, lod ? 5 : 16, 2);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const t = (p.getX(k) + 1.7) / 3.4;
      const w = Math.sin(Math.PI * Math.min(t * 0.9 + 0.08, 1)) * (k % 2 ? 1 : 0.8);
      p.setXYZ(k, p.getX(k) + 1.7, -t * t * 1.6 - Math.abs(p.getY(k)) * 0.4, p.getY(k) * w);
    }
    g.computeVertexNormals();
    parts.push(paint(at(g, x, 5.8, 0, 0, (f / 8) * Math.PI * 2, 0.25), 0x3f9e4a, 3, 0.4));
  }
  return merge(parts);
}

function cactus(lod: Lod) {
  const seg = lod ? 6 : 14;
  const cap = (r: number, h: number) => new THREE.CapsuleGeometry(r, h, 4, seg);
  return merge([
    paint(at(cap(0.38, 2.6), 0, 1.6, 0), 0x3f9150, 0, 0.3),
    paint(at(cap(0.22, 0.6), 0.75, 1.7, 0, 0, 0, Math.PI / 2), 0x3f9150),
    paint(at(cap(0.22, 1.0), 1.05, 2.3, 0), 0x47a058),
    paint(at(cap(0.2, 0.4), -0.65, 1.2, 0, 0, 0, Math.PI / 2), 0x3f9150),
    paint(at(cap(0.2, 0.7), -0.9, 1.65, 0), 0x47a058),
    paint(at(new THREE.IcosahedronGeometry(0.16, 1), 0, 3.3, 0), 0xff5b8a),
  ]);
}

function rock(lod: Lod, color: number, seed: number) {
  return merge([
    paint(at(blob(1, lod ? 1 : 4, 0.85, seed), 0, 0.35, 0, 0, 0, 0, [1.2, 0.8, 1]), color, 0, 0.45),
    paint(at(blob(0.5, lod ? 0 : 3, 0.7, seed + 9), 0.95, 0.15, 0.4), color, 0, 0.45),
  ]);
}

function bush(lod: Lod, seed: number) {
  const r = rng(seed);
  return merge([
    paint(at(blob(0.55, lod ? 0 : 2, 0.4, seed), 0, 0.35, 0), 0x3f8f3a, 1, 0.6),
    paint(at(leafCloud(0.7, lod ? 20 : 110, 0.13, r), 0, 0.42, 0), 0x52a843, 1, 0.5),
    ...[0, 1, 2, 3, 4].map((i) => paint(at(new THREE.IcosahedronGeometry(0.08, 0), Math.cos(i * 1.4) * 0.6, 0.65 + r() * 0.3, Math.sin(i * 1.4) * 0.6), 0xffffff, 2)),
  ]);
}

function deadTree(lod: Lod) {
  const parts = [paint(at(new THREE.CylinderGeometry(0.1, 0.32, 3.2, lod ? 5 : 9), 0, 1.6, 0), 0x2e2422)];
  for (let i = 0; i < 5; i++) {
    const a = i * 1.9;
    parts.push(paint(at(new THREE.CylinderGeometry(0.03, 0.09, 1.5, 5), Math.cos(a) * 0.5, 2 + i * 0.35, Math.sin(a) * 0.5, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9), 0x2e2422));
  }
  return merge(parts);
}

const TYPES: Record<string, { make: (l: Lod) => THREE.BufferGeometry; col: number }> = {
  oak: { make: (l) => broadleaf(l, 0x58b23c, 1, 11), col: 0.45 },
  oak2: { make: (l) => broadleaf(l, 0x3d9440, 1, 23), col: 0.45 },
  sakura: { make: (l) => broadleaf(l, 0xffffff, 2, 37), col: 0.45 },
  pine: { make: (l) => pine(l, 5), col: 0.4 },
  bamboo: { make: (l) => bamboo(l, 8), col: 1.0 },
  palm: { make: palm, col: 0.3 },
  cactus: { make: cactus, col: 0.5 },
  rock: { make: (l) => rock(l, 0x8d8a92, 3), col: 1.1 },
  redrock: { make: (l) => rock(l, 0xc06a42, 14), col: 1.1 },
  darkrock: { make: (l) => rock(l, 0x45373a, 21), col: 1.1 },
  bush: { make: (l) => bush(l, 4), col: 0 },
  dead: { make: deadTree, col: 0.3 },
};

interface Placed { x: number; y: number; z: number; s: number; r: number }

const CELL_SIZE = 100;

export class Vegetation {
  group = new THREE.Group();
  private cells: { x: number; z: number; hi: THREE.Group; lo: THREE.Group }[] = [];

  constructor(material: THREE.Material, density: number) {
    const rand = rng(1234);
    const cells = new Map<string, Record<string, Placed[]>>();
    const place = (type: string, x: number, z: number, s: number) => {
      const k = `${Math.floor((x + HALF) / CELL_SIZE)},${Math.floor((z + HALF) / CELL_SIZE)}`;
      let c = cells.get(k);
      if (!c) cells.set(k, (c = {}));
      (c[type] ??= []).push({ x, y: heightAt(x, z) - 0.12, z, s, r: rand() * Math.PI * 2 });
      const col = TYPES[type].col;
      if (col > 0) addCircle(x, z, col * s);
    };
    const STEP = 9;
    for (let gz = -HALF + STEP; gz < HALF - STEP; gz += STEP) {
      for (let gx = -HALF + STEP; gx < HALF - STEP; gx += STEP) {
        const x = gx + (rand() - 0.5) * STEP * 0.9;
        const z = gz + (rand() - 0.5) * STEP * 0.9;
        const pick = rand();
        const size = 0.75 + rand() * 0.6;
        const h = heightAt(x, z);
        if (h < 0.9) continue;
        if (pathDist(x, z) < 5 || polyDist(x, z, RIVER) < 14) continue;
        if (POIS.some((p) => Math.hypot(x - p.x, z - p.z) < p.r * 0.92)) continue;
        const slope = slopeAt(x, z);
        const b = biomeAt(x, z);
        if (slope > 0.75) {
          if (pick < 0.1) place(b === "canyon" ? "redrock" : b === "vulkan" ? "darkrock" : "rock", x, z, size * 1.6);
          continue;
        }
        const d = pick / density;
        switch (b) {
          case "wald":
            if (d < 0.3) place("pine", x, z, size * 1.2);
            else if (d < 0.52) place("oak2", x, z, size * 1.25);
            else if (d < 0.64) place("bamboo", x, z, size);
            else if (d < 0.78) place("bush", x, z, size);
            break;
          case "wiese":
            if (d < 0.035) place("oak", x, z, size * 1.1);
            else if (d < 0.065) place("sakura", x, z, size);
            else if (d < 0.11) place("bush", x, z, size);
            else if (d < 0.125) place("rock", x, z, size * 0.7);
            else if (d < 0.16 && Math.hypot(x, z) > 90 && z < -60) place("oak2", x, z, size);
            break;
          case "berge":
            if (d < 0.16 && h < 68) place("pine", x, z, size);
            else if (d < 0.22) place("rock", x, z, size * 1.8);
            break;
          case "wueste":
            if (d < 0.035) place("cactus", x, z, size);
            else if (d < 0.05) place("redrock", x, z, size);
            break;
          case "canyon":
            if (d < 0.02) place("cactus", x, z, size * 0.8);
            else if (d < 0.08) place("redrock", x, z, size * 1.5);
            break;
          case "vulkan":
            if (Math.hypot(x - VOLCANO.x, z - VOLCANO.z) < VOLCANO.craterR + 12) break;
            if (d < 0.05) place("darkrock", x, z, size * 1.6);
            else if (d < 0.08) place("dead", x, z, size);
            break;
          case "kueste":
            if (d < 0.05 && z > 150) place("palm", x, z, size);
            else if (d < 0.07) place("rock", x, z, size * 0.6);
            break;
        }
      }
    }
    // Kirschbaum-Alleen in den Doerfern
    for (const p of POIS.filter((p) => p.id === "dorf" || p.id === "bergdorf" || p.id === "walddorf"))
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + 0.2;
        const x = p.x + Math.cos(a) * p.r * 0.86;
        const z = p.z + Math.sin(a) * p.r * 0.86;
        if (pathDist(x, z) > 5 && heightAt(x, z) > 1) place("sakura", x, z, 1.1);
      }

    const geos = new Map<string, [THREE.BufferGeometry, THREE.BufferGeometry]>();
    for (const [k, v] of Object.entries(TYPES)) geos.set(k, [v.make(0), v.make(1)]);

    const mat4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    for (const [key, types] of cells) {
      const [i, j] = key.split(",").map(Number);
      const hi = new THREE.Group();
      const lo = new THREE.Group();
      for (const [type, list] of Object.entries(types)) {
        for (const lod of [0, 1] as Lod[]) {
          const mesh = new THREE.InstancedMesh(geos.get(type)![lod], material, list.length);
          list.forEach((p, n) => {
            q.setFromAxisAngle(up, p.r);
            mat4.compose(new THREE.Vector3(p.x, p.y, p.z), q, new THREE.Vector3(p.s, p.s, p.s));
            mesh.setMatrixAt(n, mat4);
          });
          mesh.computeBoundingSphere();
          // ferne Buesche weglassen
          if (lod === 1 && type === "bush") continue;
          mesh.castShadow = lod === 0;
          mesh.receiveShadow = lod === 0;
          (lod ? lo : hi).add(mesh);
        }
      }
      hi.visible = false;
      this.group.add(hi, lo);
      this.cells.push({ x: -HALF + (i + 0.5) * CELL_SIZE, z: -HALF + (j + 0.5) * CELL_SIZE, hi, lo });
    }
  }

  update(x: number, z: number, detail: number, view: number) {
    for (const c of this.cells) {
      const d = Math.hypot(c.x - x, c.z - z);
      const near = d < 120 * detail;
      c.hi.visible = near;
      c.lo.visible = !near && d < view;
    }
  }
}

/* ---------- Gras und Blumen (vollstaendig GPU) ---------- */
function tuft(blades: number, height: number, width: number) {
  const pos: number[] = [];
  const nor: number[] = [];
  const r = rng(99);
  for (let b = 0; b < blades; b++) {
    const a = r() * Math.PI * 2;
    const ox = (r() - 0.5) * 0.55;
    const oz = (r() - 0.5) * 0.55;
    const h = height * (0.6 + r() * 0.6);
    const lean = 0.1 + r() * 0.25;
    const dx = Math.cos(a) * width;
    const dz = Math.sin(a) * width;
    const lx = -Math.sin(a) * lean;
    const lz = Math.cos(a) * lean;
    const rows = [[0, 1, 0], [0.55, 0.7, 0.35], [1, 0, 1]];
    const pt = (row: number[], side: number) => [ox + dx * row[1] * side + lx * row[2], h * row[0], oz + dz * row[1] * side + lz * row[2]];
    for (let s = 0; s < 2; s++) {
      const [p, q] = [rows[s], rows[s + 1]];
      pos.push(...pt(p, -1), ...pt(p, 1), ...pt(q, -1), ...pt(q, -1), ...pt(p, 1), ...pt(q, 1));
      for (let i = 0; i < 6; i++) nor.push(0, 1, 0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

export function createGrass(fields: FieldTextures, count: number, flowers: boolean) {
  const L = flowers ? 56 : 72;
  const r = rng(flowers ? 5 : 6);
  const data = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) data.set([r() * L, r() * L, r() * Math.PI * 2, r()], i * 4);
  const s: any = instancedBufferAttribute(new THREE.InstancedBufferAttribute(data, 4), "vec4");

  const geo = flowers
    ? (() => {
        const stem = paint(at(new THREE.CylinderGeometry(0.012, 0.016, 0.34, 3), 0, 0.17, 0), 0x3f8f2f);
        const head = paint(at(new THREE.CircleGeometry(0.085, 6), 0, 0.35, 0, -Math.PI / 2 + 0.25), 0xffffff, 1);
        return merge([stem, head]);
      })()
    : tuft(7, 0.52, 0.045);

  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0, side: THREE.DoubleSide });
  const wx = mod(s.x.sub(U.focus.x), L).sub(L / 2).add(U.focus.x);
  const wz = mod(s.y.sub(U.focus.z), L).sub(L / 2).add(U.focus.z);
  const uv = fieldUv(vec3(wx, 0, wz).xz);
  const h: any = (texture(fields.height, uv) as any).level(0).r;
  const sp: any = (texture(fields.splat, uv) as any).level(0);
  const aux: any = (texture(fields.aux, uv) as any).level(0);
  const bare = sp.r.add(sp.g).add(sp.b).add(sp.a).add(aux.a);
  const flat = smoothstep(1.2, 0.4, abs((texture(fields.height, uv.add(0.0015)) as any).level(0).r.sub(h)));
  const fade = smoothstep(L / 2, L / 2 - 14, vec3(wx.sub(U.focus.x), 0, wz.sub(U.focus.z)).length());
  const size = smoothstep(0.45, 0.1, bare).mul(smoothstep(0.7, 1.4, h)).mul(flat).mul(fade)
    .mul(s.w.mul(0.6).add(0.7)).mul(float(1).sub(U.snow.mul(flowers ? 1 : 0.7)));
  const c = cos(s.z);
  const sn = sin(s.z);
  const p: any = positionGeometry.mul(size);
  const bend = sin(time.mul(2.1).add(wx.mul(0.21)).add(wz.mul(0.17))).add(sin(time.mul(0.9).add(wx.mul(0.05))))
    .mul(positionGeometry.y).mul(U.wind).mul(0.13);
  const px = p.x.mul(c).sub(p.z.mul(sn)).add(bend.mul(size));
  const pz = p.x.mul(sn).add(p.z.mul(c)).add(bend.mul(size).mul(0.5));
  m.positionNode = vec3(wx.add(px), h.add(p.y).sub(0.03), wz.add(pz));

  const tint: any = mx_noise_float(vec3(positionWorld.xz.mul(0.035), 0)).mul(0.5).add(0.5);
  const tip = smoothstep(0.0, 0.55, positionGeometry.y);
  if (flowers) {
    const kind: any = attribute("kind", "float");
    const palette = s.w.greaterThan(0.66).select(vec3(1.0, 0.35, 0.55), s.w.greaterThan(0.33).select(vec3(1.0, 0.86, 0.12), vec3(0.75, 0.78, 1.0)));
    m.colorNode = kind.greaterThan(0.5).select(palette, attribute("color", "vec3"));
  } else {
    m.colorNode = mix(vec3(0.022, 0.1, 0.012), mix(vec3(0.2, 0.45, 0.04), vec3(0.45, 0.55, 0.07), tint), tip)
      .mul(U.grassTint)
      .mul(mix(vec3(1), vec3(0.6, 0.75, 0.62), aux.g));
  }
  m.roughnessNode = mix(float(0.85), float(0.6), U.wet);

  const mesh = new THREE.InstancedMesh(geo, m, count);
  const id = new THREE.Matrix4();
  for (let i = 0; i < count; i++) mesh.setMatrixAt(i, id);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  return mesh;
}
