"use client";

import { useState } from "react";
import type { EngineHud } from "@/game/engine";
import {
  QUALITY_PRESETS,
  SEASONS,
  SEASON_LABELS,
  WEATHER_LABELS,
  type GraphicsSettings,
  type QualityLevel,
  type Season,
  type Weather,
} from "@/game/settings";

interface ControlPanelProps {
  hud: EngineHud | null;
  settings: GraphicsSettings;
  onWeather: (w: Weather) => void;
  onSeason: (s: Season) => void;
  onHour: (h: number) => void;
  onSpeed: (s: number) => void;
  onSettings: (s: GraphicsSettings) => void;
}

const SPEEDS = [1, 10, 60];
const WEATHERS: Weather[] = ["clear", "cloudy", "rain"];

function chip(active: boolean): string {
  return `rounded-lg px-3 py-1.5 text-xs font-bold transition ${
    active ? "bg-emerald-500 text-white shadow" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
  }`;
}

export default function ControlPanel({
  hud,
  settings,
  onWeather,
  onSeason,
  onHour,
  onSpeed,
  onSettings,
}: ControlPanelProps) {
  const [open, setOpen] = useState(true);
  const [tab, setTab] = useState<"umwelt" | "grafik">("umwelt");
  const [speed, setSpeed] = useState(1);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="pointer-events-auto absolute right-4 top-28 rounded-xl bg-white/90 px-3 py-2 text-sm font-bold text-slate-900 shadow-lg ring-1 ring-slate-900/10"
      >
        Menü öffnen
      </button>
    );
  }

  return (
    <aside className="pointer-events-auto absolute right-4 top-28 w-72 rounded-2xl bg-white/95 p-4 text-slate-900 shadow-2xl ring-2 ring-slate-900/10">
      <div className="flex items-center justify-between">
        <p className="text-sm font-black uppercase tracking-widest text-emerald-600">Umwelt &amp; Grafik</p>
        <button type="button" onClick={() => setOpen(false)} className="text-xs font-bold text-slate-500 hover:text-slate-900">
          Schließen
        </button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
        {(["umwelt", "grafik"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded-lg py-1.5 text-xs font-bold ${tab === t ? "bg-white shadow" : "text-slate-600"}`}
          >
            {t === "umwelt" ? "Umwelt" : "Grafik"}
          </button>
        ))}
      </div>

      {tab === "umwelt" && (
        <div className="mt-4 space-y-4 text-sm">
          <section>
            <p className="mb-2 text-xs font-bold text-slate-500">Wetter</p>
            <div className="flex flex-wrap gap-1.5">
              {WEATHERS.map((w) => (
                <button key={w} type="button" className={chip(hud?.weather === w)} onClick={() => onWeather(w)}>
                  {WEATHER_LABELS[w]}
                </button>
              ))}
            </div>
          </section>

          <section>
            <p className="mb-2 text-xs font-bold text-slate-500">Jahreszeit</p>
            <div className="flex flex-wrap gap-1.5">
              {SEASONS.map((s) => (
                <button key={s} type="button" className={chip(hud?.season === s)} onClick={() => onSeason(s)}>
                  {SEASON_LABELS[s]}
                </button>
              ))}
            </div>
          </section>

          <section>
            <p className="mb-1 flex justify-between text-xs font-bold text-slate-500">
              <span>Tageszeit</span>
              <span className="font-mono text-slate-900">{hud?.timeLabel ?? "--:--"}</span>
            </p>
            <input
              type="range"
              min={0}
              max={24}
              step={0.25}
              value={hud?.hour ?? 9}
              onChange={(e) => onHour(parseFloat(e.target.value))}
              className="w-full accent-emerald-500"
            />
            <div className="mt-2 flex gap-1.5">
              {SPEEDS.map((s) => (
                <button
                  key={s}
                  type="button"
                  className={chip(speed === s)}
                  onClick={() => {
                    setSpeed(s);
                    onSpeed(s);
                  }}
                >
                  ×{s}
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      {tab === "grafik" && (
        <div className="mt-4 space-y-4 text-sm">
          <section>
            <label className="mb-1 block text-xs font-bold text-slate-500" htmlFor="quality">
              Qualität
            </label>
            <select
              id="quality"
              value={settings.quality}
              onChange={(e) => onSettings({ ...QUALITY_PRESETS[e.target.value as QualityLevel] })}
              className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-semibold"
            >
              <option value="low">Niedrig</option>
              <option value="medium">Mittel</option>
              <option value="high">Hoch</option>
              <option value="ultra">Ultra</option>
            </select>
          </section>

          <section className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">Schatten</span>
            <input
              type="checkbox"
              checked={settings.shadows}
              onChange={(e) => onSettings({ ...settings, shadows: e.target.checked })}
              className="h-4 w-4 accent-emerald-500"
            />
          </section>

          <section>
            <p className="mb-1 flex justify-between text-xs font-bold text-slate-500">
              <span>Wetter-Partikel</span>
              <span className="font-mono text-slate-900">{Math.round(settings.particles * 100)}%</span>
            </p>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.particles}
              onChange={(e) => onSettings({ ...settings, particles: parseFloat(e.target.value) })}
              className="w-full accent-emerald-500"
            />
          </section>

          <section>
            <p className="mb-1 flex justify-between text-xs font-bold text-slate-500">
              <span>Nebeldichte</span>
              <span className="font-mono text-slate-900">{(settings.fogDensity * 1000).toFixed(2)}</span>
            </p>
            <input
              type="range"
              min={0}
              max={0.004}
              step={0.0002}
              value={settings.fogDensity}
              onChange={(e) => onSettings({ ...settings, fogDensity: parseFloat(e.target.value) })}
              className="w-full accent-emerald-500"
            />
          </section>

          <p className="text-[11px] leading-snug text-slate-500">
            Einstellungen werden lokal im Browser gespeichert. Bump-Mapping {settings.bumpScale.toFixed(1)} ·
            Anisotropie {settings.anisotropy}x · Schattenkarte {settings.shadowMapSize}px.
          </p>
        </div>
      )}
    </aside>
  );
}
