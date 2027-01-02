"use client";

import { useEffect, useState } from "react";
import { useUI } from "@/game/core/store";
import type { Appearance, SaveSummary } from "@/game/types";
import { formatTime, Modal, useEngine } from "./common";
import { SaveTransfer } from "./save-transfer";
import { WhatsNew } from "./whats-new";
import { NEWS_IMAGES } from "@/game/data/news-images";

const TIPS = [
  "Manche Pocketlings zeigen sich nur nachts …",
  "Bei Regen lockt das Möwenkap ein besonderes Geheimnis.",
  "Schwäche wilde Pocketlings, bevor du eine Fangkugel wirfst.",
  "Wilde Pocketlings verstecken sich im hohen Gras.",
  "Die Jahreszeiten wechseln – im Frühling blüht Sakurahain.",
  "Vier Siegel-Trainer warten in Wald, Hafen, Wüste und Gebirge.",
];

export function LoadingScreen() {
  const loading = useUI((s) => s.loading);
  const error = useUI((s) => s.error);
  const [tip, setTip] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTip((t) => (t + 1) % TIPS.length), 3200);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="pointer-events-auto absolute inset-0 z-50 flex flex-col items-center justify-end overflow-hidden bg-sky-300">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={NEWS_IMAGES.abend} alt="" className="loading-art absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-t from-indigo-950/85 via-indigo-950/10 to-transparent" />
      <h1 className="logo absolute top-[5vh] text-[clamp(3rem,11vw,7.5rem)]">Pocketlings</h1>
      <div className="relative z-10 mb-[6vh] w-[min(560px,90vw)] text-center">
        {error ? (
          <div className="panel p-5 text-indigo-950">
            <p className="font-display text-xl font-bold">Grafik konnte nicht gestartet werden</p>
            <p className="mt-2 text-sm">{error}</p>
            <button type="button" className="btn btn-primary mt-4" onClick={() => location.reload()}>
              Erneut versuchen
            </button>
          </div>
        ) : (
          <>
            <p className="mb-2 font-display text-lg font-semibold text-white drop-shadow">{loading.text}</p>
            <div className="h-5 w-full overflow-hidden rounded-full border-[3px] border-indigo-950 bg-white/90 shadow-lg">
              <div
                className="h-full rounded-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-400 transition-all duration-300"
                style={{ width: `${Math.round(loading.progress * 100)}%` }}
              />
            </div>
            <p className="mt-3 text-sm font-bold text-white/90">💡 {TIPS[tip]}</p>
          </>
        )}
      </div>
    </div>
  );
}

export function TitleScreen() {
  const engine = useEngine();
  const saves = useUI((s) => s.saves);
  const overlay = useUI((s) => s.overlay);
  const backend = useUI((s) => s.backend);
  // Server slots and backups on this device, newest first.
  const latest = saves[0];
  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-between py-[5vh]">
      <div className="title-shade absolute inset-0 -z-10" />
      {!overlay && <WhatsNew />}
      <div className="text-center">
        <h1 className="logo float text-[clamp(3.4rem,12vw,8.5rem)]">Pocketlings</h1>
        <p className="subtitle -mt-1 text-[clamp(1rem,2.6vw,1.6rem)]">Die Abenteuer in der Region Hanami</p>
      </div>
      {!overlay && (
        <div className="pointer-events-auto flex w-[min(340px,86vw)] flex-col gap-3 pop-in">
          {latest && (
            <button type="button" className="btn btn-primary btn-big" onClick={() => void engine?.continueGame()}>
              ▶ Weiterspielen
              <span className="block text-xs font-bold opacity-85">
                {latest.playerName} · {latest.dexCaught} Arten · {latest.badges}/4 Siegel
              </span>
            </button>
          )}
          <button type="button" className={`btn btn-big ${latest ? "" : "btn-primary"}`} onClick={() => engine?.openOverlay("newgame")}>
            ✨ Neues Abenteuer
          </button>
          <button type="button" className="btn" onClick={() => engine?.openOverlay("load")}>
            📂 Spielstände
          </button>
          <button type="button" className="btn" onClick={() => engine?.openOverlay("settings")}>
            ⚙️ Grafik & Ton
          </button>
        </div>
      )}
      <p className="rounded-full bg-indigo-950/60 px-4 py-1 text-xs font-bold text-white">
        3D-Engine: {backend} · WASD bewegen · Maus ziehen: Kamera · E interagieren
      </p>
    </div>
  );
}

const HAIR = ["#5a3a2a", "#1f1a24", "#e8b84a", "#c2452d", "#3b6fb6", "#8a5a9e"];
const OUTFIT = ["#e8423a", "#2f7fe0", "#22a86a", "#f08a24", "#8b5cf6", "#ec5f9a"];
const SKIN = ["#ffd9b8", "#f1c49b", "#c98f62", "#8d5a3c"];

function Swatches({ colors, value, onChange, label }: { colors: string[]; value: string; onChange: (c: string) => void; label: string }) {
  return (
    <div>
      <p className="mb-1.5 text-sm font-extrabold text-indigo-950">{label}</p>
      <div className="flex flex-wrap gap-2">
        {colors.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={`${label} ${c}`}
            aria-pressed={value === c}
            onClick={() => onChange(c)}
            className={`h-10 w-10 rounded-full border-[3px] transition-transform ${value === c ? "scale-110 border-indigo-950 ring-4 ring-amber-300" : "border-white shadow"}`}
            style={{ background: c }}
          />
        ))}
      </div>
    </div>
  );
}

function slotLabel(save: SaveSummary | undefined) {
  if (!save) return "Leer";
  return `${save.playerName} · ${formatTime(save.playSeconds)}`;
}

export function NewGameOverlay() {
  const engine = useEngine();
  const saves = useUI((s) => s.saves);
  const [name, setName] = useState("Aki");
  const [look, setLook] = useState<Appearance>({ hair: HAIR[1], jacket: OUTFIT[1], cap: OUTFIT[0], skin: SKIN[0] });
  const ready = useUI((s) => s.savesReady);
  // Until the player picks one, follow the first free slot (also once saves arrive).
  const [picked, setPicked] = useState<number | null>(null);
  const [sure, setSure] = useState(false);
  const slot = picked ?? [1, 2, 3].find((n) => !saves.some((s) => s.slot === n)) ?? 1;
  const setSlot = (n: number) => {
    setPicked(n);
    setSure(false);
  };
  const occupied = saves.find((s) => s.slot === slot);
  return (
    <Modal title="Wer bist du?" onClose={() => engine?.closeOverlay()}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (occupied && !sure) return setSure(true);
          void engine?.newGame(name, look, slot);
        }}
      >
        <label className="text-sm font-extrabold text-indigo-950">
          Dein Name
          <input className="field mt-1.5 w-full text-lg" value={name} maxLength={16} onChange={(e) => setName(e.target.value)} autoFocus />
        </label>
        <Swatches label="Haarfarbe" colors={HAIR} value={look.hair} onChange={(hair) => setLook({ ...look, hair })} />
        <Swatches label="Outfit" colors={OUTFIT} value={look.jacket} onChange={(c) => setLook({ ...look, jacket: c, cap: c })} />
        <Swatches label="Hautton" colors={SKIN} value={look.skin} onChange={(skin) => setLook({ ...look, skin })} />
        <div>
          <p className="mb-1.5 text-sm font-extrabold text-indigo-950">Speicherplatz</p>
          <div className="grid grid-cols-3 gap-2">
            {[1, 2, 3].map((n) => (
              <button key={n} type="button" onClick={() => setSlot(n)} className={`btn text-sm ${slot === n ? "btn-primary" : ""}`}>
                Platz {n}
                <span className="block truncate text-[11px] font-bold opacity-75">{slotLabel(saves.find((s) => s.slot === n))}</span>
              </button>
            ))}
          </div>
          {occupied && <p className="mt-1.5 text-xs font-bold text-rose-600">⚠ Der Spielstand auf Platz {slot} wird überschrieben.</p>}
        </div>
        <button type="submit" disabled={!ready} className={`btn btn-big ${sure && occupied ? "btn-danger" : "btn-primary"}`}>
          {!ready ? "Lade Spielstände …" : sure && occupied ? `Wirklich Platz ${slot} überschreiben?` : "Abenteuer beginnen"}
        </button>
      </form>
    </Modal>
  );
}

export function LoadOverlay() {
  const engine = useEngine();
  const saves = useUI((s) => s.saves);
  const [confirm, setConfirm] = useState<string | null>(null);
  return (
    <Modal title="Spielstände" onClose={() => engine?.closeOverlay()}>
      {saves.length === 0 && <p className="font-bold text-slate-600">Noch keine Spielstände vorhanden.</p>}
      <ul className="flex flex-col gap-3">
        {saves.map((s) => (
          <li key={s.id} className="card flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-display text-lg font-bold text-indigo-950">
                Platz {s.slot}: {s.playerName}
              </p>
              <p className="text-xs font-bold text-slate-600">
                {s.dexCaught} Arten · {s.badges}/4 Siegel · {formatTime(s.playSeconds)} ·{" "}
                {new Date(s.updatedAt).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" })}
              </p>
            </div>
            <div className="flex gap-2">
              <button type="button" className="btn btn-primary btn-small" onClick={() => void engine?.continueGame(s.id)}>
                Laden
              </button>
              {confirm === s.id ? (
                <button type="button" className="btn btn-danger btn-small" onClick={() => void engine?.deleteSaveSlot(s.id)}>
                  Wirklich?
                </button>
              ) : (
                <button type="button" className="btn btn-small" onClick={() => setConfirm(s.id)}>
                  Löschen
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-3">
        <SaveTransfer canImport />
      </div>
    </Modal>
  );
}
