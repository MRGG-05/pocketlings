import { attribute, float, length, smoothstep, uv, vec3, vec4 } from "three/tsl";
import {
  CircleGeometry,
  Color,
  DynamicDrawUsage,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicNodeMaterial,
  OctahedronGeometry,
  PointLight,
  Quaternion,
  Vector3,
} from "three/webgpu";
import { createOrbModel } from "../battle/director";
import { NPCS, type NpcDef } from "../data/npcs";
import type { Colliders } from "../world/colliders";
import type { Heightfield } from "../world/heightfield";
import { PICKUPS, type Pickup } from "../world/structures";
import { Character } from "./character";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type N = any;

export interface Npc {
  def: NpcDef;
  character: Character | null;
  position: Vector3;
  marker: Mesh | null;
  homeYaw: number;
}

const markerMaterials = new Map<number, MeshBasicNodeMaterial>();
function marker(color: number) {
  let mat = markerMaterials.get(color);
  if (!mat) {
    mat = new MeshBasicNodeMaterial();
    const c = new Color(color);
    mat.colorNode = vec4(vec3(c.r, c.g, c.b).mul(1.9), 1);
    markerMaterials.set(color, mat);
  }
  const mesh = new Mesh(new OctahedronGeometry(0.13, 0), mat);
  mesh.scale.set(1, 1.5, 1);
  return mesh;
}

export function createNpcs(hf: Heightfield, colliders: Colliders, group: Group): Npc[] {
  return NPCS.map((def) => {
    const position = new Vector3(def.x, hf.groundAt(def.x, def.z), def.z);
    if (def.role === "shrine") return { def, character: null, position, marker: null, homeYaw: 0 };
    const character = new Character({
      look: def.look,
      headwear: def.headwear,
      backpack: def.role === "trainer",
      pants: def.role === "professor" ? 0x6a4a7a : def.role === "healer" ? 0xc86a8a : undefined,
      eyes: def.role === "professor" ? 0x8a4ab0 : def.id === "mika" ? 0x1a5ab0 : 0x3a6a3a,
    });
    character.root.position.copy(position);
    character.root.rotation.y = def.facing;
    group.add(character.root);
    colliders.addCircle(def.x, def.z, 0.38);
    let mark: Mesh | null = null;
    const colors: Partial<Record<NpcDef["role"], number>> = { professor: 0xffc21e, healer: 0xff6f9f, shop: 0x3fa8ff, trainer: 0xff4a32 };
    const color = colors[def.role];
    if (color !== undefined) {
      mark = marker(color);
      mark.position.set(position.x, position.y + 2.15, position.z);
      group.add(mark);
    }
    return { def, character, position, marker: mark, homeYaw: def.facing };
  });
}

export interface PickupMesh {
  def: Pickup;
  mesh: Group;
  y: number;
}

export function createPickups(hf: Heightfield, group: Group): PickupMesh[] {
  return PICKUPS.map((def) => {
    const mesh = createOrbModel(def.item === "bonbon" ? "ultrakugel" : def.item === "kugel" ? "kugel" : "superkugel");
    const y = hf.groundAt(def.x, def.z) + 0.5;
    mesh.position.set(def.x, y, def.z);
    mesh.scale.setScalar(1.5);
    group.add(mesh);
    return { def, mesh, y };
  });
}

const MAX_BLOBS = 64;

/** Soft contact shadows that ground characters and creatures. */
export class ContactShadows {
  readonly mesh: InstancedMesh;
  private count = 0;
  private strength: InstancedBufferAttribute;
  private m = new Matrix4();
  private q = new Quaternion();
  private s = new Vector3();
  private p = new Vector3();
  private up = new Vector3(0, 1, 0);

  constructor() {
    const geo = new CircleGeometry(1, 24);
    geo.rotateX(-Math.PI / 2);
    this.strength = new InstancedBufferAttribute(new Float32Array(MAX_BLOBS), 1);
    this.strength.setUsage(DynamicDrawUsage);
    geo.setAttribute("aStrength", this.strength);
    const mat = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = -3;
    mat.polygonOffsetUnits = -3;
    const d: N = length((uv() as N).sub(0.5)).mul(2);
    mat.colorNode = vec4(vec3(0.02, 0.03, 0.06), 1);
    mat.opacityNode = smoothstep(0.1, 1, d).oneMinus().mul(attribute("aStrength", "float") as N).mul(float(0.62));
    this.mesh = new InstancedMesh(geo, mat, MAX_BLOBS);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.mesh.count = 0;
  }

  begin() {
    this.count = 0;
  }

  add(hf: Heightfield, x: number, y: number, z: number, radius: number) {
    if (this.count >= MAX_BLOBS) return;
    const ground = hf.groundAt(x, z);
    const lift = Math.max(0, y - ground);
    if (lift > 3) return;
    const [nx, ny, nz] = ground - hf.heightAt(x, z) > 0.05 ? [0, 1, 0] : hf.normalAt(x, z, 0.6);
    this.q.setFromUnitVectors(this.up, this.p.set(nx, ny, nz));
    const r = radius * (1 + lift * 0.25);
    this.m.compose(this.p.set(x, ground + 0.035, z), this.q, this.s.set(r, 1, r));
    this.mesh.setMatrixAt(this.count, this.m);
    this.strength.setX(this.count, 1 - lift / 3);
    this.count += 1;
  }

  end() {
    this.mesh.count = this.count;
    this.mesh.visible = this.count > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.strength.needsUpdate = true;
  }
}

/** A small pool of real lights that follows the closest lanterns at night. */
export class LanternLights {
  private lights: PointLight[] = [];
  private timer = 0;

  constructor(
    group: Group,
    private positions: Vector3[],
    count: number,
  ) {
    for (let i = 0; i < count; i++) {
      const light = new PointLight(0xffa94a, 0, 16, 1.8);
      this.lights.push(light);
      group.add(light);
    }
  }

  update(dt: number, focus: Vector3, night: number) {
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 0.6;
      const sorted = [...this.positions].sort((a, b) => a.distanceToSquared(focus) - b.distanceToSquared(focus));
      this.lights.forEach((l, i) => sorted[i] && l.position.copy(sorted[i]).add(new Vector3(0, 0.25, 0)));
    }
    for (const l of this.lights) l.intensity = night * 17;
  }
}
