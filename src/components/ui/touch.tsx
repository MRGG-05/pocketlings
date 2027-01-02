"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useEngine } from "./common";

const pointer = () => window.matchMedia("(pointer: coarse)");
const isCoarse = () => pointer().matches;
const subscribePointer = (changed: () => void) => {
  const query = pointer();
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
};

/** Virtual joystick and buttons for touch devices. */
export function TouchControls() {
  const engine = useEngine();
  const touch = useSyncExternalStore(subscribePointer, isCoarse, () => false);
  const [run, setRun] = useState(false);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const origin = useRef<{ id: number; x: number; y: number } | null>(null);

  // 10: let go of the joystick when the controls disappear (menu, battle, dialog).
  useEffect(() => () => engine?.touchMove(0, 0, false), [engine]);

  if (!touch) return null;

  const release = () => {
    origin.current = null;
    setKnob({ x: 0, y: 0 });
    engine?.touchMove(0, 0, run);
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-10">
      <div
        className="pointer-events-auto absolute bottom-6 left-6 h-32 w-32 touch-none rounded-full border-4 border-white/80 bg-indigo-950/30 backdrop-blur-sm"
        onPointerDown={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          origin.current = { id: e.pointerId, x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const o = origin.current;
          if (!o || o.id !== e.pointerId) return;
          let x = (e.clientX - o.x) / 52;
          let y = (e.clientY - o.y) / 52;
          const len = Math.hypot(x, y);
          if (len > 1) {
            x /= len;
            y /= len;
          }
          setKnob({ x, y });
          engine?.touchMove(x, -y, run || len > 1.5);
        }}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <div
          className="absolute left-1/2 top-1/2 h-14 w-14 rounded-full border-4 border-white bg-rose-500 shadow-lg"
          style={{ transform: `translate(calc(-50% + ${knob.x * 40}px), calc(-50% + ${knob.y * 40}px))` }}
        />
      </div>
      <div className="pointer-events-auto absolute bottom-6 right-5 flex flex-col items-end gap-3">
        <button type="button" className={`touch-btn ${run ? "bg-amber-400" : "bg-white/90"}`} onClick={() => setRun(!run)}>
          🏃
        </button>
        <div className="flex gap-3">
          <button type="button" className="touch-btn bg-sky-300" onPointerDown={() => engine?.press("Space")}>
            ⤴
          </button>
          <button type="button" className="touch-btn h-20 w-20 bg-rose-400 text-2xl" onClick={() => engine?.interact()}>
            E
          </button>
        </div>
      </div>
    </div>
  );
}
