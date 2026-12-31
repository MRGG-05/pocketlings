import { useEffect, useRef, useState, type ReactNode } from "react";
import { ref, useUI } from "@/game/store";

/** True on touch-first devices, or when the URL forces it with ?touch=1. */
export function isTouchUI(): boolean {
  const q = new URLSearchParams(location.search).get("touch");
  if (q === "1") return true;
  if (q === "0") return false;
  if (typeof window === "undefined") return false;
  const coarse = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
  return coarse || (navigator.maxTouchPoints ?? 0) > 0;
}

const RADIUS = 50;

function Joystick() {
  const padRef = useRef<HTMLDivElement>(null);
  const active = useRef(false);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const pad = padRef.current;
    if (!pad) return;
    const apply = (clientX: number, clientY: number) => {
      const r = pad.getBoundingClientRect();
      let dx = (clientX - (r.left + r.width / 2)) / RADIUS;
      let dy = (clientY - (r.top + r.height / 2)) / RADIUS;
      const len = Math.hypot(dx, dy);
      if (len > 1) { dx /= len; dy /= len; }
      setKnob({ x: dx * RADIUS * 0.58, y: dy * RADIUS * 0.58 });
      // Screen y grows downward; forward is up.
      ref.game?.setTouchMove(dx, -dy);
    };
    const down = (e: PointerEvent) => {
      active.current = true;
      try { pad.setPointerCapture(e.pointerId); } catch { /* synthetic pointers have no capture */ }
      apply(e.clientX, e.clientY);
      e.preventDefault();
    };
    const move = (e: PointerEvent) => { if (active.current) apply(e.clientX, e.clientY); };
    const up = () => {
      if (!active.current) return;
      active.current = false;
      setKnob({ x: 0, y: 0 });
      ref.game?.setTouchMove(0, 0);
    };
    pad.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      pad.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      ref.game?.setTouchMove(0, 0);
    };
  }, []);

  return (
    <div
      ref={padRef}
      data-joystick="1"
      aria-label="Bewegungs-Joystick"
      className="relative rounded-full touch-none"
      style={{
        width: RADIUS * 2,
        height: RADIUS * 2,
        background: "radial-gradient(circle at 50% 45%, rgba(255,255,255,.34), rgba(255,255,255,.12) 62%, rgba(255,255,255,.05))",
        border: "3px solid rgba(28,43,90,.75)",
        boxShadow: "0 6px 0 rgba(28,43,90,.45), inset 0 2px 8px rgba(255,255,255,.35)",
      }}
    >
      <div
        className="absolute rounded-full pointer-events-none"
        style={{
          width: 46,
          height: 46,
          left: "50%",
          top: "50%",
          transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))`,
          background: "radial-gradient(circle at 40% 32%, #fff, #cfe3ff 55%, #7fa6e8)",
          border: "3px solid rgba(28,43,90,.8)",
          boxShadow: "0 4px 10px rgba(0,0,0,.35)",
        }}
      />
    </div>
  );
}

const IconRun = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 5l7 7-7 7" /><path d="M13 5l7 7-7 7" />
  </svg>
);
const IconTalk = () => (
  <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 5h16v11H11l-5 4v-4H4z" /><path d="M8 9h8M8 12h5" />
  </svg>
);
const IconMenu = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" aria-hidden="true">
    <path d="M4 6h16M4 12h16M4 18h16" />
  </svg>
);

function RoundBtn({ label, icon, onClick, tone, active, testid, small }: {
  label: string; icon: ReactNode; onClick: () => void; tone: string; active?: boolean; testid: string; small?: boolean;
}) {
  const size = small ? 58 : 80;
  return (
    <button
      type="button"
      data-testid={testid}
      aria-label={label}
      onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); onClick(); }}
      className="rounded-full font-black text-white flex flex-col items-center justify-center gap-0.5 touch-none active:translate-y-0.5"
      style={{
        width: size, height: size, background: tone,
        border: "3px solid rgba(28,43,90,.85)",
        boxShadow: active ? "0 0 0 4px rgba(255,255,255,.65), 0 3px 0 rgba(28,43,90,.6)" : "0 5px 0 rgba(28,43,90,.55)",
        textShadow: "0 2px 0 rgba(0,0,0,.25)",
      }}
    >
      {icon}
      <span style={{ fontSize: small ? 9 : 11, letterSpacing: ".02em" }}>{label}</span>
    </button>
  );
}

/** On-screen controls for touch devices: joystick, action, run toggle and menu. */
export function TouchControls() {
  const s = useUI();
  const [touch] = useState(isTouchUI);
  const [run, setRun] = useState(false);
  if (!touch || s.screen !== "play") return null;

  const overlay = !!(s.dialog || s.battle || s.menu || s.starter || s.shop);
  return (
    <div className="absolute inset-0 z-20 pointer-events-none">
      {!overlay && (
        <div className="absolute left-4 bottom-4 pointer-events-auto">
          <Joystick />
        </div>
      )}
      <div className="absolute right-3 bottom-4 flex flex-col items-end gap-2.5 pointer-events-auto">
        {!overlay && (
          <>
            <div className="flex items-end gap-2.5">
              <RoundBtn
                testid="touch-run" small label="Rennen" icon={<IconRun />} tone={run ? "#f59e0b" : "linear-gradient(#60a5fa,#2563eb)"}
                active={run}
                onClick={() => { const next = !run; setRun(next); ref.game?.setTouchRun(next); }}
              />
              <RoundBtn
                testid="touch-action" label="Aktion" icon={<IconTalk />} tone="linear-gradient(#fb7185,#e11d48)"
                onClick={() => ref.game?.touchInteract()}
              />
            </div>
          </>
        )}
        <RoundBtn
          testid="touch-menu" small label="Menü" icon={<IconMenu />} tone="linear-gradient(#34d399,#059669)"
          onClick={() => ref.game?.toggleMenu()}
        />
      </div>
    </div>
  );
}
