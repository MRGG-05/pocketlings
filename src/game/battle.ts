/** Rundenbasierter Kampf ohne Grafikbezug. Liefert Ereignisse, die nacheinander abgespielt werden. */
import { species } from "./data";
import { attack, catchChance, gainXp, maxHp, movesOf, xpReward, type Pocketling, type SaveData, type WeatherBoost } from "./rules";

export type Fx = "playerAttack" | "enemyAttack" | "capsule" | "caught" | "breakout" | "heal" | "swapPlayer" | "swapEnemy" | "faintPlayer" | "faintEnemy";

export interface BattleEvent {
  text: string;
  fx?: Fx;
  player: Pocketling;
  enemy: Pocketling;
}

export type Action =
  | { type: "move"; index: number }
  | { type: "switch"; index: number }
  | { type: "capsule" }
  | { type: "potion" }
  | { type: "run" };

export type Outcome = "won" | "lost" | "caught" | "fled";

export class Battle {
  active: number;
  enemyIndex = 0;
  outcome: Outcome | null = null;
  private events: BattleEvent[] = [];

  constructor(
    public save: SaveData,
    public enemies: Pocketling[],
    public trainer: string | null = null,
    public weather: WeatherBoost = "sonnig",
    private rnd: () => number = Math.random,
  ) {
    this.active = Math.max(0, save.team.findIndex((p) => p.hp > 0));
    this.see();
  }

  get player() {
    return this.save.team[this.active];
  }
  get enemy() {
    return this.enemies[this.enemyIndex];
  }
  /** Eigenes Pocketling ist k.o. und es muss gewechselt werden. */
  get mustSwitch() {
    return !this.outcome && this.player.hp <= 0;
  }

  private see() {
    if (!this.save.seen.includes(this.enemy.species)) this.save.seen.push(this.enemy.species);
  }
  private say(text: string, fx?: Fx) {
    this.events.push({ text, fx, player: { ...this.player }, enemy: { ...this.enemy } });
  }
  private name(p: Pocketling) {
    return species(p.species).name;
  }

  act(action: Action): BattleEvent[] {
    this.events = [];
    if (this.outcome) return [];
    if (this.mustSwitch && action.type !== "switch") return [];

    if (action.type === "move") {
      const move = movesOf(this.player)[action.index];
      if (!move) return [];
      const enemyFirst = species(this.enemy.species).speed > species(this.player.species).speed;
      if (enemyFirst) this.enemyTurn();
      if (this.player.hp > 0) this.playerMove(action.index);
      if (!enemyFirst && !this.outcome && this.enemy.hp > 0) this.enemyTurn();
      if (this.enemy.hp <= 0) this.enemyDown();
    } else if (action.type === "switch") {
      const next = this.save.team[action.index];
      if (!next || next.hp <= 0 || action.index === this.active) return [];
      const forced = this.player.hp <= 0;
      this.active = action.index;
      this.say(`Los, ${this.name(next)}!`, "swapPlayer");
      if (!forced) this.enemyTurn();
    } else if (action.type === "potion") {
      if (this.save.potions <= 0 || this.player.hp >= maxHp(this.player)) return [];
      this.save.potions--;
      this.player.hp = Math.min(maxHp(this.player), this.player.hp + 40);
      this.say(`${this.name(this.player)} erholt sich.`, "heal");
      this.enemyTurn();
    } else if (action.type === "capsule") {
      if (this.trainer) this.say("Fremde Pocketlings kann man nicht fangen!");
      else if (this.save.capsules <= 0) this.say("Keine Kapseln mehr. Kauf neue im Laden.");
      else this.throwCapsule();
    } else {
      if (this.trainer) this.say("Aus einem Duell kann man nicht fliehen!");
      else {
        this.outcome = "fled";
        this.say("Du bist entkommen.");
      }
    }
    return this.events;
  }

  private throwCapsule() {
    this.save.capsules--;
    this.say("Du wirfst eine Kapsel!", "capsule");
    if (this.rnd() < catchChance(this.enemy)) {
      const mon = { ...this.enemy };
      (this.save.team.length < 6 ? this.save.team : this.save.box).push(mon);
      if (!this.save.caught.includes(mon.species)) this.save.caught.push(mon.species);
      this.outcome = "caught";
      this.say(`Gefangen! ${this.name(mon)} gehört jetzt zu dir.`, "caught");
    } else {
      this.say(`${this.name(this.enemy)} ist ausgebrochen!`, "breakout");
      this.enemyTurn();
    }
  }

  private playerMove(index: number) {
    const move = movesOf(this.player)[index];
    const hit = attack(this.player, this.enemy, move, this.weather, this.rnd);
    this.enemy.hp = Math.max(0, this.enemy.hp - hit.damage);
    this.say(`${this.name(this.player)} setzt ${move.name} ein. ${describe(hit)}`, "playerAttack");
  }

  private enemyTurn() {
    if (this.enemy.hp <= 0 || this.player.hp <= 0) return;
    const moves = movesOf(this.enemy);
    const move = moves[Math.floor(this.rnd() * moves.length)];
    const hit = attack(this.enemy, this.player, move, this.weather, this.rnd);
    this.player.hp = Math.max(0, this.player.hp - hit.damage);
    this.say(`Gegnerisches ${this.name(this.enemy)} setzt ${move.name} ein. ${describe(hit)}`, "enemyAttack");
    if (this.player.hp <= 0) {
      this.say(`${this.name(this.player)} ist erschöpft.`, "faintPlayer");
      if (this.save.team.every((p) => p.hp <= 0)) {
        this.outcome = "lost";
        this.say("Du hast keine fitten Pocketlings mehr …");
      }
    }
  }

  private enemyDown() {
    this.say(`${this.name(this.enemy)} ist besiegt!`, "faintEnemy");
    if (this.player.hp > 0) {
      const xp = xpReward(this.enemy);
      const before = this.name(this.player);
      const growth = gainXp(this.player, xp);
      this.say(`${before} erhält ${xp} EP.`);
      if (growth.levels) this.say(`${before} ist jetzt Level ${this.player.level}!`, "heal");
      if (growth.evolvedFrom) {
        if (!this.save.caught.includes(this.player.species)) this.save.caught.push(this.player.species);
        this.say(`Wow! ${before} entwickelt sich zu ${this.name(this.player)}!`, "swapPlayer");
      }
    }
    if (this.enemyIndex < this.enemies.length - 1) {
      this.enemyIndex++;
      this.see();
      this.say(`${this.trainer} schickt ${this.name(this.enemy)}!`, "swapEnemy");
    } else {
      this.outcome = "won";
      const coins = this.enemy.level * (this.trainer ? 30 : 6);
      this.save.coins += coins;
      this.say(`Sieg! Du erhältst ${coins} Münzen.`);
    }
  }
}

function describe(hit: { missed: boolean; effect: number }) {
  if (hit.missed) return "Daneben!";
  if (hit.effect > 1) return "Sehr effektiv!";
  if (hit.effect < 1) return "Nicht sehr effektiv.";
  return "";
}
