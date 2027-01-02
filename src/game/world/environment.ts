import { cameraPosition, dot, exp, float, fog, length, max, mix, positionWorld, pow, saturate } from "three/tsl";
import {
  Color,
  DirectionalLight,
  HemisphereLight,
  PMREMGenerator,
  Scene,
  Vector3,
  type RenderTarget,
  type WebGPURenderer,
} from "three/webgpu";
import type { Season, WeatherId } from "../types";
import { clamp, lerp, smoothstep } from "./noise";
import { createEnvScene } from "./sky";
import { U } from "./uniforms";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type N = any;

interface WeatherParams {
  cloud: number;
  rain: number;
  fog: number;
  wind: number;
  dark: number;
}

const WEATHER: Record<WeatherId, WeatherParams> = {
  sunny: { cloud: 0.22, rain: 0, fog: 0, wind: 0.35, dark: 0 },
  partly: { cloud: 0.5, rain: 0, fog: 0.03, wind: 0.5, dark: 0.06 },
  cloudy: { cloud: 0.8, rain: 0, fog: 0.12, wind: 0.62, dark: 0.45 },
  rain: { cloud: 0.9, rain: 0.75, fog: 0.3, wind: 0.75, dark: 0.66 },
  storm: { cloud: 1, rain: 1, fog: 0.36, wind: 1.3, dark: 0.85 },
  fog: { cloud: 0.55, rain: 0, fog: 1, wind: 0.2, dark: 0.22 },
};

export const WEATHER_NAMES: Record<WeatherId, string> = {
  sunny: "Sonnig",
  partly: "Heiter",
  cloudy: "Bewölkt",
  rain: "Regen",
  storm: "Gewitter",
  fog: "Neblig",
};
export const SEASON_NAMES: Record<Season, string> = {
  spring: "Frühling",
  summer: "Sommer",
  autumn: "Herbst",
  winter: "Winter",
};
const SEASONS: Season[] = ["spring", "summer", "autumn", "winter"];

const SEASON_WEATHER: Record<Season, [WeatherId, number][]> = {
  spring: [["sunny", 4], ["partly", 3], ["cloudy", 1.4], ["rain", 1.2], ["fog", 0.5]],
  summer: [["sunny", 4], ["partly", 3], ["cloudy", 1], ["rain", 1.8], ["storm", 0.6]],
  autumn: [["sunny", 3], ["partly", 3], ["cloudy", 2], ["rain", 1.3], ["fog", 1]],
  winter: [["sunny", 2.6], ["partly", 2.6], ["cloudy", 2.2], ["rain", 1.4], ["fog", 0.7]],
};

const GRASS_TINT: Record<Season, [number, number, number]> = {
  spring: [1.05, 1.1, 0.88],
  summer: [0.86, 1.0, 0.82],
  autumn: [1.42, 0.98, 0.52],
  winter: [1.02, 0.95, 0.86],
};
const FLOWERS: Record<Season, number> = { spring: 1, summer: 0.72, autumn: 0.28, winter: 0 };

const mixColor = (target: Color, a: [number, number, number], b: [number, number, number], t: number) =>
  target.setRGB(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t));
const towards = (c: Color, rgb: [number, number, number], t: number) => {
  c.r = lerp(c.r, rgb[0], t);
  c.g = lerp(c.g, rgb[1], t);
  c.b = lerp(c.b, rgb[2], t);
  return c;
};

export class Environment {
  time = 9.2;
  day = 1;
  season: Season = "spring";
  weather: WeatherId = "partly";
  weatherMode: WeatherId | "auto" = "auto";
  seasonMode: Season | "auto" = "auto";
  /** Real seconds per in-game day. */
  dayLength = 22 * 60;
  exposure = 1;
  readonly params: WeatherParams = { ...WEATHER.partly };
  readonly sun = new DirectionalLight(0xffffff, 3);
  readonly hemi = new HemisphereLight(0xbfd8ff, 0x6b5a3a, 1);
  readonly lightDir = new Vector3(0.4, 0.8, 0.3).normalize();
  flash = 0;
  snowfall = 0;
  onThunder: (() => void) | null = null;
  onSeasonChange: ((s: Season) => void) | null = null;

  private weatherTimer = 110;
  private lightningTimer = 6;
  private envScene = createEnvScene();
  private pmrem: PMREMGenerator | null = null;
  private envTarget: RenderTarget | null = null;
  private envTimer = 0;
  private envSignature = "";
  /** Thicker fog hides the shorter view distance of the performance mode. */
  fogScale = 1;

  constructor(private scene: Scene) {
    scene.add(this.sun, this.sun.target, this.hemi);
    const rel: N = (positionWorld as N).sub(cameraPosition);
    const dist: N = length(rel);
    const heightFalloff: N = exp(max((positionWorld as N).y.sub(5), 0).mul(-0.02));
    const amount: N = float(1).sub(
      exp(max(dist.sub(34), 0).mul(U.fogDensity).mul(heightFalloff.mul(0.66).add(0.34)).negate()),
    );
    const viewDir: N = rel.div(max(dist, 0.001));
    const sunAmount: N = pow(max(dot(viewDir, U.sunDir), 0), 6);
    const color: N = mix(U.fogColor, U.fogSunColor, sunAmount.mul(0.55).mul(U.sunStrength));
    scene.fogNode = fog(color, saturate(amount) as N);
    scene.environmentIntensity = 0.5;
  }

  setSeason(season: Season) {
    if (season === this.season) return;
    this.season = season;
    this.envSignature = "";
    this.onSeasonChange?.(season);
  }

  private pickWeather() {
    const table = SEASON_WEATHER[this.season];
    let r = Math.random() * table.reduce((a, [, w]) => a + w, 0);
    for (const [id, w] of table) {
      r -= w;
      if (r <= 0) return id;
    }
    return "sunny" as WeatherId;
  }

  /** Jump to the current targets without transitions (used after loading). */
  snap() {
    const target = WEATHER[this.weather];
    Object.assign(this.params, target);
  }

  update(dt: number, focus: Vector3, renderer: WebGPURenderer, running: boolean) {
    if (running) {
      this.time += (dt * 24) / this.dayLength;
      if (this.time >= 24) {
        this.time -= 24;
        this.day += 1;
      }
      this.weatherTimer -= dt;
    }
    if (this.seasonMode !== "auto") this.setSeason(this.seasonMode);
    else this.setSeason(SEASONS[Math.floor((this.day - 1) / 2) % 4]);

    if (this.weatherMode !== "auto") this.weather = this.weatherMode;
    else if (this.weatherTimer <= 0) {
      this.weather = this.pickWeather();
      this.weatherTimer = 90 + Math.random() * 120;
    }

    const target = WEATHER[this.weather];
    const k = 1 - Math.exp(-dt * 0.22);
    for (const key of Object.keys(this.params) as (keyof WeatherParams)[]) {
      this.params[key] += (target[key] - this.params[key]) * k;
    }
    const p = this.params;

    // Sun and moon paths.
    const dayT = (this.time - 5.3) / 14.4;
    let elevation: number;
    let azimuth: number;
    if (dayT >= 0 && dayT <= 1) {
      elevation = Math.sin(dayT * Math.PI) * 1.08 + 0.01;
      azimuth = 0.15 + dayT * (Math.PI - 0.3);
    } else {
      const nightT = ((this.time - 19.7 + 24) % 24) / 9.6;
      elevation = -Math.sin(clamp(nightT, 0, 1) * Math.PI) * 0.8 - 0.005;
      azimuth = Math.PI - 0.15 + clamp(nightT, 0, 1) * (Math.PI + 0.3);
    }
    const sunDir = U.sunDir.value as Vector3;
    sunDir.set(Math.cos(elevation) * Math.cos(azimuth), Math.sin(elevation), Math.cos(elevation) * Math.sin(azimuth) * 0.82 + 0.18).normalize();
    const sy = sunDir.y;
    const moonDir = U.moonDir.value as Vector3;
    const nt = clamp(((this.time - 19 + 24) % 24) / 11, 0, 1);
    moonDir.set(Math.cos(0.4 + nt * 2.3), 0.35 + Math.sin(nt * Math.PI) * 0.45, -0.55).normalize();

    const dayAmount = smoothstep(-0.1, 0.22, sy);
    const twilight = smoothstep(-0.2, 0.02, sy) * (1 - smoothstep(0.04, 0.46, sy));
    const night = 1 - smoothstep(-0.14, 0.08, sy);
    U.nightFactor.value = night;
    // Golden hour: starts earlier than twilight and carries the sunset colours.
    const golden = smoothstep(-0.2, 0.02, sy) * (1 - smoothstep(0.1, 0.55, sy));

    const zenith = U.zenith.value as Color;
    const horizon = U.horizon.value as Color;
    mixColor(zenith, [0.006, 0.014, 0.05], this.season === "winter" ? [0.2, 0.44, 0.82] : [0.105, 0.38, 0.93], dayAmount);
    towards(zenith, [0.22, 0.18, 0.5], golden * 0.8);
    mixColor(horizon, [0.028, 0.05, 0.11], this.season === "autumn" ? [0.72, 0.8, 0.92] : [0.54, 0.8, 1.0], dayAmount);
    towards(horizon, [1.0, 0.42, 0.22], golden * 0.85);
    const grey = lerp(0.04, 0.52, dayAmount);
    towards(zenith, [grey * 0.62, grey * 0.72, grey * 0.9], p.dark * 0.9);
    towards(horizon, [grey * 0.98, grey * 1.05, grey * 1.16], p.dark * 0.85);
    mixColor(U.groundColor.value as Color, [0.02, 0.03, 0.05], [0.34, 0.4, 0.36], dayAmount);
    (U.skyLight.value as Color).copy(horizon).lerp(zenith, 0.3);

    const sunColor = U.sunColor.value as Color;
    mixColor(sunColor, [1.0, 0.94, 0.83], [1.0, 0.52, 0.22], golden * 0.9);
    U.sunStrength.value = smoothstep(-0.04, 0.14, sy) * (1 - p.dark * 0.9);

    // Lightning.
    if (this.weather === "storm" && running) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 5 + Math.random() * 11;
        this.flash = 1;
        this.onThunder?.();
      }
    }
    this.flash = Math.max(0, this.flash - dt * 4);
    const flash = this.flash * (0.5 + 0.5 * Math.sin(this.flash * 26));

    // Lights.
    if (sy > -0.05) {
      this.lightDir.copy(sunDir);
      if (this.lightDir.y < 0.09) this.lightDir.y = 0.09;
      this.lightDir.normalize();
      this.sun.color.copy(sunColor);
      this.sun.intensity = 4.5 * smoothstep(-0.05, 0.2, sy) * (1 - p.dark * 0.8);
    } else {
      this.lightDir.copy(moonDir);
      this.sun.color.setRGB(0.42, 0.56, 1.0);
      this.sun.intensity = 0.9 * smoothstep(-0.05, -0.18, sy) * (1 - p.dark * 0.6);
    }
    this.sun.position.copy(focus).addScaledVector(this.lightDir, 160);
    this.sun.target.position.copy(focus);

    mixColor(this.hemi.color, [0.16, 0.23, 0.5], [0.62, 0.76, 1.0], dayAmount);
    towards(this.hemi.color, [0.95, 0.62, 0.55], twilight * 0.7);
    mixColor(this.hemi.groundColor, [0.05, 0.06, 0.11], [0.5, 0.43, 0.26], dayAmount);
    this.hemi.intensity = lerp(0.95, 0.86, dayAmount) + p.dark * 0.45 * dayAmount + flash * 5;

    // Fog, moisture and atmosphere.
    const fogColor = U.fogColor.value as Color;
    fogColor.copy(horizon).lerp(zenith, 0.16);
    towards(fogColor, [0.9 * dayAmount + 0.05, 0.92 * dayAmount + 0.07, 0.96 * dayAmount + 0.12], 0.05 + p.fog * 0.3);
    fogColor.multiplyScalar(1 - p.dark * 0.14);
    (U.fogSunColor.value as Color).copy(sunColor).multiplyScalar(1.05);
    const morningMist = smoothstep(4.6, 6, this.time) * (1 - smoothstep(7.4, 9.6, this.time));
    U.mist.value = clamp(morningMist * 0.85 + p.fog + p.rain * 0.25, 0, 1.2);
    U.fogDensity.value = (0.00052 + p.fog * 0.0075 + p.rain * 0.0017 + morningMist * 0.0006 + night * 0.00025) * this.fogScale;
    this.scene.environmentIntensity = 0.36 + p.dark * 0.16;

    // Sky phenomena: golden hour tint, rainbow after rain, northern lights.
    (U.sunLight.value as Color).copy(this.sun.color).multiplyScalar(this.sun.intensity);
    U.twilight.value = golden * (1 - p.dark);
    const rainbowWeather = U.wetness.value > 0.15 && p.rain < 0.2 && this.season !== "winter";
    const rainbowTarget = rainbowWeather && sy > 0.02 && sy < 0.62 ? clamp(1 - p.dark * 1.2, 0, 1) : 0;
    U.rainbow.value += (rainbowTarget - U.rainbow.value) * (1 - Math.exp(-dt * 0.25));
    const auroraSeason = this.season === "winter" ? 1 : this.season === "autumn" ? 0.6 : 0;
    U.aurora.value = night * auroraSeason * clamp(1.15 - p.cloud, 0, 1);

    // Precipitation: winter turns rain into snow (mild climate, soft flakes).
    const winter = this.season === "winter";
    this.snowfall = winter ? Math.max(p.rain, 0.12) : 0;
    U.rain.value = winter ? 0 : p.rain;
    if (!winter && p.rain > 0.15) {
      U.wetness.value = Math.min(1, U.wetness.value + dt * 0.055 * p.rain);
      U.puddles.value = Math.min(1, U.puddles.value + dt * 0.028 * p.rain);
    } else {
      U.wetness.value = Math.max(0, U.wetness.value - dt * 0.011);
      U.puddles.value = Math.max(0, U.puddles.value - dt * 0.0062);
    }
    const snowTarget = winter ? 0.5 + p.rain * 0.3 : 0;
    U.snowCover.value += (snowTarget - U.snowCover.value) * (1 - Math.exp(-dt * 0.25));

    U.cloudCover.value = p.cloud;
    U.cloudDark.value = p.dark;
    U.windStrength.value = p.wind;
    const tint = U.grassTint.value as Color;
    const goal = GRASS_TINT[this.season];
    const tk = 1 - Math.exp(-dt * 0.4);
    tint.r += (goal[0] - tint.r) * tk;
    tint.g += (goal[1] - tint.g) * tk;
    tint.b += (goal[2] - tint.b) * tk;
    U.flowerAmount.value += (FLOWERS[this.season] - U.flowerAmount.value) * tk;

    // Physically plausible auto exposure.
    const exposureTarget = 0.96 + night * 0.34 + p.dark * 0.13 - golden * 0.18;
    this.exposure += (exposureTarget - this.exposure) * (1 - Math.exp(-dt * 0.9));

    this.updateEnvironmentMap(dt, renderer);
  }

  private updateEnvironmentMap(dt: number, renderer: WebGPURenderer) {
    this.envTimer -= dt;
    if (this.envTimer > 0) return;
    this.envTimer = 1.6;
    const p = this.params;
    const signature = `${(this.time * 6) | 0}|${(p.cloud * 12) | 0}|${(p.dark * 12) | 0}|${this.season}`;
    if (signature === this.envSignature) return;
    this.envSignature = signature;
    this.pmrem ??= new PMREMGenerator(renderer);
    if (!this.envTarget) {
      this.envTarget = this.pmrem.fromScene(this.envScene, 0, 0.1, 100) as unknown as RenderTarget;
      this.scene.environment = this.envTarget.texture;
    } else {
      this.pmrem.fromScene(this.envScene, 0, 0.1, 100, { renderTarget: this.envTarget as never });
    }
  }

  clock() {
    const h = Math.floor(this.time);
    const m = Math.floor((this.time - h) * 6) * 10;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  get isNight() {
    return this.time < 5.6 || this.time > 19.4;
  }
  get isRaining() {
    return this.params.rain > 0.3 && this.season !== "winter";
  }

  dispose() {
    this.pmrem?.dispose();
    this.envTarget?.dispose();
  }
}
