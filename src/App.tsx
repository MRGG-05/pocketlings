import { useEffect, useRef, useState } from "react";
import { Game } from "./game/game";
import { ui, useUI } from "./game/store";
import { Title, Hud, Dialog, Starter, Shop, BattleUI, Menu } from "./ui/Screens";
import { TouchControls } from "./ui/TouchControls";

export default function App() {
  const ref = useRef<HTMLDivElement>(null);
  const s = useUI();
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let game: Game | null = null;
    let dead = false;
    Game.create(ref.current!, (p, label) => ui.set({ loading: { p, label } }))
      .then((g) => {
        if (dead) { g.dispose(); return; }
        game = g;
        (window as unknown as Record<string, unknown>).__game = g; (window as unknown as Record<string, unknown>).__ui = ui;
        g.start();
        (window as unknown as Record<string, unknown>).__ready = true;
      })
      .catch((e) => { console.error(e); setErr(String(e?.stack || e)); });
    return () => { dead = true; game?.dispose(); };
  }, []);

  return (
    <div className="fixed inset-0 bg-slate-900 text-white overflow-hidden select-none touch-none" style={{ fontFamily: "'Trebuchet MS','Segoe UI',system-ui,sans-serif" }}>
      <div ref={ref} className="absolute inset-0 touch-none" />
      {s.screen === "title" && <Title />}
      {s.screen === "play" && (
        <>
          <Hud />
          <Dialog />
          <BattleUI />
          <TouchControls />
          <Starter />
          <Shop />
          <Menu />
        </>
      )}
      {s.screen === "loading" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-sky-400 to-emerald-300 z-40">
          <div className="text-5xl font-black mb-6" style={{ WebkitTextStroke: "3px #1c2b5a", paintOrder: "stroke fill" }}>POCKETLINGS</div>
          <div className="text-lg font-bold mb-3 text-slate-900">{s.loading.label}</div>
          <div className="w-80 h-3 bg-white/60 rounded-full border-2 border-slate-800 overflow-hidden"><div className="h-full bg-amber-400 transition-all" style={{ width: `${s.loading.p * 100}%` }} /></div>
        </div>
      )}
      {err && <pre className="absolute inset-0 p-4 text-red-300 text-xs overflow-auto bg-black/90 z-50">{err}</pre>}
    </div>
  );
}
