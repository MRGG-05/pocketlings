// Turn-based battle logic. `act()` mutates state and returns an ordered list of events that the presentation layer plays back.
import { Creature, MOVES, SPECIES, effectiveness, maxHp, stat, nameOf, xpFor, learnset, createCreature, TypeId } from './data';

export type Action = { type: 'move'; idx: number } | { type: 'ball'; ball: 'ball' | 'great' } | { type: 'potion' } | { type: 'switch'; idx: number } | { type: 'run' };
export type BEvent =
  | { t: 'msg'; text: string }
  | { t: 'anim'; who: 'player' | 'foe'; kind: 'attack' | 'hit' | 'faint' | 'heal' | 'buff' | 'debuff' | 'sendout'; type?: TypeId; eff?: number }
  | { t: 'hp'; who: 'player' | 'foe'; hp: number; max: number }
  | { t: 'xp'; frac: number; lv: number }
  | { t: 'catch'; shakes: number; success: boolean }
  | { t: 'swap'; who: 'player' | 'foe' }
  | { t: 'evolve'; from: string; to: string }
  | { t: 'needSwitch' }
  | { t: 'end'; result: 'win' | 'lose' | 'flee' | 'caught'; reward?: number };

export interface Items { ball: number; great: number; potion: number; }
export interface TrainerInfo { name: string; reward: number; badge?: string; }

export class Battle {
  active = 0;
  foeIdx = 0;
  stages = { player: { atk: 0, def: 0 }, foe: { atk: 0, def: 0 } };
  over = false;
  caught: Creature | null = null;
  participants = new Set<string>();
  constructor(public party: Creature[], public foes: Creature[], public items: Items, public trainer: TrainerInfo | null, public rng: () => number = Math.random) {
    this.active = Math.max(0, party.findIndex(c => c.hp > 0));
    this.participants.add(this.player.uid);
  }
  get player() { return this.party[this.active]; }
  get foe() { return this.foes[this.foeIdx]; }
  private mult(stage: number) { return stage >= 0 ? (2 + stage) / 2 : 2 / (2 - stage); }

  damage(att: Creature, def: Creature, move: typeof MOVES[string], who: 'player' | 'foe') {
    const defWho = who === 'player' ? 'foe' : 'player';
    const A = stat(att, 'atk') * this.mult(this.stages[who].atk), D = stat(def, 'def') * this.mult(this.stages[defWho].def);
    const stab = SPECIES[att.sp].types.includes(move.type) ? 1.5 : 1;
    const eff = effectiveness(move.type, SPECIES[def.sp].types);
    const crit = this.rng() < 1 / 16;
    const base = ((2 * att.lv) / 5 + 2) * move.power * (A / D) / 50 + 2;
    const dmg = Math.max(eff === 0 ? 0 : 1, Math.floor(base * stab * eff * (crit ? 1.5 : 1) * (0.85 + this.rng() * 0.15)));
    return { dmg, eff, crit };
  }

  private useMove(who: 'player' | 'foe', idx: number, ev: BEvent[]) {
    const att = who === 'player' ? this.player : this.foe;
    const def = who === 'player' ? this.foe : this.player;
    const defWho = who === 'player' ? 'foe' : 'player';
    const slot = att.moves[idx] ?? att.moves[0];
    const move = MOVES[slot.id];
    if (slot.pp > 0) slot.pp--;
    ev.push({ t: 'msg', text: `${nameOf(att)} setzt ${move.name} ein!` });
    if (this.rng() * 100 > move.acc) { ev.push({ t: 'msg', text: 'Die Attacke ging daneben!' }); return; }
    if (move.kind === 'dmg') {
      ev.push({ t: 'anim', who, kind: 'attack', type: move.type });
      const { dmg, eff, crit } = this.damage(att, def, move, who);
      def.hp = Math.max(0, def.hp - dmg);
      ev.push({ t: 'anim', who: defWho, kind: 'hit', type: move.type, eff });
      ev.push({ t: 'hp', who: defWho, hp: def.hp, max: maxHp(def) });
      if (crit) ev.push({ t: 'msg', text: 'Volltreffer!' });
      if (eff > 1) ev.push({ t: 'msg', text: 'Das ist sehr effektiv!' });
      else if (eff === 0) ev.push({ t: 'msg', text: `${nameOf(def)} ist immun!` });
      else if (eff < 1) ev.push({ t: 'msg', text: 'Das ist nicht sehr effektiv …' });
    } else if (move.kind === 'buffAtk') { this.stages[who].atk = Math.min(4, this.stages[who].atk + 1); ev.push({ t: 'anim', who, kind: 'buff' }, { t: 'msg', text: `Angriff von ${nameOf(att)} steigt!` }); }
    else if (move.kind === 'buffDef') { this.stages[who].def = Math.min(4, this.stages[who].def + 1); ev.push({ t: 'anim', who, kind: 'buff' }, { t: 'msg', text: `Verteidigung von ${nameOf(att)} steigt!` }); }
    else if (move.kind === 'debuffAtk') { this.stages[defWho].atk = Math.max(-4, this.stages[defWho].atk - 1); ev.push({ t: 'anim', who: defWho, kind: 'debuff' }, { t: 'msg', text: `Angriff von ${nameOf(def)} sinkt!` }); }
    else if (move.kind === 'heal') { att.hp = Math.min(maxHp(att), att.hp + Math.floor(maxHp(att) / 2)); ev.push({ t: 'anim', who, kind: 'heal' }, { t: 'hp', who, hp: att.hp, max: maxHp(att) }); }
  }

  private foeChoose() {
    const f = this.foe;
    const opts = f.moves.map((m, i) => ({ i, m: MOVES[m.id], w: 1 })).filter(o => f.moves[o.i].pp > 0);
    if (!opts.length) return 0;
    for (const o of opts) {
      if (o.m.kind === 'dmg') o.w = o.m.power / 25 * effectiveness(o.m.type, SPECIES[this.player.sp].types) + 0.5;
      else o.w = 0.6;
    }
    let r = this.rng() * opts.reduce((a, o) => a + o.w, 0);
    for (const o of opts) { r -= o.w; if (r <= 0) return o.i; }
    return opts[0].i;
  }

  start(): BEvent[] {
    const ev: BEvent[] = [];
    if (this.trainer) ev.push({ t: 'msg', text: `${this.trainer.name} fordert dich heraus!` }, { t: 'msg', text: `${this.trainer.name} schickt ${nameOf(this.foe)} los!` });
    else ev.push({ t: 'msg', text: `Ein wildes ${nameOf(this.foe)} erscheint!` });
    ev.push({ t: 'anim', who: 'player', kind: 'sendout' }, { t: 'msg', text: `Los, ${nameOf(this.player)}!` });
    return ev;
  }

  private faintCheck(ev: BEvent[]): boolean {
    // returns true if battle phase should stop (needs switch / ended)
    if (this.foe.hp <= 0) {
      ev.push({ t: 'anim', who: 'foe', kind: 'faint' }, { t: 'msg', text: `${nameOf(this.foe)} wurde besiegt!` });
      this.grantXp(ev);
      if (this.foeIdx < this.foes.length - 1) {
        this.foeIdx++; this.stages.foe = { atk: 0, def: 0 };
        ev.push({ t: 'swap', who: 'foe' }, { t: 'msg', text: `${this.trainer?.name ?? 'Der Gegner'} schickt ${nameOf(this.foe)} los!` });
        return false;
      }
      this.over = true;
      if (this.trainer) ev.push({ t: 'msg', text: `Du hast ${this.trainer.name} besiegt!` }, { t: 'msg', text: `Du erhältst ${this.trainer.reward} Münzen${this.trainer.badge ? ' und den ' + this.trainer.badge : ''}!` });
      ev.push({ t: 'end', result: 'win', reward: this.trainer?.reward ?? 0 });
      return true;
    }
    if (this.player.hp <= 0) {
      ev.push({ t: 'anim', who: 'player', kind: 'faint' }, { t: 'msg', text: `${nameOf(this.player)} wurde besiegt!` });
      if (this.party.some(c => c.hp > 0)) { ev.push({ t: 'needSwitch' }); return true; }
      this.over = true;
      ev.push({ t: 'msg', text: 'Dir bleiben keine kampffähigen Pocketlings …' }, { t: 'end', result: 'lose' });
      return true;
    }
    return false;
  }

  private grantXp(ev: BEvent[]) {
    const f = this.foe;
    const total = Math.floor((SPECIES[f.sp].xp * f.lv) / 7 * (this.trainer ? 1.5 : 1));
    const share = [...this.participants].map(u => this.party.find(c => c.uid === u)).filter((c): c is Creature => !!c && c.hp > 0);
    const each = Math.max(1, Math.floor(total / Math.max(1, share.length)));
    for (const c of share) {
      c.xp += each;
      ev.push({ t: 'msg', text: `${nameOf(c)} erhält ${each} EP!` });
      while (c.lv < 60 && c.xp >= xpFor(c.lv + 1)) {
        const oldMax = maxHp(c); c.lv++;
        c.hp += maxHp(c) - oldMax;
        ev.push({ t: 'msg', text: `${nameOf(c)} erreicht Level ${c.lv}!` });
        for (const [l, m] of SPECIES[c.sp].moves) if (l === c.lv && !c.moves.some(x => x.id === m)) {
          if (c.moves.length < 4) c.moves.push({ id: m, pp: MOVES[m].pp }); else c.moves[Math.floor(this.rng() * 4)] = { id: m, pp: MOVES[m].pp };
          ev.push({ t: 'msg', text: `${nameOf(c)} lernt ${MOVES[m].name}!` });
        }
        const evo = SPECIES[c.sp].evolve;
        if (evo && c.lv >= evo.lv) {
          ev.push({ t: 'evolve', from: c.sp, to: evo.to });
          ev.push({ t: 'msg', text: `${SPECIES[c.sp].name} entwickelt sich zu ${SPECIES[evo.to].name}!` });
          const keepHpFrac = c.hp / oldMax;
          c.sp = evo.to; c.nick = undefined;
          c.hp = Math.max(1, Math.floor(maxHp(c) * keepHpFrac));
          for (const m of learnset(c.sp, c.lv)) if (!c.moves.some(x => x.id === m) && c.moves.length < 4) c.moves.push({ id: m, pp: MOVES[m].pp });
        }
      }
      if (c === this.player) {
        const lo = xpFor(c.lv), hi = xpFor(c.lv + 1);
        ev.push({ t: 'xp', frac: (c.xp - lo) / Math.max(1, hi - lo), lv: c.lv }, { t: 'hp', who: 'player', hp: c.hp, max: maxHp(c) });
      }
    }
  }

  act(a: Action): BEvent[] {
    const ev: BEvent[] = [];
    if (this.over) return ev;
    const foeMoveIdx = this.foeChoose();
    let playerFirst = true;
    if (a.type === 'run') {
      if (this.trainer) { ev.push({ t: 'msg', text: 'Du kannst nicht vor einem Trainerkampf fliehen!' }); }
      else {
        const odds = (stat(this.player, 'spd') * 128) / Math.max(1, stat(this.foe, 'spd')) + 30;
        if (this.rng() * 256 < odds) { this.over = true; ev.push({ t: 'msg', text: 'Du bist entkommen!' }, { t: 'end', result: 'flee' }); return ev; }
        ev.push({ t: 'msg', text: 'Flucht gescheitert!' });
      }
      this.foeTurn(foeMoveIdx, ev); return ev;
    }
    if (a.type === 'ball') {
      if (this.trainer) { ev.push({ t: 'msg', text: 'Das Pocketling gehört einem Trainer – du kannst es nicht fangen!' }); return ev; }
      if (this.items[a.ball] <= 0) { ev.push({ t: 'msg', text: 'Du hast keine solchen Kugeln mehr!' }); return ev; }
      this.items[a.ball]--;
      const f = this.foe, m = maxHp(f);
      const mulBall = a.ball === 'great' ? 1.6 : 1;
      const rate = (((3 * m - 2 * f.hp) * SPECIES[f.sp].catchRate * mulBall) / (3 * m)) / 255;
      const p = Math.min(1, Math.max(0.02, rate));
      const success = this.rng() < p;
      const shakes = success ? 3 : Math.floor(this.rng() * 3);
      ev.push({ t: 'msg', text: `Du wirfst eine ${a.ball === 'great' ? 'Superkugel' : 'Taschenkugel'}!` }, { t: 'catch', shakes, success });
      if (success) {
        this.over = true; this.caught = f;
        ev.push({ t: 'msg', text: `Gotcha! ${nameOf(f)} wurde gefangen!` }, { t: 'end', result: 'caught' });
        return ev;
      }
      ev.push({ t: 'msg', text: shakes === 0 ? 'Oh nein! Es ist sofort ausgebrochen!' : shakes === 1 ? 'Fast gefangen!' : 'So knapp! Es hat sich befreit!' });
      this.foeTurn(foeMoveIdx, ev); return ev;
    }
    if (a.type === 'potion') {
      if (this.items.potion <= 0) { ev.push({ t: 'msg', text: 'Keine Tränke mehr!' }); return ev; }
      const p = this.player;
      if (p.hp >= maxHp(p)) { ev.push({ t: 'msg', text: 'Die Lebenspunkte sind bereits voll.' }); return ev; }
      this.items.potion--; p.hp = Math.min(maxHp(p), p.hp + 30);
      ev.push({ t: 'msg', text: `${nameOf(p)} wird um 30 KP geheilt!` }, { t: 'anim', who: 'player', kind: 'heal' }, { t: 'hp', who: 'player', hp: p.hp, max: maxHp(p) });
      this.foeTurn(foeMoveIdx, ev); return ev;
    }
    if (a.type === 'switch') {
      const target = this.party[a.idx];
      if (!target || target.hp <= 0 || a.idx === this.active) { ev.push({ t: 'msg', text: 'Dieses Pocketling kann nicht kämpfen.' }); return ev; }
      const forced = this.player.hp <= 0;
      if (!forced) ev.push({ t: 'msg', text: `Zurück, ${nameOf(this.player)}!` });
      this.active = a.idx; this.stages.player = { atk: 0, def: 0 }; this.participants.add(target.uid);
      ev.push({ t: 'swap', who: 'player' }, { t: 'msg', text: `Los, ${nameOf(target)}!` });
      if (!forced) this.foeTurn(foeMoveIdx, ev);
      return ev;
    }
    // move
    const pm = this.player.moves[a.idx];
    if (!pm) return ev;
    const pSpd = stat(this.player, 'spd'), fSpd = stat(this.foe, 'spd');
    playerFirst = pSpd >= fSpd;
    const order: ('player' | 'foe')[] = playerFirst ? ['player', 'foe'] : ['foe', 'player'];
    for (const who of order) {
      if (this.over) break;
      if (who === 'player') { if (this.player.hp <= 0) continue; this.useMove('player', a.idx, ev); }
      else { if (this.foe.hp <= 0) continue; this.useMove('foe', foeMoveIdx, ev); }
      if (this.faintCheck(ev)) break;
    }
    return ev;
  }

  private foeTurn(idx: number, ev: BEvent[]) {
    if (this.foe.hp <= 0 || this.over) return;
    this.useMove('foe', idx, ev);
    this.faintCheck(ev);
  }

  healParty() { for (const c of this.party) { c.hp = maxHp(c); c.moves.forEach(m => { m.pp = MOVES[m.id].pp; }); } }
}

export { createCreature };
