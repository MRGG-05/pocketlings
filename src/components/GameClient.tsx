"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Game, UiState } from "@/game/Game";
import { isSaveData, type SaveData } from "@/game/save";
import { loadSettings, storeSettings, type Settings } from "@/game/settings";
import { NPCS, PRICES } from "@/game/data/npcs";
import { SPECIES, speciesById, STARTERS } from "@/game/data/species";
import { PLACES } from "@/game/world/map";
import { SEASON_NAMES, WEATHER_NAMES } from "@/game/world/weather";
import Battle from "./Battle";
import Menus, { paintMap, type MenuName } from "./Menus";
import { HpBar, Orb, TypeBadge } from "./ui";

function slotId() {
  let id = localStorage.getItem("pocketlings.slot");
  if (!id) {
    // randomUUID gibt es nur in sicheren Kontexten
    id = "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16));
    localStorage.setItem("pocketlings.slot", id);
  }
  return id;
}

async function loadSave(): Promise<SaveData | null> {
  try {
    const res = await fetch(`/api/save?slot=${slotId()}`, { cache: "no-store" });
    if (res.ok) {
      const { data } = await res.json();
      if (isSaveData(data)) return data;
    }
  } catch {
    /* offline: lokale Kopie nutzen */
  }
  try {
    const local = JSON.parse(localStorage.getItem("pocketlings.save") ?? "null");
    return isSaveData(local) ? local : null;
  } catch {
    return null;
  }
}

function storeSave(data: SaveData) {
  localStorage.setItem("pocketlings.save", JSON.stringify(data));
  fetch("/api/save", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ slot: slotId(), data }), keepalive: true }).catch(() => {});
}

export default function GameClient() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const miniRef = useRef<HTMLCanvasElement>(null);
  const [game, setGame] = useState<Game | null>(null);
  const [ui, setUi] = useState<UiState | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [menu, setMenu] = useState<MenuName | null>(null);
  const [error, setError] = useState("");
  const [generation, setGeneration] = useState(0);

  useEffect(() => {
    let instance: Game | null = null;
    let cancelled = false;
    (async () => {
      const { Game } = await import("@/game/Game");
      const s = loadSettings();
      const query = new URLSearchParams(location.search);
      if (query.has("webgl")) s.forceWebGL = true;
      if (query.has("quality")) {
        const { PRESETS } = await import("@/game/settings");
        const q = query.get("quality") as Settings["quality"];
        if (PRESETS[q]) Object.assign(s, PRESETS[q], { quality: q });
      }
      const save = await loadSave();
      if (cancelled || !canvasRef.current) return;
      setSettings(s);
      instance = new Game(canvasRef.current, s, setUi, storeSave);
      await instance.init(save);
      if (cancelled) return;
      if (query.has("autostart")) instance.debug(query);
      setGame(instance);
    })().catch((e: Error) => {
      if (!cancelled) {
        console.error(e);
        setError(e.message || "Unbekannter Fehler");
      }
    });
    return () => {
      cancelled = true;
      instance?.dispose();
      setGame(null);
    };
  }, [generation]);

  // Autosave
  useEffect(() => {
    if (!game) return;
    const id = setInterval(() => game.state.phase === "play" && !game.state.battle && game.save(true), 30_000);
    return () => clearInterval(id);
  }, [game]);

  const openMenu = useCallback((m: MenuName | null) => {
    setMenu(m);
    game?.setPaused(m !== null);
  }, [game]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!ui || ui.phase !== "play" || ui.battle) return;
      const map: Record<string, MenuName> = { Tab: "team", KeyT: "team", KeyP: "dex", KeyM: "map", KeyO: "settings" };
      if (e.code === "Escape") openMenu(menu ? null : "settings");
      else if (map[e.code]) {
        e.preventDefault();
        openMenu(menu === map[e.code] ? null : map[e.code]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ui, menu, openMenu]);

  useEffect(() => {
    if (game && ui?.phase === "play" && miniRef.current) paintMap(miniRef.current, game, ui, 176, 4);
  }, [game, ui]);

  const changeSettings = (s: Settings) => {
    setSettings(s);
    storeSettings(s);
    game?.applySettings(s);
  };

  const reload = () => {
    game?.save(true);
    setMenu(null);
    // Neue Seite = sauberer GPU-Kontext
    setTimeout(() => location.reload(), 300);
  };

  // Touch-Joystick
  const stick = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!game || !e.buttons) return;
    const r = e.currentTarget.getBoundingClientRect();
    const clamp = (v: number) => Math.max(-1, Math.min(1, v * 2 - 1));
    game.setJoystick(clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height));
  };
  const release = () => game?.setJoystick(0, 0);

  const loading = !game || !ui || ui.phase === "loading";

  return (
    <main className="relative h-dvh w-screen overflow-hidden">
      <canvas key={generation} ref={canvasRef} className="h-full w-full" aria-label="Pocketlings Spielwelt" />

      {loading && (
        <div className="absolute inset-0 grid place-items-center bg-gradient-to-b from-sky-400 to-emerald-300 p-4">
          <div className="panel max-w-md p-8 text-center">
            <h1 className="text-4xl font-black text-rose-500">Pocketlings</h1>
            {error ? (
              <>
                <p className="mt-3 font-bold">Das Spiel konnte nicht starten. Es braucht WebGPU oder WebGL 2.</p>
                <p className="mt-2 text-xs text-slate-500">{error}</p>
                <button className="btn mt-3" onClick={() => { setError(""); setGeneration((g) => g + 1); }}>Erneut versuchen</button>
              </>
            ) : (
              <>
                <div className="mx-auto mt-5 h-10 w-10 animate-spin rounded-full border-4 border-rose-400 border-t-transparent" />
                <p className="mt-3 font-bold">{ui?.loading ?? "Lade …"}</p>
              </>
            )}
          </div>
        </div>
      )}

      {game && ui?.phase === "title" && (
        <div className="absolute inset-0 flex flex-col items-center justify-between p-6">
          <div className="mt-6 text-center">
            <h1 className="text-6xl font-black tracking-tight text-[#ffd23f] sm:text-8xl" style={{ WebkitTextStroke: "3px #1d1422", textShadow: "0 7px 0 #1d1422" }}>Pocketlings</h1>
            <p className="panel mx-auto mt-4 inline-block px-4 py-1 font-black">Die Kirschblüteninsel</p>
          </div>
          <div className="mb-8 flex flex-col gap-3">
            {ui.hasSave && <button className="btn !bg-amber-300 !px-10 !text-xl" onClick={() => game.continueGame()}>Weiterspielen</button>}
            <button className="btn !px-10 !text-xl" onClick={() => (!ui.hasSave || confirm("Alten Spielstand überschreiben?")) && game.newGame()}>Neues Abenteuer</button>
            <p className="rounded-full bg-black/50 px-3 py-1 text-center text-xs font-bold text-white">Grafik: {ui.backend}</p>
          </div>
        </div>
      )}

      {game && ui?.phase === "starter" && (
        <div className="absolute inset-0 grid place-items-center overflow-y-auto bg-[#10203a]/40 p-4">
          <div className="text-center">
            <h2 className="panel inline-block px-5 py-2 text-2xl font-black">Wähle deinen ersten Pocketling</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              {STARTERS.map((id) => {
                const s = speciesById(id);
                return (
                  <button key={id} className="btn flex w-56 flex-col items-center gap-2 !p-5" onClick={() => game.chooseStarter(id)}>
                    <Orb species={id} size={84} />
                    <span className="text-xl">{s.name}</span>
                    <TypeBadge type={s.type} />
                    <span className="text-xs font-bold text-slate-600">{s.info}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {game && ui?.phase === "play" && !ui.battle && (
        <>
          <div className="panel pointer-events-none absolute left-3 top-3 px-3 py-2">
            <div className="font-black">{ui.area}</div>
            <div className="text-xs font-bold text-slate-600">
              {SEASON_NAMES[ui.season]} · {ui.season === "winter" && ui.weather === "rain" ? "Schneefall" : WEATHER_NAMES[ui.weather]} · {String(Math.floor(ui.hour)).padStart(2, "0")}:00 Uhr
            </div>
          </div>
          <div className="pointer-events-none absolute left-3 top-20 flex w-40 flex-col gap-1">
            {ui.team.map((m, i) => (
              <div key={i} className="flex items-center gap-2 rounded-xl border-2 border-[#1d1422] bg-white/90 p-1">
                <Orb species={m.species} size={28} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-black">{speciesById(m.species).name} <span className="text-slate-500">{m.level}</span></div>
                  <HpBar m={m} />
                </div>
              </div>
            ))}
            <div className="mt-1 rounded-xl bg-black/45 px-2 py-1 text-[11px] font-bold leading-5 text-white">
              <div>Pocket-Dex {ui.caught.length}/{SPECIES.length}</div>
              <div>Trainer {ui.beaten.length}/{NPCS.filter((n) => n.role === "trainer").length}</div>
              <div>Orte {ui.visited.length}/{PLACES.length}</div>
            </div>
          </div>
          <div className="absolute right-3 top-3 flex flex-col items-end gap-2">
            <button aria-label="Karte öffnen" className="cursor-pointer overflow-hidden rounded-full border-[4px] border-[#1d1422] shadow-lg" onClick={() => openMenu("map")}>
              <canvas ref={miniRef} width={176} height={176} className="h-28 w-28 sm:h-44 sm:w-44" />
            </button>
            <div className="flex flex-wrap justify-end gap-2">
              <button className="btn" onClick={() => openMenu("team")}>Team <kbd className="text-[10px] text-slate-500">T</kbd></button>
              <button className="btn" onClick={() => openMenu("dex")}>Dex <kbd className="text-[10px] text-slate-500">P</kbd></button>
              <button className="btn" onClick={() => openMenu("settings")}>⚙ <span className="sr-only">Einstellungen</span></button>
              <button className="btn" onClick={() => game.save()}>Speichern</button>
            </div>
          </div>
          {ui.prompt && <button className="btn absolute bottom-24 left-1/2 -translate-x-1/2 !bg-amber-200" onClick={() => game.interact()}>{ui.prompt}</button>}
          {ui.dialog && (
            <div className="panel absolute inset-x-3 bottom-3 mx-auto max-w-2xl p-4">
              <div className="font-black text-rose-500">{ui.dialog.name}</div>
              <p className="my-2 font-bold">{ui.dialog.text}</p>
              {ui.dialog.shop && (
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <button className="btn" onClick={() => game.buy("capsule")}>Fangkapsel · {PRICES.capsule}</button>
                  <button className="btn" onClick={() => game.buy("potion")}>Heiltrank · {PRICES.potion}</button>
                  <span className="text-sm font-black">Münzen: {ui.coins} · Kapseln: {ui.items.capsule} · Tränke: {ui.items.potion}</span>
                </div>
              )}
              <button className="btn !bg-amber-300" onClick={() => game.closeDialog()}>Weiter (E)</button>
            </div>
          )}
          <div
            className="absolute bottom-6 left-6 hidden h-32 w-32 rounded-full border-4 border-white/80 bg-black/25 pointer-coarse:block"
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); stick(e); }}
            onPointerMove={stick}
            onPointerUp={release}
            onPointerCancel={release}
            aria-label="Bewegungs-Joystick"
          />
          {!ui.dialog && (
            <p className="pointer-events-none absolute bottom-2 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-full bg-black/45 px-3 py-1 text-xs font-bold text-white md:block">
              WASD laufen · Shift rennen · Maus ziehen = Kamera · Mausrad = Zoom · E sprechen · M Karte
            </p>
          )}
        </>
      )}

      {game && ui?.battle && <Battle game={game} ui={ui} />}

      {ui?.toast && <div className="panel pointer-events-none absolute left-1/2 top-24 z-10 -translate-x-1/2 px-4 py-2 text-center text-sm font-black">{ui.toast}</div>}
      {settings?.showStats && ui && (
        <div className="pointer-events-none absolute bottom-2 right-2 rounded bg-black/60 px-2 py-1 font-mono text-xs text-white">
          {ui.backend} · {ui.fps} FPS · {(ui.triangles / 1e6).toFixed(2)} M Dreiecke
        </div>
      )}
      {game && ui && settings && menu && (
        <Menus menu={menu} game={game} ui={ui} settings={settings} onSettings={changeSettings} onReload={reload} onClose={() => openMenu(null)} />
      )}
    </main>
  );
}
