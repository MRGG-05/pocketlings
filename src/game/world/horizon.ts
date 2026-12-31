// Distant islands around the region: cheap, fogged silhouettes that give the sea depth.
import { attribute, mix, normalWorld, smoothstep, vec3, vec4 } from "three/tsl";
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  IcosahedronGeometry,
  Mesh,
  MeshStandardNodeMaterial,
  Vector3,
} from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { fbm, mulberry32, simplex2 } from "./noise";
import { U } from "./uniforms";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type N = any;

const tmp = new Color();

function withColors(g: BufferGeometry, hex: (p: Vector3) => number) {
  const pos = g.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const p = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    tmp.set(hex(p)).toArray(colors, i * 3);
  }
  g.setAttribute("color", new BufferAttribute(colors, 3));
  g.deleteAttribute("uv");
  return g;
}

export function createHorizon() {
  const rnd = mulberry32(1337);
  const parts: BufferGeometry[] = [];
  const count = 19;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + rnd() * 0.22;
    const dist = 880 + rnd() * 470;
    const radius = 70 + rnd() * 130;
    const height = 30 + rnd() * rnd() * 170;
    const seed = rnd() * 40;
    const yaw = rnd() * 6.28;

    let g: BufferGeometry = new IcosahedronGeometry(1, 4);
    if (g.index) g = g.toNonIndexed();
    const pos = g.attributes.position;
    const p = new Vector3();
    for (let k = 0; k < pos.count; k++) {
      p.fromBufferAttribute(pos, k);
      const n = fbm(p.x * 1.8 + seed, p.z * 1.8 - seed, 3);
      const ridge = 1 - Math.abs(simplex2(p.x * 3.1 + seed, p.z * 3.1));
      const up = p.y > 0 ? Math.pow(p.y, 1.7) * (0.9 + n * 0.8 + (ridge - 0.6) * 0.55) : p.y * 0.04;
      pos.setXYZ(k, p.x * (1 + n * 0.35), Math.max(up, p.y > 0 ? 0.015 * p.y : -0.04), p.z * (1 + n * 0.35));
    }
    const greens = [0x4f8f46, 0x5d9e4a, 0x3f7d44];
    withColors(g, (q) => {
      const jitter = simplex2(q.x * 7 + seed, q.z * 7) * 0.08;
      const y = q.y + jitter;
      if (y < 0.03) return 0xd8c795;
      if (y < 0.34) return greens[i % 3];
      if (height > 95 && y > 0.66) return 0xeef3fb;
      return y > 0.55 ? 0x8d8791 : 0x756f6a;
    });
    // Little forests on the lower slopes.
    const trees: BufferGeometry[] = [];
    const tp = g.attributes.position;
    for (let t = 0; t < 70; t++) {
      const k = Math.floor(rnd() * tp.count);
      const y = tp.getY(k);
      if (y < 0.04 || y > 0.3) continue;
      const cone = new ConeGeometry(2.6 + rnd() * 2.4, 8 + rnd() * 7, 5).toNonIndexed();
      cone.translate(tp.getX(k) * radius * 0.97, y * height + 3, tp.getZ(k) * radius * 0.97);
      trees.push(withColors(cone, () => (t % 3 ? 0x2f6b42 : 0x3d7f48)));
    }
    g.scale(radius, height, radius);
    g.computeVertexNormals();
    const island = mergeGeometries([g, ...trees])!;
    island.rotateY(yaw);
    island.translate(Math.cos(angle) * dist, -1.5, Math.sin(angle) * dist);
    parts.push(island);
  }

  const material = new MeshStandardNodeMaterial({ metalness: 0, roughness: 0.95, flatShading: true });
  const base: N = attribute("color", "vec3");
  const snow: N = U.snowCover.mul(smoothstep(0.4, 0.85, (normalWorld as N).y));
  material.colorNode = vec4(mix(base, vec3(0.86, 0.9, 0.98), snow.mul(0.8)), 1);
  const mesh = new Mesh(mergeGeometries(parts)!, material);
  mesh.matrixAutoUpdate = false;
  return mesh;
}
