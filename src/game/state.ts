/** Gemeinsame Typen für Engine, UI und API. */
export const SEASONS = ["Frühling", "Sommer", "Herbst", "Winter"] as const;
export type Season = (typeof SEASONS)[number];
export const WEATHERS = ["sonnig", "bewölkt", "regen"] as const;
export type Weather = (typeof WEATHERS)[number];

export type Quality = "niedrig" | "mittel" | "hoch" | "ultra";

export interface Settings {
  quality: Quality;
  renderScale: number;
  shadows: boolean;
  ao: boolean;
  ssr: boolean;
  bloom: boolean;
  godrays: boolean;
  outlines: boolean;
  dof: boolean;
  parallax: boolean;
  vegetation: number;
  anisotropy: number;
  forceWebGL: boolean;
}

export const PRESETS: Record<Quality, Omit<Settings, "quality" | "forceWebGL">> = {
  niedrig: { renderScale: 0.66, shadows: false, ao: false, ssr: false, bloom: false, godrays: false, outlines: false, dof: false, parallax: false, vegetation: 0.35, anisotropy: 2 },
  mittel: { renderScale: 0.85, shadows: true, ao: false, ssr: false, bloom: true, godrays: true, outlines: true, dof: false, parallax: false, vegetation: 0.65, anisotropy: 4 },
  hoch: { renderScale: 1, shadows: true, ao: true, ssr: true, bloom: true, godrays: true, outlines: true, dof: false, parallax: true, vegetation: 1, anisotropy: 8 },
  ultra: { renderScale: 1.25, shadows: true, ao: true, ssr: true, bloom: true, godrays: true, outlines: true, dof: true, parallax: true, vegetation: 1.5, anisotropy: 16 },
};

export const defaultSettings = (quality: Quality = "hoch"): Settings => ({
  quality,
  forceWebGL: false,
  ...PRESETS[quality],
});
