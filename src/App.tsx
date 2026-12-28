import { useEffect, useRef, useState } from "react";
import { Game } from "./game/game";

export default function App() {
  const ref = useRef<HTMLDivElement>(null);
  const [prog, setProg] = useState({ p: 0, label: "Start …" });
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let game: Game | null = null;
    let dead = false;
    Game.create(ref.current!, (p, label) => setProg({ p, label }))
      .then((g) => {
        if (dead) { g.dispose(); return; }
        game = g;
        (window as unknown as Record<string, unknown>).__game = g;
        g.start();
        (window as unknown as Record<string, unknown>).__ready = true;
      })
      .catch((e) => { console.error(e); setErr(String(e?.stack || e)); });
    return () => { dead = true; game?.dispose(); };
  }, []);

  return (
    <div className="fixed inset-0 bg-slate-900 text-white overflow-hidden">
      <div ref={ref} className="absolute inset-0" />
      {prog.p < 1 && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/90">
          <div className="text-xl mb-3">{prog.label}</div>
          <div className="w-72 h-2 bg-slate-700 rounded"><div className="h-2 bg-emerald-400 rounded" style={{ width: `${prog.p * 100}%` }} /></div>
        </div>
      )}
      {err && <pre className="absolute inset-0 p-4 text-red-300 text-xs overflow-auto bg-black/80">{err}</pre>}
    </div>
  );
}
