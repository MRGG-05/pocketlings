"use client";
import { speciesById, TYPE_COLORS, type PType } from "@/game/data/species";
import { maxHp, xpForNext, type Monster } from "@/game/logic/battle";

export function TypeBadge({ type }: { type: PType }) {
  return (
    <span className="rounded-full border-2 border-[#1d1422] px-2 text-[11px] font-black text-white" style={{ background: TYPE_COLORS[type] }}>
      {type}
    </span>
  );
}

export function HpBar({ m }: { m: Monster }) {
  const ratio = m.hp / maxHp(m);
  return (
    <div className="h-3 w-full overflow-hidden rounded-full border-2 border-[#1d1422] bg-slate-300">
      <div className="h-full transition-all duration-500" style={{ width: `${ratio * 100}%`, background: ratio > 0.5 ? "#3fce58" : ratio > 0.2 ? "#ffc21f" : "#f4433c" }} />
    </div>
  );
}

export function MonsterCard({ m, xp = false }: { m: Monster; xp?: boolean }) {
  const sp = speciesById(m.species);
  return (
    <div className="min-w-0 flex-1">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate font-black">{sp.name}</span>
        <span className="text-xs font-bold text-slate-500">Lv. {m.level}</span>
      </div>
      <div className="my-1 flex items-center gap-2">
        <TypeBadge type={sp.type} />
        <HpBar m={m} />
      </div>
      <div className="text-right text-[11px] font-bold text-slate-600">{m.hp} / {maxHp(m)} KP</div>
      {xp && (
        <div className="h-1.5 rounded bg-slate-200">
          <div className="h-full rounded bg-sky-400" style={{ width: `${(m.xp / xpForNext(m.level)) * 100}%` }} />
        </div>
      )}
    </div>
  );
}

export function Orb({ species, size = 40, unknown = false }: { species: string; size?: number; unknown?: boolean }) {
  const sp = speciesById(species);
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full border-[3px] border-[#1d1422] font-black text-white"
      style={{ width: size, height: size, fontSize: size * 0.4, background: unknown ? "#94a3b8" : `radial-gradient(circle at 35% 30%, ${sp.belly}, ${sp.main} 55%, ${sp.accent})`, textShadow: "0 1px 3px #000" }}
    >
      {unknown ? "?" : sp.name[0]}
    </span>
  );
}
