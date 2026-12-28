/** Dörfer, Hafenstadt, Leuchtturm, Brücken, Stege und Wahrzeichen. */
import * as THREE from "three/webgpu";
import { attribute, color, float, mix, positionWorld, texture, uv, vec2, normalWorldGeometry, abs } from "three/tsl";
import { env } from "./env";
import { Bucket, mat } from "./geo";
import { findBridges, heightAt, PLACES } from "./map";
import { mulberry32 } from "./noise";
import { createTextureSet, type TextureKind } from "./textures";
import type { Collider } from "./vegetation";

export interface Deck { x: number; z: number; angle: number; length: number; width: number; y: number; arch: number }

export interface Structures {
  group: THREE.Group;
  colliders: Collider[];
  decks: Deck[];
  update(t: number): void;
}

function surface(kind: TextureKind | null, texSize: number, aniso: number, rough: number, scale: number) {
  const m = new THREE.MeshStandardNodeMaterial();
  const vc = attribute<"vec3">("color", "vec3");
  if (kind) {
    const set = createTextureSet(kind, Math.min(texSize, 512), aniso, 3);
    // Box-Projektion im Weltraum, damit die Texeldichte überall gleich ist
    const n = abs(normalWorldGeometry);
    const p = positionWorld.mul(scale);
    const coord = mix(mix(vec2(p.x, p.y), vec2(p.z, p.y), float(n.x.greaterThan(n.z))), vec2(p.x, p.z), float(n.y.greaterThan(0.55)));
    m.colorNode = vc.mul(texture(set.map, coord).rgb).mul(1.15);
    m.normalMap = set.normal;
    m.roughnessNode = float(rough).sub(env.wet.mul(0.35));
    void uv;
  } else {
    m.colorNode = vc;
    m.roughness = rough;
  }
  return m;
}

/** Geschwungenes Satteldach im ostasiatischen Stil. */
function roofGeo(w: number, d: number, h: number) {
  const g = new THREE.PlaneGeometry(1, 1, 16, 12);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2, v = p.getY(i) * 2; // -1..1
    const t = Math.abs(v);
    const lift = Math.pow(t, 4) * 0.28 + Math.pow(Math.abs(u), 4) * t * 0.22;
    p.setXYZ(i, (u * w) / 2, h * (1 - Math.pow(t, 0.75)) + h * lift, (v * d) / 2);
  }
  g.rotateY(Math.PI); // Wicklung: Oberseite nach außen
  const idx = g.index!.array as Uint16Array;
  for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  g.computeVertexNormals();
  if (g.attributes.normal.getY(0) < 0) {
    for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
    g.computeVertexNormals();
  }
  return g;
}

export function buildStructures(texSize: number, aniso: number): Structures {
  const group = new THREE.Group();
  const colliders: Collider[] = [];
  const decks: Deck[] = [];
  const rnd = mulberry32(77);
  const roofMat = surface("roof", texSize, aniso, 0.6, 0.45);
  roofMat.side = THREE.DoubleSide;
  const glow = new THREE.MeshStandardNodeMaterial();
  glow.colorNode = attribute<"vec3">("color", "vec3").mul(0.5);
  glow.emissiveNode = attribute<"vec3">("color", "vec3").mul(env.night.mul(3.5).add(0.12));
  glow.roughness = 0.15;
  glow.metalness = 0.3;
  const materials = {
    plaster: surface("plaster", texSize, aniso, 0.9, 0.5),
    wood: surface("wood", texSize, aniso, 0.75, 0.6),
    roof: roofMat,
    brick: surface("brick", texSize, aniso, 0.85, 0.35),
    plain: surface(null, texSize, aniso, 0.6, 1),
    glow,
  };
  const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
  const cyl = (a: number, b: number, h: number, s = 12) => new THREE.CylinderGeometry(a, b, h, s);

  const house = (b: Bucket, x: number, z: number, rot: number, w: number, d: number, floors: number, wall: string, roof: string) => {
    const y = heightAt(x, z);
    const base = mat(x, y, z, 0, rot);
    const add = (key: string, g: THREE.BufferGeometry, c: string, lx: number, ly: number, lz: number, ry = 0, rx = 0) =>
      b.add(key, g, c, base.clone().multiply(mat(lx, ly, lz, rx, ry, 0)));
    const h = floors * 2.7;
    add("brick", box(w + 0.4, 0.7, d + 0.4), "#b9b2ad", 0, 0.25, 0);
    add("plaster", box(w, h, d), wall, 0, 0.55 + h / 2, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add("wood", box(0.24, h, 0.24), "#8a4f32", (sx * w) / 2, 0.55 + h / 2, (sz * d) / 2);
    for (let f = 1; f <= floors; f++) add("wood", box(w + 0.15, 0.2, d + 0.15), "#8a4f32", 0, 0.55 + f * 2.7, 0);
    // Giebel
    const gable = new THREE.CylinderGeometry(0.01, 1, 1, 4, 1);
    void gable;
    const tri = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, d * 0.36)]);
    const prism = new THREE.ExtrudeGeometry(tri, { depth: w - 0.02, bevelEnabled: false });
    prism.translate(0, 0, -(w - 0.02) / 2);
    add("plaster", prism, wall, 0, 0.55 + h, 0, Math.PI / 2);
    const rh = d * 0.42;
    add("roof", roofGeo(w + 1.5, d + 1.9, rh), roof, 0, h + 0.5, 0);
    add("wood", box(w + 1.7, 0.2, 0.26), "#5c2f26", 0, h + 0.55 + rh, 0);
    // Tür, Vordach, Fenster
    add("wood", box(1.15, 1.95, 0.16), "#9c5a2e", 0, 1.55, d / 2 + 0.05);
    add("plain", new THREE.SphereGeometry(0.07, 8, 6), "#ffd257", 0.35, 1.5, d / 2 + 0.17);
    add("roof", box(2, 0.12, 0.9), roof, 0, 2.75, d / 2 + 0.4, 0, 0.3);
    add("brick", box(1.6, 0.2, 0.9), "#cfc8c0", 0, 0.35, d / 2 + 0.65);
    for (let f = 0; f < floors; f++) {
      const wy = 2 + f * 2.7;
      for (const [lx, lz, ry] of [[-w * 0.3, d / 2, 0], [w * 0.3, d / 2, 0], [-w * 0.22, -d / 2, Math.PI], [w * 0.22, -d / 2, Math.PI], [w / 2, 0, Math.PI / 2], [-w / 2, 0, -Math.PI / 2]] as const) {
        add("glow", box(0.85, 0.95, 0.06), "#ffd98a", lx, wy, lz + (ry === 0 ? 0.02 : ry === Math.PI ? -0.02 : 0), ry);
        const o = 0.07;
        const ox = lx + Math.sin(ry) * o, oz = lz + Math.cos(ry) * o;
        add("wood", box(1.05, 0.1, 0.1), "#f4efe6", ox, wy + 0.52, oz, ry);
        add("wood", box(1.05, 0.14, 0.2), "#f4efe6", ox, wy - 0.54, oz, ry);
        add("wood", box(0.07, 0.95, 0.07), "#f4efe6", ox, wy, oz, ry);
        add("wood", box(0.85, 0.06, 0.07), "#f4efe6", ox, wy, oz, ry);
      }
    }
    add("brick", box(0.55, 1.6, 0.55), "#c9705a", w * 0.28, h + rh * 0.8 + 0.4, -d * 0.18);
    // Laterne neben der Tür
    add("glow", new THREE.SphereGeometry(0.24, 12, 10), "#ff6a3d", -1.05, 2.25, d / 2 + 0.4);
    add("wood", cyl(0.12, 0.12, 0.08), "#3a241c", -1.05, 2.52, d / 2 + 0.4);
    colliders.push({ x, z, r: Math.min(w, d) * 0.55 });
    const cs = Math.cos(rot), sn = Math.sin(rot);
    for (const off of [-w * 0.28, w * 0.28]) colliders.push({ x: x + cs * off, z: z - sn * off, r: d * 0.48 });
  };

  const lantern = (b: Bucket, x: number, z: number) => {
    const y = heightAt(x, z);
    b.add("brick", cyl(0.16, 0.24, 1.2), "#b8b4b0", mat(x, y + 0.6, z));
    b.add("glow", box(0.42, 0.4, 0.42), "#ffc266", mat(x, y + 1.4, z));
    b.add("roof", new THREE.ConeGeometry(0.52, 0.35, 4), "#6f7482", mat(x, y + 1.78, z, 0, Math.PI / 4));
    colliders.push({ x, z, r: 0.3 });
  };

  const torii = (b: Bucket, x: number, z: number, rot: number) => {
    const base = mat(x, heightAt(x, z), z, 0, rot);
    const add = (g: THREE.BufferGeometry, c: string, lx: number, ly: number) => b.add("plain", g, c, base.clone().multiply(mat(lx, ly, 0)));
    for (const s of [-1, 1]) {
      add(cyl(0.22, 0.28, 4.6), "#e0452f", s * 2.3, 2.3);
      colliders.push({ x: x + Math.cos(rot) * s * 2.3, z: z - Math.sin(rot) * s * 2.3, r: 0.35 });
    }
    add(box(6.6, 0.34, 0.6), "#2b2430", 0, 4.85);
    add(box(6.2, 0.3, 0.45), "#e0452f", 0, 4.53);
    add(box(5.4, 0.25, 0.3), "#e0452f", 0, 3.75);
  };

  const sign = (b: Bucket, x: number, z: number, rot: number) => {
    const y = heightAt(x, z);
    b.add("wood", box(0.16, 1.3, 0.16), "#8a5a34", mat(x, y + 0.65, z, 0, rot));
    b.add("wood", box(1.5, 0.7, 0.12), "#d9a866", mat(x, y + 1.4, z, 0, rot));
  };

  const place = (id: string) => PLACES.find((p) => p.id === id)!;
  const village = (id: string, spots: [number, number, number, number, number, number, string, string][]) => {
    const p = place(id);
    const b = new Bucket();
    for (const [dx, dz, w, d, floors, rot, wall, roof] of spots) house(b, p.x + dx, p.z + dz, rot, w, d, floors, wall, roof);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.35;
      lantern(b, p.x + Math.cos(a) * 10, p.z + Math.sin(a) * 10);
    }
    group.add(b.build(materials));
  };

  // Kirschhain: gemütliches Startdorf
  village("kirschhain", [
    [-18, -10, 6.5, 5, 1, 0.5, "#fff3dc", "#e8603c"],
    [17, -13, 8, 5.5, 1, -0.5, "#ffffff", "#e23b4e"], // Heilhaus
    [-22, 12, 5.5, 4.5, 1, 1.9, "#e8f6ff", "#3b86d6"],
    [20, 13, 6, 5, 2, -2.1, "#ffe9c7", "#4aa85a"],
    [-2, -25, 7, 5, 2, 0.05, "#fde0e0", "#7a5bc8"],
    [-12, 27, 5, 4.2, 1, 2.8, "#fff3dc", "#f09a2e"],
  ]);
  {
    const b = new Bucket();
    const p = place("kirschhain");
    torii(b, p.x - 16, p.z - 38, 0.55);
    sign(b, p.x + 4, p.z + 14, -0.3);
    // Brunnen
    const y = heightAt(p.x + 7, p.z - 2);
    b.add("brick", cyl(1.6, 1.8, 0.8, 20), "#c9c3bb", mat(p.x + 7, y + 0.4, p.z - 2));
    b.add("glow", cyl(1.35, 1.35, 0.1, 20), "#59c8ff", mat(p.x + 7, y + 0.78, p.z - 2));
    for (const s of [-1, 1]) b.add("wood", box(0.18, 2.2, 0.18), "#7c4a2c", mat(p.x + 7 + s * 1.35, y + 1.5, p.z - 2));
    b.add("roof", new THREE.ConeGeometry(2.1, 1, 4), "#e8603c", mat(p.x + 7, y + 3, p.z - 2, 0, Math.PI / 4));
    colliders.push({ x: p.x + 7, z: p.z - 2, r: 1.8 });
    // Heilhaus-Zeichen
    const hx = p.x + 17, hz = p.z - 13;
    const front = mat(hx, heightAt(hx, hz), hz, 0, -0.5).multiply(mat(0, 3.75, 3.75));
    b.add("glow", box(1.1, 0.34, 0.14), "#ff3458", front.clone());
    b.add("glow", box(0.34, 1.1, 0.14), "#ff3458", front.clone());
    // Zäune
    for (let i = 0; i < 40; i++) {
      const a = 0.9 + i * 0.038, r = p.r - 2;
      const x = p.x + Math.cos(a) * r, z = p.z - Math.sin(a) * r;
      b.add("wood", box(0.18, 0.9, 0.18), "#f1e6d0", mat(x, heightAt(x, z) + 0.45, z, 0, a));
      b.add("wood", box(0.08, 0.12, r * 0.04), "#f1e6d0", mat(x, heightAt(x, z) + 0.65, z, 0, a));
    }
    group.add(b.build(materials));
  }

  // Azurhafen: Hafenstadt
  {
    const walls = ["#ffffff", "#ffe3b3", "#ffd1d1", "#cfeaff", "#e6ffd9", "#f3dcff"];
    const roofs = ["#e8603c", "#2f7fd6", "#d33b57", "#2b9c8a", "#f2a12c", "#5a4fbf"];
    const spots: [number, number, number, number, number, number, string, string][] = [];
    for (const [dx, dz, floors] of [[-34, -22, 2], [-16, -30, 3], [6, -34, 2], [28, -24, 2], [40, -2, 3], [-42, 0, 1], [-20, -6, 2], [20, -4, 2], [-34, 22, 2], [36, 22, 1], [-10, -48, 1], [18, -48, 1], [-24, 34, 1]] as const) {
      spots.push([dx, dz, 6 + rnd() * 2, 5 + rnd(), floors, Math.atan2(-dx, -dz) + (rnd() - 0.5) * 0.3, walls[Math.floor(rnd() * 6)], roofs[Math.floor(rnd() * 6)]]);
    }
    village("azurhafen", spots);
    const p = place("azurhafen");
    const b = new Bucket();
    for (const [dx, len] of [[-14, 42], [14, 50]]) {
      const z0 = p.z + 36;
      decks.push({ x: p.x + dx, z: z0 + len / 2, angle: 0, length: len, width: 4.2, y: 1.7, arch: 0 });
    }
    // Uhrturm
    const ty = heightAt(p.x, p.z + 6);
    b.add("brick", box(5, 12, 5), "#f0d6b0", mat(p.x, ty + 6, p.z + 6));
    b.add("plaster", box(5.6, 3, 5.6), "#fff6e6", mat(p.x, ty + 13.4, p.z + 6));
    b.add("roof", new THREE.ConeGeometry(5, 5, 4), "#2b6fb8", mat(p.x, ty + 17.4, p.z + 6, 0, Math.PI / 4));
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      b.add("glow", cyl(1.05, 1.05, 0.12, 24), "#fff2b8", mat(p.x + Math.sin(a) * 2.85, ty + 13.4, p.z + 6 + Math.cos(a) * 2.85, Math.PI / 2, a));
      b.add("plain", box(0.1, 0.8, 0.06), "#222233", mat(p.x + Math.sin(a) * 2.95, ty + 13.75, p.z + 6 + Math.cos(a) * 2.95, 0, a));
    }
    colliders.push({ x: p.x, z: p.z + 6, r: 3.4 });
    // Boote
    for (const [bx, bz, c] of [[-24, 62, "#e8503c"], [2, 74, "#2f7fd6"], [27, 66, "#f2b32c"]] as const) {
      const base = mat(p.x + bx, 0.25, p.z + bz, 0, rnd() * 3);
      const hull = new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
      b.add("wood", hull, c, base.clone().multiply(mat(0, 0.5, 0, 0, 0, 0, 1.7, 1.1, 3.8)));
      b.add("wood", box(3, 0.12, 6), "#d8b080", base.clone().multiply(mat(0, 0.48, 0)));
      b.add("wood", cyl(0.08, 0.1, 5), "#7c4a2c", base.clone().multiply(mat(0, 3, 0)));
      const sail = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(2.4, 0), new THREE.Vector2(0, 3.8)]);
      b.add("plain", new THREE.ExtrudeGeometry(sail, { depth: 0.04, bevelEnabled: false }), "#fffaf0", base.clone().multiply(mat(0, 1.3, -0.1, 0, Math.PI / 2)));
    }
    group.add(b.build(materials));
  }

  village("tannfels", [
    [-13, -8, 6, 5, 1, 0.8, "#e9d9c2", "#5b6fa8"],
    [13, -10, 6.5, 5, 2, -0.7, "#f4ead8", "#a84a3a"],
    [-14, 12, 5, 4.5, 1, 2.2, "#ded0ba", "#4d7d5a"],
    [13, 12, 5.5, 4.5, 1, -2.3, "#efe2cc", "#8a5aa0"],
  ]);
  village("oase", [
    [-12, -7, 6, 5, 1, 0.9, "#f7d9a8", "#2ba39a"],
    [8, -14, 5.5, 4.5, 1, -0.2, "#ffe7bd", "#d9663a"],
    [-10, 12, 5, 4.5, 2, 2.3, "#f2cf9a", "#3f78c4"],
  ]);

  // Leuchtturm
  const beacon = new THREE.Group();
  {
    const p = place("leuchtturm");
    const y = heightAt(p.x, p.z);
    const b = new Bucket();
    b.add("brick", cyl(4.6, 5.2, 1.6, 24), "#c8c0b8", mat(p.x, y + 0.6, p.z));
    for (let i = 0; i < 6; i++) {
      const r0 = 3.5 - i * 0.27, r1 = 3.5 - (i + 1) * 0.27;
      b.add("plaster", cyl(r1, r0, 3.2, 32), i % 2 ? "#ffffff" : "#e63b3b", mat(p.x, y + 2.9 + i * 3.2, p.z));
    }
    const top = y + 20.6;
    b.add("plain", cyl(2.8, 2.8, 0.35, 24), "#33363f", mat(p.x, top, p.z));
    b.add("plain", new THREE.TorusGeometry(2.6, 0.08, 6, 32), "#33363f", mat(p.x, top + 1, p.z, Math.PI / 2));
    b.add("glow", cyl(1.45, 1.45, 2, 16), "#fff0a8", mat(p.x, top + 1.2, p.z));
    b.add("roof", new THREE.ConeGeometry(2.2, 1.9, 24), "#e63b3b", mat(p.x, top + 3.15, p.z));
    b.add("wood", box(1.2, 2.2, 0.3), "#6d3f28", mat(p.x, y + 2.4, p.z + 3.55));
    colliders.push({ x: p.x, z: p.z, r: 5 });
    house(b, p.x + 11, p.z - 5, -0.9, 5.5, 4.5, 1, "#ffffff", "#e63b3b");
    group.add(b.build(materials));

    const beamMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    beamMat.colorNode = color("#fff1b0");
    beamMat.opacityNode = float(1).sub(uv().y).oneMinus().pow(2).mul(env.night.mul(0.28).add(env.rain.mul(0.06)));
    for (const s of [0, Math.PI]) {
      const cone = new THREE.ConeGeometry(5, 45, 24, 1, true).translate(0, -22.5, 0).rotateZ(Math.PI / 2);
      const m = new THREE.Mesh(cone, beamMat);
      m.rotation.y = s;
      beacon.add(m);
    }
    beacon.position.set(p.x, top + 1.2, p.z);
    group.add(beacon);
  }

  // Brücken und Stege
  {
    const b = new Bucket();
    for (const br of findBridges()) decks.push({ x: br.x, z: br.z, angle: br.angle, length: br.length, width: 3.6, y: 1.9, arch: 0.9 });
    for (const d of decks) {
      const n = Math.ceil(d.length / 0.8);
      for (let i = 0; i <= n; i++) {
        const t = i / n - 0.5;
        const y = deckHeight(d, t);
        const x = d.x + Math.sin(d.angle) * t * d.length, z = d.z + Math.cos(d.angle) * t * d.length;
        b.add("wood", box(d.width, 0.18, 0.74), d.arch ? "#d4593c" : "#c99a64", mat(x, y - 0.1, z, 0, d.angle));
        if (i % 4 === 0)
          for (const s of [-1, 1]) {
            const px = x + Math.cos(d.angle) * s * (d.width / 2), pz = z - Math.sin(d.angle) * s * (d.width / 2);
            b.add("wood", cyl(0.13, 0.13, 1.1, 8), d.arch ? "#b83b2a" : "#7c5434", mat(px, y + 0.45, pz));
            b.add("wood", cyl(0.16, 0.19, 5, 8), "#6a452c", mat(px, y - 2.6, pz));
            if (d.arch) b.add("wood", box(0.1, 0.14, 3.3), "#d4593c", mat(px, y + 0.95, pz, 0, d.angle));
          }
      }
    }
    group.add(b.build(materials));
  }

  return {
    group,
    colliders,
    decks,
    update(t: number) {
      beacon.rotation.y = t * 0.7;
      beacon.visible = env.night.value > 0.15 || env.rain.value > 0.3;
    },
  };
}

export function deckHeight(d: Deck, t: number): number {
  return d.y + Math.cos(t * Math.PI) * d.arch;
}

/** Begehbare Höhe auf Brücken/Stegen, sonst null. */
export function deckAt(decks: Deck[], x: number, z: number): number | null {
  for (const d of decks) {
    const dx = x - d.x, dz = z - d.z;
    const along = dx * Math.sin(d.angle) + dz * Math.cos(d.angle);
    const across = dx * Math.cos(d.angle) - dz * Math.sin(d.angle);
    if (Math.abs(along) <= d.length / 2 && Math.abs(across) <= d.width / 2 - 0.15) return deckHeight(d, along / d.length);
  }
  return null;
}

export { mix };
