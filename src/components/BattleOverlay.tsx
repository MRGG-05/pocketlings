"use client";

import { useState } from "react";
import { SPECIES, TYPE_COLORS, TYPE_LABELS } from "@/game/species";
import { firstAlive, MAX_PARTY, type BattleAction, type BattleState, type Inventory, type Pocketling } from "@/game/battle";

/** Original battle sprite: a rounded body with eyes and a belly, drawn with CSS. */
export function Sprite({ speciesId, size = 96 }: { speciesId: string; size?: number }) {
  const sp = SPECIES[speciesId];
  return (
    <div className="relative" style={{ width: size, height: size }} aria-hidden>
      <div className="absolute inset-x-[12%] bottom-[2%] h-[12%] rounded-full bg-black/25 blur-[1px]" />
      <div
        className="absolute inset-[8%] rounded-[46%] ring-[3px] ring-slate-900 shadow-[inset_-8px_-10px_0_rgba(0,0,0,0.16)]"
        style={{ background: `radial-gradient(circle at 35% 30%, #ffffff55, transparent 45%), ${sp.body}` }}
      />
      <div className="absolute left-[30%] top-[36%] h-[15%] w-[15%] rounded-full bg-slate-900" />
      <div className="absolute right-[30%] top-[36%] h-[15%] w-[15%] rounded-full bg-slate-900" />
      <div className="absolute left-[30%] top-[34%] h-[4%] w-[4%] rounded-full bg-white" />
      <div className="absolute right-[30%] top-[34%] h-[4%] w-[4%] rounded-full bg-white" />
      <div
        className="absolute left-[32%] top-[58%] h-[14%] w-[36%] rounded-full ring-2 ring-slate-900/60"
        style={{ background: sp.accent }}
      />
    </div>
  );
}

function HpBar({ p }: { p: Pocketling }) {
  const pct = Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100));
  const color = pct > 50 ? "bg-emerald-500" : pct > 20 ? "bg-amber-400" : "bg-rose-500";
  return (
    <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 ring-1 ring-slate-900/20">
      <div className={`h-full rounded-full transition-all duration-500 ${color}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

function Card({ p, side }: { p: Pocketling; side: "wild" | "mine" }) {
  const sp = SPECIES[p.speciesId];
  return (
    <div
      className={`flex items-center gap-3 rounded-2xl bg-white/95 p-3 shadow-xl ring-2 ring-slate-900/15 ${
        side === "wild" ? "w-64" : "w-72"
      }`}
    >
      <Sprite speciesId={p.speciesId} size={side === "wild" ? 72 : 88} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="truncate text-base font-black text-slate-900">{p.name}</p>
          <p className="text-xs font-bold text-slate-500">Lv. {p.level}</p>
        </div>
        <span
          className="mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-white"
          style={{ background: TYPE_COLORS[sp.type] }}
        >
          {TYPE_LABELS[sp.type]}
        </span>
        <HpBar p={p} />
        <p className="mt-0.5 text-right text-[11px] font-semibold text-slate-600">
          {Math.max(0, p.hp)} / {p.maxHp} KP
        </p>
      </div>
    </div>
  );
}

interface BattleOverlayProps {
  battle: BattleState;
  inventory: Inventory;
  onAction: (a: BattleAction) => void;
  onFinish: () => void;
}

export default function BattleOverlay({ battle, inventory, onAction, onFinish }: BattleOverlayProps) {
  const [menu, setMenu] = useState<"main" | "switch">("main");
  const active = battle.party[battle.active];
  const sp = SPECIES[active.speciesId];
  const busy = Boolean(battle.result);
  const forced = battle.needSwitch;
  const showSwitch = forced || menu === "switch";

  const resultText = (() => {
    switch (battle.result) {
      case "won":
        return `Sieg! +${battle.xpGained} EP`;
      case "caught":
        return `${battle.wild.name} ist jetzt dein!`;
      case "lost":
        return "Niederlage… Dein Team wird im Dorf geheilt.";
      case "fled":
        return "Du bist entkommen.";
      default:
        return "";
    }
  })();

  return (
    <div className="absolute inset-0 z-20 flex flex-col bg-gradient-to-b from-sky-300/90 via-emerald-200/90 to-emerald-400/90 p-4 backdrop-blur-[2px]">
      <div className="flex flex-1 flex-col justify-between">
        <div className="flex justify-end">
          <Card p={battle.wild} side="wild" />
        </div>
        <div className="flex items-end justify-start gap-4">
          <Card p={active} side="mine" />
        </div>
      </div>

      <div className="mx-auto mt-4 w-full max-w-3xl rounded-3xl bg-slate-900/90 p-4 text-white shadow-2xl ring-2 ring-white/10">
        <div className="mb-3 h-20 overflow-y-auto rounded-xl bg-black/30 p-3 text-sm leading-snug">
          {battle.log.slice(-4).map((line, i) => (
            <p key={`${battle.turn}-${i}`} className="font-medium">
              {line}
            </p>
          ))}
        </div>

        {busy ? (
          <div className="flex flex-col items-center gap-3">
            <p className="text-lg font-extrabold">{resultText}</p>
            <button
              type="button"
              onClick={onFinish}
              className="rounded-xl bg-emerald-500 px-6 py-2 font-black text-white shadow hover:bg-emerald-400"
            >
              Weiter
            </button>
          </div>
        ) : showSwitch ? (
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-widest text-slate-300">
              {forced ? "Wähle ein Pocketling" : "Team wechseln"}
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {battle.party.slice(0, MAX_PARTY).map((p, i) => {
                const disabled = p.hp <= 0 || i === battle.active;
                return (
                  <button
                    key={p.uid}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      setMenu("main");
                      onAction({ kind: "switch", index: i });
                    }}
                    className="rounded-xl bg-white/10 px-3 py-2 text-left text-sm font-bold ring-1 ring-white/10 hover:bg-white/20 disabled:opacity-40"
                  >
                    <span className="block truncate">{p.name}</span>
                    <span className="text-xs text-slate-300">
                      Lv. {p.level} · {Math.max(0, p.hp)}/{p.maxHp}
                    </span>
                  </button>
                );
              })}
            </div>
            {!forced && (
              <button
                type="button"
                onClick={() => setMenu("main")}
                className="mt-3 text-xs font-bold text-slate-300 underline"
              >
                Zurück
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {sp.moves.map((m, i) => (
              <button
                key={m.name}
                type="button"
                disabled={forced}
                onClick={() => onAction({ kind: "move", index: i as 0 | 1 })}
                className="rounded-xl bg-white px-3 py-2 text-left text-slate-900 shadow hover:bg-amber-100 disabled:opacity-40"
              >
                <span className="block text-sm font-black">{m.name}</span>
                <span className="text-[11px] font-semibold text-slate-600">
                  {TYPE_LABELS[m.type]} · Stärke {m.power}
                </span>
              </button>
            ))}
            <button
              type="button"
              disabled={inventory.pocketBalls <= 0}
              onClick={() => onAction({ kind: "ball", item: "pocket" })}
              className="rounded-xl bg-rose-500 px-3 py-2 text-left font-bold shadow hover:bg-rose-400 disabled:opacity-40"
            >
              Pocketball <span className="text-xs">×{inventory.pocketBalls}</span>
            </button>
            <button
              type="button"
              disabled={inventory.superBalls <= 0}
              onClick={() => onAction({ kind: "ball", item: "super" })}
              className="rounded-xl bg-indigo-500 px-3 py-2 text-left font-bold shadow hover:bg-indigo-400 disabled:opacity-40"
            >
              Superball <span className="text-xs">×{inventory.superBalls}</span>
            </button>
            <button
              type="button"
              disabled={inventory.potions <= 0 || active.hp >= active.maxHp}
              onClick={() => onAction({ kind: "potion" })}
              className="rounded-xl bg-emerald-600 px-3 py-2 text-left font-bold shadow hover:bg-emerald-500 disabled:opacity-40"
            >
              Trank <span className="text-xs">×{inventory.potions}</span>
            </button>
            <button
              type="button"
              disabled={firstAlive(battle.party) < 0}
              onClick={() => setMenu("switch")}
              className="rounded-xl bg-slate-700 px-3 py-2 text-left font-bold shadow hover:bg-slate-600"
            >
              Wechseln
            </button>
            <button
              type="button"
              onClick={() => onAction({ kind: "run" })}
              className="rounded-xl bg-slate-500 px-3 py-2 text-left font-bold shadow hover:bg-slate-400"
            >
              Flucht
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
