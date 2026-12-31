import { Color, Group } from "three/webgpu";
import { disposeModel, Rig, type Model, type V3 } from "../creatures/rig";
import type { Appearance } from "../types";

const hex = (c: string) => new Color(c).getHex();

export interface CharacterStyle {
  look: Appearance;
  headwear?: "cap" | "straw" | "none" | "hood";
  backpack?: boolean;
  pants?: number;
  eyes?: number;
  /** Original series Ash outfit: white sleeves/collar, jeans, gloves, green backpack. */
  ash?: boolean;
}

function build(style: CharacterStyle): Model {
  const r = new Rig(1);
  const ash = !!style.ash;
  const skin = hex(style.look.skin);
  const hair = hex(style.look.hair);
  const jacket = hex(style.look.jacket);
  const cap = hex(style.look.cap);
  const pants = style.pants ?? (ash ? 0x6fa8dc : 0x33405f);
  const sides = [-1, 1] as const;

  // Torso.
  r.tube("body", jacket, [[0, 0.8, 0], [0, 0.97, 0], [0, 1.15, 0]], [0.135, 0.15, 0.155]);
  r.ball("body", pants, [0, 0.79, 0], [0.145, 0.085, 0.12]);
  r.ball("body", ash ? 0x6b4226 : 0x2b2230, [0, 0.845, 0], [0.142, 0.026, 0.13]);
  r.ball("body", ash ? 0xc9ced6 : 0xffd34a, [0, 0.845, 0.132], ash ? [0.036, 0.024, 0.012] : [0.028, 0.022, 0.01]);
  r.ball("body", 0xfdfdfd, [0, 1.19, 0.065], [0.085, 0.045, 0.075]);
  r.tube("body", ash ? 0x1d4e5a : 0xfdfdfd, [[0, 0.88, 0.148], [0, 1.02, 0.158], [0, 1.15, 0.152]], ash ? [0.022, 0.022, 0.02] : [0.01, 0.01, 0.01]);
  if (ash) {
    // Open jacket edges with gold trim over the dark teal shirt.
    for (const sx of sides) r.tube("body", 0xf2c230, [[sx * 0.036, 0.87, 0.142], [sx * 0.038, 1.02, 0.152], [sx * 0.034, 1.14, 0.145]], [0.007, 0.007, 0.006]);
  }
  r.limb("body", skin, [0, 1.17, 0], [0, 1.27, 0.005], 0.052);
  if (style.backpack) {
    if (ash) {
      // Green backpack with an orange stripe on the outer pocket.
      r.ball("body", 0x2e8b57, [0, 1.02, -0.19], [0.14, 0.17, 0.095]);
      r.ball("body", 0x2e8b57, [0, 0.95, -0.27], [0.09, 0.07, 0.04]);
      r.ball("body", 0xf28c28, [0, 0.95, -0.295], [0.085, 0.02, 0.03]);
      for (const sx of sides) r.tube("body", 0x5a3a1e, [[sx * 0.09, 1.17, -0.13], [sx * 0.11, 1.19, 0.06], [sx * 0.12, 1.02, 0.14], [sx * 0.11, 0.9, 0.11]], [0.018, 0.018, 0.018, 0.016]);
    } else {
      r.ball("body", 0xf0b429, [0, 1.02, -0.19], [0.14, 0.17, 0.095]);
      r.ball("body", 0xd99a14, [0, 0.95, -0.27], [0.09, 0.07, 0.04]);
      for (const sx of sides) r.tube("body", 0x8a5a14, [[sx * 0.09, 1.17, -0.13], [sx * 0.11, 1.19, 0.06], [sx * 0.12, 1.02, 0.14], [sx * 0.11, 0.9, 0.11]], [0.018, 0.018, 0.018, 0.016]);
    }
  }

  for (const sx of sides) {
    const leg = sx < 0 ? "legL" : "legR";
    r.joint(leg, [sx * 0.082, 0.8, 0]);
    r.limb(leg, pants, [sx * 0.082, 0.79, 0], [sx * 0.092, 0.46, 0.004], 0.076, 0.058);
    if (ash) {
      // Light blue jeans down to the ankle with a lighter cuff.
      r.limb(leg, pants, [sx * 0.092, 0.46, 0.004], [sx * 0.095, 0.16, 0], 0.056, 0.05);
      r.limb(leg, 0x9cc7ef, [sx * 0.095, 0.21, 0], [sx * 0.095, 0.155, 0], 0.06);
      // Black and white high-top sneakers with a red dot on each side.
      r.limb(leg, 0x24262e, [sx * 0.095, 0.15, 0], [sx * 0.096, 0.07, 0.01], 0.058, 0.062);
      r.ball(leg, 0x24262e, [sx * 0.097, 0.068, 0.038], [0.064, 0.056, 0.112]);
      r.ball(leg, 0xfdfdfd, [sx * 0.097, 0.026, 0.04], [0.068, 0.026, 0.118]);
      r.ball(leg, 0xfdfdfd, [sx * 0.097, 0.05, 0.128], [0.052, 0.032, 0.036]);
      r.ball(leg, 0xe8423a, [sx * 0.158, 0.075, 0.04], [0.012, 0.018, 0.018]);
    } else {
      r.limb(leg, skin, [sx * 0.092, 0.46, 0.004], [sx * 0.095, 0.16, 0], 0.052, 0.042);
      r.limb(leg, 0xf4f4f8, [sx * 0.095, 0.22, 0], [sx * 0.095, 0.1, 0], 0.05);
      r.ball(leg, 0xe8423a, [sx * 0.097, 0.066, 0.038], [0.064, 0.056, 0.112]);
      r.ball(leg, 0xfdfdfd, [sx * 0.097, 0.026, 0.04], [0.068, 0.026, 0.118]);
    }

    const arm = sx < 0 ? "armL" : "armR";
    r.joint(arm, [sx * 0.175, 1.12, 0]);
    r.ball(arm, jacket, [sx * 0.175, 1.11, 0], 0.062);
    r.limb(arm, ash ? 0xfdfdfd : jacket, [sx * 0.18, 1.11, 0], [sx * 0.235, 0.92, 0.008], 0.056, 0.046);
    r.limb(arm, skin, [sx * 0.235, 0.92, 0.008], [sx * 0.255, 0.74, 0.03], 0.033, 0.026);
    if (ash) {
      // Green fingerless gloves with light green cuffs.
      r.limb(arm, 0xa8e6a1, [sx * 0.255, 0.74, 0.03], [sx * 0.258, 0.71, 0.032], 0.036);
      r.ball(arm, 0x2f9e57, [sx * 0.26, 0.685, 0.035], [0.038, 0.05, 0.034]);
    } else {
      r.ball(arm, skin, [sx * 0.26, 0.69, 0.035], [0.036, 0.048, 0.032]);
    }
  }

  // Head with a large anime face.
  r.joint("head", [0, 1.24, 0]);
  r.ball("head", skin, [0, 1.435, 0.005], ash ? [0.158, 0.185, 0.162] : [0.172, 0.18, 0.165]);
  r.ball("head", skin, [0, 1.335, 0.045], ash ? [0.078, 0.088, 0.088] : [0.11, 0.09, 0.115]);
  if (ash) r.ball("head", skin, [0, 1.265, 0.06], [0.04, 0.038, 0.045]);
  for (const sx of sides) r.ball("head", skin, [sx * (ash ? 0.16 : 0.17), 1.4, 0], [0.028, 0.045, 0.026]);
  r.ball("head", skin, [0, 1.382, 0.166], ash ? [0.012, 0.011, 0.012] : [0.016, 0.014, 0.014]);
  if (ash) {
    // Thin dark confident grin (no lipstick look).
    r.tube("head", 0x3d2424, [[-0.04, 1.337, 0.134], [-0.013, 1.325, 0.141], [0.013, 1.325, 0.141], [0.04, 1.337, 0.134]], [0.004, 0.006, 0.006, 0.004]);
  } else {
    r.tube("head", 0x8a3b42, [[-0.028, 1.34, 0.158], [0, 1.329, 0.165], [0.028, 1.34, 0.158]], [0.005, 0.007, 0.005]);
  }
  r.joint("eyes", [0, 1.42, 0.16], "head");
  for (const sx of sides) {
    if (ash) {
      // Ash's smaller heroic brown eyes: white sclera, brown iris, bold upper lid, angled brows, no blush.
      const yaw = sx * 0.28;
      const fx = Math.sin(yaw);
      const fz = Math.cos(yaw);
      const ex = sx * 0.058;
      const ey = 1.425;
      const ez = 0.147;
      const at = (side: number, up: number, depth: number): V3 => [ex + fz * side + fx * depth, ey + up, ez - fx * side + fz * depth];
      r.ball("eyes", 0x241a1c, [ex, ey, ez], [0.03, 0.034, 0.022], [0, yaw, 0]);
      r.ball("eyes", 0xffffff, at(0, 0, 0.008), [0.026, 0.029, 0.019], [0, yaw, 0], "shine");
      r.ball("eyes", style.eyes ?? 0x7a4a1e, at(0, -0.002, 0.016), [0.021, 0.026, 0.013], [0, yaw, 0], "shine");
      r.ball("eyes", 0x1a1020, at(0, 0, 0.024), [0.01, 0.016, 0.009], [0, yaw, 0], "shine");
      r.ball("eyes", 0xffffff, at(-0.007, 0.01, 0.03), 0.0065, [0, yaw, 0], "shine");
      r.ball("eyes", 0xffffff, at(0.007, -0.01, 0.031), 0.003, [0, yaw, 0], "shine");
      // Bold upper lid over the top of the eye gives the determined Ash look.
      r.ball("eyes", 0x241a1c, at(0, 0.027, 0.021), [0.032, 0.008, 0.018], [0, yaw, 0]);
      r.limb("head", hair, [sx * 0.092, 1.497, 0.132], [sx * 0.026, 1.48, 0.162], 0.008, 0.01);
    } else {
      r.eye("eyes", [sx * 0.063, 1.423, 0.153], 0.035, sx * 0.3, style.eyes ?? 0x2f6fd0);
      r.tube("head", hair, [[sx * 0.028, 1.474, 0.163], [sx * 0.065, 1.487, 0.158], [sx * 0.105, 1.475, 0.138]], [0.006, 0.008, 0.005]);
      r.ball("head", 0xff9aa8, [sx * 0.11, 1.375, 0.122], [0.03, 0.017, 0.012], [0, sx * 0.6, 0]);
    }
  }

  // Hair.
  r.ball("head", hair, [0, 1.47, -0.035], [0.192, 0.172, 0.183]);
  for (let i = 0; i < 7; i++) {
    const a = (i / 6 - 0.5) * 2.1;
    r.cone("head", hair, [Math.sin(a) * 0.12, 1.58, Math.cos(a) * 0.1], [Math.sin(a) * 0.19 + (i % 2) * 0.02, 1.47 - Math.abs(a) * 0.05, Math.cos(a) * 0.188], 0.05, "solid", 8, 0.5);
  }
  for (const sx of sides) r.cone("head", hair, [sx * 0.165, 1.5, 0.03], [sx * 0.185, 1.3, 0.05], 0.052, "solid", 8, 0.6);
  for (let i = 0; i < 5; i++) {
    const a = (i / 4 - 0.5) * 2.2;
    r.cone("head", hair, [Math.sin(a) * 0.12, 1.42, -0.14], [Math.sin(a) * 0.2, 1.24, -0.16 - Math.cos(a) * 0.04], 0.065, "solid", 8, 0.6);
  }

  const headwear = style.headwear ?? "cap";
  if (headwear === "cap") {
    r.ball("head", cap, [0, 1.545, -0.012], [0.19, 0.11, 0.19]);
    r.ball("head", 0xfdfdfd, [0, 1.565, 0.148], [0.075, 0.062, 0.038]);
    if (ash) {
      // Stylized green "L" on the white front panel.
      r.limb("head", 0x2f9e4f, [-0.016, 1.594, 0.188], [-0.016, 1.548, 0.19], 0.008);
      r.limb("head", 0x2f9e4f, [-0.016, 1.548, 0.19], [0.022, 1.548, 0.186], 0.008);
    } else {
      r.ball("head", 0xe8423a, [0, 1.565, 0.184], 0.024);
    }
    r.ball("head", cap, [0, 1.535, 0.19], [0.12, 0.018, 0.105], [0.14, 0, 0]);
  } else if (headwear === "straw") {
    r.ball("head", 0xe9c46a, [0, 1.56, -0.01], [0.31, 0.022, 0.31], [-0.08, 0, 0]);
    r.ball("head", 0xf2d07c, [0, 1.6, -0.02], [0.17, 0.11, 0.17]);
    r.ball("head", cap, [0, 1.585, -0.018], [0.174, 0.032, 0.174]);
  } else if (headwear === "hood") {
    r.ball("head", cap, [0, 1.52, -0.055], [0.212, 0.19, 0.19]);
    r.ball("head", cap, [0, 1.63, 0.07], [0.11, 0.035, 0.09], [-0.2, 0, 0]);
  } else {
    r.ball("head", hair, [0, 1.62, -0.1], 0.092);
    r.ball("head", 0xffd34a, [0, 1.585, -0.07], [0.055, 0.022, 0.055]);
    for (const sx of sides) r.tube("head", hair, [[sx * 0.16, 1.46, -0.05], [sx * 0.2, 1.3, -0.06], [sx * 0.17, 1.17, -0.02]], [0.05, 0.045, 0.012]);
  }
  return r.build();
}

export class Character {
  readonly root = new Group();
  private model: Model;
  private t = Math.random() * 10;
  private phase = 0;
  private blend = 0;
  private blinkTimer = 2;
  /** Current horizontal speed in m/s. */
  speed = 0;
  airborne = false;

  constructor(public style: CharacterStyle) {
    this.model = build(style);
    this.root.add(this.model.root);
  }

  setStyle(style: CharacterStyle) {
    this.root.remove(this.model.root);
    disposeModel(this.model);
    this.style = style;
    this.model = build(style);
    this.root.add(this.model.root);
  }

  update(dt: number) {
    this.t += dt;
    const p = this.model.parts;
    const target = Math.min(1, this.speed / 4);
    this.blend += (target - this.blend) * Math.min(1, dt * 9);
    this.phase += dt * (this.speed > 5.5 ? 12.5 : 8.6) * (this.blend > 0.02 ? 1 : 0);
    const run = Math.max(0, Math.min(1, (this.speed - 4.5) / 3));
    const swing = Math.sin(this.phase) * (0.6 + run * 0.35) * this.blend;

    if (this.airborne) {
      p.legL.rotation.x = -0.7;
      p.legR.rotation.x = 0.35;
      p.armL.rotation.set(-1.4, 0, -0.5);
      p.armR.rotation.set(-1.4, 0, 0.5);
    } else {
      p.legL.rotation.x = swing;
      p.legR.rotation.x = -swing;
      const idle = Math.sin(this.t * 1.8) * 0.03;
      p.armL.rotation.set(-swing * 0.85 - run * 0.2, 0, -0.04 - idle - run * 0.12);
      p.armR.rotation.set(swing * 0.85 - run * 0.2, 0, 0.04 + idle + run * 0.12);
    }
    this.model.root.position.y = Math.abs(Math.cos(this.phase)) * (0.035 + run * 0.045) * this.blend;
    this.model.root.rotation.x = run * 0.14;
    p.body.scale.y = 1 + Math.sin(this.t * 2.1) * 0.008 * (1 - this.blend);
    p.head.rotation.y = Math.sin(this.t * 0.5) * 0.18 * (1 - this.blend);
    p.head.rotation.x = -run * 0.1 + Math.sin(this.t * 1.3) * 0.02;

    this.blinkTimer -= dt;
    p.eyes.scale.y = this.blinkTimer < 0.11 ? 0.12 : 1;
    if (this.blinkTimer < 0) this.blinkTimer = 2 + Math.random() * 3.5;
  }

  dispose() {
    this.root.removeFromParent();
    disposeModel(this.model);
  }
}
