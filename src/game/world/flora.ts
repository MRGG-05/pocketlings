import {
  abs,
  attribute,
  cameraPosition,
  cameraViewMatrix,
  cos,
  dot,
  float,
  max,
  mix,
  normalMap,
  normalViewGeometry,
  normalWorld,
  normalize,
  positionGeometry,
  positionLocal,
  positionWorld,
  interleavedGradientNoise,
  length,
  screenCoordinate,
  pow,
  saturate,
  sin,
  smoothstep,
  step,
  texture,
  transformNormalByViewMatrix,
  uniform,
  uv,
  vec3,
  vec4,
} from "three/tsl";
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Material,
  Matrix4,
  MeshStandardNodeMaterial,
  Quaternion,
  Texture,
  Vector3,
} from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Season } from "../types";
import type { Colliders } from "./colliders";
import type { Heightfield } from "./heightfield";
import { LANDMARK_AREAS } from "./landmarks";
import { FLATS, HALF, LAKE, LEGEND_SPOTS, RIVER, biomeAt, pathDistance } from "./layout";
import { fbm, mulberry32, simplex2 } from "./noise";
import type { PropTextures, TerrainTextures } from "./textures";
import { U } from "./uniforms";
import { inView, type View, viewChanged } from "./view-cull";


type N = any;
type Rnd = () => number;

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);

function paint(geo: BufferGeometry, fn: (p: Vector3, n: Vector3) => number | [number, number, number]) {
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  const p = V();
  const n = V();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    n.fromBufferAttribute(nor, i);
    const c = fn(p, n);
    if (typeof c === "number") colors.set([c, c, c], i * 3);
    else colors.set(c, i * 3);
  }
  geo.setAttribute("color", new BufferAttribute(colors, 3));
  return geo;
}

/** Makes a geometry mergeable: non indexed with position, normal, uv and color. */
function prep(geo: BufferGeometry, shade: (p: Vector3, n: Vector3) => number | [number, number, number] = () => 1) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (!g.attributes.uv) g.setAttribute("uv", new BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  return paint(g, shade);
}

/** Tapered tube along a list of points. */
export function tube(points: Vector3[], radii: number[], segments = 7, uvScale = 1) {
  const pos: number[] = [];
  const nor: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  let dist = 0;
  const up = V(0, 0, 1);
  for (let i = 0; i < points.length; i++) {
    const dir = points[Math.min(i + 1, points.length - 1)].clone().sub(points[Math.max(i - 1, 0)]).normalize();
    const side = Math.abs(dir.z) > 0.9 ? V(1, 0, 0) : up;
    const a = dir.clone().cross(side).normalize();
    const b = dir.clone().cross(a).normalize();
    if (i > 0) dist += points[i].distanceTo(points[i - 1]);
    for (let s = 0; s <= segments; s++) {
      const t = (s / segments) * Math.PI * 2;
      const n = a.clone().multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t));
      pos.push(points[i].x + n.x * radii[i], points[i].y + n.y * radii[i], points[i].z + n.z * radii[i]);
      nor.push(n.x, n.y, n.z);
      uvs.push((s / segments) * uvScale, dist * 0.4);
    }
    if (i > 0) {
      const row = segments + 1;
      for (let s = 0; s < segments; s++) {
        const k = (i - 1) * row + s;
        idx.push(k, k + 1, k + row, k + 1, k + row + 1, k + row);
      }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute("normal", new BufferAttribute(new Float32Array(nor), 3));
  geo.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  geo.setIndex(idx);
  return geo;
}

interface Card {
  center: Vector3;
  right: Vector3;
  up: Vector3;
  normals: Vector3[];
  shade: number;
  rnd: number;
}

function cards(list: Card[]) {
  const pos: number[] = [];
  const nor: number[] = [];
  const uvs: number[] = [];
  const col: number[] = [];
  const rnds: number[] = [];
  const corners = [
    [-1, -1, 0, 0],
    [1, -1, 1, 0],
    [1, 1, 1, 1],
    [-1, -1, 0, 0],
    [1, 1, 1, 1],
    [-1, 1, 0, 1],
  ];
  const order = [0, 1, 2, 0, 2, 3];
  for (const c of list) {
    corners.forEach(([sx, sy, u, v], i) => {
      const p = c.center.clone().addScaledVector(c.right, sx).addScaledVector(c.up, sy);
      pos.push(p.x, p.y, p.z);
      const n = c.normals[order[i]];
      nor.push(n.x, n.y, n.z);
      uvs.push(u, v);
      col.push(c.shade, c.shade, c.shade);
      rnds.push(c.rnd);
    });
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute("normal", new BufferAttribute(new Float32Array(nor), 3));
  geo.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  geo.setAttribute("color", new BufferAttribute(new Float32Array(col), 3));
  geo.setAttribute("aLeaf", new BufferAttribute(new Float32Array(rnds), 1));
  return geo;
}

/** Puffy anime style foliage: leaf cards on overlapping spheres with rounded normals. */
function canopy(rnd: Rnd, clusters: { c: Vector3; r: number }[], perCluster: number, size: number, squash = 1) {
  const list: Card[] = [];
  let minY = Infinity;
  let maxY = -Infinity;
  for (const cl of clusters) {
    minY = Math.min(minY, cl.c.y - cl.r);
    maxY = Math.max(maxY, cl.c.y + cl.r);
  }
  for (const cl of clusters) {
    for (let i = 0; i < perCluster; i++) {
      const y = 1 - (2 * (i + 0.5)) / perCluster;
      const ring = Math.sqrt(1 - y * y);
      const phi = i * 2.39996 + rnd();
      const dir = V(Math.cos(phi) * ring, y, Math.sin(phi) * ring);
      const center = cl.c.clone().addScaledVector(V(dir.x, dir.y * squash, dir.z), cl.r * (0.74 + rnd() * 0.28));
      const jitter = V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.9);
      const face = dir.clone().add(jitter).normalize();
      const right = V(0, 1, 0).cross(face);
      if (right.lengthSq() < 0.01) right.set(1, 0, 0);
      right.normalize();
      const up = face.clone().cross(right).normalize();
      const s = size * (0.75 + rnd() * 0.5) * 0.5;
      right.multiplyScalar(s);
      up.multiplyScalar(s);
      const normals = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([sx, sy]) =>
        center.clone().addScaledVector(right, sx).addScaledVector(up, sy).sub(cl.c).normalize().add(V(0, 0.45, 0)).normalize(),
      );
      const h = (center.y - minY) / Math.max(0.1, maxY - minY);
      list.push({ center, right, up, normals, shade: 0.52 + h * 0.58, rnd: rnd() });
    }
  }
  return cards(list);
}

function blobs(rnd: Rnd, clusters: { c: Vector3; r: number }[], detail: number, squash = 1) {
  const parts = clusters.map(({ c, r }) => {
    const g = new IcosahedronGeometry(r * 0.95, detail);
    const pos = g.attributes.position;
    const p = V();
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i);
      const k = 1 + simplex2(p.x * 1.7 + c.x, p.z * 1.7 + p.y) * 0.14;
      pos.setXYZ(i, p.x * k + c.x, p.y * k * squash + c.y, p.z * k + c.z);
    }
    // Smooth radial normals give a soft painted look.
    const nor = g.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).sub(c).normalize();
      nor.setXYZ(i, p.x, p.y, p.z);
    }
    return prep(g, (q) => 0.62 + Math.max(-0.2, Math.min(0.45, ((q.y - c.y) / r) * 0.4 + rnd() * 0.04)));
  });
  return mergeGeometries(parts)!;
}

function trunk(rnd: Rnd, height: number, radius: number, branches: Vector3[], lean = 0.2) {
  const top = V((rnd() - 0.5) * lean * 2, height, (rnd() - 0.5) * lean * 2);
  const mid = V((rnd() - 0.5) * lean, height * 0.5, (rnd() - 0.5) * lean);
  const parts = [tube([V(0, -0.3, 0), V(0, 0.25, 0), mid, top], [radius * 1.7, radius * 1.1, radius * 0.82, radius * 0.6], 8, 2)];
  for (const b of branches) {
    const from = mid.clone().lerp(top, 0.25 + rnd() * 0.7);
    const half = from.clone().lerp(b, 0.55).add(V((rnd() - 0.5) * 0.4, -0.15, (rnd() - 0.5) * 0.4));
    parts.push(tube([from, half, b], [radius * 0.48, radius * 0.3, radius * 0.1], 6));
  }
  return mergeGeometries(parts.map((p) => prep(p, (q) => 0.7 + Math.min(0.3, q.y * 0.12))))!;
}

interface Species {
  near: { geo: BufferGeometry; mat: Material; shadow: boolean }[];
  far: { geo: BufferGeometry; mat: Material }[];
  collider: number;
  nearDist: number;
  farDist: number;
}

type LeafKind = "sakura" | "oak" | "maple" | "pine" | "bamboo" | "bush" | "palm" | "rust" | "amber" | "frost" | "mire";

const SEASON_COLORS: Record<LeafKind, Record<Season, [string, number]>> = {
  sakura: { spring: ["#ffb4d2", 1], summer: ["#62b84a", 1], autumn: ["#f4953c", 0.85], winter: ["#cbb3b0", 0.1] },
  oak: { spring: ["#86cf45", 1], summer: ["#47a53a", 1], autumn: ["#f3aa2c", 0.92], winter: ["#b39f80", 0.22] },
  maple: { spring: ["#a2d13c", 1], summer: ["#5fb03a", 1], autumn: ["#f0481f", 1], winter: ["#a5654a", 0.16] },
  pine: { spring: ["#3b8a52", 1], summer: ["#2f7a40", 1], autumn: ["#346f41", 1], winter: ["#3f7058", 1] },
  bamboo: { spring: ["#98d24a", 1], summer: ["#74bc3c", 1], autumn: ["#a9bd45", 1], winter: ["#789a5c", 0.85] },
  bush: { spring: ["#74c94a", 1], summer: ["#4ba63d", 1], autumn: ["#d39a30", 0.92], winter: ["#8a9468", 0.6] },
  palm: { spring: ["#63bb45", 1], summer: ["#55ad3b", 1], autumn: ["#7cab3c", 1], winter: ["#6a9c4c", 1] },
  // Region trees keep their colour all year.
  rust: { spring: ["#f2641c", 1], summer: ["#f2641c", 1], autumn: ["#e8451a", 1], winter: ["#c4622e", 0.7] },
  amber: { spring: ["#ffb21e", 1], summer: ["#ffb21e", 1], autumn: ["#f59a14", 1], winter: ["#c9923c", 0.7] },
  frost: { spring: ["#d9f1ee", 1], summer: ["#d2ecea", 1], autumn: ["#dcf0f0", 1], winter: ["#f0fbff", 1] },
  mire: { spring: ["#4f6b3c", 0.9], summer: ["#46603a", 0.9], autumn: ["#6a5c34", 0.8], winter: ["#55603f", 0.45] },
};

export interface FloraInstance {
  type: string;
  x: number;
  y: number;
  z: number;
  s: number;
  rot: number;
  tint: number;
}

export class Flora {
  readonly group = new Group();
  private leafColor: Record<LeafKind, N> = {} as Record<LeafKind, N>;
  private leafAmount: Record<LeafKind, N> = {} as Record<LeafKind, N>;
  private species: Record<string, Species> = {};
  private layers = new Map<
    string,
    { matrices: Float32Array; xz: Float32Array; tints: Float32Array; count: number; near: InstancedMesh[]; far: InstancedMesh[] }
  >();
  private lastX = Infinity;
  private lastZ = Infinity;
  distanceScale = 1;
  private view: View | null = null;
  readonly instances: FloraInstance[] = [];

  constructor(
    private hf: Heightfield,
    private colliders: Colliders,
    private props: PropTextures,
    private terrain: TerrainTextures,
  ) {
    for (const kind of Object.keys(SEASON_COLORS) as LeafKind[]) {
      this.leafColor[kind] = uniform(new Color(SEASON_COLORS[kind].spring[0]));
      this.leafAmount[kind] = uniform(1);
    }
    this.buildSpecies();
  }

  private sway(strength: number): N {
    const p: N = positionLocal;
    const h: N = smoothstep(0.8, 5, (positionGeometry as N).y);
    const a: N = sin(U.time.mul(1.5).add(p.x.mul(0.37)).add(p.z.mul(0.23)).add(p.y.mul(0.6)));
    const b: N = cos(U.time.mul(2.4).add(p.x.mul(0.9)).add(p.z.mul(0.7)));
    const amp: N = U.windStrength.mul(strength).mul(h);
    return p.add(vec3(a.mul(amp).mul(U.windDir.x.add(0.3)), b.mul(amp).mul(0.25), a.mul(amp).mul(U.windDir.y.add(0.3))));
  }

  private leafMaterial(kind: LeafKind, map: Texture) {
    const mat = new MeshStandardNodeMaterial({ side: DoubleSide, metalness: 0, roughness: 0.72, alphaTest: 0.42 });
    const tex: N = texture(map, uv());
    const visible: N = step(attribute("aLeaf", "float") as N, this.leafAmount[kind]);
    let color: N = tex.rgb.mul(this.leafColor[kind]).mul(attribute("color", "vec3") as N);
    const snow: N = U.snowCover.mul(smoothstep(0.35, 0.9, (normalViewGeometry as N).y.add(0.2)));
    color = mix(color, vec3(0.86, 0.9, 0.97), saturate(snow.mul(0.9)));
    // Dithered fade so the camera can look through a crown it moves into.
    const near: N = smoothstep(1.6, 4.2, length((positionWorld as N).sub(cameraPosition)));
    const keep: N = step(interleavedGradientNoise((screenCoordinate as N).xy), near);
    mat.colorNode = vec4(color, tex.a.mul(visible).mul(keep));
    mat.normalNode = normalViewGeometry;
    mat.positionNode = this.sway(0.09);
    const view: N = normalize((positionWorld as N).sub(cameraPosition));
    const back: N = pow(max(dot(view, U.sunDir), 0), 5).mul(U.sunStrength);
    mat.emissiveNode = color.mul(back.mul(0.45).add(float(0.05).mul(float(1).sub(U.nightFactor))));
    return mat;
  }

  private farMaterial(kind: LeafKind) {
    const mat = new MeshStandardNodeMaterial({ metalness: 0, roughness: 0.8 });
    let color: N = (this.leafColor[kind] as N).mul(attribute("color", "vec3") as N).mul(0.86);
    // Sparse winter canopies turn into bare, brownish silhouettes at a distance.
    color = mix(vec3(0.16, 0.11, 0.08), color, saturate(this.leafAmount[kind].add(0.25)));
    color = mix(color, vec3(0.84, 0.88, 0.96), U.snowCover.mul(smoothstep(0.2, 0.9, (normalWorld as N).y)));
    mat.colorNode = vec4(color, 1);
    return mat;
  }

  private barkMaterial(tint: number) {
    const mat = new MeshStandardNodeMaterial({ metalness: 0, roughness: 0.9 });
    const c = new Color(tint);
    mat.colorNode = vec4(
      (texture(this.props.bark.map, uv()) as N).rgb.mul(vec3(c.r, c.g, c.b)).mul(attribute("color", "vec3") as N).mul(2.2),
      1,
    );
    mat.normalNode = normalMap(texture(this.props.bark.normalMap, uv()));
    return mat;
  }

  private plainMaterial(color: number, rough = 0.7) {
    const mat = new MeshStandardNodeMaterial({ metalness: 0, roughness: rough });
    const c = new Color(color);
    mat.colorNode = vec4(vec3(c.r, c.g, c.b).mul(attribute("color", "vec3") as N), 1);
    return mat;
  }

  private rockMaterial(layer: number, tint: [number, number, number]) {
    const mat = new MeshStandardNodeMaterial({ metalness: 0 });
    const wp: N = positionWorld;
    const nw: N = normalWorld;
    const sample = (p: N) => (texture(this.terrain.albedo, p.mul(1 / 3.2)) as N).depth(layer).rgb;
    const bx: N = abs(nw.x);
    const by: N = abs(nw.y);
    const bz: N = abs(nw.z);
    const sum: N = bx.add(by).add(bz).add(0.001);
    let color: N = sample(wp.zy).mul(bx).add(sample(wp.xz).mul(by)).add(sample(wp.xy).mul(bz)).div(sum);
    color = color.mul(vec3(...tint)).mul(attribute("color", "vec3") as N);
    const mossy: N = smoothstep(0.7, 0.95, nw.y).mul(layer === 8 ? 0.55 : 0);
    color = mix(color, vec3(0.12, 0.22, 0.05).mul(U.grassTint), mossy);
    color = mix(color, vec3(0.85, 0.89, 0.97), U.snowCover.mul(smoothstep(0.55, 0.9, nw.y)));
    color = color.mul(float(1).sub(U.wetness.mul(0.35)));
    mat.colorNode = vec4(color, 1);
    mat.roughnessNode = mix(float(0.84), float(0.3), U.wetness);
    const bump: N = vec3(
      (texture(this.terrain.normal, wp.xz.mul(1 / 2.4)) as N).depth(8).x.sub(0.5),
      0,
      (texture(this.terrain.normal, wp.xy.mul(1 / 2.4)) as N).depth(8).y.sub(0.5),
    );
    const bumped: N = normalize(nw.add(bump));
    mat.normalNode = transformNormalByViewMatrix(bumped, cameraViewMatrix);
    return mat;
  }

  private buildSpecies() {
    const rnd = mulberry32(4242);
    const bark = this.barkMaterial(0x9a6a4c);
    const darkBark = this.barkMaterial(0x6a4436);
    const paleBark = this.barkMaterial(0x8a7a6a);

    const deciduous = (kind: "sakura" | "oak" | "maple", map: Texture, barkMat: Material, height: number, spread: number, clusterR: number, count: number, squash: number) => {
      const clusters: { c: Vector3; r: number }[] = [{ c: V(0, height + clusterR * 0.85, 0), r: clusterR }];
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + rnd();
        const r = spread * (0.75 + rnd() * 0.4);
        clusters.push({ c: V(Math.cos(a) * r, height + rnd() * clusterR * 0.9, Math.sin(a) * r), r: clusterR * (0.7 + rnd() * 0.25) });
      }
      const wood = trunk(rnd, height, 0.24, clusters.slice(1).map((c) => c.c));
      const leafMat = this.leafMaterial(kind, map);
      this.species[kind] = {
        near: [
          { geo: wood, mat: barkMat, shadow: true },
          { geo: canopy(rnd, clusters, 58, 0.95, squash), mat: leafMat, shadow: true },
        ],
        far: [
          { geo: prep(new CylinderGeometry(0.16, 0.3, height + 0.6, 5, 1, true).translate(0, height / 2, 0)), mat: barkMat },
          // Fewer but larger leaf cards keep the silhouette leafy in the distance.
          { geo: canopy(rnd, clusters, 11, 1.75, squash), mat: leafMat },
        ],
        collider: 0.42,
        nearDist: 62,
        farDist: 430,
      };
    };
    deciduous("sakura", this.props.leafBlossom, darkBark, 2.5, 1.9, 1.45, 5, 0.8);
    deciduous("oak", this.props.leafBroad, bark, 3.1, 1.7, 1.6, 5, 0.9);
    deciduous("maple", this.props.leafMaple, bark, 2.4, 1.6, 1.35, 4, 0.72);

    // Pine: stacked skirts of needle cards.
    {
      const list: Card[] = [];
      const height = 7.2;
      for (let layer = 0; layer < 9; layer++) {
        const t = layer / 8;
        const y = 1.6 + t * (height - 1.6);
        const radius = 2.3 * (1 - t) + 0.45;
        const n = Math.round(13 - t * 6);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + layer * 0.7 + rnd() * 0.3;
          const out = V(Math.cos(a), 0, Math.sin(a));
          const up = out.clone().multiplyScalar(-1).add(V(0, 0.55, 0)).normalize();
          const right = V(0, 1, 0).cross(out).normalize().multiplyScalar(radius * 0.42);
          const center = V(out.x * radius * 0.55, y + rnd() * 0.25, out.z * radius * 0.55);
          up.multiplyScalar(radius * 0.58);
          const normal = out.clone().add(V(0, 0.8, 0)).normalize();
          list.push({ center, right, up, normals: [normal, normal, normal, normal], shade: 0.58 + t * 0.5, rnd: rnd() });
        }
      }
      const tipClusters = [{ c: V(0, height + 0.2, 0), r: 0.55 }];
      const foliage = mergeGeometries([cards(list), canopy(rnd, tipClusters, 16, 0.8)])!;
      const wood = trunk(rnd, height, 0.22, [], 0.05);
      const cone = (r: number, h: number, y: number) =>
        prep(new CylinderGeometry(0.02, r, h, 9, 1, true).translate(0, y, 0), (p) => 0.6 + (p.y / 8) * 0.45);
      this.species.pine = {
        near: [
          { geo: wood, mat: darkBark, shadow: true },
          { geo: foliage, mat: this.leafMaterial("pine", this.props.leafPine), shadow: true },
        ],
        far: [{ geo: mergeGeometries([cone(2.2, 3.6, 3.2), cone(1.65, 3.2, 5), cone(1.05, 2.6, 6.7)])!, mat: this.farMaterial("pine") }],
        collider: 0.4,
        nearDist: 68,
        farDist: 460,
      };
    }

    // Colour variants for the new regions.
    {
      const variant = (from: string, kind: LeafKind, map: Texture) => {
        const source = this.species[from];
        const leaf = this.leafMaterial(kind, map);
        const distant = from === "pine" ? this.farMaterial(kind) : leaf;
        this.species[kind] = {
          ...source,
          near: source.near.map((p, i) => (i === source.near.length - 1 ? { ...p, mat: leaf } : p)),
          far: source.far.map((p, i) => (i === source.far.length - 1 ? { ...p, mat: distant } : p)),
        };
      };
      variant("maple", "rust", this.props.leafMaple);
      variant("oak", "amber", this.props.leafBroad);
      variant("pine", "frost", this.props.leafPine);
      variant("oak", "mire", this.props.leafBroad);
    }

    // Bamboo grove.
    {
      const stalks: BufferGeometry[] = [];
      const list: Card[] = [];
      for (let s = 0; s < 7; s++) {
        const bx = (rnd() - 0.5) * 2.2;
        const bz = (rnd() - 0.5) * 2.2;
        const h = 4.6 + rnd() * 2.8;
        const lean = V((rnd() - 0.5) * 0.7, 0, (rnd() - 0.5) * 0.7);
        const pts: Vector3[] = [];
        const radii: number[] = [];
        const segs = 9;
        for (let i = 0; i <= segs; i++) {
          const t = i / segs;
          const p = V(bx + lean.x * t * t, t * h - 0.1, bz + lean.z * t * t);
          pts.push(p, p.clone().add(V(0, 0.04, 0)));
          radii.push(0.082 - t * 0.03, 0.064 - t * 0.026);
        }
        stalks.push(prep(tube(pts, radii, 6), (p) => (Math.abs(((p.y + 0.1) / (h / segs)) % 1) < 0.1 ? 1.35 : 0.9)));
        for (let i = 0; i < 16; i++) {
          const t = 0.45 + rnd() * 0.56;
          const a = rnd() * Math.PI * 2;
          const center = V(bx + lean.x * t * t + Math.cos(a) * 0.45, t * h, bz + lean.z * t * t + Math.sin(a) * 0.45);
          const right = V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(0.42);
          const up = V(Math.cos(a) * 0.5, 0.25, Math.sin(a) * 0.5);
          const normal = V(Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4).normalize();
          list.push({ center, right, up, normals: [normal, normal, normal, normal], shade: 0.65 + t * 0.45, rnd: rnd() });
        }
      }
      const stalkGeo = mergeGeometries(stalks)!;
      const stalkMat = this.plainMaterial(0x7fae3a, 0.45);
      const leafMat = this.leafMaterial("bamboo", this.props.leafBamboo);
      const leaves = cards(list);
      this.species.bamboo = {
        near: [
          { geo: stalkGeo, mat: stalkMat, shadow: true },
          { geo: leaves, mat: leafMat, shadow: true },
        ],
        far: [
          { geo: stalkGeo, mat: stalkMat },
          { geo: cards(list.filter((_, i) => i % 3 === 0).map((c) => ({ ...c, right: c.right.clone().multiplyScalar(1.6), up: c.up.clone().multiplyScalar(1.6) }))), mat: leafMat },
        ],
        collider: 0.9,
        nearDist: 45,
        farDist: 240,
      };
    }

    // Palm with arching fronds.
    {
      const pts = [V(0, -0.3, 0), V(0.15, 1.5, 0), V(0.5, 3.1, 0), V(1.05, 4.7, 0)];
      const trunkPts: Vector3[] = [];
      const radii: number[] = [];
      for (let i = 0; i < pts.length - 1; i++) {
        for (let k = 0; k < 4; k++) {
          const p = pts[i].clone().lerp(pts[i + 1], k / 4);
          trunkPts.push(p, p.clone().add(V(0, 0.22, 0)));
          radii.push(0.27 - i * 0.04, 0.2 - i * 0.03);
        }
      }
      trunkPts.push(pts[3]);
      radii.push(0.16);
      const wood = prep(tube(trunkPts, radii, 8), () => 1);
      const list: Card[] = [];
      const crown = pts[3];
      for (let f = 0; f < 9; f++) {
        const a = (f / 9) * Math.PI * 2 + rnd() * 0.4;
        const dir = V(Math.cos(a), 0, Math.sin(a));
        const side = V(-dir.z, 0, dir.x);
        for (let k = 0; k < 4; k++) {
          const t = (k + 0.5) / 4;
          const center = crown.clone().addScaledVector(dir, t * 2.6).add(V(0, Math.sin(t * 2.4) * 0.8 - t * t * 0.7, 0));
          const up = dir.clone().multiplyScalar(0.45).add(V(0, Math.cos(t * 2.4) * 0.25 - t * 0.25, 0));
          const right = side.clone().multiplyScalar(0.62 * (1 - t * 0.45));
          const normal = V(dir.x * 0.3, 1, dir.z * 0.3).normalize();
          list.push({ center, right, up, normals: [normal, normal, normal, normal], shade: 0.75 + rnd() * 0.3, rnd: rnd() });
        }
      }
      const fronds = cards(list);
      const leafMat = this.leafMaterial("palm", this.props.leafBamboo);
      const coconuts = mergeGeometries(
        [0, 1, 2].map((i) =>
          prep(new IcosahedronGeometry(0.19, 1).translate(crown.x + Math.cos(i * 2.1) * 0.22, crown.y - 0.18, Math.sin(i * 2.1) * 0.22)),
        ),
      )!;
      const coconutMat = this.plainMaterial(0x7a5230);
      this.species.palm = {
        near: [
          { geo: wood, mat: paleBark, shadow: true },
          { geo: fronds, mat: leafMat, shadow: true },
          { geo: coconuts, mat: coconutMat, shadow: false },
        ],
        far: [
          { geo: wood, mat: paleBark },
          { geo: fronds, mat: leafMat },
        ],
        collider: 0.35,
        nearDist: 80,
        farDist: 380,
      };
    }

    // Cactus and dead tree.
    {
      const arm = (pts: Vector3[], r: number) => {
        const radii = pts.map((_, i) => (i === pts.length - 1 ? r * 0.55 : r));
        const end = pts[pts.length - 1];
        return [tube(pts, radii, 10), new IcosahedronGeometry(r * 0.57, 1).translate(end.x, end.y, end.z)];
      };
      const parts = [
        ...arm([V(0, -0.2, 0), V(0, 1.2, 0), V(0, 2.4, 0), V(0, 2.75, 0)], 0.3),
        ...arm([V(0, 1.1, 0), V(0.55, 1.2, 0), V(0.72, 1.7, 0), V(0.72, 2.2, 0)], 0.17),
        ...arm([V(0, 1.6, 0), V(-0.5, 1.68, 0), V(-0.62, 2.1, 0), V(-0.62, 2.45, 0)], 0.15),
      ];
      const geo = mergeGeometries(
        parts.map((g) => prep(g, (p) => 0.82 + Math.abs(Math.sin(Math.atan2(p.z, p.x) * 7)) * 0.3)),
      )!;
      const flower = prep(new IcosahedronGeometry(0.13, 0).translate(0, 3.0, 0));
      const mat = this.plainMaterial(0x4f9a52, 0.6);
      const pink = this.plainMaterial(0xff5f9e, 0.5);
      this.species.cactus = {
        near: [
          { geo, mat, shadow: true },
          { geo: flower, mat: pink, shadow: false },
        ],
        far: [{ geo, mat }],
        collider: 0.42,
        nearDist: 60,
        farDist: 320,
      };

      const branches = [V(1.2, 3.4, 0.3), V(-1.1, 3, -0.4), V(0.2, 4.1, -0.9), V(-0.3, 3.6, 1)];
      const dead = trunk(rnd, 2.8, 0.22, branches, 0.4);
      const deadMat = this.barkMaterial(0x4a3a34);
      this.species.dead = {
        near: [{ geo: dead, mat: deadMat, shadow: true }],
        far: [{ geo: dead, mat: deadMat }],
        collider: 0.35,
        nearDist: 80,
        farDist: 320,
      };
    }

    // Bushes.
    {
      const clusters = [
        { c: V(0, 0.45, 0), r: 0.7 },
        { c: V(0.6, 0.3, 0.2), r: 0.5 },
        { c: V(-0.5, 0.28, -0.25), r: 0.48 },
      ];
      this.species.bush = {
        near: [{ geo: canopy(rnd, clusters, 34, 0.55, 0.8), mat: this.leafMaterial("bush", this.props.leafBroad), shadow: true }],
        far: [{ geo: blobs(rnd, clusters, 0, 0.8), mat: this.farMaterial("bush") }],
        collider: 0,
        nearDist: 45,
        farDist: 170,
      };
    }

    // Rocks in three geological flavours.
    {
      const rockGeo = (detail: number) => {
        const g = new IcosahedronGeometry(1, detail);
        const pos = g.attributes.position;
        const p = V();
        for (let i = 0; i < pos.count; i++) {
          p.fromBufferAttribute(pos, i);
          const k = 1 + fbm(p.x * 1.3 + 7, p.y * 1.3 + p.z * 1.7, 3) * 0.55;
          pos.setXYZ(i, p.x * k, Math.max(-0.35, p.y * k * 0.72), p.z * k);
        }
        g.computeVertexNormals();
        return prep(g, (q) => 0.72 + Math.max(0, Math.min(0.34, q.y * 0.4)));
      };
      const near = rockGeo(3);
      const far = rockGeo(1);
      const flavours: [string, number, [number, number, number]][] = [
        ["rock", 8, [1, 1, 1]],
        ["redrock", 5, [1, 0.95, 0.9]],
        ["darkrock", 6, [1.1, 1, 1]],
      ];
      for (const [name, layer, tint] of flavours) {
        const mat = this.rockMaterial(layer, tint);
        this.species[name] = {
          near: [{ geo: near, mat, shadow: true }],
          far: [{ geo: far, mat }],
          collider: 0.9,
          nearDist: 70,
          farDist: 420,
        };
      }
    }
  }

  private add(type: string, x: number, z: number, s: number, rnd: Rnd, sink = 0) {
    const y = this.hf.heightAt(x, z) - sink;
    this.instances.push({ type, x, y, z, s, rot: rnd() * Math.PI * 2, tint: 0.86 + rnd() * 0.26 });
    const r = this.species[type].collider;
    if (r > 0 && !(type.endsWith("rock") && s < 0.6)) this.colliders.addCircle(x, z, r * s);
  }

  /** Scatter vegetation and rocks over the whole island. */
  populate() {
    const rnd = mulberry32(2024);
    const step = 6.4;
    const hf = this.hf;
    const reserved = (x: number, z: number) =>
      Math.hypot(x, z - 62) < 55 ||
      Math.hypot(x + 60, z - 385) < 52 ||
      Math.hypot(x - 224, z - 468) < 20 ||
      Math.hypot(x - 268, z + 200) < 17 ||
      FLATS.some(([ax, az, r]) => Math.hypot(x - ax, z - az) < r * 0.9) ||
      LEGEND_SPOTS.some((s) => Math.hypot(x - s.x, z - s.z) < 16) ||
      LANDMARK_AREAS.some(([ax, az, r]) => Math.hypot(x - ax, z - az) < r);

    for (let gz = -HALF + 20; gz < HALF - 20; gz += step) {
      for (let gx = -HALF + 20; gx < HALF - 20; gx += step) {
        const x = gx + rnd() * step * 0.9;
        const z = gz + rnd() * step * 0.9;
        const roll = rnd();
        const pick = rnd();
        const h = hf.heightAt(x, z);
        if (h < 0.5 || reserved(x, z) || hf.waterAt(x, z) !== null) continue;
        const slope = hf.slopeAt(x, z);
        if (slope > 0.85) continue;
        if (pathDistance(x, z, 5) < 3.6) continue;
        const biome = biomeAt(x, z, h);
        const size = 0.8 + rnd() * 0.45;
        const village = Math.hypot(x, z - 62);
        const lake = Math.hypot(x - LAKE.x, z - LAKE.z);
        const river = RIVER.query(x, z, 18, { d: 0, y: 0 }).d;

        if (river < 8.5) continue;
        if (village < 100) {
          if (roll < 0.27) this.add(pick < 0.55 ? "sakura" : pick < 0.72 ? "maple" : "bush", x, z, size, rnd);
          continue;
        }
        if (lake < LAKE.r + 26) {
          if (roll < 0.2) this.add(pick < 0.3 ? "sakura" : pick < 0.6 ? "bamboo" : pick < 0.8 ? "oak" : "bush", x, z, size, rnd);
          continue;
        }
        if (river < 18) {
          if (roll < 0.17) this.add(pick < 0.3 ? "bamboo" : pick < 0.55 ? "oak" : pick < 0.62 ? "sakura" : "bush", x, z, size, rnd);
          continue;
        }
        switch (biome) {
          case "forest": {
            const bamboo = x > -205 && fbm(x / 30, z / 30, 2) > 0.1;
            if (roll < 0.66) {
              const type = bamboo ? "bamboo" : pick < 0.42 ? "pine" : pick < 0.76 ? "oak" : pick < 0.82 ? "sakura" : pick < 0.9 ? "maple" : "bush";
              this.add(type, x, z, size * (type === "pine" ? 1.1 : 1), rnd);
            }
            break;
          }
          case "meadow": {
            const grove = fbm(x / 55 + 9, z / 55, 3);
            if (roll < (grove > 0.22 ? 0.3 : 0.018)) {
              this.add(pick < 0.42 ? "oak" : pick < 0.66 ? "sakura" : pick < 0.93 ? "bush" : "rock", x, z, size, rnd);
            }
            break;
          }
          case "mountain":
            if (h < 62 && roll < 0.22) this.add(pick < 0.78 ? "pine" : "rock", x, z, size, rnd);
            else if (roll < 0.06) this.add("rock", x, z, 0.6 + rnd() * 2.4, rnd, 0.3);
            break;
          case "volcano":
            if (roll < 0.06 && Math.hypot(x - 330, z + 330) > 55) {
              this.add(pick < 0.4 ? "dead" : "darkrock", x, z, pick < 0.4 ? size : 0.5 + rnd() * 2, rnd, pick < 0.4 ? 0 : 0.2);
            }
            break;
          case "desert":
            if (roll < 0.05) this.add(pick < 0.62 ? "cactus" : "redrock", x, z, pick < 0.62 ? size : 0.4 + rnd() * 1.4, rnd, 0.1);
            break;
          case "canyon":
            if (roll < 0.09) {
              const type = pick < 0.34 ? "cactus" : pick < 0.82 ? "redrock" : "dead";
              this.add(type, x, z, type === "redrock" ? 0.4 + rnd() * 1.6 : size * 0.85, rnd, 0.15);
            }
            break;
          case "autumn":
            if (roll < (fbm(x / 60, z / 60, 2) > -0.05 ? 0.5 : 0.12)) this.add(pick < 0.46 ? "rust" : pick < 0.8 ? "amber" : pick < 0.9 ? "maple" : "bush", x, z, size, rnd);
            break;
          case "snow":
            if (roll < (fbm(x / 70, z / 70, 2) > 0.04 ? 0.34 : 0.04)) this.add(pick < 0.86 ? "frost" : "rock", x, z, size, rnd, pick < 0.86 ? 0 : 0.2);
            break;
          case "heath":
            if (roll < 0.07) this.add(pick < 0.3 ? "dead" : pick < 0.62 ? "rock" : "bush", x, z, pick < 0.62 && pick >= 0.3 ? 0.5 + rnd() * 1.7 : size, rnd, 0.15);
            break;
          case "swamp":
            if (roll < 0.2) this.add(pick < 0.4 ? "mire" : pick < 0.64 ? "dead" : pick < 0.82 ? "bamboo" : "bush", x, z, size, rnd);
            break;
          case "island":
            if (roll < 0.2) this.add(pick < 0.62 ? "palm" : pick < 0.86 ? "bush" : "oak", x, z, size, rnd);
            break;
          case "ash":
            if (roll < 0.08) this.add(pick < 0.45 ? "dead" : "darkrock", x, z, pick < 0.45 ? size : 0.5 + rnd() * 1.8, rnd, pick < 0.45 ? 0 : 0.2);
            break;
          case "coast":
            if (roll < 0.06) this.add(pick < 0.55 && h > 1 ? "palm" : "rock", x, z, pick < 0.55 ? size : 0.3 + rnd() * 1.1, rnd, 0.1);
            break;
        }
      }
    }
    // A desert oasis.
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      this.add("palm", 388 + Math.cos(a) * (9 + rnd() * 4), 82 + Math.sin(a) * (8 + rnd() * 4), 0.9 + rnd() * 0.4, rnd);
    }
    this.buildMeshes();
  }

  /** Extra trees placed by structures (villages, shrine). */
  plant(list: [string, number, number, number][]) {
    const rnd = mulberry32(555);
    for (const [type, x, z, s] of list) this.add(type, x, z, s, rnd);
  }

  private buildMeshes() {
    const byType = new Map<string, FloraInstance[]>();
    for (const i of this.instances) {
      const list = byType.get(i.type);
      if (list) list.push(i);
      else byType.set(i.type, [i]);
    }
    const q = new Quaternion();
    const m = new Matrix4();
    const up = V(0, 1, 0);
    for (const [type, list] of byType) {
      const sp = this.species[type];
      const matrices = new Float32Array(list.length * 16);
      const xz = new Float32Array(list.length * 2);
      const tints = new Float32Array(list.length);
      list.forEach((inst, i) => {
        q.setFromAxisAngle(up, inst.rot);
        m.compose(V(inst.x, inst.y, inst.z), q, V(inst.s, inst.s, inst.s));
        m.toArray(matrices, i * 16);
        xz[i * 2] = inst.x;
        xz[i * 2 + 1] = inst.z;
        tints[i] = inst.tint;
      });
      const make = (part: { geo: BufferGeometry; mat: Material; shadow?: boolean }, shadow: boolean) => {
        const mesh = new InstancedMesh(part.geo, part.mat, list.length);
        mesh.frustumCulled = false;
        mesh.castShadow = shadow;
        mesh.receiveShadow = true;
        mesh.count = 0;
        const white = new Color(1, 1, 1);
        for (let i = 0; i < list.length; i++) mesh.setColorAt(i, white);
        this.group.add(mesh);
        return mesh;
      };
      this.layers.set(type, {
        matrices,
        xz,
        tints,
        count: list.length,
        near: sp.near.map((p) => make(p, p.shadow)),
        far: sp.far.map((p) => make(p, false)),
      });
    }
  }

  update(x: number, z: number, force = false, view: View | null = null) {
    if (!force && !viewChanged(this.view, view) && Math.hypot(x - this.lastX, z - this.lastZ) < 7) return;
    this.view = view;
    this.lastX = x;
    this.lastZ = z;
    for (const [type, layer] of this.layers) {
      const sp = this.species[type];
      const near2 = (sp.nearDist * this.distanceScale) ** 2;
      const far2 = (sp.farDist * this.distanceScale) ** 2;
      let n = 0;
      let f = 0;
      for (let i = 0; i < layer.count; i++) {
        const dx = layer.xz[i * 2] - x;
        const dz = layer.xz[i * 2 + 1] - z;
        const d2 = dx * dx + dz * dz;
        if (d2 > far2) continue;
        // Trees right around the player stay for their shadows; the rest only if visible.
        if (view && d2 > 26 * 26 && !inView(view, layer.xz[i * 2], layer.xz[i * 2 + 1])) continue;
        const isNear = d2 < near2;
        const slot = isNear ? n++ : f++;
        const tint = layer.tints[i];
        const src = layer.matrices.subarray(i * 16, i * 16 + 16);
        for (const mesh of isNear ? layer.near : layer.far) {
          (mesh.instanceMatrix.array as Float32Array).set(src, slot * 16);
          const colors = mesh.instanceColor!.array as Float32Array;
          colors[slot * 3] = tint;
          colors[slot * 3 + 1] = tint * (0.96 + (i % 5) * 0.02);
          colors[slot * 3 + 2] = tint * 0.98;
        }
      }
      for (const [meshes, count] of [
        [layer.near, n],
        [layer.far, f],
      ] as const) {
        for (const mesh of meshes) {
          mesh.count = count;
          mesh.visible = count > 0;
          // Upload only the part of the buffer that is in use.
          for (const [attr, size] of [
            [mesh.instanceMatrix, 16],
            [mesh.instanceColor!, 3],
          ] as const) {
            attr.clearUpdateRanges();
            if (count) attr.addUpdateRange(0, count * size);
            attr.needsUpdate = true;
          }
        }
      }
    }
  }

  setSeason(season: Season, instant: boolean, dt = 0) {
    const k = instant ? 1 : 1 - Math.exp(-dt * 0.5);
    for (const kind of Object.keys(SEASON_COLORS) as LeafKind[]) {
      const [hex, amount] = SEASON_COLORS[kind][season];
      (this.leafColor[kind].value as Color).lerp(tmpColor.set(hex), k);
      this.leafAmount[kind].value += (amount - this.leafAmount[kind].value) * k;
    }
  }
}

const tmpColor = new Color();
