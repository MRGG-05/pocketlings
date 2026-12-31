import { Vector3 } from "three/webgpu";
import type { Appearance } from "../types";
import type { Colliders } from "../world/colliders";
import type { Heightfield } from "../world/heightfield";
import { HALF } from "../world/layout";
import { Character } from "./character";

export interface MoveInput {
  x: number;
  y: number;
  run: boolean;
  jump: boolean;
}

export const turnTowards = (from: number, to: number, k: number) => {
  const d = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + d * Math.min(1, k);
};

export class Player {
  readonly character: Character;
  readonly position = new Vector3(0, 7, 70);
  yaw = 0;
  private vy = 0;
  private onGround = true;
  moved = 0;
  onStep: ((surface: "soft" | "hard" | "water") => void) | null = null;
  private stepDistance = 0;

  constructor(look: Appearance) {
    this.character = new Character({ look, headwear: "cap", backpack: true, ash: true });
  }

  setLook(look: Appearance) {
    this.character.setStyle({ look, headwear: "cap", backpack: true, ash: true });
  }

  teleport(x: number, z: number, hf: Heightfield, yaw = this.yaw) {
    this.position.set(x, hf.groundAt(x, z), z);
    this.yaw = yaw;
    this.vy = 0;
    this.onGround = true;
    this.sync();
  }

  private sync() {
    this.character.root.position.copy(this.position);
    this.character.root.rotation.y = this.yaw;
  }

  private canEnter(x: number, z: number, fromY: number, dist: number, hf: Heightfield) {
    if (Math.abs(x) > HALF - 30 || Math.abs(z) > HALF - 30) return false;
    const ground = hf.groundAt(x, z);
    // Too steep to climb.
    if (ground - fromY > Math.max(0.12, dist * 1.35) && this.onGround) return false;
    // Deep water.
    const water = hf.waterAt(x, z);
    if (water !== null && water - ground > 0.95) return false;
    return true;
  }

  update(dt: number, input: MoveInput, camYaw: number, hf: Heightfield, colliders: Colliders) {
    const fx = Math.sin(camYaw);
    const fz = Math.cos(camYaw);
    let mx = fx * input.y - fz * input.x;
    let mz = fz * input.y + fx * input.x;
    const len = Math.hypot(mx, mz);
    let speed = 0;
    if (len > 0.08) {
      const strength = Math.min(1, len);
      mx /= len;
      mz /= len;
      const water = hf.waterAt(this.position.x, this.position.z);
      const wading = water !== null && water - this.position.y > 0.25;
      speed = (input.run ? 8.6 : 4.4) * strength * (wading ? 0.55 : 1);
      const dist = speed * dt;
      const tryMove = (dx: number, dz: number) => {
        const next = { x: this.position.x + dx, z: this.position.z + dz };
        colliders.resolve(next, 0.34);
        if (!this.canEnter(next.x, next.z, this.position.y, Math.hypot(dx, dz), hf)) return false;
        this.position.x = next.x;
        this.position.z = next.z;
        return true;
      };
      if (!tryMove(mx * dist, mz * dist)) {
        if (!tryMove(mx * dist, 0)) tryMove(0, mz * dist);
      }
      this.yaw = turnTowards(this.yaw, Math.atan2(mx, mz), dt * 12);
      this.moved += dist;
      this.stepDistance += dist;
      if (this.onGround && this.stepDistance > (input.run ? 1.7 : 1.1)) {
        this.stepDistance = 0;
        this.onStep?.(wading ? "water" : hf.groundAt(this.position.x, this.position.z) - hf.heightAt(this.position.x, this.position.z) > 0.05 ? "hard" : "soft");
      }
    }

    const ground = hf.groundAt(this.position.x, this.position.z);
    if (input.jump && this.onGround) {
      this.vy = 6.2;
      this.onGround = false;
    }
    if (!this.onGround) {
      this.vy -= 18 * dt;
      this.position.y += this.vy * dt;
      if (this.position.y <= ground) {
        this.position.y = ground;
        this.vy = 0;
        this.onGround = true;
      }
    } else if (this.position.y - ground > 0.7) {
      this.onGround = false;
      this.vy = 0;
    } else {
      this.position.y += (ground - this.position.y) * Math.min(1, dt * 18);
    }
    this.character.speed = speed;
    this.character.airborne = !this.onGround && this.position.y - ground > 0.15;
    this.sync();
  }
}
