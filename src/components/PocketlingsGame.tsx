"use client";

import { useEffect, useRef, useState } from "react";
import type { EngineHud, PocketlingsEngine } from "@/game/engine";
import {
  DEFAULT_SETTINGS,
  loadSettings,
  saveSettings,
  SEASON_LABELS,
  weatherLabel,
  type GraphicsSettings,
  type Season,
  type Weather,
} from "@/game/settings";
import ControlPanel from "@/components/ControlPanel";

export default function PocketlingsGame() {
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<PocketlingsEngine | null>(null);
  const [hud, setHud] = useState<EngineHud | null>(null);
  const [settings, setSettings] = useState<GraphicsSettings>(DEFAULT_SETTINGS);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let cancelled = false;

    (async () => {
      try {
        // Imported on the client only: three.js never runs during SSR.
        const { PocketlingsEngine: Engine } = await import("@/game/engine");
        if (cancelled) return;
        const initial = loadSettings();
        setSettings(initial);
        const created = new Engine(container, initial);
        engineRef.current = created;
        created.onHud = (next) => {
          if (!cancelled) setHud(next);
        };
        await created.init();
        if (cancelled) {
          created.dispose();
          engineRef.current = null;
          return;
        }
        created.start();
        setStatus("ready");
      } catch (error) {
        if (!cancelled) {
          setStatus("error");
          setMessage(error instanceof Error ? error.message : String(error));
        }
      }
    })();

    return () => {
      cancelled = true;
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  const changeSettings = (next: GraphicsSettings) => {
    setSettings(next);
    engineRef.current?.applySettings(next);
    saveSettings(next);
  };

  const seasonLabel = hud ? SEASON_LABELS[hud.season as Season] : "";
  const weatherText = hud ? weatherLabel(hud.weather as Weather, hud.season as Season) : "";

  return (
    <main className="fixed inset-0 overflow-hidden bg-sky-200">
      <div ref={containerRef} className="absolute inset-0" />

      <header className="pointer-events-none absolute left-0 right-0 top-0 flex items-start justify-between gap-3 p-4">
        <div className="rounded-2xl bg-white/90 px-4 py-2 shadow-lg ring-2 ring-slate-900/10">
          <p className="text-[11px] font-black uppercase tracking-[0.25em] text-emerald-600">Pocketlings</p>
          <p className="text-lg font-extrabold text-slate-900">{hud?.location ?? "Welt wird geladen…"}</p>
          {hud && (
            <p className="text-xs font-semibold text-slate-600">
              {hud.timeLabel} · {seasonLabel} · {weatherText}
            </p>
          )}
        </div>
        <div className="rounded-2xl bg-slate-900/85 px-3 py-2 text-xs font-semibold text-white shadow-lg">
          Renderer: {hud?.backend ?? "…"}
        </div>
      </header>

      <footer className="pointer-events-none absolute bottom-4 left-4 rounded-xl bg-white/85 px-3 py-2 text-xs font-semibold text-slate-800 shadow">
        WASD bewegen · Ziehen: Kamera drehen · Mausrad: Zoom
      </footer>

      {status === "ready" && (
        <ControlPanel
          hud={hud}
          settings={settings}
          onWeather={(w) => engineRef.current?.setWeather(w)}
          onSeason={(s) => engineRef.current?.setSeason(s)}
          onHour={(h) => engineRef.current?.setHour(h)}
          onSpeed={(s) => engineRef.current?.setTimeScale(s)}
          onSettings={changeSettings}
        />
      )}

      {status !== "ready" && (
        <div className="absolute inset-0 flex items-center justify-center bg-sky-200/80 backdrop-blur-sm">
          <div className="rounded-3xl bg-white px-8 py-6 text-center shadow-2xl ring-4 ring-emerald-400/40">
            {status === "loading" ? (
              <p className="text-xl font-extrabold text-slate-900">Pocketlings lädt…</p>
            ) : (
              <>
                <p className="text-xl font-extrabold text-rose-600">3D-Start fehlgeschlagen</p>
                <p className="mt-2 max-w-md text-sm text-slate-700">{message}</p>
              </>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
