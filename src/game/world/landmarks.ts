// New 3D landmarks: windmill farm, pagoda, badge arenas, camps and street lamps.
import {
  BufferAttribute,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  Material,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three/webgpu";
import type { Footprint } from "../core/map";
import type { Colliders } from "./colliders";
import type { Heightfield } from "./heightfield";
import { mulberry32 } from "./noise";
import type { Builder } from "./structures";

export interface HouseOptions {
  x: number;
  z: number;
  ry: number;
  w: number;
  d: number;
  h: number;
  roof: string;
  walls?: string;
  chimney?: boolean;
  floors?: 1 | 2;
  sign?: "heart" | "shop" | "lab";
}

export interface BuildKit {
  hf: Heightfield;
  colliders: Colliders;
  group: Group;
  b: Builder;
  createBuilder: () => Builder;
  m: Record<string, Material>;
  lanterns: Vector3[];
  flames: Vector3[];
  box: (w: number, h: number, d: number, uvScale?: number) => BufferGeometry;
  cylinder: (rTop: number, rBottom: number, h: number, segments?: number, open?: boolean) => BufferGeometry;
  roof: (width: number, depth: number, rise: number, overhang: number) => { geo: BufferGeometry; height: (t: number, x: number) => number; halfW: number; halfD: number };
  gable: (depth: number, rise: number, profile: (t: number, x: number) => number, halfD: number) => BufferGeometry;
  house: (o: HouseOptions) => void;
  fence: (points: [number, number][]) => void;
  signpost: (x: number, z: number, title: string, text: string, ry: number) => void;
  footprint: (f: Footprint) => void;
}

/** Areas that trees and props must keep free. */
export const LANDMARK_AREAS: [number, number, number][] = [
  [72, 118, 30],
  [-50, 3, 9],
  [-240, 62, 7],
  [96, 6, 7],
  [412, 64, 7],
  [-80, -162, 7],
  [298, 190, 7],
  [-14, -232, 7],
];

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);

/** Square pagoda roof with curved slopes and upturned corners. */
function pagodaRoof(width: number, rise: number, overhang: number) {
  const pos: number[] = [];
  const uvs: number[] = [];
  const half = width / 2 + overhang;
  const inner = width * 0.18;
  const nu = 10;
  const nt = 7;
  for (let side = 0; side < 4; side++) {
    const c = Math.cos((side * Math.PI) / 2);
    const s = Math.sin((side * Math.PI) / 2);
    const point = (i: number, j: number, off: number) => {
      const u = (i / nu) * 2 - 1;
      const t = j / nt;
      const r = inner + (half - inner) * t;
      const y = rise * Math.pow(1 - t, 1.8) + Math.pow(t, 3) * Math.pow(Math.abs(u), 4) * 0.55 - t * 0.12 + off;
      return [u * r * c + r * s, y, -u * r * s + r * c];
    };
    for (let i = 0; i < nu; i++) {
      for (let j = 0; j < nt; j++) {
        const a = point(i, j, 0.12);
        const b = point(i, j + 1, 0.12);
        const cc = point(i + 1, j + 1, 0.12);
        const d = point(i + 1, j, 0.12);
        const uv = (ii: number, jj: number) => [(ii / nu) * (width / 2), (1 - jj / nt) * (half / 2)];
        pos.push(...a, ...b, ...cc, ...a, ...cc, ...d);
        uvs.push(...uv(i, j), ...uv(i, j + 1), ...uv(i + 1, j + 1), ...uv(i, j), ...uv(i + 1, j + 1), ...uv(i + 1, j));
        const e = point(i, j, 0);
        const f = point(i, j + 1, 0);
        const g = point(i + 1, j + 1, 0);
        const h = point(i + 1, j, 0);
        pos.push(...e, ...g, ...f, ...e, ...h, ...g);
        uvs.push(...uv(i, j), ...uv(i + 1, j + 1), ...uv(i, j + 1), ...uv(i, j), ...uv(i + 1, j), ...uv(i + 1, j + 1));
      }
      const e0 = point(i, nt, 0);
      const e1 = point(i + 1, nt, 0);
      const e2 = point(i + 1, nt, 0.12);
      const e3 = point(i, nt, 0.12);
      pos.push(...e0, ...e1, ...e2, ...e0, ...e2, ...e3);
      uvs.push(0, 0, 0.3, 0, 0.3, 0.06, 0, 0, 0.3, 0.06, 0, 0.06);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  geo.computeVertexNormals();
  return geo;
}

/** Ridge tent with both faces so it looks solid from every side. */
function tent(width: number, depth: number, height: number) {
  const w = width / 2;
  const d = depth / 2;
  const faces = [
    [-w, 0, -d, -w, 0, d, 0, height, d, -w, 0, -d, 0, height, d, 0, height, -d],
    [w, 0, d, w, 0, -d, 0, height, -d, w, 0, d, 0, height, -d, 0, height, d],
    [-w, 0, -d, 0, height, -d, w, 0, -d],
  ].flat();
  const pos = [...faces];
  for (let i = 0; i < faces.length; i += 9) {
    const t = faces.slice(i, i + 9);
    pos.push(t[0], t[1], t[2], t[6], t[7], t[8], t[3], t[4], t[5]);
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute("uv", new BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  geo.computeVertexNormals();
  return geo;
}

export function buildLandmarks(kit: BuildKit) {
  const { hf, colliders, b, m, box, cylinder } = kit;
  const ground = (x: number, z: number) => hf.heightAt(x, z);
  const rnd = mulberry32(808);
  const rotors: Group[] = [];

  // --- Windmill -----------------------------------------------------------
  {
    const x = 62;
    const z = 100;
    const ry = -2.5;
    const y = Math.max(ground(x - 2.5, z - 2.5), ground(x + 2.5, z + 2.5), ground(x, z));
    b.at(x, y, z, ry);
    b.add(m.stone, cylinder(2.55, 2.95, 1.8, 16), 0, 0.3, 0);
    b.add(m.plaster, cylinder(1.75, 2.5, 7, 16), 0, 4.6, 0);
    for (const [ly, r] of [
      [1.25, 2.55],
      [4.6, 2.18],
      [8.1, 1.82],
    ]) {
      b.add(m.woodDark, new TorusGeometry(r, 0.11, 8, 32), 0, ly, 0, Math.PI / 2);
    }
    b.add(m.woodDark, box(1.34, 2.3, 0.4), 0, 2.2, 2.3, -0.1);
    b.add(m.wood, box(1.06, 2.08, 0.42), 0, 2.12, 2.34, -0.1);
    b.add(m.stone, box(1.8, 0.3, 1.0), 0, 1.0, 2.75);
    for (const a of [1.6, 3.14, -1.6]) {
      b.add(m.woodDark, box(0.75, 0.9, 0.2), Math.sin(a) * 2.03, 5.6, Math.cos(a) * 2.03, 0, a);
      b.add(m.glass, box(0.55, 0.7, 0.2), Math.sin(a) * 2.07, 5.6, Math.cos(a) * 2.07, 0, a);
    }
    b.add(m.roofRed, new ConeGeometry(2.45, 2.7, 16), 0, 9.45, 0);
    b.add(m.gold, new SphereGeometry(0.2, 10, 8), 0, 10.95, 0);
    b.add(m.woodDark, cylinder(0.3, 0.3, 1.3, 10), 0, 8.15, 1.95, Math.PI / 2);
    colliders.addCircle(x, z, 3.1);
    kit.footprint({ x, z, w: 7, d: 7, ry, color: "#d9503c", kind: "windmill" });

    const rotor = new Group();
    rotor.position.set(x + Math.sin(ry) * 2.7, y + 8.15, z + Math.cos(ry) * 2.7);
    rotor.rotation.y = ry;
    const spin = new Group();
    rotor.add(spin);
    const blades = kit.createBuilder();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      // Blade authored pointing up, then rotated around the hub.
      const put = (mat: Material, geo: BufferGeometry, px: number, py: number, pz: number) =>
        blades.add(mat, geo, px * c - py * s, px * s + py * c, pz, 0, 0, a);
      put(m.woodDark, box(0.16, 5.3, 0.12), 0, 2.65, 0);
      put(m.white, box(0.92, 3.9, 0.04), 0.55, 3.2, -0.02);
      for (let k = 0; k < 7; k++) put(m.wood, box(1.04, 0.08, 0.07), 0.54, 1.3 + k * 0.64, 0.02);
      put(m.wood, box(0.08, 3.95, 0.07), 1.02, 3.2, 0.02);
    }
    blades.add(m.gold, new SphereGeometry(0.34, 14, 10), 0, 0, 0.1);
    blades.build(spin);
    kit.group.add(rotor);
    rotors.push(spin);
  }

  // --- Farm: barn, silo, fields ------------------------------------------
  {
    const x = 50;
    const z = 130;
    const ry = Math.PI * 0.92;
    const y = Math.max(ground(x - 4.5, z - 3.5), ground(x + 4.5, z + 3.5), ground(x + 4.5, z - 3.5), ground(x - 4.5, z + 3.5));
    b.at(x, y, z, ry);
    b.add(m.stone, box(9.4, 1.4, 7.4), 0, -0.4, 0);
    b.add(m.red, box(9, 4, 7), 0, 2.2, 0);
    const roof = kit.roof(9, 7, 3, 0.65);
    b.add(m.roofSlate, roof.geo, 0, 4.2, 0);
    for (const sx of [-1, 1]) {
      b.add(m.red, kit.gable(7, 3, roof.height, roof.halfD), sx * 4.5, 4.2, 0);
      b.add(m.white, box(0.2, 1.2, 1.3), sx * 4.55, 5.2, 0);
      b.add(m.woodDark, box(0.22, 0.95, 1.05), sx * 4.56, 5.2, 0);
      for (const sz of [-1, 1]) b.add(m.white, box(0.3, 4, 0.3), sx * 4.5, 2.2, sz * 3.5);
    }
    b.add(m.white, box(9.1, 0.2, 7.1), 0, 4.15, 0);
    for (const sx of [-1, 1]) {
      const cx = sx * 0.95;
      b.add(m.woodDark, box(1.75, 3.1, 0.1), cx, 1.75, 3.55);
      b.add(m.white, box(1.9, 0.16, 0.14), cx, 3.35, 3.56);
      b.add(m.white, box(0.14, 3.1, 0.14), cx + sx * 0.9, 1.75, 3.56);
      for (const tilt of [-1, 1]) b.add(m.white, box(0.13, 3.5, 0.12), cx, 1.75, 3.6, 0, 0, tilt * 0.51);
    }
    colliders.addBox(x, z, 9.4, 7.4, ry);
    kit.footprint({ x, z, w: 9.4, d: 7.4, ry, color: "#b5343c" });
    kit.footprint({ x: x - 7.4, z: z - 1, w: 4, d: 4, ry: 0, color: "#3f7fd6", kind: "tower" });

    // Silo next to the barn.
    b.at(x - 7.4, ground(x - 7.4, z - 1), z - 1);
    b.add(m.plasterBlue, cylinder(1.7, 1.75, 7.2, 18), 0, 3.4, 0);
    for (const ly of [1, 3.2, 5.4]) b.add(m.metal, new TorusGeometry(1.75, 0.07, 8, 32), 0, ly, 0, Math.PI / 2);
    b.add(m.roofBlue, new SphereGeometry(1.8, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0, 7, 0);
    colliders.addCircle(x - 7.4, z - 1, 1.9);

    // Round hay bales.
    for (const [hx, hz, hr] of [
      [56.5, 127, 0.4],
      [57.6, 129.4, 1.5],
      [42, 122, 2.2],
    ]) {
      b.at(hx, ground(hx, hz), hz, hr);
      b.add(m.straw, cylinder(0.78, 0.78, 1.25, 18), 0, 0.74, 0, 0, 0, Math.PI / 2);
      for (const sx of [-0.35, 0.35]) b.add(m.woodDark, new TorusGeometry(0.79, 0.025, 6, 28), sx, 0.74, 0, 0, Math.PI / 2);
      colliders.addCircle(hx, hz, 0.85);
    }

    // Fields: each plant sits on the terrain below it.
    const plot = (cx: number, cz: number, w: number, d: number, rows: number, plant: (px: number, py: number, pz: number) => void, spacing: number) => {
      for (let r = 0; r < rows; r++) {
        const rz = cz - d / 2 + ((r + 0.5) * d) / rows;
        for (let px = cx - w / 2 + 0.4; px < cx + w / 2; px += 1) {
          b.at(px, ground(px, rz), rz);
          b.add(m.soil, box(1.02, 0.14, (d / rows) * 0.55), 0, 0.02, 0);
        }
        for (let px = cx - w / 2 + 0.3; px < cx + w / 2 - 0.2; px += spacing) {
          const jx = px + (rnd() - 0.5) * 0.15;
          const jz = rz + (rnd() - 0.5) * 0.2;
          plant(jx, ground(jx, jz), jz);
        }
      }
      kit.fence([
        [cx - w / 2 - 0.8, cz - d / 2 - 0.8],
        [cx + w / 2 + 0.8, cz - d / 2 - 0.8],
        [cx + w / 2 + 0.8, cz + d / 2 + 0.8],
        [cx - w / 2 - 0.8, cz + d / 2 + 0.8],
        [cx - w / 2 - 0.8, cz - d / 2 + 2.6],
      ]);
    };
    plot(79, 107, 13, 9, 9, (px, py, pz) => {
      b.at(px, py, pz, rnd() * 6);
      for (let k = 0; k < 3; k++) {
        const ox = (k - 1) * 0.09;
        b.add(m.straw, new ConeGeometry(0.035, 0.62, 4), ox, 0.34, (k % 2) * 0.08, 0, 0, -ox);
        b.add(m.yellow, new ConeGeometry(0.055, 0.22, 5), ox * 1.5, 0.72, (k % 2) * 0.08);
      }
    }, 0.42);
    plot(79, 122, 13, 8, 4, (px, py, pz) => {
      const s = 0.7 + rnd() * 0.45;
      b.at(px, py, pz, rnd() * 6);
      b.add(m.pumpkin, new SphereGeometry(0.34, 14, 10), 0, 0.26 * s, 0, 0, 0, 0, s, s * 0.76, s);
      b.add(m.green, cylinder(0.03, 0.05, 0.16, 6), 0, 0.54 * s, 0, 0.3);
      b.add(m.green, new IcosahedronGeometry(0.22, 0), 0.34, 0.14, 0.1, 0, 0, 0, 1.2, 0.2, 1);
    }, 1.3);
    plot(65, 137, 10, 7, 4, (px, py, pz) => {
      b.at(px, py, pz, rnd() * 6);
      b.add(m.green, new IcosahedronGeometry(0.3, 1), 0, 0.2, 0, 0, 0, 0, 1, 0.7, 1);
      b.add(m.leafLight, new IcosahedronGeometry(0.17, 1), 0, 0.33, 0);
    }, 0.85);

    // Scarecrow watching over the wheat.
    b.at(79, ground(79, 107), 107, -2.3);
    b.add(m.woodDark, box(0.12, 2.1, 0.12), 0, 1.05, 0);
    b.add(m.woodDark, box(1.4, 0.1, 0.1), 0, 1.45, 0);
    b.add(m.red, box(0.6, 0.72, 0.3), 0, 1.3, 0);
    for (const sx of [-1, 1]) b.add(m.straw, new ConeGeometry(0.11, 0.32, 6), sx * 0.76, 1.44, 0, 0, 0, sx * 1.57);
    b.add(m.straw, new SphereGeometry(0.25, 12, 10), 0, 1.92, 0);
    for (const sx of [-1, 1]) b.add(m.dark, new SphereGeometry(0.035, 6, 4), sx * 0.09, 1.96, 0.23);
    b.add(m.woodDark, new ConeGeometry(0.42, 0.36, 12), 0, 2.22, 0);
    colliders.addCircle(79, 107, 0.45);

    kit.signpost(56, 92, "Windmühlenhof", "Frisches Gemüse aus Sakurahain.\nBitte nicht auf die Felder treten!", -2.4);
  }

  // --- Pagoda ---------------------------------------------------------------
  {
    const x = -50;
    const z = 3;
    const ry = 0.55;
    const y = Math.max(ground(x - 3.5, z - 3.5), ground(x + 3.5, z + 3.5), ground(x, z));
    b.at(x, y, z, ry);
    b.add(m.stone, box(7.4, 1.6, 7.4), 0, -0.2, 0);
    b.add(m.stoneDark, box(7.7, 0.18, 7.7), 0, 0.64, 0);
    for (let i = 0; i < 3; i++) b.add(m.stone, box(2.4, 0.22, 0.5), 0, 0.5 - i * 0.22, 3.9 + i * 0.42);
    let base = 0.72;
    for (let tier = 0; tier < 3; tier++) {
      const w = 5 - tier * 1.05;
      const wall = tier === 0 ? 2.7 : 2.1;
      b.add(m.plaster, box(w - 0.55, wall, w - 0.55), 0, base + wall / 2, 0);
      for (const sx of [-1, 0, 1]) {
        for (const sz of [-1, 0, 1]) {
          if (!sx && !sz) continue;
          b.add(m.vermilion, cylinder(0.13, 0.15, wall, 10), (sx * w) / 2 - sx * 0.14, base + wall / 2, (sz * w) / 2 - sz * 0.14);
        }
      }
      b.add(m.vermilion, box(w, 0.18, w), 0, base + wall - 0.09, 0);
      for (let side = 0; side < 4; side++) {
        const a = (side * Math.PI) / 2;
        const r = (w - 0.55) / 2 + 0.02;
        const front = tier === 0 && side === 0;
        b.add(m.woodDark, box(front ? 1.15 : 0.85, front ? 1.95 : 0.9, 0.08), Math.sin(a) * r, base + (front ? 0.98 : wall * 0.52), Math.cos(a) * r, 0, a);
        b.add(front ? m.wood : m.glass, box(front ? 0.95 : 0.66, front ? 1.75 : 0.7, 0.1), Math.sin(a) * r, base + (front ? 0.9 : wall * 0.52), Math.cos(a) * r, 0, a);
      }
      b.add(m.roofTeal, pagodaRoof(w, 1.15, 1.0), 0, base + wall, 0);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const c = w / 2 + 0.8;
          b.add(m.lantern, box(0.2, 0.3, 0.2), sx * c, base + wall + 0.02, sz * c);
          b.add(m.gold, new SphereGeometry(0.08, 8, 6), sx * (c + 0.2), base + wall + 0.55, sz * (c + 0.2));
        }
      }
      base += wall + 0.85;
    }
    b.add(m.gold, cylinder(0.07, 0.12, 2.2, 8), 0, base + 0.95, 0);
    for (let i = 0; i < 5; i++) b.add(m.gold, new TorusGeometry(0.42 - i * 0.055, 0.055, 8, 24), 0, base + 0.55 + i * 0.3, 0, Math.PI / 2);
    b.add(m.gold, new SphereGeometry(0.18, 12, 10), 0, base + 2.15, 0);
    colliders.addBox(x, z, 7.6, 7.6, ry);
    kit.footprint({ x, z, w: 8, d: 8, ry, color: "#2fa89a", kind: "pagoda" });
    kit.lanterns.push(V(x, y + 3.5, z));
    kit.signpost(-43, 10, "Sakura-Pagode", "Drei Dächer für Himmel, Erde und\nalle Pocketlings.", 0.5);
  }

  // --- Arenas around the badge trainers ----------------------------------
  const banner = (x: number, z: number, color: string, ry: number) => {
    const y = ground(x, z);
    b.at(x, y, z, ry);
    b.add(m.stoneDark, cylinder(0.32, 0.4, 0.3, 8), 0, 0.12, 0);
    b.add(m.woodDark, cylinder(0.09, 0.12, 3.3, 8), 0, 1.7, 0);
    b.add(m.woodDark, box(0.95, 0.09, 0.09), 0, 3.05, 0);
    b.add(m[color], box(0.78, 1.35, 0.06), 0, 2.33, 0.08);
    b.add(m.white, new TorusGeometry(0.2, 0.045, 8, 20), 0, 2.45, 0.12);
    b.add(m.gold, new SphereGeometry(0.14, 10, 8), 0, 3.45, 0);
    colliders.addCircle(x, z, 0.3);
  };
  for (const [x, z, color] of [
    [-288, 12, "green"],
    [424, 46, "yellow"],
    [-30, -352, "blue"],
    [-150, 38, "red"],
    [336, 236, "flowerC"],
  ] as [number, number, string][]) {
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2;
      const px = x + Math.cos(a) * 5.6;
      const pz = z + Math.sin(a) * 5.6;
      b.at(px, ground(px, pz), pz, -a);
      b.add(i % 2 ? m.stone : m.stoneDark, box(0.55, 0.2, 0.98), 0, 0.04, 0);
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.52;
      banner(x + Math.cos(a) * 6.8, z + Math.sin(a) * 6.8, color, Math.atan2(-Math.cos(a), -Math.sin(a)));
    }
  }
  // The captain fights on the pier: banners at both rails.
  for (const bz of [429, 443]) {
    for (const bx of [-62.3, -57.7]) {
      b.at(bx, 1.4, bz, 0);
      b.add(m.woodDark, cylinder(0.07, 0.09, 2.8, 8), 0, 1.4, 0);
      b.add(m.blue, box(0.06, 0.8, 0.7), 0, 2.3, 0.38);
      b.add(m.gold, new SphereGeometry(0.1, 8, 6), 0, 2.85, 0);
    }
  }

  // --- Camp sites ------------------------------------------------------------
  const camp = (x: number, z: number, ry: number, color: string) => {
    const y = ground(x, z);
    b.at(x, y, z, ry);
    b.add(m[color], tent(2.7, 2.9, 1.85), -2.1, -0.05, -0.4);
    b.add(m.woodDark, cylinder(0.05, 0.05, 3.2, 6), -2.1, 1.82, -0.4, Math.PI / 2);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      b.add(m.stoneDark, new IcosahedronGeometry(0.17, 0), 0.9 + Math.cos(a) * 0.55, 0.08, 0.5 + Math.sin(a) * 0.55);
    }
    for (let i = 0; i < 4; i++) {
      b.add(m.woodDark, cylinder(0.07, 0.09, 0.75, 6), 0.9, 0.18, 0.5, 1.15, (i / 4) * Math.PI * 2, 0);
    }
    b.add(m.orb, new IcosahedronGeometry(0.17, 1), 0.9, 0.2, 0.5);
    b.add(m.wood, cylinder(0.24, 0.24, 1.5, 10), 0.9, 0.22, 2.05, 0, 0, Math.PI / 2);
    b.add(m.wood, cylinder(0.24, 0.24, 1.2, 10), 2.4, 0.22, 0.3, Math.PI / 2, 0, 0);
    b.add(m.red, box(0.6, 0.7, 0.4), -0.5, 0.36, -1.5);
    const fire = V(0.9, 0.35, 0.5).applyMatrix4(b.frame);
    kit.flames.push(fire);
    kit.lanterns.push(fire.clone().add(V(0, 0.5, 0)));
    colliders.addCircle(fire.x, fire.z, 0.75);
    const t = V(-2.1, 0, -0.4).applyMatrix4(b.frame);
    colliders.addCircle(t.x, t.z, 1.5);
  };
  camp(-240, 62, 0.4, "green");
  camp(96, 6, 2.2, "blue");
  camp(412, 64, -0.9, "yellow");
  camp(-80, -162, 1.3, "red");
  camp(298, 190, 3.4, "white");

  // Mountain refuge on the summit road.
  kit.house({ x: -14, z: -232, ry: -1.35, w: 6.2, d: 5, h: 2.8, roof: "roofSlate", walls: "plasterYellow" });

  // --- Street lamps in the village and the harbour town ---------------------
  for (const [x, z] of [
    [-10, 61],
    [10, 66],
    [-18, 76],
    [8, 80],
    [-6, 90],
    [20, 64],
    [-70, 390],
    [-50, 390],
    [-63, 374],
    [-57, 402],
  ]) {
    const y = ground(x, z);
    b.at(x, y, z, 0);
    b.add(m.dark, cylinder(0.16, 0.22, 0.3, 8), 0, 0.12, 0);
    b.add(m.dark, cylinder(0.06, 0.09, 3, 8), 0, 1.6, 0);
    b.add(m.lantern, box(0.3, 0.4, 0.3), 0, 3.3, 0);
    b.add(m.dark, new ConeGeometry(0.32, 0.24, 4), 0, 3.62, 0, 0, Math.PI / 4);
    b.add(m.dark, new CylinderGeometry(0.19, 0.19, 0.05, 8), 0, 3.08, 0);
    kit.lanterns.push(V(x, y + 3.3, z));
    colliders.addCircle(x, z, 0.22);
  }

  b.build(kit.group);
  return { rotors };
}
