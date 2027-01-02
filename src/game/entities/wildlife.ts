import { Group, Vector3 } from "three/webgpu";
import { Creature3D } from "../creatures/creature3d";
import { SPAWNS, SPECIES } from "../data/species";
import { createCreature } from "../logic/creatures";
import type { BiomeId, CreatureInstance } from "../types";
import type { Colliders } from "../world/colliders";
import type { Heightfield } from "../world/heightfield";
import { LEGEND_SPOTS } from "../world/layout";
import { turnTowards } from "./player";

export interface Wild {
  data: CreatureInstance;
  obj: Creature3D;
  pos: Vector3;
  home: Vector3;
  target: Vector3;
  yaw: number;
  timer: number;
  state: "idle" | "walk" | "watch";
  legendary: boolean;
  /** Jumped out of tall grass: gone again after the battle. */
  grass?: boolean;
}

export interface SpawnContext {
  night: boolean;
  raining: boolean;
  badges: number;
  nimbaraAvailable: boolean;
  teamLevel: number;
  /** Legends that were already caught never return. */
  done: (species: string) => boolean;
}

export class Wildlife {
  readonly group = new Group();
  readonly list: Wild[] = [];
  private spawnTimer = 0;
  /** A legend that was just fought stays away for a while. */
  private resting = new Map<string, number>();
  private clock = 0;
  /** Grace period after a battle or menu in which no encounter starts. */
  immunity = 2;

  constructor(
    private hf: Heightfield,
    private colliders: Colliders,
  ) {}

  private place(data: CreatureInstance, x: number, z: number, legendary = false): Wild {
    const obj = new Creature3D(data.species, data.shiny);
    const pos = new Vector3(x, this.floorAt(x, z), z);
    const wild: Wild = {
      data,
      obj,
      pos,
      home: pos.clone(),
      target: pos.clone(),
      yaw: Math.random() * Math.PI * 2,
      timer: Math.random() * 3,
      state: "idle",
      legendary,
    };
    obj.root.position.copy(pos);
    this.group.add(obj.root);
    this.list.push(wild);
    return wild;
  }

  private floorAt(x: number, z: number) {
    const ground = this.hf.groundAt(x, z);
    const water = this.hf.waterAt(x, z);
    return water !== null ? Math.max(ground, water - 0.08) : ground;
  }

  /** A wild one for a battle in the tall grass; it never roams the world. */
  fromGrass(biome: BiomeId, x: number, z: number, ctx: SpawnContext): Wild | null {
    const table = SPAWNS[biome].filter((e) => !e.when || (e.when === "night" && ctx.night) || (e.when === "day" && !ctx.night) || (e.when === "rain" && ctx.raining));
    if (!table.length) return null;
    let r = Math.random() * table.reduce((s, e) => s + e.weight, 0);
    const entry = table.find((e) => (r -= e.weight) <= 0) ?? table[0];
    const level = entry.min + Math.floor(Math.random() * (entry.max - entry.min + 1));
    const wild = this.place(createCreature(entry.species, level), x, z);
    wild.grass = true;
    wild.obj.root.visible = false;
    return wild;
  }

  spawnLegendary(species: string, level: number, x: number, z: number) {
    return this.place(createCreature(species, level, false), x, z, true);
  }

  rest(species: string, seconds = 60) {
    this.resting.set(species, this.clock + seconds);
  }

  remove(wild: Wild) {
    const i = this.list.indexOf(wild);
    if (i >= 0) this.list.splice(i, 1);
    wild.obj.dispose();
  }

  clear() {
    for (const w of this.list) w.obj.dispose();
    this.list.length = 0;
  }

  nearest(p: Vector3, max: number): Wild | null {
    let best: Wild | null = null;
    let bd = max;
    for (const w of this.list) {
      const d = Math.hypot(w.pos.x - p.x, w.pos.z - p.z);
      if (d < bd) {
        bd = d;
        best = w;
      }
    }
    return best;
  }

  /** Only the two legends are ever seen in the world. */
  update(dt: number, player: Vector3, playerMoving: boolean, ctx: SpawnContext): Wild | null {
    this.immunity -= dt;
    this.spawnTimer -= dt;
    this.clock += dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 0.8;
      // The storm dragon only appears on rainy days at the cape.
      if (
        ctx.nimbaraAvailable &&
        ctx.raining &&
        ctx.badges >= 2 &&
        Math.hypot(player.x - 224, player.z - 469) < 110 &&
        !this.list.some((w) => w.data.species === "nimbara")
      ) {
        this.spawnLegendary("nimbara", 32, 214, 482);
      }
      for (const spot of LEGEND_SPOTS) {
        if (ctx.done(spot.species) || (spot.night && !ctx.night) || (this.resting.get(spot.species) ?? 0) > this.clock) continue;
        if (Math.hypot(player.x - spot.x, player.z - spot.z) < 100 && !this.list.some((w) => w.data.species === spot.species)) {
          this.spawnLegendary(spot.species, spot.level, spot.x, spot.z);
        }
      }
      for (const w of [...this.list]) {
        const d = Math.hypot(w.pos.x - player.x, w.pos.z - player.z);
        if (d > 115 || (w.data.species === "nimbara" && !ctx.raining && d > 30)) this.remove(w);
      }
    }

    let encounter: Wild | null = null;
    for (const w of this.list) {
      const dx = player.x - w.pos.x;
      const dz = player.z - w.pos.z;
      const dist = Math.hypot(dx, dz);
      w.obj.root.visible = dist < 95;
      if (dist > 95) continue;
      w.timer -= dt;
      let moving = 0;
      if (dist < 7 && !w.legendary) {
        w.state = "watch";
        w.yaw = turnTowards(w.yaw, Math.atan2(dx, dz), dt * 4);
        // Curious creatures hop closer when the trainer stands still.
        if (dist > 2.6 && !playerMoving && w.data.species.charCodeAt(0) % 3 === 0) {
          this.step(w, dx / dist, dz / dist, dt * 0.7);
          moving = 0.4;
        }
      } else if (w.legendary) {
        w.yaw = turnTowards(w.yaw, Math.atan2(dx, dz), dt * 2);
      } else if (w.state === "walk") {
        const tx = w.target.x - w.pos.x;
        const tz = w.target.z - w.pos.z;
        const td = Math.hypot(tx, tz);
        if (td < 0.3 || w.timer <= 0) {
          w.state = "idle";
          w.timer = 1.5 + Math.random() * 4;
        } else {
          w.yaw = turnTowards(w.yaw, Math.atan2(tx, tz), dt * 5);
          this.step(w, tx / td, tz / td, dt * 1.3);
          moving = 0.75;
        }
      } else if (w.timer <= 0) {
        const a = Math.random() * Math.PI * 2;
        const r = 2 + Math.random() * 7;
        w.target.set(w.home.x + Math.sin(a) * r, 0, w.home.z + Math.cos(a) * r);
        w.state = "walk";
        w.timer = 6;
      }
      w.pos.y += (this.floorAt(w.pos.x, w.pos.z) - w.pos.y) * Math.min(1, dt * 10);
      w.obj.moving = moving;
      w.obj.root.position.copy(w.pos);
      w.obj.root.rotation.y = w.yaw;
      if (dist < 40) w.obj.update(dt);
      const reach = w.legendary ? 4.6 : 0.95 + Math.min(1, w.obj.height * 0.35);
      if (dist < reach && this.immunity <= 0 && !encounter && Math.abs(player.y - w.pos.y) < 2) encounter = w;
    }
    return encounter;
  }

  private step(w: Wild, dirX: number, dirZ: number, dist: number) {
    const next = { x: w.pos.x + dirX * dist, z: w.pos.z + dirZ * dist };
    this.colliders.resolve(next, 0.35);
    const h = this.hf.heightAt(next.x, next.z);
    const water = this.hf.waterAt(next.x, next.z);
    const aquatic = SPECIES[w.data.species].types.includes("wasser") || w.obj.flying;
    if (h - w.pos.y > dist * 1.3 + 0.1 || (water !== null && water - h > 0.45 && !aquatic)) {
      w.state = "idle";
      w.timer = 1;
      return;
    }
    w.pos.x = next.x;
    w.pos.z = next.z;
  }
}
