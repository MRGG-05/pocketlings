"use client";

import { useEffect, useState } from "react";
import { useUI, type BattleView, type CreatureView } from "@/game/core/store";
import { effectiveness, ELEMENTS } from "@/game/data/elements";
import { ITEMS } from "@/game/data/items";
import { SPECIES } from "@/game/data/species";
import { catchChance } from "@/game/logic/battle";
import { HpBar, Portrait, StatusBadge, TypeBadge, useEngine, XpBar } from "./common";

type Panel = "root" | "moves" | "bag" | "team" | { item: string };

function FoeBox({ battle }: { battle: BattleView }) {
  const foe = battle.foe;
  return (
    <div className="battle-box slide-in-left absolute left-3 top-3 w-[min(300px,62vw)]">
      <div className="flex items-baseline justify-between gap-2">
        <p className="truncate font-display text-xl font-bold text-indigo-950">
          {foe.shiny && <span title="Schillernd">✨ </span>}
          {foe.name}
          {battle.caughtBefore && <span className="ml-1 text-sm" title="Bereits gefangen">🔴</span>}
        </p>
        <span className="text-sm font-black text-indigo-950">Lv. {foe.level}</span>
      </div>
      <div className="mb-1 flex flex-wrap items-center gap-1">
        {foe.types.map((t) => (
          <TypeBadge key={t} type={t} small />
        ))}
        <StatusBadge status={foe.status} />
      </div>
      <HpBar hp={foe.hp} maxHp={foe.maxHp} />
      {!battle.trainer && foe.hp > 0 && (
        <p className="mt-1 flex items-center justify-between text-[11px] font-black text-indigo-950" data-testid="catch-chance">
          <span>🎯 Fangchance (Fangkugel)</span>
          <span>{Math.round(catchChance(foe, 1) * 100)} %</span>
        </p>
      )}
      {SPECIES[foe.species]?.legendary && <p className="text-[11px] font-black text-amber-600">★ Legendär – sehr schwer zu fangen</p>}
      {battle.foeParty && (
        <div className="mt-1.5 flex items-center gap-1 text-[11px] font-extrabold text-slate-600">
          <span className="mr-1">{battle.trainer}</span>
          {battle.foeParty.map((alive, i) => (
            <span key={i} className={`h-3 w-3 rounded-full border-2 border-indigo-950 ${alive ? "bg-rose-500" : "bg-slate-300"}`} />
          ))}
        </div>
      )}
    </div>
  );
}

function PlayerBox({ c }: { c: CreatureView }) {
  return (
    <div className="battle-box slide-in-right absolute bottom-[190px] right-3 w-[min(300px,62vw)] max-sm:bottom-[250px]">
      <div className="flex items-baseline justify-between gap-2">
        <p className="truncate font-display text-xl font-bold text-indigo-950">
          {c.shiny && "✨ "}
          {c.name}
        </p>
        <span className="text-sm font-black text-indigo-950">Lv. {c.level}</span>
      </div>
      <div className="mb-1 flex flex-wrap items-center gap-1">
        {c.types.map((t) => (
          <TypeBadge key={t} type={t} small />
        ))}
        <StatusBadge status={c.status} />
      </div>
      <HpBar hp={c.hp} maxHp={c.maxHp} showText />
      <XpBar pct={c.xpPct} />
    </div>
  );
}

export function BattleScreen() {
  const engine = useEngine();
  const battle = useUI((s) => s.battle);
  const team = useUI((s) => s.team);
  const inventory = useUI((s) => s.inventory);
  const mode = battle?.mode ?? "wait";
  const [panel, setPanel] = useState<Panel>(mode === "switch" ? "team" : "root");
  // Reset the panel whenever the battle mode changes (adjusted while rendering).
  const [shownMode, setShownMode] = useState(mode);
  if (shownMode !== mode) {
    setShownMode(mode);
    setPanel(mode === "switch" ? "team" : "root");
  }

  useEffect(() => {
    if (!battle || mode !== "action") return;
    const onKey = (e: KeyboardEvent) => {
      const n = ["Digit1", "Digit2", "Digit3", "Digit4"].indexOf(e.code);
      if (e.code === "Escape" || e.code === "Backspace") setPanel("root");
      if (n < 0) return;
      if (panel === "root") {
        if (n === 0) setPanel("moves");
        if (n === 1) setPanel("bag");
        if (n === 2) setPanel("team");
        if (n === 3) void engine?.battleAction({ kind: "run" });
      } else if (panel === "moves" && battle.player.moves[n]) {
        void engine?.battleAction({ kind: "move", index: n });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [battle, mode, panel, engine]);

  if (!battle) return null;
  const items = Object.entries(inventory).filter(([id, n]) => n > 0 && ITEMS[id] && ITEMS[id].kind !== "levelup");
  const itemTarget = typeof panel === "object" ? panel.item : null;

  const chooseItem = (id: string) => {
    if (ITEMS[id].kind === "ball") void engine?.battleAction({ kind: "item", itemId: id, targetIndex: 0 });
    else setPanel({ item: id });
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      <FoeBox battle={battle} />
      <PlayerBox c={battle.player} />

      <div className="pointer-events-auto absolute inset-x-0 bottom-0 flex flex-col gap-2 p-3 sm:flex-row sm:items-stretch">
        <button type="button" className="message-box flex-1 text-left" onClick={() => engine?.press("Space")} aria-live="polite">
          <p className="text-[clamp(1rem,2.4vw,1.35rem)] font-extrabold leading-snug text-white">{battle.message}</p>
          {mode === "wait" && <span className="absolute bottom-2 right-3 text-xs font-bold text-white/60">Klicken zum Beschleunigen</span>}
        </button>

        {mode !== "wait" && (
          <div className="panel w-full shrink-0 p-3 sm:w-[430px]">
            {panel === "root" && (
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className="action-btn bg-rose-500" onClick={() => setPanel("moves")}>
                  ⚔️ Kampf<kbd className="kbd">1</kbd>
                </button>
                <button type="button" className="action-btn bg-amber-500" onClick={() => setPanel("bag")}>
                  🎒 Beutel<kbd className="kbd">2</kbd>
                </button>
                <button type="button" className="action-btn bg-emerald-500" onClick={() => setPanel("team")}>
                  🐾 Team<kbd className="kbd">3</kbd>
                </button>
                <button type="button" className="action-btn bg-sky-500" onClick={() => void engine?.battleAction({ kind: "run" })}>
                  🏃 Flucht<kbd className="kbd">4</kbd>
                </button>
              </div>
            )}

            {panel === "moves" && (
              <div>
                <div className="grid grid-cols-2 gap-2">
                  {battle.player.moves.map((m, i) => {
                    const eff = m.power > 0 ? effectiveness(m.type, battle.foe.types) : 1;
                    const exhausted = m.pp <= 0 && battle.player.moves.some((x) => x.pp > 0);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        disabled={exhausted}
                        title={m.description}
                        className="move-btn"
                        style={{ borderColor: ELEMENTS[m.type].color, background: `linear-gradient(135deg, ${ELEMENTS[m.type].color}33, #fff 70%)` }}
                        onClick={() => void engine?.battleAction({ kind: "move", index: i })}
                      >
                        <span className="block truncate font-display text-base font-bold">{m.name}</span>
                        <span className="flex items-center justify-between text-[11px] font-black">
                          <TypeBadge type={m.type} small />
                          <span>
                            AP {m.pp}/{m.maxPp}
                          </span>
                        </span>
                        <span className="block text-[10px] font-extrabold text-slate-600">
                          {m.power ? `Stärke ${m.power}` : "Status"}
                          {eff > 1 && <span className="ml-1 text-emerald-600">▲ sehr effektiv</span>}
                          {eff < 1 && <span className="ml-1 text-rose-600">▼ schwach</span>}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <button type="button" className="btn btn-small mt-2 w-full" onClick={() => setPanel("root")}>
                  Zurück
                </button>
              </div>
            )}

            {panel === "bag" && (
              <div>
                <div className="scroll-area grid max-h-44 grid-cols-2 gap-2 overflow-y-auto">
                  {items.length === 0 && <p className="col-span-2 text-sm font-bold text-slate-600">Dein Beutel ist leer.</p>}
                  {items.map(([id, n]) => (
                    <button
                      key={id}
                      type="button"
                      disabled={ITEMS[id].kind === "ball" && !!battle.trainer}
                      className="move-btn border-indigo-200"
                      onClick={() => chooseItem(id)}
                      title={ITEMS[id].description}
                    >
                      <span className="font-display text-sm font-bold">
                        {ITEMS[id].icon} {ITEMS[id].name}
                      </span>
                      <span className="block text-[11px] font-black text-slate-600">
                        × {n}
                        {ITEMS[id].kind === "ball" && !battle.trainer && ` · Chance ${Math.round(catchChance(battle.foe, ITEMS[id].value) * 100)} %`}
                      </span>
                    </button>
                  ))}
                </div>
                <button type="button" className="btn btn-small mt-2 w-full" onClick={() => setPanel("root")}>
                  Zurück
                </button>
              </div>
            )}

            {(panel === "team" || itemTarget) && (
              <div>
                <p className="mb-1.5 text-xs font-black text-slate-600">
                  {itemTarget ? `${ITEMS[itemTarget].name} für wen?` : "Wen möchtest du einsetzen?"}
                </p>
                <div className="scroll-area flex max-h-48 flex-col gap-1.5 overflow-y-auto">
                  {team.map((c, i) => {
                    const active = c.uid === battle.player.uid;
                    const disabled = !itemTarget && (c.hp <= 0 || active);
                    return (
                      <button
                        key={c.uid}
                        type="button"
                        disabled={disabled}
                        className="move-btn flex items-center gap-2 border-indigo-200 !py-1"
                        onClick={() => {
                          if (itemTarget) void engine?.battleAction({ kind: "item", itemId: itemTarget, targetIndex: i });
                          else void engine?.battleSwitch(i);
                        }}
                      >
                        <Portrait species={c.species} shiny={c.shiny} size={36} />
                        <span className="w-24 truncate text-sm font-black">{c.name}</span>
                        <span className="text-xs font-bold">Lv.{c.level}</span>
                        <span className="flex-1">
                          <HpBar hp={c.hp} maxHp={c.maxHp} />
                        </span>
                        <StatusBadge status={c.status} />
                        {active && <span className="text-[10px] font-black text-emerald-600">AKTIV</span>}
                      </button>
                    );
                  })}
                </div>
                {mode !== "switch" && (
                  <button type="button" className="btn btn-small mt-2 w-full" onClick={() => setPanel("root")}>
                    Zurück
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
