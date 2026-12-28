import { useEffect, useState } from "react";
import { ITEMS, MOVES, TYPE_COLOR, type ItemId } from "../game/data";
import type { Engine } from "../game/engine";
import { monName, stats } from "../game/logic";
import type { BattleView, Fighter } from "../game/store";
import { Btn, HpBar, TypeBadge, panel } from "./parts";

function Card({ f, mine }: { f: Fighter; mine?: boolean }) {
  return (
    <div className={`${panel} w-44 px-3 py-2 sm:w-64`}>
      <div className="flex items-center justify-between gap-2 font-black">
        <span className="truncate">{f.name}</span>
        <span className="text-sm">Lv {f.lvl}</span>
      </div>
      <div className="my-1"><TypeBadge sp={f.sp} /></div>
      <HpBar hp={f.hp} max={f.max} />
      {mine && <div className="text-right text-xs font-bold">{f.hp}/{f.max} KP</div>}
    </div>
  );
}

export function BattleUI({ engine, view }: { engine: Engine; view: BattleView }) {
  const [tab, setTab] = useState<"main" | "moves" | "bag" | "team">("main");
  const b = engine.battle;
  useEffect(() => setTab("main"), [view.ready]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!view.ready && ["Space", "Enter", "KeyE"].includes(e.code)) engine.battle?.next();
      if (e.code === "Escape") setTab("main");
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [engine, view.ready]);
  if (!b) return null;
  const save = engine.save;
  const me = save.party.find((m) => monName(m) === view.me.name && m.lvl === view.me.lvl) ?? save.party[0];
  const shown = view.forceSwitch ? "team" : tab;
  const outOfPp = me.moves.every((m) => m.pp <= 0);

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-3">
      <div className="flex justify-end">
        <Card f={view.foe} />
      </div>
      <div className="flex flex-col gap-2">
        <Card f={view.me} mine />
        <div className={`${panel} pointer-events-auto mx-auto w-full max-w-3xl p-3`}>
          <p className="mb-2 min-h-6 text-base font-extrabold sm:text-lg" aria-live="polite">{view.message}</p>
          {!view.ready && <Btn onClick={() => b.next()} color="bg-sky-200" className="w-full">Weiter ▶</Btn>}
          {view.ready && shown === "main" && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Btn onClick={() => setTab("moves")} color="bg-rose-300">⚔️ Kampf</Btn>
              <Btn onClick={() => setTab("bag")} color="bg-amber-300">🎒 Beutel</Btn>
              <Btn onClick={() => setTab("team")} color="bg-emerald-300">🔄 Team</Btn>
              <Btn onClick={() => b.choose({ type: "run" })} color="bg-sky-300">🏃 Flucht</Btn>
            </div>
          )}
          {view.ready && shown === "moves" && (
            <div className="grid grid-cols-2 gap-2">
              {me.moves.map((m) => (
                <Btn key={m.id} disabled={m.pp <= 0} onClick={() => b.choose({ type: "move", id: m.id })}>
                  <span className="mr-2 inline-block h-3 w-3 rounded-full border border-[#1c1430]" style={{ background: TYPE_COLOR[MOVES[m.id].type] }} />
                  {MOVES[m.id].name}
                  <span className="block text-xs font-bold opacity-70">{MOVES[m.id].type} · Stärke {MOVES[m.id].power || "–"} · AP {m.pp}</span>
                </Btn>
              ))}
              {outOfPp && <Btn onClick={() => b.choose({ type: "move", id: "rempler" })}>Verzweifler</Btn>}
            </div>
          )}
          {view.ready && shown === "bag" && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {(Object.keys(ITEMS) as ItemId[]).map((id) => (
                <Btn key={id} disabled={save.bag[id] <= 0} onClick={() => b.choose({ type: "item", item: id })}>
                  {ITEMS[id].name} ×{save.bag[id]}
                </Btn>
              ))}
            </div>
          )}
          {view.ready && shown === "team" && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {save.party.map((m, i) => (
                <Btn key={m.uid} disabled={m.hp <= 0 || m === me} onClick={() => b.choose({ type: "switch", index: i })}>
                  {monName(m)} Lv {m.lvl}
                  <span className="block text-xs">{m.hp}/{stats(m).maxHp} KP</span>
                </Btn>
              ))}
            </div>
          )}
          {view.ready && shown !== "main" && !view.forceSwitch && <Btn onClick={() => setTab("main")} color="bg-slate-200" className="mt-2">← Zurück</Btn>}
        </div>
      </div>
    </div>
  );
}
