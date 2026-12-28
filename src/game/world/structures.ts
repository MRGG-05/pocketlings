/* eslint-disable @typescript-eslint/no-explicit-any */
/** Dorf, Hafenstadt, Arena, Leuchtturm, Brücken, Torii, Ruine und Vulkanrauch. */
import * as THREE from "three/webgpu";
import {
  abs, attribute, cameraPosition, float, fract, hash, instanceIndex, mix, mx_noise_float, normalize,
  positionLocal, normalWorldGeometry, positionWorld, sin, smoothstep, texture, transformNormalToView, uv, vec2, vec3,
} from "three/tsl";
import { mulberry } from "../noise";
import { ball, Builder, box, cone, cyl, smoothBall } from "./geo";
import { heightAt, PLACES, RIVER, ROADS, VOLCANO } from "./terrain";
import { LAYER, type SurfaceTextures } from "./textures";
import { U } from "./uniforms";
import type { Collider } from "./vegetation";

/** Verputz/Stein/Holz: Vertexfarbe plus triplanare Bump-Struktur. */
function buildingMaterial(tex: SurfaceTextures) {
  const mat = new THREE.MeshStandardNodeMaterial();
  const pw = positionWorld as any;
  const nW = normalize(normalWorldGeometry) as any;
  const an = abs(nW) as any;
  const plane = mix(mix(pw.xy, pw.zy, smoothstep(0.4, 0.6, an.x)), pw.xz, smoothstep(0.5, 0.7, an.y)) as any;
  const sample = (texture(tex.normal, plane.mul(0.55)) as any).depth(float(LAYER.path).toInt());
  const t = sample.rgb.mul(2).sub(1);
  const grain = (texture(tex.albedo, plane.mul(0.55)) as any).depth(float(LAYER.path).toInt()).a;
  const n = normalize(nW.add(vec3(t.x, t.y, t.x).mul(float(1).sub(an)).mul(0.3)));
  const snow = U.snow.mul(smoothstep(0.35, 0.7, nW.y));
  const color = (attribute("color", "vec3") as any).mul(grain.mul(0.22).add(0.86)).mul(mix(float(1), float(0.72), U.wetness));
  mat.colorNode = mix(color, vec3(0.86, 0.9, 0.96), snow);
  mat.normalNode = transformNormalToView(n);
  mat.roughnessNode = mix(sample.a.mul(0.9), float(0.18), U.wetness);
  mat.metalnessNode = float(0);
  return mat;
}

function glassMaterial() {
  const mat = new THREE.MeshStandardNodeMaterial();
  mat.colorNode = vec3(0.06, 0.16, 0.28);
  mat.roughnessNode = float(0.06);
  mat.metalnessNode = float(0.6);
  mat.emissiveNode = vec3(3.2, 1.9, 0.7).mul(U.night);
  return mat;
}

interface Ctx {
  solid: Builder;
  glass: Builder;
  colliders: Collider[];
}

function house(ctx: Ctx, x: number, z: number, rot: number, o: { w?: number; d?: number; floors?: number; wall?: number; roof?: number; pagoda?: boolean }) {
  const { w = 6, d = 5, floors = 1, wall = 0xfff1d6, roof = 0xd9433b, pagoda = false } = o;
  const y = heightAt(x, z);
  const h = floors * 2.8;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const at = (lx: number, ly: number, lz: number): [number, number, number] => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c];
  const r: [number, number, number] = [0, rot, 0];
  const b = ctx.solid;
  b.add(box(w + 0.3, 0.5, d + 0.3), 0x8d8478, { p: at(0, 0.15, 0), r });
  b.add(box(w, h, d), wall, { p: at(0, h / 2 + 0.35, 0), r });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(box(0.22, h, 0.22), 0x6b4330, { p: at((sx * w) / 2, h / 2 + 0.35, (sz * d) / 2), r });
  const top = h + 0.35;
  if (pagoda || floors > 2) {
    for (let i = 0; i < (pagoda ? 2 : 1); i++) {
      const k = 1 - i * 0.35;
      b.add(cone(0.72, 1, 4).rotateY(Math.PI / 4), roof, { p: at(0, top + 0.6 + i * 1.3, 0), r, s: [(w + 1.6) * k, 1.4, (d + 1.6) * k] });
    }
    b.add(ball(0.22, 1), 0xffc93c, { p: at(0, top + (pagoda ? 2.7 : 1.4), 0) });
  } else {
    const shape = new THREE.Shape([new THREE.Vector2(-d / 2 - 0.6, 0), new THREE.Vector2(d / 2 + 0.6, 0), new THREE.Vector2(0, 2.1)]);
    const prism = new THREE.ExtrudeGeometry(shape, { depth: w + 0.8, bevelEnabled: false });
    prism.translate(0, 0, -(w + 0.8) / 2).rotateY(Math.PI / 2);
    b.add(prism, roof, { p: at(0, top, 0), r });
    b.add(box(w + 1, 0.18, 0.28), 0x5a3326, { p: at(0, top + 2.1, 0), r });
    b.add(box(0.5, 1.4, 0.5), 0x9a5a48, { p: at(w * 0.28, top + 1.4, d * 0.18), r });
  }
  b.add(box(1.15, 1.9, 0.14), 0x7a4a2a, { p: at(0, 1.3, d / 2 + 0.03), r });
  b.add(ball(0.07, 1), 0xffd166, { p: at(0.35, 1.3, d / 2 + 0.14) });
  for (let f = 0; f < floors; f++) {
    const wy = 1.75 + f * 2.8;
    const spots: [number, number, number][] = [[-w / 2 + 1.1, d / 2, 0], [w / 2 - 1.1, d / 2, 0], [-w / 2 + 1.1, -d / 2, 0], [w / 2 - 1.1, -d / 2, 0], [w / 2, 0, 1], [-w / 2, 0, 1]];
    for (const [lx, lz, side] of spots) {
      const wr: [number, number, number] = [0, rot + (side ? Math.PI / 2 : 0), 0];
      b.add(box(1.25, 1.2, 0.1), 0x6b4330, { p: at(lx, wy, lz), r: wr });
      ctx.glass.add(box(1.0, 0.95, 0.16), 0xffffff, { p: at(lx, wy, lz), r: wr });
      b.add(box(0.07, 0.95, 0.2), 0x6b4330, { p: at(lx, wy, lz), r: wr });
      if (f === 0 && !side) b.add(box(1.3, 0.22, 0.28), 0x9a5a38, { p: at(lx, wy - 0.7, lz), r: wr });
    }
  }
  const radius = Math.min(w, d) / 2 + 0.3;
  const long = (Math.max(w, d) - Math.min(w, d)) / 2;
  for (const k of [-1, 0, 1]) {
    const [cx, , cz] = w > d ? at(k * long, 0, 0) : at(0, 0, k * long);
    ctx.colliders.push({ x: cx, z: cz, r: radius });
  }
}

function lamp(ctx: Ctx, x: number, z: number) {
  const y = heightAt(x, z);
  ctx.solid.add(cyl(0.08, 0.12, 3, 8), 0x2f3a46, { p: [x, y + 1.5, z] });
  ctx.solid.add(cone(0.38, 0.3, 8), 0x2f3a46, { p: [x, y + 3.4, z] });
  ctx.glass.add(smoothBall(0.22, 10), 0xffffff, { p: [x, y + 3.1, z] });
  ctx.colliders.push({ x, z, r: 0.2 });
}

function fence(ctx: Ctx, ax: number, az: number, bx: number, bz: number) {
  const len = Math.hypot(bx - ax, bz - az);
  const n = Math.max(1, Math.round(len / 1.6));
  const rot = -Math.atan2(bz - az, bx - ax);
  for (let i = 0; i <= n; i++) {
    const x = ax + ((bx - ax) * i) / n;
    const z = az + ((bz - az) * i) / n;
    const y = heightAt(x, z);
    ctx.solid.add(box(0.16, 1, 0.16), 0xf4e4c4, { p: [x, y + 0.5, z] });
    if (i < n) for (const hy of [0.45, 0.8]) ctx.solid.add(box(len / n, 0.1, 0.07), 0xf4e4c4, { p: [x + (bx - ax) / n / 2, y + hy, z + (bz - az) / n / 2], r: [0, rot, 0] });
  }
}

function bridges(ctx: Ctx) {
  const done: [number, number][] = [];
  for (const road of ROADS)
    for (let i = 0; i < road.length - 1; i++)
      for (let j = 0; j < RIVER.length - 1; j++) {
        const [ax, az] = road[i];
        const [bx, bz] = road[i + 1];
        const [cx, cz] = RIVER[j];
        const [dx, dz] = RIVER[j + 1];
        const den = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx);
        if (Math.abs(den) < 1e-6) continue;
        const t = ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / den;
        const u = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / den;
        if (t < 0 || t > 1 || u < 0 || u > 1) continue;
        const x = ax + (bx - ax) * t;
        const z = az + (bz - az) * t;
        if (done.some(([px, pz]) => Math.hypot(px - x, pz - z) < 10)) continue;
        done.push([x, z]);
        const rot = -Math.atan2(bz - az, bx - ax);
        const c = Math.cos(rot);
        const s = -Math.sin(rot);
        for (let k = -13; k <= 13; k++) {
          const l = k * 1.0;
          const y = deckHeight(l);
          const tilt = Math.atan((-3.2 * l) / 169);
          ctx.solid.add(box(1.04, 0.3, 4.4), k % 2 ? 0x9c6b40 : 0xa9764a, { p: [x + c * l, y - 0.15, z + s * l], r: [0, rot, tilt] });
          if (k % 3 === 0)
            for (const side of [-2.15, 2.15]) {
              ctx.solid.add(box(0.22, 1.1, 0.22), 0xc8352c, { p: [x + c * l - s * side, y + 0.5, z + s * l + c * side] });
              ctx.solid.add(box(3.1, 0.14, 0.14), 0xc8352c, { p: [x + c * l - s * side, y + 0.98, z + s * l + c * side], r: [0, rot, tilt] });
            }
        }
        BRIDGES.push({ x, z, c, s });
      }
}

export const BRIDGES: { x: number; z: number; c: number; s: number }[] = [];
const deckHeight = (l: number) => 1.6 + Math.max(0, 1 - (l / 13) ** 2) * 1.6;

/** Begehbare Höhe inklusive Brücken. */
export function groundAt(x: number, z: number): number {
  let h = heightAt(x, z);
  for (const b of BRIDGES) {
    const l = (x - b.x) * b.c + (z - b.z) * b.s;
    const w = -(x - b.x) * b.s + (z - b.z) * b.c;
    if (Math.abs(l) < 14 && Math.abs(w) < 2.2) h = Math.max(h, deckHeight(l));
  }
  return h;
}

export interface Structures {
  group: THREE.Group;
  colliders: Collider[];
  update(): void;
}

export function createStructures(tex: SurfaceTextures): Structures {
  const group = new THREE.Group();
  const solidMat = buildingMaterial(tex);
  const glassMat = glassMaterial();
  const colliders: Collider[] = [];
  const rnd = mulberry(77);
  const area = (fn: (ctx: Ctx) => void) => {
    const ctx: Ctx = { solid: new Builder(), glass: new Builder(), colliders };
    fn(ctx);
    for (const [b, mat] of [[ctx.solid, solidMat], [ctx.glass, glassMat]] as const) {
      if (b.empty) continue;
      const mesh = new THREE.Mesh(b.build(), mat);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
  };

  // Blütendorf
  area((ctx) => {
    const { x, z } = PLACES.dorf;
    house(ctx, x - 18, z - 12, 0.35, { w: 8, d: 6, roof: 0xe23d55, pagoda: true }); // Heilhaus
    ctx.solid.add(smoothBall(0.55), 0xff5578, { p: [x - 16.6, heightAt(x, z) + 3.9, z - 8.5], s: [1, 1, 0.35] });
    house(ctx, x + 19, z - 11, -0.35, { w: 7, d: 6, roof: 0x2f7fd6, pagoda: true }); // Laden
    house(ctx, x - 28, z + 12, Math.PI / 2, { roof: 0xf08a24 });
    house(ctx, x + 29, z + 14, -Math.PI / 2, { roof: 0x34a27a });
    house(ctx, x - 22, z + 30, 2.4, { roof: 0xd9433b, floors: 2 });
    house(ctx, x + 24, z + 32, -2.4, { roof: 0x8a56c8 });
    house(ctx, x - 24, z - 32, 0.2, { roof: 0x2f9fb8, w: 7 });
    house(ctx, x + 24, z - 32, -0.2, { roof: 0xe0a526, floors: 2 });
    const y = heightAt(x, z);
    // Brunnen
    ctx.solid.add(cyl(3, 3.2, 0.8, 24), 0xb9b2a4, { p: [x + 9, y + 0.4, z + 8] });
    ctx.glass.add(cyl(2.7, 2.7, 0.2, 24), 0xffffff, { p: [x + 9, y + 0.78, z + 8] });
    ctx.solid.add(cyl(0.35, 0.55, 2.2, 12), 0xcfc8ba, { p: [x + 9, y + 1.5, z + 8] });
    ctx.solid.add(cyl(1.1, 0.5, 0.35, 16), 0xcfc8ba, { p: [x + 9, y + 2.7, z + 8] });
    colliders.push({ x: x + 9, z: z + 8, r: 3.2 });
    for (const [lx, lz] of [[-7, -4], [7, -4], [-7, 18], [16, 20]]) lamp(ctx, x + lx, z + lz);
    fence(ctx, x - 40, z + 40, x - 6, z + 44);
    fence(ctx, x + 6, z + 44, x + 40, z + 40);
    fence(ctx, x - 40, z - 28, x - 40, z - 2);
  });

  // Azurhafen
  area((ctx) => {
    const { x, z } = PLACES.stadt;
    const roofs = [0xd9433b, 0x2f7fd6, 0x34a27a, 0xf08a24, 0x8a56c8];
    const walls = [0xfff1d6, 0xffd9c2, 0xd8ecff, 0xfbe7a1, 0xffffff];
    for (let gx = -3; gx <= 3; gx++)
      for (let gz = -2; gz <= 2; gz++) {
        if (Math.abs(gx) < 1 || (gz === 0 && Math.abs(gx) < 2)) continue;
        house(ctx, x + gx * 14 + (rnd() - 0.5) * 2, z + gz * 17 + 8, gx < 0 ? Math.PI / 2 : -Math.PI / 2, {
          w: 7 + rnd() * 2, d: 6 + rnd() * 2, floors: 1 + Math.floor(rnd() * 3),
          wall: walls[Math.floor(rnd() * 5)], roof: roofs[Math.floor(rnd() * 5)],
        });
      }
    // Arena mit Kuppel
    const ax = x;
    const az = z - 40;
    const ay = heightAt(ax, az);
    ctx.solid.add(cyl(11, 11.6, 6, 32), 0xf3ead8, { p: [ax, ay + 3, az] });
    ctx.solid.add(new THREE.SphereGeometry(11.3, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), 0xe8b32c, { p: [ax, ay + 6, az], s: [1, 0.6, 1] });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      ctx.solid.add(cyl(0.45, 0.45, 6, 10), 0xc8352c, { p: [ax + Math.sin(a) * 11.7, ay + 3, az + Math.cos(a) * 11.7] });
      if (i) ctx.glass.add(box(2.2, 2, 0.3), 0xffffff, { p: [ax + Math.sin(a + 0.22) * 11.3, ay + 3.6, az + Math.cos(a + 0.22) * 11.3], r: [0, a + 0.22, 0] });
    }
    ctx.solid.add(box(3.6, 3.8, 1), 0x6b3a22, { p: [ax, ay + 1.9, az + 11.4] });
    colliders.push({ x: ax, z: az, r: 12 });
    for (let i = -4; i <= 4; i++) if (i) for (const side of [-6, 6]) lamp(ctx, x + side, z + i * 9);
    // Steg und Boote
    for (let i = 0; i < 34; i++) ctx.solid.add(box(5, 0.35, 1.45), i % 2 ? 0x9c6b40 : 0xa9764a, { p: [x - 40, 1.5, z + 55 + i * 1.5] });
    for (let i = 0; i < 12; i++) for (const side of [-2.4, 2.4]) ctx.solid.add(cyl(0.2, 0.2, 7, 8), 0x6b4330, { p: [x - 40 + side, -1.5, z + 56 + i * 4.4] });
    for (const [bx, bz, col] of [[-30, 98, 0xd9433b], [-52, 88, 0x2f7fd6], [-20, 120, 0xffffff]]) {
      ctx.solid.add(smoothBall(1), col, { p: [x + bx, 0.45, z + bz], s: [2, 0.8, 4.2] });
      ctx.solid.add(cyl(0.1, 0.1, 6, 8), 0x6b4330, { p: [x + bx, 3.5, z + bz] });
      ctx.solid.add(cone(1.8, 4.4, 3), 0xfff6e8, { p: [x + bx + 0.05, 4, z + bz + 0.9], s: [0.06, 1, 1] });
    }
  });

  // Leuchtturm
  const tower = PLACES.leuchtturm;
  const ty = heightAt(tower.x, tower.z);
  area((ctx) => {
    for (let i = 0; i < 6; i++) ctx.solid.add(cyl(3.5 - i * 0.3 - 0.3, 3.5 - i * 0.3, 4, 24), i % 2 ? 0xffffff : 0xd93a34, { p: [tower.x, ty + 2 + i * 4, tower.z] });
    ctx.solid.add(cyl(2.7, 2.7, 0.4, 24), 0x2f3a46, { p: [tower.x, ty + 24.2, tower.z] });
    ctx.glass.add(cyl(1.5, 1.5, 2.4, 16), 0xffffff, { p: [tower.x, ty + 25.6, tower.z] });
    ctx.solid.add(cone(2.2, 2, 20), 0xd93a34, { p: [tower.x, ty + 27.8, tower.z] });
    ctx.solid.add(box(1.4, 2.4, 0.4), 0x6b3a22, { p: [tower.x, ty + 1.2, tower.z + 3.45] });
    house(ctx, tower.x - 9, tower.z - 3, 0.4, { w: 6, d: 5, roof: 0xd9433b });
    colliders.push({ x: tower.x, z: tower.z, r: 3.7 });
  });
  const beamMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  beamMat.colorNode = vec3(1, 0.9, 0.55);
  beamMat.opacityNode = (uv() as any).y.pow(2).mul(0.22).mul(U.night);
  const beam = new THREE.Group();
  for (const dir of [-1, 1]) {
    const g = new THREE.CylinderGeometry(0.4, 7, 90, 20, 1, true).translate(0, -45, 0).rotateZ((dir * Math.PI) / 2);
    beam.add(new THREE.Mesh(g, beamMat));
  }
  beam.position.set(tower.x, ty + 25.6, tower.z);
  group.add(beam);

  // Brücken, Torii und Gipfelruine
  BRIDGES.length = 0;
  area((ctx) => {
    bridges(ctx);
    for (const [x, z] of [[-13, -168], [-200, -5]]) {
      const y = heightAt(x, z);
      for (const sx of [-3, 3]) {
        ctx.solid.add(cyl(0.35, 0.42, 6, 12), 0xd9362c, { p: [x + sx, y + 3, z] });
        colliders.push({ x: x + sx, z, r: 0.45 });
      }
      ctx.solid.add(box(8.8, 0.55, 0.8), 0x23262e, { p: [x, y + 6.2, z] });
      ctx.solid.add(box(7.4, 0.4, 0.5), 0xd9362c, { p: [x, y + 5.1, z] });
    }
    const g = PLACES.gebirge;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const x = g.x + Math.sin(a) * 8;
      const z = g.z - 12 + Math.cos(a) * 8;
      const hh = 2 + rnd() * 3;
      ctx.solid.add(cyl(0.6, 0.7, hh, 10), 0xcfc8ba, { p: [x, heightAt(x, z) + hh / 2, z] });
      colliders.push({ x, z, r: 0.7 });
    }
  });

  // Vulkankrater: Lava und Rauch
  const vy = heightAt(VOLCANO.x, VOLCANO.z);
  const lavaMat = new THREE.MeshBasicNodeMaterial();
  const lp = (positionWorld as any).xz;
  lavaMat.colorNode = mix(vec3(0.5, 0.04, 0.01), vec3(5, 1.6, 0.1), smoothstep(-0.2, 0.55, mx_noise_float(vec3(lp.mul(0.18), U.time.mul(0.25)))));
  const lava = new THREE.Mesh(new THREE.CircleGeometry(19, 48).rotateX(-Math.PI / 2), lavaMat);
  lava.position.set(VOLCANO.x, vy + 6, VOLCANO.z);
  group.add(lava);

  const smokeMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  const i = float(instanceIndex) as any;
  const life = fract((hash(i) as any).add(U.time.mul(0.035)));
  const grow = life.mul(17).add(4);
  const center = vec3(
    float(VOLCANO.x).add(life.mul(life).mul(38)).add(sin(i).mul(life.mul(9).add(3))),
    float(vy + 7).add(life.mul(75)),
    float(VOLCANO.z).add(sin(i.mul(2.7)).mul(life.mul(9).add(3))),
  );
  const right = normalize(vec3((cameraPosition as any).z.sub(center.z), 0, center.x.sub((cameraPosition as any).x))) as any;
  smokeMat.positionNode = center.add(right.mul((positionLocal as any).x.mul(grow))).add(vec3(0, (positionLocal as any).y.mul(grow), 0));
  const puff = smoothstep(0.5, 0.1, (uv() as any).sub(vec2(0.5)).length().add(mx_noise_float(vec3((uv() as any).mul(5), i)).mul(0.14)));
  smokeMat.colorNode = mix(vec3(0.9, 0.3, 0.08), mix(vec3(0.12, 0.1, 0.11), vec3(0.45, 0.43, 0.46), life), smoothstep(0, 0.18, life));
  smokeMat.opacityNode = puff.mul(float(1).sub(life)).mul(0.65);
  const smoke = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), smokeMat, 60);
  smoke.frustumCulled = false;
  group.add(smoke);

  return {
    group,
    colliders,
    update() {
      beam.rotation.y = U.time.value * 0.6;
      beam.visible = U.night.value > 0.05;
    },
  };
}
