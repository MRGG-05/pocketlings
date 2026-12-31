import { isTouchUI } from "./TouchControls";
import { useState } from "react";
import { ui, useUI, ref, type MiniMon } from "../game/store";
import { settings, PRESETS, type GfxSettings } from "../game/settings";
import { SPECIES, TYPE_INFO, MOVES, maxHp, nameOf, type TypeId } from "../game/data";

const hex = (n: number) => "#" + n.toString(16).padStart(6, "0");
export const Avatar = ({ sp, size = 44 }: { sp: string; size?: number }) => {
  const l = SPECIES[sp].look;
  return (
    <div className="rounded-full shrink-0 border-2 border-slate-800 shadow-inner flex items-center justify-center font-black text-white/90"
      style={{ width: size, height: size, background: `radial-gradient(circle at 35% 30%, ${hex(l.c2)}, ${hex(l.c1)} 65%)`, fontSize: size * 0.4, textShadow: "0 1px 2px #0006" }}>
      {SPECIES[sp].name[0]}
    </div>
  );
};
export const TypeChip = ({ t }: { t: TypeId }) => (
  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold text-white border border-black/20" style={{ background: TYPE_INFO[t].color }}>{TYPE_INFO[t].name}</span>
);
export const HpBar = ({ hp, max }: { hp: number; max: number }) => {
  const f = Math.max(0, Math.min(1, hp / max));
  return (
    <div className="h-2.5 w-full bg-slate-800/80 rounded-full overflow-hidden border border-black/40">
      <div className="h-full transition-all duration-500" style={{ width: `${f * 100}%`, background: f > 0.5 ? "#3ddc6b" : f > 0.2 ? "#ffd23a" : "#ff4a4a" }} />
    </div>
  );
};
const Panel = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <div className={`bg-white/90 backdrop-blur text-slate-900 rounded-2xl border-4 border-slate-800 shadow-[0_6px_0_rgba(0,0,0,0.35)] ${className}`}>{children}</div>
);
const Btn = ({ children, onClick, color = "bg-sky-500", disabled, className = "" }: { children: React.ReactNode; onClick?: () => void; color?: string; disabled?: boolean; className?: string }) => (
  <button disabled={disabled} onClick={onClick} className={`${color} ${className} text-white font-extrabold rounded-xl px-4 py-2.5 border-b-4 border-black/30 active:translate-y-0.5 active:border-b-2 disabled:opacity-40 hover:brightness-110 transition`}>{children}</button>
);

// ------------------------------------------------------------------ title
export function Title() {
  const s = useUI();
  const [gfx, setGfx] = useState(false);
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-between py-10 pointer-events-none">
      <div className="text-center mt-6 select-none">
        <div className="text-6xl md:text-8xl font-black tracking-tight" style={{ color: "#fff", WebkitTextStroke: "6px #1c2b5a", paintOrder: "stroke fill", textShadow: "0 8px 0 #1c2b5a, 0 14px 30px rgba(0,0,0,.4)" }}>
          POCKET<span style={{ color: "#ffd84a" }}>LINGS</span>
        </div>
        <div className="mt-3 text-white font-bold text-lg drop-shadow">Sammle · Kämpfe · Erforsche eine Welt mit Jahreszeiten und Wetter</div>
      </div>
      <div className="pointer-events-auto flex flex-col gap-3 w-72">
        <Btn color="bg-emerald-500" onClick={() => ref.game.newGame()}>Neues Spiel</Btn>
        <Btn color="bg-amber-500" disabled={!s.hasSave} onClick={() => ref.game.continueGame()}>Weiterspielen</Btn>
        <Btn color="bg-indigo-500" onClick={() => setGfx(true)}>Grafikeinstellungen</Btn>
        <div className="text-center text-white/90 text-xs font-semibold drop-shadow">Renderer: {s.hud.backend || "…"} · WASD · Shift · Maus · E · Esc</div>
      </div>
      {gfx && <Modal title="Grafikeinstellungen" onClose={() => setGfx(false)}><GfxPanel /></Modal>}
    </div>
  );
}
function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 bg-black/50 flex items-center justify-center p-4 pointer-events-auto z-30">
      <Panel className="w-full max-w-3xl max-h-[88vh] overflow-auto p-5">
        <div className="flex justify-between items-center mb-3"><h2 className="text-2xl font-black">{title}</h2><Btn color="bg-rose-500" onClick={onClose}>Schließen</Btn></div>
        {children}
      </Panel>
    </div>
  );
}

// ------------------------------------------------------------------ settings
function Toggle({ k, label, note }: { k: keyof GfxSettings; label: string; note?: string }) {
  const v = settings.get()[k] as boolean;
  return (
    <label className="flex items-center justify-between gap-2 py-1 cursor-pointer text-sm font-semibold">
      <span>{label}{note && <span className="text-slate-500 font-normal"> {note}</span>}</span>
      <input type="checkbox" className="w-5 h-5 accent-emerald-500" checked={v} onChange={(e) => settings.set({ [k]: e.target.checked } as Partial<GfxSettings>)} />
    </label>
  );
}
function Slider({ k, label, min, max, step }: { k: keyof GfxSettings; label: string; min: number; max: number; step: number }) {
  const v = settings.get()[k] as number;
  return (
    <label className="block py-1 text-sm font-semibold">
      <div className="flex justify-between"><span>{label}</span><span className="text-slate-600">{Number(v).toFixed(step < 1 ? 2 : 0)}</span></div>
      <input type="range" className="w-full accent-sky-500" min={min} max={max} step={step} value={v} onChange={(e) => settings.set({ [k]: +e.target.value } as Partial<GfxSettings>)} />
    </label>
  );
}
function Select({ k, label, opts, note }: { k: keyof GfxSettings; label: string; opts: (string | number)[]; note?: string }) {
  const v = settings.get()[k] as string | number;
  return (
    <label className="flex items-center justify-between py-1 text-sm font-semibold gap-2">
      <span>{label}{note && <span className="text-slate-500 font-normal"> {note}</span>}</span>
      <select className="bg-white border-2 border-slate-700 rounded-lg px-2 py-1" value={v} onChange={(e) => settings.set({ [k]: typeof opts[0] === "number" ? +e.target.value : e.target.value } as Partial<GfxSettings>)}>
        {opts.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </label>
  );
}
export function GfxPanel() {
  useUI();
  const s = settings.get();
  const hud = ui.get().hud;
  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-3 items-center">
        {(["low", "medium", "high", "ultra"] as const).map((p) => (
          <Btn key={p} color={s.preset === p ? "bg-emerald-600" : "bg-slate-500"} onClick={() => settings.set({ preset: p })}>{p.toUpperCase()}</Btn>
        ))}
        <span className="text-sm font-bold ml-2">Profil: {s.preset}</span>
      </div>
      <div className="text-xs bg-sky-100 border border-sky-300 rounded-lg p-2 mb-3">
        Renderer: <b>{hud.backend || "…"}</b> (WebGPU, automatischer WebGL2-Fallback). Aktive Effekte: {hud.effects.join(", ") || "–"}.
        {hud.errors.length > 0 && <div className="text-rose-600">Fehler: {hud.errors.join(" | ")}</div>}
        <div>Texturauflösung, Filterung und Renderer-Wahl wirken nach dem Neuladen der Seite.</div>
      </div>
      <div className="grid md:grid-cols-2 gap-x-8">
        <div>
          <h3 className="font-black mt-1">Rendering</h3>
          <Slider k="renderScale" label="Render-Skalierung" min={0.5} max={1.5} step={0.05} />
          <Slider k="maxPixelRatio" label="Max. Pixeldichte" min={1} max={2} step={0.25} />
          <Slider k="viewDistance" label="Sichtweite (m)" min={400} max={1400} step={50} />
          <Select k="textureRes" label="Texturauflösung" opts={[512, 1024, 2048]} note="(Neuladen)" />
          <Select k="anisotropy" label="Anisotrope Filterung" opts={[1, 2, 4, 8, 16]} note="(Neuladen)" />
          <Toggle k="parallax" label="Parallax-Mapping" />
          <Toggle k="shadows" label="Schatten" />
          <Select k="shadowRes" label="Schattenqualität" opts={[1024, 2048, 4096]} />
          <Slider k="propDensity" label="Vegetationsdichte" min={0.3} max={1.35} step={0.05} />
          <Toggle k="grass" label="Gras & Blumen" />
          <Slider k="particles" label="Partikel (Regen, Blüten …)" min={0} max={1} step={0.05} />
          <Toggle k="forceWebGL" label="WebGL2 erzwingen" note="(Neuladen)" />
        </div>
        <div>
          <h3 className="font-black mt-1">Nachbearbeitung</h3>
          <Toggle k="post" label="Post-Processing" />
          <Toggle k="ao" label="Ambient Occlusion (GTAO)" />
          <Toggle k="ssr" label="Screen-Space-Reflexionen" />
          <Toggle k="volumetricFog" label="Volumetrischer Nebel" />
          <Toggle k="godrays" label="Godrays (Lichtstrahlen)" />
          <Toggle k="bloom" label="Bloom" />
          <Toggle k="dof" label="Tiefenunschärfe (Kampf)" />
          <Toggle k="fxaa" label="Kantenglättung (FXAA)" />
          <Toggle k="vignette" label="Vignette" />
          <Toggle k="grain" label="Filmkorn" />
          <Toggle k="envUpdate" label="Dynamische Himmelsbeleuchtung (IBL)" />
          <h3 className="font-black mt-2">Belichtung & Farbe</h3>
          <Select k="toneMapping" label="Filmic Tone-Mapping" opts={["aces", "agx", "neutral", "cineon"]} />
          <Toggle k="autoExposure" label="Automatische Belichtung" />
          <Slider k="exposure" label="Belichtung" min={0.4} max={2.2} step={0.05} />
          <Slider k="saturation" label="Sättigung" min={0.6} max={1.8} step={0.05} />
          <h3 className="font-black mt-2">Spielwelt</h3>
          <Slider k="dayLength" label="Tageslänge (s)" min={120} max={1800} step={30} />
          <Slider k="seasonDays" label="Tage pro Jahreszeit" min={1} max={10} step={1} />
          <Toggle k="showFps" label="FPS anzeigen" />
        </div>
      </div>
      <div className="text-xs text-slate-500 mt-2">Presets: {Object.keys(PRESETS).join(" · ")}</div>
    </div>
  );
}

// ------------------------------------------------------------------ HUD
const mon = (m: MiniMon, i: number) => (
  <div key={i} className="flex items-center gap-2 bg-white/85 text-slate-900 rounded-xl border-2 border-slate-800 px-2 py-1 w-44">
    <Avatar sp={m.sp} size={30} />
    <div className="flex-1 min-w-0"><div className="text-[11px] font-black truncate">{m.name} <span className="text-slate-500">Lv{m.lv}</span></div><HpBar hp={m.hp} max={m.max} /></div>
  </div>
);
export function Hud() {
  const { hud, toast, flash } = useUI();
  const gfx = settings.get();
  const icon = hud.weather === "Regen" ? "🌧️" : hud.weather === "Schnee" ? "❄️" : hud.weather === "Nebel" ? "🌫️" : hud.weather === "Bewölkt" ? "☁️" : "☀️";
  const sIcon = hud.season === "Frühling" ? "🌸" : hud.season === "Sommer" ? "🌿" : hud.season === "Herbst" ? "🍁" : "⛄";
  return (
    <>
      <div className="absolute left-3 top-3 flex flex-col gap-2 pointer-events-none">
        <Panel className="px-4 py-2"><div className="text-lg font-black leading-tight">{hud.location}</div>
          <div className="text-sm font-bold text-slate-600">{sIcon} {hud.season} · {icon} {hud.weather} · 🕒 {hud.hour} ({hud.dayPart})</div></Panel>
        {gfx.showFps && <div className="text-xs bg-black/60 text-white rounded px-2 py-1 w-fit">{hud.fps} FPS · {hud.backend}</div>}
      </div>
      <div className="absolute right-3 top-3 flex flex-col gap-1.5 items-end pointer-events-none">
        <div className="bg-amber-300 border-2 border-slate-800 rounded-full px-3 py-0.5 font-black text-sm">🪙 {hud.coins}</div>
        {hud.party.map(mon)}
      </div>
      {hud.prompt && <div className="absolute bottom-24 left-1/2 -translate-x-1/2 bg-slate-900/85 text-white font-extrabold px-5 py-2 rounded-full border-2 border-amber-300 pointer-events-none">{hud.prompt}</div>}
      {isTouchUI()
        ? <div className="absolute left-1/2 -translate-x-1/2 bottom-1 text-[10px] text-white/85 bg-black/35 rounded-lg px-2 py-0.5 pointer-events-none">Joystick: laufen · Ziehen: Kamera · Aktion: sprechen · Menü</div>
        : <div className="absolute left-3 bottom-3 text-[11px] text-white/90 bg-black/35 rounded-lg px-2 py-1 pointer-events-none">WASD laufen · Shift rennen · Maus ziehen: Kamera · Rad: Zoom · E: sprechen · Esc: Menü</div>}
      {toast && <div className="absolute top-20 left-1/2 -translate-x-1/2 bg-emerald-600 text-white font-bold px-5 py-2 rounded-xl border-2 border-slate-900 shadow-lg pointer-events-none">{toast}</div>}
      <div className="absolute inset-0 bg-white pointer-events-none transition-opacity duration-500" style={{ opacity: flash }} />
    </>
  );
}

export function Dialog() {
  const { dialog } = useUI();
  if (!dialog) return null;
  return (
    <div className="absolute inset-x-0 bottom-6 flex justify-center px-4 z-20" onClick={() => ref.game.advance()}>
      <Panel className="w-full max-w-3xl p-4 cursor-pointer pointer-events-auto">
        <div className="inline-block -mt-9 mb-1 bg-sky-500 text-white font-black px-3 py-0.5 rounded-lg border-2 border-slate-800">{dialog.name}</div>
        <div className="text-xl font-bold min-h-[3.2rem]">{dialog.lines[dialog.i]}</div>
        <div className="text-right text-xs text-slate-500 font-bold">▼ E / Klick</div>
      </Panel>
    </div>
  );
}

export function Starter() {
  const { starter } = useUI();
  if (!starter) return null;
  return (
    <Modal title="Wähle deinen ersten Pocketling" onClose={() => ui.set({ starter: false })}>
      <div className="grid md:grid-cols-3 gap-3">
        {["sprouli", "embrix", "plipp"].map((id) => (
          <div key={id} className="border-4 border-slate-800 rounded-2xl p-3 text-center bg-white">
            <div className="flex justify-center"><Avatar sp={id} size={84} /></div>
            <div className="font-black text-xl mt-2">{SPECIES[id].name}</div>
            <div className="my-1">{SPECIES[id].types.map((t) => <TypeChip key={t} t={t} />)}</div>
            <div className="text-xs text-slate-600 min-h-[3rem]">{SPECIES[id].desc}</div>
            <Btn color="bg-emerald-500" className="mt-2 w-full" onClick={() => ref.game.chooseStarter(id)}>Wählen</Btn>
          </div>
        ))}
      </div>
    </Modal>
  );
}

export function Shop() {
  const { shop, hud, items } = useUI();
  if (!shop) return null;
  const rows: [("ball" | "great" | "potion"), string, number, string][] = [["ball", "Taschenkugel", 20, "Fängt wilde Pocketlings."], ["great", "Superkugel", 60, "1,6× höhere Fangchance."], ["potion", "Trank", 30, "Heilt 30 KP."]];
  return (
    <Modal title={`Laden · 🪙 ${hud.coins}`} onClose={() => ref.game.closeShop()}>
      {rows.map(([k, n, p, d]) => (
        <div key={k} className="flex items-center justify-between border-b py-2"><div><div className="font-black">{n} <span className="text-slate-500 text-sm">(Besitz: {items[k]})</span></div><div className="text-xs text-slate-600">{d}</div></div>
          <Btn color="bg-amber-500" onClick={() => ref.game.buy(k)}>Kaufen 🪙{p}</Btn></div>
      ))}
    </Modal>
  );
}

// ------------------------------------------------------------------ battle
export function BattleUI() {
  const { battle: b } = useUI();
  if (!b) return null;
  const g = ref.game;
  return (
    <>
      <div className="absolute left-4 top-28 w-72"><Panel className="p-2.5">
        <div className="flex justify-between font-black"><span>{b.foe.name}</span><span>Lv{b.foe.lv}</span></div>
        <HpBar hp={b.foe.hp} max={b.foe.max} />
        <div className="mt-1 flex gap-1">{b.foe.types.map((t) => <TypeChip key={t} t={t} />)}{b.trainer && <span className="text-xs font-bold ml-1">von {b.trainer}</span>}</div>
      </Panel></div>
      <div className="absolute right-4 bottom-72 md:bottom-60 w-72"><Panel className="p-2.5">
        <div className="flex justify-between font-black"><span>{b.me.name}</span><span>Lv{b.me.lv}</span></div>
        <HpBar hp={b.me.hp} max={b.me.max} />
        <div className="text-xs text-right font-bold">{Math.max(0, b.me.hp)}/{b.me.max} KP</div>
        <div className="h-1.5 bg-slate-300 rounded-full mt-1"><div className="h-full bg-sky-500 rounded-full transition-all duration-700" style={{ width: `${(b.me.xp || 0) * 100}%` }} /></div>
      </Panel></div>
      <div className="absolute inset-x-0 bottom-3 flex justify-center px-3 z-10">
        <Panel className="w-full max-w-4xl p-3 pointer-events-auto flex flex-col md:flex-row gap-3">
          <div className="md:w-2/5 text-lg font-bold min-h-[4rem] flex items-center">{b.text}</div>
          <div className="md:w-3/5">
            {b.menu === "main" && (
              <div className="grid grid-cols-2 gap-2">
                <Btn color="bg-rose-500" onClick={() => g.setMenu("moves")}>⚔️ Kampf</Btn>
                <Btn color="bg-amber-500" onClick={() => g.setMenu("bag")}>🎒 Beutel</Btn>
                <Btn color="bg-emerald-500" onClick={() => g.setMenu("party")}>🐾 Team</Btn>
                <Btn color="bg-slate-500" onClick={() => g.battleAct({ type: "run" })}>🏃 Flucht</Btn>
              </div>
            )}
            {b.menu === "moves" && (
              <div className="grid grid-cols-2 gap-2">
                {b.me.moves.map((m, i) => (
                  <button key={i} disabled={m.pp <= 0} onClick={() => g.battleAct({ type: "move", idx: i })} className="text-left rounded-xl border-b-4 border-black/30 px-3 py-1.5 text-white font-bold disabled:opacity-40 hover:brightness-110" style={{ background: TYPE_INFO[m.type].color }}>
                    <div className="leading-tight">{m.name}</div><div className="text-[11px] opacity-90">{TYPE_INFO[m.type].name} · {m.power ? `Stärke ${m.power}` : "Status"} · AP {m.pp}/{m.maxpp}</div>
                  </button>
                ))}
                <Btn color="bg-slate-500" onClick={() => g.setMenu("main")}>← Zurück</Btn>
              </div>
            )}
            {b.menu === "bag" && (
              <div className="grid grid-cols-2 gap-2">
                <Btn color="bg-red-500" disabled={!b.wild || b.items.ball <= 0} onClick={() => g.battleAct({ type: "ball", ball: "ball" })}>Taschenkugel ×{b.items.ball}</Btn>
                <Btn color="bg-blue-600" disabled={!b.wild || b.items.great <= 0} onClick={() => g.battleAct({ type: "ball", ball: "great" })}>Superkugel ×{b.items.great}</Btn>
                <Btn color="bg-pink-500" disabled={b.items.potion <= 0} onClick={() => g.battleAct({ type: "potion" })}>Trank ×{b.items.potion}</Btn>
                <Btn color="bg-slate-500" onClick={() => g.setMenu("main")}>← Zurück</Btn>
              </div>
            )}
            {b.menu === "party" && (
              <div className="grid grid-cols-2 gap-2">
                {b.party.map((p) => (
                  <button key={p.idx} disabled={p.hp <= 0 || p.active} onClick={() => g.battleAct({ type: "switch", idx: p.idx })} className="flex items-center gap-2 bg-white rounded-xl border-2 border-slate-800 px-2 py-1 disabled:opacity-40 hover:bg-sky-50 text-left">
                    <Avatar sp={p.sp} size={30} /><div className="flex-1 min-w-0"><div className="text-xs font-black truncate">{p.name} Lv{p.lv}</div><HpBar hp={p.hp} max={p.max} /></div>
                  </button>
                ))}
                {!b.forced && <Btn color="bg-slate-500" onClick={() => g.setMenu("main")}>← Zurück</Btn>}
              </div>
            )}
          </div>
        </Panel>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ menu
const TABS: [string, string][] = [["party", "🐾 Team"], ["bag", "🎒 Beutel"], ["dex", "📖 Pocketdex"], ["map", "🗺️ Karte"], ["calendar", "🌦️ Kalender"], ["gfx", "🎨 Grafik"], ["system", "⚙️ System"]];
export function Menu() {
  const { menu, party, box, items, dex, badges, hud } = useUI();
  if (!menu) return null;
  const g = ref.game;
  const env = g.env;
  return (
    <div className="absolute inset-0 bg-black/45 flex items-center justify-center p-3 z-20 pointer-events-auto">
      <Panel className="w-full max-w-5xl h-[86vh] flex flex-col p-3">
        <div className="flex gap-1.5 flex-wrap mb-2">
          {TABS.map(([k, l]) => <button key={k} onClick={() => ui.set({ menu: k as never })} className={`px-3 py-1.5 rounded-xl font-extrabold border-2 border-slate-800 ${menu === k ? "bg-amber-300" : "bg-white hover:bg-sky-50"}`}>{l}</button>)}
          <div className="flex-1" /><Btn color="bg-rose-500" onClick={() => g.closeMenu()}>Zurück ins Spiel (Esc)</Btn>
        </div>
        <div className="flex-1 overflow-auto pr-1">
          {menu === "party" && (
            <div className="grid md:grid-cols-2 gap-3">
              {party.map((c, i) => (
                <div key={c.uid} className="border-4 border-slate-800 rounded-2xl p-3 bg-white">
                  <div className="flex items-center gap-3"><Avatar sp={c.sp} size={58} />
                    <div className="flex-1"><div className="font-black text-lg">{nameOf(c)} <span className="text-slate-500 text-sm">Lv{c.lv}</span></div>
                      <div className="flex gap-1">{SPECIES[c.sp].types.map((t) => <TypeChip key={t} t={t} />)}</div>
                      <HpBar hp={c.hp} max={maxHp(c)} /><div className="text-xs font-bold">{c.hp}/{maxHp(c)} KP</div></div></div>
                  <div className="grid grid-cols-2 gap-1 mt-2 text-xs">{c.moves.map((m) => <div key={m.id} className="rounded-lg px-2 py-1 text-white font-bold" style={{ background: TYPE_INFO[MOVES[m.id].type].color }}>{MOVES[m.id].name} ({m.pp})</div>)}</div>
                  <div className="flex gap-2 mt-2"><Btn color="bg-pink-500" className="text-xs !py-1" disabled={items.potion <= 0} onClick={() => g.healWith(i)}>Trank ({items.potion})</Btn>
                    {i > 0 && <Btn color="bg-emerald-500" className="text-xs !py-1" onClick={() => g.makeLead(i)}>An die Spitze</Btn>}</div>
                </div>
              ))}
              {party.length === 0 && <div className="font-bold">Noch kein Pocketling – sprich mit Professorin Sakura!</div>}
              {box.length > 0 && <div className="md:col-span-2 text-sm font-bold">Box: {box.map((c) => nameOf(c) + " Lv" + c.lv).join(", ")}</div>}
            </div>
          )}
          {menu === "bag" && (
            <div className="grid md:grid-cols-3 gap-3">
              {[["Taschenkugel", items.ball], ["Superkugel", items.great], ["Trank", items.potion]].map(([n, v]) => <div key={n as string} className="border-4 border-slate-800 rounded-2xl p-4 bg-white text-center"><div className="font-black text-xl">{n}</div><div className="text-4xl font-black">{v}</div></div>)}
              <div className="md:col-span-3 font-bold">Münzen: 🪙 {hud.coins} · Orden: {badges.length ? badges.join(", ") : "–"}</div>
            </div>
          )}
          {menu === "dex" && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {Object.values(SPECIES).map((s) => { const st = dex[s.id] ?? 0; return (
                <div key={s.id} className="border-2 border-slate-800 rounded-xl p-2 bg-white text-center">
                  <div className="flex justify-center" style={{ filter: st ? "none" : "grayscale(1) brightness(0.3)" }}><Avatar sp={s.id} size={50} /></div>
                  <div className="font-black text-sm">{st ? s.name : "???"}</div>
                  <div className="text-[10px] text-slate-500">{st === 2 ? "gefangen ✔" : st === 1 ? "gesehen" : "unbekannt"}</div>
                  {st > 0 && <div className="flex gap-0.5 justify-center">{s.types.map((t) => <TypeChip key={t} t={t} />)}</div>}
                </div>); })}
            </div>
          )}
          {menu === "map" && (
            <div className="flex justify-center"><div className="relative w-[min(70vh,100%)] aspect-square border-4 border-slate-800 rounded-xl overflow-hidden">
              <img src={g.mapUrl} className="w-full h-full" style={{ imageRendering: "auto" }} />
              {hud.pos && <div className="absolute w-4 h-4 rounded-full bg-red-500 border-2 border-white shadow" style={{ left: `${((hud.pos[0] + 768) / 1536) * 100}%`, top: `${((hud.pos[1] + 768) / 1536) * 100}%`, transform: "translate(-50%,-50%)" }} />}
            </div></div>
          )}
          {menu === "calendar" && (
            <div className="space-y-3 max-w-xl">
              <div className="font-bold">Jetzt: {hud.season} · {hud.weather} · {hud.hour} Uhr</div>
              <label className="block font-bold">Uhrzeit<input type="range" min={0} max={24} step={0.25} defaultValue={env.hour} onChange={(e) => env.setHour(+e.target.value)} className="w-full accent-amber-500" /></label>
              <div><div className="font-bold mb-1">Jahreszeit (festlegen)</div><div className="flex gap-2 flex-wrap">
                {["🌸 Frühling", "🌿 Sommer", "🍁 Herbst", "⛄ Winter"].map((l, i) => <Btn key={l} color="bg-emerald-500" onClick={() => env.setSeason(i)}>{l}</Btn>)}<Btn color="bg-slate-500" onClick={() => env.setSeason(null)}>Automatisch</Btn></div></div>
              <div><div className="font-bold mb-1">Wetter</div><div className="flex gap-2 flex-wrap">
                {([["clear", "☀️ Sonnig"], ["cloudy", "☁️ Bewölkt"], ["rain", "🌧️ Regen"], ["fog", "🌫️ Nebel"]] as const).map(([k, l]) => <Btn key={k} color="bg-sky-500" onClick={() => env.setWeather(k)}>{l}</Btn>)}</div></div>
              <div className="text-xs text-slate-600">Pfützen entstehen bei Regen auf flachem Boden und spiegeln den Himmel. In der Wüste regnet es kaum, im Gebirge fällt Schnee.</div>
            </div>
          )}
          {menu === "gfx" && <GfxPanel />}
          {menu === "system" && (
            <div className="flex flex-col gap-3 max-w-sm">
              <Btn color="bg-emerald-500" onClick={() => { g.save(); g.toast("Gespeichert!"); }}>💾 Speichern</Btn>
              <Btn color="bg-amber-500" onClick={() => { g.save(); location.reload(); }}>Speichern & zum Titel</Btn>
              <Btn color="bg-rose-500" onClick={() => { localStorage.removeItem("pocketlings.save.v1"); location.reload(); }}>Spielstand löschen</Btn>
            </div>
          )}
        </div>
      </Panel>
    </div>
  );
}
