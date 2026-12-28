export interface Settings {
  preset: "niedrig" | "mittel" | "hoch" | "ultra" | "eigene";
  forceWebGL: boolean;
  renderScale: number;
  textureSize: number;
  anisotropy: number;
  shadows: number;
  grass: number;
  treeDensity: number;
  detail: number;
  viewDistance: number;
  parallax: boolean;
  planarReflections: boolean;
  ssr: boolean;
  ao: boolean;
  fog: boolean;
  godrays: boolean;
  bloom: boolean;
  dof: boolean;
  outline: boolean;
  aa: "aus" | "fxaa" | "smaa";
  tonemap: "neutral" | "aces" | "agx";
  exposure: number;
  saturation: number;
  fov: number;
  sound: boolean;
  music: boolean;
  showFps: boolean;
}

/** Aenderungen an diesen Feldern brauchen einen Neustart der Welt. */
export const RELOAD_KEYS: (keyof Settings)[] = ["forceWebGL", "textureSize", "anisotropy", "shadows", "grass", "treeDensity", "parallax", "planarReflections"];
/** Aenderungen an diesen Feldern bauen nur die Post-Process-Kette neu. */
export const POST_KEYS: (keyof Settings)[] = ["ssr", "ao", "fog", "godrays", "bloom", "dof", "outline", "aa", "tonemap"];

const base: Settings = {
  preset: "hoch", forceWebGL: false, renderScale: 1, textureSize: 1024, anisotropy: 8, shadows: 2048, grass: 26000,
  treeDensity: 1, detail: 1, viewDistance: 800, parallax: true, planarReflections: true, ssr: false, ao: true, fog: true,
  godrays: true, bloom: true, dof: false, outline: true, aa: "smaa", tonemap: "neutral", exposure: 1, saturation: 1.12,
  fov: 55, sound: true, music: true, showFps: false,
};

export const PRESETS: Record<"niedrig" | "mittel" | "hoch" | "ultra", Partial<Settings>> = {
  niedrig: { renderScale: 0.7, textureSize: 512, anisotropy: 2, shadows: 1024, grass: 6000, treeDensity: 0.6, detail: 0.7, viewDistance: 500, parallax: false, planarReflections: false, ssr: false, ao: false, fog: true, godrays: false, bloom: false, dof: false, outline: false, aa: "fxaa" },
  mittel: { renderScale: 0.85, textureSize: 512, anisotropy: 4, shadows: 2048, grass: 14000, treeDensity: 0.85, detail: 0.85, viewDistance: 650, parallax: true, planarReflections: false, ssr: false, ao: true, fog: true, godrays: true, bloom: true, dof: false, outline: true, aa: "fxaa" },
  hoch: { renderScale: 1, textureSize: 1024, anisotropy: 8, shadows: 2048, grass: 26000, treeDensity: 1, detail: 1, viewDistance: 800, parallax: true, planarReflections: true, ssr: false, ao: true, fog: true, godrays: true, bloom: true, dof: false, outline: true, aa: "smaa" },
  ultra: { renderScale: 1, textureSize: 2048, anisotropy: 16, shadows: 4096, grass: 50000, treeDensity: 1.25, detail: 1.35, viewDistance: 1200, parallax: true, planarReflections: true, ssr: true, ao: true, fog: true, godrays: true, bloom: true, dof: true, outline: true, aa: "smaa" },
};

const KEY = "pocketlings-settings-v1";

export function loadSettings(): Settings {
  let s = { ...base };
  const mobile = typeof navigator !== "undefined" && /Android|iPhone|iPad/i.test(navigator.userAgent);
  if (mobile) s = { ...s, ...PRESETS.niedrig, preset: "niedrig" };
  try {
    s = { ...s, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
  } catch {
    /* Standardwerte behalten */
  }
  const q = new URLSearchParams(location.search);
  const p = q.get("preset") as keyof typeof PRESETS | null;
  if (p && PRESETS[p]) s = { ...s, ...PRESETS[p], preset: p };
  if (q.has("webgl")) s.forceWebGL = true;
  return s;
}

export function storeSettings(s: Settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* privater Modus */
  }
}
