"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Game, Snapshot } from "@/game/Game";
import { newSave, parseSave, type SaveData } from "@/game/rules";
import { defaultSettings, type Settings } from "@/game/state";
import { BattlePanel } from "./BattlePanel";
import { Menu, type Tab } from "./Menu";
import { Hud, MiniMap, Starter, TouchStick } from "./Hud";

const LS = { id: "pocketlings.id", save: "pocketlings.save", settings: "pocketlings.settings" };

function playerId() {
  let id = localStorage.getItem(LS.id);
  if (!id) {
    id = crypto.randomUUID?.() ?? "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (Number(c) ^ (Math.random() * 16 >> (Number(c) / 4))).toString(16));
    localStorage.setItem(LS.id, id);
  }
  return id;
}

async function loadSave(): Promise<SaveData | null> {
  const local = (() => {
    try {
      return parseSave(JSON.parse(localStorage.getItem(LS.save) ?? "null"));
    } catch {
      return null;
    }
  })();
  try {
    const res = await fetch(`/api/save?playerId=${playerId()}`, { cache: "no-store" });
    if (res.ok) return (await res.json()).save ?? local;
  } catch {
    /* offline: lokaler Stand */
  }
  return local;
}

function loadSettings(): Settings {
  const mobile = window.matchMedia("(pointer: coarse)").matches;
  const base = defaultSettings(mobile ? "mittel" : "hoch");
  try {
    return { ...base, ...JSON.parse(localStorage.getItem(LS.settings) ?? "{}") };
  } catch {
    return base;
  }
}

export default function GameApp() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const game = useRef<Game | null>(null);
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [load, setLoad] = useState({ p: 0, label: "Lade …" });
  const [error, setError] = useState<string | null>(null);
  const [menu, setMenu] = useState<Tab | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [syncError, setSyncError] = useState(false);
  const [session, setSession] = useState(0);

  const persist = useCallback((save: SaveData) => {
    localStorage.setItem(LS.save, JSON.stringify(save));
    fetch("/api/save", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ playerId: playerId(), save }), keepalive: true })
      .then((r) => setSyncError(!r.ok))
      .catch(() => setSyncError(true));
  }, []);

  useEffect(() => {
    let cancelled = false;
    let instance: Game | null = null;
    (async () => {
      const [{ Game }, save] = await Promise.all([import("@/game/Game"), loadSave()]);
      if (cancelled || !canvas.current) return;
      const s = loadSettings();
      setSettings(s);
      instance = new Game(canvas.current, s, save, setSnap, persist);
      game.current = instance;
      (window as unknown as { __pocket?: Game }).__pocket = instance;
      await instance.init((p, label) => !cancelled && setLoad({ p, label }));
    })().catch((e) => {
      console.error(e);
      if (!cancelled) setError(e instanceof Error ? e.message : String(e));
    });
    return () => {
      cancelled = true;
      instance?.dispose();
      game.current = null;
    };
  }, [persist, session]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLSelectElement) return;
      const map: Record<string, Tab> = { KeyM: "karte", KeyT: "team", KeyP: "dex", KeyG: "grafik" };
      if (e.code === "Escape") setMenu(null);
      else if (map[e.code]) setMenu((m) => (m === map[e.code] ? null : map[e.code]));
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  const changeSettings = (next: Settings) => {
    const restart = settings && next.forceWebGL !== settings.forceWebGL;
    localStorage.setItem(LS.settings, JSON.stringify(next));
    setSettings(next);
    if (restart) {
      setSnap(null);
      setLoad({ p: 0, label: "Neustart …" });
      setSession((n) => n + 1);
    } else game.current?.applySettings(next);
  };

  const reset = () => {
    if (!window.confirm("Wirklich neu anfangen? Dein Spielstand wird überschrieben.")) return;
    persist(newSave());
    setMenu(null);
    setSnap(null);
    setSession((n) => n + 1);
  };

  const g = game.current;
  return (
    <main className="fixed inset-0 select-none overflow-hidden bg-sky-300 text-slate-900">
      {/* Neuer Renderer braucht ein neues Canvas */}
      <canvas key={session} ref={canvas} className="h-full w-full touch-none" />

      {!snap && (
        <div className="absolute inset-0 grid place-items-center bg-gradient-to-b from-sky-400 via-sky-200 to-emerald-300 p-6">
          <div className="w-full max-w-md text-center">
            <h1 className="text-6xl font-black tracking-tight text-amber-300 [-webkit-text-stroke:3px_#1e3a8a] [paint-order:stroke_fill]">Pocketlings</h1>
            <p className="mt-2 font-bold text-blue-950">Dein gemütliches Abenteuer beginnt</p>
            {error ? (
              <p className="mt-6 rounded-2xl border-4 border-slate-900 bg-white p-4 text-sm">
                Die 3D-Grafik konnte nicht starten: {error}. Bitte nutze einen Browser mit WebGPU oder WebGL2.
              </p>
            ) : (
              <>
                <div className="mt-8 h-5 overflow-hidden rounded-full border-4 border-slate-900 bg-white">
                  <div className="h-full bg-amber-400 transition-[width]" style={{ width: `${load.p * 100}%` }} />
                </div>
                <p className="mt-2 text-sm font-semibold">{load.label}</p>
              </>
            )}
          </div>
        </div>
      )}

      {snap && g && (
        <>
          <Hud snap={snap} syncError={syncError} onMenu={setMenu} onInteract={() => g.interact()} />
          {!snap.battle && !snap.needStarter && <MiniMap snap={snap} onOpen={() => setMenu("karte")} />}
          {!snap.battle && !snap.needStarter && !snap.dialog && <TouchStick onMove={(x, y) => (g.stick = { x, y })} />}
          {snap.needStarter && <Starter onPick={(id) => g.pickStarter(id)} />}
          {snap.battle && <BattlePanel snap={snap} view={snap.battle} onAction={(a) => g.battleAction(a)} />}
          {snap.dialog && (
            <div className="absolute inset-x-3 bottom-4 mx-auto max-w-xl rounded-3xl border-4 border-slate-900 bg-white p-4 shadow-xl">
              <p className="text-sm font-black text-rose-600">{snap.dialog.title}</p>
              <p className="mt-1 font-medium">{snap.dialog.text}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {snap.dialog.options.map((o) => (
                  <button key={o.id} onClick={() => g.choose(o.id)} className="rounded-full border-2 border-slate-900 bg-amber-300 px-4 py-1.5 text-sm font-bold hover:bg-amber-200">
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          {menu && settings && !snap.battle && (
            <Menu tab={menu} setTab={setMenu} snap={snap} settings={settings} onSettings={changeSettings} game={g} onReset={reset} />
          )}
        </>
      )}
    </main>
  );
}
