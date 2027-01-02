"use client";

import { useEffect, useRef, useState } from "react";
import { useUI } from "@/game/core/store";
import { LOCATIONS, HALF, WORLD_SIZE } from "@/game/world/layout";
import type { Season, WeatherId } from "@/game/types";
import { HpBar, Portrait, useEngine } from "./common";

export const WEATHER_ICON: Record<WeatherId, string> = { sunny: "☀️", partly: "⛅", cloudy: "☁️", rain: "🌧️", storm: "⛈️", fog: "🌫️" };
export const WEATHER_LABEL: Record<WeatherId, string> = { sunny: "Sonnig", partly: "Heiter", cloudy: "Bewölkt", rain: "Regen", storm: "Gewitter", fog: "Neblig" };
export const SEASON_ICON: Record<Season, string> = { spring: "🌸", summer: "🌻", autumn: "🍁", winter: "❄️" };
export const SEASON_LABEL: Record<Season, string> = { spring: "Frühling", summer: "Sommer", autumn: "Herbst", winter: "Winter" };

function Minimap() {
  const engine = useEngine();
  const ref = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    let raf = 0;
    let last = 0;
    const draw = (time: number) => {
      raf = requestAnimationFrame(draw);
      if (time - last < 80) return;
      last = time;
      const canvas = ref.current;
      if (!canvas || !engine) return;
      const state = engine.getMapState();
      if (!imageRef.current && state.image) {
        const img = new Image();
        img.src = state.image;
        imageRef.current = img;
      }
      const img = imageRef.current;
      const ctx = canvas.getContext("2d");
      if (!ctx || !img || !img.complete) return;
      const size = canvas.width;
      const range = 190;
      const scale = size / range;
      const px = (x: number) => (x - state.x) * scale + size / 2;
      const pz = (z: number) => (z - state.z) * scale + size / 2;
      ctx.clearRect(0, 0, size, size);
      ctx.save();
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = "#4aa7d8";
      ctx.fillRect(0, 0, size, size);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, px(-HALF), pz(-HALF), WORLD_SIZE * scale, WORLD_SIZE * scale);
      const dot = (x: number, z: number, color: string, r: number) => {
        ctx.beginPath();
        ctx.arc(px(x), pz(z), r, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#fff";
        ctx.stroke();
      };
      for (const w of state.wild) dot(w.x, w.z, w.legendary ? "#f59e0b" : w.caught ? "#64748b" : "#16a34a", w.legendary ? 9 : 5);
      const colors: Record<string, string> = { professor: "#eab308", healer: "#ec4899", shop: "#2563eb", trainer: "#ef4444", shrine: "#f97316" };
      for (const n of state.npcs) dot(n.x, n.z, colors[n.role] ?? "#fff", 7);
      // View cone and player arrow.
      ctx.translate(size / 2, size / 2);
      ctx.rotate(Math.PI - state.yaw);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, size * 0.3, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55);
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.fill();
      ctx.rotate(state.yaw - state.heading);
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.lineTo(9, 10);
      ctx.lineTo(0, 5);
      ctx.lineTo(-9, 10);
      ctx.closePath();
      ctx.fillStyle = "#e11d48";
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fill();
      ctx.restore();
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [engine]);

  return (
    <button
      type="button"
      className="pointer-events-auto relative rounded-full border-4 border-white bg-sky-500 shadow-[0_0_0_3px_#1e1b4b,0_10px_24px_rgba(0,0,0,0.35)]"
      onClick={() => engine?.openMenu("map")}
      aria-label="Karte öffnen"
    >
      <canvas ref={ref} width={300} height={300} className="h-[clamp(104px,16vw,170px)] w-[clamp(104px,16vw,170px)] rounded-full" />
      <span className="absolute -top-2 left-1/2 -translate-x-1/2 rounded-full bg-indigo-950 px-2 text-[11px] font-black text-white">N</span>
    </button>
  );
}

export function Toasts() {
  const toasts = useUI((s) => s.toasts);
  return (
    <div className="pointer-events-none absolute left-1/2 top-3 z-40 flex w-[min(440px,92vw)] -translate-x-1/2 flex-col items-center gap-2" aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pop-in rounded-2xl border-[3px] border-indigo-950 px-4 py-2 text-center text-sm font-extrabold shadow-lg ${
            t.tone === "good" ? "bg-amber-300 text-indigo-950" : t.tone === "warn" ? "bg-rose-500 text-white" : "bg-white text-indigo-950"
          }`}
        >
          {t.text}
        </div>
      ))}
    </div>
  );
}

export function Hud() {
  const engine = useEngine();
  const hud = useUI((s) => s.hud);
  const team = useUI((s) => s.team);
  const money = useUI((s) => s.money);
  const showFps = useUI((s) => s.settings?.graphics.showFps);
  const backend = useUI((s) => s.backend);
  const [hints, setHints] = useState(true);
  useEffect(() => {
    const id = setTimeout(() => setHints(false), 25000);
    return () => clearTimeout(id);
  }, []);

  return (
    <div className="pointer-events-none absolute inset-0 z-10">
      <div className="absolute left-3 top-3 flex max-w-[58vw] flex-col gap-2">
        <div className="hud-card">
          <p className="font-display text-lg font-bold leading-tight text-indigo-950">{hud.location}</p>
          <p className="text-xs font-extrabold text-slate-600">
            {SEASON_ICON[hud.season]} {SEASON_LABEL[hud.season]} · {WEATHER_ICON[hud.weather]} {WEATHER_LABEL[hud.weather]} · Tag {hud.day}, {hud.clock}
          </p>
        </div>
        {hud.quest && (
          <div className="hud-card !bg-amber-100/95 text-xs font-extrabold text-indigo-950 max-sm:hidden">
            <span className="mr-1">🎯</span>
            {hud.quest}
          </div>
        )}
        {showFps && (
          <div className="rounded-lg bg-slate-900/75 px-2 py-1 font-mono text-[11px] text-emerald-300">
            {hud.fps} FPS · {backend} · {hud.drawCalls} Draws · {(hud.triangles / 1000).toFixed(0)}k Dreiecke
          </div>
        )}
      </div>

      <div className="absolute right-3 top-3 flex flex-col items-end gap-2">
        <Minimap />
        <div className="flex gap-2">
          <span className="hud-card !py-1 text-xs font-black text-indigo-950">💰 {money.toLocaleString("de-DE")} ¥</span>
          <button type="button" className="btn btn-small pointer-events-auto" aria-label="Spiel speichern" title="Spiel speichern" onClick={() => void engine?.saveGame(true)}>
            💾
          </button>
          <button type="button" className="btn btn-small pointer-events-auto" onClick={() => engine?.openMenu("team")}>
            ☰ Menü
          </button>
        </div>
      </div>

      <div className="absolute bottom-3 left-3 flex flex-col gap-1.5 max-sm:bottom-auto max-sm:top-24">
        {team.map((c) => (
          <button key={c.uid} type="button" className="hud-card pointer-events-auto flex items-center gap-2 !p-1.5 !pr-3 text-left max-sm:!pr-1.5" onClick={() => engine?.openMenu("team")}>
            <Portrait species={c.species} shiny={c.shiny} size={40} />
            <div className="w-28 max-sm:hidden">
              <p className="flex justify-between text-xs font-black text-indigo-950">
                <span className="truncate">{c.name}</span>
                <span>Lv.{c.level}</span>
              </p>
              <HpBar hp={c.hp} maxHp={c.maxHp} />
            </div>
          </button>
        ))}
      </div>

      {hud.prompt && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2">
          <button type="button" className="btn btn-primary pointer-events-auto whitespace-nowrap pop-in" onClick={() => engine?.interact()}>
            <kbd className="kbd">E</kbd> {hud.prompt}
          </button>
        </div>
      )}

      {hints && (
        <div className="absolute bottom-3 right-3 hud-card text-right text-[11px] font-extrabold leading-5 text-indigo-950 max-md:hidden">
          <p>WASD / Pfeile: Laufen · Klick auf den Boden: hinlaufen · Shift: Rennen</p>
          <p>Leertaste: Springen · Maus ziehen: Kamera · Mausrad: Zoom · E: Interagieren</p>
          <p>T: Team · I: Beutel · P: Pokemundex · M: Karte · G: Grafik</p>
        </div>
      )}
    </div>
  );
}

export function locationById(id: string) {
  return LOCATIONS.find((l) => l.id === id);
}
