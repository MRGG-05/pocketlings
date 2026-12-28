/** Prozeduraler HDR-Himmel mit Sonne, Wolken und Sternen; liefert auch die Environment-Map. */
import * as THREE from "three/webgpu";
import { color, dot, float, hash, max, mix, mx_fractal_noise_float, normalize, positionLocal, smoothstep, vec2, vec3 } from "three/tsl";
import { env } from "./env";

function skyMaterial(sunPower: number) {
  const dir = normalize(positionLocal);
  const y = dir.y;
  let col = mix(env.horizon, env.zenith, smoothstep(0, 0.55, y)).rgb;
  col = mix(col, env.horizon.mul(0.55).add(color("#24402a").mul(0.25)), smoothstep(0, -0.25, y));
  const sd = max(dot(dir, env.sunDir), 0);
  const clear = float(1).sub(smoothstep(0.55, 0.95, env.cloud));
  col = col.add(env.sunColor.mul(sd.pow(6).mul(0.22).add(sd.pow(90).mul(0.5)).add(smoothstep(0.9993, 0.9997, sd).mul(sunPower))).mul(clear));

  const cuv = dir.xz.div(y.abs().add(0.16)).mul(1.15).add(vec2(env.time.mul(0.006), env.time.mul(0.0025)));
  const n = mx_fractal_noise_float(vec3(cuv, env.time.mul(0.004)), 5, 2.1, 0.55);
  const cover = smoothstep(float(0.55).sub(env.cloud.mul(0.95)), float(0.95).sub(env.cloud.mul(0.8)), n);
  const shade = mx_fractal_noise_float(vec3(cuv.add(env.sunDir.xz.mul(0.12)), env.time.mul(0.004)), 3, 2.1, 0.55);
  const day = float(1).sub(env.night.mul(0.88));
  const lit = mix(vec3(1.05, 1.02, 1), vec3(0.55, 0.6, 0.72), smoothstep(0, 0.8, shade)).mul(float(1).sub(env.rain.mul(0.45)));
  const cloudCol = lit.mul(day).add(env.sunColor.mul(sd.pow(8).mul(0.35).mul(day)));
  col = mix(col, cloudCol, cover.mul(smoothstep(0.0, 0.16, y)).mul(0.94));

  const sp = dir.mul(190).floor();
  const star = smoothstep(0.996, 1, hash(sp.x.add(sp.y.mul(157)).add(sp.z.mul(113)).add(50000)));
  col = col.add(vec3(1, 1, 1).mul(star).mul(env.night).mul(float(1).sub(cover)).mul(smoothstep(0, 0.2, y)));

  const m = new THREE.MeshBasicNodeMaterial();
  m.colorNode = col;
  m.side = THREE.BackSide;
  m.depthWrite = false;
  m.fog = false;
  return m;
}

export class Sky {
  readonly mesh: THREE.Mesh;
  private envScene = new THREE.Scene();
  private pmrem: THREE.PMREMGenerator;
  private target: THREE.RenderTarget | null = null;

  constructor(renderer: THREE.WebGPURenderer, private scene: THREE.Scene) {
    const geo = new THREE.SphereGeometry(1, 48, 24);
    this.mesh = new THREE.Mesh(geo, skyMaterial(14));
    this.mesh.scale.setScalar(1800);
    this.mesh.renderOrder = -1;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    const envSky = new THREE.Mesh(geo, skyMaterial(3));
    envSky.scale.setScalar(50);
    this.envScene.add(envSky);
    this.pmrem = new THREE.PMREMGenerator(renderer);
  }

  /** HDR-Environment (IBL) aus dem aktuellen Himmel erzeugen. */
  updateEnvironment() {
    const next = this.pmrem.fromScene(this.envScene, 0, 0.1, 200, this.target ? ({ renderTarget: this.target } as never) : {});
    this.target = next;
    this.scene.environment = next.texture;
  }

  dispose() {
    this.target?.dispose();
    this.pmrem.dispose();
  }
}
