"use client";

import { useEffect, useRef, useState } from "react";
import type { Engine } from "@/game/core/engine";
import { store, useUI } from "@/game/core/store";
import { BattleScreen } from "./ui/battle";
import { EngineContext } from "./ui/common";
import { DialogBox } from "./ui/dialog";
import { Hud, Toasts } from "./ui/hud";
import { GameMenu } from "./ui/menu";
import { EvolutionBanner, Fade, SettingsOverlay, ShopOverlay, StarterOverlay } from "./ui/overlays";
import { LoadingScreen, LoadOverlay, NewGameOverlay, TitleScreen } from "./ui/screens";
import { TouchControls } from "./ui/touch";

export default function GameRoot() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [engine, setEngine] = useState<Engine | null>(null);
  const phase = useUI((s) => s.phase);
  const overlay = useUI((s) => s.overlay);
  const battle = useUI((s) => !!s.battle);
  const dialog = useUI((s) => !!s.dialog);
  const evolving = useUI((s) => !!s.evolution);

  useEffect(() => {
    let disposed = false;
    let instance: Engine | null = null;
    // A fresh canvas per engine keeps graphics contexts clean.
    const canvas = document.createElement("canvas");
    canvas.className = "game-canvas";
    canvas.setAttribute("aria-label", "Pocketlings 3D-Spielwelt");
    hostRef.current?.appendChild(canvas);
    store.set({ phase: "loading", error: null });
    void import("@/game/core/engine")
      .then(({ Engine }) => Engine.create(canvas))
      .then((e) => {
        if (disposed) e.dispose();
        else {
          instance = e;
          setEngine(e);
        }
      })
      .catch((error: unknown) => {
        console.error(error);
        store.set({
          error: `${error instanceof Error ? error.message : String(error)} – Bitte nutze einen aktuellen Browser mit WebGPU oder WebGL 2.`,
        });
      });
    return () => {
      disposed = true;
      instance?.dispose();
      canvas.remove();
      setEngine(null);
    };
  }, []);

  return (
    <EngineContext.Provider value={engine}>
      <main className="fixed inset-0 select-none overflow-hidden bg-sky-400">
        <div ref={hostRef} className="absolute inset-0" />
        {phase === "loading" && <LoadingScreen />}
        {phase === "title" && engine && <TitleScreen />}
        {phase === "play" && !battle && !evolving && (
          <>
            {!dialog && !overlay && <TouchControls />}
            <Hud />
          </>
        )}
        {battle && <BattleScreen />}
        {dialog && <DialogBox />}
        {evolving && <EvolutionBanner />}
        {overlay === "newgame" && <NewGameOverlay />}
        {overlay === "load" && <LoadOverlay />}
        {overlay === "settings" && <SettingsOverlay />}
        {overlay === "starter" && <StarterOverlay />}
        {overlay === "shop" && <ShopOverlay />}
        {overlay === "menu" && <GameMenu />}
        <Toasts />
        <Fade />
      </main>
    </EngineContext.Provider>
  );
}
