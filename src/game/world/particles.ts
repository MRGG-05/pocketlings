/** GPU-animierte Partikel (Billboards) fuer Regen, Schnee, Blueten, Gluehwuermchen, Rauch. */
/* eslint-disable @typescript-eslint/no-explicit-any */
import * as THREE from "three/webgpu";
import {
  cameraPosition, cross, float, instancedBufferAttribute, mod, normalize, positionGeometry, sin, cos,
  smoothstep, time, uniform, uv, vec2, vec3,
} from "three/tsl";
import { U } from "../render/uniforms";
import { rng } from "./noise";

export interface ParticleOpts {
  count: number;
  box: [number, number, number];
  size: [number, number];
  fall: number; // m/s nach unten (negativ = aufsteigend)
  sway: number;
  color: THREE.Color;
  glow?: number;
  round?: boolean;
  /** fester Ort statt Kamera-zentriert */
  anchor?: THREE.Vector3;
  grow?: number;
}

export function makeParticles(o: ParticleOpts) {
  const r = rng(o.count * 7 + Math.round(o.fall * 100));
  const seeds = new Float32Array(o.count * 4);
  for (let i = 0; i < seeds.length; i++) seeds[i] = r();
  const attr = new THREE.InstancedBufferAttribute(seeds, 4);
  const opacity = uniform(0);
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const s: any = instancedBufferAttribute(attr, "vec4");
  const [bx, by, bz] = o.box;

  const life = mod(s.y.sub(time.mul(o.fall / by).mul(s.w.mul(0.4).add(0.8))), 1);
  let cx: any = s.x.mul(bx).add(sin(time.mul(1.3).add(s.w.mul(20))).mul(o.sway));
  let cz: any = s.z.mul(bz).add(cos(time.mul(1.1).add(s.w.mul(31))).mul(o.sway));
  let cy: any = life.mul(by);
  const age: any = o.fall < 0 ? life : float(1).sub(life);
  if (o.anchor) {
    const spread = age.mul(o.grow ?? 1).add(0.3);
    cx = s.x.sub(0.5).mul(bx).mul(spread).add(o.anchor.x).add(age.mul(age).mul(U.wind).mul(30));
    cz = s.z.sub(0.5).mul(bz).mul(spread).add(o.anchor.z);
    cy = cy.add(o.anchor.y);
  } else {
    cx = mod(cx.sub(cameraPosition.x), bx).sub(bx / 2).add(cameraPosition.x);
    cz = mod(cz.sub(cameraPosition.z), bz).sub(bz / 2).add(cameraPosition.z);
    cy = cy.add(U.focus.y).sub(by * 0.25);
  }
  const center = vec3(cx, cy, cz);
  const toCam = normalize(cameraPosition.sub(center));
  const right = normalize(cross(vec3(0, 1, 0), toCam));
  const up = cross(toCam, right);
  const sc: any = o.grow ? age.mul(o.grow).add(1) : float(1);
  m.positionNode = center
    .add(right.mul(positionGeometry.x.mul(o.size[0]).mul(sc)))
    .add(up.mul(positionGeometry.y.mul(o.size[1]).mul(sc)));

  const col = uniform(o.color);
  m.colorNode = col.mul(o.glow ?? 1);
  let a: any = opacity;
  if (o.round) a = a.mul(smoothstep(0.5, 0.1, uv().sub(vec2(0.5)).length()));
  if (o.anchor) a = a.mul(smoothstep(1, 0.4, age)).mul(smoothstep(0, 0.12, age));
  m.opacityNode = a;

  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), m, o.count);
  const id = new THREE.Matrix4();
  for (let i = 0; i < o.count; i++) mesh.setMatrixAt(i, id);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return { mesh, opacity, color: col };
}
