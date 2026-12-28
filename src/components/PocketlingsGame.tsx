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
import { deleteSave, fetchSave, getPlayerId, putSave } from "@/game/save";
import ControlPanel from "@/components/ControlPanel";
import BattleOverlay, { Sprite } from "@/components/BattleOverlay";

const VILLAGE = { x: 6, z: 24 };
const AUTOSAVE_MS = 30000;
const INITIAL_INVENTORY: Inventory = { pocketBalls: 12, superBalls: 3, potions: 5 };

interface Snapshot {
  party: Pocketling[];
  box: Pocketling[];
  inventory: Inventory;
}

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
  const [inventory, setInventory] = useState<Inventory>(INITIAL_INVENTORY);
  const [battle, setBattle] = useState<BattleState | null>(null);
  const [showTeam, setShowTeam] = useState(false);
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const partyRef = useRef(party);
  const snapshotRef = useRef<Snapshot>({ party, box, inventory });
  const readyRef = useRef(false);

  useEffect(() => {
    partyRef.current = party;
  }, [party]);

  useEffect(() => {
    snapshotRef.current = { party, box, inventory };
  }, [party, box, inventory]);

  /** Saves the given snapshot (or the latest one) together with the trainer position. */
  const persist = async (data?: Snapshot, note = "Gespeichert.") => {
    if (!readyRef.current) return;
    const snap = data ?? snapshotRef.current;
    const pos = engineRef.current?.getPlayerPosition() ?? VILLAGE;
    setSaving(true);
    try {
      await putSave(getPlayerId(), {
        name: "Trainer",
        pos,
        party: snap.party,
        box: snap.box,
        inventory: snap.inventory,
      });
      setNotice(note);
    } catch (error) {
      setNotice(`Speichern fehlgeschlagen: ${error instanceof Error ? error.message : "Fehler"}`);
    } finally {
      setSaving(false);
    }
  };
  const persistRef = useRef(persist);
  persistRef.current = persist;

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

        // Load the saved game for this browser profile, if there is one.
        try {
          const save = await fetchSave(getPlayerId());
          if (!cancelled && save) {
            setParty(save.party);
            setBox(save.box);
            setInventory(save.inventory);
            created.teleport(save.pos.x, save.pos.z);
            setNotice("Spielstand geladen.");
          }
        } catch {
          if (!cancelled) setNotice("Kein Spielstand geladen (Datenbank nicht erreichbar).");
        } finally {
          if (!cancelled) readyRef.current = true;
        }
      } catch (error) {
        if (!cancelled) {
          setStatus("error");
          setMessage(error instanceof Error ? error.message : String(error));
        }
      }
    })();

    const timer = window.setInterval(() => {
      void persistRef.current(undefined, "Automatisch gespeichert.");
    }, AUTOSAVE_MS);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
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
    let nextBox = snapshotRef.current.box;
    let note = "Kampf beendet.";
    if (battle.result === "lost") {
      nextParty = healParty(nextParty);
      engineRef.current?.teleport(VILLAGE.x, VILLAGE.z);
      note = "Dein Team wurde in Brightmeadow geheilt.";
    }
    if (battle.result === "caught" && battle.caught) {
      const caught = battle.caught;
      if (nextParty.length < MAX_PARTY) {
        nextParty = [...nextParty, caught];
        note = `${caught.name} ist deinem Team beigetreten.`;
      } else {
        nextBox = [...nextBox, caught];
        setBox(nextBox);
        note = `${caught.name} wurde in der Box abgelegt.`;
      }
    }
    setParty(nextParty);
    setBattle(null);
    engineRef.current?.setPaused(false);
    void persist({ party: nextParty, box: nextBox, inventory: snapshotRef.current.inventory }, note);
  };

  const healNow = () => {
    setParty((p) => healParty(p));
    setNotice("Dein Team ist wieder fit.");
  };

  const newGame = async () => {
    if (!window.confirm("Wirklich ein neues Spiel starten? Der gespeicherte Stand wird gelöscht.")) return;
    setParty(starterParty());
    setBox([]);
    setInventory(INITIAL_INVENTORY);
    setBattle(null);
    engineRef.current?.teleport(VILLAGE.x, VILLAGE.z);
    try {
      await deleteSave(getPlayerId());
      setNotice("Neues Spiel gestartet.");
    } catch {
      setNotice("Neues Spiel lokal gestartet; Datenbank nicht erreichbar.");
    }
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
          <div className="pointer-events-auto flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowTeam((v) => !v)}
              className="rounded-xl bg-white/95 px-3 py-2 text-sm font-bold text-slate-900 shadow ring-1 ring-slate-900/10 hover:bg-white"
            >
              Team ({party.length}/{MAX_PARTY})
            </button>
            <button
              type="button"
              disabled={status !== "ready" || saving}
              onClick={() => void persist(undefined, "Spielstand gespeichert.")}
              className="rounded-xl bg-white/95 px-3 py-2 text-sm font-bold text-slate-900 shadow ring-1 ring-slate-900/10 hover:bg-white disabled:opacity-50"
            >
              {saving ? "Speichert…" : "Speichern"}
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

      <footer className="pointer-events-none absolute bottom-4 left-4 z-10 max-w-[calc(100%-2rem)] rounded-xl bg-white/85 px-3 py-2 text-xs font-semibold text-slate-800 shadow">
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
          <button
            type="button"
            onClick={() => void newGame()}
            className="mt-3 w-full rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100"
          >
            Neues Spiel starten
          </button>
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
