// Ambient life: butterflies fluttering around the player and bird flocks in the sky.
import {
  abs,
  attribute,
  cos,
  float,
  instanceIndex,
  mod,
  positionGeometry,
  positionLocal,
  select,
  sign,
  sin,
  smoothstep,
  step,
  texture,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicNodeMaterial,
  Quaternion,
  Vector3,
} from "three/webgpu";
import { mulberry32 } from "./noise";
import { worldToUV } from "./terrain";
import { U } from "./uniforms";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type N = any;

const BUTTERFLIES = 46;
const TILE = 46;

function butterflies(height: DataTexture) {
  const pos: number[] = [];
  const part: number[] = [];
  const tri = (kind: number, ...v: number[]) => {
    pos.push(...v);
    part.push(kind, kind, kind);
  };
  for (const s of [1, -1]) {
    tri(0, 0, 0, 0.03, s * 0.13, 0, 0.1, s * 0.11, 0, -0.01);
    tri(1, 0, 0, 0.0, s * 0.11, 0, -0.01, s * 0.07, 0, -0.085);
  }
  tri(2, 0, 0.004, 0.07, 0.01, 0.004, -0.06, -0.01, 0.004, -0.06);

  const geo = new InstancedBufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute("aPart", new BufferAttribute(new Float32Array(part), 1));
  const rnd = mulberry32(77);
  const offsets = new Float32Array(BUTTERFLIES * 2);
  const randoms = new Float32Array(BUTTERFLIES * 4);
  for (let i = 0; i < BUTTERFLIES; i++) {
    offsets.set([rnd() * TILE, rnd() * TILE], i * 2);
    randoms.set([rnd(), rnd(), rnd(), rnd()], i * 4);
  }
  geo.setAttribute("aOffset", new InstancedBufferAttribute(offsets, 2));
  geo.setAttribute("aRand", new InstancedBufferAttribute(randoms, 4));
  geo.instanceCount = BUTTERFLIES;

  const off: N = attribute("aOffset", "vec2");
  const r: N = attribute("aRand", "vec4");
  const p: N = positionGeometry;
  const t: N = U.time;
  const centre: N = U.playerPos.xz;
  const drift: N = vec2(sin(t.mul(0.35).add(r.x.mul(6.283))), cos(t.mul(0.29).add(r.y.mul(6.283)))).mul(3);
  const w: N = (mod as N)(off.add(drift).sub(centre).add(TILE / 2), float(TILE)).sub(TILE / 2).add(centre);
  const ground: N = (texture(height, worldToUV(w)) as N).level(0).r;

  const flap: N = sin(t.mul(r.z.mul(6).add(13)).add(r.w.mul(6.283))).mul(0.95);
  const span: N = abs(p.x);
  const lx: N = span.mul(cos(flap)).mul(sign(p.x));
  const ly: N = span.mul(sin(flap));
  const yaw: N = r.y.mul(6.283).add(sin(t.mul(0.4).add(r.z.mul(9))).mul(1.8));
  const c: N = cos(yaw);
  const s: N = sin(yaw);
  // Only on bright, dry days.
  const visible: N = smoothstep(0.1, 0.35, U.nightFactor)
    .oneMinus()
    .mul(float(1).sub(U.rain.mul(2)).clamp(0, 1))
    .mul(float(1).sub(U.snowCover.mul(2.5)).clamp(0, 1))
    .mul(step(0.4, ground))
    .mul(smoothstep(TILE * 0.36, TILE * 0.5, w.sub(centre).length()).oneMinus());
  const size: N = r.w.mul(0.35).add(0.65).mul(visible);
  const y: N = ground.add(0.5).add(r.w.mul(1.3)).add(sin(t.mul(1.7).add(r.x.mul(9))).mul(0.32)).add(sin(t.mul(5).add(r.y.mul(9))).mul(0.05));

  const material = new MeshBasicNodeMaterial({ side: DoubleSide });
  material.positionNode = vec3(
    w.x.add(lx.mul(c).add(p.z.mul(s)).mul(size)),
    y.add(ly.add(p.y).mul(size)),
    w.y.add(p.z.mul(c).sub(lx.mul(s)).mul(size)),
  );
  const pick: N = r.z.mul(5);
  const wing: N = select(
    pick.lessThan(1),
    vec3(1.0, 0.45, 0.05),
    select(pick.lessThan(2), vec3(0.12, 0.45, 1.0), select(pick.lessThan(3), vec3(1.0, 0.86, 0.12), select(pick.lessThan(4), vec3(0.96, 0.95, 0.92), vec3(0.95, 0.25, 0.6)))),
  );
  const kind: N = attribute("aPart", "float");
  const color: N = varying(select(kind.lessThan(0.5), wing, select(kind.lessThan(1.5), wing.mul(0.72), vec3(0.06, 0.04, 0.05))));
  material.colorNode = vec4(color.mul(U.skyLight.mul(0.35).add(0.72)), 1);

  const mesh = new Mesh(geo, material);
  mesh.frustumCulled = false;
  return mesh;
}

// ---------------------------------------------------------------------------
// Birds
// ---------------------------------------------------------------------------

const PER_FLOCK = 9;

function birdGeometry() {
  const tris = [
    // wings
    0, 0, 0.14, 0.62, 0, -0.09, 0, 0, -0.08,
    0, 0, 0.14, 0, 0, -0.08, -0.62, 0, -0.09,
    // body and tail
    0, 0.05, 0.3, 0.07, 0, 0, -0.07, 0, 0,
    0, 0, -0.04, 0.1, 0, -0.3, -0.1, 0, -0.3,
  ];
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Float32Array(tris), 3));
  geo.computeVertexNormals();
  return geo;
}

interface Flock {
  x: number;
  z: number;
  y: number;
  radius: number;
  speed: number;
  phase: number;
}

function birdMesh(color: [number, number, number], flocks: number) {
  const material = new MeshBasicNodeMaterial({ side: DoubleSide });
  const flap: N = sin(U.time.mul(6.5).add(float(instanceIndex).mul(1.9)));
  const lift: N = (abs((positionGeometry as N).x) as N).mul(flap).mul(0.75);
  material.positionNode = (positionLocal as N).add(vec3(0, lift, 0));
  const light: N = (U.skyLight as N).mul(0.5).add(0.6);
  material.colorNode = vec4((vec3(...color) as N).mul(light), 1);
  const mesh = new InstancedMesh(birdGeometry(), material, flocks * PER_FLOCK);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  return mesh;
}

export class Ambient {
  readonly group = new Group();
  private gulls: { mesh: InstancedMesh; flocks: Flock[] }[];
  private m = new Matrix4();
  private q = new Quaternion();
  private p = new Vector3();
  private s = new Vector3();
  private up = new Vector3(0, 1, 0);

  constructor(height: DataTexture) {
    this.group.add(butterflies(height));
    this.gulls = [
      {
        mesh: birdMesh([0.92, 0.94, 0.98], 2),
        flocks: [
          { x: -60, z: 420, y: 26, radius: 55, speed: 0.13, phase: 0 },
          { x: 224, z: 468, y: 48, radius: 45, speed: 0.17, phase: 2 },
        ],
      },
      {
        mesh: birdMesh([0.12, 0.13, 0.19], 3),
        flocks: [
          { x: 0, z: 60, y: 44, radius: 85, speed: 0.09, phase: 1 },
          { x: -300, z: 20, y: 40, radius: 70, speed: 0.11, phase: 4 },
          { x: 300, z: 260, y: 78, radius: 90, speed: 0.08, phase: 3 },
        ],
      },
    ];
    for (const g of this.gulls) this.group.add(g.mesh);
    this.update(0);
  }

  update(time: number) {
    const awake = U.nightFactor.value < 0.55 && U.rain.value < 0.45;
    for (const { mesh, flocks } of this.gulls) {
      mesh.visible = awake;
      if (!awake) continue;
      let k = 0;
      for (const f of flocks) {
        const a = time * f.speed + f.phase;
        const heading = Math.atan2(-Math.sin(a), Math.cos(a));
        const fx = Math.sin(heading);
        const fz = Math.cos(heading);
        for (let i = 0; i < PER_FLOCK; i++) {
          const row = Math.ceil(i / 2);
          const side = i % 2 ? 1 : -1;
          const back = row * 2.1 + Math.sin(time * 0.7 + i) * 0.4;
          const lateral = side * row * 1.7;
          this.p.set(
            f.x + Math.cos(a) * f.radius - fx * back + fz * lateral,
            f.y + Math.sin(time * 0.31 + f.phase) * 4 + Math.sin(time * 1.3 + i * 2) * 0.45,
            f.z + Math.sin(a) * f.radius - fz * back - fx * lateral,
          );
          this.q.setFromAxisAngle(this.up, heading);
          this.m.compose(this.p, this.q, this.s.setScalar(1.15));
          mesh.setMatrixAt(k++, this.m);
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
