import { Group } from "three/webgpu";
import { SPECIES } from "../data/species";
import { buildCreatureModel } from "./models";
import { disposeModel, toonMaterials, type Model } from "./rig";

export class Creature3D {
  /** Position this group in the world; it faces +Z. */
  readonly root = new Group();
  private inner = new Group();
  private model: Model;
  private t = Math.random() * 20;
  private blinkTimer = 1 + Math.random() * 3;
  private flashTimer = 0;
  private white = false;
  private phase = 0;
  private gait = 0;
  readonly flying: boolean;
  /** 0 = standing, 1 = full walking speed. */
  moving = 0;

  constructor(
    public species: string,
    public shiny = false,
  ) {
    this.model = buildCreatureModel(species, shiny);
    this.flying = !!SPECIES[species].flying;
    this.inner.add(this.model.root);
    this.root.add(this.inner);
  }

  get height() {
    return this.model.height;
  }

  flash(duration = 0.45) {
    this.flashTimer = duration;
  }

  setWhite(on: boolean) {
    if (on === this.white) return;
    this.white = on;
    this.applyMaterials(on);
  }

  private applyMaterials(white: boolean) {
    const m = toonMaterials();
    for (const { mesh, layer } of this.model.meshes) {
      if (layer === "outline") mesh.visible = !white;
      else mesh.material = white ? m.flash : m[layer];
    }
  }

  setSpecies(species: string) {
    this.inner.remove(this.model.root);
    disposeModel(this.model);
    this.species = species;
    this.model = buildCreatureModel(species, this.shiny);
    this.inner.add(this.model.root);
    if (this.white) this.applyMaterials(true);
  }

  update(dt: number) {
    this.t += dt;
    const t = this.t;
    const p = this.model.parts;
    this.gait += (this.moving - this.gait) * Math.min(1, dt * 8);
    this.phase += dt * 10 * this.gait;
    const g = this.gait;

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      const lit = this.flashTimer > 0 && Math.floor(this.flashTimer * 14) % 2 === 0;
      if (!this.white) this.applyMaterials(lit);
    }

    this.inner.position.y = this.flying ? Math.sin(t * 1.9) * 0.09 : Math.abs(Math.sin(this.phase)) * 0.06 * g;
    this.inner.rotation.z = this.flying ? Math.sin(t * 1.1) * 0.035 : 0;

    if (p.body) p.body.scale.y = 1 + Math.sin(t * 2.3) * 0.016;
    if (p.head) {
      p.head.rotation.x = Math.sin(t * 1.7) * 0.045 + Math.sin(this.phase * 2) * 0.03 * g;
      p.head.rotation.y = Math.sin(t * 0.55) * 0.14 * (1 - g);
      p.head.rotation.z = Math.sin(t * 0.43) * 0.05 * (1 - g);
    }
    if (p.tail) {
      p.tail.rotation.y = Math.sin(t * 3.1) * 0.24;
      p.tail.rotation.x = Math.sin(t * 2.1) * 0.07;
    }
    const twitch = Math.max(0, Math.sin(t * 0.9) - 0.92) * 3;
    if (p.earL) p.earL.rotation.z = Math.sin(t * 1.4) * 0.05 + twitch;
    if (p.earR) p.earR.rotation.z = -Math.sin(t * 1.4) * 0.05 - twitch * 0.5;
    const flap = this.flying ? Math.sin(t * 5.5) * 0.42 : Math.sin(t * 2.2) * 0.07 + Math.sin(this.phase) * 0.2 * g;
    if (p.wingL) p.wingL.rotation.z = -flap;
    if (p.wingR) p.wingR.rotation.z = flap;

    const swing = Math.sin(this.phase) * 0.65 * g;
    if (p.legFL) p.legFL.rotation.x = swing;
    if (p.legBR) p.legBR.rotation.x = swing;
    if (p.legFR) p.legFR.rotation.x = -swing;
    if (p.legBL) p.legBL.rotation.x = -swing;
    if (p.legL) p.legL.rotation.x = swing;
    if (p.legR) p.legR.rotation.x = -swing;

    this.blinkTimer -= dt;
    if (p.eyes) p.eyes.scale.y = this.blinkTimer < 0.11 ? 0.14 : 1;
    if (this.blinkTimer < 0) this.blinkTimer = 2 + Math.random() * 4;
  }

  dispose() {
    this.root.removeFromParent();
    disposeModel(this.model);
  }
}
