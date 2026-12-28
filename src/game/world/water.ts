/** Meer, Seen und Fluss als eine Wasserfläche auf Höhe 0. */
import * as THREE from "three/webgpu";
import {
  cameraPosition, color, float, mix, normalize, positionWorld, reflector, smoothstep, texture, vec2, vec3,
  dot, reflect, max, mx_noise_float, fract, length, abs,
} from "three/tsl";
import { env } from "./env";
import { HALF, WATER_LEVEL } from "./map";
import { createTextureSet } from "./textures";

export function buildWater(heightTexture: THREE.DataTexture, grid: number, reflections: boolean, texSize: number) {
  const group = new THREE.Group();
  const waves = createTextureSet("plaster", Math.min(texSize, 512), 8, 2.2);
  const p = positionWorld;
  const huv = p.xz.add(HALF).div(HALF * 2).mul((grid - 1) / grid).add(0.5 / grid);
  const inside = smoothstep(HALF - 2, HALF - 20, max(abs(p.x), abs(p.z)));
  const ground = mix(float(-13), texture(heightTexture, huv).r, inside);
  const depth = float(WATER_LEVEL).sub(ground);

  const t = env.time;
  const n1 = texture(waves.normal, p.xz.mul(0.045).add(vec2(t.mul(0.018), t.mul(0.011)))).xy.mul(2).sub(1);
  const n2 = texture(waves.normal, p.xz.mul(0.11).add(vec2(t.mul(-0.026), t.mul(0.019)))).xy.mul(2).sub(1);
  const cell = p.xz.mul(1.1);
  const ringT = fract(t.mul(1.4).add(mx_noise_float(cell.floor().mul(5.17)).mul(3)));
  const dlt = fract(cell).sub(0.5);
  const ring = smoothstep(0.07, 0, abs(length(dlt).sub(ringT.mul(0.45)))).mul(float(1).sub(ringT)).mul(env.rain);
  const bump = n1.add(n2.mul(0.7)).mul(env.wind.mul(0.12).add(0.14)).add(dlt.mul(ring).mul(3));
  const normal = normalize(vec3(bump.x, 1, bump.y));

  const view = normalize(cameraPosition.sub(p));
  const fresnel = float(1).sub(max(dot(view, normal), 0)).pow(4).mul(0.85).add(0.08);

  const rdir = reflect(view.negate(), normal);
  let reflection = mix(env.horizon, env.zenith, smoothstep(0, 0.6, rdir.y)).rgb;
  if (reflections) {
    const refl = reflector({ resolutionScale: 0.5 });
    refl.target.rotateX(-Math.PI / 2);
    refl.target.position.y = WATER_LEVEL;
    group.add(refl.target);
    refl.uvNode = refl.uvNode!.add(bump.mul(0.06));
    reflection = refl.rgb;
  }

  const shallow = color("#3fe0d0"), deep = color("#0d5fae");
  const light = max(env.sunDir.y, 0.06).mul(0.9).add(0.12);
  const body = mix(shallow, deep, smoothstep(0.3, 6, depth)).mul(light).mul(float(1).sub(env.cloud.mul(0.3)));
  const spec = max(dot(rdir, env.sunDir), 0).pow(260).mul(6).mul(float(1).sub(env.cloud.mul(0.85)));

  const foamNoise = mx_noise_float(p.xz.mul(0.7).add(t.mul(0.4)));
  const band = fract(depth.mul(1.3).sub(t.mul(0.35)).add(foamNoise.mul(0.3)));
  const foam = smoothstep(0.9, 0.05, depth.add(foamNoise.mul(0.35)))
    .add(smoothstep(0.82, 0.98, band).mul(smoothstep(2.2, 0.3, depth)).mul(0.6))
    .clamp(0, 1);

  const m = new THREE.MeshBasicNodeMaterial();
  m.colorNode = mix(mix(body, reflection, fresnel).add(env.sunColor.mul(spec)), vec3(1, 1, 1).mul(light), foam);
  m.opacityNode = mix(smoothstep(0, 1.6, depth).mul(0.5).add(0.45).add(fresnel).add(foam), float(1), smoothstep(2, 5, depth)).clamp(0, 1);
  m.transparent = true;

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3200, 3200, 1, 1).rotateX(-Math.PI / 2), m);
  mesh.position.y = WATER_LEVEL;
  mesh.renderOrder = 2;
  group.add(mesh);
  return group;
}
