import * as THREE from "three/webgpu";
import { mulberry32 } from "./noise";
import { HALF_WORLD, LANDMARKS, VOLCANO, sampleTerrain } from "./world";

/** Handles that the engine keeps for seasons, night lighting and weather. */
export interface PropHandles {
  group: THREE.Group;
  /** Point lights (lighthouse lantern, volcano glow). */
  lights: THREE.PointLight[];
  /** Emissive materials switched on at night (windows, lantern). */
  nightMaterials: THREE.MeshStandardMaterial[];
  /** Tree canopies with per-instance colour; base colours kept for seasons. */
  canopies: THREE.InstancedMesh;
  canopyBase: Float32Array;
}

const TAU = Math.PI * 2;
const WALLS = ["#fff1d6", "#ffd9a0", "#bfe6ff", "#ffc2c2", "#d7f5c8", "#e9dcff"];
const ROOFS = ["#d64541", "#2f6fbf", "#8e4bc7", "#c8772f"];
const FLOWERS = ["#ff6fa3", "#ffd54a", "#ffffff", "#b48cff", "#ff8a3d"];

function nearLandmark(x: number, z: number, margin: number): boolean {
  return LANDMARKS.some((l) => Math.hypot(x - l.x, z - l.z) < l.radius + margin);
}

/** Builds all instanced vegetation, rocks, villages, lighthouse and volcano glow. */
export function buildProps(seed = 2024): PropHandles {
  const rand = mulberry32(seed);
  const group = new THREE.Group();
  group.name = "props";
  const lights: THREE.PointLight[] = [];
  const nightMaterials: THREE.MeshStandardMaterial[] = [];
  const dummy = new THREE.Object3D();
  const tmp = new THREE.Color();

  // ---- Trees (forest and meadow edges) -------------------------------
  const TREE_MAX = 1600;
  const trunkGeo = new THREE.CylinderGeometry(0.2, 0.3, 1.8, 6);
  trunkGeo.translate(0, 0.9, 0);
  const canopyGeo = new THREE.IcosahedronGeometry(1.5, 1);
  canopyGeo.translate(0, 2.8, 0);
  const trunks = new THREE.InstancedMesh(
    trunkGeo,
    new THREE.MeshStandardMaterial({ color: "#7b4b27", roughness: 0.95 }),
    TREE_MAX,
  );
  const canopies = new THREE.InstancedMesh(
    canopyGeo,
    new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.75, flatShading: true }),
    TREE_MAX,
  );
  const canopyBase = new Float32Array(TREE_MAX * 3);
  trunks.castShadow = true;
  trunks.receiveShadow = true;
  canopies.castShadow = true;
  canopies.receiveShadow = true;
  let treeCount = 0;
  for (let i = 0; i < TREE_MAX * 40 && treeCount < TREE_MAX; i++) {
    const x = (rand() * 2 - 1) * (HALF_WORLD - 4);
    const z = (rand() * 2 - 1) * (HALF_WORLD - 4);
    const s = sampleTerrain(x, z);
    if (
      s.h < 1 ||
      s.h > 36 ||
      s.sea > 0.01 ||
      s.w.mountain > 0.3 ||
      s.w.desert > 0.05 ||
      s.w.volcano > 0.05 ||
      s.w.mud > 0.1 ||
      s.w.canyon > 0.05 ||
      s.w.beach > 0.2
    )
      continue;
    if (nearLandmark(x, z, 10)) continue;
    if (rand() > s.w.forest * 0.92 + s.w.meadow * 0.05) continue;
    const sc = 0.8 + rand() * 0.7;
    dummy.position.set(x, s.h - 0.15, z);
    dummy.rotation.set(0, rand() * TAU, 0);
    dummy.scale.set(sc, sc * (0.9 + rand() * 0.35), sc);
    dummy.updateMatrix();
    trunks.setMatrixAt(treeCount, dummy.matrix);
    canopies.setMatrixAt(treeCount, dummy.matrix);
    tmp.setHSL(0.26 + rand() * 0.06, 0.5 + rand() * 0.15, 0.24 + rand() * 0.12);
    canopies.setColorAt(treeCount, tmp);
    canopyBase[treeCount * 3] = tmp.r;
    canopyBase[treeCount * 3 + 1] = tmp.g;
    canopyBase[treeCount * 3 + 2] = tmp.b;
    treeCount++;
  }
  trunks.count = treeCount;
  canopies.count = treeCount;
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
  group.add(trunks, canopies);

  // ---- Flowers (meadows) ---------------------------------------------
  const FLOWER_MAX = 1400;
  const flowerGeo = new THREE.SphereGeometry(0.22, 6, 4);
  flowerGeo.translate(0, 0.25, 0);
  const flowers = new THREE.InstancedMesh(
    flowerGeo,
    new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.5 }),
    FLOWER_MAX,
  );
  const flowerColors = FLOWERS.map((c) => new THREE.Color(c));
  let flowerCount = 0;
  for (let i = 0; i < FLOWER_MAX * 12 && flowerCount < FLOWER_MAX; i++) {
    const x = (rand() * 2 - 1) * (HALF_WORLD - 4);
    const z = (rand() * 2 - 1) * (HALF_WORLD - 4);
    const s = sampleTerrain(x, z);
    if (s.w.meadow < 0.75 || s.h < 1 || s.h > 16 || s.sea > 0 || s.w.mud > 0.1) continue;
    if (nearLandmark(x, z, 4) || rand() > 0.35) continue;
    const sc = 0.8 + rand() * 0.6;
    dummy.position.set(x, s.h, z);
    dummy.rotation.set(0, rand() * TAU, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    flowers.setMatrixAt(flowerCount, dummy.matrix);
    flowers.setColorAt(flowerCount, flowerColors[Math.floor(rand() * flowerColors.length)]);
    flowerCount++;
  }
  flowers.count = flowerCount;
  flowers.instanceMatrix.needsUpdate = true;
  if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
  group.add(flowers);

  // ---- Rocks (mountains, canyon, desert, beach) ----------------------
  const ROCK_MAX = 320;
  const rocks = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.9, flatShading: true }),
    ROCK_MAX,
  );
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  let rockCount = 0;
  for (let i = 0; i < ROCK_MAX * 30 && rockCount < ROCK_MAX; i++) {
    const x = (rand() * 2 - 1) * (HALF_WORLD - 4);
    const z = (rand() * 2 - 1) * (HALF_WORLD - 4);
    const s = sampleTerrain(x, z);
    if (s.sea > 0 || s.w.mud > 0.2) continue;
    const chance = s.w.mountain * 0.35 + s.w.canyon * 0.5 + s.w.desert * 0.12 + s.w.beach * 0.25 + s.w.meadow * 0.01;
    if (rand() > chance) continue;
    const sc = 0.5 + rand() * 1.8;
    dummy.position.set(x, s.h + sc * 0.1, z);
    dummy.rotation.set(rand() * TAU, rand() * TAU, rand() * TAU);
    dummy.scale.set(sc, sc * (0.6 + rand() * 0.4), sc);
    dummy.updateMatrix();
    rocks.setMatrixAt(rockCount, dummy.matrix);
    if (s.w.canyon > 0.3) tmp.setHSL(0.04, 0.5, 0.45 + rand() * 0.1);
    else if (s.w.desert > 0.3) tmp.setHSL(0.1, 0.4, 0.6 + rand() * 0.1);
    else tmp.setHSL(0.6, 0.05, 0.45 + rand() * 0.18);
    rocks.setColorAt(rockCount, tmp);
    rockCount++;
  }
  rocks.count = rockCount;
  rocks.instanceMatrix.needsUpdate = true;
  if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  group.add(rocks);

  // ---- Cacti (desert) ------------------------------------------------
  const CACTI_MAX = 150;
  const cactusMat = new THREE.MeshStandardMaterial({ color: "#3fa34d", roughness: 0.6 });
  const bodyGeo = new THREE.CylinderGeometry(0.32, 0.38, 2.6, 8);
  bodyGeo.translate(0, 1.3, 0);
  const armGeo = new THREE.CylinderGeometry(0.16, 0.18, 1.1, 6);
  armGeo.rotateZ(Math.PI / 2);
  armGeo.translate(0.55, 1.5, 0);
  const cacti = new THREE.InstancedMesh(bodyGeo, cactusMat, CACTI_MAX);
  const arms = new THREE.InstancedMesh(armGeo, cactusMat, CACTI_MAX * 2);
  cacti.castShadow = true;
  arms.castShadow = true;
  let cactusCount = 0;
  for (let i = 0; i < CACTI_MAX * 30 && cactusCount < CACTI_MAX; i++) {
    const x = (rand() * 2 - 1) * (HALF_WORLD - 4);
    const z = (rand() * 2 - 1) * (HALF_WORLD - 4);
    const s = sampleTerrain(x, z);
    if (s.w.desert < 0.6 || s.h > 12 || nearLandmark(x, z, 6) || rand() > 0.25) continue;
    const sc = 0.8 + rand() * 0.6;
    const yaw = rand() * TAU;
    dummy.position.set(x, s.h - 0.1, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    cacti.setMatrixAt(cactusCount, dummy.matrix);
    arms.setMatrixAt(cactusCount * 2, dummy.matrix);
    dummy.rotation.set(0, yaw + Math.PI, 0);
    dummy.updateMatrix();
    arms.setMatrixAt(cactusCount * 2 + 1, dummy.matrix);
    cactusCount++;
  }
  cacti.count = cactusCount;
  arms.count = cactusCount * 2;
  cacti.instanceMatrix.needsUpdate = true;
  arms.instanceMatrix.needsUpdate = true;
  group.add(cacti, arms);

  // ---- Villages and the city -----------------------------------------
  const houseBody = new THREE.BoxGeometry(3.2, 2.6, 3.2);
  houseBody.translate(0, 1.3, 0);
  const houseRoof = new THREE.ConeGeometry(2.6, 1.9, 4);
  houseRoof.rotateY(Math.PI / 4);
  houseRoof.translate(0, 3.55, 0);
  const doorGeo = new THREE.BoxGeometry(0.7, 1.2, 0.12);
  doorGeo.translate(0, 0.6, 1.62);
  const winGeo = new THREE.BoxGeometry(0.7, 0.6, 0.12);
  winGeo.translate(-0.9, 1.7, 1.62);
  const winGeo2 = winGeo.clone();
  winGeo2.translate(1.8, 0, 0);
  const wallMats = WALLS.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }));
  const roofMats = ROOFS.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 }));
  const doorMat = new THREE.MeshStandardMaterial({ color: "#6b3d20", roughness: 0.7 });
  const windowMat = new THREE.MeshStandardMaterial({
    color: "#9fd8ff",
    emissive: "#ffcf6b",
    emissiveIntensity: 0,
    roughness: 0.3,
  });
  nightMaterials.push(windowMat);

  for (const l of LANDMARKS) {
    if (l.kind !== "village" && l.kind !== "city") continue;
    const count = l.kind === "city" ? 16 : 7;
    for (let i = 0; i < count; i++) {
      const a = rand() * TAU;
      const r = 6 + Math.sqrt(rand()) * (l.radius - 8);
      const x = l.x + Math.cos(a) * r;
      const z = l.z + Math.sin(a) * r;
      const house = new THREE.Group();
      house.position.set(x, l.ground - 0.05, z);
      // Front (door) faces the village centre.
      house.rotation.y = Math.atan2(l.x - x, l.z - z);
      const body = new THREE.Mesh(houseBody, wallMats[Math.floor(rand() * wallMats.length)]);
      const roof = new THREE.Mesh(houseRoof, roofMats[Math.floor(rand() * roofMats.length)]);
      const door = new THREE.Mesh(doorGeo, doorMat);
      const win = new THREE.Mesh(winGeo, windowMat);
      const win2 = new THREE.Mesh(winGeo2, windowMat);
      body.castShadow = true;
      roof.castShadow = true;
      house.add(body, roof, door, win, win2);
      group.add(house);
    }
  }

  // ---- Gull Point lighthouse ----------------------------------------
  const lh = LANDMARKS.find((l) => l.kind === "lighthouse");
  if (lh) {
    const tower = new THREE.Group();
    tower.position.set(lh.x, lh.ground, lh.z);
    const white = new THREE.MeshStandardMaterial({ color: "#f5f7fa", roughness: 0.55 });
    const red = new THREE.MeshStandardMaterial({ color: "#e2473f", roughness: 0.55 });
    const dark = new THREE.MeshStandardMaterial({ color: "#4a5560", roughness: 0.6 });
    const glass = new THREE.MeshStandardMaterial({
      color: "#fff3c4",
      emissive: "#ffd27a",
      emissiveIntensity: 0.2,
      roughness: 0.2,
    });
    nightMaterials.push(glass);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.0, 15, 24), white);
    shaft.position.y = 7.5;
    const band1 = new THREE.Mesh(new THREE.CylinderGeometry(1.86, 1.94, 2.2, 24), red);
    band1.position.y = 3.5;
    const band2 = new THREE.Mesh(new THREE.CylinderGeometry(1.64, 1.72, 2.2, 24), red);
    band2.position.y = 9.5;
    const gallery = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.35, 24), dark);
    gallery.position.y = 15.1;
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 2.2, 16), glass);
    lantern.position.y = 16.4;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.8, 1.6, 16), red);
    cap.position.y = 18.2;
    shaft.castShadow = true;
    tower.add(shaft, band1, band2, gallery, lantern, cap);
    const lamp = new THREE.PointLight("#ffd98a", 0, 160, 1.6);
    lamp.position.set(0, 16.4, 0);
    tower.add(lamp);
    lights.push(lamp);
    group.add(tower);
  }

  // ---- Ember Peak lava glow ------------------------------------------
  const crater = sampleTerrain(VOLCANO.x, VOLCANO.z).h;
  const lava = new THREE.Mesh(
    new THREE.CircleGeometry(5.5, 40),
    new THREE.MeshBasicMaterial({ color: "#ff6b1a" }),
  );
  lava.rotation.x = -Math.PI / 2;
  lava.position.set(VOLCANO.x, crater + 0.25, VOLCANO.z);
  lava.name = "lava";
  const glow = new THREE.PointLight("#ff6a2a", 0, 120, 1.8);
  glow.position.set(VOLCANO.x, crater + 4, VOLCANO.z);
  lights.push(glow);
  group.add(lava, glow);

  return { group, lights, nightMaterials, canopies, canopyBase };
}
