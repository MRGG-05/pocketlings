export type ShadowQuality = "off" | "low" | "high" | "ultra";
export type ToneMappingId = "aces" | "agx" | "neutral";
export type AAMode = "off" | "fxaa" | "smaa";
export type PresetId = "low" | "medium" | "high" | "ultra" | "custom";

export interface GraphicsSettings {
  preset: PresetId;
  renderScale: number;
  maxPixelRatio: number;
  shadows: ShadowQuality;
  contactShadows: boolean;
  ambientOcclusion: boolean;
  ssr: boolean;
  gi: boolean;
  bloom: boolean;
  godRays: boolean;
  volumetricFog: boolean;
  depthOfField: boolean;
  inkLines: boolean;
  outlines: boolean;
  antialiasing: AAMode;
  textureQuality: 512 | 1024 | 2048;
  anisotropy: number;
  parallax: boolean;
  grassDensity: number;
  detailDistance: number;
  planarReflections: boolean;
  particles: number;
  toneMapping: ToneMappingId;
  exposure: number;
  saturation: number;
  showFps: boolean;
  forceWebGL: boolean;
  /** One switch for weak hardware; overrides the values below while active. */
  performanceMode: boolean;
  /** Lowers the render resolution automatically while the frame rate is low. */
  autoResolution: boolean;
  contrast: number;
  sharpness: number;
}

export interface GameSettings {
  graphics: GraphicsSettings;
  music: number;
  sfx: number;
  sensitivity: number;
  /** Set once saved settings got the clearer picture of version 2.1. */
  clarity?: number;
}

const base: GraphicsSettings = {
  preset: "high",
  renderScale: 1,
  maxPixelRatio: 1.75,
  shadows: "high",
  contactShadows: true,
  ambientOcclusion: true,
  ssr: true,
  gi: false,
  bloom: true,
  godRays: true,
  volumetricFog: true,
  depthOfField: false,
  inkLines: true,
  outlines: true,
  antialiasing: "smaa",
  textureQuality: 1024,
  anisotropy: 16,
  parallax: true,
  grassDensity: 0.8,
  detailDistance: 1,
  planarReflections: true,
  particles: 1,
  toneMapping: "aces",
  exposure: 1,
  saturation: 1.14,
  showFps: false,
  forceWebGL: false,
  performanceMode: false,
  autoResolution: true,
  contrast: 1.14,
  sharpness: 0.6,
};

const PERFORMANCE: Partial<GraphicsSettings> = {
  renderScale: 0.8,
  maxPixelRatio: 1,
  shadows: "off",
  contactShadows: true,
  ambientOcclusion: false,
  ssr: false,
  gi: false,
  bloom: false,
  godRays: false,
  volumetricFog: false,
  depthOfField: false,
  inkLines: false,
  antialiasing: "off",
  sharpness: 0.3,
  grassDensity: 0.3,
  detailDistance: 0.6,
  planarReflections: false,
};

/** The settings the renderer actually uses. */
export function effectiveGraphics(g: GraphicsSettings): GraphicsSettings {
  return g.performanceMode ? { ...g, ...PERFORMANCE } : g;
}

export const PRESETS: Record<Exclude<PresetId, "custom">, Partial<GraphicsSettings>> = {
  low: {
    renderScale: 0.9,
    maxPixelRatio: 1,
    shadows: "low",
    contactShadows: true,
    ambientOcclusion: false,
    ssr: false,
    gi: false,
    bloom: false,
    godRays: false,
    volumetricFog: false,
    depthOfField: false,
    inkLines: false,
    outlines: true,
    antialiasing: "fxaa",
    textureQuality: 512,
    anisotropy: 4,
    parallax: false,
    grassDensity: 0.3,
    detailDistance: 0.65,
    planarReflections: false,
    particles: 0.4,
  },
  medium: {
    renderScale: 1,
    maxPixelRatio: 1.5,
    shadows: "high",
    contactShadows: true,
    ambientOcclusion: true,
    ssr: false,
    gi: false,
    bloom: true,
    godRays: true,
    volumetricFog: false,
    depthOfField: false,
    inkLines: true,
    outlines: true,
    antialiasing: "fxaa",
    textureQuality: 1024,
    anisotropy: 8,
    parallax: false,
    grassDensity: 0.55,
    detailDistance: 0.85,
    planarReflections: false,
    particles: 0.7,
  },
  high: {
    renderScale: 1,
    maxPixelRatio: 1.75,
    shadows: "high",
    contactShadows: true,
    ambientOcclusion: true,
    ssr: true,
    gi: false,
    bloom: true,
    godRays: true,
    volumetricFog: true,
    depthOfField: false,
    inkLines: true,
    outlines: true,
    antialiasing: "smaa",
    textureQuality: 1024,
    anisotropy: 16,
    parallax: true,
    grassDensity: 0.8,
    detailDistance: 1,
    planarReflections: true,
    particles: 1,
  },
  ultra: {
    renderScale: 1,
    maxPixelRatio: 2,
    shadows: "ultra",
    contactShadows: true,
    ambientOcclusion: true,
    ssr: true,
    gi: true,
    bloom: true,
    godRays: true,
    volumetricFog: true,
    depthOfField: false,
    inkLines: true,
    outlines: true,
    antialiasing: "smaa",
    textureQuality: 2048,
    anisotropy: 16,
    parallax: true,
    grassDensity: 1,
    detailDistance: 1.35,
    planarReflections: true,
    particles: 1.4,
  },
};

export function applyPreset(current: GraphicsSettings, preset: Exclude<PresetId, "custom">): GraphicsSettings {
  return { ...current, ...PRESETS[preset], preset };
}

const KEY = "pocketlings.settings.v1";

export function loadSettings(): { settings: GameSettings; stored: boolean } {
  const defaults: GameSettings = { graphics: { ...base }, music: 0.55, sfx: 0.7, sensitivity: 1, clarity: 1 };
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GameSettings>;
      const graphics = { ...base, ...parsed.graphics };
      if (!parsed.clarity) {
        // Older saved settings would keep the soft picture: sharpen them once.
        graphics.sharpness = Math.max(graphics.sharpness, base.sharpness);
        graphics.renderScale = Math.max(graphics.renderScale, 0.9);
        graphics.depthOfField = false;
      }
      return { settings: { ...defaults, ...parsed, graphics, clarity: 1 }, stored: true };
    }
  } catch {
    // Storage may be unavailable (private mode); fall back to defaults.
  }
  return { settings: defaults, stored: false };
}

export function saveSettings(s: GameSettings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Ignore quota or privacy errors.
  }
}

/** Pick a sensible preset for the detected hardware. */
export function autoPreset(webgpu: boolean, gpuName: string): Exclude<PresetId, "custom"> {
  const software = /swiftshader|llvmpipe|software/i.test(gpuName);
  const mobile = typeof navigator !== "undefined" && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  if (software || mobile) return "low";
  return webgpu ? "high" : "medium";
}
