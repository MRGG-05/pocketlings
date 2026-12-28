/** Doerfer, Stadt, Arenen, Bruecken, Leuchtturm. Geometrien werden je Ort nach Material gebuendelt. */
/* eslint-disable @typescript-eslint/no-explicit-any */
import * as THREE from "three/webgpu";
import {
  abs, float, floor, fract, mix, mx_noise_float, positionLocal, positionWorld, sin, smoothstep, time, uniform, vec3,
} from "three/tsl";
import { U } from "../render/uniforms";
import { addBox, addCircle, addPlatform } from "./collision";
import { PATHS, POIS, RIVER, heightAt, pathDist, poi } from "./map";
import { at, merge } from "./geo";
import { rng } from "./noise";

export type SpotKind = "heal" | "shop" | "lab" | "arena" | "sign";
export interface Spot {
  x: number;
  z: number;
  kind: SpotKind;
  id: string;
  label: string;
}

/* ---------- Materialien ---------- */
function std(color: number, rough = 0.8, opts: { pattern?: "plaster" | "wood" | "tile" | "stone"; metal?: number; double?: boolean } = {}) {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: opts.metal ?? 0, side: opts.double ? THREE.DoubleSide : THREE.FrontSide });
  const base: any = uniform(new THREE.Color(color));
  const p: any = positionWorld;
  let c: any = base;
  if (opts.pattern === "plaster") c = base.mul(mx_noise_float(p.mul(2.2)).mul(0.07).add(mx_noise_float(p.mul(11)).mul(0.05)).add(1));
  if (opts.pattern === "wood")
    c = base.mul(mx_noise_float(vec3(p.x.mul(9), p.y.mul(1.2), p.z.mul(9))).mul(0.2).add(1));
  if (opts.pattern === "stone") {
    const q = vec3(p.x.mul(1.4).add(floor(p.y.mul(2.6)).mul(0.5)), p.y.mul(2.6), p.z.mul(1.4));
    const joint = smoothstep(0.0, 0.08, fract(q.y)).mul(smoothstep(0.0, 0.05, fract(q.x.add(q.z))));
    c = base.mul(mix(float(0.6), float(1), joint)).mul(mx_noise_float(floor(q).mul(3.1)).mul(0.18).add(1));
  }
  if (opts.pattern === "tile") {
    const rows = fract(p.y.mul(3.4));
    const cols = abs(sin(p.x.add(p.z).mul(9)));
    c = base.mul(rows.mul(0.35).add(0.75)).mul(cols.mul(0.18).add(0.88));
  }
  const snowy = opts.pattern === "tile" ? U.snow.mul(0.8) : float(0);
  m.colorNode = mix(c, vec3(0.9, 0.93, 1), snowy);
  m.roughnessNode = mix(float(rough), float(rough * 0.3), U.wet);
  return m;
}

function glow(color: number, day: number, night: number) {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.15, metalness: 0.3 });
  m.colorNode = uniform(new THREE.Color(0x2a4a66));
  m.emissiveNode = uniform(new THREE.Color(color)).mul(mix(float(day), float(night), U.night));
  return m;
}

export function makeMaterials() {
  return {
    wall: std(0xf7ecd6, 0.9, { pattern: "plaster" }),
    wall2: std(0xbfe0e8, 0.85, { pattern: "plaster" }),
    wall3: std(0xf3c9a0, 0.9, { pattern: "plaster" }),
    wood: std(0x7a4a2a, 0.75, { pattern: "wood" }),
    stone: std(0xa9a5a0, 0.85, { pattern: "stone" }),
    roofRed: std(0xd8462f, 0.45, { pattern: "tile", double: true }),
    roofBlue: std(0x2f6fc4, 0.4, { pattern: "tile", double: true }),
    roofTeal: std(0x22917f, 0.4, { pattern: "tile", double: true }),
    roofPink: std(0xf0679a, 0.45, { pattern: "tile", double: true }),
    roofDark: std(0x494e6a, 0.5, { pattern: "tile", double: true }),
    roofGold: std(0xf0b021, 0.3, { pattern: "tile", double: true, metal: 0.35 }),
    red: std(0xd93a2b, 0.5),
    white: std(0xfafafa, 0.6, { pattern: "plaster" }),
    dark: std(0x2b2b36, 0.5),
    gold: std(0xffcc33, 0.22, { metal: 0.9 }),
    cloth: std(0xe9b949, 0.95, { double: true }),
    cloth2: std(0x3aa6b9, 0.95, { double: true }),
    window: glow(0xffc766, 0.04, 2.4),
    lantern: glow(0xff8a3a, 0.35, 5),
    crystal: glow(0x55e6ff, 0.8, 3),
  };
}
type Mats = ReturnType<typeof makeMaterials>;
type MatKey = keyof Mats;

class Site {
  private buckets = new Map<MatKey, THREE.BufferGeometry[]>();
  private m = new THREE.Matrix4();
  x = 0;
  y = 0;
  z = 0;
  rot = 0;

  origin(x: number, z: number, rot = 0, y = heightAt(x, z)) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.rot = rot;
    this.m.makeRotationY(rot).setPosition(x, y, z);
  }
  add(mat: MatKey, g: THREE.BufferGeometry) {
    let geo = g.index ? g.toNonIndexed() : g;
    geo.applyMatrix4(this.m);
    if (!geo.attributes.uv) geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    let b = this.buckets.get(mat);
    if (!b) this.buckets.set(mat, (b = []));
    b.push(geo);
  }
  box(mat: MatKey, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
    this.add(mat, at(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz));
  }
  cyl(mat: MatKey, r1: number, r2: number, h: number, x: number, y: number, z: number, seg = 20, rx = 0, rz = 0) {
    this.add(mat, at(new THREE.CylinderGeometry(r1, r2, h, seg), x, y, z, rx, 0, rz));
  }
  world(lx: number, lz: number): [number, number] {
    const c = Math.cos(this.rot);
    const s = Math.sin(this.rot);
    return [this.x + lx * c + lz * s, this.z - lx * s + lz * c];
  }
  flush(mats: Mats, group: THREE.Group) {
    for (const [k, list] of this.buckets) {
      const mesh = new THREE.Mesh(merge(list), mats[k]);
      mesh.castShadow = k !== "window" && k !== "lantern";
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    this.buckets.clear();
  }
}

/** Geschwungenes asiatisches Walmdach. */
function roof(w: number, d: number, h: number) {
  const g = new THREE.PlaneGeometry(w, d, 32, 32);
  const p = g.attributes.position;
  const ridge = Math.max(w - d, w * 0.18) / 2;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getY(i);
    const mx = Math.max(0, Math.abs(x) - ridge) / (w / 2 - ridge);
    const m = Math.min(1, Math.max(mx, Math.abs(z) / (d / 2)));
    const corner = Math.pow(Math.abs((x / w) * 2) * Math.abs((z / d) * 2), 4);
    p.setXYZ(i, x, h * Math.pow(1 - m, 1.35) + corner * h * 0.3, -z);
  }
  g.computeVertexNormals();
  return g;
}

function house(s: Site, o: { w: number; d: number; floors: number; roof: MatKey; wall: MatKey }) {
  const { w, d, floors } = o;
  const fh = 3;
  s.box("stone", w + 0.5, 1.2, d + 0.5, 0, -0.25, 0);
  for (let f = 0; f < floors; f++) {
    const y0 = 0.35 + f * fh;
    s.box(o.wall, w, fh, d, 0, y0 + fh / 2, 0);
    s.box("wood", w + 0.24, 0.2, d + 0.24, 0, y0 + fh, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) s.box("wood", 0.26, fh, 0.26, (sx * w) / 2, y0 + fh / 2, (sz * d) / 2);
    const n = Math.max(2, Math.floor(w / 2.6));
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + ((i + 0.5) * w) / n;
      if (f === 0 && Math.abs(x) < 1.2) continue;
      for (const sz of [-1, 1]) {
        s.box("wood", 1.25, 1.35, 0.1, x, y0 + 1.6, (sz * d) / 2);
        s.box("window", 1.05, 1.15, 0.14, x, y0 + 1.6, (sz * d) / 2);
        s.box("wood", 0.07, 1.15, 0.18, x, y0 + 1.6, (sz * d) / 2);
        s.box("wood", 1.05, 0.07, 0.18, x, y0 + 1.6, (sz * d) / 2);
        s.box("wood", 1.4, 0.12, 0.36, x, y0 + 0.9, (sz * d) / 2);
      }
    }
    for (const sx of [-1, 1]) {
      s.box("wood", 0.1, 1.3, 1.5, (sx * w) / 2, y0 + 1.6, 0);
      s.box("window", 0.14, 1.1, 1.3, (sx * w) / 2, y0 + 1.6, 0);
      s.box("wood", 0.18, 1.1, 0.07, (sx * w) / 2, y0 + 1.6, 0);
    }
    if (f < floors - 1) s.add(o.roof, at(roof(w + 1.6, d + 1.6, 0.7), 0, y0 + fh - 0.1, 0));
  }
  const top = 0.35 + floors * fh;
  s.add(o.roof, at(roof(w + 2, d + 2, d * 0.45), 0, top - 0.05, 0));
  s.box(o.roof, Math.max(w - d, w * 0.2) + 0.6, 0.28, 0.34, 0, top + d * 0.45, 0);
  s.box("stone", 0.6, 1.8, 0.6, w * 0.25, top + d * 0.28, -d * 0.18);
  // Tuer mit Vordach
  s.box("wood", 1.7, 2.45, 0.12, 0, 1.55, d / 2 + 0.03);
  s.box("dark", 1.35, 2.2, 0.16, 0, 1.45, d / 2 + 0.04);
  s.add("gold", at(new THREE.SphereGeometry(0.07, 10, 8), 0.4, 1.4, d / 2 + 0.15));
  s.add(o.roof, at(roof(2.8, 1.8, 0.45), 0, 2.95, d / 2 + 0.6));
  s.box("stone", 2.2, 0.22, 1.2, 0, 0.2, d / 2 + 0.6);
  for (const sx of [-1, 1]) {
    s.box("dark", 0.04, 0.3, 0.04, sx * 1.25, 2.75, d / 2 + 0.7);
    s.add("lantern", at(new THREE.SphereGeometry(0.22, 14, 10), sx * 1.25, 2.4, d / 2 + 0.7, 0, 0, 0, [1, 1.25, 1]));
    // Blumenkasten
    s.box("wood", 1.2, 0.35, 0.4, sx * (w / 2 - 1.1), 0.45, d / 2 + 0.3);
    for (let i = 0; i < 5; i++) s.add(i % 2 ? "roofPink" : "roofGold", at(new THREE.IcosahedronGeometry(0.14, 1), sx * (w / 2 - 1.55 + i * 0.22), 0.7, d / 2 + 0.3));
  }
  addBox(s.x, s.z, w / 2 + 0.2, d / 2 + 0.2, s.rot);
}

function torii(s: Site, scale = 1) {
  for (const x of [-3, 3]) {
    s.cyl("red", 0.26 * scale, 0.32 * scale, 5.4 * scale, x * scale, 2.7 * scale, 0);
    s.cyl("dark", 0.42 * scale, 0.45 * scale, 0.5, x * scale, 0.2, 0);
    const [wx, wz] = s.world(x * scale, 0);
    addCircle(wx, wz, 0.4 * scale);
  }
  s.box("red", 7.4 * scale, 0.35 * scale, 0.35 * scale, 0, 4.2 * scale, 0);
  s.add("red", at(roof(9 * scale, 1.1 * scale, 0.45 * scale), 0, 5.35 * scale, 0));
  s.box("dark", 8.6 * scale, 0.18 * scale, 0.55 * scale, 0, 5.85 * scale, 0);
  s.box("gold", 0.9 * scale, 0.7 * scale, 0.2, 0, 4.75 * scale, 0);
}

function lanternPost(s: Site) {
  s.cyl("stone", 0.3, 0.4, 0.3, 0, 0.15, 0, 8);
  s.cyl("stone", 0.11, 0.14, 1.2, 0, 0.9, 0, 8);
  s.box("stone", 0.6, 0.12, 0.6, 0, 1.55, 0);
  s.box("lantern", 0.36, 0.38, 0.36, 0, 1.8, 0);
  s.add("roofDark", at(roof(0.95, 0.95, 0.35), 0, 2.0, 0));
  addCircle(s.x, s.z, 0.35);
}

function pagoda(s: Site, tiers: number) {
  s.box("stone", 7, 1, 7, 0, 0.2, 0);
  let y = 0.7;
  for (let i = 0; i < tiers; i++) {
    const w = 5 - i * 0.6;
    s.box("wall", w, 2.2, w, 0, y + 1.1, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) s.box("red", 0.25, 2.2, 0.25, (sx * w) / 2, y + 1.1, (sz * w) / 2);
    for (const sz of [-1, 1]) s.box("window", w * 0.45, 0.9, 0.1, 0, y + 1.2, (sz * w) / 2);
    s.add("roofTeal", at(roof(w + 2.6, w + 2.6, 1.15), 0, y + 2.15, 0));
    y += 2.8;
  }
  s.cyl("gold", 0.05, 0.14, 2.4, 0, y + 1.1, 0, 8);
  for (let i = 0; i < 4; i++) s.add("gold", at(new THREE.TorusGeometry(0.3 - i * 0.05, 0.06, 6, 16), 0, y + 0.5 + i * 0.4, 0, Math.PI / 2));
  addBox(s.x, s.z, 3.5, 3.5, s.rot);
}

/** Arena: Halle mit Saeulen, Doppeldach und Typ-Kristall. */
function arena(s: Site, roofMat: MatKey, emblem: MatKey) {
  s.box("stone", 19, 1.1, 15, 0, -0.1, 0);
  s.box("stone", 6, 0.4, 2.4, 0, 0.2, 8.4);
  s.box("wall", 14, 5, 10, 0, 2.95, -0.5);
  for (let x = -8; x <= 8; x += 3.2) {
    if (Math.abs(x) < 1) continue;
    s.cyl("red", 0.34, 0.38, 5.2, x, 3, 6);
    s.cyl("gold", 0.46, 0.46, 0.3, x, 5.5, 6);
  }
  s.box("wood", 17.6, 0.5, 13.6, 0, 5.7, 0);
  s.add(roofMat, at(roof(20, 16, 2.6), 0, 5.85, 0));
  s.box("wall", 8, 2, 5.5, 0, 8.6, 0);
  for (const x of [-2.5, 0, 2.5]) for (const z of [-2.75, 2.75]) s.box("window", 1.5, 1.1, 0.14, x, 8.7, z);
  s.add(roofMat, at(roof(11.5, 9, 3), 0, 9.55, 0));
  s.add("gold", at(new THREE.TorusGeometry(1.15, 0.16, 12, 40), 0, 7.2, 8));
  s.add(emblem, at(new THREE.OctahedronGeometry(0.85, 0), 0, 7.2, 8));
  s.box("dark", 3, 3.6, 0.2, 0, 2.2, 4.55);
  s.box("gold", 3.4, 0.3, 0.3, 0, 4.15, 4.6);
  addBox(s.x, s.z, 9.5, 7.2, s.rot);
}

function tent(s: Site, mat: MatKey) {
  s.add(mat, at(new THREE.ConeGeometry(2.6, 2.8, 6, 3, true), 0, 1.4, 0));
  s.cyl("wood", 0.06, 0.06, 3.4, 0, 1.7, 0, 6);
  addCircle(s.x, s.z, 2.2);
}

function stall(s: Site, mat: MatKey) {
  for (const x of [-1.4, 1.4]) for (const z of [-0.8, 0.8]) s.cyl("wood", 0.08, 0.08, 2.4, x, 1.2, z, 8);
  s.add(mat, at(roof(3.8, 2.4, 0.6), 0, 2.35, 0));
  s.box("wood", 3, 0.9, 1.3, 0, 0.45, 0);
  const r = rng(Math.round(s.x + s.z) + 99);
  for (let i = 0; i < 14; i++) s.add(r() > 0.5 ? "red" : "gold", at(new THREE.IcosahedronGeometry(0.16, 1), -1.2 + r() * 2.4, 1.05, -0.4 + r() * 0.8));
  addBox(s.x, s.z, 1.6, 0.9, s.rot);
}

function signpost(s: Site) {
  s.cyl("wood", 0.09, 0.11, 1.4, 0, 0.7, 0, 8);
  s.box("wood", 1.5, 0.8, 0.12, 0, 1.55, 0);
  s.box("wall", 1.3, 0.6, 0.14, 0, 1.55, 0);
  addCircle(s.x, s.z, 0.3);
}

function segCross(a: number[], b: number[], c: number[], d: number[]) {
  const r = [b[0] - a[0], b[1] - a[1]];
  const s = [d[0] - c[0], d[1] - c[1]];
  const den = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(den) < 1e-6) return null;
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den;
  const u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + r[0] * t, a[1] + r[1] * t] : null;
}

export function createStructures() {
  const mats = makeMaterials();
  const group = new THREE.Group();
  const spots: Spot[] = [];
  const s = new Site();
  const R = rng(77);

  const face = (cx: number, cz: number, x: number, z: number) => Math.atan2(cx - x, cz - z);
  const spot = (kind: SpotKind, id: string, label: string, dz: number) => {
    const [x, z] = s.world(0, dz);
    spots.push({ x, z, kind, id, label });
  };
  const building = (cx: number, cz: number, ox: number, oz: number, o: Parameters<typeof house>[1]) => {
    const x = cx + ox;
    const z = cz + oz;
    s.origin(x, z, face(cx, cz, x, z));
    house(s, o);
  };
  const healHouse = (cx: number, cz: number, ox: number, oz: number, id: string) => {
    building(cx, cz, ox, oz, { w: 8, d: 6, floors: 1, roof: "roofPink", wall: "white" });
    // Herzschild
    for (const x of [-0.25, 0.25]) s.add("red", at(new THREE.SphereGeometry(0.34, 16, 12), x, 3.85, 3.9));
    s.add("red", at(new THREE.ConeGeometry(0.56, 0.7, 4), 0, 3.45, 3.9, Math.PI, Math.PI / 4, 0, [1, 1, 0.5]));
    spot("heal", id, "Heilhaus", 4.6);
  };
  const shop = (cx: number, cz: number, ox: number, oz: number, id: string) => {
    building(cx, cz, ox, oz, { w: 7, d: 5.5, floors: 1, roof: "roofBlue", wall: "wall2" });
    s.add("gold", at(new THREE.TorusGeometry(0.45, 0.13, 10, 24), 0, 3.75, 3.6));
    spot("shop", id, "Laden", 4.4);
  };
  const lanterns = (list: [number, number][]) => {
    for (const [x, z] of list) {
      s.origin(x, z);
      lanternPost(s);
    }
  };
  const sign = (x: number, z: number, id: string, label: string) => {
    s.origin(x, z, Math.atan2(-x, -z));
    signpost(s);
    spots.push({ x, z, kind: "sign", id, label });
  };
  const arenaAt = (x: number, z: number, rot: number, r: MatKey, e: MatKey, id: string, label: string) => {
    s.origin(x, z, rot);
    arena(s, r, e);
    spot("arena", id, label, 10.4);
  };

  // Bluetenhain
  healHouse(0, 0, -24, -20, "heal-dorf");
  shop(0, 0, 26, -20, "shop-dorf");
  s.origin(26, 26, face(0, 0, 26, 26));
  house(s, { w: 11, d: 7, floors: 1, roof: "roofTeal", wall: "wall" });
  s.add("white", at(new THREE.SphereGeometry(1.5, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), 3, 5.4, -1));
  spot("lab", "lab", "Labor von Professorin Linde", 5);
  building(0, 0, -30, 24, { w: 7, d: 5.5, floors: 2, roof: "roofRed", wall: "wall" });
  building(0, 0, -50, -34, { w: 7, d: 5.5, floors: 1, roof: "roofRed", wall: "wall3" });
  building(0, 0, 46, -38, { w: 6.5, d: 5, floors: 1, roof: "roofTeal", wall: "wall" });
  building(0, 0, -52, 36, { w: 6.5, d: 5.5, floors: 1, roof: "roofBlue", wall: "wall" });
  building(0, 0, 48, 36, { w: 7, d: 5, floors: 1, roof: "roofRed", wall: "wall2" });
  s.origin(-10, -52, 0);
  pagoda(s, 3);
  s.origin(-13, -92, Math.atan2(-20, -110));
  torii(s);
  s.origin(11, 92, 0.1);
  torii(s);
  lanterns([[-6, -14], [6, -28], [8, 16], [-10, 14], [-22, 6], [22, -4], [16, 52], [2, 46]]);
  s.origin(-12, -8, 0);
  s.cyl("stone", 2, 2.2, 0.9, 0, 0.3, 0, 32);
  s.cyl("crystal", 1.65, 1.65, 0.1, 0, 0.72, 0, 32);
  s.cyl("stone", 0.25, 0.4, 1.8, 0, 1.3, 0, 12);
  s.add("crystal", at(new THREE.OctahedronGeometry(0.45), 0, 2.6, 0));
  addCircle(-12, -8, 2.2);
  sign(7, -6, "sign-dorf", "Blütenhain – Wo jede Reise beginnt. N: Wolkenrast · S: Azurin · W: Flüsterwald · O: Rotschlucht");
  s.flush(mats, group);

  // Azurin-Stadt
  const city = poi("stadt");
  healHouse(city.x, city.z, -24, -28, "heal-stadt");
  shop(city.x, city.z, 30, 26, "shop-stadt");
  arenaAt(100, 415, face(40, 450, 100, 415), "roofBlue", "crystal", "azurin", "Hafen-Arena (Wasser)");
  const roofs: MatKey[] = ["roofRed", "roofBlue", "roofTeal", "roofDark", "roofGold"];
  const walls: MatKey[] = ["wall", "wall2", "wall3", "white"];
  for (const ox of [-84, -54, -24, 6, 36, 66, 94])
    for (const oz of [-70, -48, -12, 20, 52, 76]) {
      const x = city.x + ox + (R() - 0.5) * 5;
      const z = city.z + oz + (R() - 0.5) * 5;
      if (pathDist(x, z) < 9 || heightAt(x, z) < 2 || R() < 0.3) continue;
      if (spots.some((p) => Math.hypot(p.x - x, p.z - z) < 17) || Math.hypot(ox, oz) < 16) continue;
      s.origin(x, z, Math.round(face(city.x, city.z, x, z) / (Math.PI / 2)) * (Math.PI / 2));
      house(s, { w: 7 + R() * 3, d: 5.5 + R() * 1.5, floors: 1 + Math.floor(R() * 3), roof: roofs[Math.floor(R() * 5)], wall: walls[Math.floor(R() * 4)] });
    }
  for (const [x, z, m] of [[28, 436, "cloth"], [54, 436, "cloth2"], [28, 466, "cloth2"]] as [number, number, MatKey][]) {
    s.origin(x, z, 0);
    stall(s, m);
  }
  lanterns([[34, 420], [46, 448], [30, 452], [52, 478], [20, 500], [44, 520]]);
  sign(48, 390, "sign-stadt", "Azurin-Stadt – Die Perle der Südküste. Hafen-Arena im Osten.");
  s.flush(mats, group);
  // Pier und Boote
  {
    let z0 = 520;
    while (z0 < 640 && heightAt(40, z0) > 1.2) z0 += 2;
    const y = 1.6;
    s.origin(40, z0 + 18, 0, y);
    s.box("wood", 5, 0.3, 44, 0, -0.15, 0);
    for (let z = -20; z <= 20; z += 5) for (const x of [-2.3, 2.3]) s.cyl("wood", 0.2, 0.2, 6, x, -2.6, z, 8);
    addPlatform({ x: 40, z: z0 + 18, hw: 2.4, hd: 23, rot: 0, y: () => y });
    for (const [bx, bz, m] of [[-9, 6, "red"], [10, 14, "roofBlue"], [-12, 24, "roofTeal"]] as [number, number, MatKey][]) {
      s.origin(40 + bx, z0 + 18 + bz, 0.2 * bx * 0.1, 0.2);
      s.add(m, at(new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0, 0.5, 0, 0, 0, 0, [1.6, 1.2, 4]));
      s.box("wood", 2.9, 0.12, 6.4, 0, 0.5, 0);
      s.cyl("wood", 0.08, 0.1, 5, 0, 3, 0, 8);
      s.add("white", at(new THREE.ConeGeometry(1.8, 3.8, 3, 1), 0, 3.4, 0.2, 0, 0, 0, [1, 1, 0.08]));
    }
    s.flush(mats, group);
  }

  // Bergdorf Wolkenrast
  const b = poi("bergdorf");
  healHouse(b.x, b.z, -22, 8, "heal-berg");
  arenaAt(b.x + 4, b.z - 30, 0, "roofDark", "gold", "wolken", "Gipfel-Arena (Stein)");
  building(b.x, b.z, 24, 10, { w: 7, d: 5.5, floors: 1, roof: "roofDark", wall: "wood" });
  building(b.x, b.z, -30, -16, { w: 6, d: 5, floors: 1, roof: "roofRed", wall: "wood" });
  building(b.x, b.z, 30, -14, { w: 6, d: 5, floors: 2, roof: "roofDark", wall: "wall" });
  s.origin(b.x + 5, b.z + 45, 0.2);
  torii(s);
  lanterns([[b.x + 6, b.z - 6], [b.x - 8, b.z + 12], [b.x + 9, b.z + 22]]);
  sign(b.x + 7, b.z + 30, "sign-berg", "Wolkenrast – Höchstes Dorf der Insel. Warm anziehen!");
  s.flush(mats, group);

  // Mooshuetten im Wald
  const w = poi("walddorf");
  arenaAt(w.x, w.z - 26, 0, "roofTeal", "crystal", "moos", "Wald-Arena (Pflanze)");
  healHouse(w.x, w.z, -24, 16, "heal-wald");
  building(w.x, w.z, 20, 18, { w: 6, d: 5, floors: 1, roof: "roofTeal", wall: "wood" });
  building(w.x, w.z, -28, -12, { w: 6, d: 5, floors: 1, roof: "roofTeal", wall: "wood" });
  lanterns([[w.x + 7, w.z - 8], [w.x - 7, w.z + 6], [w.x + 18, w.z + 4]]);
  s.flush(mats, group);

  // Oase
  const o = poi("oase");
  healHouse(o.x, o.z, -24, -18, "heal-oase");
  shop(o.x, o.z, 20, 12, "shop-oase");
  building(o.x, o.z, 16, -20, { w: 6, d: 5, floors: 1, roof: "roofGold", wall: "wall3" });
  for (const [ox, oz, m] of [[-28, 6, "cloth"], [-2, -28, "cloth2"]] as [number, number, MatKey][]) {
    s.origin(o.x + ox, o.z + oz);
    tent(s, m);
  }
  s.flush(mats, group);

  // Glutfeld am Vulkan
  const g = poi("glutfeld");
  arenaAt(g.x + 6, g.z - 14, -0.35, "roofRed", "lantern", "glut", "Glut-Arena (Feuer)");
  s.origin(g.x - 6, g.z + 24, -0.3);
  torii(s);
  lanterns([[g.x - 10, g.z + 6], [g.x + 14, g.z + 8]]);
  s.flush(mats, group);

  // Schluchtlager
  const c = poi("schlucht");
  for (const [ox, oz, m] of [[-12, -12, "cloth"], [12, -13, "cloth2"], [14, 12, "cloth"]] as [number, number, MatKey][]) {
    s.origin(c.x + ox, c.z + oz);
    tent(s, m);
  }
  sign(c.x - 6, c.z + 7, "sign-schlucht", "Rotschlucht-Lager. Vorsicht vor Steinschlag und Sandur-Nestern.");
  s.flush(mats, group);

  // Bruecken an allen Weg-Fluss-Kreuzungen
  for (const path of PATHS)
    for (let i = 0; i < path.length - 1; i++)
      for (let j = 0; j < RIVER.length - 1; j++) {
        const hit = segCross(path[i], path[i + 1], RIVER[j], RIVER[j + 1]);
        if (!hit) continue;
        const rot = Math.atan2(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]);
        const half = 26;
        const [x, z] = hit;
        const end = (k: number) => Math.max(1.2, heightAt(x + Math.sin(rot) * half * k, z + Math.cos(rot) * half * k));
        const ya = end(-1);
        const yb = end(1);
        const deck = (lz: number) => {
          const t = (lz + half) / (half * 2);
          return ya + (yb - ya) * t + Math.sin(Math.PI * t) * 2.2;
        };
        s.origin(x, z, rot, 0);
        const n = 48;
        const len = (half * 2) / n;
        for (let k = 0; k < n; k++) {
          const lz = -half + (k + 0.5) * len;
          const y = deck(lz);
          const tilt = -Math.atan2(deck(lz + 0.5) - deck(lz - 0.5), 1);
          s.box("wood", 4.4, 0.24, len + 0.06, 0, y - 0.14, lz, tilt);
          for (const x2 of [-2.15, 2.15]) {
            s.box("red", 0.16, 0.14, len + 0.08, x2, y + 1.05, lz, tilt);
            if (k % 3 === 0) {
              s.box("red", 0.22, 1.2, 0.22, x2, y + 0.55, lz);
              s.add("gold", at(new THREE.SphereGeometry(0.15, 8, 6), x2, y + 1.25, lz));
            }
          }
          if (k % 8 === 4) for (const x2 of [-1.8, 1.8]) s.cyl("stone", 0.34, 0.4, y + 5, x2, (y - 5) / 2, lz, 10);
        }
        addPlatform({ x, z, hw: 2, hd: half, rot, y: deck });
        for (const x2 of [-2.3, 2.3]) {
          const [bx, bz] = s.world(x2, 0);
          addBox(bx, bz, 0.15, half - 3, rot);
        }
        s.flush(mats, group);
      }

  // Leuchtturm
  const l = poi("leuchtturm");
  s.origin(l.x, l.z, 0);
  s.cyl("stone", 6, 6.8, 2, 0, 0.4, 0, 48);
  const H = 24;
  for (let i = 0; i < 6; i++) {
    const r1 = 3.6 - i * 0.28;
    s.cyl(i % 2 ? "red" : "white", r1 - 0.28, r1, H / 6, 0, 1.4 + (i + 0.5) * (H / 6), 0, 48);
    if (i > 0 && i < 5) s.box("window", 0.8, 1.1, 0.3, 0, 1.4 + i * (H / 6) + 1.8, r1 - 0.32);
  }
  s.cyl("dark", 3, 2.4, 0.5, 0, H + 1.6, 0, 48);
  s.add("dark", at(new THREE.TorusGeometry(2.8, 0.08, 6, 48), 0, H + 2.8, 0, Math.PI / 2));
  for (let i = 0; i < 16; i++) s.box("dark", 0.1, 1, 0.1, Math.cos((i * Math.PI) / 8) * 2.8, H + 2.3, Math.sin((i * Math.PI) / 8) * 2.8);
  s.cyl("lantern", 1.5, 1.5, 2.4, 0, H + 3, 0, 24);
  for (let i = 0; i < 8; i++) s.box("dark", 0.14, 2.4, 0.14, Math.cos((i * Math.PI) / 4) * 1.55, H + 3, Math.sin((i * Math.PI) / 4) * 1.55);
  s.add("roofRed", at(new THREE.ConeGeometry(2.3, 2, 32), 0, H + 5.2, 0));
  s.add("gold", at(new THREE.SphereGeometry(0.3, 16, 12), 0, H + 6.4, 0));
  s.box("dark", 1.4, 2.4, 0.4, 0, 2.5, 3.5);
  addCircle(l.x, l.z, 6.5);
  sign(l.x + 9, l.z - 8, "sign-turm", "Leuchtturm-Kap – Nachts weist sein Licht den Schiffen den Weg.");
  s.flush(mats, group);

  // Rotierende Lichtkegel
  const beamMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  beamMat.colorNode = vec3(1.0, 0.85, 0.5);
  beamMat.opacityNode = smoothstep(-35, 35, positionLocal.y).mul(U.night.mul(0.22)).mul(sin(time.mul(3)).mul(0.08).add(1));
  const beams = new THREE.Group();
  for (const dir of [1, -1]) {
    const cone = new THREE.ConeGeometry(6, 70, 32, 1, true);
    const m = new THREE.Mesh(cone, beamMat);
    m.rotation.z = (dir * Math.PI) / 2;
    m.position.x = dir * 35;
    beams.add(m);
  }
  beams.position.set(l.x, heightAt(l.x, l.z) + H + 3, l.z);
  group.add(beams);

  void POIS;
  return { group, spots, beams };
}
