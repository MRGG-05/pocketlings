/**
 * Graphics quality presets, climate vocabulary and local persistence.
 * This module must not import three.js so client UI can use it during SSR.
 */

export type QualityLevel = "low" | "medium" | "high" | "ultra";

export interface GraphicsSettings {
  quality: QualityLevel;
  /** Shadow maps on/off. */
  shadows: boolean;
  /** Shadow map resolution (square). */
  shadowMapSize: number;
  /** Cap for devicePixelRatio. */
  pixelRatioCap: number;
  /** Texture anisotropic filtering level. */
  anisotropy: number;
  /** FogExp2 base density. */
  fogDensity: number;
  /** Bump-map strength on terrain. */
  bumpScale: number;
  /** Density of weather particles, 0..1. */
  particles: number;
}

export const QUALITY_PRESETS: Record<QualityLevel, GraphicsSettings> = {
  low: {
    quality: "low",
    shadows: false,
    shadowMapSize: 1024,
    pixelRatioCap: 1,
    anisotropy: 1,
    fogDensity: 0.0022,
    bumpScale: 0,
    particles: 0.3,
  },
  medium: {
    quality: "medium",
    shadows: true,
    shadowMapSize: 1024,
    pixelRatioCap: 1.25,
    anisotropy: 4,
    fogDensity: 0.0016,
    bumpScale: 1.5,
    particles: 0.6,
  },
  high: {
    quality: "high",
    shadows: true,
    shadowMapSize: 2048,
    pixelRatioCap: 1.5,
    anisotropy: 8,
    fogDensity: 0.0012,
    bumpScale: 2.5,
    particles: 0.85,
  },
  ultra: {
    quality: "ultra",
    shadows: true,
    shadowMapSize: 4096,
    pixelRatioCap: 2,
    anisotropy: 16,
    fogDensity: 0.001,
    bumpScale: 3.5,
    particles: 1,
  },
};

export const DEFAULT_SETTINGS: GraphicsSettings = QUALITY_PRESETS.high;

export type Weather = "clear" | "cloudy" | "rain";
export type Season = "spring" | "summer" | "autumn" | "winter";

export const SEASONS: Season[] = ["spring", "summer", "autumn", "winter"];

export const SEASON_LABELS: Record<Season, string> = {
  spring: "Frühling",
  summer: "Sommer",
  autumn: "Herbst",
  winter: "Winter",
};

export const WEATHER_LABELS: Record<Weather, string> = {
  clear: "Klar",
  cloudy: "Bewölkt",
  rain: "Regen",
};

/** Winter rain falls as snow. */
export function weatherLabel(weather: Weather, season: Season): string {
  if (weather === "rain" && season === "winter") return "Schneefall";
  return WEATHER_LABELS[weather];
}

const STORAGE_KEY = "pocketlings.graphics.v1";

/** Reads saved graphics settings. Call only in the browser. */
export function loadSettings(): GraphicsSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<GraphicsSettings>;
    const base = QUALITY_PRESETS[(parsed.quality as QualityLevel) ?? "high"] ?? DEFAULT_SETTINGS;
    return { ...base, ...parsed };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/** Persists graphics settings in localStorage. */
export function saveSettings(settings: GraphicsSettings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Storage may be unavailable (private mode); settings then stay in memory only.
  }
}
