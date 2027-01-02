"use client";

import { useEffect, useRef, useState } from "react";
import { useUI } from "@/game/core/store";
import { HALF, LOCATIONS, WORLD_SIZE } from "@/game/world/layout";
import { useEngine } from "./common";

const MAX_ZOOM = 6;
const CLOSE_ZOOM = 3.5;
const LEGEND = [
  ["#d6f0b4", "Weg"],
  ["#2f8a3c", "Hohes Gras"],
  ["#52bfcb", "Wasser"],
  ["#bd9060", "Berg"],
];

interface View {
  x: number;
  z: number;
  zoom: number;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Keeps the visible window inside the world. */
function limit({ x, z, zoom }: View): View {
  const k = clamp(zoom, 1, MAX_ZOOM);
  const half = HALF / k;
  return { zoom: k, x: clamp(x, -HALF + half, HALF - half), z: clamp(z, -HALF + half, HALF - half) };
}

/** Zooms while the world point under (fx, fy) — 0..1 inside the window — stays put. */
function zoomAt(v: View, factor: number, fx = 0.5, fy = 0.5): View {
  const zoom = clamp(v.zoom * factor, 1, MAX_ZOOM);
  const shift = WORLD_SIZE / v.zoom - WORLD_SIZE / zoom;
  return limit({ zoom, x: v.x + (fx - 0.5) * shift, z: v.z + (fy - 0.5) * shift });
}

export function MapTab() {
  const engine = useEngine();
  const visited = useUI((s) => s.visited);
  const state = engine?.getMapState();
  const [hover, setHover] = useState<string | null>(null);
  const [view, setView] = useState<View>(() => limit({ x: state?.x ?? 0, z: state?.z ?? 0, zoom: CLOSE_ZOOM }));
  const frame = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const travelled = useRef(0);

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const box = el.getBoundingClientRect();
      const fx = (e.clientX - box.left) / box.width;
      const fy = (e.clientY - box.top) / box.height;
      setView((v) => zoomAt(v, Math.exp(-e.deltaY * 0.0015), fx, fy));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);

  if (!state) return null;
  const pos = (x: number, z: number) => ({ left: `${((x + HALF) / WORLD_SIZE) * 100}%`, top: `${((z + HALF) / WORLD_SIZE) * 100}%` });

  const move = (e: React.PointerEvent) => {
    const last = pointers.current.get(e.pointerId);
    const el = frame.current;
    if (!last || !el) return;
    const box = el.getBoundingClientRect();
    const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1];
    const dx = e.clientX - last.x;
    const dy = e.clientY - last.y;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    travelled.current += Math.hypot(dx, dy);
    if (travelled.current < 5) return;
    el.setPointerCapture(e.pointerId);
    if (other) {
      // pinch: zoom around the middle between both fingers
      const before = Math.hypot(last.x - other.x, last.y - other.y);
      const after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
      const fx = ((e.clientX + other.x) / 2 - box.left) / box.width;
      const fy = ((e.clientY + other.y) / 2 - box.top) / box.height;
      if (before > 0) setView((v) => zoomAt(v, after / before, fx, fy));
      return;
    }
    setView((v) => limit({ zoom: v.zoom, x: v.x - (dx / box.width) * (WORLD_SIZE / v.zoom), z: v.z - (dy / box.height) * (WORLD_SIZE / v.zoom) }));
  };
  const release = (e: React.PointerEvent) => pointers.current.delete(e.pointerId);

  const tools: [string, string, () => void][] = [
    ["+", "Vergrößern", () => setView((v) => zoomAt(v, 1.4))],
    ["−", "Verkleinern", () => setView((v) => zoomAt(v, 1 / 1.4))],
    ["◎", "Zu mir", () => setView(limit({ x: state.x, z: state.z, zoom: Math.max(view.zoom, CLOSE_ZOOM) }))],
    ["⛶", "Ganze Region", () => setView({ x: 0, z: 0, zoom: 1 })],
  ];

  return (
    <div className="flex flex-col gap-3 lg:flex-row">
      <div className="mx-auto w-full max-w-[560px]">
        <div className="relative">
          <div
            ref={frame}
            className="relative aspect-square w-full cursor-grab touch-none select-none overflow-hidden rounded-xl border-4 border-[#5b3a21] bg-[#3da6c0] shadow-[inset_0_0_0_3px_#e9c98b] active:cursor-grabbing"
            onPointerDown={(e) => {
              if (pointers.current.size === 0) travelled.current = 0;
              pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            }}
            onPointerMove={move}
            onPointerUp={release}
            onPointerCancel={release}
            onPointerLeave={release}
            onClickCapture={(e) => {
              // a drag must not trigger fast travel
              if (travelled.current >= 5) e.stopPropagation();
              travelled.current = 0;
            }}
          >
            <div
              className="absolute"
              style={{
                width: `${view.zoom * 100}%`,
                height: `${view.zoom * 100}%`,
                left: `${50 - ((view.x + HALF) / WORLD_SIZE) * view.zoom * 100}%`,
                top: `${50 - ((view.z + HALF) / WORLD_SIZE) * view.zoom * 100}%`,
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={state.image} alt="Karte der Region Hanami" draggable={false} className="h-full w-full" style={{ imageRendering: view.zoom >= 3.4 ? "pixelated" : "auto" }} />
              {LOCATIONS.filter((l) => l.id !== "glutschrein").map((l) => {
                const known = visited.includes(l.id);
                return (
                  <button
                    key={l.id}
                    type="button"
                    style={pos(l.x, l.z)}
                    disabled={!known}
                    onMouseEnter={() => setHover(l.id)}
                    onMouseLeave={() => setHover(null)}
                    onClick={() => void engine?.fastTravel(l.id)}
                    className={`absolute -translate-x-1/2 -translate-y-[160%] whitespace-nowrap rounded-sm border-2 border-[#5b3a21] px-1.5 py-0.5 text-[11px] font-black shadow-[2px_2px_0_rgba(40,25,10,0.45)] ${
                      known ? "bg-[#fff6d5] text-[#3b2412]" : "bg-[#8d8475] text-white"
                    } ${hover === l.id ? "ring-4 ring-amber-300" : ""}`}
                  >
                    {known ? l.name : "???"}
                  </button>
                );
              })}
              <svg
                viewBox="-10 -10 20 20"
                aria-label="Du bist hier"
                style={{ ...pos(state.x, state.z), transform: `translate(-50%, -50%) rotate(${Math.PI - state.heading}rad)` }}
                className="pointer-events-none absolute h-7 w-7 animate-pulse drop-shadow"
              >
                <path d="M0 -9 L7 8 L0 4 L-7 8 Z" fill="#e11d48" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
              </svg>
            </div>
          </div>
          <div className="absolute right-2 top-2 flex flex-col gap-1">
            {tools.map(([icon, label, run]) => (
              <button
                key={label}
                type="button"
                title={label}
                aria-label={label}
                onClick={run}
                className="h-9 w-9 rounded-md border-2 border-[#5b3a21] bg-[#fff6d5] text-lg font-black leading-none text-[#3b2412] shadow-[2px_2px_0_rgba(40,25,10,0.45)] active:translate-y-px"
              >
                {icon}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] font-black text-indigo-950">
          {LEGEND.map(([color, label]) => (
            <span key={label} className="flex items-center gap-1">
              <span className="h-3 w-3 border border-[#5b3a21]" style={{ background: color }} />
              {label}
            </span>
          ))}
          <span className="font-bold opacity-70">Ziehen: bewegen · Mausrad oder zwei Finger: Zoom</span>
        </div>
      </div>
      <div className="lg:w-56">
        <p className="mb-2 text-sm font-black text-indigo-950">Schnellreise zu entdeckten Orten:</p>
        <div className="flex flex-wrap gap-2 lg:flex-col">
          {LOCATIONS.filter((l) => visited.includes(l.id)).map((l) => (
            <button key={l.id} type="button" className="btn btn-small" onMouseEnter={() => setHover(l.id)} onClick={() => void engine?.fastTravel(l.id)}>
              🧭 {l.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
