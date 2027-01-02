"use client";

import { useState } from "react";
import { useUI } from "@/game/core/store";
import { applyPreset, type GameSettings, type GraphicsSettings, type PresetId } from "@/game/core/settings";
import type { Season, WeatherId } from "@/game/types";
import { useEngine } from "./common";
import { SaveTransfer } from "./save-transfer";
import { SEASON_ICON, SEASON_LABEL, WEATHER_ICON, WEATHER_LABEL } from "./hud";

const RELOAD_KEYS: (keyof GraphicsSettings)[] = ["textureQuality", "shadows", "planarReflections", "particles", "forceWebGL"];

function Toggle({ label, hint, value, onChange, disabled }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className={`setting-row cursor-pointer ${disabled ? "opacity-50" : ""}`}>
      <span>
        <span className="block text-sm font-extrabold text-indigo-950">{label}</span>
        {hint && <span className="block text-[11px] font-bold text-slate-500">{hint}</span>}
      </span>
      <input type="checkbox" className="switch" checked={value} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

function Select<T extends string | number>({ label, value, options, onChange, hint }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void; hint?: string }) {
  return (
    <label className="setting-row">
      <span>
        <span className="block text-sm font-extrabold text-indigo-950">{label}</span>
        {hint && <span className="block text-[11px] font-bold text-slate-500">{hint}</span>}
      </span>
      <select
        className="field text-sm"
        value={value}
        onChange={(e) => {
          const found = options.find(([v]) => String(v) === e.target.value);
          if (found) onChange(found[0]);
        }}
      >
        {options.map(([v, l]) => (
          <option key={String(v)} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}

function Slider({ label, value, min, max, step, onChange, format }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; format?: (v: number) => string }) {
  return (
    <label className="setting-row">
      <span className="text-sm font-extrabold text-indigo-950">{label}</span>
      <span className="flex items-center gap-2">
        <input type="range" className="w-36 accent-rose-500" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
        <span className="w-12 text-right text-xs font-black tabular-nums text-slate-600">{format ? format(value) : value}</span>
      </span>
    </label>
  );
}

const percent = (v: number) => `${Math.round(v * 100)}%`;

export function GraphicsPanel() {
  const engine = useEngine();
  const settings = useUI((s) => s.settings);
  const backend = useUI((s) => s.backend);
  const gpu = useUI((s) => s.gpu);
  const [initial] = useState(() => settings?.graphics);
  if (!settings) return null;
  const g = settings.graphics;
  const set = (patch: Partial<GraphicsSettings>) => {
    engine?.applySettings({ ...settings, graphics: { ...g, ...patch, preset: "custom" } });
  };
  const preset = (id: Exclude<PresetId, "custom">) => {
    engine?.applySettings({ ...settings, graphics: applyPreset(g, id) });
  };
  const needsReload = !!initial && RELOAD_KEYS.some((k) => initial[k] !== g[k]);
  const webgpu = backend === "WebGPU";

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-2xl bg-indigo-950 px-4 py-2 text-xs font-bold text-white">
        Aktives Backend: <span className="text-emerald-300">{backend}</span>
        {!webgpu && " (WebGL-Fallback)"}
        {gpu && <span className="block truncate text-white/60">{gpu}</span>}
      </div>
      <div className="grid grid-cols-4 gap-2">
        {(["low", "medium", "high", "ultra"] as const).map((id) => (
          <button key={id} type="button" className={`btn btn-small ${g.preset === id ? "btn-primary" : ""}`} onClick={() => preset(id)}>
            {{ low: "Niedrig", medium: "Mittel", high: "Hoch", ultra: "Ultra" }[id]}
          </button>
        ))}
      </div>
      <div className="card">
        <Toggle label="⚡ Performance-Modus" hint="Deutlich mehr FPS: weniger Effekte, Sichtweite und Auflösung" value={g.performanceMode} onChange={(performanceMode) => engine?.applySettings({ ...settings, graphics: { ...g, performanceMode } })} />
        <Toggle label="Auflösung automatisch anpassen" hint="Senkt die Auflösung kurz, wenn es ruckelt" value={g.autoResolution} onChange={(autoResolution) => engine?.applySettings({ ...settings, graphics: { ...g, autoResolution } })} />
      </div>
      {needsReload && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-[3px] border-amber-500 bg-amber-100 p-3">
          <p className="text-sm font-extrabold text-indigo-950">Einige Änderungen werden erst nach dem Neuladen wirksam.</p>
          <button
            type="button"
            className="btn btn-primary btn-small"
            onClick={async () => {
              await engine?.saveGame(false);
              location.reload();
            }}
          >
            Speichern & neu laden
          </button>
        </div>
      )}
      <div className="grid gap-x-6 md:grid-cols-2">
        <section>
          <h3 className="section-title">Auflösung & Details</h3>
          <Slider label="Render-Skalierung" value={g.renderScale} min={0.5} max={1.5} step={0.05} format={percent} onChange={(renderScale) => set({ renderScale })} />
          <Select label="Max. Pixeldichte" value={g.maxPixelRatio} options={[[1, "1×"], [1.5, "1.5×"], [2, "2× (Retina)"]]} onChange={(maxPixelRatio) => set({ maxPixelRatio })} />
          <Select label="Texturauflösung" hint="Neuladen nötig" value={g.textureQuality} options={[[512, "512 px"], [1024, "1024 px (HQ)"], [2048, "2048 px (UHD)"]]} onChange={(textureQuality) => set({ textureQuality })} />
          <Select label="Anisotrope Filterung" value={g.anisotropy} options={[[1, "Aus"], [4, "4×"], [8, "8×"], [16, "16×"]]} onChange={(anisotropy) => set({ anisotropy })} />
          <Toggle label="Parallax-Mapping" hint="Tiefe in Pflaster, Wegen und Fels" value={g.parallax} onChange={(parallax) => set({ parallax })} />
          <Slider label="Grasdichte" value={g.grassDensity} min={0} max={1} step={0.05} format={percent} onChange={(grassDensity) => set({ grassDensity })} />
          <Slider label="Detailsichtweite" value={g.detailDistance} min={0.5} max={1.5} step={0.05} format={percent} onChange={(detailDistance) => set({ detailDistance })} />
          <Slider label="Partikeldichte" value={g.particles} min={0.25} max={1.5} step={0.05} format={percent} onChange={(particles) => set({ particles })} />

          <h3 className="section-title">Licht & Schatten</h3>
          <Select label="Schattenqualität" hint="Ultra = Cascaded Shadow Maps" value={g.shadows} options={[["off", "Aus"], ["low", "Niedrig"], ["high", "Hoch"], ["ultra", "Ultra (CSM)"]]} onChange={(shadows) => set({ shadows })} />
          <Toggle label="Kontaktschatten" value={g.contactShadows} onChange={(contactShadows) => set({ contactShadows })} />
          <Toggle label="Ambient Occlusion (GTAO)" value={g.ambientOcclusion} onChange={(ambientOcclusion) => set({ ambientOcclusion })} />
          <Toggle label="Global Illumination (SSGI)" hint={webgpu ? "Sehr rechenintensiv" : "Benötigt WebGPU"} value={g.gi && webgpu} disabled={!webgpu} onChange={(gi) => set({ gi })} />
        </section>
        <section>
          <h3 className="section-title">Spiegelungen & Atmosphäre</h3>
          <Toggle label="Screen-Space Reflections" hint="Nasse Flächen und Pfützen" value={g.ssr} onChange={(ssr) => set({ ssr })} />
          <Toggle label="Planare Wasserspiegelung" hint="Neuladen nötig" value={g.planarReflections} onChange={(planarReflections) => set({ planarReflections })} />
          <Toggle label="Volumetrischer Nebel" value={g.volumetricFog} onChange={(volumetricFog) => set({ volumetricFog })} />
          <Toggle label="God Rays (Lichtstrahlen)" value={g.godRays} onChange={(godRays) => set({ godRays })} />

          <h3 className="section-title">Post-Processing & Stil</h3>
          <Slider label="Kontrast" value={g.contrast} min={1} max={1.3} step={0.02} format={percent} onChange={(contrast) => set({ contrast })} />
          <Slider label="Schärfe" value={g.sharpness} min={0} max={1} step={0.05} format={percent} onChange={(sharpness) => set({ sharpness })} />
          <Toggle label="Bloom" value={g.bloom} onChange={(bloom) => set({ bloom })} />
          <Toggle label="Tiefenschärfe" value={g.depthOfField} onChange={(depthOfField) => set({ depthOfField })} />
          <Toggle label="Konturen an Figuren" value={g.outlines} onChange={(outlines) => set({ outlines })} />
          <Toggle label="Anime-Linien (Welt)" value={g.inkLines} onChange={(inkLines) => set({ inkLines })} />
          <Select label="Kantenglättung" value={g.antialiasing} options={[["off", "Aus"], ["fxaa", "FXAA"], ["smaa", "SMAA"]]} onChange={(antialiasing) => set({ antialiasing })} />
          <Select label="Tone Mapping" value={g.toneMapping} options={[["aces", "ACES Filmic"], ["agx", "AgX"], ["neutral", "Neutral"]]} onChange={(toneMapping) => set({ toneMapping })} />
          <Slider label="Belichtung" value={g.exposure} min={0.6} max={1.5} step={0.02} format={percent} onChange={(exposure) => set({ exposure })} />
          <Slider label="Farbsättigung" value={g.saturation} min={0.8} max={1.45} step={0.01} format={percent} onChange={(saturation) => set({ saturation })} />

          <h3 className="section-title">System</h3>
          <Toggle label="FPS & Statistik anzeigen" value={g.showFps} onChange={(showFps) => set({ showFps })} />
          <Toggle label="WebGL 2 erzwingen" hint="Falls WebGPU Probleme macht (Neuladen)" value={g.forceWebGL} onChange={(forceWebGL) => set({ forceWebGL })} />
        </section>
      </div>
    </div>
  );
}

export function GameSettingsPanel() {
  const engine = useEngine();
  const settings = useUI((s) => s.settings);
  const phase = useUI((s) => s.phase);
  const weatherMode = useUI((s) => s.weatherMode);
  const seasonMode = useUI((s) => s.seasonMode);
  const saveStatus = useUI((s) => s.saveStatus);
  if (!settings) return null;
  const set = (patch: Partial<GameSettings>) => engine?.applySettings({ ...settings, ...patch });
  return (
    <div className="grid gap-x-6 md:grid-cols-2">
      <section>
        <h3 className="section-title">Ton & Steuerung</h3>
        <Slider label="Musik" value={settings.music} min={0} max={1} step={0.05} format={percent} onChange={(music) => set({ music })} />
        <Slider label="Effekte & Natur" value={settings.sfx} min={0} max={1} step={0.05} format={percent} onChange={(sfx) => set({ sfx })} />
        <Slider label="Kamera-Empfindlichkeit" value={settings.sensitivity} min={0.4} max={2} step={0.1} format={percent} onChange={(sensitivity) => set({ sensitivity })} />
        {phase === "play" && (
          <>
            <h3 className="section-title">Wetter, Jahreszeit & Zeit</h3>
            <Select<WeatherId | "auto">
              label="Wetter"
              value={weatherMode}
              options={[["auto", "🔁 Dynamisch"], ...(Object.keys(WEATHER_LABEL) as WeatherId[]).map((w) => [w, `${WEATHER_ICON[w]} ${WEATHER_LABEL[w]}`] as [WeatherId, string])]}
              onChange={(v) => engine?.setWeatherMode(v)}
            />
            <Select<Season | "auto">
              label="Jahreszeit"
              value={seasonMode}
              options={[["auto", "🔁 Dynamisch"], ...(Object.keys(SEASON_LABEL) as Season[]).map((s) => [s, `${SEASON_ICON[s]} ${SEASON_LABEL[s]}`] as [Season, string])]}
              onChange={(v) => engine?.setSeasonMode(v)}
            />
            <div className="setting-row">
              <span className="text-sm font-extrabold text-indigo-950">Tageszeit</span>
              <span className="flex gap-1.5">
                {([["🌅", 6.2], ["🌞", 12], ["🌇", 18.6], ["🌙", 23]] as const).map(([icon, t]) => (
                  <button key={t} type="button" className="btn btn-small" onClick={() => engine?.setTimeOfDay(t)}>
                    {icon}
                  </button>
                ))}
              </span>
            </div>
          </>
        )}
      </section>
      <section>
        {phase === "play" && (
          <>
            <h3 className="section-title">Spielstand</h3>
            <div className="flex flex-col gap-2">
              <button type="button" className="btn btn-primary" onClick={() => void engine?.saveGame(true)}>
                💾 Jetzt speichern
              </button>
              <p className="text-xs font-bold text-slate-500">{saveStatus || "Automatisches Speichern alle 75 Sekunden."}</p>
              <button type="button" className="btn" onClick={() => void engine?.toTitle()}>
                🏠 Zum Titelbildschirm
              </button>
              <SaveTransfer canImport={false} />
            </div>
          </>
        )}
        <h3 className="section-title">Steuerung</h3>
        <ul className="space-y-1 text-xs font-bold text-slate-700">
          <li><kbd className="kbd">W A S D</kbd> / Pfeiltasten – Laufen</li>
          <li><kbd className="kbd">Shift</kbd> – Rennen · <kbd className="kbd">Leertaste</kbd> – Springen</li>
          <li><kbd className="kbd">E</kbd> – Sprechen, Lesen, Herausfordern</li>
          <li><kbd className="kbd">Q</kbd>/<kbd className="kbd">R</kbd> oder Maus ziehen – Kamera · Mausrad – Zoom</li>
          <li><kbd className="kbd">T</kbd> Team · <kbd className="kbd">I</kbd> Beutel · <kbd className="kbd">P</kbd> Dex · <kbd className="kbd">M</kbd> Karte · <kbd className="kbd">Esc</kbd> Menü</li>
          <li>Kampf: <kbd className="kbd">1–4</kbd> wählen, <kbd className="kbd">Leertaste</kbd> beschleunigen</li>
        </ul>
      </section>
    </div>
  );
}
