import { useState } from "react";
import type { Engine } from "../game/engine";
import { PRESETS, RELOAD_KEYS, type Settings } from "../game/settings";
import { SEASONS, WEATHERS } from "../game/world/environment";
import { Btn } from "./parts";

type Num = "renderScale" | "detail" | "viewDistance" | "exposure" | "saturation" | "fov" | "treeDensity";
type Bool = "parallax" | "planarReflections" | "ssr" | "ao" | "fog" | "godrays" | "bloom" | "dof" | "outline" | "sound" | "music" | "showFps" | "forceWebGL";

const TOGGLES: [Bool, string][] = [
  ["ao", "Ambient Occlusion (GTAO)"], ["ssr", "Screen Space Reflections"], ["planarReflections", "Wasserspiegelung*"],
  ["fog", "Volumetrischer Nebel"], ["godrays", "God Rays"], ["bloom", "Bloom"], ["dof", "Tiefenschärfe"],
  ["outline", "Anime-Konturen"], ["parallax", "Parallax-Mapping*"], ["showFps", "FPS anzeigen"],
  ["sound", "Soundeffekte"], ["music", "Musik"], ["forceWebGL", "WebGL erzwingen*"],
];
const SLIDERS: [Num, string, number, number, number][] = [
  ["renderScale", "Render-Auflösung", 0.5, 1.5, 0.05], ["detail", "Geometrie-Detail", 0.6, 1.5, 0.05],
  ["viewDistance", "Sichtweite (m)", 300, 1400, 50], ["treeDensity", "Walddichte*", 0.4, 1.4, 0.05],
  ["exposure", "Belichtung", 0.5, 1.6, 0.05], ["saturation", "Farbsättigung", 0.8, 1.5, 0.02], ["fov", "Sichtfeld", 40, 80, 1],
];

export function SettingsMenu({ engine }: { engine: Engine }) {
  const s = engine.settings;
  const [dirty, setDirty] = useState(false);
  const set = (patch: Partial<Settings>) => {
    const changed = (Object.keys(patch) as (keyof Settings)[]).some((k) => RELOAD_KEYS.includes(k) && patch[k] !== engine.settings[k]);
    if (changed) setDirty(true);
    engine.applySettings(patch);
  };
  const select = (label: string, value: string | number, options: [string | number, string][], on: (v: string) => void) => (
    <label className="flex items-center justify-between gap-2 text-sm font-bold">
      {label}
      <select value={value} onChange={(e) => on(e.target.value)} className="rounded-lg border-2 border-[#1c1430] bg-white px-2 py-1">
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
  const custom = { preset: "eigene" as const };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-4 gap-2 text-sm">
        {(Object.keys(PRESETS) as (keyof typeof PRESETS)[]).map((p) => (
          <Btn key={p} color={s.preset === p ? "bg-yellow-300" : "bg-white"} onClick={() => set({ ...PRESETS[p], preset: p })}>
            {p[0].toUpperCase() + p.slice(1)}
          </Btn>
        ))}
      </div>
      {dirty && (
        <div className="flex items-center justify-between gap-2 rounded-xl border-[3px] border-[#1c1430] bg-amber-100 p-2 text-sm font-bold">
          Einstellungen mit * wirken nach Neustart.
          <Btn color="bg-amber-300" onClick={() => { engine.persist(); location.reload(); }}>Neu laden</Btn>
        </div>
      )}
      <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
        {TOGGLES.map(([k, label]) => (
          <label key={k} className="flex items-center justify-between gap-2 text-sm font-bold">
            {label}
            <input type="checkbox" checked={s[k]} onChange={(e) => set({ [k]: e.target.checked, ...custom })} className="h-5 w-5 accent-emerald-500" />
          </label>
        ))}
        {select("Texturauflösung*", s.textureSize, [[512, "512"], [1024, "1024"], [2048, "2048 (UHD)"]], (v) => set({ textureSize: +v, ...custom }))}
        {select("Anisotropie*", s.anisotropy, [[1, "1×"], [2, "2×"], [4, "4×"], [8, "8×"], [16, "16×"]], (v) => set({ anisotropy: +v, ...custom }))}
        {select("Schatten*", s.shadows, [[0, "Aus"], [1024, "1024"], [2048, "2048"], [4096, "4096"]], (v) => set({ shadows: +v, ...custom }))}
        {select("Gras*", s.grass, [[0, "Aus"], [6000, "Wenig"], [14000, "Mittel"], [26000, "Viel"], [50000, "Ultra"]], (v) => set({ grass: +v, ...custom }))}
        {select("Kantenglättung", s.aa, [["aus", "Aus"], ["fxaa", "FXAA"], ["smaa", "SMAA"]], (v) => set({ aa: v as Settings["aa"], ...custom }))}
        {select("Tonemapping", s.tonemap, [["neutral", "Neutral (kräftig)"], ["aces", "ACES Filmic"], ["agx", "AgX"]], (v) => set({ tonemap: v as Settings["tonemap"] }))}
        {SLIDERS.map(([k, label, min, max, step]) => (
          <label key={k} className="text-sm font-bold">
            <span className="flex justify-between">{label}<span>{s[k]}</span></span>
            <input type="range" min={min} max={max} step={step} value={s[k]} onChange={(e) => set({ [k]: +e.target.value })} className="w-full accent-sky-500" />
          </label>
        ))}
      </div>
      <fieldset className="rounded-xl border-[3px] border-[#1c1430] p-3">
        <legend className="px-1 font-black">Welt & Wetter</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {select("Wetter", engine.env.weatherOverride ?? "auto", [["auto", "Dynamisch"], ...WEATHERS.map((w) => [w, w] as [string, string])], (v) => engine.setWeather(v === "auto" ? null : (v as (typeof WEATHERS)[number])))}
          {select("Jahreszeit", engine.env.seasonOverride, [[-1, "Dynamisch"], ...SEASONS.map((n, i) => [i, n] as [number, string])], (v) => engine.setSeason(+v))}
          <label className="text-sm font-bold sm:col-span-2">
            Uhrzeit: {Math.floor(engine.env.hour)}:00
            <input type="range" min={0} max={23} value={Math.floor(engine.env.hour)} onChange={(e) => engine.setHour(+e.target.value)} className="w-full accent-amber-500" />
          </label>
        </div>
      </fieldset>
    </div>
  );
}
