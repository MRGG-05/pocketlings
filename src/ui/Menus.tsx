import { useEffect, useRef, useState } from "react";
import { ITEMS, SPECIES, STARTERS, TYPE_COLOR, species, type ItemId } from "../game/data";
import type { Engine } from "../game/engine";
import { monName, stats, xpNeeded } from "../game/logic";
import type { UIState } from "../game/store";
import { HALF, POIS, WORLD } from "../game/world/map";
import { mapImage, MAP_PX } from "./mapImage";
import { SettingsMenu } from "./Settings";
import { Btn, HpBar, Modal, TypeBadge } from "./parts";

function Team({ engine }: { engine: Engine }) {
  const { party, box, bag } = engine.save;
  return (
    <div className="space-y-2">
      {party.map((m, i) => (
        <div key={m.uid} className="rounded-xl border-[3px] border-[#1c1430] bg-white p-2">
          <div className="flex items-center justify-between gap-2 font-black">
            <span>{monName(m)} <span className="text-sm">Lv {m.lvl}</span></span>
            <TypeBadge sp={m.sp} />
          </div>
          <HpBar hp={m.hp} max={stats(m).maxHp} />
          <div className="text-xs font-bold">{m.hp}/{stats(m).maxHp} KP · EP {m.xp}/{xpNeeded(m.lvl)}</div>
          <div className="mt-2 flex flex-wrap gap-2 text-sm">
            {i > 0 && <Btn onClick={() => engine.setLead(i)} color="bg-emerald-300">An die Spitze</Btn>}
            {(["trank", "supertrank", "beleber"] as ItemId[]).filter((k) => bag[k] > 0).map((k) => (
              <Btn key={k} onClick={() => engine.useOnMon(k, i)}>{ITEMS[k].name} ×{bag[k]}</Btn>
            ))}
          </div>
        </div>
      ))}
      {box.length > 0 && (
        <>
          <h3 className="pt-2 font-black">Box ({box.length}) – Antippen tauscht mit dem letzten Teammitglied</h3>
          <div className="flex flex-wrap gap-2">
            {box.map((m, i) => (
              <Btn key={m.uid} onClick={() => engine.swapBox(i)}>{monName(m)} Lv {m.lvl}</Btn>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function Bag({ engine, shop }: { engine: Engine; shop?: boolean }) {
  const { bag, money } = engine.save;
  return (
    <div className="space-y-2">
      <div className="font-black">💰 {money} ¥</div>
      {(Object.keys(ITEMS) as ItemId[]).map((id) => (
        <div key={id} className="flex items-center justify-between gap-2 rounded-xl border-[3px] border-[#1c1430] bg-white p-2">
          <div>
            <div className="font-black">{ITEMS[id].name} ×{bag[id]}</div>
            <div className="text-xs font-bold opacity-70">{ITEMS[id].desc}</div>
          </div>
          {shop && <Btn disabled={money < ITEMS[id].price} onClick={() => engine.buy(id)} color="bg-amber-300">{ITEMS[id].price} ¥</Btn>}
        </div>
      ))}
      {!shop && <p className="text-sm font-bold">Heilitems benutzt du im Team-Menü oder im Kampf.</p>}
    </div>
  );
}

function Dex({ engine }: { engine: Engine }) {
  const { seen, caught } = engine.save;
  return (
    <>
      <p className="mb-2 font-black">Gesehen {seen.length} · Gefangen {caught.length} / {SPECIES.length}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {SPECIES.map((s) => {
          const known = seen.includes(s.id);
          const got = caught.includes(s.id);
          return (
            <div key={s.id} className="flex gap-3 rounded-xl border-[3px] border-[#1c1430] bg-white p-2">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-[3px] border-[#1c1430] font-black text-white" style={{ background: known ? TYPE_COLOR[s.type] : "#94a3b8" }}>
                {got ? "★" : known ? "◎" : "?"}
              </div>
              <div>
                <div className="font-black">#{String(s.id).padStart(2, "0")} {known ? s.name : "???"}</div>
                {known && <TypeBadge sp={s.id} />}
                <div className="text-xs font-bold opacity-70">
                  {got ? s.desc : known ? "Fange es für mehr Infos." : "Noch unbekannt."}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

function WorldMap({ engine }: { engine: Engine }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    void mapImage().then((img) => ref.current?.getContext("2d")?.drawImage(img, 0, 0));
  }, []);
  const pct = (v: number) => `${((v + HALF) / WORLD) * 100}%`;
  return (
    <>
      <div className="relative mx-auto aspect-square w-full max-w-[62vh]">
        <canvas ref={ref} width={MAP_PX} height={MAP_PX} className="h-full w-full rounded-xl border-[3px] border-[#1c1430]" aria-label="Weltkarte" />
        {POIS.map((p) => {
          const known = engine.save.discovered.includes(p.id);
          return (
            <button
              type="button"
              key={p.id}
              disabled={!known}
              onClick={() => engine.travel(p.id)}
              className="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border-2 border-[#1c1430] bg-white px-2 text-[10px] font-black enabled:hover:bg-yellow-300 disabled:opacity-60 sm:text-xs"
              style={{ left: pct(p.x), top: pct(p.z) }}
            >
              {known ? p.name : "?"}
            </button>
          );
        })}
        <div className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-rose-600" style={{ left: pct(engine.pos.x), top: pct(engine.pos.z) }} />
      </div>
      <p className="mt-2 text-center text-sm font-bold">Entdeckte Orte antippen, um dorthin zu reisen.</p>
    </>
  );
}

function Starter({ engine }: { engine: Engine }) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {STARTERS.map((id) => {
        const s = species(id);
        return (
          <button type="button" key={id} onClick={() => engine.chooseStarter(id)} className="rounded-2xl border-[3px] border-[#1c1430] bg-white p-3 text-center shadow-[0_4px_0_#1c1430] transition hover:-translate-y-1">
            <div className="mx-auto mb-2 flex h-20 w-20 items-center justify-center rounded-full border-[3px] border-[#1c1430] text-4xl" style={{ background: TYPE_COLOR[s.type] }}>
              {id === 1 ? "🌱" : id === 3 ? "🔥" : "💧"}
            </div>
            <div className="text-lg font-black">{s.name}</div>
            <TypeBadge sp={id} />
            <p className="mt-2 text-xs font-bold">{s.desc}</p>
          </button>
        );
      })}
    </div>
  );
}

function Pause({ engine }: { engine: Engine }) {
  const [help, setHelp] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      <Btn onClick={() => engine.openMenu(null)} color="bg-emerald-300">Weiterspielen</Btn>
      <Btn onClick={() => engine.persist(true)}>Speichern</Btn>
      <Btn onClick={() => engine.openMenu("settings")} color="bg-sky-300">Grafik & Einstellungen</Btn>
      <Btn onClick={() => setHelp(!help)} color="bg-amber-200">Steuerung</Btn>
      {help && (
        <ul className="space-y-1 text-sm font-bold">
          <li>WASD / Pfeile: laufen · Shift: rennen · Leertaste: springen</li>
          <li>Maus ziehen oder Q/R: Kamera · Mausrad: Zoom</li>
          <li>E: sprechen / herausfordern · T Team · I Beutel · P Dex · M Karte</li>
          <li>Touch: links ziehen = laufen, rechts ziehen = Kamera</li>
        </ul>
      )}
    </div>
  );
}

export function Menus({ engine, ui }: { engine: Engine; ui: UIState }) {
  const close = () => engine.openMenu(null);
  switch (ui.menu) {
    case "pause": return <Modal title="Menü" onClose={close}><Pause engine={engine} /></Modal>;
    case "team": return <Modal title="Dein Team" onClose={close}><Team engine={engine} /></Modal>;
    case "bag": return <Modal title="Beutel" onClose={close}><Bag engine={engine} /></Modal>;
    case "shop": return <Modal title="Laden" onClose={close}><Bag engine={engine} shop /></Modal>;
    case "dex": return <Modal title="Pocketdex" onClose={close} wide><Dex engine={engine} /></Modal>;
    case "map": return <Modal title="Weltkarte" onClose={close} wide><WorldMap engine={engine} /></Modal>;
    case "settings": return <Modal title="Erweiterte Grafik-Einstellungen" onClose={close} wide><SettingsMenu engine={engine} /></Modal>;
    case "starter": return <Modal title="Wähle deinen Partner" wide><Starter engine={engine} /></Modal>;
    default: return null;
  }
}
