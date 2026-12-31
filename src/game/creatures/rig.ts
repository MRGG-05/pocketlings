import {
  attribute,
  cameraPosition,
  cameraViewMatrix,
  clamp,
  dot,
  float,
  length,
  modelWorldMatrix,
  normalLocal,
  normalView,
  normalize,
  smoothstep,
  positionLocal,
  positionViewDirection,
  pow,
  sin,
  uniform,
  vec3,
  vec4,
} from "three/tsl";
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  DataTexture,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicNodeMaterial,
  MeshToonNodeMaterial,
  NearestFilter,
  Quaternion,
  RGBAFormat,
  SphereGeometry,
  UnsignedByteType,
  Vector3,
} from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { tube } from "../world/flora";
import { simplex2 } from "../world/noise";
import { U } from "../world/uniforms";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type N = any;
export type V3 = [number, number, number];

function createMaterials() {
  const steps = [120, 165, 228, 255];
  const data = new Uint8Array(steps.length * 4);
  steps.forEach((v, i) => data.set([v, v, v, 255], i * 4));
  const gradient = new DataTexture(data, steps.length, 1, RGBAFormat, UnsignedByteType);
  gradient.minFilter = NearestFilter;
  gradient.magFilter = NearestFilter;
  gradient.needsUpdate = true;

  const vColor: N = attribute("color", "vec3");

  const solid = new MeshToonNodeMaterial();
  solid.gradientMap = gradient;
  solid.colorNode = vec4(vColor, 1);
  const rim: N = pow(float(1).sub(clamp(dot(normalView, positionViewDirection), 0, 1)), 3);
  // A small glossy highlight towards the sun, like hand painted anime figures.
  const sunView: N = (cameraViewMatrix as N).mul(vec4(U.sunDir, 0)).xyz;
  const half: N = normalize(sunView.add(positionViewDirection));
  const gloss: N = smoothstep(0.93, 0.975, dot(normalView, half)).mul(U.sunStrength).mul(0.16);
  solid.emissiveNode = vColor
    .mul(rim.mul(U.skyLight.mul(0.95).add(U.sunColor.mul(U.sunStrength).mul(0.55))).add(0.045))
    .add((U.sunColor as N).mul(gloss));

  const glow = new MeshBasicNodeMaterial();
  glow.colorNode = vec4(vColor.mul(float(2.1).add(sin(U.time.mul(11).add((positionLocal as N).y.mul(23))).mul(0.3))), 1);

  const shine = new MeshBasicNodeMaterial();
  shine.colorNode = vec4(vColor, 1);

  const outlineWidth = uniform(0.009);
  const outline = new MeshBasicNodeMaterial({ side: BackSide });
  const world: N = (modelWorldMatrix as N).mul(vec4(positionLocal, 1)).xyz;
  const scale: N = clamp(length(cameraPosition.sub(world)).mul(0.085), 0.55, 1.45);
  outline.positionNode = (positionLocal as N).add((normalLocal as N).normalize().mul(outlineWidth.mul(scale)));
  outline.colorNode = vec4(vec3(0.045, 0.025, 0.05), 1);

  const flash = new MeshBasicNodeMaterial();
  flash.colorNode = vec4(vec3(2.4, 2.4, 2.4), 1);

  return { solid, glow, shine, outline, flash, outlineWidth };
}

let shared: ReturnType<typeof createMaterials> | null = null;
export function toonMaterials() {
  return (shared ??= createMaterials());
}

export function setOutlines(enabled: boolean) {
  const m = toonMaterials();
  m.outline.visible = enabled;
}

type Layer = "solid" | "glow" | "shine";

interface PartDef {
  pivot: V3;
  parent: string;
  geo: Record<Layer, BufferGeometry[]>;
}

export interface Model {
  root: Group;
  parts: Record<string, Group>;
  meshes: { mesh: Mesh; layer: Layer | "outline" }[];
  height: number;
}

/**
 * Builds a jointed figure from smooth primitives. Geometry of one joint is merged
 * into a single mesh with vertex colors plus an inverted hull outline.
 */
export class Rig {
  private parts = new Map<string, PartDef>();
  private color = new Color();

  constructor(
    private k = 1,
    private hueShift = 0,
  ) {
    this.joint("body", [0, 0, 0]);
  }

  joint(name: string, pivot: V3, parent = "root") {
    this.parts.set(name, { pivot: [pivot[0] * this.k, pivot[1] * this.k, pivot[2] * this.k], parent, geo: { solid: [], glow: [], shine: [] } });
    return this;
  }

  private v(p: V3) {
    return new Vector3(p[0] * this.k, p[1] * this.k, p[2] * this.k);
  }

  private add(part: string, geo: BufferGeometry, hex: number, layer: Layer) {
    const def = this.parts.get(part) ?? this.parts.get("body")!;
    const g = geo.index ? geo.toNonIndexed() : geo;
    this.color.set(hex);
    if (this.hueShift) {
      const hsl = { h: 0, s: 0, l: 0 };
      this.color.getHSL(hsl);
      if (hsl.s > 0.25 && hsl.l > 0.08) this.color.setHSL((hsl.h + this.hueShift) % 1, hsl.s, hsl.l);
    }
    const count = g.attributes.position.count;
    const colors = new Float32Array(count * 3);
    const normals = g.attributes.normal;
    const positions = g.attributes.position;
    for (let i = 0; i < count; i++) {
      this.color.toArray(colors, i * 3);
      if (layer !== "solid" || !normals) continue;
      // Baked soft light: brighter on top, darker underneath and near the ground.
      const up = normals.getY(i);
      const ground = Math.min(1, Math.max(0, positions.getY(i) / (0.16 * this.k)));
      const shade = (1 + Math.max(0, up) * 0.14 - Math.max(0, -up) * 0.26) * (0.82 + 0.18 * ground);
      for (let c = 0; c < 3; c++) colors[i * 3 + c] *= shade;
    }
    g.setAttribute("color", new BufferAttribute(colors, 3));
    if (g.attributes.uv) g.deleteAttribute("uv");
    g.translate(-def.pivot[0], -def.pivot[1], -def.pivot[2]);
    def.geo[layer].push(g);
  }

  /** Ellipsoid with independent radii. */
  ball(part: string, hex: number, c: V3, radii: V3 | number, rot: V3 = [0, 0, 0], layer: Layer = "solid", detail = 1) {
    const r: V3 = typeof radii === "number" ? [radii, radii, radii] : radii;
    const big = Math.max(...r) * this.k;
    const seg = big > 0.12 ? 36 : big > 0.04 ? 24 : 12;
    const g = new SphereGeometry(1, Math.round(seg * detail), Math.round(seg * 0.75 * detail));
    g.scale(r[0] * this.k, r[1] * this.k, r[2] * this.k);
    if (rot[0]) g.rotateX(rot[0]);
    if (rot[2]) g.rotateZ(rot[2]);
    if (rot[1]) g.rotateY(rot[1]);
    const p = this.v(c);
    g.translate(p.x, p.y, p.z);
    this.add(part, g, hex, layer);
    return this;
  }

  cone(part: string, hex: number, base: V3, tip: V3, radius: number, layer: Layer = "solid", segments = 18, flatten = 1) {
    const a = this.v(base);
    const b = this.v(tip);
    const dir = b.clone().sub(a);
    const len = dir.length();
    const g = new ConeGeometry(radius * this.k, len, segments, 1, false);
    g.scale(1, 1, flatten);
    g.translate(0, len / 2, 0);
    g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize()));
    g.translate(a.x, a.y, a.z);
    this.add(part, g, hex, layer);
    return this;
  }

  /** Smooth tapered tube with rounded ends. */
  tube(part: string, hex: number, points: V3[], radii: number[], layer: Layer = "solid") {
    const pts = points.map((p) => this.v(p));
    // Subdivide for smooth curves.
    const fine: Vector3[] = [];
    const rad: number[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[Math.min(pts.length - 1, i + 2)];
      for (let s = 0; s < 5; s++) {
        const t = s / 5;
        const t2 = t * t;
        const t3 = t2 * t;
        const out = new Vector3();
        for (const axis of ["x", "y", "z"] as const) {
          out[axis] =
            0.5 *
            (2 * p1[axis] +
              (-p0[axis] + p2[axis]) * t +
              (2 * p0[axis] - 5 * p1[axis] + 4 * p2[axis] - p3[axis]) * t2 +
              (-p0[axis] + 3 * p1[axis] - 3 * p2[axis] + p3[axis]) * t3);
        }
        fine.push(out);
        rad.push((radii[i] + (radii[i + 1] - radii[i]) * t) * this.k);
      }
    }
    fine.push(pts[pts.length - 1]);
    rad.push(radii[radii.length - 1] * this.k);
    this.add(part, tube(fine, rad, 14), hex, layer);
    for (const [p, r] of [
      [fine[0], rad[0]],
      [fine[fine.length - 1], rad[rad.length - 1]],
    ] as const) {
      const cap = new SphereGeometry(r * 0.99, 10, 8).translate(p.x, p.y, p.z);
      this.add(part, cap, hex, layer);
    }
    return this;
  }

  limb(part: string, hex: number, from: V3, to: V3, r1: number, r2 = r1) {
    return this.tube(part, hex, [from, to], [r1, r2]);
  }

  rock(part: string, hex: number, c: V3, radii: V3, seed: number, detail = 1, roughness = 0.24) {
    const g = new IcosahedronGeometry(1, detail);
    const pos = g.attributes.position;
    const p = new Vector3();
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i);
      const n = 1 + simplex2(p.x * 2.1 + seed, p.y * 2.1 + p.z * 1.6) * roughness;
      pos.setXYZ(i, p.x * n, p.y * n, p.z * n);
    }
    g.computeVertexNormals();
    g.scale(radii[0] * this.k, radii[1] * this.k, radii[2] * this.k);
    const v = this.v(c);
    g.translate(v.x, v.y, v.z);
    this.add(part, g, hex, "solid");
    return this;
  }

  /** Big glossy anime eye with highlights, facing along `yaw` (0 = +Z). */
  eye(part: string, c: V3, size: number, yaw = 0, iris?: number) {
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const rx = fz;
    const rz = -fx;
    const at = (side: number, up: number, depth: number): V3 => [
      c[0] + rx * side * size + fx * depth * size,
      c[1] + up * size,
      c[2] + rz * side * size + fz * depth * size,
    ];
    this.ball(part, 0x1a1020, c, [size * 0.78, size, size * 0.45], [0, yaw, 0]);
    if (iris !== undefined) this.ball(part, iris, at(0, -0.2, 0.28), [size * 0.55, size * 0.6, size * 0.24], [0, yaw, 0], "shine");
    this.ball(part, 0x1a1020, at(0, -0.05, 0.4), [size * 0.3, size * 0.4, size * 0.14], [0, yaw, 0], "shine");
    this.ball(part, 0xffffff, at(0.24, 0.42, 0.45), size * 0.26, [0, yaw, 0], "shine");
    this.ball(part, 0xffffff, at(-0.22, -0.38, 0.46), size * 0.12, [0, yaw, 0], "shine");
    return this;
  }

  build(): Model {
    const materials = toonMaterials();
    const root = new Group();
    const groups: Record<string, Group> = {};
    const meshes: Model["meshes"] = [];
    let height = 0;
    for (const [name, def] of this.parts) {
      const g = new Group();
      g.name = name;
      groups[name] = g;
      for (const layer of ["solid", "glow", "shine"] as Layer[]) {
        if (!def.geo[layer].length) continue;
        const geo = mergeGeometries(def.geo[layer])!;
        geo.computeBoundingBox();
        geo.computeBoundingSphere();
        height = Math.max(height, geo.boundingBox!.max.y + def.pivot[1]);
        const mesh = new Mesh(geo, materials[layer]);
        mesh.castShadow = layer === "solid";
        mesh.receiveShadow = false;
        g.add(mesh);
        meshes.push({ mesh, layer });
        if (layer === "solid") {
          const line = new Mesh(geo, materials.outline);
          g.add(line);
          meshes.push({ mesh: line, layer: "outline" });
        }
      }
    }
    for (const [name, def] of this.parts) {
      const parent = def.parent === "root" ? null : this.parts.get(def.parent);
      const origin = parent ? parent.pivot : [0, 0, 0];
      groups[name].position.set(def.pivot[0] - origin[0], def.pivot[1] - origin[1], def.pivot[2] - origin[2]);
      (parent ? groups[def.parent] : root).add(groups[name]);
    }
    return { root, parts: groups, meshes, height };
  }
}

export function disposeModel(model: Model) {
  for (const { mesh, layer } of model.meshes) if (layer !== "outline") mesh.geometry.dispose();
}
