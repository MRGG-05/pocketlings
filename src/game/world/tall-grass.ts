import { cameraPosition, cameraViewMatrix, dot, float, length, max, mix, normalize, positionGeometry, positionLocal, positionWorld, pow, sin, smoothstep, transformNormalByViewMatrix, varying, vec3, vec4 } from "three/tsl";
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardNodeMaterial,
  Quaternion,
  Vector3,
} from "three/webgpu";
import type { BiomeId } from "../types";
import type { Colliders } from "./colliders";
import type { Heightfield } from "./heightfield";
import { PATHS, pathDistance, streetDistance } from "./layout";
import { mulberry32 } from "./noise";
import { U } from "./uniforms";

type N = any;

/** A patch of tall grass: wild Pokemuns hide only here, like in the classics. */
export interface GrassPatch {
  x: number;
  z: number;
  r: number;
  biome: BiomeId;
  phase: number;
}

/** Random patches per landscape, in addition to the ones beside the paths. */
const PER_BIOME: Partial<Record<BiomeId, number>> = {
  meadow: 34,
  forest: 30,
  snow: 18,
  autumn: 30,
  heath: 28,
  swamp: 30,
  island: 22,
  ash: 14,
  village: 6,
  town: 5,
  coast: 14,
  lake: 12,
  river: 16,
  desert: 16,
  canyon: 14,
  mountain: 18,
  volcano: 14,
};

/** Blade tip colour per landscape (linear RGB). */
const TINT: Record<BiomeId, [number, number, number]> = {
  meadow: [0.07, 0.4, 0.04],
  village: [0.08, 0.43, 0.05],
  town: [0.08, 0.42, 0.06],
  forest: [0.03, 0.26, 0.09],
  snow: [0.42, 0.62, 0.66],
  autumn: [0.62, 0.22, 0.02],
  heath: [0.34, 0.16, 0.36],
  swamp: [0.07, 0.17, 0.1],
  island: [0.09, 0.44, 0.08],
  ash: [0.22, 0.1, 0.07],
  coast: [0.2, 0.44, 0.04],
  sea: [0.05, 0.3, 0.2],
  lake: [0.06, 0.34, 0.16],
  river: [0.07, 0.36, 0.15],
  desert: [0.55, 0.36, 0.05],
  canyon: [0.62, 0.22, 0.04],
  mountain: [0.28, 0.52, 0.5],
  volcano: [0.5, 0.08, 0.02],
};

const CHUNK = 64;
const TUFTS_PER_M2 = 3.6;

function edge(p: GrassPatch, angle: number) {
  return p.r * (1 + 0.16 * Math.sin(angle * 3 + p.phase) + 0.09 * Math.sin(angle * 5 + p.phase * 2.3));
}

function inside(p: GrassPatch, x: number, z: number) {
  const dx = x - p.x;
  const dz = z - p.z;
  const d = Math.hypot(dx, dz);
  return d < p.r * 1.3 && d <= edge(p, Math.atan2(dz, dx));
}

/** One tuft: nine blades leaning outwards, one unit tall. */
function tuftGeometry() {
  const pos: number[] = [];
  const blades = 9;
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2 + (i % 2) * 0.35;
    const off = i === 0 ? 0 : 0.1 + (i % 3) * 0.08;
    const h = 0.72 + ((i * 5) % 7) * 0.047;
    const lean = 0.1 + (i % 4) * 0.06;
    const ox = Math.cos(a) * off;
    const oz = Math.sin(a) * off;
    const fx = Math.cos(a);
    const fz = Math.sin(a);
    const pt = (side: number, y: number, out: number) => [ox - fz * side + fx * out, y, oz + fx * side + fz * out];
    const l = pt(-0.068, 0, 0);
    const r = pt(0.068, 0, 0);
    const ml = pt(-0.052, 0.56 * h, lean * 0.4);
    const mr = pt(0.052, 0.56 * h, lean * 0.4);
    const t = pt(0, h, lean * 1.25);
    pos.push(...l, ...r, ...ml, ...ml, ...r, ...mr, ...ml, ...mr, ...t);
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  geo.computeVertexNormals();
  return geo;
}

function grassMaterial() {
  const h: N = (positionGeometry as N).y;
  const material = new MeshStandardNodeMaterial({ side: DoubleSide, metalness: 0, roughness: 0.82 });
  // Instance colours multiply this dark-root to bright-tip gradient.
  const shade: N = varying(mix(float(0.34), float(1.25), pow(h, 1.4)).mul(float(1).sub(U.wetness.mul(0.2))));
  material.colorNode = vec4(mix(vec3(shade), vec3(0.85, 0.9, 1), U.snowCover.mul(h).mul(0.5)), 1);
  const base: N = positionLocal;
  const sway: N = sin(U.time.mul(2.2).add(base.x.mul(0.55)).add(base.z.mul(0.4)))
    .mul(0.65)
    .add(sin(U.time.mul(3.9).add(base.x.mul(1.4)).sub(base.z.mul(1.1))).mul(0.25));
  const bend: N = sway.add(0.5).mul(U.windStrength.mul(0.9).add(0.25)).mul(h.mul(h)).mul(0.11);
  const away: N = base.xz.sub(U.playerPos.xz);
  const dist: N = length(away);
  const push: N = smoothstep(0.2, 1.05, dist).oneMinus();
  const shove: N = away.div(dist.add(0.001)).mul(push.mul(0.42).mul(h));
  const wind: N = U.windDir;
  material.positionNode = base.add(vec3(wind.x.mul(bend).add(shove.x), push.mul(h).mul(-0.24), wind.y.mul(bend).add(shove.y)));
  material.normalNode = transformNormalByViewMatrix(vec3(0, 1, 0), cameraViewMatrix);
  const view: N = normalize((positionWorld as N).sub(cameraPosition));
  const back: N = pow(max(dot(view, U.sunDir), 0), 4).mul(U.sunStrength);
  material.emissiveNode = vec3(shade).mul(U.sunColor).mul(back.mul(h).mul(0.16)).mul(vec3(0.5, 0.8, 0.2));
  return material;
}

interface Chunk {
  mesh: InstancedMesh;
  x: number;
  z: number;
  total: number;
}

export class TallGrass {
  readonly group = new Group();
  readonly patches: GrassPatch[] = [];
  private chunks: Chunk[] = [];
  private range = 130;

  constructor(
    private hf: Heightfield,
    private colliders: Colliders,
  ) {
    this.plant();
    this.build();
    // Layer 1: small things the water mirror does not need to draw again.
    this.group.traverse((o) => o.layers.set(1));
  }

  /** The patch under a position, or null outside tall grass. */
  patchAt(x: number, z: number): GrassPatch | null {
    for (const p of this.patches) if (Math.abs(p.x - x) < 12 && Math.abs(p.z - z) < 12 && inside(p, x, z)) return p;
    return null;
  }

  update(focus: Vector3) {
    for (const c of this.chunks) c.mesh.visible = Math.hypot(c.x - focus.x, c.z - focus.z) < this.range;
  }

  /** 0..1: thins the tufts on slow hardware; patches keep their size. */
  setDetail(distanceScale: number, density: number) {
    this.range = 55 + 80 * distanceScale;
    const share = Math.max(0.55, Math.min(1, 0.4 + density * 0.75));
    for (const c of this.chunks) c.mesh.count = Math.floor(c.total * share);
  }

  private fits(p: GrassPatch, reeds: boolean) {
    const { hf } = this;
    if (pathDistance(p.x, p.z, p.r + 3) < p.r + 0.8 || streetDistance(p.x, p.z, p.r + 3) < p.r + 0.8) return false;
    if (Math.hypot(p.x, p.z - 62) < p.r + 16 || Math.hypot(p.x + 60, p.z - 385) < p.r + 12) return false;
    let blocked = 0;
    let wet = 0;
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const d = i === 8 ? 0 : p.r * 0.85;
      const x = p.x + Math.cos(a) * d;
      const z = p.z + Math.sin(a) * d;
      if (hf.slopeAt(x, z) > 0.6) return false;
      if (this.colliders.blocked(x, z, 0.35)) blocked++;
      const water = hf.waterAt(x, z);
      if (water !== null) {
        if (water - hf.heightAt(x, z) > (reeds ? 0.45 : 0.02)) wet++;
      }
    }
    if (blocked > 2 || wet > (reeds ? 3 : 0)) return false;
    return !this.patches.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < q.r + p.r + 2.5);
  }

  private tryPatch(x: number, z: number, r: number, phase: number, biome?: BiomeId) {
    if (Math.abs(x) > 590 || Math.abs(z) > 590) return false;
    const found = this.hf.biome(x, z);
    if (found === "sea" || (biome && found !== biome)) return false;
    const patch = { x, z, r, phase, biome: found };
    if (!this.fits(patch, found === "lake" || found === "river")) return false;
    this.patches.push(patch);
    return true;
  }

  private plant() {
    const rnd = mulberry32(1510);
    // Beside every path, so the first patch is never far away.
    for (const path of PATHS) {
      let walked = 14;
      let side = 1;
      for (let i = 0; i < path.points.length - 1; i++) {
        const [ax, az] = path.points[i];
        const [bx, bz] = path.points[i + 1];
        const len = Math.hypot(bx - ax, bz - az);
        const nx = -(bz - az) / len;
        const nz = (bx - ax) / len;
        for (; walked < len; walked += 24) {
          const t = walked / len;
          const r = 3.6 + rnd() * 2.2;
          for (const s of [side, -side]) {
            const off = (r + 2.2 + rnd() * 3) * s;
            if (this.tryPatch(ax + (bx - ax) * t + nx * off, az + (bz - az) * t + nz * off, r, rnd() * 6.3)) break;
          }
          side = -side;
        }
        walked -= len;
      }
    }
    const missing = new Map(Object.entries(PER_BIOME) as [BiomeId, number][]);
    for (let i = 0; i < 60000 && missing.size; i++) {
      const x = rnd() * 1180 - 590;
      const z = rnd() * 1180 - 590;
      const biome = this.hf.biome(x, z);
      const left = missing.get(biome);
      if (!left) continue;
      const shore = biome === "lake" || biome === "river";
      const r = shore ? 2.6 + rnd() * 2 : 3.8 + rnd() * 3;
      if (!this.tryPatch(x, z, r, rnd() * 6.3, biome)) continue;
      if (left === 1) missing.delete(biome);
      else missing.set(biome, left - 1);
    }
  }

  private build() {
    const rnd = mulberry32(77);
    const cells = new Map<string, { m: Matrix4; c: Color }[]>();
    const q = new Quaternion();
    const up = new Vector3(0, 1, 0);
    const pos = new Vector3();
    const scale = new Vector3();
    const step = 1 / Math.sqrt(TUFTS_PER_M2);
    for (const p of this.patches) {
      const key = `${Math.floor(p.x / CHUNK)},${Math.floor(p.z / CHUNK)}`;
      let list = cells.get(key);
      if (!list) cells.set(key, (list = []));
      const tint = TINT[p.biome];
      const reach = p.r * 1.3;
      for (let gx = -reach; gx <= reach; gx += step) {
        for (let gz = -reach; gz <= reach; gz += step) {
          const x = p.x + gx + (rnd() - 0.5) * step * 0.8;
          const z = p.z + gz + (rnd() - 0.5) * step * 0.8;
          if (!inside(p, x, z) || pathDistance(x, z, 2) < 1.1) continue;
          const ground = this.hf.groundAt(x, z);
          const water = this.hf.waterAt(x, z);
          if (water !== null && water - ground > 0.55) continue;
          const rim = Math.hypot(x - p.x, z - p.z) / p.r;
          const s = 0.9 + rnd() * 0.3;
          q.setFromAxisAngle(up, rnd() * Math.PI * 2);
          const tall = (1.04 + rnd() * 0.2) * (rim > 0.85 ? 0.82 : 1) * (p.biome === "lake" || p.biome === "river" ? 1.15 : 1);
          const m = new Matrix4().compose(pos.set(x, ground - 0.04, z), q, scale.set(s, tall, s));
          const v = 0.86 + rnd() * 0.28;
          list.push({ m, c: new Color().setRGB(tint[0] * v, tint[1] * v, tint[2] * v) });
        }
      }
    }
    const geo = tuftGeometry();
    const material = grassMaterial();
    for (const list of cells.values()) {
      // Shuffled, so that drawing fewer tufts thins every patch evenly.
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
      const mesh = new InstancedMesh(geo, material, list.length);
      let x = 0;
      let z = 0;
      list.forEach((item, i) => {
        mesh.setMatrixAt(i, item.m);
        mesh.setColorAt(i, item.c);
        x += item.m.elements[12];
        z += item.m.elements[14];
      });
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      this.group.add(mesh);
      this.chunks.push({ mesh, x: x / list.length, z: z / list.length, total: list.length });
    }
  }
}
