/** Anime-Look: Cel-Shading plus Kontur über invertierte Hülle. */
import * as THREE from "three/webgpu";
import { color, float, normalLocal, positionLocal, texture, uv } from "three/tsl";

let gradient: THREE.DataTexture | null = null;
function gradientMap() {
  if (!gradient) {
    gradient = new THREE.DataTexture(new Uint8Array([120, 165, 255, 255]), 4, 1, THREE.RedFormat);
    gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
    gradient.needsUpdate = true;
  }
  return gradient;
}

const cache = new Map<string, THREE.MeshToonNodeMaterial>();
export function toon(hex: string, glow = 0): THREE.MeshToonNodeMaterial {
  const key = `${hex}|${glow}`;
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshToonNodeMaterial({ gradientMap: gradientMap() });
    m.color = new THREE.Color(hex);
    m.emissiveNode = color(hex).mul(0.08 + glow);
    cache.set(key, m);
  }
  return m;
}

const outlines = new Map<number, THREE.MeshBasicNodeMaterial>();
function outlineMaterial(width: number) {
  let m = outlines.get(width);
  if (!m) {
    m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide });
    m.colorNode = color("#1d1422");
    m.positionNode = positionLocal.add(normalLocal.mul(float(width)));
    outlines.set(width, m);
  }
  return m;
}

export function part(
  parent: THREE.Object3D, geo: THREE.BufferGeometry, material: THREE.Material | string,
  pos: [number, number, number] = [0, 0, 0], scale: [number, number, number] = [1, 1, 1],
  rot: [number, number, number] = [0, 0, 0], outline = true,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, typeof material === "string" ? toon(material) : material);
  mesh.position.set(...pos);
  mesh.scale.set(...scale);
  mesh.rotation.set(...rot);
  mesh.castShadow = true;
  if (outline) {
    const avg = (Math.abs(scale[0]) + Math.abs(scale[1]) + Math.abs(scale[2])) / 3;
    const o = new THREE.Mesh(geo, outlineMaterial(Math.round((0.022 / avg) * 200) / 200));
    mesh.add(o);
  }
  parent.add(mesh);
  return mesh;
}

export const sphere = new THREE.SphereGeometry(1, 28, 20);
export const cone = new THREE.ConeGeometry(1, 1, 20, 1);
export const capsule = new THREE.CapsuleGeometry(0.5, 1, 8, 16);
export const cylinder = new THREE.CylinderGeometry(1, 1, 1, 20);

/** Anime-Auge: flache Scheibe mit gemalter Iris und Glanzpunkten. */
const eyeMats = new Map<string, THREE.MeshBasicNodeMaterial>();
export function eyeMaterial(iris: string): THREE.MeshBasicNodeMaterial {
  let m = eyeMats.get(iris);
  if (!m) {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 128;
    const c = cv.getContext("2d")!;
    const oval = (x: number, y: number, rx: number, ry: number, fill: string) => {
      c.fillStyle = fill;
      c.beginPath();
      c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      c.fill();
    };
    oval(64, 64, 46, 60, "#241626");
    oval(64, 78, 34, 40, iris);
    oval(64, 62, 21, 27, "#160d18");
    oval(48, 40, 16, 19, "#ffffff");
    oval(81, 92, 8, 9, "#ffffff");
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    m = new THREE.MeshBasicNodeMaterial({ transparent: true, alphaTest: 0.5 });
    const sample = texture(t, uv());
    m.colorNode = sample.rgb;
    m.opacityNode = sample.a;
    eyeMats.set(iris, m);
  }
  return m;
}
const eyeGeo = new THREE.CircleGeometry(1, 24);

/** Augenpaar auf eine Kugel (Zentrum, Radius) projiziert, Blick nach +Z. */
export function eyes(parent: THREE.Object3D, center: [number, number, number], radius: number, spread: number, size: number, iris = "#7a3b2a", lift = 0.1) {
  const list: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const dir = new THREE.Vector3(side * spread, lift, 1).normalize();
    const mesh = new THREE.Mesh(eyeGeo, eyeMaterial(iris));
    mesh.position.set(...center).addScaledVector(dir, radius * 1.015);
    mesh.lookAt(dir.multiplyScalar(2).add(mesh.position));
    mesh.scale.setScalar(size);
    parent.add(mesh);
    list.push(mesh);
  }
  return list;
}
