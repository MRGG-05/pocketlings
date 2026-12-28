/** Prozedurale Pocketling-Modelle. Blickrichtung +Z, Füße auf y=0. */
import * as THREE from "three/webgpu";
import { speciesById } from "../data/species";
import { capsule, cone, cylinder, eyes, part, sphere, toon } from "./toon";

export interface CreatureModel {
  root: THREE.Group;
  update(t: number, moving: boolean): void;
}

export function createCreature(id: string): CreatureModel {
  const sp = speciesById(id);
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const wiggle: THREE.Object3D[] = [];
  const feet: THREE.Object3D[] = [];
  const M = sp.main, B = sp.belly, A = sp.accent;
  const ball = (p: [number, number, number], r: number | [number, number, number], c: string, o = true, parent: THREE.Object3D = body) =>
    part(parent, sphere, c, p, typeof r === "number" ? [r, r, r] : r, [0, 0, 0], o);
  const spike = (p: [number, number, number], r: number, h: number, c: string, rot: [number, number, number] = [0, 0, 0], parent: THREE.Object3D = body) =>
    part(parent, cone, c, p, [r, h, r], rot);
  const legs = (x: number, z: number, r: number, c: string, four = true) => {
    for (const sx of [-1, 1]) for (const sz of four ? [-1, 1] : [1]) feet.push(ball([sx * x, r * 0.8, sz * z], [r, r, r * 1.3], c));
  };
  const mouth = (y: number, z: number, w = 0.07) => ball([0, y, z], [w, w * 0.45, 0.03], "#7a2333", false);
  const cheeks = (y: number, z: number, x: number) => {
    for (const s of [-1, 1]) ball([s * x, y, z], [0.075, 0.045, 0.02], "#ff7b9c", false);
  };
  const tailGroup = (p: [number, number, number]) => {
    const g = new THREE.Group();
    g.position.set(...p);
    body.add(g);
    wiggle.push(g);
    return g;
  };

  switch (sp.shape) {
    case "fox": {
      ball([0, 0.52, -0.05], [0.36, 0.34, 0.48], M);
      ball([0, 0.46, 0.18], [0.25, 0.26, 0.24], B, false);
      ball([0, 1.05, 0.22], [0.43, 0.38, 0.39], M);
      ball([0, 0.94, 0.47], [0.2, 0.14, 0.18], B);
      ball([0, 0.99, 0.66], 0.045, "#2a1a22", false);
      for (const s of [-1, 1]) {
        spike([s * 0.27, 1.5, 0.14], 0.17, 0.5, M, [0, 0, -s * 0.35]);
        spike([s * 0.27, 1.47, 0.21], 0.09, 0.3, A, [0.12, 0, -s * 0.35]);
      }
      eyes(body, [0, 1.05, 0.22], 0.4, 0.42, 0.11, "#d9541e");
      mouth(0.87, 0.64, 0.05);
      cheeks(0.93, 0.57, 0.26);
      const tail = tailGroup([0, 0.6, -0.45]);
      ball([0, 0.2, -0.22], [0.2, 0.22, 0.36], M, true, tail);
      part(tail, sphere, toon(A, 0.7), [0, 0.5, -0.42], [0.17, 0.26, 0.17], [-0.5, 0, 0]);
      part(tail, cone, toon("#ffd21f", 1), [0, 0.78, -0.56], [0.1, 0.28, 0.1], [-0.5, 0, 0], false);
      legs(0.22, 0.28, 0.13, B);
      break;
    }
    case "otter": {
      ball([0, 0.55, 0], [0.38, 0.45, 0.38], M);
      ball([0, 0.5, 0.17], [0.27, 0.34, 0.24], B, false);
      ball([0, 1.16, 0.06], [0.45, 0.38, 0.4], M);
      ball([0, 1.05, 0.37], [0.22, 0.14, 0.12], B);
      ball([0, 1.11, 0.49], 0.055, "#14284a", false);
      for (const s of [-1, 1]) {
        ball([s * 0.38, 1.44, 0], [0.12, 0.13, 0.07], A);
        ball([s * 0.42, 0.62, 0.12], [0.11, 0.2, 0.11], M);
      }
      eyes(body, [0, 1.16, 0.06], 0.41, 0.45, 0.11, "#1e7ad0");
      mouth(0.98, 0.485, 0.06);
      cheeks(1.04, 0.43, 0.29);
      part(body, cone, A, [0, 1.62, 0], [0.13, 0.3, 0.13]);
      const tail = tailGroup([0, 0.3, -0.3]);
      ball([0, 0, -0.32], [0.18, 0.1, 0.45], A, true, tail);
      legs(0.22, 0.14, 0.14, A, false);
      break;
    }
    case "frog": {
      ball([0, 0.48, 0], [0.52, 0.42, 0.48], M);
      ball([0, 0.4, 0.2], [0.39, 0.3, 0.33], B, false);
      for (const s of [-1, 1]) {
        ball([s * 0.25, 0.9, 0.18], 0.19, M);
        ball([s * 0.55, 0.3, -0.08], [0.18, 0.24, 0.3], M);
      }
      for (const s of [-1, 1]) eyes(body, [s * 0.25, 0.9, 0.18], 0.175, 0, 0.11, "#2f8a3c").slice(1).forEach((e) => body.remove(e));
      mouth(0.55, 0.475, 0.16);
      cheeks(0.6, 0.45, 0.3);
      const bud = tailGroup([0, 0.88, -0.08]);
      part(bud, cylinder, "#3f8f2e", [0, 0.1, 0], [0.04, 0.22, 0.04]);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        ball([Math.cos(a) * 0.15, 0.28, Math.sin(a) * 0.15], [0.14, 0.09, 0.14], A, true, bud);
      }
      ball([0, 0.33, 0], 0.09, "#ffd84a", true, bud);
      legs(0.3, 0.32, 0.13, B, false);
      break;
    }
    case "puff": {
      ball([0, 0.68, 0], 0.46, M);
      for (let i = 0; i < 16; i++) {
        const y = 1 - (i / 15) * 1.6, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.4;
        const z = Math.sin(a) * r;
        if (z < 0.55) ball([Math.cos(a) * r * 0.45, 0.68 + y * 0.45, z * 0.45], 0.2, i % 2 ? M : B);
      }
      ball([0, 0.62, 0.3], [0.31, 0.29, 0.2], B, false);
      eyes(body, [0, 0.62, 0.3], 0.21, 0.65, 0.095, sp.type === "Elektro" ? "#c98a00" : "#2b7fd0");
      mouth(0.52, 0.52, 0.06);
      cheeks(0.57, 0.48, 0.23);
      for (const s of [-1, 1]) {
        spike([s * 0.3, 1.25, 0], 0.09, 0.45, A, [0, 0, -s * 0.6]);
        ball([s * 0.43, 1.45, 0], 0.09, sp.type === "Elektro" ? "#ffd21f" : "#aee6ff");
      }
      legs(0.2, 0.18, 0.12, A);
      break;
    }
    case "bird": {
      ball([0, 0.7, 0], [0.42, 0.44, 0.4], M);
      ball([0, 0.6, 0.18], [0.31, 0.3, 0.26], B, false);
      spike([0, 0.76, 0.46], 0.11, 0.24, A, [Math.PI / 2, 0, 0]);
      eyes(body, [0, 0.72, 0], 0.415, 0.42, 0.1, "#1f6fa8", 0.3);
      cheeks(0.7, 0.37, 0.27);
      for (let i = -1; i <= 1; i++) spike([i * 0.11, 1.18 - Math.abs(i) * 0.05, -0.02], 0.07, 0.3, M, [-0.2, 0, -i * 0.5]);
      for (const s of [-1, 1]) {
        const wing = tailGroup([s * 0.38, 0.75, -0.02]);
        ball([s * 0.2, 0, -0.04], [0.28, 0.07, 0.22], M, true, wing);
        ball([s * 0.4, 0, -0.1], [0.17, 0.05, 0.13], B, true, wing);
      }
      spike([0, 0.6, -0.48], 0.17, 0.4, M, [-1.9, 0, 0]);
      legs(0.15, 0.08, 0.1, A, false);
      break;
    }
    case "bunny": {
      ball([0, 0.45, -0.05], [0.34, 0.34, 0.4], M);
      ball([0, 0.4, 0.17], [0.22, 0.24, 0.2], B, false);
      ball([0, 0.93, 0.14], 0.36, M);
      for (const s of [-1, 1]) {
        const ear = tailGroup([s * 0.18, 1.18, 0.06]);
        ball([0, 0.3, 0], [0.11, 0.38, 0.07], M, true, ear);
        ball([0, 0.3, 0.05], [0.06, 0.27, 0.035], B, false, ear);
        ball([0, 0.66, 0], 0.09, A, true, ear);
      }
      eyes(body, [0, 0.93, 0.14], 0.36, 0.45, 0.1, "#3f7d3a");
      mouth(0.8, 0.49, 0.045);
      cheeks(0.84, 0.45, 0.23);
      for (let i = 0; i < 6; i++) ball([Math.cos(i * 2.1) * 0.22, 0.72, -0.15 + Math.sin(i * 1.7) * 0.2], 0.12, A, false);
      ball([0, 0.48, -0.48], 0.16, B);
      legs(0.22, 0.24, 0.13, B);
      break;
    }
    case "rock": {
      const rockGeo = new THREE.DodecahedronGeometry(1, 0);
      part(body, rockGeo, M, [0, 0.62, 0], [0.55, 0.5, 0.5]);
      part(body, rockGeo, B, [0.3, 1.05, -0.15], [0.24, 0.22, 0.22], [0.5, 0.4, 0]);
      part(body, rockGeo, M, [-0.33, 1.02, -0.1], [0.19, 0.18, 0.18], [0.2, 1, 0.4]);
      for (const s of [-1, 1]) part(body, rockGeo, B, [s * 0.65, 0.5, 0.1], [0.2, 0.24, 0.2], [s, 0.3, 0]);
      spike([0.05, 1.23, 0], 0.13, 0.42, A, [0, 0, -0.2]);
      spike([-0.15, 1.16, 0.05], 0.09, 0.28, A, [0, 0, 0.4]);
      eyes(body, [0, 0.66, 0], 0.48, 0.34, 0.11, "#1f9c92", 0.12);
      mouth(0.47, 0.47, 0.09);
      legs(0.27, 0.2, 0.16, M, false);
      break;
    }
    case "lizard": {
      ball([0, 0.45, -0.1], [0.3, 0.27, 0.5], M);
      ball([0, 0.38, 0.02], [0.23, 0.19, 0.4], B, false);
      ball([0, 0.82, 0.4], [0.35, 0.3, 0.36], M);
      ball([0, 0.74, 0.65], [0.2, 0.13, 0.19], M);
      eyes(body, [0, 0.86, 0.4], 0.32, 0.6, 0.1, A, 0.25);
      mouth(0.68, 0.815, 0.08);
      for (let i = 0; i < 5; i++) spike([0, 1.14 - i * 0.14, 0.28 - i * 0.22], 0.08, 0.3 - i * 0.02, A, [-0.5 - i * 0.12, 0, 0]);
      const tail = tailGroup([0, 0.42, -0.5]);
      for (let i = 0; i < 5; i++) ball([0, i * 0.07, -i * 0.17], 0.17 - i * 0.025, M, true, tail);
      spike([0, 0.45, -0.85], 0.12, 0.3, A, [-0.9, 0, 0], tail);
      legs(0.28, 0.25, 0.13, B);
      break;
    }
    case "turtle": {
      part(body, sphere, A, [0, 0.55, -0.12], [0.55, 0.36, 0.6]);
      ball([0, 0.67, -0.14], [0.49, 0.42, 0.53], M);
      for (const [x, y, z] of [[0, 1.08, -0.15], [0.3, 0.92, -0.3], [-0.3, 0.92, -0.3], [0, 0.88, -0.55], [0.3, 0.9, 0.05], [-0.3, 0.9, 0.05]])
        part(body, cone, toon(A, 0.9), [x, y, z], [0.13, 0.24, 0.13], [(z + 0.14) * 1.6, 0, -x * 1.6]);
      ball([0, 0.7, 0.55], [0.3, 0.28, 0.29], B);
      eyes(body, [0, 0.74, 0.55], 0.27, 0.55, 0.085, "#c43a10", 0.2);
      mouth(0.6, 0.82, 0.08);
      legs(0.42, 0.3, 0.19, B);
      break;
    }
    case "shell": {
      const half = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2);
      part(body, half, M, [0, 0.65, -0.05], [0.56, 0.4, 0.52], [-0.45, 0, 0]);
      part(body, half, M, [0, 0.33, -0.05], [0.56, 0.28, 0.52], [Math.PI, 0, 0]);
      for (let i = -2; i <= 2; i++) ball([i * 0.2, 0.98 - Math.abs(i) * 0.07, -0.25], [0.07, 0.07, 0.16], B);
      ball([0, 0.52, 0.02], [0.36, 0.3, 0.36], B);
      eyes(body, [0, 0.54, 0.02], 0.36, 0.34, 0.095, "#1f9fb8");
      mouth(0.42, 0.39, 0.05);
      cheeks(0.47, 0.36, 0.22);
      ball([0, 0.82, 0.27], 0.1, A);
      legs(0.26, 0.2, 0.11, A, false);
      break;
    }
    case "ghost": {
      ball([0, 0.95, 0], [0.45, 0.47, 0.42], M);
      part(body, cone, M, [0, 0.45, 0], [0.43, 0.7, 0.4], [Math.PI, 0, 0]);
      ball([0, 0.82, 0.22], [0.27, 0.24, 0.22], B, false);
      eyes(body, [0, 0.97, 0], 0.44, 0.38, 0.11, "#8a4fe0");
      mouth(0.78, 0.44, 0.06);
      for (const s of [-1, 1]) {
        const arm = tailGroup([s * 0.42, 0.8, 0]);
        ball([s * 0.14, -0.04, 0.05], [0.18, 0.09, 0.09], M, true, arm);
      }
      const wisp = tailGroup([0, 1.4, 0]);
      part(wisp, cone, toon(A, 0.5), [0.06, 0.12, 0], [0.13, 0.36, 0.13], [0, 0, -0.5]);
      break;
    }
    case "cactus": {
      part(body, capsule, M, [0, 0.72, 0], [0.72, 0.55, 0.68]);
      for (const s of [-1, 1]) {
        const arm = tailGroup([s * 0.36, 0.62, 0]);
        part(arm, capsule, M, [s * 0.14, 0.1, 0], [0.22, 0.2, 0.22], [0, 0, -s * 0.9]);
      }
      for (let i = 0; i < 22; i++) {
        const a = i * 2.4, y = 0.35 + (i % 7) * 0.13;
        if (Math.cos(a) < 0.5) spike([Math.sin(a) * 0.39, y, Math.cos(a) * 0.37], 0.025, 0.14, "#fff7d0", [Math.cos(a) * 1.5, 0, -Math.sin(a) * 1.5]);
      }
      eyes(body, [0, 0.85, 0], 0.355, 0.4, 0.095, "#2a7a40");
      mouth(0.67, 0.365, 0.07);
      cheeks(0.72, 0.33, 0.22);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ball([Math.cos(a) * 0.13, 1.4, Math.sin(a) * 0.13], [0.12, 0.08, 0.12], A);
      }
      ball([0, 1.44, 0], 0.08, "#ffd84a");
      legs(0.2, 0.08, 0.14, M, false);
      break;
    }
  }

  const hover = sp.shape === "ghost" || sp.shape === "bird";
  const phase = Math.random() * 10;
  return {
    root,
    update(t, moving) {
      const k = t * (moving ? 9 : 2.6) + phase;
      body.position.y = (hover ? 0.25 + Math.sin(t * 2.4 + phase) * 0.1 : 0) + (moving ? Math.abs(Math.sin(k)) * 0.13 : 0);
      body.scale.y = 1 + Math.sin(k) * 0.022;
      body.scale.x = body.scale.z = 1 - Math.sin(k) * 0.012;
      wiggle.forEach((w, i) => (w.rotation.z = Math.sin(t * (sp.shape === "bird" ? 11 : 3) + phase) * (sp.shape === "bird" ? 0.45 * (i ? -1 : 1) : 0.14)));
      feet.forEach((f, i) => (f.position.y = f.scale.y * 0.8 + (moving ? Math.max(0, Math.sin(k + (i % 2) * Math.PI)) * 0.12 : 0)));
    },
  };
}
