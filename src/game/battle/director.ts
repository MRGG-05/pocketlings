import { Group, Mesh, Vector3 } from "three/webgpu";
import type { Audio } from "../core/audio";
import { Creature3D } from "../creatures/creature3d";
import { Rig } from "../creatures/rig";
import { MOVES } from "../data/moves";
import { SPECIES } from "../data/species";
import type { Battle, BattleEvent, Side } from "../logic/battle";
import type { StatusId } from "../types";
import type { Colliders } from "../world/colliders";
import type { Heightfield } from "../world/heightfield";
import { Vfx } from "./vfx";

export interface Display {
  playerIndex: number;
  foeIndex: number;
  playerHp: number;
  foeHp: number;
  playerStatus: StatusId | null;
  foeStatus: StatusId | null;
  playerLevel: number;
}

export interface DirectorHooks {
  message(text: string): void;
  publish(): void;
}

interface Tween {
  time: number;
  duration: number;
  fn: (t: number) => void;
  done: () => void;
  skippable: boolean;
}

const ORB_COLORS: Record<string, number> = { kugel: 0xf0483e, superkugel: 0x2f7ff0, ultrakugel: 0xf6c12a };

const speciesName = (id: string) => SPECIES[id].name;

export function createOrbModel(orbId: string) {
  const r = new Rig(1);
  const color = ORB_COLORS[orbId] ?? ORB_COLORS.kugel;
  r.ball("body", color, [0, 0.035, 0], [0.13, 0.105, 0.13]);
  r.ball("body", 0xf8f8fb, [0, -0.035, 0], [0.13, 0.105, 0.13]);
  r.ball("body", 0x22202c, [0, 0, 0], [0.136, 0.025, 0.136]);
  r.ball("body", 0xffffff, [0, 0, 0.132], [0.036, 0.036, 0.016]);
  r.ball("body", 0xffe27a, [0, 0, 0.146], [0.018, 0.018, 0.008], [0, 0, 0], "glow");
  return r.build().root;
}

export class BattleDirector {
  readonly stage = new Group();
  readonly playerSpot = new Vector3();
  readonly foeSpot = new Vector3();
  readonly trainerSpot = new Vector3();
  readonly foeTrainerSpot = new Vector3();
  private forward = new Vector3(0, 0, 1);
  private side = new Vector3(1, 0, 0);
  private player!: Creature3D;
  private foe!: Creature3D;
  private orb: Group | null = null;
  private tweens: Tween[] = [];
  private shake = 0;
  private time = 0;
  battle!: Battle;
  display!: Display;
  /** Lets the trainer play a throwing gesture. */
  onThrow: (() => void) | null = null;

  constructor(
    private vfx: Vfx,
    private audio: Audio,
    private hf: Heightfield,
    private colliders: Colliders,
  ) {
    this.stage.add(vfx.group);
  }

  private floor(p: Vector3) {
    const ground = this.hf.groundAt(p.x, p.z);
    const water = this.hf.waterAt(p.x, p.z);
    p.y = water !== null ? Math.max(ground, water - 0.1) : ground;
    return p;
  }

  private layout(playerPos: Vector3, foePos: Vector3, gap: number) {
    const base = Math.atan2(foePos.x - playerPos.x, foePos.z - playerPos.z);
    let best = base;
    let bestScore = Infinity;
    const probe = new Vector3();
    for (const turn of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.5, -2.5, Math.PI]) {
      const a = base + turn;
      const fx = Math.sin(a);
      const fz = Math.cos(a);
      let score = Math.abs(turn) * 0.4;
      const heights: number[] = [];
      for (const d of [1.8, 1.8 + gap]) {
        probe.set(playerPos.x + fx * d, 0, playerPos.z + fz * d);
        const h = this.floor(probe).y;
        heights.push(h);
        if (this.colliders.blocked(probe.x, probe.z, 0.8)) score += 6;
        const water = this.hf.waterAt(probe.x, probe.z);
        if (water !== null && water - this.hf.heightAt(probe.x, probe.z) > 0.5) score += 3;
      }
      score += Math.abs(heights[1] - heights[0]) * 2.5 + Math.abs(heights[0] - playerPos.y) * 1.5;
      // The camera sits behind the player's creature, slightly to its right.
      const cx = playerPos.x + fx * 1.8 - fx * 4.4 - fz * 3;
      const cz = playerPos.z + fz * 1.8 - fz * 4.4 + fx * 3;
      for (let k = 0; k <= 4; k++) {
        const t = k / 4;
        const x = cx + (playerPos.x + fx * (1.8 + gap) - cx) * t;
        const z = cz + (playerPos.z + fz * (1.8 + gap) - cz) * t;
        if (this.colliders.blocked(x, z, 1.1)) score += 1.6;
        if (this.colliders.insideBuilding(x, z)) score += 8;
        if (this.hf.heightAt(x, z) > playerPos.y + 1.7) score += 3;
      }
      if (score < bestScore) {
        bestScore = score;
        best = a;
      }
    }
    this.forward.set(Math.sin(best), 0, Math.cos(best));
    this.side.set(-this.forward.z, 0, this.forward.x);
    this.floor(this.playerSpot.copy(playerPos).addScaledVector(this.forward, 1.8));
    this.floor(this.foeSpot.copy(this.playerSpot).addScaledVector(this.forward, gap));
    this.floor(this.trainerSpot.copy(this.playerSpot).addScaledVector(this.forward, -1.9).addScaledVector(this.side, -1.3));
    this.floor(this.foeTrainerSpot.copy(this.foeSpot).addScaledVector(this.forward, 2.2).addScaledVector(this.side, -1.4));
  }

  /** Fixed places on an arena court: you at the open end, the leader's side by the hall. */
  court: { center: Vector3; face: number } | null = null;

  setup(battle: Battle, playerPos: Vector3, foePos: Vector3) {
    this.battle = battle;
    this.display = {
      playerIndex: battle.activeIndex,
      foeIndex: battle.foeIndex,
      playerHp: battle.active.hp,
      foeHp: battle.foe.hp,
      playerStatus: battle.active.status,
      foeStatus: battle.foe.status,
      playerLevel: battle.active.level,
    };
    this.player = new Creature3D(battle.active.species, battle.active.shiny);
    this.foe = new Creature3D(battle.foe.species, battle.foe.shiny);
    const gap = 3.6 + Math.min(3.4, this.foe.height * 0.9 + this.player.height * 0.4);
    if (this.court) this.layoutCourt(this.court.center, this.court.face, gap);
    else this.layout(playerPos, foePos, gap);
    this.stage.add(this.player.root, this.foe.root);
    this.place();
    this.player.root.scale.setScalar(0.001);
  }

  private layoutCourt(center: Vector3, face: number, gap: number) {
    this.forward.set(-Math.sin(face), 0, -Math.cos(face));
    this.side.set(-this.forward.z, 0, this.forward.x);
    this.floor(this.playerSpot.copy(center).addScaledVector(this.forward, -gap / 2));
    this.floor(this.foeSpot.copy(center).addScaledVector(this.forward, gap / 2));
    this.playerSpot.y += 0.12;
    this.foeSpot.y += 0.12;
    this.floor(this.trainerSpot.copy(this.playerSpot).addScaledVector(this.forward, -1.9).addScaledVector(this.side, -1.3));
    this.floor(this.foeTrainerSpot.copy(this.foeSpot).addScaledVector(this.forward, 2.2).addScaledVector(this.side, -1.4));
  }

  private place() {
    this.player.root.position.copy(this.playerSpot);
    this.player.root.rotation.set(0, Math.atan2(this.forward.x, this.forward.z), 0);
    this.foe.root.position.copy(this.foeSpot);
    this.foe.root.rotation.set(0, Math.atan2(-this.forward.x, -this.forward.z), 0);
  }

  private tween(duration: number, fn: (t: number) => void = () => {}, skippable = false) {
    return new Promise<void>((done) => this.tweens.push({ time: 0, duration, fn, done, skippable }));
  }

  /** Fast forward the current message pause. */
  skip() {
    for (const t of this.tweens) if (t.skippable && t.time > 0.2) t.time = t.duration;
  }

  private centre(c: Creature3D, out = new Vector3()) {
    return out.copy(c.root.position).add(new Vector3(0, Math.min(1.8, c.height * 0.55), 0));
  }

  async sendOut() {
    this.audio.play("throw");
    this.onThrow?.();
    await this.tween(0.25);
    this.vfx.sparkle(this.centre(this.player), 0xbfe8ff, 1);
    await this.tween(0.4, (t) => {
      const s = t < 0.7 ? (t / 0.7) * 1.15 : 1.15 - ((t - 0.7) / 0.3) * 0.15;
      this.player.root.scale.setScalar(Math.max(0.001, s));
    });
  }

  async intro(message: string, hooks: DirectorHooks) {
    hooks.message(message);
    this.foe.flash(0.01);
    const lead = this.foe;
    await this.tween(0.9, (t) => {
      lead.root.position.y = this.foeSpot.y + Math.sin(Math.min(1, t * 1.6) * Math.PI) * 0.5;
    });
    await this.tween(0.5, undefined, true);
    const name = this.battle.active;
    hooks.message(`Los, ${speciesName(name.species)}!`);
    await this.sendOut();
    await this.tween(0.45, undefined, true);
  }

  async play(events: BattleEvent[], hooks: DirectorHooks) {
    for (let i = 0; i < events.length; i++) {
      const e = events[i];
      const who = (side: Side) => (side === "player" ? this.player : this.foe);
      const other = (side: Side) => (side === "player" ? this.foe : this.player);
      switch (e.t) {
        case "message": {
          hooks.message(e.text);
          await this.tween(0.45 + Math.min(1.1, e.text.length * 0.017), undefined, true);
          break;
        }
        case "attack": {
          const move = MOVES[e.moveId];
          const actor = who(e.side);
          const target = other(e.side);
          const home = e.side === "player" ? this.playerSpot : this.foeSpot;
          const towards = e.side === "player" ? this.forward : this.forward.clone().negate();
          const physical = move.vfx === "impact";
          const reach = physical ? home.distanceTo(e.side === "player" ? this.foeSpot : this.playerSpot) - 1.1 : 0.55;
          if (move.power > 0) {
            await this.tween(physical ? 0.28 : 0.2, (t) => {
              actor.root.position.copy(home).addScaledVector(towards, reach * t * t);
              actor.root.position.y += Math.sin(t * Math.PI) * (physical ? 0.6 : 0.15);
              actor.moving = 1;
            });
          }
          if (move.vfx !== "impact") this.audio.play(move.vfx === "heal" || move.vfx === "buff" ? "heal" : move.vfx === "debuff" || move.vfx === "sleep" ? "star" : move.vfx);
          const from = this.centre(actor);
          const to = this.centre(target);
          const travel = this.vfx.play(move.vfx, from, to, Math.max(actor.height, target.height));
          await this.tween(travel);
          void this.tween(0.25, (t) => {
            actor.root.position.copy(home).addScaledVector(towards, move.power > 0 ? reach * (1 - t) : 0);
            actor.moving = t < 0.9 ? 1 : 0;
          });
          if (move.power === 0) await this.tween(0.25);
          break;
        }
        case "miss": {
          const target = other(e.side);
          const spot = e.side === "player" ? this.foeSpot : this.playerSpot;
          this.audio.play("throw");
          await this.tween(0.4, (t) => {
            target.root.position.copy(spot).addScaledVector(this.side, Math.sin(t * Math.PI) * 0.8);
          });
          break;
        }
        case "damage": {
          const target = who(e.side);
          const spot = e.side === "player" ? this.playerSpot : this.foeSpot;
          const back = e.side === "player" ? this.forward.clone().negate() : this.forward;
          target.flash();
          this.shake = e.eff > 1 || e.crit ? 0.32 : 0.16;
          this.audio.play(e.eff > 1 || e.crit ? "superhit" : "hit");
          if (e.side === "player") this.display.playerHp = e.hpLeft;
          else this.display.foeHp = e.hpLeft;
          hooks.publish();
          await this.tween(0.45, (t) => {
            target.root.position.copy(spot).addScaledVector(back, Math.sin(t * Math.PI) * 0.35);
          });
          break;
        }
        case "heal": {
          if (e.side === "player") this.display.playerHp = e.hpLeft;
          else this.display.foeHp = e.hpLeft;
          this.vfx.play("heal", this.centre(who(e.side)), this.centre(who(e.side)), who(e.side).height);
          this.audio.play("heal");
          hooks.publish();
          await this.tween(0.6);
          break;
        }
        case "status": {
          if (e.side === "player") this.display.playerStatus = e.status;
          else this.display.foeStatus = e.status;
          if (e.status) this.vfx.play(e.status === "sleep" ? "sleep" : "debuff", this.centre(who(e.side)), this.centre(who(e.side)), who(e.side).height);
          hooks.publish();
          await this.tween(0.25);
          break;
        }
        case "stat": {
          const c = who(e.side);
          this.vfx.play(e.delta > 0 ? "buff" : "debuff", this.centre(c), this.centre(c), c.height);
          await this.tween(0.5);
          break;
        }
        case "faint": {
          const c = who(e.side);
          const y = c.root.position.y;
          this.audio.play("faint");
          await this.tween(0.75, (t) => {
            c.root.rotation.z = t * 1.45;
            c.root.position.y = y - t * t * 0.25;
            if (t > 0.6) c.root.scale.setScalar(Math.max(0.001, 1 - (t - 0.6) * 2.5));
          });
          c.root.visible = false;
          break;
        }
        case "switch": {
          const isPlayer = e.side === "player";
          const old = who(e.side);
          if (old.root.visible) {
            await this.tween(0.3, (t) => old.root.scale.setScalar(Math.max(0.001, 1 - t)));
          }
          old.dispose();
          const data = isPlayer ? this.battle.team[e.index] : this.battle.foes[e.index];
          const fresh = new Creature3D(data.species, data.shiny);
          if (isPlayer) {
            this.player = fresh;
            this.display.playerIndex = e.index;
            this.display.playerHp = data.hp;
            this.display.playerStatus = data.status;
            this.display.playerLevel = data.level;
            // Damage dealt later in the same turn is applied by later events.
            const upcoming = events.slice(i + 1).find((x) => x.t === "damage" && x.side === "player");
            if (upcoming) this.display.playerHp = this.hpBefore(events.slice(i + 1), data.hp);
          } else {
            this.foe = fresh;
            this.display.foeIndex = e.index;
            this.display.foeHp = data.hp;
            this.display.foeStatus = data.status;
          }
          this.stage.add(fresh.root);
          fresh.root.position.copy(isPlayer ? this.playerSpot : this.foeSpot);
          fresh.root.rotation.y = Math.atan2(this.forward.x, this.forward.z) + (isPlayer ? 0 : Math.PI);
          fresh.root.scale.setScalar(0.001);
          hooks.publish();
          this.audio.play("throw");
          if (isPlayer) this.onThrow?.();
          this.vfx.sparkle(this.centre(fresh), 0xbfe8ff, 1);
          await this.tween(0.4, (t) => fresh.root.scale.setScalar(Math.max(0.001, t)));
          break;
        }
        case "level": {
          const index = this.battle.team.findIndex((c) => c.uid === e.uid);
          if (index === this.display.playerIndex) {
            this.display.playerLevel = e.level;
            this.display.playerHp = this.battle.active.hp;
            this.vfx.sparkle(this.centre(this.player), 0xffe06a, 1.2);
          }
          this.audio.play("levelup");
          hooks.publish();
          await this.tween(0.3);
          break;
        }
        case "orb":
          await this.throwOrb(e.orbId, e.shakes, e.caught);
          break;
        case "end":
          break;
      }
    }
  }

  /** HP shown before the upcoming events of this turn are applied. */
  private hpBefore(rest: BattleEvent[], final: number) {
    const hits = rest.filter((x) => x.t === "damage" && x.side === "player");
    return hits.length ? Math.max(final, this.display.playerHp) : final;
  }

  private async throwOrb(orbId: string, shakes: number, caught: boolean) {
    this.orb?.removeFromParent();
    const orb = createOrbModel(orbId);
    this.orb = orb;
    this.stage.add(orb);
    const from = this.trainerSpot.clone().add(new Vector3(0, 1.3, 0));
    const to = this.centre(this.foe).add(new Vector3(0, this.foe.height * 0.35, 0));
    this.audio.play("throw");
    this.onThrow?.();
    await this.tween(0.75, (t) => {
      orb.position.lerpVectors(from, to, t);
      orb.position.y += Math.sin(t * Math.PI) * 1.7;
      orb.rotation.x = t * 16;
    });
    this.vfx.sparkle(to, 0xffffff, 1.2);
    this.audio.play("star");
    const foe = this.foe;
    foe.setWhite(true);
    await this.tween(0.45, (t) => {
      foe.root.scale.setScalar(Math.max(0.001, 1 - t));
      foe.root.position.lerpVectors(this.foeSpot, to, t);
    });
    foe.root.visible = false;
    const rest = this.foeSpot.clone().add(new Vector3(0, 0.13, 0));
    await this.tween(0.5, (t) => {
      orb.position.lerpVectors(to, rest, t * t);
      orb.rotation.set(0, Math.atan2(-this.forward.x, -this.forward.z), 0);
    });
    this.audio.play("stepHard");
    await this.tween(0.3);
    for (let s = 0; s < Math.min(shakes, 3); s++) {
      this.audio.play("shake");
      await this.tween(0.45, (t) => {
        orb.rotation.z = Math.sin(t * Math.PI * 3) * 0.55 * (1 - t);
        orb.position.x = rest.x + this.side.x * Math.sin(t * Math.PI * 3) * 0.06 * (1 - t);
        orb.position.z = rest.z + this.side.z * Math.sin(t * Math.PI * 3) * 0.06 * (1 - t);
      });
      await this.tween(0.28);
    }
    if (caught) {
      this.audio.play("caught");
      this.vfx.sparkle(rest.clone().add(new Vector3(0, 0.3, 0)), 0xffd84a, 0.8);
      await this.tween(0.9);
    } else {
      this.audio.play("break");
      this.vfx.sparkle(rest, 0xffffff, 1);
      orb.removeFromParent();
      this.orb = null;
      foe.root.visible = true;
      foe.setWhite(false);
      await this.tween(0.35, (t) => {
        foe.root.scale.setScalar(Math.max(0.001, t));
        foe.root.position.lerpVectors(rest, this.foeSpot, t);
      });
    }
  }

  update(dt: number) {
    this.time += dt;
    this.shake = Math.max(0, this.shake - dt * 0.9);
    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const t = this.tweens[i];
      t.time += dt;
      const k = Math.min(1, t.time / t.duration);
      t.fn(k);
      if (k >= 1) {
        this.tweens.splice(i, 1);
        t.done();
      }
    }
    this.player?.update(dt);
    this.foe?.update(dt);
    this.vfx.update(dt);
  }

  cameraPose(pos: Vector3, look: Vector3, portrait: boolean) {
    const size = Math.max(0.75, this.player.height, this.foe.height);
    const k = Math.pow(Math.min(3.2, size), 0.62) * (portrait ? 1.45 : 1);
    pos
      .copy(this.playerSpot)
      .addScaledVector(this.forward, -4.3 * k)
      .addScaledVector(this.side, 2.9 * k + Math.sin(this.time * 0.35) * 0.25);
    pos.y += 1.65 * k + 0.35;
    look.lerpVectors(this.playerSpot, this.foeSpot, 0.6);
    look.y += 0.3 + Math.min(2, this.foe.height) * 0.3;
    const ground = this.hf.groundAt(pos.x, pos.z);
    if (pos.y < ground + 0.8) pos.y = ground + 0.8;
    if (this.shake > 0.01) {
      pos.x += (Math.random() - 0.5) * this.shake;
      pos.y += (Math.random() - 0.5) * this.shake;
    }
  }

  dispose() {
    for (const t of this.tweens) t.done();
    this.tweens = [];
    this.player?.dispose();
    this.foe?.dispose();
    this.orb?.traverse((o) => (o as Mesh).geometry?.dispose());
    this.orb?.removeFromParent();
    this.orb = null;
    this.vfx.clear();
  }
}

