/** Himmel, Sonne/Mond, Tageszeit, Jahreszeiten und dynamisches Wetter. */
/* eslint-disable @typescript-eslint/no-explicit-any */
import * as THREE from "three/webgpu";
import {
  dot, float, floor, fract, max, mix, mx_fractal_noise_float, normalize, positionLocal, pow, sin,
  smoothstep, time, vec2, vec3,
} from "three/tsl";
import { U } from "../render/uniforms";
import { VOLCANO } from "./map";
import { clamp, lerp, smooth } from "./noise";
import { makeParticles } from "./particles";

export const SEASONS = ["Frühling", "Sommer", "Herbst", "Winter"] as const;
export const WEATHERS = ["sonnig", "bewölkt", "regen", "nebel"] as const;
export type Weather = (typeof WEATHERS)[number];

const DAY_SECONDS = 720;

const PALETTE = [
  { grass: [1.0, 1.05, 0.95], leaf: [1.05, 1.12, 0.9], blossom: [1.0, 0.56, 0.72] },
  { grass: [0.86, 1.0, 0.8], leaf: [0.82, 0.98, 0.78], blossom: [0.3, 0.6, 0.16] },
  { grass: [1.35, 0.95, 0.55], leaf: [2.6, 0.95, 0.28], blossom: [0.95, 0.28, 0.06] },
  { grass: [0.9, 0.82, 0.7], leaf: [0.8, 0.78, 0.7], blossom: [0.82, 0.78, 0.84] },
];

function skyMaterial() {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
  const d: any = normalize(positionLocal);
  const up = max(d.y, 0);
  let col: any = mix(U.horizon, U.zenith, pow(up, 0.5));
  col = mix(col, U.horizon.mul(0.72), smoothstep(0.0, -0.25, d.y));
  const s = max(dot(d, U.sunDir), 0);
  const day = float(1).sub(U.night);
  col = col.add(U.sunColor.mul(pow(s, 6).mul(0.16).add(pow(s, 180).mul(0.55))).mul(float(1).sub(U.cloudCover.mul(0.6))));
  const disk = smoothstep(0.99935, 0.99965, s);
  col = col.add(U.sunColor.mul(disk).mul(mix(float(14), float(2.2), U.night)).mul(float(1).sub(U.cloudCover.mul(0.85))));

  // Sterne
  const g: any = d.mul(260);
  const h = fract(sin(dot(floor(g) as any, vec3(12.9898, 78.233, 37.719)) as any).mul(43758.5453));
  const star = smoothstep(0.9965, 1.0, h).mul(smoothstep(0.45, 0.1, fract(g).sub(0.5).length())).mul(U.night).mul(up);
  col = col.add(star.mul(3));

  // Wolken in zwei Lagen
  const p = vec2(d.x, d.z).div(max(d.y, 0).add(0.16));
  const n = mx_fractal_noise_float(vec3(p.mul(1.15).add(time.mul(0.006)), time.mul(0.004)), 5, 2.1, 0.55).mul(0.5).add(0.5);
  const n2 = mx_fractal_noise_float(vec3(p.mul(2.6).sub(time.mul(0.011)), 4.2), 3).mul(0.5).add(0.5);
  const edge = float(0.86).sub(U.cloudCover.mul(0.62));
  const cloud = smoothstep(edge, edge.add(0.2), n.add(n2.mul(0.16))).mul(smoothstep(0.0, 0.16, d.y));
  const shade = smoothstep(edge.add(0.05), edge.add(0.42), n);
  const cc = mix(U.cloudLight, U.cloudDark, shade).add(U.sunColor.mul(pow(s, 9).mul(float(1).sub(shade)).mul(0.6).mul(day)));
  col = mix(col, cc, cloud.mul(0.94));
  m.colorNode = col;
  return m;
}

const c = (r: number, g: number, b: number) => new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace);
const DAY = { zen: c(0.18, 0.52, 0.94), hor: c(0.7, 0.87, 0.98), sun: c(1.0, 0.94, 0.82) };
const DUSK = { zen: c(0.27, 0.3, 0.62), hor: c(1.0, 0.62, 0.42), sun: c(1.0, 0.55, 0.28) };
const NIGHT = { zen: c(0.03, 0.06, 0.18), hor: c(0.11, 0.18, 0.34), sun: c(0.55, 0.68, 1.0) };
const GREY = { zen: c(0.45, 0.53, 0.64), hor: c(0.68, 0.74, 0.8) };

export class Environment {
  hour = 9.5;
  day = 0;
  weather: Weather = "sonnig";
  weatherTimer = 90;
  seasonOverride = -1;
  weatherOverride: Weather | null = null;
  timeScale = 1;
  private cur = { cover: 0.3, rain: 0, mist: 0, season: 0 };
  sun = new THREE.DirectionalLight(0xffffff, 3);
  hemi = new THREE.HemisphereLight(0xbfdcff, 0x6b7a45, 1.1);
  sky: THREE.Mesh;
  private envScene = new THREE.Scene();
  private envRT: THREE.RenderTarget | null = null;
  private pmrem: THREE.PMREMGenerator;
  private envTimer = 0;
  private rainP = makeParticles({ count: 5000, box: [60, 34, 60], size: [0.025, 0.9], fall: 26, sway: 0, color: new THREE.Color(0.75, 0.85, 1.0) });
  private snowP = makeParticles({ count: 3500, box: [70, 30, 70], size: [0.11, 0.11], fall: 1.6, sway: 1.2, color: new THREE.Color(1, 1, 1), round: true });
  private petalP = makeParticles({ count: 600, box: [60, 16, 60], size: [0.16, 0.1], fall: 0.9, sway: 1.8, color: new THREE.Color(1.0, 0.45, 0.62), round: true });
  private flyP = makeParticles({ count: 220, box: [50, 7, 50], size: [0.12, 0.12], fall: 0.15, sway: 1.5, color: new THREE.Color(0.8, 1.0, 0.3), glow: 6, round: true });
  private smoke = makeParticles({
    count: 140, box: [36, 150, 36], size: [20, 20], fall: -5, sway: 0, color: new THREE.Color(0.14, 0.12, 0.13),
    round: true, grow: 3, anchor: new THREE.Vector3(VOLCANO.x, VOLCANO.lavaY + 10, VOLCANO.z),
  });
  private embers = makeParticles({
    count: 300, box: [60, 70, 60], size: [0.7, 0.7], fall: -9, sway: 0, color: new THREE.Color(1.0, 0.35, 0.05),
    glow: 7, round: true, grow: 0.4, anchor: new THREE.Vector3(VOLCANO.x, VOLCANO.lavaY, VOLCANO.z),
  });

  private renderer: THREE.WebGPURenderer;
  private scene: THREE.Scene;

  constructor(renderer: THREE.WebGPURenderer, scene: THREE.Scene, shadowSize: number) {
    this.renderer = renderer;
    this.scene = scene;
    const geo = new THREE.SphereGeometry(1800, 48, 32);
    const mat = skyMaterial();
    this.sky = new THREE.Mesh(geo, mat);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    scene.add(this.sky);
    this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 24), mat));
    this.pmrem = new THREE.PMREMGenerator(renderer);

    const s = this.sun;
    s.castShadow = shadowSize > 0;
    if (shadowSize > 0) {
      s.shadow.mapSize.set(shadowSize, shadowSize);
      const cam = s.shadow.camera;
      cam.left = cam.bottom = -70;
      cam.right = cam.top = 70;
      cam.near = 10;
      cam.far = 520;
      s.shadow.bias = -0.0004;
      s.shadow.normalBias = 0.05;
      s.shadow.radius = 2.5;
    }
    scene.add(s, s.target, this.hemi);
    for (const p of [this.rainP, this.snowP, this.petalP, this.flyP, this.smoke, this.embers]) scene.add(p.mesh);
    this.smoke.opacity.value = 0.34;
    this.embers.opacity.value = 0.9;
  }

  get season() {
    return this.seasonOverride >= 0 ? this.seasonOverride : Math.floor(this.day / 2) % 4;
  }
  get isNight() {
    return this.hour < 5.5 || this.hour > 19;
  }

  private nextWeather() {
    const s = this.season;
    const table: [Weather, number][] = [
      ["sonnig", s === 1 ? 6 : 4],
      ["bewölkt", 3],
      ["regen", s === 0 || s === 2 ? 2 : 1.3],
      ["nebel", s === 2 ? 1.2 : 0.5],
    ];
    let r = Math.random() * table.reduce((a, b) => a + b[1], 0);
    for (const [w, p] of table) if ((r -= p) <= 0) return w;
    return "sonnig";
  }

  update(dt: number, focus: THREE.Vector3, snap = false) {
    this.hour += (dt * this.timeScale * 24) / DAY_SECONDS;
    if (this.hour >= 24) {
      this.hour -= 24;
      this.day++;
    }
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      this.weather = this.nextWeather();
      this.weatherTimer = 70 + Math.random() * 90;
    }
    const w = this.weatherOverride ?? this.weather;
    const k = snap ? 1 : 1 - Math.exp(-dt * 0.35);
    const cur = this.cur;
    cur.cover = lerp(cur.cover, w === "sonnig" ? 0.28 : w === "bewölkt" ? 0.7 : w === "regen" ? 0.95 : 0.55, k);
    cur.rain = lerp(cur.rain, w === "regen" ? 1 : 0, k);
    cur.mist = lerp(cur.mist, w === "nebel" ? 1 : 0, k);
    const season = this.season;
    const winter = season === 3;
    const rain = winter ? 0 : cur.rain;

    U.rain.value = rain;
    U.wet.value = clamp(U.wet.value + (rain > 0.4 ? dt / 14 : -dt / 45) + (snap && rain > 0.5 ? 1 : 0));
    U.snow.value = lerp(U.snow.value, winter ? 0.85 : 0, k);
    U.wind.value = 0.7 + rain * 1.2 + cur.cover * 0.4;
    U.cloudCover.value = cur.cover;
    const pal = PALETTE[season];
    const tk = snap ? 1 : 1 - Math.exp(-dt * 0.6);
    U.grassTint.value.lerp(new THREE.Color(...(pal.grass as [number, number, number])), tk);
    U.leafTint.value.lerp(new THREE.Color(...(pal.leaf as [number, number, number])), tk);
    U.blossom.value.lerp(new THREE.Color(...(pal.blossom as [number, number, number])), tk);
    U.focus.value.copy(focus);

    // Sonnenstand
    const ang = ((this.hour - 6) / 12) * Math.PI;
    const elev = Math.sin(ang);
    const sunDir = new THREE.Vector3(Math.cos(ang) * 0.85, elev * 0.9, 0.42).normalize();
    const night = 1 - smooth(-0.12, 0.18, elev);
    const dusk = (1 - smooth(0.05, 0.5, Math.abs(elev))) * (1 - night * 0.6);
    const grey = smooth(0.35, 0.95, cur.cover);
    const lightDir = elev > -0.02 ? sunDir : new THREE.Vector3(-sunDir.x, Math.max(0.35, -sunDir.y), sunDir.z).normalize();

    const mixc = (key: "zen" | "hor" | "sun") => DAY[key].clone().lerp(DUSK[key], dusk).lerp(NIGHT[key], night);
    U.night.value = night;
    U.sunDir.value.copy(elev > -0.02 ? sunDir : lightDir);
    U.sunColor.value.copy(mixc("sun"));
    U.zenith.value.copy(mixc("zen")).lerp(GREY.zen.clone().multiplyScalar(1 - night * 0.9), grey * 0.8);
    U.horizon.value.copy(mixc("hor")).lerp(GREY.hor.clone().multiplyScalar(1 - night * 0.85), grey * 0.7);
    U.cloudLight.value.setRGB(1, 1, 1).lerp(DUSK.hor, dusk * 0.6).multiplyScalar(lerp(1, 0.12, night) * lerp(1.05, 0.72, grey));
    U.cloudDark.value.copy(U.cloudLight.value).multiply(c(0.62, 0.7, 0.86)).multiplyScalar(lerp(1, 0.72, rain));
    U.fogColor.value.copy(U.horizon.value);
    U.fogDensity.value = lerp(0.0011, 0.0028, grey * 0.5) + rain * 0.0022 + cur.mist * 0.011;
    U.fogHeight.value = lerp(0.045, 0.028, cur.mist);

    this.sun.color.copy(U.sunColor.value);
    const low = smooth(-0.02, 0.2, Math.abs(elev));
    this.sun.intensity = lerp(3.4, 0.55, night) * lerp(1, 0.3, grey) * lerp(0.35, 1, low);
    // Schattenkamera am Texelraster ausrichten, gegen Flimmern
    const texel = 140 / this.sun.shadow.mapSize.x;
    const fx = Math.round(focus.x / texel) * texel;
    const fz = Math.round(focus.z / texel) * texel;
    this.sun.target.position.set(fx, focus.y, fz);
    this.sun.position.set(fx, focus.y, fz).addScaledVector(lightDir, 260);
    this.hemi.color.copy(U.zenith.value).lerp(new THREE.Color(1, 1, 1), 0.45);
    this.hemi.groundColor.setRGB(0.32, 0.3, 0.18).multiplyScalar(1 - night * 0.7);
    this.hemi.intensity = lerp(0.75, 0.7, night) + grey * 0.35;

    this.rainP.opacity.value = rain * 0.45;
    this.rainP.mesh.visible = rain > 0.03;
    const snowing = winter ? Math.max(cur.rain, 0.35) : 0;
    this.snowP.opacity.value = snowing;
    this.snowP.mesh.visible = snowing > 0.03;
    this.petalP.mesh.visible = (season === 0 || season === 2) && rain < 0.3;
    this.petalP.opacity.value = 0.9;
    this.petalP.color.value.setRGB(1.0, season === 0 ? 0.45 : 0.28, season === 0 ? 0.62 : 0.03);
    this.flyP.mesh.visible = night > 0.5 && !winter && rain < 0.3;
    this.flyP.opacity.value = night;

    this.sky.position.set(focus.x, 0, focus.z);

    this.envTimer -= dt;
    if (this.envTimer <= 0 || snap) {
      this.envTimer = 4;
      this.refreshEnv();
    }
  }

  /** HDR-Umgebungslicht aus dem Himmel (bildbasierte Beleuchtung). */
  private refreshEnv() {
    const rt = this.pmrem.fromScene(this.envScene, 0.02, 0.1, 500, (this.envRT ? { renderTarget: this.envRT } : {}) as any);
    if (!this.envRT) {
      this.envRT = rt as unknown as THREE.RenderTarget;
      this.scene.environment = this.envRT.texture;
      this.scene.environmentIntensity = 0.55;
    }
    void this.renderer;
  }
}
