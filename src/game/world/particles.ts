import {
  attribute,
  cos,
  float,
  fract,
  length,
  mix,
  mod,
  positionGeometry,
  sin,
  smoothstep,
  texture,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import {
  AdditiveBlending,
  BufferAttribute,
  Color,
  DataTexture,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshBasicNodeMaterial,
  Vector3,
} from "three/webgpu";
import type { Season } from "../types";
import { VOLCANO } from "./layout";
import { mulberry32 } from "./noise";
import { worldToUV } from "./terrain";
import type { DetailTextures } from "./textures";
import { U } from "./uniforms";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type N = any;

const rnd = mulberry32(808);
const vary = (node: N): N => varying(node) as N;

function billboards(count: number, origins?: Vector3[]) {
  const geo = new InstancedBufferGeometry();
  geo.setAttribute(
    "position",
    new BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3),
  );
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < seeds.length; i++) seeds[i] = rnd();
  geo.setAttribute("aSeed", new InstancedBufferAttribute(seeds, 4));
  if (origins) {
    const data = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) origins[i % origins.length].toArray(data, i * 3);
    geo.setAttribute("aOrigin", new InstancedBufferAttribute(data, 3));
  }
  geo.instanceCount = count;
  return geo;
}

function particleMesh(geo: InstancedBufferGeometry, position: N, color: N, opacity: N, additive = false) {
  const mat = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide });
  if (additive) mat.blending = AdditiveBlending;
  mat.positionNode = position;
  mat.colorNode = vec4(color, 1);
  mat.opacityNode = opacity;
  const mesh = new Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return mesh;
}

/** Wraps a random position into a box that follows the camera. */
const wrapAround = (base: N, centre: N, size: number): N => (mod as N)(base.sub(centre).add(size / 2), float(size)).sub(size / 2).add(centre);

export class ParticleSystems {
  readonly group = new Group();
  private rainMesh: Mesh;
  private splashMesh: Mesh;
  private snowMesh: Mesh;
  private fallingMesh: Mesh;
  private fireflyMesh: Mesh;
  private snowAmount = uniform(0);
  private fallAmount = uniform(1);
  private fallA = uniform(new Color("#ffb7d5"));
  private fallB = uniform(new Color("#ffe3ee"));
  private fireflyAmount = uniform(0);

  constructor(
    heightTex: DataTexture,
    detail: DetailTextures,
    origins: { chimneys: Vector3[]; flames: Vector3[]; waterfall: Vector3; craterY: number },
    density: number,
  ) {
    const t: N = U.time;
    const p: N = positionGeometry;
    const seed: N = attribute("aSeed", "vec4");
    const cuv: N = p.xy.add(0.5);
    const disc: N = smoothstep(0.08, 0.5, length(p.xy)).oneMinus();
    const drift: N = U.windDir.mul(U.windStrength);
    const daylight: N = float(1).sub(U.nightFactor.mul(0.72));

    // Rain streaks.
    {
      const base: N = seed.xyz.mul(vec3(46, 26, 46));
      const speed: N = seed.w.mul(8).add(19);
      const x: N = wrapAround(base.x.add(t.mul(drift.x).mul(5)), U.camPos.x, 46);
      const z: N = wrapAround(base.z.add(t.mul(drift.y).mul(5)), U.camPos.z, 46);
      const y: N = (mod as N)(base.y.sub(t.mul(speed)), float(26)).add(U.camPos.y).sub(11);
      const up: N = vec3(drift.x.mul(0.22), 1, drift.y.mul(0.22));
      const position: N = vec3(x, y, z).add(U.camRight.mul(p.x.mul(0.022))).add(up.mul(p.y.mul(0.75)));
      const alpha: N = U.rain.mul(0.42).mul(smoothstep(0.0, 0.5, p.x.abs()).oneMinus()).mul(smoothstep(0.15, 0.5, p.y.abs()).oneMinus());
      this.rainMesh = particleMesh(billboards(Math.floor(7000 * density)), position, vec3(0.7, 0.8, 0.95).mul(daylight), alpha);
    }

    // Splash rings on the ground.
    {
      const x: N = wrapAround(seed.x.mul(28), U.playerPos.x, 28);
      const z: N = wrapAround(seed.z.mul(28), U.playerPos.z, 28);
      const phase: N = fract(t.mul(1.9).add(seed.w));
      const ground: N = (texture(heightTex, worldToUV(vec2(x, z))) as N).level(0).r;
      const size: N = phase.mul(0.3).add(0.04);
      const position: N = vec3(x.add(p.x.mul(size)), ground.max(0).add(0.05), z.add(p.y.mul(size)));
      const d: N = length(p.xy);
      const ring: N = smoothstep(0.42, 0.5, d).oneMinus().mul(smoothstep(0.26, 0.4, d));
      const alpha: N = ring.mul(float(1).sub(vary(phase))).mul(U.rain).mul(0.6);
      this.splashMesh = particleMesh(billboards(Math.floor(900 * density)), position, vec3(0.85, 0.92, 1).mul(daylight), alpha);
    }

    // Snow flakes.
    {
      const base: N = seed.xyz.mul(vec3(44, 24, 44));
      const speed: N = seed.w.mul(0.8).add(0.9);
      const sway: N = sin(t.mul(1.3).add(seed.w.mul(30))).mul(0.7);
      const x: N = wrapAround(base.x.add(sway).add(t.mul(drift.x).mul(1.6)), U.camPos.x, 44);
      const z: N = wrapAround(base.z.add(sway.mul(0.6)).add(t.mul(drift.y).mul(1.6)), U.camPos.z, 44);
      const y: N = (mod as N)(base.y.sub(t.mul(speed)), float(24)).add(U.camPos.y).sub(10);
      const size: N = seed.w.mul(0.05).add(0.055);
      const position: N = vec3(x, y, z).add(U.camRight.mul(p.x.mul(size))).add(U.camUp.mul(p.y.mul(size)));
      this.snowMesh = particleMesh(billboards(Math.floor(3200 * density)), position, vec3(0.97, 0.98, 1).mul(daylight), disc.mul(this.snowAmount).mul(0.9));
    }

    // Falling blossoms (spring) and leaves (autumn).
    {
      const base: N = seed.xyz.mul(vec3(40, 11, 40));
      const sway: N = sin(t.mul(0.9).add(seed.w.mul(40))).mul(1.1);
      const x: N = wrapAround(base.x.add(sway).add(t.mul(drift.x).mul(1.8)), U.playerPos.x, 40);
      const z: N = wrapAround(base.z.add(cos(t.mul(0.7).add(seed.y.mul(20))).mul(0.8)).add(t.mul(drift.y).mul(1.8)), U.playerPos.z, 40);
      const y: N = (mod as N)(base.y.sub(t.mul(seed.w.mul(0.45).add(0.45))), float(11)).add(U.playerPos.y).sub(1);
      const a: N = t.mul(seed.x.mul(3).add(1)).add(seed.y.mul(6));
      const flip: N = sin(t.mul(2.6).add(seed.z.mul(12))).mul(0.45).add(0.55);
      const corner: N = vec2(p.x.mul(cos(a)).sub(p.y.mul(sin(a))), p.x.mul(sin(a)).add(p.y.mul(cos(a)))).mul(0.14);
      const position: N = vec3(x, y, z).add(U.camRight.mul(corner.x)).add(U.camUp.mul(corner.y.mul(flip)));
      const shape: N = smoothstep(0.42, 0.5, length(p.xy.mul(vec2(1, 1.55)))).oneMinus();
      const color: N = mix(this.fallA, this.fallB, vary(seed.z)).mul(daylight);
      this.fallingMesh = particleMesh(billboards(Math.floor(420 * density)), position, color, shape.mul(this.fallAmount));
    }

    // Fireflies.
    {
      const x: N = wrapAround(seed.x.mul(46).add(sin(t.mul(0.4).add(seed.w.mul(20))).mul(1.6)), U.playerPos.x, 46);
      const z: N = wrapAround(seed.z.mul(46).add(cos(t.mul(0.33).add(seed.y.mul(20))).mul(1.6)), U.playerPos.z, 46);
      const ground: N = (texture(heightTex, worldToUV(vec2(x, z))) as N).level(0).r;
      const y: N = ground.max(0).add(seed.y.mul(1.8).add(0.35)).add(sin(t.add(seed.w.mul(9))).mul(0.3));
      const size = float(0.16);
      const position: N = vec3(x, y, z).add(U.camRight.mul(p.x.mul(size))).add(U.camUp.mul(p.y.mul(size)));
      const blink: N = smoothstep(-0.2, 0.8, sin(t.mul(2.2).add(seed.w.mul(50))));
      this.fireflyMesh = particleMesh(
        billboards(Math.floor(150 * density)),
        position,
        vec3(2.6, 3.4, 0.8),
        disc.mul(vary(blink)).mul(this.fireflyAmount),
        true,
      );
    }

    // Volcano embers.
    {
      const phase: N = fract(t.mul(seed.w.mul(0.05).add(0.06)).add(seed.y));
      const x: N = float(VOLCANO.x).add(seed.x.sub(0.5).mul(34)).add(sin(t.add(seed.z.mul(20))).mul(2.6)).add(drift.x.mul(phase).mul(26));
      const z: N = float(VOLCANO.z).add(seed.z.sub(0.5).mul(34)).add(cos(t.add(seed.x.mul(20))).mul(2.6)).add(drift.y.mul(phase).mul(26));
      const y: N = float(origins.craterY).add(phase.mul(52));
      const size: N = seed.w.mul(0.5).add(0.3);
      const position: N = vec3(x, y, z).add(U.camRight.mul(p.x.mul(size))).add(U.camUp.mul(p.y.mul(size)));
      this.group.add(particleMesh(billboards(Math.floor(200 * density)), position, vec3(5, 1.6, 0.2), disc.mul(float(1).sub(vary(phase))), true));
    }

    // Soft, noisy smoke puffs.
    const puff = (seedNode: N): N => {
      const n: N = (texture(detail.macro, cuv.mul(0.55).add(vary(seedNode.xy))) as N).r;
      return smoothstep(0.12, 0.5, length(p.xy)).oneMinus().mul(n.mul(0.9).add(0.35));
    };
    // Volcano plume.
    {
      const phase: N = fract(t.mul(0.016).add(seed.w));
      const size: N = phase.mul(44).add(9);
      const centre: N = vec3(
        float(VOLCANO.x).add(seed.x.sub(0.5).mul(16)).add(drift.x.mul(phase.mul(phase)).mul(130)),
        float(origins.craterY + 6).add(phase.mul(105)),
        float(VOLCANO.z).add(seed.z.sub(0.5).mul(16)).add(drift.y.mul(phase.mul(phase)).mul(130)),
      );
      const position: N = centre.add(U.camRight.mul(p.x.mul(size))).add(U.camUp.mul(p.y.mul(size)));
      const fade: N = smoothstep(0, 0.1, phase).mul(float(1).sub(phase));
      const color: N = mix(vec3(0.17, 0.13, 0.13), vec3(0.62, 0.6, 0.62), vary(phase)).mul(daylight);
      this.group.add(particleMesh(billboards(56), position, color, puff(seed).mul(vary(fade)).mul(0.62)));
    }
    // Chimney smoke.
    if (origins.chimneys.length) {
      const phase: N = fract(t.mul(0.13).add(seed.w));
      const size: N = phase.mul(1.3).add(0.3);
      const centre: N = (attribute("aOrigin", "vec3") as N).add(
        vec3(drift.x.mul(phase).mul(3.2), phase.mul(3.6), drift.y.mul(phase).mul(3.2)),
      );
      const position: N = centre.add(U.camRight.mul(p.x.mul(size))).add(U.camUp.mul(p.y.mul(size)));
      const fade: N = smoothstep(0, 0.14, phase).mul(float(1).sub(phase));
      this.group.add(
        particleMesh(billboards(origins.chimneys.length * 9, origins.chimneys), position, vec3(0.86, 0.86, 0.9).mul(daylight), puff(seed).mul(vary(fade)).mul(0.45)),
      );
    }
    // Waterfall mist.
    {
      const phase: N = fract(t.mul(0.34).add(seed.w));
      const size: N = phase.mul(3.4).add(1.3);
      const o = origins.waterfall;
      const centre: N = vec3(
        float(o.x).add(seed.x.sub(0.5).mul(8)),
        float(o.y).add(phase.mul(3.6)).add(0.3),
        float(o.z).add(seed.z.sub(0.5).mul(4)).add(phase.mul(3)),
      );
      const position: N = centre.add(U.camRight.mul(p.x.mul(size))).add(U.camUp.mul(p.y.mul(size)));
      const fade: N = smoothstep(0, 0.12, phase).mul(float(1).sub(phase));
      this.group.add(particleMesh(billboards(60), position, vec3(0.93, 0.97, 1).mul(daylight), puff(seed).mul(vary(fade)).mul(0.62)));
    }
    // Brazier flames and sparkles.
    if (origins.flames.length) {
      const phase: N = fract(t.mul(seed.x.mul(0.7).add(1.1)).add(seed.w));
      const size: N = float(1).sub(phase).mul(0.42).add(0.06);
      const centre: N = (attribute("aOrigin", "vec3") as N).add(
        vec3(seed.y.sub(0.5).mul(0.5).mul(float(1).sub(phase)), phase.mul(0.95), seed.z.sub(0.5).mul(0.5).mul(float(1).sub(phase))),
      );
      const position: N = centre.add(U.camRight.mul(p.x.mul(size))).add(U.camUp.mul(p.y.mul(size)));
      const color: N = mix(vec3(4.5, 2.6, 0.5), vec3(3.2, 0.5, 0.1), vary(phase));
      this.group.add(
        particleMesh(billboards(origins.flames.length * 22, origins.flames), position, color, disc.mul(float(1).sub(vary(phase))), true),
      );
    }

    this.group.add(this.rainMesh, this.splashMesh, this.snowMesh, this.fallingMesh, this.fireflyMesh);
  }

  update(season: Season, night: number, rain: number, snowfall: number, biomeGreen: boolean, time: number) {
    this.rainMesh.visible = U.rain.value > 0.02;
    this.splashMesh.visible = U.rain.value > 0.05;
    this.snowAmount.value = Math.min(1, snowfall * 1.6);
    this.snowMesh.visible = snowfall > 0.02;
    const falling = biomeGreen && (season === "spring" || season === "autumn");
    this.fallAmount.value = falling ? (season === "spring" ? 0.95 : 0.9) : 0;
    this.fallingMesh.visible = falling;
    if (season === "autumn") {
      (this.fallA.value as Color).set("#f08a24");
      (this.fallB.value as Color).set("#d83a1c");
    } else {
      (this.fallA.value as Color).set("#ffaccd");
      (this.fallB.value as Color).set("#ffe6f0");
    }
    const flies = biomeGreen && season !== "winter" && rain < 0.2 && night > 0.3;
    this.fireflyAmount.value = flies ? night : 0;
    this.fireflyMesh.visible = flies;
    void time;
  }
}
