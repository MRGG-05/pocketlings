import { uniform } from "three/tsl";
import { Color, Vector2, Vector3 } from "three/webgpu";

/** Shared shader uniforms driven by the environment simulation. */
export const U = {
  time: uniform(0),
  playerPos: uniform(new Vector3()),
  camPos: uniform(new Vector3()),
  camRight: uniform(new Vector3(1, 0, 0)),
  camUp: uniform(new Vector3(0, 1, 0)),
  sunDir: uniform(new Vector3(0.4, 0.8, 0.3).normalize()),
  moonDir: uniform(new Vector3(-0.4, 0.6, -0.5).normalize()),
  sunColor: uniform(new Color(1, 0.95, 0.85)),
  sunStrength: uniform(1),
  /** Directional light radiance (colour times intensity), used with cloud shadows. */
  sunLight: uniform(new Color(3, 2.85, 2.55)),
  twilight: uniform(0),
  rainbow: uniform(0),
  aurora: uniform(0),
  zenith: uniform(new Color(0.16, 0.42, 0.93)),
  horizon: uniform(new Color(0.62, 0.82, 1)),
  groundColor: uniform(new Color(0.32, 0.36, 0.34)),
  skyLight: uniform(new Color(0.6, 0.72, 0.9)),
  nightFactor: uniform(0),
  cloudCover: uniform(0.3),
  cloudDark: uniform(0),
  windDir: uniform(new Vector2(0.92, 0.39)),
  windStrength: uniform(0.5),
  wetness: uniform(0),
  puddles: uniform(0),
  rain: uniform(0),
  snowCover: uniform(0),
  grassTint: uniform(new Color(1, 1, 1)),
  flowerAmount: uniform(1),
  fogColor: uniform(new Color(0.65, 0.8, 0.95)),
  fogSunColor: uniform(new Color(1, 0.9, 0.7)),
  fogDensity: uniform(0.0016),
  mist: uniform(0),
};
