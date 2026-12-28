/** Rundenbasierter Kampf inkl. 3D-Inszenierung an Ort und Stelle. */
import * as THREE from "three/webgpu";
import { audioState, sfx } from "./audio";
import { ITEMS, MOVES, TYPE_COLOR, species, type ItemId, type Move, type MoveId, type Trainer } from "./data";
import type { Engine } from "./engine";
import { catchChance, chooseMove, damage, gainXp, monName, registerCatch, stats, useItem, type Mon } from "./logic";
import { animateRig, buildCreature, buildOrb, type Rig } from "./models";
import { U } from "./render/uniforms";
import { clutter, groundAt } from "./world/collision";

export type Action =
  | { type: "move"; id: MoveId }
  | { type: "item"; item: ItemId }
  | { type: "switch"; index: number }
  | { type: "run" };

interface Actor {
  mon: Mon;
  rig: Rig;
  base: THREE.Vector3;
  lunge: number;
  shake: number;
}
interface Spark { mesh: THREE.Mesh; v: THREE.Vector3; life: number }

export class Battle {
  private me!: Actor;
  private foe!: Actor;
  private foes: Mon[];
  private trainer?: Trainer;
  private engine: Engine;
  private center = new THREE.Vector3();
  private dir: THREE.Vector3;
  private sparks: Spark[] = [];
  private sparkGeo = new THREE.IcosahedronGeometry(0.11, 0);
  private orb: THREE.Group | null = null;
  private orbAnim: { from: THREE.Vector3; to: THREE.Vector3; t: number } | null = null;
  private waiter: ((a: Action) => void) | null = null;
  private skip: (() => void) | null = null;
  private message = "";
  private forceSwitch = false;
  private fled = 0;
  private camT = 0;
  private side = 1;

  constructor(engine: Engine, foes: Mon[], dir: THREE.Vector3, trainer?: Trainer) {
    this.engine = engine;
    this.foes = foes;
    this.trainer = trainer;
    this.dir = dir.lengthSq() > 0.1 ? dir.clone() : new THREE.Vector3(0, 0, -1);
    this.side = 1;
    // Richtung und Kameraseite mit freier Sicht suchen
    const p = engine.pos;
    const up = new THREE.Vector3(0, 1, 0);
    let best = Infinity;
    const start = this.dir.clone();
    for (let i = 0; i < 8; i++) {
      const d = start.clone().applyAxisAngle(up, ((i % 2 ? -1 : 1) * Math.ceil(i / 2) * Math.PI) / 4);
      const cx = p.x + d.x * 5;
      const cz = p.z + d.z * 5;
      for (const sd of [1, -1]) {
        const camX = cx - d.x * 5.2 - d.z * 4.6 * sd;
        const camZ = cz - d.z * 5.2 + d.x * 4.6 * sd;
        let score = i * 0.1 + (groundAt(cx, cz) < 0.2 ? 20 : 0) + Math.abs(groundAt(cx, cz) - p.y);
        for (const k of [-2.6, 0, 2.6]) {
          const x = cx + d.x * k;
          const z = cz + d.z * k;
          score += clutter(x, z) * 2;
          for (let f = 0.2; f < 0.9; f += 0.17) score += clutter(x + (camX - x) * f, z + (camZ - z) * f);
        }
        if (score < best) {
          best = score;
          this.dir.copy(d);
          this.side = sd;
        }
      }
    }
    this.center.set(p.x + this.dir.x * 5, 0, p.z + this.dir.z * 5);
    this.center.y = groundAt(this.center.x, this.center.z);
  }

  private actor(mon: Mon, mine: boolean): Actor {
    const rig = buildCreature(mon.sp);
    const base = this.center.clone().addScaledVector(this.dir, mine ? -2.6 : 2.6);
    base.y = Math.max(groundAt(base.x, base.z), 0);
    rig.root.position.copy(base);
    rig.root.rotation.y = Math.atan2(this.dir.x, this.dir.z) + (mine ? 0 : Math.PI);
    this.engine.scene.add(rig.root);
    return { mon, rig, base, lunge: 0, shake: 0 };
  }

  private view(ready = false) {
    const f = (a: Actor) => ({ name: monName(a.mon), sp: a.mon.sp, lvl: a.mon.lvl, hp: Math.max(0, a.mon.hp), max: stats(a.mon).maxHp });
    this.engine.store.set({
      battle: {
        kind: this.trainer ? "trainer" : "wild", trainer: this.trainer?.name, me: f(this.me), foe: f(this.foe),
        message: this.message, ready, forceSwitch: this.forceSwitch,
      },
    });
    this.engine.store.bump();
  }

  private say(text: string, ms = 1150) {
    this.message = text;
    this.view();
    return new Promise<void>((res) => {
      const done = () => {
        clearTimeout(timer);
        this.skip = null;
        res();
      };
      const timer = setTimeout(done, ms);
      this.skip = done;
    });
  }
  next() {
    this.skip?.();
  }
  choose(a: Action) {
    const w = this.waiter;
    if (!w) return;
    this.waiter = null;
    sfx("select");
    w(a);
  }
  private input(prompt: string) {
    this.message = prompt;
    return new Promise<Action>((res) => {
      this.waiter = res;
      this.view(true);
    });
  }

  private seen(id: number) {
    if (!this.engine.save.seen.includes(id)) this.engine.save.seen.push(id);
  }

  async run() {
    const save = this.engine.save;
    audioState.battle = true;
    sfx("encounter");
    this.foe = this.actor(this.foes[0], false);
    this.me = this.actor(save.party.find((m) => m.hp > 0)!, true);
    // Spieler schaut zu
    this.seen(this.foe.mon.sp);
    await this.say(this.trainer ? `${this.trainer.name} schickt ${monName(this.foe.mon)} in den Kampf!` : `Ein wildes ${monName(this.foe.mon)} erscheint!`, 1500);
    await this.say(`Los, ${monName(this.me.mon)}!`, 800);

    let foeIndex = 0;
    for (;;) {
      const action = await this.input(`Was soll ${monName(this.me.mon)} tun?`);
      let foeTurn = true;

      if (action.type === "run") {
        if (this.trainer) {
          await this.say("Vor einem Trainerkampf kann man nicht fliehen!");
          continue;
        }
        const chance = 0.65 + (stats(this.me.mon).spd - stats(this.foe.mon).spd) / 100 + ++this.fled * 0.15;
        if (Math.random() < chance) {
          await this.say("Du bist entkommen!", 900);
          return this.finish(false);
        }
        await this.say("Flucht fehlgeschlagen!");
      } else if (action.type === "switch") {
        const m = save.party[action.index];
        if (!m || m.hp <= 0 || m === this.me.mon) continue;
        await this.say(`Komm zurück, ${monName(this.me.mon)}!`, 700);
        this.swapMine(m);
        await this.say(`Los, ${monName(m)}!`, 800);
      } else if (action.type === "item") {
        const it = ITEMS[action.item];
        if (save.bag[action.item] <= 0) continue;
        if ("ball" in it) {
          if (this.trainer) {
            await this.say("Fremde Pocketlings darf man nicht fangen!");
            continue;
          }
          save.bag[action.item]--;
          if (await this.throwOrb(it.ball)) return this.finish(false);
        } else {
          // Ziel: aktives Pocketling; Beleber wirkt auf das erste besiegte
          const target = "revive" in it ? save.party.find((m) => m.hp <= 0) : this.me.mon;
          const msg = target ? useItem(target, action.item) : null;
          if (!msg) {
            await this.say("Das hätte keine Wirkung.");
            continue;
          }
          save.bag[action.item]--;
          sfx("heal");
          this.burst(this.me, "#86efac");
          await this.say(msg);
        }
      } else {
        const mine = this.me.mon.moves.find((m) => m.id === action.id);
        const struggling = !this.me.mon.moves.some((m) => m.pp > 0);
        if (!struggling && (!mine || mine.pp <= 0)) continue;
        const foeMove = chooseMove(this.foe.mon, this.me.mon);
        const meFirst = stats(this.me.mon).spd >= stats(this.foe.mon).spd;
        const order: [Actor, Actor, MoveId][] = [
          [this.me, this.foe, struggling ? "rempler" : action.id],
          [this.foe, this.me, foeMove],
        ];
        if (!meFirst) order.reverse();
        for (const [a, d, id] of order) {
          if (a.mon.hp <= 0 || d.mon.hp <= 0) continue;
          await this.attack(a, d, id);
        }
        foeTurn = false;
      }

      if (foeTurn && this.foe.mon.hp > 0) await this.attack(this.foe, this.me, chooseMove(this.foe.mon, this.me.mon));

      if (this.foe.mon.hp <= 0) {
        this.foe.rig.root.visible = false;
        this.burst(this.foe, "#ffffff");
        await this.say(`${monName(this.foe.mon)} wurde besiegt!`);
        if (this.me.mon.hp > 0) await this.reward();
        foeIndex++;
        if (foeIndex < this.foes.length) {
          this.engine.scene.remove(this.foe.rig.root);
          this.foe = this.actor(this.foes[foeIndex], false);
          this.seen(this.foe.mon.sp);
          await this.say(`${this.trainer!.name} schickt ${monName(this.foe.mon)}!`);
        } else {
          await this.victory();
          return this.finish(false);
        }
      }

      if (this.me.mon.hp <= 0) {
        this.me.rig.root.visible = false;
        await this.say(`${monName(this.me.mon)} kann nicht mehr kämpfen!`);
        if (!save.party.some((m) => m.hp > 0)) {
          const fee = Math.min(save.money, Math.round(save.money * 0.1));
          save.money -= fee;
          await this.say(`Du hast keine fitten Pocketlings mehr … (-${fee} ¥)`, 1800);
          return this.finish(true);
        }
        this.forceSwitch = true;
        let pick: Mon | undefined;
        while (!pick || pick.hp <= 0) {
          const a = await this.input("Wähle dein nächstes Pocketling!");
          if (a.type === "switch") pick = save.party[a.index];
        }
        this.forceSwitch = false;
        this.swapMine(pick);
        await this.say(`Los, ${monName(pick)}!`, 800);
      }
    }
  }

  private swapMine(m: Mon) {
    this.engine.scene.remove(this.me.rig.root);
    this.me = this.actor(m, true);
  }

  private async attack(a: Actor, d: Actor, id: MoveId) {
    const move: Move = MOVES[id];
    const pp = a.mon.moves.find((m) => m.id === id);
    if (pp && pp.pp > 0) pp.pp--;
    a.lunge = 1;
    await this.say(`${monName(a.mon)} setzt ${move.name} ein!`, 650);
    if (move.heal) {
      a.mon.hp = Math.min(stats(a.mon).maxHp, a.mon.hp + Math.ceil(stats(a.mon).maxHp * move.heal));
      sfx("heal");
      this.burst(a, "#86efac");
      return this.say(`${monName(a.mon)} erholt sich.`, 800);
    }
    const hit = damage(a.mon, d.mon, move, this.engine.env.weatherOverride ?? this.engine.env.weather);
    if (hit.miss) return this.say("Daneben!", 800);
    d.mon.hp = Math.max(0, d.mon.hp - hit.dmg);
    d.shake = 1;
    this.burst(d, TYPE_COLOR[move.type]);
    sfx(hit.eff > 1 ? "super" : "hit");
    const extra = [hit.crit ? "Volltreffer!" : "", hit.eff > 1 ? "Das ist sehr effektiv!" : hit.eff < 1 ? "Nicht sehr effektiv …" : ""].filter(Boolean).join(" ");
    await this.say(extra || `${hit.dmg} Schaden.`, 850);
  }

  private async reward() {
    const res = gainXp(this.me.mon, this.foe.mon, !!this.trainer);
    for (const m of res.msgs) {
      if (m.includes("Level")) sfx("level");
      await this.say(m, 900);
    }
    if (!this.trainer) {
      const money = this.foe.mon.lvl * 8;
      this.engine.save.money += money;
      await this.say(`Du findest ${money} ¥.`, 700);
    }
    if (res.evolveTo) {
      await this.say(`Nanu? ${monName(this.me.mon)} beginnt zu leuchten …`, 1500);
      this.burst(this.me, "#fef08a");
      sfx("catch");
      const msg = this.engine.evolveNow(this.me.mon.uid, res.evolveTo);
      this.swapMine(this.me.mon);
      await this.say(msg, 2000);
    }
  }

  private async victory() {
    const t = this.trainer;
    if (!t) return;
    const save = this.engine.save;
    save.beaten.push(t.id);
    save.money += t.reward;
    await this.say(`${t.name}: „${t.win}“`, 2000);
    await this.say(`Du erhältst ${t.reward} ¥.`);
    if (t.badge && !save.badges.includes(t.badge)) {
      save.badges.push(t.badge);
      sfx("catch");
      await this.say(`Du hast den ${t.badge} erhalten! (${save.badges.length}/4)`, 2200);
      if (save.badges.length === 4) await this.say("Alle vier Orden! Du bist der Champion der Insel!", 3500);
    }
  }

  private async throwOrb(power: number) {
    this.orb = buildOrb(power > 1);
    this.engine.scene.add(this.orb);
    const to = this.foe.base.clone().add(new THREE.Vector3(0, 0.8, 0));
    const from = this.me.base.clone().addScaledVector(this.dir, -2).add(new THREE.Vector3(0, 1.6, 0));
    this.orbAnim = { from, to, t: 0 };
    sfx("throw");
    await this.say("Du wirfst eine Kugel!", 750);
    this.foe.rig.root.visible = false;
    this.burst(this.foe, "#ffffff");
    this.orbAnim = { from: to, to: this.foe.base.clone().add(new THREE.Vector3(0, 0.25, 0)), t: 0 };
    await this.say("…", 600);
    const p = catchChance(this.foe.mon, power);
    const each = Math.pow(p, 1 / 3);
    for (let i = 0; i < 3; i++) {
      this.orb.userData.wobble = 1;
      sfx("shake");
      await this.say("Wackel …".repeat(1) + " ●".repeat(i + 1), 650);
      if (Math.random() > each) {
        this.removeOrb();
        this.foe.rig.root.visible = true;
        this.burst(this.foe, "#f87171");
        await this.say(`${monName(this.foe.mon)} hat sich befreit!`);
        return false;
      }
    }
    sfx("catch");
    this.burst(this.foe, "#fde047");
    const save = this.engine.save;
    const full = save.party.length >= 6;
    registerCatch(save, this.foe.mon);
    await this.say(`Gefangen! ${monName(this.foe.mon)} gehört jetzt dir.`, 1800);
    if (full) await this.say("Dein Team ist voll – es wartet in der Box.", 1500);
    if (this.me.mon.hp > 0) await this.reward();
    return true;
  }

  private removeOrb() {
    if (this.orb) this.engine.scene.remove(this.orb);
    this.orb = null;
    this.orbAnim = null;
  }

  private burst(a: Actor, color: string) {
    const mat = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(color).multiplyScalar(2.5) });
    const at = a.base.clone().add(new THREE.Vector3(0, 0.9, 0));
    for (let i = 0; i < 26; i++) {
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.position.copy(at);
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.2, Math.random() - 0.5).normalize().multiplyScalar(2 + Math.random() * 4);
      this.engine.scene.add(mesh);
      this.sparks.push({ mesh, v, life: 0.5 + Math.random() * 0.4 });
    }
  }

  private finish(lost: boolean) {
    this.removeOrb();
    this.sparks.forEach((s) => this.engine.scene.remove(s.mesh));
    this.sparks = [];
    this.engine.scene.remove(this.me.rig.root, this.foe.rig.root);
    this.engine.endBattle(lost);
  }

  update(dt: number, t: number) {
    for (const a of [this.me, this.foe]) {
      if (!a) continue;
      a.lunge = Math.max(0, a.lunge - dt * 2.2);
      a.shake = Math.max(0, a.shake - dt * 2);
      const toward = a === this.me ? 1 : -1;
      a.rig.root.position.copy(a.base).addScaledVector(this.dir, Math.sin(a.lunge * Math.PI) * 1.8 * toward);
      a.rig.root.position.x += Math.sin(t * 60) * a.shake * 0.15;
      animateRig(a.rig, t + (toward > 0 ? 0 : 2), a.lunge > 0 ? 3 : 0);
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      s.v.y -= 6 * dt;
      s.mesh.position.addScaledVector(s.v, dt);
      s.mesh.scale.setScalar(Math.max(0, s.life * 1.6));
      if (s.life <= 0) {
        this.engine.scene.remove(s.mesh);
        this.sparks.splice(i, 1);
      }
    }
    if (this.orb && this.orbAnim) {
      const o = this.orbAnim;
      o.t = Math.min(1, o.t + dt * 1.6);
      this.orb.position.lerpVectors(o.from, o.to, o.t);
      this.orb.position.y += Math.sin(o.t * Math.PI) * 1.8;
      if (o.t < 1) this.orb.rotation.x += dt * 12;
      else this.orb.rotation.set(0, Math.atan2(-this.dir.x, -this.dir.z), Math.sin(t * 18) * (this.orb.userData.wobble ?? 0) * 0.6);
      this.orb.userData.wobble = Math.max(0, (this.orb.userData.wobble ?? 0) - dt * 1.8);
    }
  }

  updateCamera(cam: THREE.PerspectiveCamera, dt: number) {
    this.camT += dt;
    const side = new THREE.Vector3(-this.dir.z, 0, this.dir.x).multiplyScalar(this.side);
    const portrait = cam.aspect < 1 ? 2.3 : 1;
    const want = this.center
      .clone()
      .addScaledVector(this.dir, -5.2 * portrait)
      .addScaledVector(side, (4.6 + Math.sin(this.camT * 0.25) * 0.7) * portrait);
    want.y = Math.max(this.center.y + 3.4 * portrait, groundAt(want.x, want.z) + 1.5);
    if (this.camT <= dt) cam.position.copy(want);
    cam.position.lerp(want, Math.min(1, dt * 3));
    cam.lookAt(this.center.x, this.center.y - (portrait > 1 ? 1.2 : 0.2), this.center.z);
    U.seeTarget.value.copy(this.center);
    U.seeRadius.value = 5;
    U.seeEnd.value = 1.6;
    this.engine.pipeline.uFocus.value = cam.position.distanceTo(this.center);
  }

  get speciesName() {
    return species(this.foe.mon.sp).name;
  }
}
