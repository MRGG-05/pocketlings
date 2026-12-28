/** Tageszeit, Wetter und Jahreszeiten: steuert Uniforms, Licht und Nebel. */
import * as THREE from "three/webgpu";
import { cameraPosition, color, exp, float, fog, max, mx_noise_float, positionWorld, smoothstep, uniform, vec3, length, mix } from "three/tsl";
import { env } from "./env";
import { VOLCANO } from "./map";
import { clamp, lerp, smooth } from "./noise";

export type Season = "spring" | "summer" | "autumn" | "winter";
export type Weather = "sunny" | "cloudy" | "rain";

export const SEASONS: Season[] = ["spring", "summer", "autumn", "winter"];
export const SEASON_NAMES: Record<Season, string> = { spring: "Frühling", summer: "Sommer", autumn: "Herbst", winter: "Winter" };
export const WEATHER_NAMES: Record<Weather, string> = { sunny: "Sonnig", cloudy: "Bewölkt", rain: "Regen" };

const PALETTE: Record<Season, [string, string, string, string]> = {
  spring: ["#62bf3c", "#b4dc55", "#57ad45", "#ffaac9"],
  summer: ["#44a52f", "#8ec63a", "#2f8a38", "#6fc257"],
  autumn: ["#9fa83a", "#e0a83c", "#e8742a", "#e2492f"],
  winter: ["#8fa58a", "#c4cdb4", "#9db8ae", "#e6dbe4"],
};

const SEASON_SECONDS = 420;
const DAY_SECONDS = 720;

const fogDensity = uniform(0.0028);
const fogColor = uniform(new THREE.Color("#bfe0ff"));
const mist = uniform(0);

/** Volumetrisch wirkender Höhennebel mit treibenden Schwaden und Vulkanrauch. */
export function fogNode() {
  const toP = positionWorld.sub(cameraPosition);
  const dist = length(toP);
  const dens = fogDensity;
  const base = float(1).sub(exp(dist.mul(dens).pow(2).negate()));
  const low = exp(max(positionWorld.y.sub(1), 0).mul(-0.16));
  const drift = mx_noise_float(vec3(positionWorld.xz.mul(0.02), env.time.mul(0.04))).mul(0.6).add(0.7);
  const ground = float(1).sub(exp(dist.mul(mist).mul(-1))).mul(low).mul(drift).clamp(0, 0.75);
  const factor = float(1).sub(float(1).sub(base).mul(float(1).sub(ground)));
  const smog = smoothstep(VOLCANO.radius * 1.2, VOLCANO.radius * 0.4, length(positionWorld.xz.sub(vec3(VOLCANO.x, 0, VOLCANO.z).xz))).mul(0.8);
  return fog(mix(fogColor, color("#9a5a50").mul(float(1).sub(env.night.mul(0.7))), smog.mul(smoothstep(20, 90, dist))), factor.clamp(0, 1));
}

export class Climate {
  season: Season = "spring";
  weather: Weather = "sunny";
  /** 0..24 */
  hour = 10;
  autoWeather = true;
  autoSeason = true;
  autoTime = true;
  private weatherTimer = 70;
  private seasonTimer = SEASON_SECONDS;
  private cloud = 0.3;
  private rain = 0;
  private wet = 0;
  private snow = 0;

  constructor(private sun: THREE.DirectionalLight, private hemi: THREE.HemisphereLight) {}

  /** Sofort auf Zielwerte springen (Laden, Screenshots). */
  snap() {
    this.cloud = this.targetCloud();
    this.rain = this.weather === "rain" ? 1 : 0;
    this.wet = this.weather === "rain" && this.season !== "winter" ? 1 : 0;
    this.snow = this.season === "winter" ? 1 : 0;
    this.update(0, true);
  }

  private targetCloud() {
    return this.weather === "sunny" ? 0.28 : this.weather === "cloudy" ? 0.68 : 0.92;
  }

  get isSnowing() {
    return this.season === "winter" && this.weather === "rain";
  }

  update(dt: number, instant = false) {
    if (this.autoTime) this.hour = (this.hour + (dt * 24) / DAY_SECONDS) % 24;
    if (this.autoSeason && (this.seasonTimer -= dt) <= 0) {
      this.season = SEASONS[(SEASONS.indexOf(this.season) + 1) % 4];
      this.seasonTimer = SEASON_SECONDS;
    }
    if (this.autoWeather && (this.weatherTimer -= dt) <= 0) {
      const r = Math.random();
      this.weather = this.weather === "cloudy" ? (r < 0.45 ? "rain" : "sunny") : r < 0.75 ? "cloudy" : "sunny";
      this.weatherTimer = 60 + Math.random() * 80;
    }
    const k = instant ? 1 : 1 - Math.exp(-dt * 0.35);
    const slow = instant ? 1 : 1 - Math.exp(-dt * 0.09);
    this.cloud = lerp(this.cloud, this.targetCloud(), k);
    this.rain = lerp(this.rain, this.weather === "rain" ? 1 : 0, k);
    this.wet = lerp(this.wet, this.weather === "rain" && this.season !== "winter" ? 1 : 0, slow);
    this.snow = lerp(this.snow, this.season === "winter" ? 1 : 0, k);

    env.cloud.value = this.cloud;
    env.rain.value = this.season === "winter" ? 0 : this.rain;
    env.wet.value = this.wet;
    env.snow.value = this.snow;
    env.wind.value = 0.7 + this.rain * 1.4 + this.cloud * 0.4;

    const [g1, g2, leaf, sakura] = PALETTE[this.season];
    const tint = (u: { value: THREE.Color }, hex: string) => u.value.lerp(new THREE.Color(hex), k);
    tint(env.grassColor, g1);
    tint(env.grassColor2, g2);
    tint(env.leafColor, leaf);
    tint(env.sakuraColor, sakura);

    const a = ((this.hour - 6) / 24) * Math.PI * 2;
    const elevation = Math.sin(a);
    const day = smooth(-0.12, 0.22, elevation);
    const dusk = clamp(1 - Math.abs(elevation - 0.08) / 0.32);
    env.night.value = 1 - day;

    const dir = env.sunDir.value;
    if (day > 0.05) dir.set(Math.cos(a) * 0.85, Math.max(0.09, elevation), 0.45).normalize();
    else dir.set(-0.35, 0.7, 0.4).normalize(); // Mond

    const overcast = smooth(0.35, 0.95, this.cloud);
    const zenith = new THREE.Color("#2475dd").lerp(new THREE.Color("#8194ad"), overcast);
    const horizon = new THREE.Color("#b8e2ff").lerp(new THREE.Color("#c3ccd8"), overcast);
    horizon.lerp(new THREE.Color("#ffab6e"), dusk * (1 - overcast * 0.7));
    zenith.lerp(new THREE.Color("#4f5fae"), dusk * 0.6);
    zenith.lerp(new THREE.Color("#060a20"), 1 - day);
    horizon.lerp(new THREE.Color("#1b2547"), 1 - day);
    env.zenith.value.copy(zenith);
    env.horizon.value.copy(horizon);

    const sunColor = new THREE.Color("#fff0d4").lerp(new THREE.Color("#ff9448"), dusk);
    if (day < 0.5) sunColor.lerp(new THREE.Color("#8fa8ff"), 1 - day * 2);
    env.sunColor.value.copy(sunColor);

    this.sun.color.copy(sunColor);
    this.sun.intensity = lerp(0.55, 3.1 * (1 - overcast * 0.68), day);
    this.hemi.color.copy(horizon).lerp(new THREE.Color("#ffffff"), 0.25);
    this.hemi.groundColor.set("#6b5a3c").lerp(new THREE.Color("#141a2c"), 1 - day);
    this.hemi.intensity = lerp(0.45, 0.85 + overcast * 0.45, day);

    fogColor.value.copy(horizon).multiplyScalar(0.96);
    fogDensity.value = 0.0021 + this.rain * 0.0032 + this.cloud * 0.0006;
    const morning = clamp(1 - Math.abs(this.hour - 6.5) / 2.5);
    mist.value = 0.0015 + morning * 0.01 + this.rain * 0.004;
  }
}
