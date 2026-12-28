"use client";

import { useState } from "react";
import type { BattleView, Snapshot } from "@/game/Game";
import type { Action } from "@/game/battle";
import { species, TYPE_COLOR } from "@/game/data";
import { maxHp, movesOf, xpNeeded, type Pocketling } from "@/game/rules";
import { TypeBadge } from "./Hud";

export function HpBar({ mon }: { mon: Pocketling }) {
  const max = maxHp(mon);
  const p = (mon.hp / max) * 100;
  return (
    <>
      <div className="mt-1 h-3 overflow-hidden rounded-full border-2 border-slate-900 bg-slate-200">
        <div className="h-full transition-[width] duration-500" style={{ width: `${p}%`, background: p > 50 ? "#22c55e" : p > 20 ? "#eab308" : "#ef4444" }} />
      </div>
      <p className="text-right text-[11px] font-bold">
        {mon.hp}/{max} KP
      </p>
    </>
  );
}

function Card({ mon, label, className }: { mon: Pocketling; label: string; className: string }) {
  return (
    <div className={`absolute w-44 rounded-2xl border-4 border-slate-900 bg-white/95 px-3 py-2 shadow-lg sm:w-60 ${className}`}>
      <p className="text-[10px] font-bold uppercase text-slate-500">{label}</p>
      <p className="flex items-center justify-between gap-1 font-black">
        <span>
          {species(mon.species).name} <span className="text-xs">Lv {mon.level}</span>
        </span>
        <TypeBadge id={mon.species} />
      </p>
      <HpBar mon={mon} />
    </div>
  );
}

const btn = "rounded-2xl border-4 border-slate-900 px-3 py-2 text-sm font-black disabled:opacity-40";

export function BattlePanel({ snap, view, onAction }: { snap: Snapshot; view: BattleView; onAction: (a: Action) => void }) {
  const [switching, setSwitching] = useState(false);
  const { save } = snap;
  const showTeam = switching || view.mustSwitch;
  return (
    <>
      <Card mon={view.enemy} label={view.trainer ?? "Wild"} className="left-3 top-24" />
      <Card mon={view.player} label="Dein Partner" className="right-3 top-24" />
      <div className="absolute inset-x-2 bottom-2 mx-auto max-w-2xl rounded-3xl border-4 border-slate-900 bg-white p-3 shadow-xl">
        <p className="min-h-6 font-bold" aria-live="polite">
          {view.text}
        </p>
        <div className="mt-1 h-1.5 rounded-full bg-slate-200">
          <div className="h-full rounded-full bg-sky-500" style={{ width: `${Math.min(100, (view.player.xp / xpNeeded(view.player.level)) * 100)}%` }} />
        </div>
        {showTeam ? (
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {save.team.map((m, i) => (
              <button key={i} disabled={view.busy || m.hp <= 0} onClick={() => { setSwitching(false); onAction({ type: "switch", index: i }); }} className={`${btn} bg-sky-100`}>
                {species(m.species).name} Lv {m.level}
                <span className="block text-[11px]">{m.hp}/{maxHp(m)} KP</span>
              </button>
            ))}
            {!view.mustSwitch && (
              <button onClick={() => setSwitching(false)} className={`${btn} bg-slate-100`}>
                Zurück
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {movesOf(view.player).map((m, i) => (
                <button key={m.name} disabled={view.busy} onClick={() => onAction({ type: "move", index: i })} className={`${btn} text-white [text-shadow:0_1px_2px_#000]`} style={{ background: TYPE_COLOR[m.type] }}>
                  {m.name}
                  <span className="block text-[11px] opacity-90">
                    {m.type} · Stärke {m.power}
                  </span>
                </button>
              ))}
            </div>
            <div className="mt-2 grid grid-cols-4 gap-2">
              <button disabled={view.busy || !!view.trainer || save.capsules <= 0} onClick={() => onAction({ type: "capsule" })} className={`${btn} bg-rose-200`}>
                Kapsel ×{save.capsules}
              </button>
              <button disabled={view.busy || save.potions <= 0 || view.player.hp >= maxHp(view.player)} onClick={() => onAction({ type: "potion" })} className={`${btn} bg-emerald-200`}>
                Trank ×{save.potions}
              </button>
              <button disabled={view.busy || save.team.length < 2} onClick={() => setSwitching(true)} className={`${btn} bg-sky-200`}>
                Wechsel
              </button>
              <button disabled={view.busy || !!view.trainer} onClick={() => onAction({ type: "run" })} className={`${btn} bg-slate-200`}>
                Flucht
              </button>
            </div>
          </>
        )}
      </div>
    </>
  );
}
