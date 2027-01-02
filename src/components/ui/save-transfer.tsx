"use client";

import { useState } from "react";
import type { ImportStep } from "@/game/core/saves";
import { useEngine } from "./common";

const day = (iso: string) => new Date(iso).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" });

/** Save slots as a file: survives updates, other browsers and moving the game. */
export function SaveTransfer({ canImport }: { canImport: boolean }) {
  const engine = useEngine();
  const [plan, setPlan] = useState<ImportStep[] | null>(null);
  const [message, setMessage] = useState("");

  const download = async () => {
    const text = await engine?.exportSaveFile();
    if (!text) return setMessage("Es gibt noch keinen Spielstand zum Sichern.");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    link.download = `pocketlings-spielstaende-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    setMessage("Datei heruntergeladen. Bewahre sie gut auf.");
  };

  const open = async (file: File | undefined) => {
    if (!file) return;
    const next = file.size < 2_000_000 ? ((await engine?.previewImport(await file.text())) ?? null) : null;
    setPlan(next);
    setMessage(next ? "" : "Das ist keine Spielstandsdatei von Pocketlings.");
  };

  const apply = async () => {
    const count = plan ? await engine?.confirmImport(plan) : 0;
    setPlan(null);
    setMessage(count ? `${count} Spielstand/Spielstände geladen.` : "Nichts geändert.");
  };

  return (
    <div className="card flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-small" onClick={() => void download()}>
          ⬇️ Als Datei sichern
        </button>
        {canImport && (
          <label className="btn btn-small cursor-pointer">
            ⬆️ Datei laden
            <input type="file" accept=".json,application/json" className="sr-only" aria-label="Spielstandsdatei laden" onChange={(e) => { void open(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
        )}
      </div>
      {plan && (
        <div className="flex flex-col gap-1.5 text-xs font-bold text-indigo-950">
          {plan.map((s) => (
            <p key={s.incoming.slot}>
              Platz {s.incoming.slot}: {s.incoming.data.playerName} ({day(s.incoming.savedAt)}){" "}
              {s.action === "add" && <span className="text-emerald-700">→ neu</span>}
              {s.action === "replace" && <span className="text-rose-600">→ ersetzt {s.current?.data.playerName} ({day(s.current!.savedAt)})</span>}
              {s.action === "skip" && <span className="text-slate-500">→ übersprungen, dein Stand ist gleich oder neuer</span>}
            </p>
          ))}
          <div className="flex gap-2">
            <button type="button" className="btn btn-primary btn-small" disabled={plan.every((s) => s.action === "skip")} onClick={() => void apply()}>
              Übernehmen
            </button>
            <button type="button" className="btn btn-small" onClick={() => setPlan(null)}>
              Abbrechen
            </button>
          </div>
        </div>
      )}
      <p className="text-xs font-bold text-slate-500">{message || "Spielstände bleiben nach Updates im Browser. Die Datei ist deine Sicherheitskopie."}</p>
    </div>
  );
}
