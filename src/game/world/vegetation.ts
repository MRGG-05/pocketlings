/** Bäume, Kakteen, Felsen, Blumen (instanziert) und GPU-animiertes Gras. */
import * as THREE from "three/webgpu";
import {
  attribute, color, float, floor, hash, instanceIndex, length, max, mix, mod, mx_noise_float, normalize, positionLocal,
  positionWorld, sin, smoothstep, texture, transformNormalToView, uv, vec2, vec3, normalLocal,
} from "three/tsl";
import { env } from "./env";
import { Bucket, mat, paint } from "./geo";
import { HALF, PLACES, biomeAt, heightAt, normalAt, pathDistance, riverDistance } from "./map";
import { mulberry32, noise2 } from "./noise";
import { canvasTexture } from "./textures";

export interface Collider { x: number; z: number; r: number }

type Kind = "oak" | "sakura" | "pine" | "palm" | "cactus" | "dead" | "rock" | "flower";

interface Proto { parts: [THREE.BufferGeometry, THREE.Material][]; shadow: boolean }

function leafTexture(petal: boolean) {
  return canvasTexture(256, (c, s) => {
    const rnd = mulberry32(petal ? 7 : 3);
    for (let i = 0; i < 70; i++) {
      const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * s * 0.36;
      c.save();
      c.translate(s / 2 + Math.cos(a) * r, s / 2 + Math.sin(a) * r);
      c.rotate(rnd() * Math.PI * 2);
      const v = Math.floor(175 + rnd() * 80);
      c.fillStyle = `rgb(${v},${v},${v})`;
      c.beginPath();
      c.ellipse(0, 0, s * (petal ? 0.055 : 0.085), s * (petal ? 0.045 : 0.04), 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  });
}

/** Blattkarten mit kugelförmigen Normalen (weiches Anime-Licht), beidseitig. */
function foliageCards(blobs: [number, number, number, number][], perBlob: number, size: number, seed: number) {
  const rnd = mulberry32(seed);
  const pos: number[] = [], nor: number[] = [], uvs: number[] = [], shade: number[] = [];
  const v = new THREE.Vector3(), t = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
  for (const [bx, by, bz, br] of blobs) {
    for (let i = 0; i < perBlob; i++) {
      d.set(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize();
      const c = new THREE.Vector3(bx, by, bz).addScaledVector(d, br * (0.65 + rnd() * 0.4));
      t.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(d).normalize();
      b.crossVectors(d, t);
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) =>
        v.copy(c).addScaledVector(t, (x * size) / 2).addScaledVector(b, (y * size) / 2).clone());
      const s = 0.55 + 0.45 * ((d.y + 1) / 2);
      const n = d.clone().add(new THREE.Vector3(0, 0.5, 0)).normalize();
      for (const tri of [[0, 1, 2], [0, 2, 3], [0, 2, 1], [0, 3, 2]])
        for (const k of tri) {
          pos.push(corners[k].x, corners[k].y, corners[k].z);
          nor.push(n.x, n.y, n.z);
          uvs.push(k === 1 || k === 2 ? 1 : 0, k >= 2 ? 1 : 0);
          shade.push(s);
        }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute("shade", new THREE.Float32BufferAttribute(shade, 1));
  return g;
}

function sway(amount: number) {
  const phase = positionWorld.x.mul(0.25).add(positionWorld.z.mul(0.19));
  const w = sin(env.time.mul(1.7).add(phase)).mul(amount).mul(env.wind).mul(smoothstep(0.5, 6, positionLocal.y));
  return positionLocal.add(vec3(w, 0, w.mul(0.6)));
}

function foliageMaterial(tex: THREE.Texture, tint: THREE.Node<"vec3">) {
  const m = new THREE.MeshStandardNodeMaterial();
  const sample = texture(tex, uv());
  const shade = attribute<"float">("shade", "float");
  const variation = mx_noise_float(positionWorld.xz.mul(0.07)).mul(0.22).add(1);
  const snowy = env.snow.mul(smoothstep(0.55, 0.95, shade));
  m.colorNode = mix(tint.mul(sample.rgb).mul(shade).mul(variation).mul(1.25), vec3(0.85, 0.9, 1), snowy);
  m.opacityNode = sample.a;
  m.alphaTest = 0.45;
  m.roughness = 0.8;
  m.emissiveNode = tint.mul(sample.rgb).mul(0.07).mul(float(1).sub(env.night.mul(0.8)));
  m.positionNode = sway(0.09);
  return m;
}

function trunk(height: number, radius: number, hex: string, lean = 0) {
  const b = new Bucket();
  const stem = new THREE.CylinderGeometry(radius * 0.55, radius, height, 9, 5);
  const p = stem.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const h = p.getY(i) / height + 0.5;
    p.setX(i, p.getX(i) * (1 + Math.pow(1 - h, 6) * 0.8) + lean * h * h);
    p.setZ(i, p.getZ(i) * (1 + Math.pow(1 - h, 6) * 0.8));
  }
  stem.computeVertexNormals();
  b.add("t", stem, hex, mat(0, height / 2, 0));
  const branch = new THREE.CylinderGeometry(radius * 0.15, radius * 0.35, height * 0.45, 6);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    b.add("t", branch, hex, mat(Math.cos(a) * height * 0.13 + lean * 0.5, height * 0.8, Math.sin(a) * height * 0.13, Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7));
  }
  const g = b.build({ t: new THREE.MeshBasicMaterial() });
  return (g.children[0] as THREE.Mesh).geometry;
}

function rockGeo(seed: number) {
  const g = new THREE.IcosahedronGeometry(1, 3);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + noise2(v.x * 1.7 + seed, v.y * 1.7 + v.z) * 0.35 + noise2(v.z * 4, v.x * 4 + v.y * 3) * 0.12;
    v.multiplyScalar(k);
    p.setXYZ(i, v.x, v.y * 0.75, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function prototypes(): Record<Kind, Proto> {
  const leaves = leafTexture(false), petals = leafTexture(true);
  const bark = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.95 });
  const stone = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, flatShading: true });
  const stoneNoise = mx_noise_float(positionWorld.mul(1.3)).mul(0.18).add(1);
  stone.colorNode = mix(color("#8b8890").mul(stoneNoise), color("#eef4ff"), env.snow.mul(smoothstep(0.6, 0.95, normalLocal.y)));

  const oak = foliageCards([[0, 5.2, 0, 1.9], [1.3, 4.4, 0.4, 1.2], [-1.2, 4.5, -0.5, 1.3], [0.1, 6.6, 0.2, 1.2]], 46, 1.15, 11);
  const sak = foliageCards([[0, 4.6, 0, 1.8], [1.8, 4.1, 0.2, 1.2], [-1.7, 4.0, -0.3, 1.3], [0.2, 5.6, 1, 1.1]], 44, 1.05, 12);
  const pine = foliageCards([[0, 2.6, 0, 1.9], [0, 4.0, 0, 1.5], [0, 5.3, 0, 1.1], [0, 6.4, 0, 0.7], [0, 7.2, 0, 0.35]], 38, 0.95, 13);

  const palmB = new Bucket();
  for (let i = 0; i < 9; i++) {
    const leaf = new THREE.PlaneGeometry(0.9, 3.6, 2, 8);
    const p = leaf.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const t = (p.getY(k) + 1.8) / 3.6;
      p.setXYZ(k, p.getX(k) * Math.sin(Math.PI * (t * 0.9 + 0.07)), Math.sin(t * 2.4) * 1.1 - t * t * 1.3, t * 3.3);
    }
    leaf.computeVertexNormals();
    palmB.add("l", leaf, i % 2 ? "#3fae4a" : "#52c257", mat(1.1, 6.1, 0, 0, (i / 9) * Math.PI * 2, 0));
  }
  const palmMat = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
  palmMat.positionNode = sway(0.14);
  const palmLeaves = (palmB.build({ l: palmMat }).children[0] as THREE.Mesh).geometry;

  const cactusB = new Bucket();
  const cap = (r: number, h: number) => new THREE.CapsuleGeometry(r, h, 6, 12);
  cactusB.add("c", cap(0.42, 2.8), "#3f9e56", mat(0, 1.7, 0));
  cactusB.add("c", cap(0.25, 0.7), "#48aa5e", mat(0.65, 1.8, 0, 0, 0, Math.PI / 2));
  cactusB.add("c", cap(0.25, 1.1), "#48aa5e", mat(1.05, 2.45, 0));
  cactusB.add("c", cap(0.22, 0.5), "#48aa5e", mat(-0.6, 1.3, 0, 0, 0, Math.PI / 2));
  cactusB.add("c", cap(0.22, 0.8), "#48aa5e", mat(-0.9, 1.8, 0));
  cactusB.add("c", new THREE.SphereGeometry(0.17, 8, 6), "#ff5f8f", mat(0, 3.55, 0));
  const cactusGeo = (cactusB.build({ c: bark }).children[0] as THREE.Mesh).geometry;

  const flowerB = new Bucket();
  flowerB.add("f", new THREE.CylinderGeometry(0.015, 0.02, 0.4, 4), "#4c9a35", mat(0, 0.2, 0));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    flowerB.add("f", new THREE.SphereGeometry(0.08, 6, 4), "#ffffff", mat(Math.cos(a) * 0.09, 0.42, Math.sin(a) * 0.09, 0, -a, 0, 1, 0.3, 0.7));
  }
  flowerB.add("f", new THREE.SphereGeometry(0.05, 6, 4), "#ffc61a", mat(0, 0.44, 0));
  const flowerGeo = (flowerB.build({ f: bark }).children[0] as THREE.Mesh).geometry;

  return {
    oak: { parts: [[trunk(4.6, 0.38, "#7a5236"), bark], [oak, foliageMaterial(leaves, env.leafColor as never)]], shadow: true },
    sakura: { parts: [[trunk(3.9, 0.36, "#6b4038", 0.4), bark], [sak, foliageMaterial(petals, env.sakuraColor as never)]], shadow: true },
    pine: { parts: [[trunk(5.5, 0.3, "#5e4030"), bark], [pine, foliageMaterial(leaves, color("#2b7a52") as never)]], shadow: true },
    palm: { parts: [[trunk(6.1, 0.27, "#a47a4c", 1.1), bark], [palmLeaves, palmMat]], shadow: true },
    cactus: { parts: [[cactusGeo, bark]], shadow: true },
    dead: { parts: [[trunk(3.6, 0.3, "#2f2420", 0.5), bark]], shadow: true },
    rock: { parts: [[rockGeo(3), stone]], shadow: true },
    flower: { parts: [[flowerGeo, bark]], shadow: false },
  };
}

export function buildVegetation(density: number): { group: THREE.Group; colliders: Collider[] } {
  const protos = prototypes();
  const rnd = mulberry32(1234);
  const colliders: Collider[] = [];
  const cells = new Map<string, { kind: Kind; matrix: THREE.Matrix4; tint: THREE.Color }[]>();
  const CELL = 140;

  const place = (kind: Kind, x: number, z: number, scale: number, y: number, tint = "#ffffff") => {
    const key = `${kind}|${Math.floor(x / CELL)}|${Math.floor(z / CELL)}`;
    if (!cells.has(key)) cells.set(key, []);
    const tilt = kind === "rock" ? (rnd() - 0.5) * 0.6 : 0;
    cells.get(key)!.push({ kind, matrix: mat(x, y, z, tilt, rnd() * Math.PI * 2, tilt * 0.5, scale, scale * (0.85 + rnd() * 0.3), scale), tint: new THREE.Color(tint) });
  };

  const free = (x: number, z: number, margin: number) =>
    pathDistance(x, z) > 4 + margin && PLACES.every((p) => !p.r || Math.hypot(x - p.x, z - p.z) > p.r + margin);

  // Bäume auf gejittertem Raster
  const spacing = 8;
  for (let gz = -HALF + 20; gz < HALF - 20; gz += spacing) {
    for (let gx = -HALF + 20; gx < HALF - 20; gx += spacing) {
      const x = gx + (rnd() - 0.5) * spacing * 0.9, z = gz + (rnd() - 0.5) * spacing * 0.9;
      const h = heightAt(x, z);
      if (h < 0.9 || !free(x, z, 1)) continue;
      const up = normalAt(x, z)[1];
      if (up < 0.82) continue;
      const biome = biomeAt(x, z);
      const clump = noise2(x * 0.03, z * 0.03, 90);
      let kind: Kind | null = null;
      let chance = 0;
      if (biome === "forest") { kind = rnd() < 0.3 ? "pine" : "oak"; chance = 0.82; }
      else if (biome === "meadow") { kind = clump > 0.3 ? "sakura" : "oak"; chance = clump > 0.15 ? 0.45 : 0.03; }
      else if (biome === "mountain") { kind = "pine"; chance = h < 48 ? 0.34 : 0; }
      else if (biome === "coast") { kind = "palm"; chance = h < 6 ? 0.14 : 0.03; }
      else if (biome === "desert") { kind = "cactus"; chance = 0.06; }
      else if (biome === "volcano") { kind = "dead"; chance = h < 45 ? 0.09 : 0; }
      else if (biome === "canyon") { kind = "cactus"; chance = 0.03; }
      if (!kind || rnd() > chance * Math.min(1, density + 0.25)) continue;
      const s = 0.8 + rnd() * 0.55;
      place(kind, x, z, s, h - 0.25);
      colliders.push({ x, z, r: 0.55 * s });
    }
  }
  // Sakura rund um die Dörfer
  for (const p of PLACES.filter((p) => p.r && p.id !== "oase" && p.id !== "leuchtturm")) {
    for (let i = 0; i < 22; i++) {
      const a = rnd() * Math.PI * 2, r = p.r * (0.95 + rnd() * 0.45);
      const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, h = heightAt(x, z);
      if (h < 0.9 || pathDistance(x, z) < 5) continue;
      place("sakura", x, z, 0.85 + rnd() * 0.3, h - 0.2);
      colliders.push({ x, z, r: 0.5 });
    }
  }
  // Oase: Palmen
  for (let i = 0; i < 24; i++) {
    const a = rnd() * Math.PI * 2, r = 14 + rnd() * 10;
    const x = 248 + Math.cos(a) * r, z = 86 + Math.sin(a) * r, h = heightAt(x, z);
    if (h > 0.6 && free(x, z, 0)) place("palm", x, z, 0.8 + rnd() * 0.4, h - 0.2);
  }
  // Felsen
  for (let i = 0; i < 2200 * Math.max(0.4, density); i++) {
    const x = (rnd() - 0.5) * (HALF * 2 - 30), z = (rnd() - 0.5) * (HALF * 2 - 30);
    const h = heightAt(x, z);
    if (h < -1.5 || !free(x, z, 0) || h > 70) continue;
    const biome = biomeAt(x, z);
    const big = rnd() < 0.08;
    const s = big ? 1.3 + rnd() * 2 : 0.2 + rnd() * 0.7;
    const tint = biome === "canyon" || biome === "desert" ? "#ff9a68" : biome === "volcano" ? "#8a6660" : "#ffffff";
    place("rock", x, z, s, h - s * 0.2, tint);
    if (s > 0.9) colliders.push({ x, z, r: s * 0.95 });
  }
  // Blumen in Büscheln
  const hues = ["#ffffff", "#ff8fb0", "#ffe14d", "#b79bff", "#ff7a59"];
  for (let c = 0; c < 420 * density; c++) {
    const cx = (rnd() - 0.5) * 520, cz = (rnd() - 0.5) * 520;
    const biome = biomeAt(cx, cz);
    if (biome !== "meadow" && biome !== "forest") continue;
    const hue = hues[Math.floor(rnd() * hues.length)];
    for (let i = 0; i < 18; i++) {
      const x = cx + (rnd() - 0.5) * 9, z = cz + (rnd() - 0.5) * 9, h = heightAt(x, z);
      if (h < 0.9 || pathDistance(x, z) < 3 || riverDistance(x, z) < 8) continue;
      place("flower", x, z, 0.7 + rnd() * 0.6, h, hue);
    }
  }

  const group = new THREE.Group();
  for (const list of cells.values()) {
    const kind = list[0].kind;
    const proto = protos[kind];
    proto.parts.forEach(([geo, material], part) => {
      const mesh = new THREE.InstancedMesh(geo, material, list.length);
      list.forEach((it, i) => {
        mesh.setMatrixAt(i, it.matrix);
        if (kind === "rock" || (kind === "flower" && part === 0)) mesh.setColorAt(i, it.tint);
      });
      mesh.castShadow = proto.shadow;
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      mesh.userData.kind = kind;
      group.add(mesh);
    });
  }
  return { group, colliders };
}

/** Endloses Gras um den Spieler: Position und Höhe werden komplett auf der GPU berechnet. */
export function buildGrass(heightTexture: THREE.DataTexture, grid: number, side: number) {
  const rnd = mulberry32(5);
  const pos: number[] = [], tips: number[] = [];
  for (let b = 0; b < 7; b++) {
    const a = rnd() * Math.PI * 2, r = rnd() * 0.32, x = Math.cos(a) * r, z = Math.sin(a) * r;
    const h = 0.32 + rnd() * 0.3, w = 0.045, dir = rnd() * Math.PI;
    const dx = Math.cos(dir) * w, dz = Math.sin(dir) * w, lx = (rnd() - 0.5) * 0.25, lz = (rnd() - 0.5) * 0.25;
    const m0 = [x - dx * 0.65 + lx * 0.3, h * 0.55, z - dz * 0.65 + lz * 0.3];
    const m1 = [x + dx * 0.65 + lx * 0.3, h * 0.55, z + dz * 0.65 + lz * 0.3];
    pos.push(x - dx, 0, z - dz, x + dx, 0, z + dz, ...m1, x - dx, 0, z - dz, ...m1, ...m0, ...m0, ...m1, x + lx, h, z + lz);
    tips.push(0, 0, 0.55, 0, 0.55, 0.55, 0.55, 0.55, 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setAttribute("tip", new THREE.Float32BufferAttribute(tips, 1));

  const spacing = 0.52;
  const size = float(side * spacing);
  const id = float(instanceIndex);
  const cellX = mod(id, side), cellZ = floor(id.div(side));
  const base = vec2(cellX.add(hash(instanceIndex).mul(2.4)), cellZ.add(hash(instanceIndex.add(77777)).mul(2.4))).mul(spacing);
  const world = mod(base.sub(env.player.xz), size).sub(size.mul(0.5)).add(env.player.xz);
  const huv = world.add(HALF).div(HALF * 2).mul((grid - 1) / grid).add(0.5 / grid);
  const data = texture(heightTexture, huv);
  const dist = length(world.sub(env.player.xz));
  const fade = smoothstep(size.mul(0.5), size.mul(0.3), dist);
  const patch = mx_noise_float(world.mul(0.09)).mul(0.45).add(0.85);
  const s = smoothstep(0.45, 0.85, data.g).mul(fade).mul(patch).mul(float(1).sub(env.snow.mul(0.85)));

  const tip = attribute<"float">("tip", "float");
  const wave = sin(env.time.mul(2.1).add(world.x.mul(0.35)).add(world.y.mul(0.22))).add(mx_noise_float(world.mul(0.15).add(env.time.mul(0.5))));
  const push = smoothstep(1.5, 0.2, dist);
  const away = normalize(world.sub(env.player.xz).add(vec2(0.001, 0.001))).mul(push).mul(0.6);
  const bend = vec2(wave.mul(0.11).mul(env.wind), wave.mul(0.06).mul(env.wind)).add(away).mul(tip.mul(tip));

  const m = new THREE.MeshStandardNodeMaterial();
  const local = positionLocal.mul(s);
  m.positionNode = vec3(local.x.add(world.x).add(bend.x), local.y.add(data.r).sub(0.03), local.z.add(world.y).add(bend.y));
  const hue = mx_noise_float(world.mul(0.035)).add(mx_noise_float(world.mul(0.11)).mul(0.5));
  const tint = mix(env.grassColor, env.grassColor2, smoothstep(-0.4, 0.6, hue));
  m.colorNode = tint.mul(mix(float(0.45), float(1.12), tip));
  m.emissiveNode = tint.mul(tip).mul(0.06).mul(float(1).sub(env.night));
  m.roughnessNode = max(float(0.9).sub(env.wet.mul(0.5)), 0.35);
  m.normalNode = transformNormalToView(vec3(0, 1, 0));
  m.side = THREE.DoubleSide;

  const mesh = new THREE.InstancedMesh(geo, m, side * side);
  const identity = new THREE.Matrix4();
  for (let i = 0; i < side * side; i++) mesh.setMatrixAt(i, identity);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  return mesh;
}

export { paint };
