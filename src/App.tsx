import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Engine } from "./game/engine";
import { BattleUI } from "./ui/Battle";
import { Hud } from "./ui/Hud";
import { Menus } from "./ui/Menus";
import { Btn, panel } from "./ui/parts";

function Game({ engine }: { engine: Engine }) {
  const ui = useSyncExternalStore(engine.store.subscribe, engine.store.get);
  const d = ui.dialog;
  return (
    <>
      {ui.screen === "loading" && (
        <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-gradient-to-b from-sky-400 to-emerald-300 p-6 text-center">
          <h1 className="text-5xl font-black text-yellow-300 [-webkit-text-stroke:2px_#1c1430]">Pocketlings</h1>
          <div className="h-5 w-72 overflow-hidden rounded-full border-[3px] border-[#1c1430] bg-white">
            <div className="h-full bg-amber-400 transition-all" style={{ width: `${ui.progress * 100}%` }} />
          </div>
          <p className="font-bold text-[#1c1430]" role="status">{ui.loadingText}</p>
        </div>
      )}
      {ui.screen === "error" && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-900 p-6">
          <div className={`${panel} max-w-md p-5 text-center`}>
            <h2 className="text-xl font-black">Grafik konnte nicht starten</h2>
            <p className="my-3 text-sm font-bold">{ui.loadingText}</p>
            <Btn color="bg-amber-300" onClick={() => (location.search = "?webgl&preset=niedrig")}>Sicher starten (WebGL, Niedrig)</Btn>
          </div>
        </div>
      )}
      {ui.screen === "title" && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-between bg-gradient-to-b from-[#1c1430]/40 via-transparent to-[#1c1430]/60 p-6 text-center">
          <div className="mt-[6vh]">
            <h1 className="text-6xl font-black tracking-tight text-yellow-300 drop-shadow-[0_6px_0_#1c1430] [-webkit-text-stroke:3px_#1c1430] [paint-order:stroke_fill] sm:text-8xl">Pocketlings</h1>
            <p className="mt-2 text-lg font-extrabold text-white [text-shadow:0_2px_6px_#000]">Ein Inselabenteuer durch alle Jahreszeiten</p>
          </div>
          <div className="mb-[5vh] flex flex-col items-center gap-3">
            {ui.hasSave && <Btn color="bg-emerald-300" className="w-64 text-xl" onClick={() => engine.start(true)}>Weiterspielen</Btn>}
            <Btn
              color="bg-yellow-300"
              className="w-64 text-xl"
              onClick={() => {
                if (!ui.hasSave || window.confirm("Neues Spiel beginnen? Der alte Spielstand wird beim nächsten Speichern überschrieben.")) engine.start(false);
              }}
            >
              Neues Spiel
            </Btn>
            <span className="rounded-full bg-black/50 px-3 py-1 text-xs font-bold text-white">Renderer: {ui.backend}</span>
          </div>
        </div>
      )}
      {ui.screen === "play" && (
        <>
          {ui.battle ? <BattleUI engine={engine} view={ui.battle} /> : <Hud engine={engine} ui={ui} />}
          <Menus engine={engine} ui={ui} />
          {d && (
            <button type="button" onClick={() => engine.advance()} className={`${panel} absolute bottom-20 left-1/2 z-30 w-[min(92%,46rem)] -translate-x-1/2 p-4 text-left`}>
              <span className="mb-1 inline-block rounded-full border-2 border-[#1c1430] bg-sky-300 px-3 text-sm font-black">{d.name}</span>
              <span className="block text-base font-extrabold sm:text-lg">{d.lines[d.index]}</span>
              <span className="block text-right text-xs font-black opacity-60">E / Antippen ▶</span>
            </button>
          )}
          {ui.toast && (
            <div key={ui.toast.id} role="status" className={`${panel} absolute left-1/2 top-24 z-40 w-max max-w-[92%] -translate-x-1/2 bg-yellow-200 px-4 py-2 font-black`}>
              {ui.toast.text}
            </div>
          )}
        </>
      )}
    </>
  );
}

export default function App() {
  const host = useRef<HTMLDivElement>(null);
  const [engine, setEngine] = useState<Engine | null>(null);

  useEffect(() => {
    const e = new Engine();
    setEngine(e);
    (window as unknown as { __pocketlings: Engine }).__pocketlings = e;
    e.init(host.current!).catch((err: unknown) => {
      console.error(err);
      e.store.set({ screen: "error", loadingText: String(err) });
    });
    return () => e.dispose();
  }, []);

  return (
    <main className="fixed inset-0 select-none overflow-hidden bg-[#1c1430] font-[ui-rounded,'Nunito',system-ui,sans-serif]">
      <div ref={host} className="absolute inset-0" />
      {engine && <Game engine={engine} />}
    </main>
  );
}
