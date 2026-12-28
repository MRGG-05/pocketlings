/** GPU-Partikel: Regen, Schnee, Blütenblätter, Herbstlaub und Vulkanrauch. */
import * as THREE from "three/webgpu";
import { color, float, fract, hash, instanceIndex, mix, mod, positionLocal, sin, cos, smoothstep, uniform, uv, vec2, vec3, length } from "three/tsl";
import { env } from "./env";
import { VOLCANO } from "./map";
import type { Season } from "./weather";

function instanced(geo: THREE.BufferGeometry, material: THREE.Material, count: number) {
  const mesh = new THREE.InstancedMesh(geo, material, count);
  const id = new THREE.Matrix4();
  for (let i = 0; i < count; i++) mesh.setMatrixAt(i, id);
  mesh.frustumCulled = false;
  return mesh;
}

export function buildParticles() {
  const group = new THREE.Group();
  const r = (salt: number) => hash(instanceIndex.add(salt));
  const center = uniform(new THREE.Vector3());

  // Partikel wiederholen sich in einem Würfel rund um die Kamera
  const wrapped = (speed: THREE.Node<"float">, size: number, height: number, drift: number) => {
    const t = env.time;
    const x = r(1).mul(size).add(sin(t.mul(0.7).add(r(4).mul(40))).mul(drift));
    const z = r(2).mul(size).add(cos(t.mul(0.6).add(r(5).mul(40))).mul(drift));
    const y = mod(r(3).mul(height).sub(t.mul(speed)), height);
    const wx = mod(x.sub(center.x), size).sub(size / 2).add(center.x);
    const wz = mod(z.sub(center.z), size).sub(size / 2).add(center.z);
    return vec3(wx, y.add(center.y).sub(height * 0.4), wz);
  };

  const rainMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  rainMat.positionNode = positionLocal.add(wrapped(r(6).mul(6).add(22), 50, 28, 0));
  rainMat.colorNode = color("#cfe4ff");
  rainMat.opacityNode = env.rain.mul(0.34).mul(smoothstep(0, 0.5, uv().y));
  const rain = instanced(new THREE.PlaneGeometry(0.018, 0.75), rainMat, 5000);
  group.add(rain);

  const flakeColor = uniform(new THREE.Color("#ffb8d2"));
  const flakeSpeed = uniform(1.1);
  const flakeDrift = uniform(1.6);
  const flakeAlpha = uniform(1);
  const flakeMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const spin = env.time.mul(r(9).mul(3).add(1)).add(r(10).mul(6.28));
  const lp = positionLocal;
  const rotated = vec3(lp.x.mul(cos(spin)).sub(lp.y.mul(sin(spin))), lp.x.mul(sin(spin)).add(lp.y.mul(cos(spin))), lp.x.mul(sin(spin.mul(0.7))));
  flakeMat.positionNode = rotated.add(wrapped(flakeSpeed.mul(r(6).mul(0.6).add(0.7)), 44, 18, 1).add(vec3(sin(env.time.add(r(8).mul(9))).mul(flakeDrift), 0, 0)));
  flakeMat.colorNode = flakeColor.mul(float(1).sub(env.night.mul(0.6))).mul(r(11).mul(0.3).add(0.85));
  flakeMat.opacityNode = smoothstep(0.5, 0.35, length(uv().sub(0.5).mul(vec2(1, 1.5)))).mul(flakeAlpha);
  const flakes = instanced(new THREE.PlaneGeometry(0.14, 0.14), flakeMat, 900);
  group.add(flakes);

  const smokeMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  const life = fract(env.time.mul(0.035).add(r(20)));
  const size = life.mul(30).add(8);
  const offset = vec3(
    r(21).sub(0.5).mul(16).add(life.mul(life).mul(55)),
    life.mul(80).add(VOLCANO.lavaY + 8),
    r(22).sub(0.5).mul(16).add(life.mul(12)),
  ).add(vec3(VOLCANO.x, 0, VOLCANO.z));
  smokeMat.positionNode = positionLocal.mul(size).add(offset);
  smokeMat.colorNode = mix(color("#ff7a3a"), mix(color("#3a2c30"), color("#8d7f86"), life), smoothstep(0, 0.2, life)).mul(float(1).sub(env.night.mul(0.5)));
  smokeMat.opacityNode = smoothstep(0.5, 0.12, length(positionLocal.xy)).mul(0.2);
  smokeMat.fog = false;
  const smoke = instanced(new THREE.IcosahedronGeometry(0.5, 2), smokeMat, 70);
  group.add(smoke);

  return {
    group,
    update(camera: THREE.Camera, season: Season, snowing: boolean) {
      camera.getWorldDirection(center.value);
      center.value.multiplyScalar(14).add(camera.position);
      rain.visible = env.rain.value > 0.02;
      const [hex, speed, drift, alpha, count] = snowing
        ? ["#ffffff", 1.7, 0.6, 0.95, 900]
        : season === "spring" ? ["#ffb3d0", 0.9, 1.8, 0.95, 320]
        : season === "autumn" ? ["#f08a2c", 1.3, 1.8, 0.95, 280]
        : season === "winter" ? ["#ffffff", 0.9, 0.8, 0.8, 250]
        : ["#fff6a0", 0.15, 1.2, 0.7, 90];
      flakeColor.value.set(hex as string);
      flakeSpeed.value = speed as number;
      flakeDrift.value = drift as number;
      flakeAlpha.value = alpha as number;
      flakes.count = count as number;
    },
  };
}
