/**
 * Pure turn-based battle rules. No React or three.js imports, so the
 * logic can be tested in isolation. Random numbers come from `rng`.
 */
import { SPECIES, effectiveness, type Move } from "./species";

export interface Pocketling {
  uid: string;
  speciesId: string;
  name: string;
  level: number;
  /** Total experience points. */
  xp: number;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  spd: number;
}

export interface Inventory {
  pocketBalls: number;
  superBalls: number;
  potions: number;
}

export type BattleResult = "won" | "lost" | "caught" | "fled";

export interface BattleState {
  party: Pocketling[];
  active: number;
  wild: Pocketling;
  log: string[];
  turn: number;
  result: BattleResult | null;
  needSwitch: boolean;
  xpGained: number;
  caught: Pocketling | null;
}

export type BattleAction =
  | { kind: "move"; index: 0 | 1 }
  | { kind: "ball"; item: "pocket" | "super" }
  | { kind: "potion" }
  | { kind: "switch"; index: number }
  | { kind: "run" };

export const MAX_PARTY = 6;
export const POTION_HEAL = 20;

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

const statFor = (base: number, level: number) => Math.floor(base * (1 + level * 0.08)) + level;
export const maxHpFor = (base: number, level: number) => Math.floor(base * 0.55) + Math.round(level * 2) + 8;

/** Recomputes derived stats after a level change; HP grows by the same amount as max HP. */
export function recalcStats(p: Pocketling): void {
  const sp = SPECIES[p.speciesId];
  const newMax = maxHpFor(sp.base.hp, p.level);
  p.hp = Math.min(newMax, p.hp + (newMax - p.maxHp));
  p.maxHp = newMax;
  p.atk = statFor(sp.base.atk, p.level);
  p.def = statFor(sp.base.def, p.level);
  p.spd = statFor(sp.base.spd, p.level);
}

export function makePocketling(speciesId: string, level: number, name?: string): Pocketling {
  const sp = SPECIES[speciesId];
  const p: Pocketling = {
    uid: uid(),
    speciesId,
    name: name ?? sp.name,
    level,
    xp: level * level * level,
    hp: 0,
    maxHp: 0,
    atk: 0,
    def: 0,
    spd: 0,
  };
  recalcStats(p);
  p.hp = p.maxHp;
  return p;
}

/** Total XP needed to reach the given level. */
export function xpForLevel(level: number): number {
  return level * level * level;
}

/** Adds XP and levels up. Returns how many levels were gained. */
export function gainXp(p: Pocketling, amount: number): number {
  p.xp += amount;
  let gained = 0;
  while (p.xp >= xpForLevel(p.level + 1) && p.level < 100) {
    p.level++;
    gained++;
    recalcStats(p);
  }
  return gained;
}

export function healParty(party: Pocketling[]): Pocketling[] {
  return party.map((p) => ({ ...p, hp: p.maxHp }));
}

export function firstAlive(party: Pocketling[]): number {
  return party.findIndex((p) => p.hp > 0);
}

export interface HitResult {
  dmg: number;
  eff: number;
  crit: boolean;
}

export function calcHit(att: Pocketling, def: Pocketling, move: Move, rng: () => number): HitResult {
  const attType = SPECIES[att.speciesId].type;
  const defType = SPECIES[def.speciesId].type;
  const stab = move.type === attType ? 1.25 : 1;
  const eff = effectiveness(move.type, defType) * stab;
  const crit = rng() < 0.0625;
  const base = ((((2 * att.level) / 5 + 2) * move.power * att.atk) / Math.max(1, def.def)) / 8 + 3;
  const dmg = Math.max(1, Math.floor(base * eff * (0.85 + rng() * 0.15) * (crit ? 1.5 : 1)));
  return { dmg, eff: effectiveness(move.type, defType), crit };
}

/** Capture probability: lower HP and weaker wild creatures are easier to catch. */
export function catchChance(target: Pocketling, power: number): number {
  const hpFactor = 1 - target.hp / target.maxHp;
  const raw = ((0.25 + hpFactor * 0.65) * power) / (1 + target.level * 0.03);
  return Math.min(0.95, Math.max(0.05, raw));
}

const BALL_POWER = { pocket: 1, super: 1.6 } as const;

function strike(att: Pocketling, def: Pocketling, move: Move, rng: () => number, log: string[]): void {
  if (rng() > move.accuracy) {
    log.push(`${att.name} verfehlt mit ${move.name}.`);
    return;
  }
  const r = calcHit(att, def, move, rng);
  def.hp = Math.max(0, def.hp - r.dmg);
  let text = `${att.name} setzt ${move.name} ein. ${def.name} verliert ${r.dmg} KP.`;
  if (r.crit) text += " Volltreffer!";
  if (r.eff > 1) text += " Sehr effektiv!";
  else if (r.eff < 1) text += " Wenig effektiv.";
  log.push(text);
  if (def.hp === 0) log.push(`${def.name} ist kampfunfähig!`);
}

function pickWildMove(wild: Pocketling, rng: () => number): Move {
  return SPECIES[wild.speciesId].moves[rng() < 0.5 ? 0 : 1];
}

export function startBattle(party: Pocketling[], wild: Pocketling): BattleState {
  const alive = firstAlive(party);
  const active = Math.max(0, alive);
  const copy = party.map((p) => ({ ...p }));
  return {
    party: copy,
    active,
    wild: { ...wild },
    log: [`Ein wildes ${wild.name} (Lv. ${wild.level}) erscheint!`, `Los, ${copy[active].name}!`],
    turn: 1,
    result: null,
    needSwitch: alive < 0,
    xpGained: 0,
    caught: null,
  };
}

/** Applies one player action and the wild creature's reply. Returns a new state. */
export function step(state: BattleState, action: BattleAction, rng: () => number = Math.random): BattleState {
  if (state.result) return state;
  if (state.needSwitch && action.kind !== "switch") return state;

  const s: BattleState = {
    ...state,
    party: state.party.map((p) => ({ ...p })),
    wild: { ...state.wild },
    log: [...state.log],
    needSwitch: false,
  };
  const attackWild = () => {
    const cur = s.party[s.active];
    if (cur.hp > 0 && s.wild.hp > 0) strike(s.wild, cur, pickWildMove(s.wild, rng), rng, s.log);
  };

  switch (action.kind) {
    case "switch": {
      const target = s.party[action.index];
      if (!target || target.hp <= 0 || action.index === s.active) {
        s.log.push("Dieses Pocketling kann gerade nicht kämpfen.");
        return { ...s, needSwitch: state.needSwitch };
      }
      s.active = action.index;
      s.log.push(`Los, ${target.name}!`);
      attackWild();
      break;
    }
    case "run": {
      if (rng() < 0.6) {
        s.result = "fled";
        s.log.push("Du bist entkommen!");
        return s;
      }
      s.log.push("Flucht misslungen!");
      attackWild();
      break;
    }
    case "ball": {
      const power = BALL_POWER[action.item];
      const chance = catchChance(s.wild, power);
      s.log.push(`Du wirfst einen ${action.item === "super" ? "Superball" : "Pocketball"}...`);
      if (rng() < chance) {
        s.result = "caught";
        s.caught = { ...s.wild };
        s.log.push(`${s.wild.name} wurde gefangen!`);
        return s;
      }
      s.log.push(`${s.wild.name} hat sich befreit!`);
      attackWild();
      break;
    }
    case "potion": {
      const cur = s.party[s.active];
      const before = cur.hp;
      cur.hp = Math.min(cur.maxHp, cur.hp + POTION_HEAL);
      s.log.push(`${cur.name} erholt sich um ${cur.hp - before} KP.`);
      attackWild();
      break;
    }
    case "move": {
      const cur = s.party[s.active];
      const move = SPECIES[cur.speciesId].moves[action.index];
      const wildMove = pickWildMove(s.wild, rng);
      if (cur.spd >= s.wild.spd) {
        strike(cur, s.wild, move, rng, s.log);
        if (s.wild.hp > 0) strike(s.wild, cur, wildMove, rng, s.log);
      } else {
        strike(s.wild, cur, wildMove, rng, s.log);
        if (cur.hp > 0) strike(cur, s.wild, move, rng, s.log);
      }
      break;
    }
  }

  s.turn++;
  return settle(s);
}

/** Resolves victory, defeat or the need to switch after an action. */
function settle(s: BattleState): BattleState {
  if (s.wild.hp <= 0) {
    s.result = "won";
    const reward = Math.round(s.wild.level * 14 + 8);
    s.xpGained = reward;
    s.party.forEach((p, i) => {
      if (p.hp <= 0) return;
      const levels = gainXp(p, i === s.active ? reward : Math.floor(reward / 2));
      if (levels > 0) s.log.push(`${p.name} steigt auf Level ${p.level}!`);
    });
    s.log.push(`${s.wild.name} besiegt! +${reward} EP`);
    return s;
  }
  const cur = s.party[s.active];
  if (cur.hp <= 0) {
    if (firstAlive(s.party) < 0) {
      s.result = "lost";
      s.log.push("Alle Pocketlings sind kampfunfähig.");
    } else {
      s.needSwitch = true;
      s.log.push(`${cur.name} ist kampfunfähig. Wähle ein neues Pocketling.`);
    }
  }
  return s;
}
