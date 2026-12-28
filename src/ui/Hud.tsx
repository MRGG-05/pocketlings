import { useEffect, useRef } from "react";
import type { Engine } from "../game/engine";
import { TRAINERS } from "../game/data";
import { stats, monName } from "../game/logic";
import type { UIState } from "../game/store";
import { SEASONS } from "../game/world/environment";
import { HALF, WORLD } from "../game/world/map";
import { MAP_PX, mapImage } from "./mapImage";
import { Btn, HpBar, panel } from "./parts";

const WICON: Record<string, string> = { sonnig: "☀️", bewölkt: "⛅", regen: "🌧️", nebel: "🌫️" };
const SICON = ["🌸", "🌿", "🍁", "❄️"];

function Minimap({ engine, hud }: { engine: Engine; hud: UIState["hud"] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    void mapImage().then((img) => {
      const g = ref.current?.getContext("2d");
      if (!g) return;
      const size = 168;
      const view = 90; // Kartenpixel
      const k = MAP_PX / WORLD;
      const cx = (hud.x + HALF) * k;
      const cy = (hud.z + HALF) * k;
      g.clearRect(0, 0, size, size);
      g.save();
      g.beginPath();
      g.arc(size / 2, size / 2, size / 2, 0, 7);
      g.clip();
      g.translate(size / 2, size / 2);
      g.rotate(hud.yaw);
      g.scale(size / view, size / view);
      g.drawImage(img, -cx, -cy);
      for (const w of engine.wild) {
        const p = w.rig.root.position;
        g.fillStyle = "#e11d48";
        g.beginPath();
        g.arc((p.x - hud.x) * k, (p.z - hud.z) * k, 1.6, 0, 7);
        g.fill();
      }
      g.restore();
      g.fillStyle = "#fff";
      g.strokeStyle = "#1c1430";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(size / 2, size / 2 - 9);
      g.lineTo(size / 2 + 6, size / 2 + 7);
      g.lineTo(size / 2 - 6, size / 2 + 7);
      g.closePath();
      g.stroke();
      g.fill();
    });
  }, [engine, hud]);
  return <canvas ref={ref} width={168} height={168} className="h-28 w-28 rounded-full border-4 border-[#1c1430] bg-sky-500 shadow-lg sm:h-40 sm:w-40" aria-label="Minimap" />;
}

export function Hud({ engine, ui }: { engine: Engine; ui: UIState }) {
  const h = ui.hud;
  const save = engine.save;
  const hh = Math.floor(h.hour);
  const mm = Math.floor((h.hour % 1) * 6) * 10;
  const next = TRAINERS.find((t) => t.badge && !save.beaten.includes(t.id));
  const quest = !save.party.length
    ? "Sprich mit Professorin Linde."
    : next
      ? `Besiege ${next.name} (${next.badge})`
      : save.caught.length < 17
        ? `Vervollständige den Pocketdex (${save.caught.length}/17)`
        : "Du bist ein wahrer Meister!";

  return (
    <>
      <div className="pointer-events-none absolute left-3 top-3 z-10 flex max-w-[55%] flex-col gap-2">
        <div className={`${panel} px-3 py-2`}>
          <div className="text-base font-black sm:text-lg">{h.biome}</div>
          <div className="text-xs font-bold sm:text-sm">
            {String(hh).padStart(2, "0")}:{String(mm).padStart(2, "0")} · {SICON[h.season]} {SEASONS[h.season]} · {WICON[h.weather]} {h.weather}
          </div>
        </div>
        <div className={`${panel} px-3 py-2 text-xs font-bold sm:text-sm`}>
          🎯 {quest}
          <div>🏅 {save.badges.length}/4 · 💰 {save.money} ¥</div>
        </div>
        {engine.settings.showFps && <div className="text-xs font-black text-white [text-shadow:0_1px_3px_#000]">{h.fps} FPS · {ui.backend}</div>}
      </div>
      <div className="absolute right-3 top-3 z-10 flex flex-col items-end gap-2">
        <Minimap engine={engine} hud={h} />
      </div>
      <div className="pointer-events-none absolute bottom-20 left-3 z-10 hidden w-48 flex-col gap-1 sm:flex">
        {save.party.map((m) => (
          <div key={m.uid} className={`${panel} px-2 py-1 !shadow-[0_3px_0_#1c1430]`}>
            <div className="flex justify-between text-xs font-black">
              <span>{monName(m)}</span>
              <span>Lv {m.lvl}</span>
            </div>
            <HpBar hp={m.hp} max={stats(m).maxHp} />
          </div>
        ))}
      </div>
      <nav className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 gap-1.5 whitespace-nowrap sm:gap-2" aria-label="Menüleiste">
        <Btn onClick={() => engine.openMenu("team")} color="bg-emerald-300">Team<span className="hidden sm:inline"> (T)</span></Btn>
        <Btn onClick={() => engine.openMenu("bag")} color="bg-amber-300">Beutel<span className="hidden sm:inline"> (I)</span></Btn>
        <Btn onClick={() => engine.openMenu("dex")} color="bg-rose-300">Dex<span className="hidden sm:inline"> (P)</span></Btn>
        <Btn onClick={() => engine.openMenu("map")} color="bg-sky-300">Karte<span className="hidden sm:inline"> (M)</span></Btn>
        <Btn onClick={() => engine.openMenu("pause")} label="Menü">☰</Btn>
      </nav>
      {ui.prompt && !ui.dialog && (
        <div className="absolute bottom-24 left-1/2 z-10 -translate-x-1/2">
          <Btn onClick={() => engine.interact()} color="bg-yellow-300" className="whitespace-nowrap">
            <kbd className="mr-2 rounded border-2 border-[#1c1430] bg-white px-1.5">E</kbd>
            {ui.prompt}
          </Btn>
        </div>
      )}
    </>
  );
}
