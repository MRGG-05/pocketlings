/** Geometrie-Helfer: Vertexfarben + "kind" (0 fest, 1 Laub, 2 Bluete, 3 immergruen). */
import * as THREE from "three/webgpu";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { fbm } from "./noise";

export function paint(g: THREE.BufferGeometry, color: number, kind = 0, gradient = 0) {
  const geo = g.index ? g.toNonIndexed() : g;
  const n = geo.attributes.position.count;
  const col = new Float32Array(n * 3);
  const k = new Float32Array(n);
  const c = new THREE.Color(color);
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const span = Math.max(bb.max.y - bb.min.y, 1e-3);
  for (let i = 0; i < n; i++) {
    const t = (geo.attributes.position.getY(i) - bb.min.y) / span;
    const f = 1 + (t - 0.5) * gradient;
    col.set([c.r * f, c.g * f, c.b * f], i * 3);
    k[i] = kind;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.setAttribute("kind", new THREE.BufferAttribute(k, 1));
  geo.deleteAttribute("uv");
  return geo;
}

export function merge(list: THREE.BufferGeometry[]) {
  const g = mergeGeometries(list, false);
  if (!g) throw new Error("Geometrien nicht kombinierbar");
  list.forEach((x) => x.dispose());
  return g;
}

export function at(g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s: number | [number, number, number] = 1) {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s),
  );
  return g.applyMatrix4(m);
}

/** Verbeulte Kugel (Fels, Laubkern). */
export function blob(r: number, detail: number, amount: number, seed: number) {
  const g = new THREE.IcosahedronGeometry(r, detail);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = fbm(v.x * 1.7 + seed + v.z * 0.9, v.y * 1.7 - v.z * 1.3 + seed, 3);
    v.multiplyScalar(1 + (n - 0.5) * amount);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/** Blattwolke: viele kleine Blaetter auf einer Kugel, Normalen nach aussen (weiche Anime-Schattierung). */
export function leafCloud(r: number, count: number, size: number, rand: () => number) {
  const pos = new Float32Array(count * 9);
  const nor = new Float32Array(count * 9);
  const dir = new THREE.Vector3();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    dir.set(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize();
    c.copy(dir).multiplyScalar(r * (0.86 + rand() * 0.3));
    a.set(rand() - 0.5, rand() - 0.5, rand() - 0.5).cross(dir).normalize().multiplyScalar(size);
    b.copy(dir).cross(a).normalize().multiplyScalar(size * 0.7);
    const pts = [c.x + a.x, c.y + a.y, c.z + a.z, c.x + b.x, c.y + b.y, c.z + b.z, c.x - a.x * 0.6 - b.x, c.y - a.y * 0.6 - b.y, c.z - a.z * 0.6 - b.z];
    pos.set(pts, i * 9);
    for (let j = 0; j < 3; j++) nor.set([dir.x, dir.y * 0.8 + 0.2, dir.z], i * 9 + j * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(count * 6), 2));
  return g;
}
