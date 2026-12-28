/* eslint-disable @typescript-eslint/no-explicit-any */
/** Prozedurale Anime-Figuren: Toon-Shading plus Kontur (umgestülpte Hülle). */
import * as THREE from "three/webgpu";
import { normalLocal, positionLocal } from "three/tsl";
import { species } from "./data";

let gradient: THREE.DataTexture | null = null;
function toonGradient() {
  if (!gradient) {
    const d = new Uint8Array([120, 120, 120, 255, 185, 185, 185, 255, 255, 255, 255, 255]);
    gradient = new THREE.DataTexture(d, 3, 1);
    gradient.magFilter = gradient.minFilter = THREE.NearestFilter;
    gradient.needsUpdate = true;
  }
  return gradient;
}

const toonCache = new Map<string, THREE.MeshToonNodeMaterial>();
export function toon(color: string, emissive = 0): THREE.MeshToonNodeMaterial {
  const key = `${color}|${emissive}`;
  let m = toonCache.get(key);
  if (!m) {
    m = new THREE.MeshToonNodeMaterial({ color, gradientMap: toonGradient() });
    if (emissive) {
      m.emissive = new THREE.Color(color);
      m.emissiveIntensity = emissive;
    }
    toonCache.set(key, m);
  }
  return m;
}

const outlineCache = new Map<number, THREE.MeshBasicNodeMaterial>();
function outlineMaterial(thickness: number) {
  const key = Math.round(thickness * 1000);
  let m = outlineCache.get(key);
  if (!m) {
    m = new THREE.MeshBasicNodeMaterial({ color: 0x1a1020, side: THREE.BackSide });
    m.positionNode = (positionLocal as any).add((normalLocal as any).mul(thickness));
    outlineCache.set(key, m);
  }
  return m;
}

const sphere = new THREE.SphereGeometry(1, 24, 18);
const coneGeo = new THREE.ConeGeometry(1, 2, 18);
const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 16);
const capsule = new THREE.CapsuleGeometry(0.5, 1, 6, 16);

type V = [number, number, number];
function part(parent: THREE.Object3D, geo: THREE.BufferGeometry, color: string, p: V, s: V, r: V = [0, 0, 0], outline = 0.02, emissive = 0) {
  const mesh = new THREE.Mesh(geo, toon(color, emissive));
  mesh.position.set(...p);
  mesh.scale.set(...s);
  mesh.rotation.set(...r);
  mesh.castShadow = true;
  if (outline) {
    // Kontur in Objektraum: Dicke auf die Skalierung umrechnen
    const hull = new THREE.Mesh(geo, outlineMaterial(outline / ((s[0] + s[1] + s[2]) / 3)));
    mesh.add(hull);
  }
  parent.add(mesh);
  return mesh;
}

function eyes(head: THREE.Object3D, y: number, z: number, spread: number, size: number) {
  for (const side of [-1, 1]) {
    const x = side * spread;
    const tilt: V = [0, side * 0.3, 0];
    part(head, sphere, "#ffffff", [x, y, z], [size, size * 1.25, size * 0.5], tilt, 0.012);
    part(head, sphere, "#3b2a6b", [x * 0.97, y - size * 0.1, z + size * 0.34], [size * 0.66, size * 0.88, size * 0.3], tilt, 0);
    part(head, sphere, "#100820", [x * 0.97, y - size * 0.15, z + size * 0.55], [size * 0.38, size * 0.55, size * 0.18], tilt, 0);
    part(head, sphere, "#ffffff", [x * 0.97 + size * 0.2, y + size * 0.3, z + size * 0.72], [size * 0.2, size * 0.24, size * 0.08], tilt, 0, 0.6);
  }
}

export interface Model {
  root: THREE.Group;
  animate(t: number, moving: boolean): void;
}

export function createPocketling(id: number): Model {
  const { look, type } = species(id);
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const k = look.size;
  body.scale.setScalar(k);
  const legs: THREE.Object3D[] = [];
  const glow = type === "Licht" ? 0.35 : 0;

  const quad = look.shape === "vierbein";
  const up = look.shape === "aufrecht";
  const torso: V = quad ? [0.42, 0.4, 0.6] : up ? [0.4, 0.5, 0.38] : [0.52, 0.48, 0.5];
  const by = quad ? 0.66 : up ? 0.66 : 0.55;
  part(body, sphere, look.body, [0, by, 0], torso, [0, 0, 0], 0.022, glow);
  part(body, sphere, look.belly, [0, by - 0.07, torso[2] * 0.45], [torso[0] * 0.72, torso[1] * 0.72, torso[2] * 0.62], [0, 0, 0], 0, glow);

  const head = new THREE.Group();
  head.position.set(0, quad ? 1.12 : up ? 1.32 : 0.62, quad ? 0.55 : up ? 0.05 : 0.06);
  body.add(head);
  if (look.shape !== "rund") part(head, sphere, look.body, [0, 0, 0], [0.42, 0.38, 0.38], [0, 0, 0], 0.022, glow);
  const fz = look.shape === "rund" ? 0.45 : 0.33;
  eyes(head, 0.05, fz, 0.17, 0.105);
  part(head, sphere, "#4a1830", [0, -0.14, fz + 0.04], [0.06, 0.035, 0.03], [0, 0, 0], 0);
  for (const side of [-1, 1]) part(head, sphere, "#ff7d95", [side * 0.29, -0.09, fz - 0.05], [0.07, 0.042, 0.03], [0, side * 0.5, 0], 0);

  const top = look.shape === "rund" ? 0.38 : 0.3;
  for (const side of [-1, 1]) {
    const x = side * 0.27;
    switch (look.ears) {
      case "spitz": part(head, coneGeo, look.body, [x, top + 0.08, 0], [0.13, 0.19, 0.09], [0, 0, -side * 0.35]); part(head, coneGeo, look.accent, [x * 1.06, top + 0.23, 0], [0.065, 0.075, 0.05], [0, 0, -side * 0.35], 0.012); break;
      case "lang": part(head, sphere, look.body, [x * 1.1, top + 0.27, -0.03], [0.09, 0.36, 0.06], [0, 0, -side * 0.3]); part(head, sphere, look.accent, [x * 1.43, top + 0.55, -0.03], [0.075, 0.11, 0.065], [0, 0, -side * 0.3], 0.012); break;
      case "rund": part(head, sphere, look.body, [x * 1.15, top, 0], [0.17, 0.17, 0.08]); part(head, sphere, look.accent, [x * 1.15, top, 0.05], [0.09, 0.09, 0.05], [0, 0, 0], 0); break;
      case "flosse": part(head, coneGeo, look.accent, [side * 0.46, 0.08, -0.04], [0.19, 0.17, 0.035], [0, 0, -side * 1.3]); break;
      case "blatt": part(head, sphere, look.accent, [x * 0.8, top + 0.14, 0], [0.11, 0.25, 0.035], [0.2, 0, -side * 0.65]); break;
      case "horn": part(head, coneGeo, "#fff1cf", [x, top + 0.06, 0.04], [0.08, 0.16, 0.08], [0.25, 0, -side * 0.45]); break;
      case "fluegel": part(head, sphere, look.accent, [side * 0.55, 0.12, -0.12], [0.26, 0.13, 0.04], [0, side * 0.35, side * 0.55], 0.018, glow); part(head, sphere, look.belly, [side * 0.6, -0.02, -0.12], [0.19, 0.09, 0.035], [0, side * 0.35, side * 0.2], 0.012, glow); break;
      case "kristall": part(head, new THREE.OctahedronGeometry(1), look.accent, [x, top + 0.14, 0], [0.09, 0.22, 0.09], [0, 0, -side * 0.4], 0.012, 0.3); break;
    }
  }
  if (look.halo) part(head, new THREE.TorusGeometry(0.3, 0.03, 10, 32), look.accent, [0, top + 0.35, 0], [1, 1, 1], [Math.PI / 2.2, 0, 0], 0, 1.6);

  const tail = new THREE.Group();
  tail.position.set(0, by, -torso[2] * 0.85);
  body.add(tail);
  switch (look.tail) {
    case "flamme":
      part(tail, capsule, look.body, [0, 0.08, -0.18], [0.17, 0.2, 0.17], [-1.1, 0, 0]);
      part(tail, coneGeo, "#ff5a1f", [0, 0.38, -0.36], [0.17, 0.22, 0.17], [-0.2, 0, 0], 0.012, 1.2);
      part(tail, coneGeo, "#ffd23f", [0, 0.33, -0.33], [0.1, 0.14, 0.1], [-0.2, 0, 0], 0, 2.2);
      break;
    case "fisch":
      part(tail, coneGeo, look.body, [0, 0, -0.2], [0.17, 0.25, 0.15], [-1.57, 0, 0]);
      for (const side of [-1, 1]) part(tail, sphere, look.accent, [side * 0.15, 0.03, -0.47], [0.18, 0.035, 0.11], [0, side * 0.6, 0]);
      break;
    case "blatt":
      part(tail, cylGeo, "#3c7a2a", [0, 0.16, -0.12], [0.035, 0.4, 0.035], [-0.7, 0, 0], 0.012);
      part(tail, sphere, look.accent, [0, 0.42, -0.34], [0.2, 0.28, 0.045], [-0.5, 0, 0]);
      break;
    case "blitz":
      part(tail, new THREE.BoxGeometry(1, 1, 1), look.accent, [0, 0.1, -0.14], [0.06, 0.1, 0.32], [-0.6, 0, 0], 0.012);
      part(tail, new THREE.BoxGeometry(1, 1, 1), look.body, [0, 0.34, -0.21], [0.07, 0.38, 0.12], [0.45, 0, 0]);
      part(tail, new THREE.BoxGeometry(1, 1, 1), look.body, [0, 0.62, -0.42], [0.08, 0.3, 0.26], [-0.55, 0, 0]);
      break;
    case "puschel":
      part(tail, sphere, look.belly, [0, 0.14, -0.18], [0.23, 0.23, 0.23], [0, 0, 0], 0.018, glow);
      part(tail, sphere, look.accent, [0, 0.3, -0.28], [0.12, 0.12, 0.12], [0, 0, 0], 0.012, glow);
      break;
    case "fels":
      part(tail, new THREE.DodecahedronGeometry(1), look.accent, [0, 0.02, -0.15], [0.2, 0.17, 0.2], [0.4, 0.3, 0]);
      for (const side of [-1, 1]) part(body, new THREE.DodecahedronGeometry(1), look.accent, [side * 0.32, by + 0.34, -0.14], [0.17, 0.15, 0.17], [side, 0.4, 0], 0.012);
      break;
  }

  if (quad) {
    for (const [x, z] of [[-0.27, 0.34], [0.27, 0.34], [-0.27, -0.34], [0.27, -0.34]]) {
      const leg = new THREE.Group();
      leg.position.set(x, 0.55, z);
      part(leg, capsule, look.body, [0, -0.28, 0], [0.24, 0.28, 0.24], [0, 0, 0], 0.018, glow);
      body.add(leg);
      legs.push(leg);
    }
  } else {
    for (const side of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.22, 0.28, 0.04);
      part(leg, sphere, look.body, [0, -0.17, 0.08], [0.14, 0.11, 0.2], [0, 0, 0], 0.018, glow);
      body.add(leg);
      legs.push(leg);
      part(body, sphere, look.body, [side * (torso[0] + 0.02), by, 0.14], [0.1, 0.2, 0.11], [0.2, 0, side * 0.7], 0.018, glow);
    }
  }

  const phase = Math.random() * 6;
  return {
    root,
    animate(t, moving) {
      const a = t + phase;
      body.position.y = moving ? Math.abs(Math.sin(a * 8)) * 0.12 * k : 0;
      body.scale.set(k, k * (1 + Math.sin(a * 2.6) * 0.022), k);
      head.rotation.z = Math.sin(a * 1.3) * 0.06;
      tail.rotation.y = Math.sin(a * 3.2) * 0.3;
      legs.forEach((l, i) => (l.rotation.x = moving ? Math.sin(a * 9 + (i === 1 || i === 2 ? Math.PI : 0)) * 0.6 : 0));
    },
  };
}

export interface Outfit {
  shirt: string;
  pants: string;
  hair: string;
  cap: string;
}
export const PLAYER_OUTFIT: Outfit = { shirt: "#e8384f", pants: "#2b4c8c", hair: "#3a2418", cap: "#ff4d4d" };

/** Trainer, ca. 1,6 m groß. */
export function createTrainer(o: Outfit = PLAYER_OUTFIT): Model {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const skin = "#ffd3ad";
  const legs: THREE.Group[] = [];
  const arms: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.13, 0.66, 0);
    part(leg, capsule, o.pants, [0, -0.27, 0], [0.19, 0.29, 0.19], [0, 0, 0], 0.016);
    part(leg, sphere, "#ffffff", [0, -0.58, 0.06], [0.12, 0.09, 0.18], [0, 0, 0], 0.016);
    body.add(leg);
    legs.push(leg);
    const arm = new THREE.Group();
    arm.position.set(side * 0.29, 1.1, 0);
    part(arm, capsule, o.shirt, [side * 0.04, -0.1, 0], [0.15, 0.12, 0.15], [0, 0, side * 0.3], 0.014);
    part(arm, capsule, skin, [side * 0.1, -0.33, 0], [0.11, 0.13, 0.11], [0, 0, side * 0.2], 0.012);
    part(arm, sphere, skin, [side * 0.14, -0.5, 0], [0.072, 0.08, 0.065], [0, 0, 0], 0.012);
    body.add(arm);
    arms.push(arm);
  }
  part(body, capsule, o.shirt, [0, 0.9, 0], [0.46, 0.27, 0.32], [0, 0, 0], 0.018);
  part(body, cylGeo, "#fff3e0", [0, 0.67, 0], [0.205, 0.07, 0.145], [0, 0, 0], 0.012);
  part(body, sphere, "#f4a62a", [0, 0.94, -0.22], [0.22, 0.25, 0.14], [0, 0, 0], 0.018);
  const head = new THREE.Group();
  head.position.set(0, 1.44, 0);
  body.add(head);
  part(head, sphere, skin, [0, 0, 0], [0.25, 0.26, 0.24], [0, 0, 0], 0.018);
  eyes(head, -0.01, 0.2, 0.09, 0.052);
  part(head, sphere, "#a83a4a", [0, -0.13, 0.215], [0.035, 0.014, 0.012], [0, 0, 0], 0);
  part(head, sphere, o.hair, [0, 0.04, -0.06], [0.29, 0.27, 0.26], [0, 0, 0], 0.018);
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * 0.55 + (i / 6) * Math.PI * 0.9;
    part(head, coneGeo, o.hair, [Math.sin(a) * 0.23, -0.04, Math.cos(a) * 0.23 - 0.02], [0.08, 0.13, 0.08], [Math.PI + Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5], 0.012);
  }
  for (const x of [-0.11, 0, 0.11]) part(head, coneGeo, o.hair, [x, 0.12, 0.2], [0.065, 0.09, 0.04], [Math.PI - 0.3, 0, x * 2], 0.01);
  part(head, new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), o.cap, [0, 0.11, -0.02], [0.285, 0.21, 0.29], [-0.08, 0, 0], 0.016);
  part(head, sphere, o.cap, [0, 0.13, 0.27], [0.17, 0.025, 0.14], [0.1, 0, 0], 0.012);
  part(head, sphere, "#ffffff", [0, 0.22, 0.23], [0.06, 0.06, 0.03], [-0.4, 0, 0], 0);

  return {
    root,
    animate(t, moving) {
      const swing = moving ? Math.sin(t * 10) * 0.7 : Math.sin(t * 1.8) * 0.04;
      legs[0].rotation.x = moving ? swing : 0;
      legs[1].rotation.x = moving ? -swing : 0;
      arms[0].rotation.x = -swing * 0.8;
      arms[1].rotation.x = swing * 0.8;
      body.position.y = moving ? Math.abs(Math.cos(t * 10)) * 0.06 : Math.sin(t * 2) * 0.008;
    },
  };
}
