import type { ReactNode } from "react";
import { TYPE_COLOR, species } from "../game/data";

export const panel = "rounded-2xl border-[3px] border-[#1c1430] bg-[#fffaf0] text-[#1c1430] shadow-[0_6px_0_#1c1430]";

export function Btn({ children, onClick, color = "bg-white", disabled, className = "", label }: {
  children: ReactNode; onClick: () => void; color?: string; disabled?: boolean; className?: string; label?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={(e) => {
        e.currentTarget.blur();
        onClick();
      }}
      className={`rounded-xl border-[3px] border-[#1c1430] px-3 py-2 font-extrabold text-[#1c1430] shadow-[0_3px_0_#1c1430] transition enabled:hover:-translate-y-0.5 enabled:active:translate-y-0.5 disabled:opacity-40 ${color} ${className}`}
    >
      {children}
    </button>
  );
}

export function TypeBadge({ sp }: { sp: number }) {
  const t = species(sp).type;
  return (
    <span className="rounded-full border-2 border-[#1c1430] px-2 py-0.5 text-[11px] font-black text-white [text-shadow:0_1px_1px_#000]" style={{ background: TYPE_COLOR[t] }}>
      {t}
    </span>
  );
}

export function HpBar({ hp, max }: { hp: number; max: number }) {
  const p = Math.max(0, Math.min(100, (hp / max) * 100));
  return (
    <div className="h-3 w-full overflow-hidden rounded-full border-2 border-[#1c1430] bg-slate-300" role="progressbar" aria-label="Kraftpunkte" aria-valuenow={hp} aria-valuemax={max}>
      <div className={`h-full transition-all duration-500 ${p > 50 ? "bg-emerald-500" : p > 20 ? "bg-amber-400" : "bg-rose-500"}`} style={{ width: `${p}%` }} />
    </div>
  );
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose?: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#1c1430]/50 p-3 backdrop-blur-[2px]">
      <div className={`${panel} flex max-h-full w-full flex-col ${wide ? "max-w-3xl" : "max-w-lg"}`} role="dialog" aria-label={title}>
        <div className="flex items-center justify-between gap-3 border-b-[3px] border-[#1c1430] px-4 py-3">
          <h2 className="text-xl font-black">{title}</h2>
          {onClose && <Btn onClick={onClose} color="bg-rose-300" label="Schließen">✕</Btn>}
        </div>
        <div className="overflow-y-auto p-4">{children}</div>
      </div>
    </div>
  );
}
