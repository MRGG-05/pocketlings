/* eslint-disable @typescript-eslint/no-explicit-any */
/** Instanzierte Bäume, Felsen, Kakteen, Blumen und ein mitlaufendes Grasfeld. */
import * as THREE from "three/webgpu";
import {
  attribute, float, mix, mx_noise_float, normalWorld, positionLocal, positionWorld, sin, smoothstep, step, vec3,
} from "three/tsl";
import { fbm, mulberry, vnoise } from "../noise";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { ball, Builder, cone, cyl } from "./geo";
import { biomeAt, heightAt, PLACES, riverDist, roadDist, WORLD_HALF } from "./terrain";
import { U } from "./uniforms";

export function foliageMaterial(roughness = 0.82, flip = false): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial({ side: flip ? THREE.DoubleSide : THREE.FrontSide });
  const color = attribute("color", "vec3") as any;
  const leaf = attribute("leaf", "float") as any;
  const sway = attribute("sway", "float") as any;
  const pw = positionWorld as any;
  const lum = color.y.mul(1.6).add(0.45);
  const variation = mx_noise_float(pw.xz.mul(0.09)).mul(0.22).add(1);
  let col: any = mix(color, (U.leaf as any).mul(lum), step(0.5, leaf).mul(step(leaf, 1.5)));
  col = mix(col, (U.blossom as any).mul(color.x.add(0.3)), step(1.5, leaf));
  col = col.mul(variation).mul(mx_noise_float(pw.mul(2.6)).mul(0.14).add(1));
  const snow = U.snow.mul(smoothstep(0.25, 0.8, (normalWorld as any).y));
  mat.colorNode = mix(col, vec3(0.85, 0.89, 0.96), snow);
  mat.roughnessNode = mix(float(roughness), float(0.35), U.wetness);
  mat.metalnessNode = float(0);
  const p = positionLocal as any;
  const gust: any = sin(U.time.mul(1.7).add(p.x.mul(0.23)).add(p.z.mul(0.19))).add(sin(U.time.mul(3.1).add(p.x)).mul(0.35));
  mat.positionNode = p.add(vec3(gust.mul(sway).mul(U.wind).mul(0.09), 0, gust.mul(sway).mul(U.wind).mul(0.05)));
  return mat;
}

/** Unregelmäßige Laubkugel */
function clump(r: number, seed: number) {
  const raw = ball(r, 4);
  raw.deleteAttribute("normal");
  raw.deleteAttribute("uv");
  const g = mergeVertices(raw);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + (vnoise(v.x * 2.4 + seed, v.y * 2.4 + v.z * 2.4) - 0.5) * 0.45;
    p.setXYZ(i, v.x * k, v.y * k, v.z * k);
  }
  g.computeVertexNormals();
  return g;
}

function broadTree(leafKind: number) {
  const b = new Builder();
  const green = leafKind === 2 ? 0xff9cc4 : 0x4f9e30;
  b.add(cyl(0.22, 0.42, 3.4, 9), 0x6e4526, { p: [0, 1.7, 0] });
  b.add(cyl(0.09, 0.16, 1.6, 6), 0x6e4526, { p: [0.6, 3, 0], r: [0, 0, -0.75] });
  b.add(cyl(0.09, 0.16, 1.5, 6), 0x6e4526, { p: [-0.55, 2.7, 0.2], r: [0.2, 0, 0.8] });
  const blobs: [number, number, number, number][] = [[0, 5, 0, 1.9], [1.35, 4.2, 0.2, 1.25], [-1.3, 4, 0.5, 1.2], [0.2, 4.3, -1.3, 1.3], [0.1, 6.2, 0.3, 1.15], [-0.2, 4, 1.3, 1.1]];
  blobs.forEach(([x, y, z, r], i) => b.add(clump(r, i * 7), green, { p: [x, y, z], leaf: leafKind, sway: 0.6 + y * 0.08 }));
  return b.build();
}

function pine() {
  const b = new Builder();
  b.add(cyl(0.18, 0.36, 2.6, 8), 0x5a3a22, { p: [0, 1.3, 0] });
  for (let i = 0; i < 5; i++) {
    b.add(cone(2.3 - i * 0.38, 2.1, 11), i % 2 ? 0x1f6b3a : 0x287a40, { p: [0, 2.6 + i * 1.15, 0], r: [0, i, 0], sway: i * 0.25 });
  }
  return b.build();
}

function palm() {
  const b = new Builder();
  for (let i = 0; i < 7; i++) b.add(cyl(0.2 - i * 0.012, 0.25 - i * 0.012, 0.95, 8), 0x8a6238, { p: [i * i * 0.022, 0.45 + i * 0.9, 0], r: [0, 0, -i * 0.05], sway: i * 0.12 });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    b.add(cone(0.45, 3.2, 4), 0x3f9a38, { p: [1.05 + Math.cos(a) * 1.35, 6.35, Math.sin(a) * 1.35], r: [0, -a, -Math.PI / 2 - 0.3], s: [0.25, 1, 1], sway: 1.3 });
  }
  return b.build();
}

function cactus() {
  const b = new Builder();
  const green = 0x3d8c4a;
  b.add(new THREE.CapsuleGeometry(0.42, 3, 6, 12), green, { p: [0, 1.9, 0] });
  b.add(new THREE.CapsuleGeometry(0.24, 0.8, 4, 10), green, { p: [0.75, 2, 0], r: [0, 0, Math.PI / 2] });
  b.add(new THREE.CapsuleGeometry(0.24, 1, 4, 10), green, { p: [1.15, 2.6, 0] });
  b.add(new THREE.CapsuleGeometry(0.22, 0.7, 4, 10), green, { p: [-0.65, 1.4, 0], r: [0, 0, Math.PI / 2] });
  b.add(new THREE.CapsuleGeometry(0.22, 0.8, 4, 10), green, { p: [-1, 1.95, 0] });
  b.add(ball(0.2, 1), 0xff5e8a, { p: [0, 3.95, 0] });
  return b.build();
}

function rock(color: number, seed: number) {
  const g = ball(1, 4);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 0.65 + fbm(v.x * 1.8 + seed, (v.y + v.z) * 1.8, 3, seed) * 0.75;
    p.setXYZ(i, v.x * k, v.y * k * 0.7, v.z * k);
  }
  g.computeVertexNormals();
  return new Builder().add(g, color, { p: [0, 0.2, 0] }).build();
}

function bush() {
  const b = new Builder();
  [[0, 0.5, 0, 0.7], [0.55, 0.35, 0.2, 0.45], [-0.5, 0.35, -0.2, 0.5]].forEach(([x, y, z, r], i) =>
    b.add(clump(r, i + 30), 0x4f9a2c, { p: [x, y, z], leaf: 1, sway: 0.25 }),
  );
  return b.build();
}

function flowers() {
  const b = new Builder();
  const rnd = mulberry(5);
  const colors = [0xff5d73, 0xffd23f, 0xffffff, 0xb06bff, 0x4fc3ff];
  for (let i = 0; i < 9; i++) {
    const x = (rnd() - 0.5) * 1.8;
    const z = (rnd() - 0.5) * 1.8;
    const h = 0.18 + rnd() * 0.2;
    b.add(cyl(0.012, 0.016, h, 4), 0x3d8a2a, { p: [x, h / 2, z], sway: 0.4 });
    b.add(ball(0.075, 1), colors[i % colors.length], { p: [x, h, z], s: [1, 0.55, 1], sway: 0.5 });
  }
  return b.build();
}

export interface Collider {
  x: number;
  z: number;
  r: number;
  /** Baumkrone, die die Kamera verdecken kann */
  tall?: boolean;
}

type Kind = "oak" | "sakura" | "pine" | "palm" | "cactus" | "rock" | "redrock" | "lavarock" | "bush" | "flower";

export function createVegetation(density: number): { group: THREE.Group; colliders: Collider[] } {
  const geos: Record<Kind, THREE.BufferGeometry> = {
    oak: broadTree(1), sakura: broadTree(2), pine: pine(), palm: palm(), cactus: cactus(),
    rock: rock(0x8b8a93, 3), redrock: rock(0xb8602f, 8), lavarock: rock(0x2c2024, 12), bush: bush(), flower: flowers(),
  };
  const mat = foliageMaterial();
  const rockMat = foliageMaterial(0.68);
  const cells = new Map<string, THREE.Matrix4[]>();
  const colliders: Collider[] = [];
  const rnd = mulberry(1234);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);

  const place = (kind: Kind, x: number, y: number, z: number, s: number) => {
    q.setFromAxisAngle(up, rnd() * Math.PI * 2);
    m.compose(new THREE.Vector3(x, y - 0.1, z), q, new THREE.Vector3(s, s * (0.85 + rnd() * 0.3), s));
    const key = `${kind}|${Math.floor((x + WORLD_HALF) / 120)}|${Math.floor((z + WORLD_HALF) / 120)}`;
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key)!.push(m.clone());
  };

  const blocked = (x: number, z: number) =>
    roadDist(x, z) < 4.5 || riverDist(x, z) < 8 ||
    Object.values(PLACES).some((p, i) => i < 3 && Math.hypot(x - p.x, z - p.z) < (i === 1 ? 70 : i === 0 ? 46 : 18));

  const scatter = (count: number, seed: number, fn: (x: number, z: number, h: number, biome: ReturnType<typeof biomeAt>) => void) => {
    const r = mulberry(seed);
    for (let i = 0; i < count; i++) {
      const x = (r() - 0.5) * WORLD_HALF * 1.9;
      const z = (r() - 0.5) * WORLD_HALF * 1.9;
      const h = heightAt(x, z);
      if (h < 0.9 || blocked(x, z)) continue;
      fn(x, z, h, biomeAt(x, z));
    }
  };

  // Bäume (auch Kollision)
  scatter(5200, 11, (x, z, h, biome) => {
    const roll = rnd();
    const s = 0.8 + rnd() * 0.55;
    let kind: Kind | null = null;
    if (biome === "wald") kind = roll < 0.45 ? "pine" : roll < 0.88 ? "oak" : "sakura";
    else if (biome === "wiese" && roll < 0.13) kind = rnd() < 0.3 ? "sakura" : "oak";
    else if (biome === "gebirge" && h < 48 && roll < 0.35) kind = "pine";
    else if (biome === "see" && roll < 0.22) kind = rnd() < 0.5 ? "sakura" : "oak";
    else if (biome === "kueste" && roll < 0.3) kind = "palm";
    else if (biome === "wueste" && roll < 0.1) kind = "cactus";
    if (!kind) return;
    place(kind, x, h, z, s);
    colliders.push({ x, z, r: kind === "cactus" ? 0.6 : 0.5 * s, tall: kind !== "cactus" });
  });
  // Baumgruppen an den Orten
  const deco: [number, number, Kind][] = [[-38, 8, "sakura"], [36, 4, "sakura"], [-34, 62, "oak"], [38, 60, "sakura"], [-12, -12, "sakura"], [16, -12, "sakura"], [8, 225, "palm"], [112, 228, "palm"], [250, 240, "palm"]];
  deco.forEach(([x, z, k]) => {
    place(k, x, heightAt(x, z), z, 1);
    colliders.push({ x, z, r: 0.6, tall: true });
  });
  scatter(Math.floor(2600 * density), 22, (x, z, h, biome) => {
    const kind: Kind = biome === "wueste" ? "redrock" : biome === "vulkan" ? "lavarock" : "rock";
    if (rnd() < (biome === "wiese" || biome === "wald" ? 0.1 : 0.45)) place(kind, x, h, z, 0.3 + rnd() ** 3 * 2.2);
  });
  scatter(Math.floor(4500 * density), 33, (x, z, h, biome) => {
    if (biome === "wald" || ((biome === "wiese" || biome === "see") && rnd() < 0.35)) place("bush", x, h, z, 0.6 + rnd() * 0.8);
  });
  scatter(Math.floor(7000 * density), 44, (x, z, h, biome) => {
    if ((biome === "wiese" || biome === "see") && fbm(x / 28, z / 28, 2, 9) > 0.53) place("flower", x, h, z, 0.8 + rnd() * 0.5);
  });

  const group = new THREE.Group();
  for (const [key, list] of cells) {
    const kind = key.split("|")[0] as Kind;
    const mesh = new THREE.InstancedMesh(geos[kind], kind.endsWith("rock") ? rockMat : mat, list.length);
    list.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.computeBoundingSphere();
    mesh.castShadow = kind !== "flower";
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return { group, colliders };
}

/** Grasbüschel rund um die Spielfigur; werden beim Weiterlaufen neu verteilt. */
export class GrassField {
  mesh: THREE.InstancedMesh;
  private last = new THREE.Vector2(1e9, 1e9);
  private side: number;
  private spacing: number;

  constructor(density: number) {
    this.side = Math.max(20, Math.floor(130 * Math.sqrt(density)));
    this.spacing = 72 / this.side;
    const b = new Builder();
    const rnd = mulberry(99);
    for (let i = 0; i < 9; i++) {
      const h = 0.16 + rnd() * 0.2;
      const a = rnd() * 6.28;
      const d = rnd() * 0.32;
      b.add(cone(0.022, h, 3), i % 3 ? 0x6cc040 : 0x9ad84c, { p: [Math.cos(a) * d, h / 2, Math.sin(a) * d], r: [(rnd() - 0.5) * 0.5, a, (rnd() - 0.5) * 0.5], s: [1, 1, 0.3], leaf: 1, sway: h * 1.4 });
    }
    const tuft = b.build();
    // Normalen nach oben: Halme werden wie der Boden beleuchtet statt schwarz
    const normals = tuft.attributes.normal;
    for (let i = 0; i < normals.count; i++) normals.setXYZ(i, 0, 1, 0);
    this.mesh = new THREE.InstancedMesh(tuft, foliageMaterial(0.9), this.side * this.side);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
  }

  update(px: number, pz: number) {
    if (Math.hypot(px - this.last.x, pz - this.last.y) < 6) return;
    this.last.set(px, pz);
    const s = this.spacing;
    const ox = Math.round(px / s);
    const oz = Math.round(pz / s);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const v = new THREE.Vector3();
    const sc = new THREE.Vector3();
    let n = 0;
    const half = this.side >> 1;
    for (let j = -half; j < this.side - half; j++)
      for (let i = -half; i < this.side - half; i++) {
        const gx = ox + i;
        const gz = oz + j;
        const x = (gx + vnoise(gx * 7.31, gz * 3.17, 1) - 0.5) * s;
        const z = (gz + vnoise(gx * 2.77, gz * 9.13, 2) - 0.5) * s;
        const d = Math.hypot(x - px, z - pz);
        if (d > 36 || roadDist(x, z) < 3 || Math.hypot(x - PLACES.stadt.x, z - PLACES.stadt.z) < 60) continue;
        const h = heightAt(x, z);
        const biome = biomeAt(x, z);
        if (h < 1.5 || h > 40 || biome === "wueste" || biome === "vulkan" || Math.abs(h - heightAt(x + 1, z)) > 0.6) continue;
        const k = (0.75 + vnoise(x / 6, z / 6, 4) * 0.8) * Math.min(1, (36 - d) / 10);
        q.setFromAxisAngle(up, (gx * 13 + gz * 7) % 6.28);
        this.mesh.setMatrixAt(n++, m.compose(v.set(x, h - 0.03, z), q, sc.setScalar(k)));
      }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
