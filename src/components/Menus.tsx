"use client";
import { useEffect, useRef, useState } from "react";
import type { Game, UiState } from "@/game/Game";
import { SPECIES } from "@/game/data/species";
import { NPCS } from "@/game/data/npcs";
import { PRESETS, RELOAD_KEYS, type Quality, type Settings } from "@/game/settings";
import { HALF, PLACES, BIOME_NAMES } from "@/game/world/map";
import { SEASONS, SEASON_NAMES, WEATHER_NAMES, type Weather } from "@/game/world/weather";
import { MonsterCard, Orb, TypeBadge } from "./ui";

export type MenuName = "team" | "dex" | "map" | "settings";
const TITLES: Record<MenuName, string> = { team: "Dein Team", dex: "Pocket-Dex", map: "Inselkarte", settings: "Einstellungen" };

interface Props {
  menu: MenuName;
  game: Game;
  ui: UiState;
  settings: Settings;
  onSettings: (s: Settings) => void;
  onReload: () => void;
  onClose: () => void;
}

export default function Menus(props: Props) {
  const { menu, game, ui, onClose } = props;
  return (
    <div className="absolute inset-0 z-20 grid place-items-center bg-[#10203a]/55 p-3" onClick={onClose}>
      <div className="panel flex max-h-full w-full max-w-3xl flex-col" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={TITLES[menu]}>
        <div className="flex items-center justify-between border-b-[3px] border-[#1d1422] px-4 py-2">
          <h2 className="text-xl font-black">{TITLES[menu]}</h2>
          <button className="btn" onClick={onClose}>Schließen ✕</button>
        </div>
        <div className="overflow-y-auto p-4">
          {menu === "team" && <Team game={game} ui={ui} />}
          {menu === "dex" && <Dex ui={ui} />}
          {menu === "map" && <MapView game={game} ui={ui} onClose={onClose} />}
          {menu === "settings" && <SettingsView {...props} />}
        </div>
      </div>
    </div>
  );
}

function Team({ game, ui }: { game: Game; ui: UiState }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {ui.team.map((m, i) => (
        <div key={i} className="panel flex gap-3 p-3">
          <Orb species={m.species} />
          <MonsterCard m={m} xp />
          <div className="flex flex-col gap-1">
            <button className="btn !px-2 !py-1 !text-xs" disabled={i === 0} onClick={() => game.makeLead(i)}>Anführen</button>
            <button className="btn !px-2 !py-1 !text-xs" disabled={ui.items.potion < 1} onClick={() => game.usePotion(i)}>Heilen</button>
          </div>
        </div>
      ))}
      <p className="text-sm font-bold text-slate-600 sm:col-span-2">
        Fangkapseln: {ui.items.capsule} · Heiltränke: {ui.items.potion} · Münzen: {ui.coins} · Trainer besiegt: {ui.beaten.length}/{NPCS.filter((n) => n.role === "trainer").length}
      </p>
    </div>
  );
}

function Dex({ ui }: { ui: UiState }) {
  return (
    <>
      <p className="mb-3 font-bold">Gesehen {ui.seen.length} · Gefangen {ui.caught.length} von {SPECIES.length}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {SPECIES.map((s) => {
          const seen = ui.seen.includes(s.id);
          return (
            <div key={s.id} className="flex gap-3 rounded-xl border-2 border-[#1d1422] bg-white p-2">
              <Orb species={s.id} unknown={!seen} />
              <div className="min-w-0 text-sm">
                <div className="flex items-center gap-2 font-black">
                  {seen ? s.name : "???"} {seen && <TypeBadge type={s.type} />}
                  {ui.caught.includes(s.id) && <span title="Gefangen">✔</span>}
                </div>
                <div className="text-xs text-slate-600">Lebensraum: {s.habitat.map((h) => BIOME_NAMES[h]).join(", ")}</div>
                {seen && <div className="text-xs">{s.info}</div>}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

export function paintMap(canvas: HTMLCanvasElement, game: Game, ui: UiState, size: number, zoom: number) {
  const ctx = canvas.getContext("2d")!;
  const src = game.terrain.minimap;
  const view = (HALF * 2) / zoom;
  const cx = zoom === 1 ? 0 : ui.player.x, cz = zoom === 1 ? 0 : ui.player.z;
  const k = src.width / (HALF * 2);
  ctx.fillStyle = "#2a86d8";
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(src, (cx - view / 2 + HALF) * k, (cz - view / 2 + HALF) * k, view * k, view * k, 0, 0, size, size);
  const px = (x: number) => ((x - cx) / view + 0.5) * size;
  const pz = (z: number) => ((z - cz) / view + 0.5) * size;
  for (const p of PLACES) {
    ctx.fillStyle = ui.visited.includes(p.id) ? "#ffd23f" : "#ffffff";
    ctx.strokeStyle = "#1d1422";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px(p.x), pz(p.z), 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(px(ui.player.x), pz(ui.player.z));
  ctx.rotate(-ui.player.yaw);
  ctx.fillStyle = "#ff3355";
  ctx.strokeStyle = "#fff";
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(6, 7);
  ctx.lineTo(-6, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function MapView({ game, ui, onClose }: { game: Game; ui: UiState; onClose: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (ref.current) paintMap(ref.current, game, ui, 640, 1);
  });
  return (
    <div className="flex flex-col items-center gap-3 md:flex-row md:items-start">
      <canvas ref={ref} width={640} height={640} className="w-full max-w-md rounded-xl border-[3px] border-[#1d1422]" />
      <div className="flex w-full flex-col gap-2">
        <p className="text-sm font-bold">Schnellreise zu entdeckten Orten:</p>
        {PLACES.map((p) => (
          <button key={p.id} className="btn text-left" disabled={!ui.visited.includes(p.id)} onClick={() => { game.teleport(p.id); onClose(); }}>
            {ui.visited.includes(p.id) ? p.name : "Unentdeckt"}
          </button>
        ))}
      </div>
    </div>
  );
}

function SettingsView({ game, ui, settings, onSettings, onReload }: Props) {
  const [initial] = useState(settings);
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => onSettings({ ...settings, [k]: v });
  const needsReload = RELOAD_KEYS.some((k) => settings[k] !== initial[k]);
  const range = (label: string, k: "renderScale" | "vegetation" | "exposure", min: number, max: number) => (
    <label className="block text-sm font-bold">
      {label}: {settings[k].toFixed(2)}
      <input type="range" className="w-full" min={min} max={max} step={0.05} value={settings[k]} onChange={(e) => set(k, Number(e.target.value))} />
    </label>
  );
  const select = (label: string, k: "terrainSegments" | "textureSize" | "anisotropy" | "shadowSize" | "grassSide", options: [number, string][]) => (
    <label className="flex items-center justify-between gap-2 text-sm font-bold">
      {label}
      <select className="rounded-lg border-2 border-[#1d1422] bg-white px-2 py-1" value={settings[k]} onChange={(e) => set(k, Number(e.target.value))}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
  const toggle = (label: string, k: "ao" | "bloom" | "godrays" | "ssr" | "ssgi" | "reflections" | "antialias" | "parallax" | "showStats" | "forceWebGL") => (
    <label className="flex items-center gap-2 text-sm font-bold">
      <input type="checkbox" className="h-4 w-4" checked={settings[k]} onChange={(e) => set(k, e.target.checked)} />
      {label}
    </label>
  );
  const c = ui.auto;
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <section className="space-y-2 sm:col-span-2">
        <h3 className="font-black">Qualität <span className="text-xs font-bold text-slate-500">(aktiv: {ui.backend})</span></h3>
        <div className="flex flex-wrap gap-2">
          {(["low", "medium", "high", "ultra"] as Quality[]).map((q) => (
            <button key={q} className={`btn ${settings.quality === q ? "!bg-amber-300" : ""}`} onClick={() => onSettings({ ...settings, ...PRESETS[q], quality: q })}>
              {{ low: "Niedrig", medium: "Mittel", high: "Hoch", ultra: "Ultra (UHD)" }[q]}
            </button>
          ))}
        </div>
        {needsReload && (
          <div className="rounded-xl border-2 border-amber-500 bg-amber-100 p-2 text-sm font-bold">
            Einige Änderungen brauchen einen Neuaufbau der Welt. <button className="btn ml-2" onClick={onReload}>Jetzt anwenden</button>
          </div>
        )}
      </section>
      <section className="space-y-2">
        <h3 className="font-black">Effekte</h3>
        {toggle("Ambient Occlusion (GTAO)", "ao")}
        {toggle("Bloom (HDR-Leuchten)", "bloom")}
        {toggle("God Rays / Lichtschächte", "godrays")}
        {toggle("Screen Space Reflections (Pfützen)", "ssr")}
        {toggle("Globale Beleuchtung (SSGI)", "ssgi")}
        {toggle("Wasserspiegelungen", "reflections")}
        {toggle("Kantenglättung (SMAA)", "antialias")}
        {toggle("Parallax-Mapping", "parallax")}
        <label className="flex items-center justify-between text-sm font-bold">
          Tone Mapping
          <select className="rounded-lg border-2 border-[#1d1422] bg-white px-2 py-1" value={settings.toneMapping} onChange={(e) => set("toneMapping", e.target.value as Settings["toneMapping"])}>
            <option value="aces">ACES Filmic</option>
            <option value="agx">AgX</option>
            <option value="neutral">Neutral</option>
          </select>
        </label>
        {range("Belichtung", "exposure", 0.5, 1.8)}
      </section>
      <section className="space-y-2">
        <h3 className="font-black">Details</h3>
        {range("Renderauflösung", "renderScale", 0.5, 2)}
        {range("Vegetationsdichte", "vegetation", 0.25, 1.5)}
        {select("Geometrie", "terrainSegments", [[32, "Niedrig"], [48, "Mittel"], [64, "Hoch"], [80, "Ultra"]])}
        {select("Texturen", "textureSize", [[256, "256"], [512, "512"], [1024, "1K"], [2048, "2K (UHD)"]])}
        {select("Anisotrope Filterung", "anisotropy", [[1, "Aus"], [2, "2×"], [4, "4×"], [8, "8×"], [16, "16×"]])}
        {select("Schattenauflösung", "shadowSize", [[1024, "1024"], [2048, "2048"], [4096, "4096"]])}
        {select("Gras", "grassSide", [[1, "Aus"], [80, "Wenig"], [150, "Mittel"], [210, "Viel"], [300, "Sehr viel"]])}
        {toggle("Leistungsanzeige", "showStats")}
        {toggle("WebGL-2-Fallback erzwingen", "forceWebGL")}
      </section>
      <section className="space-y-2 sm:col-span-2">
        <h3 className="font-black">Wetter, Jahreszeit, Tageszeit</h3>
        <div className="flex flex-wrap items-center gap-2">
          <button className={`btn ${c.season ? "!bg-amber-300" : ""}`} onClick={() => game.setClimate({ autoSeason: !c.season })}>Auto</button>
          {SEASONS.map((s) => (
            <button key={s} className={`btn ${ui.season === s ? "!bg-emerald-300" : ""}`} onClick={() => game.setClimate({ season: s, autoSeason: false })}>{SEASON_NAMES[s]}</button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button className={`btn ${c.weather ? "!bg-amber-300" : ""}`} onClick={() => game.setClimate({ autoWeather: !c.weather })}>Auto</button>
          {(Object.keys(WEATHER_NAMES) as Weather[]).map((w) => (
            <button key={w} className={`btn ${ui.weather === w ? "!bg-sky-300" : ""}`} onClick={() => game.setClimate({ weather: w, autoWeather: false })}>{WEATHER_NAMES[w]}</button>
          ))}
        </div>
        <label className="flex items-center gap-3 text-sm font-bold">
          <button className={`btn ${c.time ? "!bg-amber-300" : ""}`} onClick={() => game.setClimate({ autoTime: !c.time })}>Auto</button>
          {String(Math.floor(ui.hour)).padStart(2, "0")}:{String(Math.floor((ui.hour % 1) * 60)).padStart(2, "0")} Uhr
          <input type="range" className="flex-1" min={0} max={23.9} step={0.1} value={ui.hour} onChange={(e) => game.setClimate({ hour: Number(e.target.value), autoTime: false })} />
        </label>
      </section>
    </div>
  );
}
