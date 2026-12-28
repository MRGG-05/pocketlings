// Graphics + gameplay settings store (persisted in localStorage)
export type Preset = 'low' | 'medium' | 'high' | 'ultra' | 'custom';
export type ToneMap = 'aces' | 'agx' | 'neutral' | 'cineon';

export interface GfxSettings {
  preset: Preset;
  forceWebGL: boolean;
  renderScale: number;
  maxPixelRatio: number;
  shadows: boolean;
  shadowRes: number;
  viewDistance: number;
  textureRes: number;
  anisotropy: number;
  parallax: boolean;
  post: boolean;
  ao: boolean;
  ssr: boolean;
  bloom: boolean;
  godrays: boolean;
  volumetricFog: boolean;
  dof: boolean;
  fxaa: boolean;
  vignette: boolean;
  grain: boolean;
  toneMapping: ToneMap;
  exposure: number;
  saturation: number;
  autoExposure: boolean;
  propDensity: number;
  grass: boolean;
  particles: number;
  envUpdate: boolean;
  showFps: boolean;
  dayLength: number; // real seconds per in-game day
  seasonDays: number; // in-game days per season
}

export const PRESETS: Record<Exclude<Preset, 'custom'>, Partial<GfxSettings>> = {
  low: {
    renderScale: 0.75, maxPixelRatio: 1, shadows: true, shadowRes: 1024, viewDistance: 450, textureRes: 512, anisotropy: 2,
    parallax: false, post: false, ao: false, ssr: false, bloom: false, godrays: false, volumetricFog: false, dof: false,
    fxaa: false, vignette: false, grain: false, propDensity: 0.45, grass: false, particles: 0.35, envUpdate: false,
  },
  medium: {
    renderScale: 1, maxPixelRatio: 1.25, shadows: true, shadowRes: 2048, viewDistance: 700, textureRes: 1024, anisotropy: 4,
    parallax: false, post: true, ao: false, ssr: false, bloom: true, godrays: false, volumetricFog: false, dof: false,
    fxaa: true, vignette: true, grain: false, propDensity: 0.7, grass: true, particles: 0.6, envUpdate: true,
  },
  high: {
    renderScale: 1, maxPixelRatio: 1.5, shadows: true, shadowRes: 2048, viewDistance: 1000, textureRes: 1024, anisotropy: 8,
    parallax: true, post: true, ao: true, ssr: true, bloom: true, godrays: true, volumetricFog: true, dof: false,
    fxaa: true, vignette: true, grain: true, propDensity: 1, grass: true, particles: 0.85, envUpdate: true,
  },
  ultra: {
    renderScale: 1, maxPixelRatio: 2, shadows: true, shadowRes: 4096, viewDistance: 1400, textureRes: 2048, anisotropy: 16,
    parallax: true, post: true, ao: true, ssr: true, bloom: true, godrays: true, volumetricFog: true, dof: true,
    fxaa: true, vignette: true, grain: true, propDensity: 1.35, grass: true, particles: 1, envUpdate: true,
  },
};

const BASE: GfxSettings = {
  preset: 'medium', forceWebGL: false, renderScale: 1, maxPixelRatio: 1.5, shadows: true, shadowRes: 2048, viewDistance: 800,
  textureRes: 1024, anisotropy: 8, parallax: true, post: true, ao: true, ssr: true, bloom: true, godrays: true,
  volumetricFog: true, dof: false, fxaa: true, vignette: true, grain: true, toneMapping: 'aces', exposure: 1,
  saturation: 1.25, autoExposure: true, propDensity: 1, grass: true, particles: 0.8, envUpdate: true, showFps: false,
  dayLength: 600, seasonDays: 2,
};

const KEY = 'pocketlings.gfx.v1';
type Listener = (s: GfxSettings, changed: (keyof GfxSettings)[]) => void;

class SettingsStore {
  value: GfxSettings;
  private listeners = new Set<Listener>();
  constructor() {
    let saved: Partial<GfxSettings> = {};
    try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { /* ignore */ }
    this.value = { ...BASE, ...saved };
    const q = new URLSearchParams(location.search);
    const p = q.get('preset') as Preset | null;
    if (p && p in PRESETS) this.value = { ...this.value, ...PRESETS[p as keyof typeof PRESETS], preset: p };
    else if (!localStorage.getItem(KEY)) {
      const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
      const gpu = !!(navigator as Navigator & { gpu?: unknown }).gpu;
      const pick = mobile ? 'low' : gpu ? 'high' : 'medium';
      this.value = { ...this.value, ...PRESETS[pick], preset: pick };
    }
    if (q.get('webgl') === '1') this.value.forceWebGL = true;
    if (q.get('fps') === '1') this.value.showFps = true;
  }
  get() { return this.value; }
  set(patch: Partial<GfxSettings>) {
    const changed = Object.keys(patch) as (keyof GfxSettings)[];
    const isPreset = 'preset' in patch && patch.preset !== 'custom';
    this.value = { ...this.value, ...patch };
    if (isPreset) this.value = { ...this.value, ...PRESETS[patch.preset as keyof typeof PRESETS] };
    else if (!('preset' in patch) && changed.some(k => !['showFps', 'dayLength', 'seasonDays', 'exposure', 'saturation', 'toneMapping', 'autoExposure'].includes(k))) {
      this.value.preset = 'custom';
    }
    try { localStorage.setItem(KEY, JSON.stringify(this.value)); } catch { /* ignore */ }
    this.listeners.forEach(l => l(this.value, changed));
  }
  subscribe(l: Listener) { this.listeners.add(l); return () => { this.listeners.delete(l); }; }
}

export const settings = new SettingsStore();
