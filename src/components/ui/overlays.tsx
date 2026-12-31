"use client";

import { useState } from "react";
import { useUI } from "@/game/core/store";
import { ITEMS, SHOP_ITEMS } from "@/game/data/items";
import { SPECIES, STARTERS } from "@/game/data/species";
import { Modal, Portrait, TypeBadge, useEngine } from "./common";
import { GameSettingsPanel, GraphicsPanel } from "./settings";

export function StarterOverlay() {
  const engine = useEngine();
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <Modal title="Wähle deinen Partner!" wide>
      <div className="grid gap-3 sm:grid-cols-3">
        {STARTERS.map((id) => {
          const s = SPECIES[id];
          const active = selected === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                engine?.playUi("click");
                setSelected(id);
              }}
              className={`card flex flex-col items-center !p-4 text-center transition-transform ${active ? "scale-[1.03] ring-4 ring-amber-400" : "hover:-translate-y-1"}`}
              style={{ background: `linear-gradient(180deg, ${s.color}55, #fff 65%)` }}
            >
              <Portrait species={id} size={150} />
              <p className="font-display text-2xl font-bold text-indigo-950">{s.name}</p>
              <div className="my-1 flex gap-1">
                {s.types.map((t) => (
                  <TypeBadge key={t} type={t} />
                ))}
              </div>
              <p className="text-xs font-bold text-slate-700">{s.description}</p>
            </button>
          );
        })}
      </div>
      <button type="button" className="btn btn-primary btn-big mt-4 w-full" disabled={!selected} onClick={() => selected && engine?.chooseStarter(selected)}>
        {selected ? `${SPECIES[selected].name}, ich wähle dich!` : "Tippe auf ein Pocketling"}
      </button>
    </Modal>
  );
}

export function ShopOverlay() {
  const engine = useEngine();
  const money = useUI((s) => s.money);
  const inventory = useUI((s) => s.inventory);
  return (
    <Modal title="Pocket-Laden" onClose={() => engine?.closeOverlay()}>
      <p className="mb-3 text-sm font-black text-indigo-950">💰 Dein Geld: {money.toLocaleString("de-DE")} ¥</p>
      <ul className="flex flex-col gap-2">
        {SHOP_ITEMS.map((id) => {
          const item = ITEMS[id];
          return (
            <li key={id} className="card flex flex-wrap items-center gap-3 !py-2">
              <span className="text-2xl">{item.icon}</span>
              <div className="min-w-[140px] flex-1">
                <p className="font-display font-bold text-indigo-950">{item.name}</p>
                <p className="text-xs font-bold text-slate-600">
                  {item.description} · Besitz: {inventory[id] ?? 0}
                </p>
              </div>
              <span className="text-sm font-black text-indigo-950">{item.price} ¥</span>
              <div className="flex gap-1.5">
                <button type="button" className="btn btn-small btn-primary" disabled={money < item.price} onClick={() => engine?.buy(id, 1)}>
                  ×1
                </button>
                <button type="button" className="btn btn-small" disabled={money < item.price * 5} onClick={() => engine?.buy(id, 5)}>
                  ×5
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}

export function SettingsOverlay() {
  const engine = useEngine();
  const [tab, setTab] = useState<"graphics" | "game">("graphics");
  return (
    <Modal title="Einstellungen" wide onClose={() => engine?.closeOverlay()}>
      <div className="mb-3 flex gap-2">
        <button type="button" className={`btn btn-small ${tab === "graphics" ? "btn-primary" : ""}`} onClick={() => setTab("graphics")}>
          🖥️ Erweiterte Grafik
        </button>
        <button type="button" className={`btn btn-small ${tab === "game" ? "btn-primary" : ""}`} onClick={() => setTab("game")}>
          🔊 Ton & Steuerung
        </button>
      </div>
      {tab === "graphics" ? <GraphicsPanel /> : <GameSettingsPanel />}
    </Modal>
  );
}

export function EvolutionBanner() {
  const evolution = useUI((s) => s.evolution);
  if (!evolution) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-6 z-30 flex justify-center px-3">
      <div className="panel pop-in px-6 py-4 text-center">
        <p className="font-display text-xl font-bold text-indigo-950">
          {evolution.to ? `🎉 ${evolution.from} hat sich zu ${evolution.to} entwickelt!` : `Nanu? ${evolution.from} entwickelt sich!`}
        </p>
      </div>
    </div>
  );
}

export function Fade() {
  const fade = useUI((s) => s.fade);
  return <div className={`pointer-events-none absolute inset-0 z-40 bg-indigo-950 transition-opacity duration-300 ${fade ? "opacity-100" : "opacity-0"}`} />;
}
