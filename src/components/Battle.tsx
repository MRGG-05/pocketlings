"use client";
import type { Game, UiState } from "@/game/Game";
import { speciesById, TYPE_COLORS } from "@/game/data/species";
import { catchChance, movesFor } from "@/game/logic/battle";
import { MonsterCard, Orb } from "./ui";

export default function Battle({ game, ui }: { game: Game; ui: UiState }) {
  const b = ui.battle!;
  const ally = ui.team[b.active];
  const fainted = ally.hp <= 0;
  const off = b.busy || fainted;
  return (
    <div className="pointer-events-none absolute inset-0">
      <div className="panel absolute left-3 top-3 w-60 p-3 sm:w-72">
        <div className="text-[10px] font-black uppercase tracking-widest text-rose-500">{b.trainer ? "Trainerkampf" : `Wild · Fangchance ${Math.round(catchChance(b.enemy) * 100)} %`}</div>
        <MonsterCard m={b.enemy} />
      </div>
      <div className="pointer-events-auto absolute inset-x-0 bottom-0 flex flex-col gap-2 p-3 md:flex-row md:items-end">
        <div className="panel w-full p-3 md:w-72">
          <MonsterCard m={ally} xp />
        </div>
        <div className="panel flex-1 p-3">
          <div className="mb-2 min-h-[4.5rem] text-sm font-bold" aria-live="polite">
            {b.log.map((l, i) => (
              <div key={i} className={i === b.log.length - 1 ? "" : "text-slate-400"}>{l}</div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {movesFor(ally).map((m, i) => (
              <button key={m.name} className="btn text-white" style={{ background: TYPE_COLORS[m.type], textShadow: "0 1px 2px #000" }} disabled={off} onClick={() => game.battleAction({ type: "move", index: i })}>
                {m.name}
                <span className="block text-[10px] font-bold">Stärke {m.power} · {m.accuracy} %</span>
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button className="btn" disabled={off || !!b.trainer || ui.items.capsule < 1} onClick={() => game.battleAction({ type: "capsule" })}>Fangkapsel ({ui.items.capsule})</button>
            <button className="btn" disabled={off || ui.items.potion < 1} onClick={() => game.battleAction({ type: "potion" })}>Heiltrank ({ui.items.potion})</button>
            <button className="btn" disabled={off || !!b.trainer} onClick={() => game.battleAction({ type: "run" })}>Fliehen</button>
            <span className="ml-auto flex gap-1">
              {ui.team.map((m, i) => (
                <button key={i} title={`${speciesById(m.species).name} (Lv. ${m.level})`} aria-label={`Wechsle zu ${speciesById(m.species).name}`} disabled={b.busy || m.hp <= 0 || i === b.active} onClick={() => game.battleAction({ type: "switch", index: i })} className="cursor-pointer disabled:cursor-default disabled:opacity-40">
                  <Orb species={m.species} size={34} />
                </button>
              ))}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
