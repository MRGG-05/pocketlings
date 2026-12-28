/* eslint-disable @typescript-eslint/no-explicit-any */
/** Himmel, Sonne, Wolken, Wetter, Jahreszeiten, Umgebungslicht (PMREM) und Partikel. */
import * as THREE from "three/webgpu";
import {
  cos, dot, float, fog, fract, hash, instanceIndex, max, mix, mx_fractal_noise_float, mx_noise_float, normalize,
  positionLocal, positionView, positionWorld, pow, sin, smoothstep, vec2, vec3,
} from "three/tsl";
import { clamp, lerp, smooth } from "../noise";
import { SEASONS, WEATHERS, type Season, type Weather } from "../state";
import { U } from "./uniforms";

const HOUR_SECONDS = 30;
const SEASON_SECONDS = 300;

function skyMaterial(clouds: boolean) {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false });
  m.fog = false;
  const dir = normalize(positionLocal) as any;
  const up = max(dir.y, 0.0);
  let col: any = mix(U.horizon, U.zenith, pow(up, 0.55));
  const sd = max(dot(dir, U.sunDir), 0.0);
  col = col.add((U.sunColor as any).mul(pow(sd, 8).mul(0.22).add(pow(sd, 90).mul(0.45))));
  col = col.add((U.sunColor as any).mul(smoothstep(0.9993, 0.9996, sd).mul(9)).mul(float(1).sub(U.cloudCover.mul(0.9))));
  const star = smoothstep(0.996, 1.0, hash(dir.x.mul(331).floor().add(dir.y.mul(311).floor().mul(157)).add(dir.z.mul(353).floor().mul(91))));
  col = col.add(vec3(star.mul(U.night).mul(1.4).mul(smoothstep(0.02, 0.2, dir.y))));
  if (clouds) {
    const uv = vec2(dir.x, dir.z).div(up.add(0.16)) as any;
    const drift = vec2(U.time.mul(0.008), U.time.mul(0.003));
    const n = mx_fractal_noise_float(uv.mul(1.25).add(drift), 5, 2.1, 0.55).mul(0.55).add(0.5);
    const edge = float(1).sub(U.cloudCover);
    const body = smoothstep(edge, edge.add(0.14), n);
    const shade = smoothstep(edge.add(0.08), edge.add(0.5), mx_fractal_noise_float(uv.mul(1.25).add(drift).add(vec2(0.09, 0.06)), 4, 2.1, 0.55).mul(0.55).add(0.5));
    const cloud = mix(U.cloudColor, (U.cloudColor as any).mul(vec3(0.62, 0.68, 0.82)), shade);
    col = mix(col, cloud, body.mul(smoothstep(0.0, 0.14, dir.y)));
  }
  m.colorNode = mix(col, U.fogColor, smoothstep(0.09, -0.02, dir.y));
  return m;
}

function particles(count: number, size: [number, number], color: THREE.Color, speed: number, sway: number, box: number, height: number, opacity: number, round = false) {
  const geo = round ? new THREE.CircleGeometry(size[0] / 2, 7) : new THREE.PlaneGeometry(size[0], size[1]);
  const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  mat.color = color;
  mat.opacity = opacity;
  const i = float(instanceIndex) as any;
  const h = (o: number) => hash(i.add(o * 7919 + 13));
  const t = U.time;
  const wrap = (rnd: any, c: any) => fract(rnd.sub(c.div(box))).sub(0.5).mul(box).add(c);
  const c = U.center as any;
  const y = fract(h(2).sub(t.mul(speed / height).mul(h(5).mul(0.3).add(0.85)))).mul(height).add(c.y.sub(height * 0.25));
  const sx = sin(t.mul(0.9).add(h(4).mul(6.28))).mul(sway);
  const sz = cos(t.mul(0.7).add(h(6).mul(6.28))).mul(sway);
  const spin = sway > 0 ? t.mul(sway * 2).add(h(8).mul(6.28)) : float(0.06);
  const p = positionLocal as any;
  const rotated = vec3(p.x.mul(cos(spin)).sub(p.y.mul(sin(spin))), p.x.mul(sin(spin)).add(p.y.mul(cos(spin))), p.x.mul(sin(spin)).mul(sway > 0 ? 0.6 : 0));
  mat.positionNode = (rotated as any).add(vec3(wrap(h(1), c.x).add(sx), y, wrap(h(3), c.z).add(sz)));
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}

interface Look {
  zenith: number;
  horizon: number;
  sun: number;
  intensity: number;
  hemi: number;
  exposure: number;
}
const LOOKS: { at: number; look: Look }[] = [
  { at: 0, look: { zenith: 0x060b2e, horizon: 0x1b2a5c, sun: 0x8fa8ff, intensity: 0.8, hemi: 1.0, exposure: 1.3 } },
  { at: 5, look: { zenith: 0x141a48, horizon: 0x5a4a7c, sun: 0x8fa8ff, intensity: 0.7, hemi: 1.0, exposure: 1.3 } },
  { at: 6.5, look: { zenith: 0x3a62b8, horizon: 0xffb07a, sun: 0xffb26b, intensity: 2.0, hemi: 0.8, exposure: 1.0 } },
  { at: 9, look: { zenith: 0x1c6fe0, horizon: 0xa9dcff, sun: 0xfff0d6, intensity: 3.2, hemi: 1.0, exposure: 0.92 } },
  { at: 15, look: { zenith: 0x1c6fe0, horizon: 0xa9dcff, sun: 0xfff0d6, intensity: 3.2, hemi: 1.0, exposure: 0.92 } },
  { at: 18, look: { zenith: 0x3550a8, horizon: 0xff8f5e, sun: 0xff9a50, intensity: 2.2, hemi: 1.15, exposure: 1.15 } },
  { at: 20, look: { zenith: 0x111848, horizon: 0x4a3a78, sun: 0x8fa8ff, intensity: 0.7, hemi: 1.0, exposure: 1.3 } },
  { at: 24, look: { zenith: 0x060b2e, horizon: 0x1b2a5c, sun: 0x8fa8ff, intensity: 0.8, hemi: 1.0, exposure: 1.3 } },
];

export class Sky {
  time = 10;
  season: Season = "Frühling";
  weather: Weather = "sonnig";
  auto = { time: true, season: true, weather: true };
  group = new THREE.Group();
  sun = new THREE.DirectionalLight(0xffffff, 3);
  hemi = new THREE.HemisphereLight(0xbfe0ff, 0x5a6b3a, 1);
  private dome: THREE.Mesh;
  private lantern = new THREE.PointLight(0xffc072, 0, 22, 1.6);
  private envScene = new THREE.Scene();
  private pmrem: THREE.PMREMGenerator;
  private envTarget: THREE.RenderTarget | null = null;
  private envAge = 99;
  private instant = false;
  private weatherTimer = 50;
  private seasonTimer = 0;
  private cover = 0.35;
  private rainAmount = 0;
  private a = new THREE.Color();
  private b = new THREE.Color();
  private rainFx = particles(9000, [0.028, 0.8], new THREE.Color(0.62, 0.74, 0.95), 26, 0, 40, 24, 0.45);
  private snowFx = particles(5000, [0.09, 0.09], new THREE.Color(1, 1, 1), 2.2, 0.7, 50, 24, 0.9, true);
  private petals = particles(700, [0.16, 0.11], new THREE.Color(1, 0.45, 0.65), 1.1, 1.3, 60, 16, 0.95);
  private leaves = particles(600, [0.22, 0.15], new THREE.Color(0.9, 0.28, 0.03), 1.5, 1.5, 60, 16, 0.95);
  private fireflies = particles(220, [0.08, 0.08], new THREE.Color(3, 2.6, 0.6), 0.15, 1.6, 46, 8, 0.95, true);

  constructor(renderer: THREE.WebGPURenderer, private scene: THREE.Scene) {
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1500, 48, 32), skyMaterial(true));
    this.dome.renderOrder = -10;
    this.dome.frustumCulled = false;
    this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMaterial(true)));
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0002;
    this.sun.shadow.normalBias = 0.35;
    this.group.add(this.lantern, this.dome, this.sun, this.sun.target, this.hemi, this.rainFx, this.snowFx, this.petals, this.leaves, this.fireflies);

    const d = positionView.z.negate() as any;
    const low = max(float(1).sub((positionWorld as any).y.div(55)), 0.0);
    const drift = mx_noise_float((positionWorld as any).mul(0.022).add(vec3(U.time.mul(0.06), 0, U.time.mul(0.03)))).mul(0.5).add(1);
    const factor = float(1).sub(d.mul(U.fogDensity).mul(low.mul(low).mul(drift).add(0.35)).negate().exp());
    scene.fogNode = fog(U.fogColor, factor);
  }

  setShadows(enabled: boolean, size: number) {
    this.sun.castShadow = enabled;
    if (this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.mapSize.set(size, size);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    const c = this.sun.shadow.camera;
    c.left = c.bottom = -70;
    c.right = c.top = 70;
    c.near = 1;
    c.far = 400;
    c.updateProjectionMatrix();
  }

  /** Liefert die Belichtung für das Tone Mapping. */
  update(dt: number, player: THREE.Vector3, camera: THREE.Camera, localDry: number): number {
    U.time.value += dt;
    if (this.auto.time) this.time = (this.time + dt / HOUR_SECONDS) % 24;
    if (this.auto.season && (this.seasonTimer += dt) > SEASON_SECONDS) {
      this.seasonTimer = 0;
      this.season = SEASONS[(SEASONS.indexOf(this.season) + 1) % SEASONS.length];
    }
    if (this.auto.weather && (this.weatherTimer -= dt) < 0) {
      this.weatherTimer = 50 + Math.random() * 60;
      const r = Math.random();
      this.weather = r < 0.45 ? WEATHERS[0] : r < 0.75 ? WEATHERS[1] : WEATHERS[2];
    }

    const winter = this.season === "Winter";
    const raining = this.weather === "regen";
    const ease = this.instant ? 1 : 1 - Math.exp(-dt * 0.7);
    this.cover = lerp(this.cover, raining ? 0.78 : this.weather === "bewölkt" ? 0.6 : 0.34, ease);
    this.rainAmount = lerp(this.rainAmount, raining ? 1 : 0, ease);
    const overcast = smooth(0.34, 0.78, this.cover);

    let i = 0;
    while (i < LOOKS.length - 2 && this.time >= LOOKS[i + 1].at) i++;
    const from = LOOKS[i];
    const to = LOOKS[i + 1];
    const t = clamp((this.time - from.at) / (to.at - from.at));
    const col = (key: "zenith" | "horizon" | "sun", target: THREE.Color) =>
      target.copy(this.a.setHex(from.look[key])).lerp(this.b.setHex(to.look[key]), t);
    const num = (key: "intensity" | "hemi" | "exposure") => lerp(from.look[key], to.look[key], t);

    const night = this.time < 5.8 || this.time > 19.2 ? 1 : Math.max(smooth(7, 5.8, this.time), smooth(18, 19.2, this.time));
    U.night.value = night;
    const lum = 1 - night * 0.82;
    const grey = this.b.setRGB(0.3 * lum, 0.36 * lum, 0.45 * lum).clone();
    col("zenith", U.zenith.value).lerp(grey, overcast * 0.75);
    col("horizon", U.horizon.value).lerp(grey.clone().multiplyScalar(1.35), overcast * 0.65);
    col("sun", U.sunColor.value);
    U.cloudCover.value = this.cover;
    U.cloudColor.value.copy(U.sunColor.value).lerp(this.a.setRGB(1, 1, 1), 0.6).multiplyScalar(lum * lerp(1.15, 0.62, overcast));
    U.fogColor.value.copy(U.horizon.value).lerp(U.zenith.value, 0.18);
    const morningMist = Math.exp(-((this.time - 6.5) ** 2) / 2) * 0.0022;
    U.fogDensity.value = 0.0011 + overcast * 0.0014 + this.rainAmount * 0.0016 + morningMist;

    // Sonne bzw. Mond
    const day = (this.time - 6) / 12;
    const ang = (day > 1 || day < 0 ? (((this.time + 6) % 24) / 12) : day) * Math.PI;
    const sunDir = U.sunDir.value.set(Math.cos(ang) * 0.8, Math.max(0.12, Math.sin(ang)) * 0.85, 0.42).normalize();
    this.sun.color.copy(U.sunColor.value);
    this.sun.intensity = num("intensity") * lerp(1, 0.28, overcast);
    const texel = 140 / this.sun.shadow.mapSize.x;
    const snap = (v: number) => Math.round(v / texel) * texel;
    this.sun.target.position.set(snap(player.x), snap(player.y), snap(player.z));
    this.sun.position.copy(this.sun.target.position).addScaledVector(sunDir, 180);
    this.hemi.color.copy(U.horizon.value).lerp(this.a.setRGB(1, 1, 1), 0.3);
    this.hemi.groundColor.setHex(winter ? 0x8a93a8 : 0x55682f);
    this.hemi.intensity = num("hemi") * 0.75;

    // Nässe, Schnee, Laub
    const snowing = winter && raining;
    U.rain.value = snowing ? 0 : this.rainAmount;
    const wetTarget = raining && !winter ? 1 : 0;
    U.wetness.value = this.instant ? wetTarget : clamp(U.wetness.value + (wetTarget > U.wetness.value ? dt / 14 : -dt / 45));
    U.snow.value = clamp(this.instant ? (winter ? 1 : 0) : U.snow.value + (winter ? dt / 6 : -dt / 8), 0, raining ? 1 : 0.85);
    this.instant = false;
    const leaf = { Frühling: 0x5fae2c, Sommer: 0x2f8a22, Herbst: 0xd4701a, Winter: 0x6a7a68 }[this.season];
    const blossom = { Frühling: 0xff8fbe, Sommer: 0x4ca52e, Herbst: 0xc4321c, Winter: 0xd8e4f0 }[this.season];
    U.leaf.value.lerp(this.a.setHex(leaf), ease);
    U.blossom.value.lerp(this.a.setHex(blossom), ease);
    U.wind.value = raining ? 2.2 : 1;

    U.center.value.copy(player);
    this.lantern.position.set(player.x, player.y + 3, player.z);
    this.lantern.intensity = night * 14;
    this.dome.position.copy(camera.position);
    const wetHere = localDry < 0.5;
    this.rainFx.visible = !winter && this.rainAmount > 0.1 && wetHere;
    this.rainFx.count = Math.floor(9000 * this.rainAmount);
    this.snowFx.visible = winter && (raining || this.weather === "bewölkt") && wetHere;
    this.petals.visible = this.season === "Frühling" && !raining && wetHere;
    this.leaves.visible = this.season === "Herbst" && wetHere;
    this.fireflies.visible = night > 0.6 && !raining && !winter && wetHere;

    if ((this.envAge += dt) > 4) {
      this.envAge = 0;
      const next = this.pmrem.fromScene(this.envScene, 0, 0.1, 200, (this.envTarget ? { renderTarget: this.envTarget } : undefined) as never);
      if (!this.envTarget) {
        this.envTarget = next;
        this.scene.environment = next.texture;
      }
    }
    this.scene.environmentIntensity = lerp(0.75, 0.35, night);
    return num("exposure");
  }

  /** Manuelle Wahl wirkt sofort statt mit Übergang. */
  settle() {
    this.instant = true;
    this.refresh();
  }

  /** Erzwingt eine sofortige Aktualisierung der Umgebungskarte. */
  refresh() {
    this.envAge = 99;
  }
}
