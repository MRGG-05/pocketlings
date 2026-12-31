"use client";

import { useUI } from "@/game/core/store";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Engine } from "@/game/core/engine";
import { ELEMENTS, STATUS_INFO } from "@/game/data/elements";
import type { ElementType, StatusId } from "@/game/types";

export const EngineContext = createContext<Engine | null>(null);

export function useEngine() {
  return useContext(EngineContext);
}

export function TypeBadge({ type, small }: { type: ElementType; small?: boolean }) {
  const info = ELEMENTS[type];
  return (
    <span className={`type-badge ${small ? "text-[10px] px-1.5" : "text-xs px-2.5"}`} style={{ background: info.color }}>
      <span aria-hidden>{info.icon}</span> {info.name}
    </span>
  );
}

export function StatusBadge({ status }: { status: StatusId | null }) {
  if (!status) return null;
  const s = STATUS_INFO[status];
  return (
    <span className="type-badge text-[10px] px-1.5" style={{ background: s.color }} title={s.name}>
      {s.short}
    </span>
  );
}

export function HpBar({ hp, maxHp, showText }: { hp: number; maxHp: number; showText?: boolean }) {
  const pct = Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100));
  const color = pct > 50 ? "#34d058" : pct > 20 ? "#f7b731" : "#f0483e";
  return (
    <div className="w-full">
      <div className="hp-track">
        <div className="hp-fill" style={{ width: `${pct}%`, background: color }} />
      </div>
      {showText && (
        <div className="mt-0.5 text-right text-xs font-extrabold tabular-nums">
          {Math.max(0, Math.round(hp))} / {maxHp} KP
        </div>
      )}
    </div>
  );
}

export function XpBar({ pct }: { pct: number }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-300">
      <div className="h-full rounded-full bg-sky-500 transition-all duration-700" style={{ width: `${pct * 100}%` }} />
    </div>
  );
}

export function Portrait({
  species,
  shiny,
  size = 64,
  silhouette,
}: {
  species: string;
  shiny?: boolean;
  size?: number;
  silhouette?: boolean;
}) {
  const engine = useEngine();
  const key = `${species}:${shiny}`;
  const [loaded, setLoaded] = useState<{ key: string; url: string } | null>(null);
  useEffect(() => {
    let alive = true;
    engine
      ?.portrait(species, shiny)
      .then((u) => alive && setLoaded({ key, url: u }))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [engine, species, shiny, key]);
  const url = loaded?.key === key ? loaded.url : null;
  return (
    <div className="grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      {url ? (
        // Portraits are data URLs generated on the client.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt=""
          width={size}
          height={size}
          className="pointer-events-none select-none"
          style={silhouette ? { filter: "brightness(0) opacity(0.35)" } : undefined}
          draggable={false}
        />
      ) : (
        <div className="h-1/2 w-1/2 animate-pulse rounded-full bg-slate-300" />
      )}
    </div>
  );
}

export function Modal({
  title,
  children,
  onClose,
  wide,
}: {
  title: string;
  children: ReactNode;
  onClose?: () => void;
  wide?: boolean;
}) {
  const phase = useUI((s) => s.phase);
  // Im Titelbild behandelt die Engine Escape nicht, deshalb hier.
  useEffect(() => {
    if (!onClose || phase !== "title") return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose, phase]);
  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-slate-900/45 p-3 backdrop-blur-[3px]">
      <div role="dialog" aria-modal="true" aria-label={title} className={`panel pop-in flex max-h-full w-full flex-col ${wide ? "max-w-5xl" : "max-w-xl"}`}>
        <div className="flex items-center justify-between gap-3 px-5 pt-4">
          <h2 className="font-display text-2xl font-bold text-indigo-950">{title}</h2>
          {onClose && (
            <button type="button" className="btn btn-small" onClick={onClose} aria-label="Schließen">
              ✕
            </button>
          )}
        </div>
        <div className="scroll-area min-h-0 flex-1 overflow-y-auto px-5 pb-5 pt-3">{children}</div>
      </div>
    </div>
  );
}

export function formatTime(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h ? `${h} Std. ${m} Min.` : `${m} Min.`;
}
