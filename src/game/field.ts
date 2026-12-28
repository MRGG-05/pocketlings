import * as THREE from "three/webgpu";
import { fbm, mulberry32 } from "./noise";
import { HALF_WORLD, LANDMARKS, sampleTerrain, type TerrainSample } from "./world";

/** True where tall grass grows and wild Pocketlings can appear. */
export function isGrassZone(x: number, z: number, s: TerrainSample): boolean {
  if (s.sea > 0 || s.h < 1.2 || s.w.mud > 0.1) return false;
  if (s.w.meadow + s.w.forest < 0.6) return false;
  for (const l of LANDMARKS) {
    if (l.kind !== "volcano" && Math.hypot(x - l.x, z - l.z) < l.radius + 6) return false;
  }
  return fbm(x * 0.05 + 7, z * 0.05 - 3, 3, 515) > 0.56;
}

/** Instanced grass tufts drawn inside grass zones. */
export function buildGrass(maxCount = 5000): THREE.InstancedMesh {
  const rand = mulberry32(4242);
  const geo = new THREE.ConeGeometry(0.22, 0.9, 4);
  geo.translate(0, 0.45, 0);
  const mesh = new THREE.InstancedMesh(
    geo,
    new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.9 }),
    maxCount,
  );
  mesh.name = "tall-grass";
  mesh.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const c = new THREE.Color();
  let n = 0;
  for (let i = 0; i < maxCount * 6 && n < maxCount; i++) {
    const x = (rand() * 2 - 1) * (HALF_WORLD - 6);
    const z = (rand() * 2 - 1) * (HALF_WORLD - 6);
    const s = sampleTerrain(x, z);
    if (!isGrassZone(x, z, s) || rand() > 0.55) continue;
    const sc = 0.7 + rand() * 0.8;
    dummy.position.set(x, s.h - 0.05, z);
    dummy.rotation.set((rand() - 0.5) * 0.3, rand() * Math.PI * 2, (rand() - 0.5) * 0.3);
    dummy.scale.set(sc, sc * (0.8 + rand() * 0.6), sc);
    dummy.updateMatrix();
    mesh.setMatrixAt(n, dummy.matrix);
    c.setHSL(0.24 + rand() * 0.06, 0.6, 0.3 + rand() * 0.12);
    mesh.setColorAt(n, c);
    n++;
  }
  mesh.count = n;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return mesh;
}

/** The player's trainer avatar. The face points along local +z. */
export function buildTrainer(): THREE.Group {
  const g = new THREE.Group();
  g.name = "trainer";
  const skin = new THREE.MeshStandardMaterial({ color: "#ffd1a6", roughness: 0.6 });
  const shirt = new THREE.MeshStandardMaterial({ color: "#ff5a6e", roughness: 0.6 });
  const pants = new THREE.MeshStandardMaterial({ color: "#2d3d7a", roughness: 0.8 });
  const cap = new THREE.MeshStandardMaterial({ color: "#2b6cff", roughness: 0.5 });
  const eye = new THREE.MeshStandardMaterial({ color: "#1b1b1b", roughness: 0.4 });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.7, 4, 12), shirt);
  body.position.y = 1.25;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 20, 14), skin);
  head.position.y = 2.2;
  const capMesh = new THREE.Mesh(new THREE.SphereGeometry(0.41, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), cap);
  capMesh.position.y = 2.32;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.3), cap);
  visor.position.set(0, 2.3, 0.36);
  const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.7, 10), pants);
  legL.position.set(-0.18, 0.35, 0);
  const legR = legL.clone();
  legR.position.x = 0.18;
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), eye);
  eyeL.position.set(-0.13, 2.18, 0.33);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.13;

  g.add(body, head, capMesh, visor, legL, legR, eyeL, eyeR);
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  return g;
}
