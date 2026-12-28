/** Graphics quality presets and the settings object the engine reads. */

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
  /** FogExp2 density. */
  fogDensity: number;
  /** Bump-map strength on terrain. */
  bumpScale: number;
  /** Visual density of weather particles, 0..1. */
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
