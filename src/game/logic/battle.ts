import { effectiveness } from "../data/elements";
import { ITEMS } from "../data/items";
import { MOVES, type Move } from "../data/moves";
import { SPECIES } from "../data/species";
import type { CreatureInstance, StatKey, StatusId } from "../types";
import { gainXp, maxHp, statValue } from "./creatures";

export type Side = "player" | "foe";
export type BattleResult = "win" | "lose" | "caught" | "fled";

export type BattleEvent =
  | { t: "message"; text: string }
  | { t: "attack"; side: Side; moveId: string }
  | { t: "damage"; side: Side; hpLeft: number; eff: number; crit: boolean }
  | { t: "miss"; side: Side }
  | { t: "heal"; side: Side; hpLeft: number }
  | { t: "status"; side: Side; status: StatusId | null }
  | { t: "stat"; side: Side; delta: number }
  | { t: "faint"; side: Side }
  | { t: "switch"; side: Side; index: number }
  | { t: "level"; uid: string; level: number }
  | { t: "orb"; orbId: string; shakes: number; caught: boolean }
  | { t: "end"; result: BattleResult };

export type BattleAction =
  | { kind: "move"; index: number }
  | { kind: "item"; itemId: string; targetIndex: number }
  | { kind: "switch"; index: number }
  | { kind: "run" };

type Stages = Record<StatKey, number>;
const zeroStages = (): Stages => ({ atk: 0, def: 0, spd: 0 });
const stageMul = (s: number) => (s >= 0 ? (2 + s) / 2 : 2 / (2 - s));

/** Probability that one throw succeeds. It climbs steeply the fewer HP are left. */
export function catchChance(foe: Pick<CreatureInstance, "species" | "level" | "hp" | "status">, ballBonus: number) {
  const spec = SPECIES[foe.species];
  const missing = Math.min(1, Math.max(0, 1 - foe.hp / maxHp(foe)));
  // A fifth of the full value at full health, all of it when the foe can barely stand.
  const hpFactor = 0.2 + 0.8 * Math.pow(missing, 1.2);
  const statusBonus = foe.status === "sleep" || foe.status === "freeze" ? 2 : foe.status ? 1.5 : 1;
  return Math.min(1, Math.max(0.005, hpFactor * (spec.catchRate / 255) * ballBonus * statusBonus * 1.4));
}

export class Battle {
  readonly team: CreatureInstance[];
  readonly foes: CreatureInstance[];
  readonly isTrainer: boolean;
  readonly trainerName: string;
  activeIndex: number;
  foeIndex = 0;
  result: BattleResult | null = null;
  needsSwitch = false;
  private stages: Record<Side, Stages> = { player: zeroStages(), foe: zeroStages() };
  private sleepTurns = new Map<string, number>();
  private participants = new Set<string>();
  private runAttempts = 0;

  constructor(
    team: CreatureInstance[],
    foes: CreatureInstance[],
    opts: { trainer?: boolean; trainerName?: string } = {},
  ) {
    this.team = team;
    this.foes = foes;
    this.isTrainer = !!opts.trainer;
    this.trainerName = opts.trainerName ?? "";
    this.activeIndex = Math.max(0, team.findIndex((c) => c.hp > 0));
    this.participants.add(this.active.uid);
  }

  get active() {
    return this.team[this.activeIndex];
  }
  get foe() {
    return this.foes[this.foeIndex];
  }

  private creature(side: Side) {
    return side === "player" ? this.active : this.foe;
  }

  private label(side: Side) {
    const c = this.creature(side);
    const name = SPECIES[c.species].name;
    if (side === "player") return name;
    return this.isTrainer ? `Gegnerisches ${name}` : `Wildes ${name}`;
  }

  turn(action: BattleAction): BattleEvent[] {
    const ev: BattleEvent[] = [];
    if (this.result) return ev;
    if (action.kind === "run") {
      if (this.isTrainer) {
        ev.push({ t: "message", text: "Vor einem Trainerkampf kann man nicht weglaufen!" });
        return ev;
      }
      this.runAttempts += 1;
      const speed = (statValue(this.active, "spd") - statValue(this.foe, "spd")) / 100;
      const chance = Math.min(0.95, Math.max(0.25, 0.55 + speed + this.runAttempts * 0.2));
      if (Math.random() < chance) {
        ev.push({ t: "message", text: "Du bist entkommen!" });
        this.finish("fled", ev);
        return ev;
      }
      ev.push({ t: "message", text: "Flucht gescheitert!" });
      this.foeAct(ev);
      this.endOfTurn(ev);
      return ev;
    }

    if (action.kind === "switch") {
      const next = this.team[action.index];
      if (!next || next.hp <= 0 || action.index === this.activeIndex) return ev;
      ev.push({ t: "message", text: `Gut gemacht, ${SPECIES[this.active.species].name}! Komm zurück!` });
      this.setActive(action.index, ev);
      this.foeAct(ev);
      this.endOfTurn(ev);
      return ev;
    }

    if (action.kind === "item") {
      const used = this.useItem(action.itemId, action.targetIndex, ev);
      if (!used || this.result) return ev;
      this.foeAct(ev);
      this.endOfTurn(ev);
      return ev;
    }

    const slot = this.active.moves[action.index];
    if (!slot) return ev;
    let playerMove: Move | null = slot.pp > 0 ? MOVES[slot.id] : null;
    if (!playerMove && this.active.moves.every((m) => m.pp <= 0)) playerMove = MOVES.rempler;
    if (!playerMove) {
      ev.push({ t: "message", text: "Keine AP mehr für diese Attacke!" });
      return ev;
    }
    const foeMove = this.chooseFoeMove();
    const playerSpeed = this.speed("player");
    const foeSpeed = this.speed("foe");
    const pPrio = playerMove.priority ?? 0;
    const fPrio = foeMove.priority ?? 0;
    const playerFirst =
      pPrio !== fPrio ? pPrio > fPrio : playerSpeed === foeSpeed ? Math.random() < 0.5 : playerSpeed > foeSpeed;

    const order: [Side, Move][] = playerFirst
      ? [["player", playerMove], ["foe", foeMove]]
      : [["foe", foeMove], ["player", playerMove]];

    const startFoe = this.foeIndex;
    const startActive = this.activeIndex;
    for (const [side, move] of order) {
      if (this.result || this.needsSwitch) break;
      // A creature that just got replaced does not act in the same turn.
      if (side === "foe" && this.foeIndex !== startFoe) continue;
      if (side === "player" && this.activeIndex !== startActive) continue;
      if (this.creature(side).hp <= 0) continue;
      if (side === "player" && slot.pp > 0 && move.id === slot.id) slot.pp -= 1;
      if (side === "foe") this.spendFoePp(move);
      this.performMove(side, move, ev);
    }
    this.endOfTurn(ev);
    return ev;
  }

  replaceFainted(index: number): BattleEvent[] {
    const ev: BattleEvent[] = [];
    const next = this.team[index];
    if (!next || next.hp <= 0) return ev;
    this.needsSwitch = false;
    this.setActive(index, ev);
    return ev;
  }

  private setActive(index: number, ev: BattleEvent[]) {
    this.activeIndex = index;
    this.stages.player = zeroStages();
    this.participants.add(this.active.uid);
    ev.push({ t: "switch", side: "player", index });
    ev.push({ t: "message", text: `Los, ${SPECIES[this.active.species].name}!` });
  }

  private speed(side: Side) {
    const c = this.creature(side);
    let s = statValue(c, "spd") * stageMul(this.stages[side].spd);
    if (c.status === "paralyze") s *= 0.5;
    return s;
  }

  private spendFoePp(move: Move) {
    const slot = this.foe.moves.find((m) => MOVES[m.id] === move && m.pp > 0);
    if (slot) slot.pp -= 1;
  }

  private chooseFoeMove(): Move {
    const usable = this.foe.moves.filter((m) => m.pp > 0).map((m) => MOVES[m.id]);
    if (usable.length === 0) return MOVES.rempler;
    const target = SPECIES[this.active.species];
    const self = SPECIES[this.foe.species];
    const scores = usable.map((m) => {
      if (m.power > 0) {
        const stab = self.types.includes(m.type) ? 1.5 : 1;
        return Math.max(5, m.power * stab * effectiveness(m.type, target.types) * (m.accuracy / 100));
      }
      if (m.effect?.heal) return this.foe.hp < maxHp(this.foe) * 0.45 ? 90 : 2;
      if (m.effect?.status) return this.active.status ? 1 : 35;
      return 18;
    });
    // Wild creatures are a bit less clever than trainers.
    const sharpness = this.isTrainer ? 2 : 1;
    const weights = scores.map((s) => Math.pow(s, sharpness));
    let r = Math.random() * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < usable.length; i++) {
      r -= weights[i];
      if (r <= 0) return usable[i];
    }
    return usable[0];
  }

  private foeAct(ev: BattleEvent[]) {
    if (this.result || this.foe.hp <= 0 || this.needsSwitch) return;
    const move = this.chooseFoeMove();
    this.spendFoePp(move);
    this.performMove("foe", move, ev);
  }

  private performMove(side: Side, move: Move, ev: BattleEvent[]) {
    const user = this.creature(side);
    const targetSide: Side = side === "player" ? "foe" : "player";
    const target = this.creature(targetSide);
    const userName = this.label(side);

    if (user.status === "sleep") {
      const left = this.sleepTurns.get(user.uid) ?? 1 + Math.floor(Math.random() * 3);
      if (left > 0) {
        this.sleepTurns.set(user.uid, left - 1);
        ev.push({ t: "message", text: `${userName} schläft tief und fest …` });
        return;
      }
      user.status = null;
      this.sleepTurns.delete(user.uid);
      ev.push({ t: "status", side, status: null });
      ev.push({ t: "message", text: `${userName} ist aufgewacht!` });
    }
    if (user.status === "freeze") {
      if (Math.random() > 0.3) {
        ev.push({ t: "message", text: `${userName} ist eingefroren!` });
        return;
      }
      user.status = null;
      ev.push({ t: "status", side, status: null });
      ev.push({ t: "message", text: `${userName} ist aufgetaut!` });
    }
    if (user.status === "paralyze" && Math.random() < 0.25) {
      ev.push({ t: "message", text: `${userName} ist paralysiert und kann sich nicht bewegen!` });
      return;
    }

    ev.push({ t: "message", text: `${userName} setzt ${move.name} ein!` });
    const selfTargeted = move.power === 0 && move.effect?.target === "self";
    if (!selfTargeted && Math.random() * 100 > move.accuracy) {
      ev.push({ t: "miss", side });
      ev.push({ t: "message", text: "Die Attacke ging daneben!" });
      return;
    }
    ev.push({ t: "attack", side, moveId: move.id });

    if (move.power > 0) {
      const spec = SPECIES[user.species];
      const eff = effectiveness(move.type, SPECIES[target.species].types);
      const stab = spec.types.includes(move.type) ? 1.5 : 1;
      let atk = statValue(user, "atk") * stageMul(this.stages[side].atk);
      if (user.status === "burn") atk *= 0.75;
      const def = statValue(target, "def") * stageMul(this.stages[targetSide].def);
      const crit = Math.random() < 0.06;
      const rand = 0.85 + Math.random() * 0.15;
      let dmg = ((((2 * user.level) / 5 + 2) * move.power * (atk / def)) / 50 + 2) * stab * eff * rand;
      if (crit) dmg *= 1.5;
      const amount = Math.max(1, Math.floor(dmg));
      target.hp = Math.max(0, target.hp - amount);
      ev.push({ t: "damage", side: targetSide, hpLeft: target.hp, eff, crit });
      if (crit) ev.push({ t: "message", text: "Ein Volltreffer!" });
      if (eff > 1) ev.push({ t: "message", text: "Das ist sehr effektiv!" });
      else if (eff < 1) ev.push({ t: "message", text: "Das ist nicht sehr effektiv …" });
      if (target.status === "freeze" && move.type === "feuer") {
        target.status = null;
        ev.push({ t: "status", side: targetSide, status: null });
      }
    }

    const fx = move.effect;
    if (fx) {
      if (fx.heal && user.hp > 0) {
        const max = maxHp(user);
        user.hp = Math.min(max, user.hp + Math.floor(max * fx.heal));
        ev.push({ t: "heal", side, hpLeft: user.hp });
        ev.push({ t: "message", text: `${userName} hat KP zurückgewonnen!` });
      }
      if (fx.stat && fx.stages) {
        const affected: Side = fx.target === "self" ? side : targetSide;
        const cur = this.stages[affected][fx.stat];
        const next = Math.max(-6, Math.min(6, cur + fx.stages));
        const statName = fx.stat === "atk" ? "Angriff" : fx.stat === "def" ? "Verteidigung" : "Initiative";
        if (next === cur) {
          ev.push({ t: "message", text: `${statName} kann nicht weiter verändert werden!` });
        } else {
          this.stages[affected][fx.stat] = next;
          ev.push({ t: "stat", side: affected, delta: fx.stages });
          ev.push({ t: "message", text: `${statName} von ${this.label(affected)} ${fx.stages > 0 ? "steigt" : "sinkt"}!` });
        }
      }
      if (fx.status && target.hp > 0 && Math.random() < (fx.chance ?? 1)) {
        const immune =
          (fx.status === "burn" && SPECIES[target.species].types.includes("feuer")) ||
          (fx.status === "freeze" && SPECIES[target.species].types.includes("eis")) ||
          (fx.status === "paralyze" && SPECIES[target.species].types.includes("elektro"));
        if (!target.status && !immune) {
          target.status = fx.status;
          if (fx.status === "sleep") this.sleepTurns.set(target.uid, 1 + Math.floor(Math.random() * 3));
          ev.push({ t: "status", side: targetSide, status: fx.status });
          const text = {
            burn: "wurde verbrannt!",
            paralyze: "wurde paralysiert!",
            sleep: "ist eingeschlafen!",
            freeze: "wurde eingefroren!",
          }[fx.status];
          ev.push({ t: "message", text: `${this.label(targetSide)} ${text}` });
        } else if (move.power === 0) {
          ev.push({ t: "message", text: "Es hat keine Wirkung …" });
        }
      }
    }

    if (target.hp <= 0) this.handleFaint(targetSide, ev);
  }

  private handleFaint(side: Side, ev: BattleEvent[]) {
    ev.push({ t: "faint", side });
    ev.push({ t: "message", text: `${this.label(side)} wurde besiegt!` });
    if (side === "foe") {
      this.awardXp(ev);
      const nextFoe = this.foes.findIndex((c, i) => i > this.foeIndex && c.hp > 0);
      if (nextFoe >= 0) {
        this.foeIndex = nextFoe;
        this.stages.foe = zeroStages();
        this.participants = new Set([this.active.uid]);
        ev.push({ t: "switch", side: "foe", index: nextFoe });
        ev.push({ t: "message", text: `${this.trainerName} schickt ${SPECIES[this.foe.species].name} in den Kampf!` });
      } else {
        this.finish("win", ev);
      }
    } else {
      this.active.status = null;
      if (this.team.some((c) => c.hp > 0)) {
        this.needsSwitch = true;
      } else {
        this.finish("lose", ev);
      }
    }
  }

  private awardXp(ev: BattleEvent[]) {
    const foeSpec = SPECIES[this.foe.species];
    const base = Math.floor((foeSpec.xpYield * this.foe.level) / 5) * (this.isTrainer ? 1.5 : 1);
    for (const c of this.team) {
      if (c.hp <= 0) continue;
      const participated = this.participants.has(c.uid);
      const amount = Math.floor(c.uid === this.active.uid ? base : participated ? base * 0.6 : base * 0.3);
      if (amount <= 0) continue;
      const name = SPECIES[c.species].name;
      if (c.uid === this.active.uid || participated) {
        ev.push({ t: "message", text: `${name} erhält ${amount} EP!` });
      }
      const res = gainXp(c, amount);
      for (const level of res.levels) {
        ev.push({ t: "level", uid: c.uid, level });
        ev.push({ t: "message", text: `${name} erreicht Level ${level}!` });
      }
      for (const moveId of res.learned) {
        ev.push({ t: "message", text: `${name} lernt ${MOVES[moveId].name}!` });
      }
    }
  }

  private useItem(itemId: string, targetIndex: number, ev: BattleEvent[]): boolean {
    const item = ITEMS[itemId];
    if (!item) return false;
    if (item.kind === "ball") {
      if (this.isTrainer) {
        ev.push({ t: "message", text: "Du kannst die Pokemuns anderer Trainer nicht fangen!" });
        return false;
      }
      this.throwOrb(itemId, item.value, ev);
      return true;
    }
    const c = this.team[targetIndex];
    if (!c) return false;
    const name = SPECIES[c.species].name;
    if (item.kind === "heal") {
      if (c.hp <= 0 || c.hp >= maxHp(c)) return false;
      c.hp = Math.min(maxHp(c), c.hp + item.value);
      ev.push({ t: "message", text: `${item.name} eingesetzt. ${name} fühlt sich besser!` });
      if (targetIndex === this.activeIndex) ev.push({ t: "heal", side: "player", hpLeft: c.hp });
      return true;
    }
    if (item.kind === "revive") {
      if (c.hp > 0) return false;
      c.hp = Math.floor(maxHp(c) * item.value);
      ev.push({ t: "message", text: `${name} ist wieder auf den Beinen!` });
      return true;
    }
    if (item.kind === "cure") {
      if (!c.status) return false;
      c.status = null;
      ev.push({ t: "message", text: `${name} ist wieder gesund!` });
      if (targetIndex === this.activeIndex) ev.push({ t: "status", side: "player", status: null });
      return true;
    }
    return false;
  }

  private throwOrb(orbId: string, bonus: number, ev: BattleEvent[]) {
    const foe = this.foe;
    const spec = SPECIES[foe.species];
    const a = catchChance(foe, bonus);
    const perShake = Math.cbrt(a);
    let shakes = 0;
    while (shakes < 3 && Math.random() < perShake) shakes++;
    const caught = shakes >= 3;
    ev.push({ t: "message", text: `Du wirfst eine ${ITEMS[orbId].name}! (Fangchance ${Math.round(a * 100)} %)` });
    ev.push({ t: "orb", orbId, shakes, caught });
    if (caught) {
      ev.push({ t: "message", text: `Super! ${spec.name} wurde gefangen!` });
      this.awardXp(ev);
      this.finish("caught", ev);
    } else {
      ev.push({
        t: "message",
        text: shakes >= 2 ? "Argh! Fast geschafft!" : shakes === 1 ? "Oh nein, es hat sich befreit!" : "Es ist sofort ausgebrochen!",
      });
    }
  }

  private endOfTurn(ev: BattleEvent[]) {
    if (this.result || this.needsSwitch) return;
    for (const side of ["player", "foe"] as Side[]) {
      const c = this.creature(side);
      if (c.status === "burn" && c.hp > 0) {
        c.hp = Math.max(0, c.hp - Math.max(1, Math.floor(maxHp(c) / 12)));
        ev.push({ t: "message", text: `${this.label(side)} leidet unter der Verbrennung!` });
        ev.push({ t: "damage", side, hpLeft: c.hp, eff: 1, crit: false });
        if (c.hp <= 0) this.handleFaint(side, ev);
        if (this.result || this.needsSwitch) return;
      }
    }
  }

  private finish(result: BattleResult, ev: BattleEvent[]) {
    this.result = result;
    ev.push({ t: "end", result });
  }
}
