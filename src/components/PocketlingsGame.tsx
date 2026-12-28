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
import {
  healParty,
  makePocketling,
  MAX_PARTY,
  startBattle,
  step,
  type BattleAction,
  type BattleState,
  type Inventory,
  type Pocketling,
} from "@/game/battle";
import { ENCOUNTERS } from "@/game/species";
import ControlPanel from "@/components/ControlPanel";
import BattleOverlay, { Sprite } from "@/components/BattleOverlay";

const VILLAGE = { x: 6, z: 24 };

function starterParty(): Pocketling[] {
  return [makePocketling("sprig", 5, "Sprig"), makePocketling("puddlin", 4, "Puddlin")];
}

export default function PocketlingsGame() {
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<PocketlingsEngine | null>(null);
  const [hud, setHud] = useState<EngineHud | null>(null);
  const [settings, setSettings] = useState<GraphicsSettings>(DEFAULT_SETTINGS);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [message, setMessage] = useState("");
  const [party, setParty] = useState<Pocketling[]>(starterParty);
  const [box, setBox] = useState<Pocketling[]>([]);
  const [inventory, setInventory] = useState<Inventory>({ pocketBalls: 12, superBalls: 3, potions: 5 });
  const [battle, setBattle] = useState<BattleState | null>(null);
  const [showTeam, setShowTeam] = useState(false);
  const [notice, setNotice] = useState("");
  const partyRef = useRef(party);

  useEffect(() => {
    partyRef.current = party;
  }, [party]);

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
        created.onEncounter = ({ biome }) => {
          if (cancelled) return;
          const pool = ENCOUNTERS[biome] ?? ENCOUNTERS.meadow;
          const id = pool[Math.floor(Math.random() * pool.length)];
          const level = 3 + Math.floor(Math.random() * 5);
          setBattle(startBattle(partyRef.current, makePocketling(id, level)));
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

  const onBattleAction = (action: BattleAction) => {
    if (!battle) return;
    if (action.kind === "ball") {
      const key = action.item === "super" ? "superBalls" : "pocketBalls";
      setInventory((inv) => ({ ...inv, [key]: Math.max(0, inv[key] - 1) }));
    }
    if (action.kind === "potion") {
      setInventory((inv) => ({ ...inv, potions: Math.max(0, inv.potions - 1) }));
    }
    setBattle(step(battle, action));
  };

  const finishBattle = () => {
    if (!battle) return;
    let nextParty = battle.party;
    if (battle.result === "lost") {
      nextParty = healParty(nextParty);
      engineRef.current?.teleport(VILLAGE.x, VILLAGE.z);
      setNotice("Dein Team wurde in Brightmeadow geheilt.");
    }
    if (battle.result === "caught" && battle.caught) {
      const caught = battle.caught;
      if (nextParty.length < MAX_PARTY) {
        nextParty = [...nextParty, caught];
        setNotice(`${caught.name} ist deinem Team beigetreten.`);
      } else {
        setBox((b) => [...b, caught]);
        setNotice(`${caught.name} wurde in der Box abgelegt.`);
      }
    }
    setParty(nextParty);
    setBattle(null);
    engineRef.current?.setPaused(false);
  };

  const healNow = () => {
    setParty((p) => healParty(p));
    setNotice("Dein Team ist wieder fit.");
  };

  const seasonLabel = hud ? SEASON_LABELS[hud.season as Season] : "";
  const weatherText = hud ? weatherLabel(hud.weather as Weather, hud.season as Season) : "";

  return (
    <main className="fixed inset-0 overflow-hidden bg-sky-200">
      <div ref={containerRef} className="absolute inset-0" />

      <header className="pointer-events-none absolute left-0 right-0 top-0 z-10 flex items-start justify-between gap-3 p-4">
        <div className="rounded-2xl bg-white/90 px-4 py-2 shadow-lg ring-2 ring-slate-900/10">
          <p className="text-[11px] font-black uppercase tracking-[0.25em] text-emerald-600">Pocketlings</p>
          <p className="text-lg font-extrabold text-slate-900">{hud?.location ?? "Welt wird geladen…"}</p>
          {hud && (
            <p className="text-xs font-semibold text-slate-600">
              {hud.timeLabel} · {seasonLabel} · {weatherText}
            </p>
          )}
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="rounded-2xl bg-slate-900/85 px-3 py-2 text-xs font-semibold text-white shadow-lg">
            Renderer: {hud?.backend ?? "…"}
          </div>
          <div className="pointer-events-auto flex gap-2">
            <button
              type="button"
              onClick={() => setShowTeam((v) => !v)}
              className="rounded-xl bg-white/95 px-3 py-2 text-sm font-bold text-slate-900 shadow ring-1 ring-slate-900/10 hover:bg-white"
            >
              Team ({party.length}/{MAX_PARTY})
            </button>
            {hud?.nearHeal && (
              <button
                type="button"
                onClick={healNow}
                className="rounded-xl bg-emerald-500 px-3 py-2 text-sm font-bold text-white shadow hover:bg-emerald-400"
              >
                Heilen
              </button>
            )}
          </div>
        </div>
      </header>

      <footer className="pointer-events-none absolute bottom-4 left-4 z-10 rounded-xl bg-white/85 px-3 py-2 text-xs font-semibold text-slate-800 shadow">
        WASD bewegen · Ziehen: Kamera drehen · Mausrad: Zoom · Hohes Gras: wilde Pocketlings
        <span className="ml-2 font-black">
          Bälle {inventory.pocketBalls} · Superbälle {inventory.superBalls} · Tränke {inventory.potions} · Box {box.length}
        </span>
        {notice && <span className="ml-2 text-emerald-700">{notice}</span>}
      </footer>

      {showTeam && (
        <aside className="pointer-events-auto absolute left-4 top-28 z-10 w-72 rounded-2xl bg-white/95 p-4 shadow-2xl ring-2 ring-slate-900/10">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-black uppercase tracking-widest text-emerald-600">Dein Team</p>
            <button type="button" onClick={() => setShowTeam(false)} className="text-xs font-bold text-slate-500">
              Schließen
            </button>
          </div>
          <ul className="space-y-2">
            {party.map((p) => (
              <li key={p.uid} className="flex items-center gap-2 rounded-xl bg-slate-50 p-2 ring-1 ring-slate-900/10">
                <Sprite speciesId={p.speciesId} size={44} />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="truncate font-black text-slate-900">
                    {p.name} <span className="text-xs text-slate-500">Lv. {p.level}</span>
                  </p>
                  <p className="text-xs font-semibold text-slate-600">
                    KP {Math.max(0, p.hp)}/{p.maxHp} · EP {p.xp}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </aside>
      )}

      {status === "ready" && !battle && (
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

      {battle && (
        <BattleOverlay battle={battle} inventory={inventory} onAction={onBattleAction} onFinish={finishBattle} />
      )}

      {status !== "ready" && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-sky-200/80 backdrop-blur-sm">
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
