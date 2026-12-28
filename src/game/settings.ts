export type Quality = "low" | "medium" | "high" | "ultra";

export interface Settings {
  quality: Quality;
  forceWebGL: boolean;
  renderScale: number;
  terrainSegments: number;
  textureSize: number;
  anisotropy: number;
  shadowSize: number;
  grassSide: number;
  vegetation: number;
  reflections: boolean;
  ao: boolean;
  bloom: boolean;
  godrays: boolean;
  ssr: boolean;
  ssgi: boolean;
  antialias: boolean;
  parallax: boolean;
  toneMapping: "agx" | "aces" | "neutral";
  exposure: number;
  showStats: boolean;
}

export const PRESETS: Record<Quality, Omit<Settings, "forceWebGL" | "toneMapping" | "exposure" | "showStats" | "quality">> = {
  low: { renderScale: 0.75, terrainSegments: 32, textureSize: 256, anisotropy: 2, shadowSize: 1024, grassSide: 80, vegetation: 0.45, reflections: false, ao: false, bloom: false, godrays: false, ssr: false, ssgi: false, antialias: true, parallax: false },
  medium: { renderScale: 1, terrainSegments: 48, textureSize: 512, anisotropy: 4, shadowSize: 2048, grassSide: 150, vegetation: 0.75, reflections: false, ao: true, bloom: true, godrays: false, ssr: false, ssgi: false, antialias: true, parallax: true },
  high: { renderScale: 1, terrainSegments: 64, textureSize: 1024, anisotropy: 8, shadowSize: 2048, grassSide: 210, vegetation: 1, reflections: true, ao: true, bloom: true, godrays: true, ssr: false, ssgi: false, antialias: true, parallax: true },
  ultra: { renderScale: 1.25, terrainSegments: 80, textureSize: 2048, anisotropy: 16, shadowSize: 4096, grassSide: 300, vegetation: 1.2, reflections: true, ao: true, bloom: true, godrays: true, ssr: true, ssgi: true, antialias: true, parallax: true },
};

export const defaultSettings = (): Settings => ({
  quality: "high", ...PRESETS.high, forceWebGL: false, toneMapping: "aces", exposure: 1, showStats: false,
});

/** Diese Felder wirken erst nach Neuaufbau der Welt. */
export const RELOAD_KEYS: (keyof Settings)[] = ["forceWebGL", "terrainSegments", "textureSize", "anisotropy", "grassSide", "vegetation", "reflections", "shadowSize"];

const KEY = "pocketlings.settings";
export function loadSettings(): Settings {
  // Touch-Geräte starten mit dem sparsameren Profil
  const base: Settings = matchMedia("(pointer: coarse)").matches ? { ...defaultSettings(), ...PRESETS.medium, quality: "medium" } : defaultSettings();
  try {
    return { ...base, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return defaultSettings();
  }
}
export const storeSettings = (s: Settings) => localStorage.setItem(KEY, JSON.stringify(s));
