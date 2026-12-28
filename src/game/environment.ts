import * as THREE from "three/webgpu";
import type { PropHandles } from "./props";
import { mulberry32, smoothstep } from "./noise";
import { SEASONS, type Season, type Weather } from "./settings";

/** Radius of the sky dome in world units. */
export const SKY_RADIUS = 900;

export interface EnvironmentRefs {
  scene: THREE.Scene;
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  sky: THREE.Mesh;
  props: PropHandles;
  terrainMaterial: THREE.MeshStandardMaterial;
}

/** One in-game day lasts this many real seconds at x1 speed. */
const DAY_SECONDS = 720;
/** A season lasts this many in-game days. */
const SEASON_DAYS = 3;
const RAIN_N = 2200;
const SNOW_N = 1600;
const CLOUD_N = 12;

const THEMES: Record<Season, { terrain: [number, number, number]; canopy: string | null; mix: number }> = {
  spring: { terrain: [1.04, 1.1, 0.96], canopy: "#9be36b", mix: 0.35 },
  summer: { terrain: [1, 1, 1], canopy: null, mix: 0 },
  autumn: { terrain: [1.1, 0.92, 0.74], canopy: "#ec7a2c", mix: 0.8 },
  winter: { terrain: [1.22, 1.26, 1.32], canopy: "#e9f3fb", mix: 0.8 },
};
const AUTUMN_ALT = new THREE.Color("#d9472b");
const WARM_SUN = new THREE.Color("#fff1d6");
const DUSK_SUN = new THREE.Color("#ff9a55");
const DAY_HEMI = new THREE.Color("#cfe9ff");
const NIGHT_HEMI = new THREE.Color("#2a3f78");
const DAY_ZEN = new THREE.Color("#2f78d6");
const DAY_HOR = new THREE.Color("#bfe3fb");
const DUSK_ZEN = new THREE.Color("#3d3f86");
const DUSK_HOR = new THREE.Color("#ffb27a");
const NIGHT_ZEN = new THREE.Color("#050b22");
const NIGHT_HOR = new THREE.Color("#1b2a55");
const OVERCAST = new THREE.Color("#9aa6b2");
const RAIN_SKY = new THREE.Color("#5d6a78");
const WHITE_CLOUD = new THREE.Color("#ffffff");
const RAIN_CLOUD = new THREE.Color("#4f5966");

/**
 * Time of day, day/night lighting, weather (clouds, rain, snow), seasons
 * and wetness. Runs every frame from the engine.
 */
export class Environment {
  hour = 9;
  timeScale = 1;
  season: Season = "spring";
  weather: Weather = "clear";

  private refs: EnvironmentRefs;
  private baseFog: number;
  private particleDensity: number;
  private dayCount = 0;
  private cloud = 0.15;
  private rain = 0;
  private wet = 0;
  private time = 0;
  private weatherTimer = 80;
  private rand = mulberry32(777);
  private sunDir = new THREE.Vector3(1, 0.5, 0.45).normalize();
  private clouds: THREE.Group[] = [];
  private cloudMat: THREE.MeshStandardMaterial;
  private rainRelX = new Float32Array(RAIN_N);
  private rainRelY = new Float32Array(RAIN_N);
  private rainRelZ = new Float32Array(RAIN_N);
  private rainSpeed = new Float32Array(RAIN_N);
  private rainPos: Float32Array;
  private rainLines: THREE.LineSegments;
  private snowRel = new Float32Array(SNOW_N * 3);
  private snowPos: Float32Array;
  private snowPoints: THREE.Points;
  private tint = new THREE.Color();
  private zen = new THREE.Color();
  private hor = new THREE.Color();
  private scratch = new THREE.Color();
  private tmpCanopy = new THREE.Color();

  constructor(refs: EnvironmentRefs, baseFog: number, particles: number) {
    this.refs = refs;
    this.baseFog = baseFog;
    this.particleDensity = particles;

    // Clouds: clusters of soft spheres drifting high above the map.
    this.cloudMat = new THREE.MeshStandardMaterial({
      color: "#ffffff",
      roughness: 1,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const cloudGeo = new THREE.SphereGeometry(1, 14, 10);
    for (let i = 0; i < CLOUD_N; i++) {
      const g = new THREE.Group();
      const puffs = 4 + Math.floor(this.rand() * 3);
      for (let j = 0; j < puffs; j++) {
        const m = new THREE.Mesh(cloudGeo, this.cloudMat);
        const r = 8 + this.rand() * 7;
        m.scale.set(r, r * 0.55, r * 0.8);
        m.position.set((j - puffs / 2) * 9 + this.rand() * 4, this.rand() * 3, (this.rand() - 0.5) * 6);
        g.add(m);
      }
      g.position.set((this.rand() - 0.5) * 760, 105 + this.rand() * 28, (this.rand() - 0.5) * 760);
      g.userData.phase = i / CLOUD_N;
      this.clouds.push(g);
      refs.scene.add(g);
    }

    // Rain: line segments relative to the focus point.
    for (let i = 0; i < RAIN_N; i++) this.spawnRain(i, true);
    this.rainPos = new Float32Array(RAIN_N * 6);
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute("position", new THREE.BufferAttribute(this.rainPos, 3));
    rainGeo.setDrawRange(0, 0);
    this.rainLines = new THREE.LineSegments(
      rainGeo,
      new THREE.LineBasicMaterial({ color: "#d6ecff", transparent: true, opacity: 0.5, depthWrite: false }),
    );
    this.rainLines.frustumCulled = false;
    refs.scene.add(this.rainLines);

    // Snow: points that fall in winter rain.
    for (let i = 0; i < SNOW_N; i++) {
      this.snowRel[i * 3] = (this.rand() - 0.5) * 140;
      this.snowRel[i * 3 + 1] = this.rand() * 50;
      this.snowRel[i * 3 + 2] = (this.rand() - 0.5) * 140;
    }
    this.snowPos = new Float32Array(SNOW_N * 3);
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute("position", new THREE.BufferAttribute(this.snowPos, 3));
    snowGeo.setDrawRange(0, 0);
    this.snowPoints = new THREE.Points(
      snowGeo,
      new THREE.PointsMaterial({ color: "#ffffff", size: 0.6, transparent: true, opacity: 0.9, depthWrite: false }),
    );
    this.snowPoints.frustumCulled = false;
    refs.scene.add(this.snowPoints);

    this.applyCanopyColors();
  }

  setWeather(w: Weather): void {
    this.weather = w;
    this.weatherTimer = 70 + this.rand() * 90;
  }

  setSeason(s: Season): void {
    if (s === this.season) return;
    this.season = s;
    this.applyCanopyColors();
  }

  setHour(h: number): void {
    this.hour = ((h % 24) + 24) % 24;
  }

  setTimeScale(s: number): void {
    this.timeScale = s;
  }

  setBaseFog(density: number): void {
    this.baseFog = density;
  }

  setParticleDensity(p: number): void {
    this.particleDensity = p;
  }

  /** Snapshot for the HUD and control panel. */
  describe(): { hour: number; timeLabel: string; season: Season; weather: Weather } {
    const h = Math.floor(this.hour);
    const m = Math.floor((this.hour - h) * 60);
    return {
      hour: this.hour,
      timeLabel: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`,
      season: this.season,
      weather: this.weather,
    };
  }

  /** Advances time, weather, lighting and particles. `focus` is the camera target. */
  update(dt: number, focus: THREE.Vector3): void {
    this.time += dt;

    // Time of day and seasons.
    this.hour += dt * this.timeScale * (24 / DAY_SECONDS);
    if (this.hour >= 24) {
      this.hour -= 24;
      this.dayCount++;
      if (this.dayCount % SEASON_DAYS === 0) {
        this.setSeason(SEASONS[(SEASONS.indexOf(this.season) + 1) % SEASONS.length]);
      }
    }

    // Weather changes on its own, and can be set by the player.
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) this.setWeather(this.pickNextWeather());
    const cloudTarget = this.weather === "clear" ? 0.12 : this.weather === "cloudy" ? 0.7 : 0.95;
    const rainTarget = this.weather === "rain" ? 1 : 0;
    this.cloud += (cloudTarget - this.cloud) * Math.min(1, dt * 0.4);
    this.rain += (rainTarget - this.rain) * Math.min(1, dt * 0.6);
    // Ground gets wet quickly and dries slowly.
    this.wet += (this.rain * 0.9 - this.wet) * Math.min(1, dt * (this.rain > this.wet ? 0.5 : 0.08));

    // Sun path: elevation follows sin(theta), 06:00 sunrise, 18:00 sunset.
    const theta = ((this.hour - 6) / 24) * Math.PI * 2;
    const elev = Math.sin(theta);
    this.sunDir.set(Math.cos(theta), elev, 0.45).normalize();
    const day = smoothstep(-0.12, 0.22, elev);
    const dusk = 1 - smoothstep(0, 0.35, Math.abs(elev));
    const night = 1 - day;

    const { sun, hemi, scene, sky, props, terrainMaterial } = this.refs;
    sun.intensity = day * 2.8 * (1 - 0.45 * this.cloud) * (1 - 0.3 * this.rain);
    sun.color.copy(WARM_SUN).lerp(DUSK_SUN, dusk * 0.85);
    sun.position.copy(focus).addScaledVector(this.sunDir, 160);
    sun.target.position.copy(focus);
    sun.target.updateMatrixWorld();

    hemi.intensity = (0.22 + 0.88 * day) * (1 - 0.25 * this.cloud);
    hemi.color.copy(NIGHT_HEMI).lerp(DAY_HEMI, day);
    scene.environmentIntensity = (0.15 + 0.4 * day) * (1 - 0.3 * this.cloud);

    // Sky colours: day, dusk and night, then overcast and rain.
    this.zen.copy(NIGHT_ZEN).lerp(DAY_ZEN, day).lerp(DUSK_ZEN, dusk * 0.6);
    this.hor.copy(NIGHT_HOR).lerp(DAY_HOR, day).lerp(DUSK_HOR, dusk * 0.85);
    this.zen.lerp(OVERCAST, this.cloud * 0.5).lerp(RAIN_SKY, this.rain * 0.6);
    this.hor.lerp(OVERCAST, this.cloud * 0.45).lerp(RAIN_SKY, this.rain * 0.5);
    this.paintSky();

    const fog = scene.fog as THREE.FogExp2 | null;
    if (fog) {
      fog.color.copy(this.hor);
      fog.density = this.baseFog * (1 + this.rain * 1.6 + this.cloud * 0.25);
    }

    // Night: windows and lantern glow, lighthouse and volcano lights.
    for (const m of props.nightMaterials) m.emissiveIntensity = night * 1.8;
    if (props.lights[0]) props.lights[0].intensity = night * 90;
    if (props.lights[1]) props.lights[1].intensity = 18 + night * 40;

    // Season tint and wetness on the terrain.
    const theme = THEMES[this.season];
    const wetDarken = 1 - 0.28 * this.wet;
    this.tint.setRGB(theme.terrain[0] * wetDarken, theme.terrain[1] * wetDarken, theme.terrain[2] * wetDarken);
    terrainMaterial.color.copy(this.tint);
    terrainMaterial.roughness = 0.93 - (0.93 - 0.3) * this.wet;

    // Clouds drift and show in proportion to cloud cover.
    this.cloudMat.color.copy(this.scratch.copy(WHITE_CLOUD).lerp(RAIN_CLOUD, this.rain * 0.7 + night * 0.25));
    for (const g of this.clouds) {
      const phase = g.userData.phase as number;
      g.visible = phase < this.cloud * 1.05;
      g.position.x += dt * (2 + phase * 3);
      if (g.position.x > 380) g.position.x -= 760;
    }

    this.updateRain(dt, focus);
    this.updateSnow(dt, focus);
  }

  private pickNextWeather(): Weather {
    const r = Math.random();
    if (this.weather === "clear") return r < 0.8 ? "cloudy" : "clear";
    if (this.weather === "cloudy") return r < 0.4 ? "clear" : r < 0.75 ? "rain" : "cloudy";
    return r < 0.8 ? "cloudy" : "clear";
  }

  private spawnRain(i: number, initial = false): void {
    this.rainRelX[i] = (this.rand() - 0.5) * 150;
    this.rainRelZ[i] = (this.rand() - 0.5) * 150;
    this.rainRelY[i] = initial ? this.rand() * 60 : 40 + this.rand() * 25;
    this.rainSpeed[i] = 55 + this.rand() * 25;
  }

  private updateRain(dt: number, focus: THREE.Vector3): void {
    const count = this.season === "winter" ? 0 : Math.round(RAIN_N * this.rain * this.particleDensity);
    const geo = this.rainLines.geometry;
    geo.setDrawRange(0, count * 2);
    if (count === 0) return;
    const p = this.rainPos;
    for (let i = 0; i < count; i++) {
      this.rainRelY[i] -= this.rainSpeed[i] * dt;
      if (this.rainRelY[i] < -3) this.spawnRain(i);
      const x = focus.x + this.rainRelX[i];
      const y = focus.y + this.rainRelY[i];
      const z = focus.z + this.rainRelZ[i];
      const o = i * 6;
      p[o] = x;
      p[o + 1] = y;
      p[o + 2] = z;
      p[o + 3] = x + 0.6;
      p[o + 4] = y + 1.8;
      p[o + 5] = z + 0.25;
    }
    (geo.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
  }

  private updateSnow(dt: number, focus: THREE.Vector3): void {
    const count =
      this.season === "winter" && this.rain > 0.05 ? Math.round(SNOW_N * this.rain * this.particleDensity) : 0;
    const geo = this.snowPoints.geometry;
    geo.setDrawRange(0, count);
    if (count === 0) return;
    const rel = this.snowRel;
    const p = this.snowPos;
    for (let i = 0; i < count; i++) {
      const o = i * 3;
      rel[o + 1] -= (2.5 + (i % 5) * 0.4) * dt;
      rel[o] += Math.sin(this.time * 0.8 + i) * 0.5 * dt;
      if (rel[o + 1] < -3) {
        rel[o] = (this.rand() - 0.5) * 140;
        rel[o + 1] = 45 + this.rand() * 10;
        rel[o + 2] = (this.rand() - 0.5) * 140;
      }
      p[o] = focus.x + rel[o];
      p[o + 1] = focus.y + rel[o + 1];
      p[o + 2] = focus.z + rel[o + 2];
    }
    (geo.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
  }

  private paintSky(): void {
    const geo = this.refs.sky.geometry;
    const pos = geo.getAttribute("position") as THREE.BufferAttribute;
    const col = geo.getAttribute("color") as THREE.BufferAttribute;
    const c = this.scratch;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / SKY_RADIUS;
      const t = Math.pow(Math.max(0, y), 0.6);
      c.copy(this.hor).lerp(this.zen, t);
      col.setXYZ(i, c.r, c.g, c.b);
    }
    col.needsUpdate = true;
  }

  /** Recolours tree canopies for the current season (autumn, spring blossom, winter frost). */
  private applyCanopyColors(): void {
    const { canopies, canopyBase } = this.refs.props;
    const theme = THEMES[this.season];
    const target = theme.canopy ? new THREE.Color(theme.canopy) : null;
    const n = canopies.count;
    for (let i = 0; i < n; i++) {
      this.tmpCanopy.setRGB(canopyBase[i * 3], canopyBase[i * 3 + 1], canopyBase[i * 3 + 2]);
      if (target) {
        const t = this.season === "autumn" && i % 3 === 0 ? AUTUMN_ALT : target;
        this.tmpCanopy.lerp(t, theme.mix);
      }
      canopies.setColorAt(i, this.tmpCanopy);
    }
    if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
  }
}
