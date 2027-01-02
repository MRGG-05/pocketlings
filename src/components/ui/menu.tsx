"use client";

import { useState } from "react";
import { useUI, type CreatureView, type MenuTab } from "@/game/core/store";
import { ITEMS } from "@/game/data/items";
import { MOVES } from "@/game/data/moves";
import { BADGES } from "@/game/data/npcs";
import { DEX_ORDER, SPECIES } from "@/game/data/species";
import { LOCATIONS, HALF, WORLD_SIZE } from "@/game/world/layout";
import { HpBar, Modal, Portrait, StatusBadge, TypeBadge, useEngine, XpBar } from "./common";
import { GameSettingsPanel, GraphicsPanel } from "./settings";

const TABS: [MenuTab, string][] = [
  ["team", "🐾 Team"],
  ["dex", "📖 Pokemundex"],
  ["bag", "🎒 Beutel"],
  ["map", "🗺️ Karte"],
  ["quests", "🎯 Aufgaben"],
  ["graphics", "🖥️ Grafik"],
  ["game", "⚙️ Spiel"],
];

function TeamCard({ c, index, count }: { c: CreatureView; index: number; count: number }) {
  const engine = useEngine();
  const [open, setOpen] = useState(false);
  return (
    <li className="card">
      <div className="flex items-center gap-3">
        <Portrait species={c.species} shiny={c.shiny} size={84} />
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline justify-between gap-2 font-display text-lg font-bold text-indigo-950">
            <span className="truncate">
              {c.shiny && "✨ "}
              {c.name}
            </span>
            <span className="text-sm">Lv. {c.level}</span>
          </p>
          <div className="mb-1 flex flex-wrap gap-1">
            {c.types.map((t) => (
              <TypeBadge key={t} type={t} small />
            ))}
            <StatusBadge status={c.status} />
          </div>
          <HpBar hp={c.hp} maxHp={c.maxHp} showText />
          <XpBar pct={c.xpPct} />
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-small" onClick={() => setOpen(!open)}>
          {open ? "Weniger" : "Details"}
        </button>
        <button type="button" className="btn btn-small" disabled={index === 0} onClick={() => engine?.moveTeam(c.uid, -1)} aria-label="Nach oben">
          ▲
        </button>
        <button type="button" className="btn btn-small" disabled={index === count - 1} onClick={() => engine?.moveTeam(c.uid, 1)} aria-label="Nach unten">
          ▼
        </button>
        <button type="button" className="btn btn-small" disabled={count <= 1} onClick={() => engine?.toBox(c.uid)}>
          In die Box
        </button>
      </div>
      {open && (
        <div className="mt-2 rounded-xl bg-indigo-50 p-2 text-xs font-bold text-indigo-950">
          <p>
            Angriff {c.stats.atk} · Verteidigung {c.stats.def} · Initiative {c.stats.spd}
          </p>
          <ul className="mt-1 grid gap-1 sm:grid-cols-2">
            {c.moves.map((m) => (
              <li key={m.id} className="rounded-lg bg-white p-1.5" title={m.description}>
                <span className="mr-1 font-black">{m.name}</span>
                <TypeBadge type={m.type} small />
                <span className="ml-1 text-slate-500">
                  {m.power ? `St. ${m.power}` : "Status"} · AP {m.pp}/{m.maxPp}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-slate-600">{SPECIES[c.species].description}</p>
        </div>
      )}
    </li>
  );
}

function TeamTab() {
  const engine = useEngine();
  const team = useUI((s) => s.team);
  const box = useUI((s) => s.box);
  if (!team.length) return <p className="font-bold text-slate-600">Du hast noch keine Pokemuns. Besuche Professorin Ume!</p>;
  return (
    <div className="flex flex-col gap-4">
      <ul className="grid gap-3 md:grid-cols-2">
        {team.map((c, i) => (
          <TeamCard key={c.uid} c={c} index={i} count={team.length} />
        ))}
      </ul>
      <div>
        <h3 className="mb-2 font-display text-lg font-bold text-indigo-950">Box ({box.length})</h3>
        {box.length === 0 && <p className="text-sm font-bold text-slate-500">Weitere Fänge landen hier, wenn dein Team voll ist.</p>}
        <div className="flex flex-wrap gap-2">
          {box.map((c) => (
            <button key={c.uid} type="button" className="card flex flex-col items-center !p-2" onClick={() => engine?.fromBox(c.uid)} title="Ins Team holen">
              <Portrait species={c.species} shiny={c.shiny} size={56} />
              <span className="text-xs font-black text-indigo-950">
                {c.name} Lv.{c.level}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function DexTab() {
  const seen = useUI((s) => s.seen);
  const caught = useUI((s) => s.caught);
  const [selected, setSelected] = useState<string | null>(null);
  const spec = selected ? SPECIES[selected] : null;
  const known = selected ? seen.includes(selected) || caught.includes(selected) : false;
  const owned = selected ? caught.includes(selected) : false;
  return (
    <div className="flex flex-col gap-3 lg:flex-row">
      <div className="flex-1">
        <p className="mb-2 text-sm font-black text-indigo-950">
          Gesehen: {seen.length} · Gefangen: {caught.length} / {DEX_ORDER.length}
        </p>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {DEX_ORDER.map((id) => {
            const s = SPECIES[id];
            const isSeen = seen.includes(id) || caught.includes(id);
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSelected(id)}
                className={`card flex flex-col items-center !p-1.5 ${selected === id ? "ring-4 ring-amber-400" : ""} ${caught.includes(id) ? "!bg-amber-50" : ""}`}
              >
                <span className="self-start text-[10px] font-black text-slate-500">
                  #{String(s.dex).padStart(3, "0")} {caught.includes(id) && "🔴"}
                </span>
                <Portrait species={id} size={60} silhouette={!isSeen} />
                <span className="text-[11px] font-black text-indigo-950">{isSeen ? s.name : "???"}</span>
              </button>
            );
          })}
        </div>
      </div>
      {spec && (
        <aside className="card h-fit lg:sticky lg:top-0 lg:w-72">
          <div className="flex flex-col items-center text-center">
            <Portrait species={spec.id} size={160} silhouette={!known} />
            <p className="font-display text-xl font-bold text-indigo-950">{known ? spec.name : "???"}</p>
            {known && (
              <div className="my-1 flex gap-1">
                {spec.types.map((t) => (
                  <TypeBadge key={t} type={t} />
                ))}
              </div>
            )}
            <p className="text-sm font-bold text-slate-700">{owned ? spec.description : "Fange dieses Pokemun, um mehr zu erfahren."}</p>
            <p className="mt-2 text-xs font-extrabold text-indigo-900">📍 {spec.habitat}</p>
            {owned && (
              <p className="text-xs font-bold text-slate-500">
                Größe {spec.height} m · Gewicht {spec.weight} kg
                {spec.evolvesTo && ` · Entwickelt sich ab Lv. ${spec.evolvesTo.level}`}
              </p>
            )}
          </div>
        </aside>
      )}
    </div>
  );
}

function BagTab() {
  const engine = useEngine();
  const inventory = useUI((s) => s.inventory);
  const money = useUI((s) => s.money);
  const team = useUI((s) => s.team);
  const [using, setUsing] = useState<string | null>(null);
  const items = Object.entries(inventory).filter(([id, n]) => n > 0 && ITEMS[id]);
  return (
    <div>
      <p className="mb-3 text-sm font-black text-indigo-950">💰 {money.toLocaleString("de-DE")} ¥</p>
      {items.length === 0 && <p className="font-bold text-slate-600">Dein Beutel ist leer.</p>}
      <ul className="grid gap-2 sm:grid-cols-2">
        {items.map(([id, n]) => (
          <li key={id} className="card flex items-center gap-3 !py-2">
            <span className="text-2xl">{ITEMS[id].icon}</span>
            <div className="flex-1">
              <p className="font-display font-bold text-indigo-950">
                {ITEMS[id].name} <span className="text-sm text-slate-500">× {n}</span>
              </p>
              <p className="text-xs font-bold text-slate-600">{ITEMS[id].description}</p>
            </div>
            {ITEMS[id].kind !== "ball" && (
              <button type="button" className={`btn btn-small ${using === id ? "btn-primary" : ""}`} onClick={() => setUsing(using === id ? null : id)}>
                Benutzen
              </button>
            )}
          </li>
        ))}
      </ul>
      {using && inventory[using] > 0 && (
        <div className="mt-3 rounded-2xl border-[3px] border-indigo-950 bg-amber-50 p-3">
          <p className="mb-2 text-sm font-black text-indigo-950">{ITEMS[using].name} für:</p>
          <div className="flex flex-wrap gap-2">
            {team.map((c) => (
              <button key={c.uid} type="button" className="card flex w-40 flex-col items-center !p-2" onClick={() => engine?.useItemOutside(using, c.uid)}>
                <Portrait species={c.species} shiny={c.shiny} size={52} />
                <span className="text-xs font-black">
                  {c.name} Lv.{c.level}
                </span>
                <HpBar hp={c.hp} maxHp={c.maxHp} />
                <StatusBadge status={c.status} />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function MapTab() {
  const engine = useEngine();
  const visited = useUI((s) => s.visited);
  const state = engine?.getMapState();
  const [hover, setHover] = useState<string | null>(null);
  if (!state) return null;
  const pos = (x: number, z: number) => ({ left: `${((x + HALF) / WORLD_SIZE) * 100}%`, top: `${((z + HALF) / WORLD_SIZE) * 100}%` });
  return (
    <div className="flex flex-col gap-3 lg:flex-row">
      <div className="relative mx-auto aspect-square w-full max-w-[560px] overflow-hidden rounded-3xl border-4 border-indigo-950 bg-sky-500">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={state.image} alt="Karte der Region Hanami" className="h-full w-full" />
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
              className={`absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border-2 border-indigo-950 px-2 py-0.5 text-[11px] font-black shadow transition-transform hover:scale-110 ${
                known ? "bg-white text-indigo-950" : "bg-slate-500/80 text-white"
              } ${hover === l.id ? "ring-4 ring-amber-300" : ""}`}
            >
              {known ? l.name : "???"}
            </button>
          );
        })}
        <span style={pos(state.x, state.z)} className="absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 animate-pulse rounded-full border-[3px] border-white bg-rose-600" />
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

function QuestTab() {
  const caught = useUI((s) => s.caught);
  const badges = useUI((s) => s.badges);
  const visited = useUI((s) => s.visited);
  const flags = useUI((s) => s.flags);
  const quests: [string, boolean, string][] = [
    ["Der erste Partner", !!flags.starter, "Sprich mit Professorin Ume in Sakurahain."],
    ["Neue Freunde", caught.length >= 2, "Fange ein wildes Pokemun."],
    ["Licht am Meer", visited.includes("moewenkap"), "Besuche den Leuchtturm am Möwenkap."],
    ["Die acht Arenen", badges.length >= Object.keys(BADGES).length, `Gewinne alle Siegel: Wald, Hafen, Wüste, Gipfel, Voltheim, Nebelmoor, Aschekegel und Frostdorf. ${badges.length}/${Object.keys(BADGES).length}`],
    ["Wächter des Glutbergs", !!flags.ignaron, "Mit drei Siegeln kannst du den Glutschrein wecken."],
    ["Wolkendrache", !!flags.nimbara, "Ein Geheimnis am Möwenkap bei Regen (ab zwei Siegeln)."],
    ["Pokemundex-Forscher", caught.length >= 15, `Fange 15 Arten. ${Math.min(caught.length, 15)}/15`],
    ["Weltentdecker", visited.length >= LOCATIONS.length, `Entdecke alle Orte. ${Math.min(visited.length, LOCATIONS.length)}/${LOCATIONS.length}`],
  ];
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-4 gap-2">
        {Object.entries(BADGES).map(([id, b]) => (
          <div key={id} className={`card flex flex-col items-center !p-2 ${badges.includes(id) ? "!bg-amber-100" : "opacity-45 grayscale"}`}>
            <span className="text-3xl">{b.icon}</span>
            <span className="text-center text-[11px] font-black text-indigo-950">{b.name}</span>
          </div>
        ))}
      </div>
      <ul className="flex flex-col gap-2">
        {quests.map(([title, done, text]) => (
          <li key={title} className={`card !py-2 ${done ? "!bg-emerald-50" : ""}`}>
            <p className="font-display font-bold text-indigo-950">
              {done ? "✅" : "⬜"} {title}
            </p>
            <p className="text-xs font-bold text-slate-600">{text}</p>
          </li>
        ))}
      </ul>
      <p className="text-xs font-bold text-slate-500">
        Attacken im Spiel: {Object.keys(MOVES).length} · Arten: {DEX_ORDER.length}
      </p>
    </div>
  );
}

export function GameMenu() {
  const engine = useEngine();
  const tab = useUI((s) => s.menuTab);
  return (
    <Modal title="Menü" wide onClose={() => engine?.closeOverlay()}>
      <nav className="sticky top-0 z-10 -mx-1 mb-3 flex gap-1.5 overflow-x-auto bg-[var(--panel-bg)] px-1 pb-2">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" className={`btn btn-small whitespace-nowrap ${tab === id ? "btn-primary" : ""}`} onClick={() => engine?.setMenuTab(id)}>
            {label}
          </button>
        ))}
      </nav>
      <div className="min-h-[50vh]">
        {tab === "team" && <TeamTab />}
        {tab === "dex" && <DexTab />}
        {tab === "bag" && <BagTab />}
        {tab === "map" && <MapTab />}
        {tab === "quests" && <QuestTab />}
        {tab === "graphics" && <GraphicsPanel />}
        {tab === "game" && <GameSettingsPanel />}
      </div>
    </Modal>
  );
}
