/** Anime-Trainer und NPCs. Blickrichtung +Z. */
import * as THREE from "three/webgpu";
import { capsule, cylinder, cone, eyes, part, sphere } from "./toon";

export interface Outfit {
  skin: string; hair: string; jacket: string; pants: string; hat: string | null; accent: string; eye: string; long?: boolean;
}

export const PLAYER_OUTFIT: Outfit = { skin: "#ffd9b8", hair: "#4a2c2a", jacket: "#e8433a", pants: "#2e4a8c", hat: "#ffffff", accent: "#ffd23f", eye: "#2f6fc0" };

export function createCharacter(o: Outfit) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const limb = (x: number, y: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, 0);
    body.add(g);
    return g;
  };
  const legs = [limb(-0.13, 0.72), limb(0.13, 0.72)];
  for (const l of legs) {
    part(l, capsule, o.pants, [0, -0.29, 0], [0.19, 0.3, 0.2]);
    part(l, sphere, o.accent, [0, -0.64, 0.05], [0.12, 0.09, 0.18]);
  }
  part(body, capsule, o.jacket, [0, 1, 0], [0.46, 0.3, 0.32]);
  part(body, cylinder, "#ffffff", [0, 1.27, 0], [0.11, 0.07, 0.11]);
  part(body, sphere, o.accent, [0, 1.04, 0.16], [0.035, 0.2, 0.025], [0, 0, 0], false);
  // Rucksack
  part(body, capsule, "#3fa35a", [0, 1.02, -0.22], [0.34, 0.2, 0.22]);
  const arms = [limb(-0.29, 1.17), limb(0.29, 1.17)];
  arms.forEach((a, i) => {
    part(a, capsule, o.jacket, [0, -0.19, 0], [0.13, 0.19, 0.13]);
    part(a, sphere, o.skin, [0, -0.45, 0], [0.072, 0.08, 0.072]);
    a.rotation.z = i ? 0.14 : -0.14;
  });
  const head: [number, number, number] = [0, 1.64, 0];
  part(body, sphere, o.skin, head, [0.33, 0.33, 0.31]);
  eyes(body, head, 0.318, 0.36, 0.085, o.eye, -0.02);
  part(body, sphere, "#a3404a", [0, 1.5, 0.29], [0.045, 0.018, 0.015], [0, 0, 0], false);
  for (const s of [-1, 1]) part(body, sphere, "#ff9a9a", [s * 0.19, 1.54, 0.25], [0.05, 0.028, 0.01], [0, s * 0.6, 0], false);
  // Haare
  const cap = new THREE.SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.55);
  part(body, cap, o.hair, [0, 1.67, -0.03], [0.36, 0.35, 0.35], [-0.35, 0, 0]);
  for (let i = -2; i <= 2; i++) part(body, cone, o.hair, [i * 0.11, 1.86 - Math.abs(i) * 0.025, 0.24], [0.085, 0.2, 0.05], [Math.PI - 0.25, 0, i * 0.3]);
  for (const s of [-1, 1]) part(body, cone, o.hair, [s * 0.31, 1.58, 0.02], [0.1, 0.34, 0.1], [Math.PI, 0, s * 0.18]);
  if (o.long) part(body, capsule, o.hair, [0, 1.42, -0.22], [0.5, 0.3, 0.2]);
  if (o.hat) {
    part(body, cap, o.hat, [0, 1.77, -0.01], [0.37, 0.27, 0.36], [-0.12, 0, 0]);
    part(body, cylinder, o.jacket, [0, 1.79, 0.31], [0.21, 0.035, 0.18], [0.12, 0, 0]);
    part(body, sphere, o.accent, [0, 1.91, 0.31], [0.07, 0.07, 0.03], [-0.4, 0, 0]);
  }
  let phase = 0;
  return {
    root,
    update(dt: number, speed: number, t: number) {
      phase += dt * (speed > 0.1 ? 3 + speed * 0.9 : 0);
      const amp = Math.min(1, speed / 5);
      const s = Math.sin(phase) * amp * 0.85;
      legs[0].rotation.x = s;
      legs[1].rotation.x = -s;
      arms[0].rotation.x = -s * 0.9;
      arms[1].rotation.x = s * 0.9;
      body.position.y = Math.abs(Math.cos(phase)) * amp * 0.07 + (amp < 0.05 ? Math.sin(t * 2) * 0.01 : 0);
      body.rotation.x = amp * 0.1;
    },
  };
}

/** Weicher Kontaktschatten unter Figuren. */
let blobTex: THREE.CanvasTexture | null = null;
const blobGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
let blobMat: THREE.MeshBasicNodeMaterial | null = null;
export function contactShadow(radius: number): THREE.Mesh {
  if (!blobTex) {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 64;
    const c = cv.getContext("2d")!;
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(0,0,0,0.6)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    blobTex = new THREE.CanvasTexture(cv);
  }
  // Geometrie und Material teilen: wilde Pocketlings spawnen ständig neu
  blobMat ??= new THREE.MeshBasicNodeMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const m = new THREE.Mesh(blobGeo, blobMat);
  m.scale.setScalar(radius);
  m.position.y = 0.06;
  return m;
}
