/** Meer, See und Fluss: eine Ebene auf Meeresspiegel mit Tiefenfarbe, Schaum und Reflexion. */
/* eslint-disable @typescript-eslint/no-explicit-any */
import * as THREE from "three/webgpu";
import {
  cameraPosition, float, max, mix, positionLocal, positionWorld, reflector, sin, smoothstep,
  texture, time, transformNormalToView, vec2, vec3, normalize, saturate,
} from "three/tsl";
import { U } from "../render/uniforms";
import { fieldUv, type FieldTextures } from "./terrain";
import type { TextureSet } from "./textures";

export function createWater(tex: TextureSet, fields: FieldTextures, planar: boolean) {
  const geo = new THREE.PlaneGeometry(3600, 3600, 360, 360);
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.MeshStandardNodeMaterial({ transparent: true, metalness: 0 });

  const depthAt = (xz: any) => (texture(fields.height, fieldUv(xz)) as any).level(0).r.negate();

  const d0 = depthAt(positionLocal.xz);
  const amp = smoothstep(1, 9, d0).mul(float(0.16).add(U.wind.mul(0.08)));
  const wave = sin(positionLocal.x.mul(0.11).add(time.mul(1.1)))
    .add(sin(positionLocal.z.mul(0.16).add(time.mul(1.4))))
    .mul(amp);
  m.positionNode = positionLocal.add(vec3(0, wave, 0));

  const wp: any = positionWorld.xz;
  const n1: any = texture(tex.water.normal, wp.mul(0.045).add(vec2(time.mul(0.012), time.mul(0.008))));
  const n2: any = texture(tex.water.normal, wp.mul(0.13).sub(vec2(time.mul(0.02), time.mul(-0.014))));
  const nxy = n1.xy.add(n2.xy).sub(1).mul(float(0.32).add(U.rain.mul(0.3)));
  const nw = normalize(vec3(nxy.x, 1, nxy.y));
  m.normalNode = transformNormalToView(nw) as any;

  const depth = max(depthAt(wp), 0);
  const deep = smoothstep(0, 9, depth);
  const base = mix(vec3(0.07, 0.56, 0.55), vec3(0.008, 0.09, 0.27), deep);
  const lap = sin(depth.mul(9).sub(time.mul(2.2))).mul(0.5).add(0.5);
  const foam = saturate(
    smoothstep(0.85, 0.0, depth).mul(lap.mul(0.7).add(0.3)).add(smoothstep(0.22, 0.0, depth))
      .mul(n2.x.add(n1.y).mul(0.9)),
  );
  m.colorNode = mix(base, vec3(0.95, 0.98, 1.0), foam);
  m.opacityNode = max(mix(float(0.5), float(0.95), smoothstep(0, 4.5, depth)), foam);
  m.roughnessNode = mix(float(0.06), float(0.6), foam);

  const view = cameraPosition.sub(positionWorld).normalize();
  const fres = float(0.04).add(float(0.96).mul(float(1).sub(max(view.dot(nw), 0)).pow(5)));

  let mirror: THREE.Object3D | null = null;
  if (planar) {
    const r: any = reflector({ resolutionScale: 0.5 });
    r.target.rotateX(-Math.PI / 2);
    r.uvNode = r.uvNode.add(nxy.mul(0.09));
    m.emissiveNode = r.rgb.mul(fres).mul(float(1).sub(foam)).mul(0.85);
    mirror = r.target;
  }

  const mesh = new THREE.Mesh(geo, m);
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  return { mesh, mirror };
}
