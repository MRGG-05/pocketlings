"use client";

import type { Game, Snapshot } from "@/game/Game";
import { SPECIES, species } from "@/game/data";
import { PRESETS, SEASONS, WEATHERS, type Quality, type Season, type Settings, type Weather } from "@/game/state";
import { PLACES, type PlaceId } from "@/game/world/terrain";
import { HpBar } from "./BattlePanel";
import { mapDataUrl, mapPercent, TypeBadge } from "./Hud";

export type Tab = "team" | "dex" | "karte" | "grafik";
const TABS: [Tab, string][] = [["team", "Team"], ["dex", "Pocketdex"], ["karte", "Karte"], ["grafik", "Einstellungen"]];

interface Props {
  tab: Tab;
  setTab: (t: Tab | null) => void;
  snap: Snapshot;
  settings: Settings;
  onSettings: (s: Settings) => void;
  game: Game;
  onReset: () => void;
}

export function Menu({ tab, setTab, snap, settings, onSettings, game, onReset }: Props) {
  const { save } = snap;
  return (
    <div className="absolute inset-0 grid place-items-center bg-slate-900/45 p-3" onClick={() => setTab(null)}>
      <div className="flex max-h-full w-full max-w-2xl flex-col rounded-3xl border-4 border-slate-900 bg-white" onClick={(e) => e.stopPropagation()}>
        <div className="flex flex-wrap items-center gap-2 border-b-4 border-slate-900 p-3">
          {TABS.map(([id, label]) => (
            <button key={id} onClick={() => setTab(id)} className={`rounded-full border-2 border-slate-900 px-3 py-1 text-sm font-bold ${tab === id ? "bg-amber-300" : "bg-white"}`}>
              {label}
            </button>
          ))}
          <button onClick={() => setTab(null)} aria-label="Schließen" className="ml-auto h-8 w-8 rounded-full border-2 border-slate-900 font-black">
            ✕
          </button>
        </div>
        <div className="overflow-auto p-4">
          {tab === "team" && (
            <>
              <p className="text-sm font-bold">
                🪙 {save.coins} · Kapseln {save.capsules} · Tränke {save.potions} {save.defeated.includes("arena") && "· 🏅 Azur-Abzeichen"}
              </p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {save.team.map((m, i) => (
                  <div key={i} className="rounded-2xl border-4 border-slate-900 p-3">
                    <p className="flex justify-between font-black">
                      <span>{species(m.species).name} Lv {m.level}</span>
                      <TypeBadge id={m.species} />
                    </p>
                    <HpBar mon={m} />
                    {i === 0 ? <span className="text-xs font-bold text-emerald-700">Anführer</span> : (
                      <button onClick={() => game.setLead(i)} className="text-xs font-bold underline">An die Spitze</button>
                    )}
                  </div>
                ))}
              </div>
              {save.box.length > 0 && (
                <>
                  <h3 className="mt-4 font-black">Box ({save.box.length})</h3>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {save.box.map((m, i) => (
                      <button key={i} onClick={() => game.swapBox(i)} className="rounded-full border-2 border-slate-900 px-3 py-1 text-xs font-bold">
                        {species(m.species).name} Lv {m.level} ↑
                      </button>
                    ))}
                  </div>
                </>
              )}
              <button onClick={onReset} className="mt-5 text-xs font-bold text-rose-600 underline">Spielstand zurücksetzen</button>
            </>
          )}

          {tab === "dex" && (
            <>
              <p className="text-sm font-bold">Gesehen {save.seen.length} · Gefangen {save.caught.length} / {SPECIES.length}</p>
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                {SPECIES.map((s) => {
                  const seen = save.seen.includes(s.id) || save.caught.includes(s.id);
                  const caught = save.caught.includes(s.id);
                  return (
                    <div key={s.id} className="rounded-2xl border-2 border-slate-900 p-2">
                      <span className="inline-block h-6 w-6 rounded-full border-2 border-slate-900 align-middle" style={{ background: seen ? s.look.body : "#cbd5e1" }} />
                      <span className="ml-2 font-black">#{String(s.id).padStart(2, "0")} {seen ? s.name : "???"}</span>
                      {seen && <div className="mt-1"><TypeBadge id={s.id} /> {caught && "✅"}</div>}
                      {caught && <p className="mt-1 text-xs text-slate-600">{s.text}</p>}
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {tab === "karte" && (
            <>
              <p className="text-sm">Besuchte Orte sind goldene Knöpfe. Ein Klick bringt dich sofort hin.</p>
              <div className="relative mx-auto mt-3 aspect-square w-full max-w-md overflow-hidden rounded-2xl border-4 border-slate-900">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={mapDataUrl()} alt="Karte der Insel" className="h-full w-full" />
                {(Object.keys(PLACES) as PlaceId[]).map((id) => {
                  const open = save.visited.includes(id);
                  return (
                    <button key={id} disabled={!open} onClick={() => { game.travel(id); setTab(null); }} className={`absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border-2 border-slate-900 px-2 text-[10px] font-black ${open ? "bg-amber-300" : "bg-white/80 text-slate-500"}`} style={{ left: mapPercent(PLACES[id].x), top: mapPercent(PLACES[id].z) }}>
                      {open ? PLACES[id].name : "?"}
                    </button>
                  );
                })}
                <span className="absolute -translate-x-1/2 -translate-y-1/2 text-rose-600 drop-shadow-[0_0_2px_white]" style={{ left: mapPercent(snap.pos.x), top: mapPercent(snap.pos.z) }}>●</span>
              </div>
            </>
          )}

          {tab === "grafik" && <Graphics snap={snap} settings={settings} onSettings={onSettings} game={game} />}
        </div>
      </div>
    </div>
  );
}

const TOGGLES: [keyof Settings, string][] = [
  ["shadows", "Dynamische Schatten"], ["ao", "Ambient Occlusion (GTAO)"], ["ssr", "Spiegelungen (SSR)"], ["bloom", "Bloom"],
  ["godrays", "Lichtstrahlen (God Rays)"], ["outlines", "Anime-Konturen"], ["dof", "Tiefenunschärfe"], ["parallax", "Parallax-Texturen"],
];

function Graphics({ snap, settings, onSettings, game }: Pick<Props, "snap" | "settings" | "onSettings" | "game">) {
  const select = "w-full rounded-xl border-2 border-slate-900 bg-white px-2 py-1 text-sm font-semibold";
  const slider = (key: "renderScale" | "vegetation", label: string, min: number, max: number) => (
    <label className="text-sm font-bold">
      {label}: {Math.round(settings[key] * 100)} %
      <input type="range" min={min} max={max} step={0.05} defaultValue={settings[key]} key={settings[key]} onPointerUp={(e) => onSettings({ ...settings, [key]: Number(e.currentTarget.value) })} onKeyUp={(e) => onSettings({ ...settings, [key]: Number(e.currentTarget.value) })} className="w-full" />
    </label>
  );
  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-3 gap-2">
        <label className="text-sm font-bold">
          Jahreszeit
          <select className={select} defaultValue="" onChange={(e) => game.setEnvironment({ season: e.target.value as Season | "auto" })}>
            <option value="" disabled>{snap.season}</option>
            <option value="auto">Automatisch</option>
            {SEASONS.map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label className="text-sm font-bold">
          Wetter
          <select className={select} defaultValue="" onChange={(e) => game.setEnvironment({ weather: e.target.value as Weather | "auto" })}>
            <option value="" disabled>{snap.weather}</option>
            <option value="auto">Automatisch</option>
            {WEATHERS.map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label className="text-sm font-bold">
          Tageszeit
          <select className={select} defaultValue="" onChange={(e) => game.setEnvironment({ time: e.target.value === "auto" ? "auto" : Number(e.target.value) })}>
            <option value="" disabled>{Math.floor(snap.time)} Uhr</option>
            <option value="auto">Automatisch</option>
            <option value="6.6">Morgen</option>
            <option value="12">Mittag</option>
            <option value="17.8">Abend</option>
            <option value="23">Nacht</option>
          </select>
        </label>
      </div>
      <label className="text-sm font-bold">
        Qualitätsstufe
        <select className={select} value={settings.quality} onChange={(e) => { const q = e.target.value as Quality; onSettings({ ...settings, ...PRESETS[q], quality: q }); }}>
          <option value="niedrig">Niedrig</option>
          <option value="mittel">Mittel</option>
          <option value="hoch">Hoch</option>
          <option value="ultra">Ultra</option>
        </select>
      </label>
      {slider("renderScale", "Auflösung", 0.4, 1.5)}
      {slider("vegetation", "Vegetationsdichte", 0.2, 1.5)}
      <label className="text-sm font-bold">
        Anisotrope Filterung
        <select className={select} value={settings.anisotropy} onChange={(e) => onSettings({ ...settings, anisotropy: Number(e.target.value) })}>
          {[1, 2, 4, 8, 16].map((n) => <option key={n} value={n}>{n}×</option>)}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-1">
        {TOGGLES.map(([key, label]) => (
          <label key={key} className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={Boolean(settings[key])} onChange={(e) => onSettings({ ...settings, [key]: e.target.checked })} />
            {label}
          </label>
        ))}
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={settings.forceWebGL} onChange={(e) => onSettings({ ...settings, forceWebGL: e.target.checked })} />
          WebGL2 erzwingen
        </label>
      </div>
      <p className="text-xs text-slate-500">Aktiver Renderer: {snap.backend}. Texturgröße ändert sich erst nach dem Neuladen.</p>
    </div>
  );
}
