// @ts-nocheck
// Procedural anime-style (toon shaded + outlined) models for Pocketlings, trainers and the Pocketball.
import * as THREE from 'three/webgpu';
import { positionLocal, normalLocal } from 'three/tsl';
import { SPECIES } from './data';

const grad = (() => {
  const d = new Uint8Array([95, 95, 110, 255, 170, 170, 180, 255, 232, 232, 232, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 4, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
})();
const outlineMat = new THREE.MeshBasicNodeMaterial({ color: 0x1b1226, side: THREE.BackSide });
outlineMat.positionNode = positionLocal.add(normalLocal.mul(0.045));
const white = new THREE.MeshBasicNodeMaterial({ color: 0xffffff });
const black = new THREE.MeshBasicNodeMaterial({ color: 0x120c18 });

const SPH = new THREE.SphereGeometry(1, 24, 16);
const CONE = new THREE.ConeGeometry(1, 1, 14);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 14);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const dark = (c: number, k = 0.55) => new THREE.Color(c).multiplyScalar(k);

export interface Model {
  group: THREE.Group; mats: THREE.MeshToonNodeMaterial[]; height: number;
  update(dt: number, moving?: number): void; flash(color: number, amt: number): void; parts: Record<string, THREE.Object3D>;
}

function mk(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, sx: number, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0, outline = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz); m.castShadow = true;
  if (outline) m.add(new THREE.Mesh(geo, outlineMat));
  parent.add(m);
  return m;
}
function eyes(p: THREE.Object3D, y: number, z: number, sep: number, r: number) {
  for (const s of [-1, 1]) {
    mk(p, SPH, white, s * sep, y, z, r, r * 1.15, r * 0.5, 0, 0, 0, false);
    mk(p, SPH, black, s * sep, y - r * 0.05, z + r * 0.18, r * 0.72, r * 0.92, r * 0.4, 0, 0, 0, false);
    mk(p, SPH, white, s * sep + r * 0.22, y + r * 0.3, z + r * 0.34, r * 0.24, r * 0.24, r * 0.2, 0, 0, 0, false);
  }
}

export function makeCreature(spId: string): Model {
  const L = SPECIES[spId].look;
  const g = new THREE.Group(), body = new THREE.Group();
  g.add(body);
  const mats: THREE.MeshToonNodeMaterial[] = [];
  const M = (c: THREE.ColorRepresentation) => {
    const m = new THREE.MeshToonNodeMaterial({ color: c, gradientMap: grad });
    if (L.glow) { m.emissive = new THREE.Color(L.glow); m.emissiveIntensity = 0.45; }
    mats.push(m); return m;
  };
  const m1 = M(L.c1), m2 = M(L.c2), m3 = M(L.c3 ?? dark(L.c1));
  const fire = new THREE.MeshBasicNodeMaterial({ color: 0xff8a2a }), fire2 = new THREE.MeshBasicNodeMaterial({ color: 0xffe36a });
  const parts: Record<string, THREE.Object3D> = {};
  let headY = 1, headZ = 0, headR = 0.4, topY = 1.2;
  switch (L.arch) {
    case 'blob': {
      parts.bodyM = mk(body, SPH, m1, 0, 0.5, 0, 0.5, 0.46, 0.48);
      mk(body, SPH, m2, 0, 0.4, 0.2, 0.34, 0.3, 0.3, 0, 0, 0, false);
      mk(body, SPH, m3, -0.22, 0.07, 0.12, 0.14, 0.09, 0.2); mk(body, SPH, m3, 0.22, 0.07, 0.12, 0.14, 0.09, 0.2);
      mk(body, SPH, m1, -0.5, 0.42, 0.05, 0.12, 0.17, 0.12); mk(body, SPH, m1, 0.5, 0.42, 0.05, 0.12, 0.17, 0.12);
      eyes(body, 0.6, 0.4, 0.17, 0.095);
      headY = 0.5; headZ = 0; headR = 0.48; topY = 0.97;
      break;
    }
    case 'quad': {
      parts.bodyM = mk(body, SPH, m1, 0, 0.58, -0.05, 0.36, 0.34, 0.58);
      mk(body, SPH, m2, 0, 0.5, 0.05, 0.3, 0.22, 0.42, 0, 0, 0, false);
      for (const [x, z] of [[-0.2, 0.3], [0.2, 0.3], [-0.2, -0.38], [0.2, -0.38]]) mk(body, CYL, m3, x, 0.2, z, 0.09, 0.2, 0.09);
      parts.head = mk(body, SPH, m1, 0, 0.88, 0.5, 0.31, 0.29, 0.3);
      mk(body, SPH, m2, 0, 0.8, 0.74, 0.14, 0.1, 0.12, 0, 0, 0, false);
      mk(body, SPH, black, 0, 0.84, 0.84, 0.035, 0.03, 0.03, 0, 0, 0, false);
      const hg = new THREE.Group(); hg.position.set(0, 0.92, 0.58); body.add(hg);
      eyes(hg, 0.04, 0.2, 0.13, 0.08);
      headY = 0.88; headZ = 0.5; headR = 0.3; topY = 1.18;
      break;
    }
    case 'biped': {
      parts.bodyM = mk(body, SPH, m1, 0, 0.82, 0, 0.36, 0.5, 0.32);
      mk(body, SPH, m2, 0, 0.76, 0.16, 0.24, 0.34, 0.2, 0, 0, 0, false);
      for (const s of [-1, 1]) { mk(body, CYL, m3, s * 0.2, 0.25, 0, 0.11, 0.3, 0.11); mk(body, SPH, m3, s * 0.2, 0.06, 0.07, 0.14, 0.08, 0.2); mk(body, CYL, m1, s * 0.46, 0.85, 0.02, 0.08, 0.28, 0.08, 0, 0, s * 0.4); }
      parts.head = mk(body, SPH, m1, 0, 1.5, 0.02, 0.36, 0.33, 0.33);
      const hg = new THREE.Group(); hg.position.set(0, 1.52, 0.2); body.add(hg);
      eyes(hg, 0.02, 0.14, 0.14, 0.085);
      headY = 1.5; headZ = 0; headR = 0.34; topY = 1.85;
      break;
    }
    case 'bird': {
      parts.bodyM = mk(body, SPH, m1, 0, 0.62, 0, 0.4, 0.42, 0.4);
      mk(body, SPH, m2, 0, 0.55, 0.18, 0.28, 0.3, 0.2, 0, 0, 0, false);
      parts.head = mk(body, SPH, m1, 0, 1.02, 0.15, 0.27);
      mk(body, CONE, m3, 0, 0.98, 0.45, 0.08, 0.22, 0.08, Math.PI / 2, 0, 0);
      const hg = new THREE.Group(); hg.position.set(0, 1.05, 0.28); body.add(hg);
      eyes(hg, 0.02, 0.06, 0.12, 0.065);
      for (const s of [-1, 1]) { parts['wing' + (s < 0 ? 'L' : 'R')] = mk(body, SPH, m2, s * 0.46, 0.7, -0.02, 0.1, 0.3, 0.26, 0, 0, s * 0.5); mk(body, CYL, m3, s * 0.12, 0.12, 0.05, 0.03, 0.14, 0.03); }
      mk(body, CONE, m2, 0, 0.55, -0.42, 0.14, 0.32, 0.1, -Math.PI / 2.5, 0, 0);
      headY = 1.02; headZ = 0.15; headR = 0.27; topY = 1.3;
      break;
    }
    case 'fish': {
      parts.bodyM = mk(body, SPH, m1, 0, 0.85, 0, 0.3, 0.34, 0.55);
      mk(body, SPH, m2, 0, 0.78, 0.1, 0.24, 0.18, 0.4, 0, 0, 0, false);
      mk(body, SPH, m3, 0, 0.9, -0.1, 0.12, 0.1, 0.22, 0, 0, 0, false);
      parts.tailF = mk(body, CONE, m1, 0, 0.85, -0.78, 0.3, 0.44, 0.06, -Math.PI / 2, 0, 0);
      mk(body, CONE, m2, 0, 1.2, 0.0, 0.07, 0.3, 0.3, 0, 0, 0);
      for (const s of [-1, 1]) mk(body, CONE, m2, s * 0.32, 0.72, 0.1, 0.06, 0.24, 0.16, 0, 0, s * 1.2);
      for (const s of [-1, 1]) { mk(body, SPH, white, s * 0.24, 0.95, 0.38, 0.1, 0.11, 0.07, 0, 0, 0, false); mk(body, SPH, black, s * 0.25, 0.95, 0.44, 0.06, 0.07, 0.05, 0, 0, 0, false); }
      headY = 0.9; headZ = 0.4; headR = 0.3; topY = 1.3;
      break;
    }
  }
  const hp = parts.head ?? body;
  const hz = L.arch === 'blob' ? 0 : 0, hy = L.arch === 'blob' ? headY + 0.28 : L.arch === 'quad' ? 0.88 + 0.26 : L.arch === 'biped' ? 1.5 + 0.28 : L.arch === 'bird' ? 1.02 + 0.22 : 1.2;
  const zc = L.arch === 'quad' ? 0.5 : L.arch === 'bird' ? 0.15 : L.arch === 'fish' ? 0.2 : 0;
  void hp; void hz;
  // ears
  if (L.ears && L.arch !== 'fish') {
    const ey = L.arch === 'blob' ? 0.5 : L.arch === 'quad' ? 0.92 : L.arch === 'biped' ? 1.5 : 1.0;
    const ez = L.arch === 'quad' ? 0.48 : 0;
    const ex = L.arch === 'blob' ? 0.3 : L.arch === 'quad' ? 0.17 : 0.24;
    for (const s of [-1, 1]) {
      if (L.ears === 'round') mk(body, SPH, m1, s * ex, ey + 0.3, ez, 0.11, 0.11, 0.07);
      else if (L.ears === 'long') mk(body, SPH, m1, s * (ex * 0.7), ey + 0.42, ez - 0.05, 0.075, 0.3, 0.06, 0, 0, s * -0.2);
      else if (L.ears === 'point') mk(body, CONE, m1, s * ex, ey + 0.33, ez, 0.12, 0.28, 0.07, 0, 0, s * -0.3);
      else if (L.ears === 'fin') mk(body, SPH, m2, s * (ex + 0.2), ey + 0.05, ez, 0.2, 0.08, 0.1, 0, 0, s * 0.5);
    }
  }
  // tail
  if (L.tail) {
    const ty = L.arch === 'quad' ? 0.62 : L.arch === 'biped' ? 0.6 : 0.4, tz = L.arch === 'quad' ? -0.6 : -0.42;
    parts.tail = new THREE.Group(); parts.tail.position.set(0, ty, tz); body.add(parts.tail);
    if (L.tail === 'puff') mk(parts.tail, SPH, m2, 0, 0.08, -0.12, 0.17, 0.17, 0.17);
    else if (L.tail === 'leaf') mk(parts.tail, SPH, M(0x58c46a), 0, 0.15, -0.2, 0.09, 0.3, 0.2, 0.7, 0, 0);
    else if (L.tail === 'flame') { mk(parts.tail, CONE, fire, 0, 0.3, -0.2, 0.17, 0.5, 0.17, -0.5, 0, 0, false); mk(parts.tail, CONE, fire2, 0, 0.22, -0.2, 0.09, 0.3, 0.09, -0.5, 0, 0, false); }
    else if (L.tail === 'zig') { mk(parts.tail, BOX, m1, 0, 0.12, -0.14, 0.05, 0.3, 0.07, 0.4, 0, 0.3); mk(parts.tail, BOX, m1, 0.1, 0.36, -0.28, 0.05, 0.3, 0.07, 0.4, 0, -0.5); mk(parts.tail, CONE, m1, 0.04, 0.58, -0.4, 0.14, 0.2, 0.05, 0.3, 0, 0); }
    else if (L.tail === 'fish') mk(parts.tail, CONE, m2, 0, 0.0, -0.22, 0.2, 0.32, 0.05, -Math.PI / 2, 0, 0);
  }
  // crest
  if (L.crest) {
    const cy = hy, cx = 0;
    if (L.crest === 'leaf') { mk(body, SPH, M(0x58c46a), -0.08, cy, zc, 0.07, 0.24, 0.12, 0, 0, 0.5); mk(body, SPH, M(0x7ad66a), 0.08, cy, zc, 0.07, 0.24, 0.12, 0, 0, -0.5); }
    else if (L.crest === 'flower') {
      const pm = M(0xff9ac8);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28; mk(body, SPH, pm, cx + Math.cos(a) * 0.17, cy + 0.12, zc + Math.sin(a) * 0.17, 0.12, 0.05, 0.12); }
      mk(body, SPH, M(0xffe36a), cx, cy + 0.15, zc, 0.09, 0.07, 0.09);
      parts.flowerMats = pm;
    }
    else if (L.crest === 'flame') mk(body, CONE, fire, cx, cy + 0.15, zc, 0.12, 0.4, 0.12, 0, 0, 0, false);
    else if (L.crest === 'horn') { for (const s of [-1, 1]) mk(body, CONE, M(0xf4ead0), s * 0.14, cy + 0.05, zc + 0.05, 0.07, 0.32, 0.07, 0.2, 0, s * -0.35); }
    else if (L.crest === 'spikes') { for (let i = -1; i <= 1; i++) mk(body, CONE, m3, i * 0.2, cy - 0.05 + (i === 0 ? 0.08 : 0), zc - 0.05, 0.08, 0.3 + (i === 0 ? 0.1 : 0), 0.08, 0, 0, i * -0.3); }
  }
  if (L.cheeks) for (const s of [-1, 1]) mk(body, SPH, M(L.cheeks), s * 0.2, L.arch === 'quad' ? 0.82 : 0.5, L.arch === 'quad' ? 0.72 : 0.4, 0.07, 0.07, 0.04, 0, 0, 0, false);
  if (L.shell) { parts.shell = mk(body, SPH, m3, 0, 0.8, -0.2, 0.4, 0.26, 0.44); for (let i = 0; i < 3; i++) mk(body, SPH, m2, (i - 1) * 0.2, 1.0, -0.2, 0.09, 0.05, 0.09, 0, 0, 0, false); topY = Math.max(topY, 1.1); }
  body.scale.setScalar(L.scale);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const t0 = Math.random() * 10;
  let t = t0;
  const model: Model = {
    group: g, mats, height: topY * L.scale, parts,
    update(dt, moving = 0) {
      t += dt;
      const bob = Math.sin(t * (moving ? 9 : 2.2)) * (moving ? 0.05 : 0.018);
      body.position.y = (L.arch === 'fish' || L.arch === 'bird' && moving ? 0.15 : 0) + Math.abs(bob) * (moving ? 1 : 0) + (moving ? 0 : bob * 0.5);
      body.scale.set(L.scale * (1 + Math.sin(t * 2.2) * 0.012), L.scale * (1 - Math.sin(t * 2.2) * 0.02), L.scale);
      if (parts.tail) parts.tail.rotation.y = Math.sin(t * (moving ? 10 : 3)) * 0.3;
      if (parts.wingL) { parts.wingL.rotation.z = -0.5 - Math.sin(t * (moving ? 14 : 2)) * 0.4; parts.wingR.rotation.z = 0.5 + Math.sin(t * (moving ? 14 : 2)) * 0.4; }
      if (parts.tailF) parts.tailF.rotation.y = Math.sin(t * 5) * 0.4;
    },
    flash(color, amt) {
      for (const m of mats) { m.emissive = m.emissive ?? new THREE.Color(); if (amt > 0) { m.emissive.set(color); m.emissiveIntensity = amt; } else { m.emissive.set(L.glow ?? 0x000000); m.emissiveIntensity = L.glow ? 0.45 : 1; } }
    },
  };
  return model;
}

export interface Human { group: THREE.Group; update(dt: number, speed: number): void; }
export function makeHuman(look: { shirt: number; hair: number; skin: number; hat?: number; pants?: number; pack?: number }): Human {
  const g = new THREE.Group();
  const T = (c: number) => { const m = new THREE.MeshToonNodeMaterial({ color: c, gradientMap: grad }); return m; };
  const shirt = T(look.shirt), skin = T(look.skin), hair = T(look.hair), pants = T(look.pants ?? 0x2f3b6a), shoe = T(0x2a2024);
  const legL = new THREE.Group(), legR = new THREE.Group(), armL = new THREE.Group(), armR = new THREE.Group();
  legL.position.set(-0.13, 0.78, 0); legR.position.set(0.13, 0.78, 0); armL.position.set(-0.36, 1.32, 0); armR.position.set(0.36, 1.32, 0);
  for (const l of [legL, legR]) { mk(l, CYL, pants, 0, -0.34, 0, 0.1, 0.38, 0.1); mk(l, SPH, shoe, 0, -0.74, 0.05, 0.12, 0.07, 0.18); g.add(l); }
  for (const a of [armL, armR]) { mk(a, CYL, shirt, 0, -0.22, 0, 0.075, 0.26, 0.075); mk(a, SPH, skin, 0, -0.5, 0, 0.075); g.add(a); }
  mk(g, SPH, shirt, 0, 1.05, 0, 0.3, 0.38, 0.22);
  mk(g, SPH, skin, 0, 1.62, 0, 0.25, 0.26, 0.24);
  mk(g, SPH, hair, 0, 1.7, -0.04, 0.275, 0.24, 0.27);
  mk(g, SPH, T(look.pack ?? 0xe8872f), 0, 1.1, -0.26, 0.2, 0.26, 0.12);
  for (const s of [-1, 1]) { mk(g, SPH, black, s * 0.09, 1.62, 0.21, 0.035, 0.05, 0.02, 0, 0, 0, false); }
  if (look.hat) { const h = T(look.hat); mk(g, SPH, h, 0, 1.74, 0, 0.27, 0.17, 0.27); mk(g, BOX, h, 0, 1.69, 0.24, 0.28, 0.025, 0.2); }
  let t = 0;
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return {
    group: g,
    update(dt, speed) {
      t += dt * (4 + speed * 1.6);
      const k = Math.min(1, speed / 4);
      const sw = Math.sin(t) * 0.7 * k;
      legL.rotation.x = sw; legR.rotation.x = -sw; armL.rotation.x = -sw * 0.8; armR.rotation.x = sw * 0.8;
      g.children[0].position.y = 0.78 + Math.abs(Math.sin(t)) * 0.03 * k;
    },
  };
}

export function makeBall(): THREE.Group {
  const g = new THREE.Group();
  const top = new THREE.MeshToonNodeMaterial({ color: 0xe53b34, gradientMap: grad }), bot = new THREE.MeshToonNodeMaterial({ color: 0xf8f8f8, gradientMap: grad });
  const a = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), top);
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), bot);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 8, 24), black); band.rotation.x = Math.PI / 2;
  const btn = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), new THREE.MeshBasicNodeMaterial({ color: 0xffffff })); btn.position.z = 0.2;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.015, 8, 16), black); ring.position.z = 0.195;
  g.add(a, b, band, btn, ring);
  return g;
}
