// New towns, the eight arenas, the moon tower and the altars of the legends.
import { BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, type Material } from "three/webgpu";
import { ARENAS, courtPoint } from "../data/arenas";
import type { Colliders } from "./colliders";
import type { Heightfield } from "./heightfield";
import { LEGEND_SPOTS } from "./layout";
import { mulberry32 } from "./noise";
import type { Builder } from "./structures";

export interface RegionContext {
  b: Builder;
  hf: Heightfield;
  colliders: Colliders;
  m: Record<string, Material>;
  paint: (color: number, glow?: number) => Material;
  house: (x: number, z: number, ry: number, roof: string, walls: string, sign?: "heart" | "shop", floors?: 2) => void;
  signpost: (x: number, z: number, title: string, text: string, ry?: number) => void;
  lantern: (x: number, z: number) => void;
  footprint: (x: number, z: number, w: number, d: number, ry: number, color: string) => void;
}

const box = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);
const cyl = (rt: number, rb: number, h: number, seg = 12) => new CylinderGeometry(rt, rb, h, seg);
const css = (c: number) => `#${c.toString(16).padStart(6, "0")}`;

const TOWNS: [number, number, string, string, string][] = [
  [-720, -60, "roofOrange", "plasterYellow", "Ahornweiler"],
  [760, 184, "roofSlate", "plasterBlue", "Voltheim"],
  [-730, 346, "roofTeal", "plaster", "Nebelbrück"],
  [-180, -737, "roofRed", "plasterBlue", "Frostdorf"],
  [-420, 650, "roofPink", "plasterPink", "Palmendorf"],
];

function towns(c: RegionContext) {
  for (const [x, z, roof, walls, name] of TOWNS) {
    c.house(x - 17, z - 3, 0.25, "roofPink", "plasterPink", "heart");
    c.house(x + 17, z - 3, -0.25, "roofBlue", "plasterBlue", "shop");
    c.house(x - 15, z + 17, 2.55, roof, walls);
    c.house(x + 15, z + 17, -2.55, roof, walls, undefined, 2);
    c.house(x, z + 25, Math.PI, roof, "plaster");
    c.signpost(x + 3, z + 8, name, `${name} – Pflegehaus und Laden findest du am Dorfplatz.`);
    c.lantern(x - 6, z + 6);
    c.lantern(x + 6, z + 6);
  }
}

function arenas(c: RegionContext) {
  const { b, m } = c;
  const rnd = mulberry32(808);
  const line = c.paint(0xf7f7f2);
  const skin = c.paint(0xf1c49b);
  const shirts = [0xe5432b, 0x2f7fe0, 0xffc82e, 0x3fae5a, 0xf2719a, 0x8a5ae0, 0xffffff].map((v) => c.paint(v));
  for (const a of ARENAS) {
    const type = c.paint(a.color);
    const floor = c.paint(((a.color >> 1) & 0x7f7f7f) + 0x303030);
    const glow = c.paint(a.color, 1.1);
    const y = c.hf.heightAt(a.x, a.z);
    const at = (right: number, front: number, h = 0) => {
      const p = courtPoint(a, right, front);
      b.at(p.x, y + h, p.z, a.face);
      return p;
    };
    // Court with white lines and a centre circle.
    at(0, 0);
    b.add(floor, box(17, 0.5, 23), 0, -0.18, 0);
    for (const side of [-1, 1]) {
      b.add(line, box(0.18, 0.04, 20), side * 7.2, 0.09, 0);
      b.add(line, box(14.6, 0.04, 0.18), 0, 0.09, side * 10);
    }
    b.add(line, box(14.4, 0.04, 0.16), 0, 0.09, 0);
    b.add(line, new TorusGeometry(2.4, 0.09, 4, 40), 0, 0.09, 0, Math.PI / 2);
    b.add(type, cyl(1.5, 1.5, 0.05, 32), 0, 0.09, 0);
    // Hall with columns and a dome in the arena colour.
    const hall = at(0, -18);
    b.add(m.stone, box(21, 0.8, 11), 0, 0.2, 0);
    b.add(m.white, box(19, 7, 8.4), 0, 4, -0.6);
    b.add(type, box(20, 1.1, 9.6), 0, 8, -0.4);
    b.add(type, new SphereGeometry(5.6, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), 0, 8.5, -0.8, 0, 0, 0, 1.35, 0.9, 0.75);
    b.add(m.gold, new SphereGeometry(0.8, 12, 10), 0, 13.7, -0.8);
    for (let i = -3; i <= 3; i++) {
      if (!i) continue;
      b.add(m.white, cyl(0.36, 0.44, 6.6, 12), i * 2.9, 3.9, 4.3);
      b.add(m.gold, box(1, 0.28, 1), i * 2.9, 7.3, 4.3);
    }
    b.add(m.dark, box(3.6, 4.6, 0.3), 0, 2.8, 3.62);
    b.add(m.gold, cyl(1.7, 1.7, 0.3, 32), 0, 7.6, 4.62, Math.PI / 2);
    b.add(glow, cyl(1.3, 1.3, 0.34, 32), 0, 7.6, 4.66, Math.PI / 2);
    b.add(m.white, box(0.5, 1.5, 0.4), 0, 7.6, 4.74, 0, 0, Math.PI / 4);
    b.add(m.white, box(1.5, 0.5, 0.4), 0, 7.6, 4.74, 0, 0, Math.PI / 4);
    c.colliders.addBox(hall.x, hall.z - Math.cos(a.face) * 0.6, 20, 10, a.face);
    c.footprint(hall.x, hall.z, 20, 11, a.face, css(a.color));
    // Stands with a cheering crowd on both sides.
    for (const side of [-1, 1]) {
      for (let tier = 0; tier < 3; tier++) {
        at(side * (10.4 + tier * 1.35), 0);
        b.add(tier % 2 ? m.stone : m.stoneDark, box(1.35, 0.7 * (tier + 1), 20), 0, 0.35 * (tier + 1), 0);
        for (let i = 0; i < 13; i++) {
          const z = -9 + i * 1.5 + (rnd() - 0.5) * 0.4;
          const h = 0.7 * (tier + 1);
          if (rnd() < 0.18) continue;
          b.add(shirts[Math.floor(rnd() * shirts.length)], cyl(0.22, 0.32, 0.72, 7), 0, h + 0.36, z);
          b.add(skin, new SphereGeometry(0.24, 8, 6), 0, h + 0.96, z);
        }
      }
      const s = courtPoint(a, side * 11.8, 0);
      c.colliders.addBox(s.x, s.z, 4.2, 20.5, a.face);
      at(side * 14.6, 0);
      b.add(type, box(0.25, 3.2, 20.5), 0, 1.6, 0);
      for (const end of [-1, 1]) {
        at(side * 10, end * 11.4);
        b.add(m.metal, cyl(0.09, 0.12, 6.4, 8), 0, 3.2, 0);
        b.add(type, box(1.7, 1.05, 0.08), 0.92, 5.7, 0);
        b.add(glow, new SphereGeometry(0.28, 10, 8), 0, 6.55, 0);
        const post = courtPoint(a, side * 10, end * 11.4);
        c.colliders.addCircle(post.x, post.z, 0.25);
      }
    }
    const sign = courtPoint(a, -9, 14);
    c.signpost(sign.x, sign.z, a.name, `${a.name}: Besiege zuerst beide Arena-Trainer, dann die Arenaleitung.`, a.face);
  }
}

function tower(c: RegionContext) {
  const { b, m } = c;
  const x = -30;
  const z = -384;
  const y = c.hf.heightAt(x, z) - 0.5;
  b.at(x, y, z);
  b.add(m.stone, cyl(3.4, 4.2, 5, 16), 0, 2.5, 0);
  b.add(m.white, cyl(2.4, 3, 16, 16), 0, 12, 0);
  for (const h of [7, 12, 17]) b.add(m.roofBlue, cyl(3.3, 3.3, 0.5, 16), 0, h, 0);
  b.add(m.white, cyl(3.4, 3.4, 2.4, 16), 0, 21, 0);
  b.add(m.roofBlue, cyl(0.1, 4.2, 5, 16), 0, 24.6, 0);
  b.add(c.paint(0xfff0a0, 2.2), new TorusGeometry(1.5, 0.36, 8, 28, Math.PI * 1.4), 0, 29, 0, 0, 0, 1.1);
  b.add(m.dark, box(1.8, 3, 0.4), 0, 1.5, 3.9);
  c.colliders.addCircle(x, z, 4.3);
  c.footprint(x, z, 8, 8, 0, "#3f7fd6");
}

const ALTAR_GLOW: Record<string, number> = {
  aurorix: 0x8ae8ff, ahornkoenig: 0xff7a1a, voltaris: 0xffe23e, nebulon: 0x8affd8, leviathor: 0x3a9cff, magmarex: 0xff4a10, lunaris: 0xfff0a0,
};

function altars(c: RegionContext) {
  const { b, m } = c;
  for (const spot of LEGEND_SPOTS) {
    const glow = c.paint(ALTAR_GLOW[spot.species] ?? 0xffffff, 1.6);
    const radius = spot.species === "leviathor" ? 13 : 7.5;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.4;
      const x = spot.x + Math.cos(a) * radius;
      const z = spot.z + Math.sin(a) * radius;
      const y = c.hf.heightAt(x, z);
      b.at(x, y, z, -a);
      b.add(m.stoneDark, box(0.9, 3.2 + (i % 2) * 1.2, 0.9), 0, 1.4, 0);
      b.add(glow, new SphereGeometry(0.36, 10, 8), 0, 3.5 + (i % 2) * 0.6, 0);
      c.colliders.addCircle(x, z, 0.65);
    }
    b.at(spot.x, c.hf.heightAt(spot.x, spot.z), spot.z);
    b.add(glow, new TorusGeometry(3.4, 0.14, 4, 48), 0, 0.12, 0, Math.PI / 2);
  }
}

export function buildRegions(c: RegionContext) {
  towns(c);
  arenas(c);
  tower(c);
  altars(c);
}
