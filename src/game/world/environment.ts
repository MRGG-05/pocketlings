// @ts-nocheck
// Sky, sun/moon, time of day, seasons, weather state machine, fog, IBL environment map and GPU particle fields.
import * as THREE from 'three/webgpu';
import { SkyMesh } from 'three/addons/objects/SkyMesh.js';
import {
  uniform, vec3, float, fog, positionView, positionWorld, exp, cameraPosition, mod, attribute, sin, cos, time, mix, smoothstep,
} from 'three/tsl';
import { Biome } from './map';
import { clamp, lerp, smoothstep as sstep, mulberry32 } from './noise';

export type WeatherKind = 'clear' | 'cloudy' | 'rain' | 'fog';
export const SEASON_NAMES = ['Frühling', 'Sommer', 'Herbst', 'Winter'];
export const WEATHER_NAMES: Record<WeatherKind, string> = { clear: 'Sonnig', cloudy: 'Bewölkt', rain: 'Regen', fog: 'Nebel' };

const WEATHER_TARGET: Record<WeatherKind, { cloud: number; rain: number; fog: number; wind: number }> = {
  clear: { cloud: 0.1, rain: 0, fog: 0.05, wind: 0.2 },
  cloudy: { cloud: 0.68, rain: 0, fog: 0.12, wind: 0.38 },
  rain: { cloud: 0.95, rain: 0.85, fog: 0.35, wind: 0.55 },
  fog: { cloud: 0.55, rain: 0, fog: 0.9, wind: 0.08 },
};
const WEATHER_ODDS: Record<number, [WeatherKind, number][]> = {
  0: [['clear', 0.34], ['cloudy', 0.3], ['rain', 0.26], ['fog', 0.1]],
  1: [['clear', 0.36], ['cloudy', 0.24], ['rain', 0.36], ['fog', 0.04]],
  2: [['clear', 0.46], ['cloudy', 0.3], ['rain', 0.14], ['fog', 0.1]],
  3: [['clear', 0.4], ['cloudy', 0.33], ['rain', 0.1], ['fog', 0.17]],
};

const C = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
const GRASS = [C(1.0, 1.1, 0.86), C(0.78, 1.06, 0.55), C(1.4, 1.02, 0.55), C(0.98, 0.94, 0.86)];
const LEAF = [C(1.0, 0.6, 0.78), C(0.16, 0.5, 0.12), C(0.86, 0.26, 0.07), C(0.4, 0.28, 0.22)];
const CONIFER = [C(0.1, 0.32, 0.17), C(0.07, 0.28, 0.13), C(0.1, 0.28, 0.14), C(0.2, 0.36, 0.32)];
const SNOWLINE = [190, 270, 200, 45];
const SNOWAMT = [0.18, 0, 0.1, 1];
const FROST = [0, 0, 0.02, 0.35];
const SUN_ELEV = [0.84, 0.97, 0.84, 0.62];

function seasonWeights(s: number) {
  const w = [0, 0, 0, 0];
  let sum = 0;
  for (let i = 0; i < 4; i++) {
    let d = Math.abs(s - (i + 0.5)); d = Math.min(d, 4 - d);
    w[i] = 1 - sstep(0.3, 0.95, d); sum += w[i];
  }
  return w.map(v => v / sum);
}

interface FieldOpts { count: number; box: number; height: number; fall: number; sway?: number; size?: number; color: THREE.Color; lines?: boolean; len?: number; additive?: boolean; wind?: number; }

export class Environment {
  sun = new THREE.DirectionalLight(0xffffff, 3);
  moon = new THREE.DirectionalLight(0x6f86d8, 0);
  hemi = new THREE.HemisphereLight(0x9fc4ff, 0x4a5a3a, 0.2);
  sky = new SkyMesh();
  envScene = new THREE.Scene();
  pmrem: THREE.PMREMGenerator | null = null;
  envRT: THREE.RenderTarget | null = null;
  stars: THREE.Points;
  moonMesh: THREE.Mesh;
  fields: Record<string, { obj: THREE.Object3D; mat: THREE.Material; amount: number }> = {};

  // clock
  hour = 9.2;
  day = 0.0;
  dayLength = 600;
  seasonDays = 2;
  forcedSeason: number | null = null;
  seasonF = 0.5; // 0..4 continuous
  seasonW = [1, 0, 0, 0];

  // weather
  kind: WeatherKind = 'clear';
  weatherTimer = 80;
  cur = { cloud: 0.1, rain: 0, fog: 0.05, wind: 0.2 };
  wet = 0;
  localRain = 0;
  snowing = 0; // 0 rain .. 1 snow
  biome: number = Biome.Meadow;
  playerY = 5;

  // derived, read by other systems
  sunDir = new THREE.Vector3(0.5, 0.8, 0.3);
  dayF = 1;
  nightF = 0;
  twilight = 0;
  exposureTarget = 1;
  skyHorizon = new THREE.Color(0.65, 0.78, 0.92);
  rng = mulberry32(99);

  U = {
    fogColor: uniform(new THREE.Color(0.65, 0.78, 0.92)),
    fogDensity: uniform(0.00055),
    fogBase: uniform(8),
    fogFalloff: uniform(0.012),
    wind: uniform(0.2),
    windDir: uniform(new THREE.Vector2(1, 0.4)),
    nightGlow: uniform(0),
    leaf: uniform(new THREE.Color(1, 0.6, 0.78)),
    leafScale: uniform(1),
    conifer: uniform(new THREE.Color(0.1, 0.3, 0.15)),
    sunDirU: uniform(new THREE.Vector3(0.5, 0.8, 0.3)),
    sunColorU: uniform(new THREE.Color(1, 0.95, 0.85)),
    grassTint: uniform(new THREE.Color(1, 1, 1)),
    playerPos: uniform(new THREE.Vector3()),
    rain: uniform(0),
  };

  terrainU: any = null;
  waterU: any = null;
  private envTimer = 0;
  private envDirty = true;
  private lastEnvSun = new THREE.Vector3();
  useFogNode = true;
  envScale = 0.3;
  sunScale = 1;

  constructor(public scene: THREE.Scene, public renderer: THREE.WebGPURenderer) {
    scene.background = new THREE.Color(0x87b7e8);
    this.sky.scale.setScalar(3200);
    scene.add(this.sky);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.near = 1; this.sun.shadow.camera.far = 600;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.06;
    scene.add(this.sun, this.sun.target, this.moon, this.moon.target, this.hemi);

    // stars
    const rng = mulberry32(5), n = 1800, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = rng() * 2 - 1, a = rng() * Math.PI * 2, r = Math.sqrt(1 - u * u);
      pos.set([r * Math.cos(a) * 1500, u * 1500, r * Math.sin(a) * 1500], i * 3);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const sm = new THREE.PointsNodeMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false });
    sm.opacity = 0;
    this.stars = new THREE.Points(sg, sm);
    this.stars.frustumCulled = false; this.stars.renderOrder = -1;
    scene.add(this.stars);
    // moon
    const mm = new THREE.MeshBasicNodeMaterial({ color: 0xf3f0d8, fog: false });
    this.moonMesh = new THREE.Mesh(new THREE.SphereGeometry(55, 32, 16), mm);
    scene.add(this.moonMesh);

    // fog node: exp2 distance fog attenuated with height
    const dist = positionView.z.negate();
    const hAtt = exp(positionWorld.y.sub(this.U.fogBase).max(0).mul(this.U.fogFalloff).negate());
    const d = this.U.fogDensity.mul(hAtt.mul(0.65).add(0.35));
    const f = float(1).sub(exp(dist.mul(d).mul(dist.mul(d)).negate()));
    this.fogNode = fog(this.U.fogColor, f);
    scene.fogNode = this.fogNode;

    // precipitation + ambience particle fields
    this.fields.rain = this.makeField({ count: 3200, box: 46, height: 34, fall: 26, color: C(0.75, 0.83, 0.95), lines: true, len: 0.9, wind: 0.35 });
    this.fields.snow = this.makeField({ count: 2600, box: 46, height: 30, fall: 1.6, sway: 1.4, size: 0.09, color: C(1, 1, 1) });
    this.fields.petals = this.makeField({ count: 900, box: 50, height: 22, fall: 0.9, sway: 2.2, size: 0.11, color: C(1, 0.68, 0.82), wind: 1.4 });
    this.fields.leaves = this.makeField({ count: 800, box: 50, height: 22, fall: 1.3, sway: 2.5, size: 0.13, color: C(0.95, 0.4, 0.1), wind: 1.6 });
    this.fields.fireflies = this.makeField({ count: 260, box: 40, height: 5, fall: -0.05, sway: 1.0, size: 0.16, color: C(0.7, 1, 0.3), additive: true, wind: 0.1 });
    this.fields.embers = this.makeField({ count: 420, box: 50, height: 30, fall: -2.2, sway: 1.6, size: 0.14, color: C(1, 0.45, 0.1), additive: true, wind: 0.8 });
    for (const k in this.fields) { this.fields[k].obj.visible = false; scene.add(this.fields[k].obj); }
  }
  fogNode: any;

  private makeField(o: FieldOpts) {
    const rng = mulberry32(o.count * 7 + (o.lines ? 1 : 2));
    const verts = o.lines ? o.count * 2 : o.count;
    const base = new Float32Array(verts * 3);
    const top = new Float32Array(verts);
    for (let i = 0; i < o.count; i++) {
      const x = rng(), y = rng(), z = rng();
      if (o.lines) {
        base.set([x, y, z], i * 6); base.set([x, y, z], i * 6 + 3);
        top[i * 2] = 0; top[i * 2 + 1] = 1;
      } else base.set([x, y, z], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(base, 3));
    g.setAttribute('top', new THREE.BufferAttribute(top, 1));
    const b = attribute('position', 'vec3');
    const ph = b.x.mul(31.7).add(b.z.mul(17.3));
    const t = time;
    const wind = this.U.wind.mul(o.wind ?? 0.5).add(0.05);
    const wx = this.U.windDir.x, wz = this.U.windDir.y;
    const cx = cameraPosition.x, cy = cameraPosition.y, cz = cameraPosition.z;
    const sway = o.sway ?? 0;
    const speed = float(o.fall).mul(b.y.mul(0.5).add(0.75));
    const x = cx.add(mod(b.x.mul(o.box).sub(cx).add(wx.mul(wind).mul(t).mul(3)).add(sin(t.mul(0.8).add(ph)).mul(sway)), o.box)).sub(o.box / 2);
    const y = cy.add(mod(b.y.mul(o.height).sub(cy).sub(speed.mul(t)), o.height)).sub(o.height * 0.45);
    const z = cz.add(mod(b.z.mul(o.box).sub(cz).add(wz.mul(wind).mul(t).mul(3)).add(cos(t.mul(0.7).add(ph)).mul(sway)), o.box)).sub(o.box / 2);
    let p = vec3(x, y, z);
    let mat: any, obj: THREE.Object3D;
    if (o.lines) {
      const tp = attribute('top', 'float');
      p = p.add(vec3(wx.mul(wind).mul(-0.25), 1, wz.mul(wind).mul(-0.25)).normalize().mul(tp.mul(o.len ?? 1)));
      mat = new THREE.LineBasicNodeMaterial({ color: o.color, transparent: true, depthWrite: false, fog: false });
      mat.positionNode = p;
      obj = new THREE.LineSegments(g, mat);
    } else {
      mat = new THREE.PointsNodeMaterial({ color: o.color, size: o.size ?? 0.1, sizeAttenuation: true, transparent: true, depthWrite: false, fog: false });
      if (o.additive) mat.blending = THREE.AdditiveBlending;
      mat.positionNode = p;
      obj = new THREE.Points(g, mat);
    }
    obj.frustumCulled = false;
    obj.renderOrder = 5;
    return { obj, mat, amount: 0 };
  }

  bind(terrainU: any, waterU: any) { this.terrainU = terrainU; this.waterU = waterU; }

  get seasonIndex() { return this.forcedSeason ?? Math.min(3, Math.floor(this.seasonF)); }
  get dominantSeason() { let b = 0; this.seasonW.forEach((w, i) => { if (w > this.seasonW[b]) b = i; }); return b; }
  get hourLabel() { const h = Math.floor(this.hour), m = Math.floor((this.hour - h) * 60); return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; }
  get dayPart() { const h = this.hour; return h < 5 ? 'Nacht' : h < 9 ? 'Morgen' : h < 17 ? 'Tag' : h < 20 ? 'Abend' : 'Nacht'; }

  setSeason(i: number | null) { this.forcedSeason = i; this.envDirty = true; }
  setWeather(k: WeatherKind) { this.kind = k; this.weatherTimer = 150; this.envDirty = true; }
  setHour(h: number) { this.hour = ((h % 24) + 24) % 24; this.envDirty = true; }

  serialize() { return { hour: this.hour, day: this.day, kind: this.kind, forced: this.forcedSeason, wet: this.wet }; }
  restore(s: any) { if (!s) return; this.hour = s.hour ?? 9; this.day = s.day ?? 0; this.kind = s.kind ?? 'clear'; this.forcedSeason = s.forced ?? null; this.wet = s.wet ?? 0; }

  private pickWeather() {
    const odds = WEATHER_ODDS[this.dominantSeason];
    let r = this.rng(), acc = 0;
    for (const [k, p] of odds) { acc += p; if (r <= acc) { this.kind = k; break; } }
    this.weatherTimer = 90 + this.rng() * 120;
  }

  update(dt: number, camPos: THREE.Vector3, playerPos: THREE.Vector3, biome: number, settings: any) {
    this.dayLength = settings.dayLength; this.seasonDays = settings.seasonDays;
    this.biome = biome; this.playerY = playerPos.y;
    // clock
    const dh = (dt / this.dayLength) * 24;
    this.hour += dh;
    if (this.hour >= 24) { this.hour -= 24; this.day += 1; }
    const yearPhase = ((this.day + this.hour / 24) / (this.seasonDays * 4)) % 1;
    this.seasonF = yearPhase * 4;
    if (this.forcedSeason !== null) this.seasonF = this.forcedSeason + 0.5;
    this.seasonW = seasonWeights(this.seasonF);
    const sw = this.seasonW;

    // weather
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) this.pickWeather();
    const tg = WEATHER_TARGET[this.kind];
    const k = 1 - Math.exp(-dt / 14);
    this.cur.cloud = lerp(this.cur.cloud, tg.cloud, k); this.cur.rain = lerp(this.cur.rain, tg.rain, k);
    this.cur.fog = lerp(this.cur.fog, tg.fog, k); this.cur.wind = lerp(this.cur.wind, tg.wind, k);
    const arid = biome === Biome.Desert ? 0.12 : biome === Biome.Canyon ? 0.45 : 1;
    this.localRain = this.cur.rain * arid;
    const cold = sw[3] * 0.9 + (biome === Biome.Mountain ? 0.7 : 0) + clamp((this.playerY - 120) / 160) * 0.8;
    this.snowing = lerp(this.snowing, clamp(cold - 0.35) > 0.2 ? 1 : 0, 1 - Math.exp(-dt / 3));
    // wetness: rises in rain, dries slowly (snow doesn't wet)
    const wetGain = this.localRain * (1 - this.snowing) * 0.045;
    const dry = (1 - this.localRain) * (0.5 + 0.5 * this.dayF) * 0.0045 * (biome === Biome.Desert ? 3 : 1);
    this.wet = clamp(this.wet + (wetGain - dry) * dt, 0, 1);

    // sun
    const ha = ((this.hour - 6) / 12) * Math.PI;
    const elev = lerp(lerp(SUN_ELEV[0], SUN_ELEV[1], 0), 0, 0) + sw.reduce((a, w, i) => a + w * SUN_ELEV[i], 0);
    this.sunDir.set(Math.cos(ha), Math.sin(ha) * elev, 0.32).normalize();
    const sy = this.sunDir.y;
    this.dayF = sstep(-0.06, 0.2, sy);
    this.nightF = 1 - sstep(-0.22, 0.02, sy);
    this.twilight = Math.max(0, 1 - Math.abs(sy) / 0.28) * (1 - this.nightF * 0.6);
    const cloud = this.cur.cloud;

    // sky uniforms
    const sky = this.sky;
    sky.sunPosition.value.copy(this.sunDir);
        sky.rayleigh.value = 2.3 + this.twilight * 1.2 - cloud * 1.0;
    sky.mieCoefficient.value = (0.004 + this.cur.fog * 0.02 + cloud * 0.01) * (1 + cloud * 3);
    sky.mieDirectionalG.value = 0.82;
    sky.cloudCoverage.value = clamp(cloud * 0.95 + 0.03);
    sky.cloudDensity.value = 0.35 + cloud * 0.45;
    sky.showSunDisc.value = cloud < 0.7 ? 1 : 0;

    // lights
    const warm = new THREE.Color(1, 0.5, 0.22).lerp(new THREE.Color(1, 0.96, 0.88), sstep(0.0, 0.4, sy));
    this.sun.color.copy(warm);
    this.sun.intensity = this.sunScale * 3.0 * this.dayF * (1 - 0.82 * cloud - 0.1 * this.cur.rain);
    this.moon.intensity = 0.55 * this.nightF * (1 - 0.6 * cloud);
    this.moon.position.copy(this.sunDir).multiplyScalar(-1).add(new THREE.Vector3(0.2, 0.1, 0)).normalize().multiplyScalar(300).add(playerPos);
    this.moon.target.position.copy(playerPos);
    this.hemi.intensity = 0.1 + 0.5 * this.nightF + 0.25 * this.dayF * cloud;
    this.hemi.color.setRGB(0.55, 0.7, 1.0).lerp(new THREE.Color(0.15, 0.2, 0.4), this.nightF);
    this.hemi.groundColor.setRGB(0.3, 0.34, 0.2).lerp(new THREE.Color(0.05, 0.06, 0.1), this.nightF);
    this.U.sunDirU.value.copy(this.sunDir);
    this.U.sunColorU.value.copy(warm).multiplyScalar(this.dayF);

    // sun shadow follows the player (snapped)
    const sh = this.sun.shadow.camera;
    const R = settings.shadowRadius ?? 70;
    sh.left = -R; sh.right = R; sh.top = R; sh.bottom = -R; sh.updateProjectionMatrix();
    const tx = Math.round(playerPos.x), tz = Math.round(playerPos.z), ty = Math.round(playerPos.y);
    this.sun.target.position.set(tx, ty, tz);
    this.sun.position.set(tx + this.sunDir.x * 260, ty + Math.max(this.sunDir.y, 0.08) * 260, tz + this.sunDir.z * 260);
    this.sun.castShadow = settings.shadows && this.sun.intensity > 0.05;

    // fog colour from the sky colour model
    const dayC = new THREE.Color(0.66, 0.79, 0.93), dusk = new THREE.Color(1.0, 0.62, 0.42), night = new THREE.Color(0.02, 0.035, 0.08);
    const grey = new THREE.Color(0.6, 0.64, 0.68), mist = new THREE.Color(0.74, 0.78, 0.8);
    const fc = dayC.clone().lerp(dusk, this.twilight * 0.7).lerp(night, this.nightF).lerp(grey.multiplyScalar(0.25 + this.dayF * 0.75), cloud * 0.75).lerp(mist.multiplyScalar(0.2 + 0.8 * this.dayF), this.cur.fog * 0.7);
    this.skyHorizon.copy(fc);
    this.U.fogColor.value.copy(fc);
    const volc = biome === Biome.Volcano ? 0.0007 : 0;
    this.U.fogDensity.value = 0.00045 + this.cur.fog * 0.0042 + this.cur.rain * 0.0009 + volc + this.twilight * 0.0001;
    this.U.fogBase.value = 4 + this.playerY * 0.1;
    this.U.fogFalloff.value = lerp(0.016, 0.006, this.cur.fog);
    (this.scene.background as THREE.Color).copy(fc);

    // exposure
    this.exposureTarget = lerp(0.8, 2.4, this.nightF) * (1 + 0.28 * cloud) * (1 - 0.1 * this.twilight);

    // IBL
    this.scene.environmentIntensity = this.envScale * (0.1 + 0.85 * this.dayF * (1 - 0.3 * cloud) + 0.35 * this.twilight + 0.12 * this.nightF);
    this.scene.backgroundIntensity = 1;
    this.envTimer -= dt;
    if (this.envTimer <= 0 && settings.envUpdate || this.envDirty && !this.envRT) {
      if (this.sunDir.distanceTo(this.lastEnvSun) > 0.012 || this.envDirty) { this.updateEnvMap(); this.lastEnvSun.copy(this.sunDir); }
      this.envTimer = 6; this.envDirty = false;
    }

    // stars + moon
    this.stars.material.opacity = clamp(this.nightF * (1 - cloud * 0.9) * 0.95);
    this.stars.position.copy(camPos);
    this.moonMesh.position.copy(camPos).addScaledVector(this.sunDir, -1300);
    this.moonMesh.visible = this.nightF > 0.02 || this.sunDir.y < 0.1;
    this.sky.position.copy(camPos);

    // shared uniforms
    this.U.wind.value = this.cur.wind;
    this.U.rain.value = this.localRain;
    this.U.nightGlow.value = clamp(this.nightF + this.cur.rain * 0.25 * this.dayF + cloud * 0.15 * (1 - this.dayF) + this.twilight * 0.5);
    const sel = (arr: THREE.Color[], out: THREE.Color) => { out.setRGB(0, 0, 0); arr.forEach((c, i) => { out.r += c.r * sw[i]; out.g += c.g * sw[i]; out.b += c.b * sw[i]; }); return out; };
    sel(GRASS, this.U.grassTint.value);
    sel(LEAF, this.U.leaf.value);
    sel(CONIFER, this.U.conifer.value);
    this.U.leafScale.value = 1 - sw[3] * 0.98;
    this.U.playerPos.value.copy(playerPos);
    const tu = this.terrainU;
    if (tu) {
      tu.wet.value = this.wet; tu.rain.value = this.localRain * (1 - this.snowing);
      tu.snow.value = Math.min(1, sw.reduce((a, w, i) => a + w * SNOWAMT[i], 0) + this.snowing * this.localRain * 0.6);
      tu.snowLine.value = sw.reduce((a, w, i) => a + w * SNOWLINE[i], 0) - this.snowing * this.localRain * 60;
      tu.frost.value = sw.reduce((a, w, i) => a + w * FROST[i], 0);
      tu.grass.value.copy(this.U.grassTint.value);
    }
    if (this.waterU) { this.waterU.wind.value = this.cur.wind; this.waterU.rain.value = this.localRain; }

    // particle fields
    const pf = settings.particles ?? 1;
    const setF = (name: string, amt: number, opacity = 1) => {
      const f = this.fields[name]; f.amount = amt * pf;
      f.obj.visible = f.amount > 0.02;
      f.mat.opacity = clamp(f.amount * opacity);
    };
    const precip = this.localRain > 0.08 ? this.localRain : 0;
    setF('rain', precip * (1 - this.snowing), 0.55);
    setF('snow', Math.max(precip * this.snowing, sw[3] * 0.25 * (biome === Biome.Desert ? 0 : 1) * (1 - this.localRain)), 0.9);
    setF('petals', sw[0] * (biome === Biome.Meadow || biome === Biome.Forest || biome === Biome.Beach ? 1 : 0.15) * (1 - this.localRain) * (0.4 + this.cur.wind), 0.95);
    setF('leaves', sw[2] * (biome === Biome.Forest || biome === Biome.Meadow ? 1 : 0.1) * (1 - this.localRain * 0.6) * (0.5 + this.cur.wind), 0.95);
    setF('fireflies', this.nightF * (sw[1] * 0.8 + sw[0] * 0.5) * (biome === Biome.Forest || biome === Biome.Meadow || biome === Biome.Lake ? 1 : 0) * (1 - this.localRain), 1);
    setF('embers', biome === Biome.Volcano ? 1 : 0, 1);
  }

  /** rebuild the PMREM image-based-lighting texture from the live sky */
  updateEnvMap() {
    try {
      if (!this.pmrem) this.pmrem = new THREE.PMREMGenerator(this.renderer);
      this.envScene.add(this.sky);
      const s = this.sky.scale.x; this.sky.position.set(0, 0, 0);
      const rt = this.pmrem.fromScene(this.envScene, 0, 1, s * 2);
      this.scene.add(this.sky);
      if (this.envRT) this.envRT.dispose();
      this.envRT = rt;
      this.scene.environment = rt.texture;
    } catch (e) {
      this.scene.add(this.sky);
      console.warn('[env] PMREM update failed', e);
    }
  }

  setFogMode(useNode: boolean) {
    this.useFogNode = useNode;
    this.scene.fogNode = useNode ? this.fogNode : null;
  }
}

export { mix, smoothstep };
