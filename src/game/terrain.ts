import * as THREE from "three/webgpu";
import { hash2 } from "./noise";
import {
  HALF_WORLD,
  RIVER_PATH,
  LAKE,
  WORLD_SIZE,
  sampleTerrain,
  type BiomeKey,
  type TerrainSample,
} from "./world";

/** Grid resolution of the terrain mesh (segments per side). */
export const TERRAIN_SEGMENTS = 200;

const BIOME_KEYS: BiomeKey[] = ["meadow", "forest", "mountain", "canyon", "desert", "volcano", "beach", "mud"];

const PALETTE: Record<BiomeKey, THREE.Color> = {
  meadow: new THREE.Color("#7fd44a"),
  forest: new THREE.Color("#2f8f3e"),
  mountain: new THREE.Color("#8e9199"),
  canyon: new THREE.Color("#dd6f3a"),
  desert: new THREE.Color("#f3c96e"),
  volcano: new THREE.Color("#4b3f47"),
  beach: new THREE.Color("#f7e4a6"),
  mud: new THREE.Color("#8a7452"),
};
const SNOW = new THREE.Color("#f7fbff");
const SEA_FLOOR = new THREE.Color("#1d6f93");

/** Shared water material for sea, lake and river. */
export function createWaterMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: "#2a9bd4",
    roughness: 0.06,
    metalness: 0,
    transparent: true,
    opacity: 0.86,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    ior: 1.33,
    side: THREE.DoubleSide,
  });
}

/** Procedural grain texture used as detail map and bump map. */
export function createDetailTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas is not available for the terrain texture.");
  const image = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const grain = hash2(x, y, 99);
      const soft = hash2(x >> 1, y >> 1, 5);
      const v = Math.round((0.84 + 0.16 * (0.5 * grain + 0.5 * soft)) * 255);
      const i = (y * size + x) * 4;
      image.data[i] = v;
      image.data[i + 1] = v;
      image.data[i + 2] = v;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function terrainColor(s: TerrainSample, out: THREE.Color): void {
  let r = 0;
  let g = 0;
  let b = 0;
  let total = 0;
  for (const key of BIOME_KEYS) {
    const k = s.w[key];
    if (k <= 0) continue;
    const c = PALETTE[key];
    r += c.r * k;
    g += c.g * k;
    b += c.b * k;
    total += k;
  }
  if (total > 0) {
    r /= total;
    g /= total;
    b /= total;
  }
  out.setRGB(r, g, b);
  out.lerp(SNOW, s.snow);
  out.lerp(SEA_FLOOR, s.sea);
}

/** Builds the heightfield mesh with per-vertex biome blending. */
export function buildTerrainMesh(detail: THREE.Texture, bumpScale: number): THREE.Mesh {
  const seg = TERRAIN_SEGMENTS;
  const n = seg + 1;
  const step = WORLD_SIZE / seg;
  const positions = new Float32Array(n * n * 3);
  const colors = new Float32Array(n * n * 3);
  const uvs = new Float32Array(n * n * 2);
  const c = new THREE.Color();

  for (let iz = 0; iz < n; iz++) {
    for (let ix = 0; ix < n; ix++) {
      const x = -HALF_WORLD + ix * step;
      const z = -HALF_WORLD + iz * step;
      const s = sampleTerrain(x, z);
      const i = iz * n + ix;
      positions[i * 3] = x;
      positions[i * 3 + 1] = s.h;
      positions[i * 3 + 2] = z;
      terrainColor(s, c);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
      uvs[i * 2] = x / 6;
      uvs[i * 2 + 1] = z / 6;
    }
  }

  const indices = new Uint32Array(seg * seg * 6);
  let k = 0;
  for (let iz = 0; iz < seg; iz++) {
    for (let ix = 0; ix < seg; ix++) {
      const a = iz * n + ix;
      const b = a + 1;
      const cc = a + n;
      const d = cc + 1;
      indices[k++] = a;
      indices[k++] = cc;
      indices[k++] = b;
      indices[k++] = b;
      indices[k++] = cc;
      indices[k++] = d;
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.computeVertexNormals();

  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: detail,
    bumpMap: detail,
    bumpScale,
    roughness: 0.93,
    metalness: 0,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "terrain";
  mesh.receiveShadow = true;
  return mesh;
}

/** Sea plane, lake disc and river ribbon. */
export function buildWater(): THREE.Group {
  const group = new THREE.Group();
  group.name = "water";
  const material = createWaterMaterial();

  const sea = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), material);
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = 0;
  sea.name = "sea";
  group.add(sea);

  const lake = new THREE.Mesh(new THREE.CircleGeometry(LAKE.r - 1.2, 56), material);
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(LAKE.x, 0.6, LAKE.z);
  lake.name = "lake";
  group.add(lake);

  // River: resample the control polyline and build a ribbon.
  const pts: [number, number][] = [];
  const sub = 10;
  for (let i = 0; i < RIVER_PATH.length - 1; i++) {
    const [ax, az] = RIVER_PATH[i];
    const [bx, bz] = RIVER_PATH[i + 1];
    for (let s = 0; s < sub; s++) {
      const t = s / sub;
      pts.push([ax + (bx - ax) * t, az + (bz - az) * t]);
    }
  }
  pts.push(RIVER_PATH[RIVER_PATH.length - 1]);

  const positions: number[] = [];
  const indices: number[] = [];
  const halfWidth = 2.4;
  for (let i = 0; i < pts.length; i++) {
    const [x, z] = pts[i];
    const [x0, z0] = pts[Math.max(0, i - 1)];
    const [x1, z1] = pts[Math.min(pts.length - 1, i + 1)];
    let tx = x1 - x0;
    let tz = z1 - z0;
    const len = Math.hypot(tx, tz) || 1;
    tx /= len;
    tz /= len;
    const nx = -tz;
    const nz = tx;
    positions.push(x + nx * halfWidth, 0.12, z + nz * halfWidth, x - nx * halfWidth, 0.12, z - nz * halfWidth);
    if (i < pts.length - 1) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const riverGeo = new THREE.BufferGeometry();
  riverGeo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  riverGeo.setIndex(indices);
  riverGeo.computeVertexNormals();
  const river = new THREE.Mesh(riverGeo, material);
  river.name = "river";
  group.add(river);

  return group;
}
