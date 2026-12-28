"use client";

import { useEffect, useRef, useState } from "react";
import type { Snapshot } from "@/game/Game";
import { species, STARTERS, TYPE_COLOR } from "@/game/data";
import { heightAt, PLACES, roadDist, splatAt, WORLD_HALF } from "@/game/world/terrain";
import type { Tab } from "./Menu";

export const TypeBadge = ({ id }: { id: number }) => (
  <span className="rounded-full border-2 border-slate-900 px-2 py-0.5 text-[11px] font-black text-white" style={{ background: TYPE_COLOR[species(id).type] }}>
    {species(id).type}
  </span>
);

const WEATHER_ICON = { sonnig: "☀️", bewölkt: "⛅", regen: "🌧️" };

export function Hud({ snap, syncError, onMenu, onInteract }: { snap: Snapshot; syncError: boolean; onMenu: (t: Tab) => void; onInteract: () => void }) {
  const h = Math.floor(snap.time);
  const m = Math.floor((snap.time % 1) * 6) * 10;
  const weather = snap.season === "Winter" && snap.weather === "regen" ? "❄️ Schnee" : `${WEATHER_ICON[snap.weather]} ${snap.weather === "regen" ? "Regen" : snap.weather}`;
  return (
    <>
      <div className="absolute left-3 top-3 rounded-2xl border-4 border-slate-900 bg-white/90 px-3 py-2 shadow-lg">
        <p className="text-base font-black leading-tight">{snap.place}</p>
        <p className="text-xs font-semibold text-slate-600">
          {snap.season} · {weather} · {String(h).padStart(2, "0")}:{String(m).padStart(2, "0")}
        </p>
        <p className="text-[10px] text-slate-500">
          {snap.backend} · {snap.fps} FPS{syncError ? " · nur lokal gespeichert" : ""}
        </p>
      </div>
      {!snap.battle && !snap.needStarter && (
        <div className="absolute right-3 top-[5.5rem] flex gap-2 sm:top-3">
          {([["team", "🐾", "Team (T)"], ["dex", "📖", "Pocketdex (P)"], ["karte", "🗺️", "Karte (M)"], ["grafik", "⚙️", "Einstellungen (G)"]] as const).map(([tab, icon, label]) => (
            <button key={tab} title={label} aria-label={label} onClick={() => onMenu(tab)} className="grid h-11 w-11 place-items-center rounded-2xl border-4 border-slate-900 bg-white text-lg shadow-lg hover:bg-amber-200">
              {icon}
            </button>
          ))}
        </div>
      )}
      {snap.prompt && (
        <button onClick={onInteract} className="absolute bottom-28 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border-4 border-slate-900 bg-amber-300 px-5 py-2 font-black shadow-lg">
          {snap.prompt}
        </button>
      )}
      {!snap.battle && !snap.needStarter && !snap.dialog && !snap.prompt && (
        <p className="pointer-events-none absolute bottom-3 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-full bg-slate-900/60 px-4 py-1 text-xs font-semibold text-white sm:block">
          WASD laufen · Shift rennen · Maus ziehen: Kamera · Rad: Zoom · E sprechen
        </p>
      )}
    </>
  );
}

export function Starter({ onPick }: { onPick: (id: number) => void }) {
  return (
    <div className="absolute inset-0 grid place-items-center overflow-auto bg-slate-900/45 p-4">
      <div className="w-full max-w-2xl rounded-3xl border-4 border-slate-900 bg-white p-5">
        <h2 className="text-2xl font-black">Wähle deinen Partner</h2>
        <p className="text-sm text-slate-600">Professorin Linde hat drei junge Pocketlings für dich.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {STARTERS.map((id) => (
            <button key={id} onClick={() => onPick(id)} className="rounded-2xl border-4 border-slate-900 p-3 text-left transition hover:-translate-y-1" style={{ background: `${TYPE_COLOR[species(id).type]}22` }}>
              <span className="block h-16 w-16 rounded-full border-4 border-slate-900" style={{ background: species(id).look.body }} />
              <span className="mt-2 block text-lg font-black">{species(id).name}</span>
              <TypeBadge id={id} />
              <span className="mt-2 block text-xs">{species(id).text}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

let mapImage: string | null = null;
export function mapDataUrl() {
  if (mapImage) return mapImage;
  const size = 220;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const x = (i / size - 0.5) * WORLD_HALF * 2;
      const z = (j / size - 0.5) * WORLD_HALF * 2;
      const h = heightAt(x, z);
      const s = splatAt(x, z, h, 0);
      let col = [86, 176, 72];
      if (s.sand > 0.5) col = s.desert > 0.5 ? [224, 150, 70] : [240, 214, 140];
      if (s.rock > 0.5) col = [150, 140, 135];
      if (s.snow > 0.5) col = [245, 248, 255];
      if (s.ash > 0.5) col = [90, 60, 60];
      if (roadDist(x, z) < 3.5) col = [190, 150, 100];
      const shade = 0.85 + Math.max(-0.25, Math.min(0.3, (h - heightAt(x - 4, z - 4)) * 0.05));
      if (h < 0) col = [50, 130, 215];
      img.data.set([col[0] * (h < 0 ? 1 : shade), col[1] * (h < 0 ? 1 : shade), col[2] * (h < 0 ? 1 : shade), 255], (j * size + i) * 4);
    }
  ctx.putImageData(img, 0, 0);
  return (mapImage = c.toDataURL());
}

export const mapPercent = (v: number) => `${(v / (WORLD_HALF * 2) + 0.5) * 100}%`;

export function MiniMap({ snap, onOpen }: { snap: Snapshot; onOpen: () => void }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setUrl(mapDataUrl()), 300);
    return () => clearTimeout(t);
  }, []);
  return (
    <button onClick={onOpen} aria-label="Karte öffnen" className="absolute right-3 top-36 h-28 w-28 sm:top-16 overflow-hidden rounded-full border-4 border-slate-900 bg-sky-500 shadow-lg sm:h-36 sm:w-36">
      {url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="h-full w-full" />
      )}
      <span className="absolute -translate-x-1/2 -translate-y-1/2 text-lg leading-none text-rose-600 drop-shadow-[0_0_2px_white]" style={{ left: mapPercent(snap.pos.x), top: mapPercent(snap.pos.z), rotate: `${Math.PI - snap.pos.heading}rad` }}>
        ▲
      </span>
      <span className="sr-only">{PLACES.dorf.name}</span>
    </button>
  );
}

export function TouchStick({ onMove }: { onMove: (x: number, y: number) => void }) {
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const active = useRef(false);
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!active.current) return;
    const r = e.currentTarget.getBoundingClientRect();
    let x = (e.clientX - r.left - r.width / 2) / (r.width / 2);
    let y = (e.clientY - r.top - r.height / 2) / (r.height / 2);
    const len = Math.max(1, Math.hypot(x, y));
    x /= len;
    y /= len;
    setKnob({ x, y });
    onMove(x, y);
  };
  const stop = () => {
    active.current = false;
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };
  return (
    <div
      className="absolute bottom-6 left-6 h-32 w-32 touch-none rounded-full border-4 border-white/80 bg-slate-900/30 [@media(pointer:fine)]:hidden"
      onPointerDown={(e) => {
        active.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={move}
      onPointerUp={stop}
      onPointerCancel={stop}
    >
      <span className="absolute left-1/2 top-1/2 h-14 w-14 rounded-full border-4 border-slate-900 bg-white" style={{ transform: `translate(calc(-50% + ${knob.x * 40}px), calc(-50% + ${knob.y * 40}px))` }} />
    </div>
  );
}
