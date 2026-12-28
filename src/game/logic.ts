/** Spielregeln und Spielstand (ohne 3D, ohne React). */
import { ITEMS, MOVES, SPECIES, effectiveness, species, type ItemId, type Move, type MoveId } from "./data";

export interface Mon {
  uid: string;
  sp: number;
  lvl: number;
  xp: number;
  hp: number;
  moves: { id: MoveId; pp: number }[];
  nick?: string;
}

export interface Save {
  name: string;
  party: Mon[];
  box: Mon[];
  bag: Record<ItemId, number>;
  money: number;
  seen: number[];
  caught: number[];
  badges: string[];
  beaten: string[];
  discovered: string[];
  pos: [number, number];
  heal: [number, number];
  hour: number;
  day: number;
}

export const SAVE_KEY = "pocketlings-save-v1";

export const newSave = (): Save => ({
  name: "Aki",
  party: [],
  box: [],
  bag: { kugel: 10, superkugel: 0, trank: 4, supertrank: 0, beleber: 1 },
  money: 600,
  seen: [],
  caught: [],
  badges: [],
  beaten: [],
  discovered: ["dorf"],
  pos: [6, 8],
  heal: [-20, -14],
  hour: 9.5,
  day: 0,
});

export function loadSave(): Save | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Save;
    if (!Array.isArray(s.party) || !s.party.length || !Array.isArray(s.pos)) return null;
    return { ...newSave(), ...s, bag: { ...newSave().bag, ...s.bag } };
  } catch {
    return null;
  }
}

export function writeSave(s: Save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
}

export const stats = (m: Mon) => {
  const s = species(m.sp);
  const f = (base: number) => Math.floor((base * 2 * m.lvl) / 100) + 5;
  return { maxHp: Math.floor((s.hp * 2 * m.lvl) / 100) + m.lvl + 10, atk: f(s.atk), def: f(s.def), spd: f(s.spd) };
};
export const monName = (m: Mon) => m.nick || species(m.sp).name;
export const xpNeeded = (lvl: number) => Math.round(12 + lvl * lvl * 2.4);

export function createMon(sp: number, lvl: number): Mon {
  const moves = species(sp)
    .learn.filter(([l]) => l <= lvl)
    .map(([, id]) => id)
    .slice(-4)
    .map((id) => ({ id, pp: MOVES[id].pp }));
  const m: Mon = { uid: Math.random().toString(36).slice(2, 10), sp, lvl, xp: 0, hp: 0, moves };
  m.hp = stats(m).maxHp;
  return m;
}

export function healAll(s: Save) {
  for (const m of s.party) {
    m.hp = stats(m).maxHp;
    for (const mv of m.moves) mv.pp = MOVES[mv.id].pp;
  }
}

export interface Hit { dmg: number; eff: number; crit: boolean; miss: boolean }

export function damage(att: Mon, def: Mon, move: Move, weather: string, rand = Math.random): Hit {
  if (rand() * 100 > move.acc) return { dmg: 0, eff: 1, crit: false, miss: true };
  const a = stats(att);
  const d = stats(def);
  const eff = effectiveness(move.type, species(def.sp).type);
  const stab = species(att.sp).type === move.type ? 1.35 : 1;
  const wx = weather === "regen" ? (move.type === "Wasser" ? 1.25 : move.type === "Feuer" ? 0.8 : 1) : weather === "sonnig" && move.type === "Feuer" ? 1.1 : 1;
  const crit = rand() < 0.07;
  const base = (((2 * att.lvl) / 5 + 2) * move.power * (a.atk / d.def)) / 50 + 2;
  const dmg = Math.max(1, Math.floor(base * eff * stab * wx * (crit ? 1.5 : 1) * (0.86 + rand() * 0.14)));
  return { dmg, eff, crit, miss: false };
}

/** Gegner waehlt meist die staerkste Attacke. */
export function chooseMove(att: Mon, def: Mon, rand = Math.random): MoveId {
  const usable = att.moves.filter((m) => m.pp > 0);
  if (!usable.length) return "rempler";
  const low = att.hp < stats(att).maxHp * 0.35;
  const scored = usable.map((m) => {
    const mv = MOVES[m.id];
    const score = mv.heal
      ? low ? 70 : 0
      : mv.power * effectiveness(mv.type, species(def.sp).type) * (mv.type === species(att.sp).type ? 1.35 : 1) * (mv.acc / 100);
    return { id: m.id, score: score * (0.6 + rand() * 0.8) };
  });
  return scored.sort((a, b) => b.score - a.score)[0].id;
}

export function catchChance(m: Mon, ball: number) {
  const hpF = 1 - (0.7 * m.hp) / stats(m).maxHp;
  return Math.min(0.98, species(m.sp).catchRate * ball * hpF * 1.8 + 0.04);
}

/** XP vergeben; liefert Meldungen und ob eine Entwicklung ansteht. */
export function gainXp(m: Mon, foe: Mon, trainer: boolean) {
  const msgs: string[] = [];
  const amount = Math.round((foe.lvl * 9 + 14) * (trainer ? 1.5 : 1));
  msgs.push(`${monName(m)} erhält ${amount} EP.`);
  m.xp += amount;
  while (m.lvl < 100 && m.xp >= xpNeeded(m.lvl)) {
    m.xp -= xpNeeded(m.lvl);
    const before = stats(m).maxHp;
    m.lvl++;
    m.hp += stats(m).maxHp - before;
    msgs.push(`${monName(m)} erreicht Level ${m.lvl}!`);
    for (const [l, id] of species(m.sp).learn)
      if (l === m.lvl && !m.moves.some((x) => x.id === id)) {
        if (m.moves.length >= 4) m.moves.shift();
        m.moves.push({ id, pp: MOVES[id].pp });
        msgs.push(`${monName(m)} lernt ${MOVES[id].name}!`);
      }
  }
  const evo = species(m.sp).evolve;
  return { msgs, evolveTo: evo && m.lvl >= evo.level ? evo.into : null };
}

export function evolve(m: Mon, into: number) {
  const before = stats(m).maxHp;
  m.sp = into;
  m.hp += stats(m).maxHp - before;
}

export function useItem(m: Mon, item: ItemId): string | null {
  const it = ITEMS[item] as { heal?: number; revive?: number };
  const max = stats(m).maxHp;
  if (it.heal) {
    if (m.hp <= 0 || m.hp >= max) return null;
    m.hp = Math.min(max, m.hp + it.heal);
    return `${monName(m)} wurde geheilt.`;
  }
  if (it.revive) {
    if (m.hp > 0) return null;
    m.hp = Math.ceil(max * it.revive);
    return `${monName(m)} ist wieder fit!`;
  }
  return null;
}

export function registerCatch(s: Save, m: Mon) {
  if (!s.caught.includes(m.sp)) s.caught.push(m.sp);
  if (!s.seen.includes(m.sp)) s.seen.push(m.sp);
  (s.party.length < 6 ? s.party : s.box).push(m);
}

export const dexTotal = SPECIES.length;
