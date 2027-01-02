import { FORMS } from "../data/species-more";
import { buildForm } from "./models-forms";
import { MORE_BUILDERS } from "./models-extra";
import { NEW_BUILDERS } from "./models-new";
import { Rig, type Model, type V3 } from "./rig";

export const BLACK = 0x1a1020;
export const WHITE = 0xffffff;
export const BLUSH = 0xff8fa6;

export const sides = [-1, 1] as const;

export function mouth(r: Rig, part: string, c: V3, w: number) {
  r.tube(part, BLACK, [[c[0] - w, c[1] + w * 0.35, c[2]], [c[0], c[1] - w * 0.15, c[2] + 0.004], [c[0] + w, c[1] + w * 0.35, c[2]]], [w * 0.13, w * 0.16, w * 0.13]);
}

export function cheeks(r: Rig, part: string, x: number, y: number, z: number, s: number) {
  for (const sx of sides) r.ball(part, BLUSH, [sx * x, y, z], [s, s * 0.62, s * 0.3], [0, sx * 0.5, 0]);
}

/** Four legs named legFL, legFR, legBL, legBR. */
export function quadLegs(r: Rig, color: number, paw: number, x: number, front: number, back: number, hip: number, radius: number) {
  for (const [name, sx, z] of [
    ["legFL", -1, front],
    ["legFR", 1, front],
    ["legBL", -1, back],
    ["legBR", 1, back],
  ] as const) {
    r.joint(name, [sx * x, hip, z]);
    r.limb(name, color, [sx * x, hip, z], [sx * x, radius, z + 0.01], radius * 1.15, radius * 0.85);
    r.ball(name, paw, [sx * x, radius * 0.8, z + radius * 0.5], [radius * 1.15, radius * 0.8, radius * 1.45]);
  }
}

export function flame(r: Rig, part: string, at: V3, s: number) {
  const [x, y, z] = at;
  r.ball(part, 0xff7a10, [x, y + s * 0.35, z], [s * 0.55, s * 0.65, s * 0.55], [0, 0, 0], "glow");
  r.cone(part, 0xff5a08, [x, y + s * 0.5, z], [x + s * 0.15, y + s * 1.55, z - s * 0.2], s * 0.45, "glow", 8);
  r.cone(part, 0xff8a10, [x - s * 0.25, y + s * 0.4, z], [x - s * 0.5, y + s * 1.1, z], s * 0.3, "glow", 7);
  r.ball(part, 0xffd23a, [x, y + s * 0.3, z + s * 0.12], [s * 0.32, s * 0.42, s * 0.34], [0, 0, 0], "glow");
}

interface FoxColors {
  fur: number;
  light: number;
  dark: number;
}

function foxBase(r: Rig, c: FoxColors) {
  r.ball("body", c.fur, [0, 0.29, -0.02], [0.155, 0.15, 0.23]);
  r.ball("body", c.light, [0, 0.27, 0.12], [0.11, 0.13, 0.11]);
  r.joint("head", [0, 0.42, 0.14]);
  r.ball("head", c.fur, [0, 0.54, 0.18], [0.19, 0.17, 0.165]);
  r.ball("head", c.light, [0, 0.49, 0.27], [0.11, 0.08, 0.1]);
  r.cone("head", c.light, [0, 0.49, 0.3], [0, 0.48, 0.44], 0.065);
  r.ball("head", BLACK, [0, 0.483, 0.43], [0.025, 0.019, 0.019]);
  for (const sx of sides) {
    r.cone("head", c.light, [sx * 0.15, 0.5, 0.2], [sx * 0.29, 0.46, 0.16], 0.055);
    const ear = sx < 0 ? "earL" : "earR";
    r.joint(ear, [sx * 0.11, 0.66, 0.16], "head");
    r.cone(ear, c.fur, [sx * 0.1, 0.63, 0.16], [sx * 0.19, 0.93, 0.12], 0.092, "solid", 16, 0.55);
    r.cone(ear, c.dark, [sx * 0.113, 0.66, 0.195], [sx * 0.175, 0.855, 0.16], 0.05, "solid", 12, 0.35);
  }
  r.joint("eyes", [0, 0.555, 0.32], "head");
  for (const sx of sides) r.eye("eyes", [sx * 0.085, 0.555, 0.33], 0.046, sx * 0.3, c.dark);
  mouth(r, "head", [0, 0.45, 0.37], 0.028);
  cheeks(r, "head", 0.135, 0.5, 0.3, 0.032);
  quadLegs(r, c.fur, c.dark, 0.095, 0.11, -0.15, 0.24, 0.048);
}

const flammi = (r: Rig) => {
  foxBase(r, { fur: 0xf98632, light: 0xffefd2, dark: 0x8c3a1e });
  r.joint("tail", [0, 0.3, -0.22]);
  r.tube("tail", 0xf98632, [[0, 0.3, -0.22], [0, 0.34, -0.38], [0, 0.48, -0.47], [0, 0.62, -0.45]], [0.05, 0.1, 0.11, 0.05]);
  flame(r, "tail", [0, 0.6, -0.45], 0.11);
};

const lohfuchs = (r: Rig) => {
  foxBase(r, { fur: 0xee5f28, light: 0xffe9c2, dark: 0x5c1f26 });
  // Mane and crest.
  for (let i = 0; i < 9; i++) {
    const a = (i / 8 - 0.5) * 3.6;
    r.cone("body", i % 2 ? 0xffc93c : 0xffe9c2, [Math.sin(a) * 0.1, 0.4 - Math.cos(a) * 0.04, 0.1], [Math.sin(a) * 0.27, 0.32 - Math.cos(a) * 0.12, 0.18 - Math.abs(a) * 0.05], 0.06);
  }
  r.cone("head", 0xffc93c, [0, 0.67, 0.2], [0, 0.86, 0.02], 0.06);
  r.joint("tail", [0, 0.3, -0.2]);
  for (const sx of [-1, 0, 1]) {
    r.tube("tail", 0xee5f28, [[0, 0.3, -0.2], [sx * 0.12, 0.4, -0.42], [sx * 0.27, 0.62, -0.55], [sx * 0.33, 0.85, -0.5]], [0.05, 0.095, 0.1, 0.04]);
    flame(r, "tail", [sx * 0.33, 0.83, -0.5], 0.12);
  }
};

const flocki = (r: Rig) => {
  foxBase(r, { fur: 0xeef8ff, light: 0xbfe6ff, dark: 0x4f8fd0 });
  for (let i = 0; i < 7; i++) {
    const a = (i / 6 - 0.5) * 3;
    r.ball("body", WHITE, [Math.sin(a) * 0.12, 0.36, 0.1 + Math.cos(a) * 0.05], 0.07);
  }
  r.joint("tail", [0, 0.3, -0.22]);
  r.tube("tail", 0xeef8ff, [[0, 0.3, -0.22], [0, 0.4, -0.42], [0, 0.6, -0.48]], [0.06, 0.13, 0.08]);
  r.cone("tail", 0x7fd8ff, [0, 0.62, -0.47], [0, 0.86, -0.5], 0.07, "solid", 6);
  r.cone("tail", 0xaee9ff, [0, 0.58, -0.46], [0.13, 0.76, -0.56], 0.045, "solid", 5);
  r.cone("tail", 0xaee9ff, [0, 0.58, -0.46], [-0.13, 0.73, -0.54], 0.045, "solid", 5);
  r.cone("head", 0x7fd8ff, [0, 0.69, 0.24], [0, 0.82, 0.28], 0.035, "solid", 5);
};

function axolotlBase(r: Rig, body: number, belly: number, gill: number) {
  r.ball("body", body, [0, 0.19, -0.02], [0.14, 0.13, 0.19]);
  r.ball("body", belly, [0, 0.17, 0.07], [0.1, 0.1, 0.11]);
  r.joint("head", [0, 0.27, 0.08]);
  r.ball("head", body, [0, 0.38, 0.13], [0.23, 0.175, 0.18]);
  r.ball("head", belly, [0, 0.33, 0.21], [0.15, 0.09, 0.11]);
  for (const sx of sides) {
    const ear = sx < 0 ? "earL" : "earR";
    r.joint(ear, [sx * 0.19, 0.42, 0.08], "head");
    for (let i = 0; i < 3; i++) {
      const up = 0.56 - i * 0.11;
      r.tube(ear, gill, [[sx * 0.19, 0.44 - i * 0.05, 0.1], [sx * 0.29, up - 0.04, 0.07], [sx * (0.36 - i * 0.01), up, 0.02]], [0.028, 0.022, 0.012]);
      r.ball(ear, gill, [sx * (0.36 - i * 0.01), up, 0.02], 0.032);
    }
  }
  r.joint("eyes", [0, 0.415, 0.28], "head");
  for (const sx of sides) r.eye("eyes", [sx * 0.11, 0.415, 0.283], 0.043, sx * 0.4, 0x2a4f9e);
  mouth(r, "head", [0, 0.345, 0.313], 0.05);
  cheeks(r, "head", 0.155, 0.355, 0.265, 0.035);
  quadLegs(r, body, belly, 0.11, 0.09, -0.12, 0.14, 0.042);
  r.joint("tail", [0, 0.2, -0.18]);
  r.tube("tail", body, [[0, 0.2, -0.17], [0, 0.16, -0.31], [0, 0.18, -0.45]], [0.09, 0.05, 0.015]);
  r.ball("tail", gill, [0, 0.22, -0.36], [0.014, 0.085, 0.14], [0.2, 0, 0]);
}

const blubbi = (r: Rig) => axolotlBase(r, 0x6ec9f7, 0xe4f7ff, 0xff7fae);
const wellaxo = (r: Rig) => {
  axolotlBase(r, 0x2f8fe6, 0xcdeeff, 0xff5c9e);
  for (let i = 0; i < 4; i++) r.cone("body", 0x8fe4ff, [0, 0.29 - i * 0.012, 0.03 - i * 0.07], [0, 0.45 - i * 0.03, -0.05 - i * 0.08], 0.05, "solid", 8, 0.3);
  r.ball("head", 0xbdf3ff, [0, 0.55, 0.16], 0.038, [0, 0, 0], "glow");
  r.tube("head", 0x2f8fe6, [[0, 0.52, 0.1], [0, 0.6, 0.11], [0, 0.56, 0.16]], [0.025, 0.018, 0.012]);
};

export function leaf(r: Rig, part: string, color: number, base: V3, dir: V3, width: number) {
  const mid: V3 = [base[0] + dir[0] * 0.5, base[1] + dir[1] * 0.5, base[2] + dir[2] * 0.5];
  const len = Math.hypot(...dir) * 0.55;
  const yaw = Math.atan2(dir[0], dir[2]);
  const pitch = -Math.atan2(dir[1], Math.hypot(dir[0], dir[2]));
  r.ball(part, color, mid, [width, width * 0.22, len], [pitch, yaw, 0]);
  r.tube(part, 0x3f7d2a, [base, [base[0] + dir[0] * 0.8, base[1] + dir[1] * 0.8 + width * 0.2, base[2] + dir[2] * 0.8]], [width * 0.12, width * 0.04]);
}

const sprossi = (r: Rig) => {
  const body = 0x9bd872;
  const light = 0xf2f7c9;
  r.ball("body", body, [0, 0.3, -0.02], [0.14, 0.135, 0.2]);
  r.ball("body", light, [0, 0.27, 0.09], [0.1, 0.11, 0.11]);
  r.joint("head", [0, 0.42, 0.1]);
  r.ball("head", body, [0, 0.55, 0.14], [0.18, 0.165, 0.16]);
  r.ball("head", light, [0, 0.5, 0.24], [0.1, 0.075, 0.09]);
  r.ball("head", BLACK, [0, 0.52, 0.335], [0.022, 0.016, 0.016]);
  r.joint("eyes", [0, 0.57, 0.28], "head");
  for (const sx of sides) r.eye("eyes", [sx * 0.082, 0.572, 0.278], 0.048, sx * 0.34, 0x2f7d46);
  mouth(r, "head", [0, 0.475, 0.325], 0.028);
  cheeks(r, "head", 0.125, 0.51, 0.26, 0.032);
  r.tube("head", 0x3f7d2a, [[0, 0.7, 0.13], [0.01, 0.8, 0.13], [0, 0.86, 0.12]], [0.022, 0.018, 0.015]);
  for (const sx of sides) {
    const ear = sx < 0 ? "earL" : "earR";
    r.joint(ear, [0, 0.85, 0.12], "head");
    leaf(r, ear, 0x3fbf4a, [0, 0.85, 0.12], [sx * 0.25, 0.1, -0.02], 0.075);
    leaf(r, "head", body, [sx * 0.14, 0.62, 0.1], [sx * 0.17, -0.02, -0.08], 0.05);
  }
  quadLegs(r, body, 0x6fae4c, 0.085, 0.09, -0.14, 0.24, 0.043);
  r.joint("tail", [0, 0.33, -0.2]);
  leaf(r, "tail", 0x3fbf4a, [0, 0.33, -0.2], [0, 0.18, -0.16], 0.07);
};

const florahirsch = (r: Rig) => {
  const body = 0x7cc456;
  const light = 0xf4f5cf;
  r.ball("body", body, [0, 0.72, -0.05], [0.2, 0.21, 0.36]);
  r.ball("body", light, [0, 0.66, 0.1], [0.15, 0.17, 0.2]);
  for (let i = 0; i < 6; i++) r.ball("body", light, [(i % 2 ? 1 : -1) * 0.14, 0.86 - (i % 3) * 0.04, -0.05 - (i >> 1) * 0.11], [0.035, 0.02, 0.035]);
  r.joint("head", [0, 0.84, 0.22]);
  r.tube("head", body, [[0, 0.78, 0.22], [0, 1.0, 0.33], [0, 1.17, 0.37]], [0.11, 0.075, 0.08]);
  r.ball("head", body, [0, 1.22, 0.4], [0.135, 0.13, 0.15]);
  r.ball("head", light, [0, 1.17, 0.52], [0.075, 0.06, 0.1]);
  r.ball("head", BLACK, [0, 1.19, 0.62], [0.025, 0.018, 0.018]);
  r.joint("eyes", [0, 1.25, 0.51], "head");
  for (const sx of sides) r.eye("eyes", [sx * 0.075, 1.25, 0.505], 0.036, sx * 0.55, 0x2f7d46);
  for (const sx of sides) {
    const ear = sx < 0 ? "earL" : "earR";
    r.joint(ear, [sx * 0.1, 1.3, 0.36], "head");
    leaf(r, ear, body, [sx * 0.1, 1.3, 0.36], [sx * 0.22, 0.06, -0.08], 0.06);
    // Antlers with blossoms.
    r.tube("head", 0x8a5a36, [[sx * 0.06, 1.33, 0.38], [sx * 0.16, 1.52, 0.32], [sx * 0.3, 1.64, 0.3], [sx * 0.34, 1.8, 0.28]], [0.026, 0.022, 0.017, 0.01]);
    r.tube("head", 0x8a5a36, [[sx * 0.16, 1.52, 0.32], [sx * 0.11, 1.68, 0.36]], [0.017, 0.01]);
    for (const [x, y, z] of [
      [0.34, 1.81, 0.28],
      [0.11, 1.69, 0.36],
      [0.27, 1.63, 0.33],
    ]) {
      for (let p = 0; p < 5; p++) r.ball("head", 0xffa8cc, [sx * x + Math.cos(p * 1.256) * 0.04, y + Math.sin(p * 1.256) * 0.04, z], [0.032, 0.032, 0.016]);
      r.ball("head", 0xffd84a, [sx * x, y, z + 0.015], 0.02);
    }
  }
  quadLegs(r, body, 0x5b3a26, 0.13, 0.17, -0.3, 0.58, 0.052);
  r.joint("tail", [0, 0.8, -0.38]);
  leaf(r, "tail", 0x3fbf4a, [0, 0.8, -0.38], [0, 0.2, -0.24], 0.1);
  leaf(r, "tail", 0x6fdc5a, [0, 0.8, -0.38], [0.14, 0.08, -0.2], 0.07);
  leaf(r, "tail", 0x6fdc5a, [0, 0.8, -0.38], [-0.14, 0.08, -0.2], 0.07);
};

const muemmel = (r: Rig) => {
  const fur = 0xf4dcba;
  r.ball("body", fur, [0, 0.19, -0.04], [0.17, 0.16, 0.18]);
  r.ball("body", WHITE, [0, 0.17, 0.07], [0.11, 0.11, 0.09]);
  r.joint("head", [0, 0.29, 0.04]);
  r.ball("head", fur, [0, 0.4, 0.08], [0.165, 0.145, 0.14]);
  r.ball("head", WHITE, [0, 0.36, 0.18], [0.075, 0.052, 0.05]);
  r.ball("head", BLUSH, [0, 0.385, 0.227], [0.022, 0.016, 0.014]);
  r.joint("eyes", [0, 0.425, 0.2], "head");
  for (const sx of sides) r.eye("eyes", [sx * 0.072, 0.425, 0.2], 0.043, sx * 0.36, 0x7a3b52);
  mouth(r, "head", [0, 0.345, 0.228], 0.022);
  cheeks(r, "head", 0.11, 0.37, 0.18, 0.032);
  for (const sx of sides) {
    const ear = sx < 0 ? "earL" : "earR";
    r.joint(ear, [sx * 0.07, 0.52, 0.05], "head");
    r.tube(ear, fur, [[sx * 0.07, 0.5, 0.06], [sx * 0.12, 0.65, 0.03], [sx * 0.17, 0.8, -0.02], [sx * 0.2, 0.88, -0.07]], [0.04, 0.058, 0.05, 0.02]);
    r.tube(ear, BLUSH, [[sx * 0.085, 0.56, 0.085], [sx * 0.125, 0.66, 0.072], [sx * 0.168, 0.78, 0.025]], [0.018, 0.03, 0.016]);
    r.joint(sx < 0 ? "legBL" : "legBR", [sx * 0.11, 0.12, -0.04]);
    r.ball(sx < 0 ? "legBL" : "legBR", fur, [sx * 0.12, 0.045, 0.02], [0.062, 0.045, 0.11]);
    r.joint(sx < 0 ? "legFL" : "legFR", [sx * 0.06, 0.15, 0.12]);
    r.limb(sx < 0 ? "legFL" : "legFR", fur, [sx * 0.06, 0.15, 0.13], [sx * 0.065, 0.035, 0.17], 0.035, 0.032);
  }
  r.joint("tail", [0, 0.2, -0.2]);
  r.ball("tail", WHITE, [0, 0.22, -0.23], 0.085);
};

const piepo = (r: Rig) => {
  const blue = 0x86c9f7;
  r.ball("body", blue, [0, 0.21, 0], [0.165, 0.165, 0.16]);
  r.ball("body", WHITE, [0, 0.17, 0.07], [0.125, 0.11, 0.11]);
  r.joint("eyes", [0, 0.26, 0.14], "body");
  for (const sx of sides) r.eye("eyes", [sx * 0.065, 0.265, 0.14], 0.038, sx * 0.42, 0x23407e);
  r.cone("body", 0xffa524, [0, 0.215, 0.15], [0, 0.2, 0.235], 0.036, "solid", 8, 0.7);
  cheeks(r, "body", 0.11, 0.215, 0.115, 0.028);
  r.joint("head", [0, 0.36, 0]);
  for (const [x, z] of [
    [0, 0],
    [0.05, -0.02],
    [-0.04, -0.03],
  ]) {
    r.tube("head", 0x4f9fe0, [[0, 0.36, 0], [x * 1.2, 0.43, z * 1.5], [x * 2, 0.45, z * 3]], [0.018, 0.014, 0.007]);
  }
  for (const sx of sides) {
    const wing = sx < 0 ? "wingL" : "wingR";
    r.joint(wing, [sx * 0.15, 0.23, -0.01]);
    r.ball(wing, 0x4f9fe0, [sx * 0.19, 0.19, -0.02], [0.038, 0.09, 0.11], [0, 0, sx * 0.55]);
    const foot = sx < 0 ? "legL" : "legR";
    r.joint(foot, [sx * 0.06, 0.08, 0]);
    r.limb(foot, 0xffa524, [sx * 0.06, 0.08, 0], [sx * 0.065, 0.012, 0.015], 0.012);
    for (const t of [-0.6, 0, 0.6]) r.limb(foot, 0xffa524, [sx * 0.065, 0.012, 0.015], [sx * 0.065 + t * 0.04, 0.008, 0.07], 0.01, 0.006);
  }
  r.joint("tail", [0, 0.2, -0.15]);
  for (const x of [-0.04, 0, 0.04]) r.tube("tail", 0x4f9fe0, [[x * 0.5, 0.2, -0.14], [x * 1.6, 0.25, -0.26]], [0.026, 0.01]);
};

const schwingo = (r: Rig) => {
  const blue = 0x3f7fd8;
  const dark = 0x24478c;
  r.ball("body", blue, [0, 0.62, -0.03], [0.19, 0.2, 0.31], [-0.35, 0, 0]);
  r.ball("body", WHITE, [0, 0.58, 0.09], [0.14, 0.15, 0.19], [-0.5, 0, 0]);
  r.joint("head", [0, 0.74, 0.18]);
  r.ball("head", blue, [0, 0.9, 0.27], [0.145, 0.14, 0.15]);
  r.tube("head", blue, [[0, 0.68, 0.14], [0, 0.85, 0.25]], [0.13, 0.1]);
  r.ball("head", WHITE, [0, 0.85, 0.35], [0.085, 0.065, 0.065]);
  r.cone("head", 0xffb02e, [0, 0.88, 0.39], [0, 0.82, 0.57], 0.055, "solid", 10, 0.7);
  r.joint("eyes", [0, 0.93, 0.38], "head");
  for (const sx of sides) r.eye("eyes", [sx * 0.085, 0.93, 0.375], 0.034, sx * 0.65, 0xd8462c);
  for (let i = 0; i < 3; i++) r.cone("head", i === 1 ? 0xff6a4a : dark, [(i - 1) * 0.04, 0.99, 0.24], [(i - 1) * 0.1, 1.14 - Math.abs(i - 1) * 0.04, 0.02], 0.035, "solid", 8, 0.5);
  for (const sx of sides) {
    const wing = sx < 0 ? "wingL" : "wingR";
    r.joint(wing, [sx * 0.16, 0.7, 0.04]);
    r.ball(wing, blue, [sx * 0.38, 0.72, -0.01], [0.26, 0.035, 0.14], [0, 0, sx * 0.12]);
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      r.tube(wing, i % 2 ? dark : 0x66aef0, [[sx * (0.3 + t * 0.28), 0.73, 0.02 - t * 0.03], [sx * (0.45 + t * 0.36), 0.72 + t * 0.06, -0.3 + t * 0.14]], [0.045, 0.014]);
    }
    const leg = sx < 0 ? "legL" : "legR";
    r.joint(leg, [sx * 0.09, 0.46, -0.03]);
    r.limb(leg, 0xffb02e, [sx * 0.09, 0.46, -0.03], [sx * 0.1, 0.03, 0.02], 0.026, 0.02);
    for (const t of [-0.8, 0, 0.8]) r.limb(leg, 0xffb02e, [sx * 0.1, 0.03, 0.02], [sx * 0.1 + t * 0.07, 0.015, 0.12], 0.018, 0.008);
  }
  r.joint("tail", [0, 0.55, -0.28]);
  for (let i = -2; i <= 2; i++) r.tube("tail", i % 2 ? 0x66aef0 : dark, [[i * 0.03, 0.55, -0.26], [i * 0.12, 0.48, -0.66 + Math.abs(i) * 0.06]], [0.045, 0.015]);
};

function hedgehog(r: Rig, big: boolean) {
  const yellow = big ? 0xf7b500 : 0xffd332;
  const cream = 0xfff0cf;
  r.ball("body", yellow, [0, 0.2, -0.03], [0.18, 0.165, 0.22]);
  r.ball("body", cream, [0, 0.165, 0.05], [0.14, 0.12, 0.16]);
  r.joint("head", [0, 0.22, 0.12]);
  r.ball("head", cream, [0, 0.245, 0.18], [0.13, 0.115, 0.11]);
  r.cone("head", cream, [0, 0.23, 0.26], [0, 0.22, 0.37], 0.045);
  r.ball("head", BLACK, [0, 0.222, 0.367], 0.022);
  r.joint("eyes", [0, 0.29, 0.27], "head");
  for (const sx of sides) r.eye("eyes", [sx * 0.062, 0.292, 0.268], 0.034, sx * 0.38, 0x6a4520);
  mouth(r, "head", [0, 0.19, 0.29], 0.022);
  cheeks(r, "head", 0.098, 0.238, 0.245, 0.03);
  for (const sx of sides) r.ball("head", yellow, [sx * 0.1, 0.35, 0.14], [0.042, 0.05, 0.022]);
  const len = big ? 1.55 : 1;
  for (let row = 0; row < 5; row++) {
    const theta = -0.35 + row * 0.52;
    const n = 7;
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1) - 0.5) * 2.7;
      const dir: V3 = [Math.sin(a) * 0.9, Math.cos(a) * Math.cos(theta), -Math.sin(theta) * Math.cos(a * 0.6) - 0.35];
      const base: V3 = [dir[0] * 0.13, 0.2 + dir[1] * 0.12, -0.02 + dir[2] * 0.13];
      const l = 0.15 * len * (0.8 + ((i + row) % 3) * 0.16);
      const tip: V3 = [base[0] + dir[0] * l, base[1] + dir[1] * l, base[2] + dir[2] * l - 0.04 * len];
      r.cone("body", (i + row) % 3 === 0 ? 0x3a2f5e : (i + row) % 3 === 1 ? 0xffe35a : yellow, base, tip, 0.042, "solid", 7);
    }
  }
  quadLegs(r, cream, 0xc98a4a, 0.095, 0.09, -0.13, 0.11, 0.037);
  r.joint("tail", [0, 0.2, -0.24]);
  if (big) {
    r.cone("tail", 0x7fe9ff, [0, 0.22, -0.23], [0.09, 0.42, -0.4], 0.04, "glow", 4, 0.35);
    r.cone("tail", 0x7fe9ff, [0.09, 0.4, -0.39], [-0.05, 0.62, -0.52], 0.046, "glow", 4, 0.35);
    for (const sx of sides) r.ball("head", 0x7fe9ff, [sx * 0.13, 0.22, 0.2], 0.022, [0, 0, 0], "glow");
  } else r.cone("tail", 0x3a2f5e, [0, 0.19, -0.22], [0, 0.27, -0.33], 0.04);
}

const woelkli = (r: Rig) => {
  const wool = 0xfbfcff;
  const face = 0x56608f;
  const puffs: [number, number, number, number][] = [
    [0, 0.42, -0.02, 0.24],
    [0.19, 0.44, 0.02, 0.16],
    [-0.19, 0.44, 0.02, 0.16],
    [0.12, 0.54, -0.1, 0.16],
    [-0.12, 0.55, -0.08, 0.17],
    [0, 0.6, 0.04, 0.16],
    [0.13, 0.36, -0.18, 0.15],
    [-0.13, 0.36, -0.18, 0.15],
    [0, 0.47, -0.24, 0.15],
    [0.1, 0.34, 0.12, 0.13],
    [-0.1, 0.34, 0.12, 0.13],
  ];
  for (const [x, y, z, s] of puffs) r.ball("body", wool, [x, y, z], s);
  r.joint("head", [0, 0.48, 0.2]);
  r.ball("head", face, [0, 0.49, 0.3], [0.13, 0.135, 0.11]);
  for (const [x, y, s] of [
    [0, 0.63, 0.075],
    [0.07, 0.6, 0.058],
    [-0.07, 0.6, 0.058],
  ]) {
    r.ball("head", wool, [x, y, 0.29], s);
  }
  r.joint("eyes", [0, 0.51, 0.39], "head");
  for (const sx of sides) r.eye("eyes", [sx * 0.058, 0.51, 0.392], 0.033, sx * 0.3, 0x8fd0ff);
  mouth(r, "head", [0, 0.44, 0.41], 0.026);
  cheeks(r, "head", 0.09, 0.465, 0.375, 0.03);
  for (const sx of sides) {
    const ear = sx < 0 ? "earL" : "earR";
    r.joint(ear, [sx * 0.12, 0.54, 0.28], "head");
    r.ball(ear, face, [sx * 0.18, 0.51, 0.27], [0.08, 0.038, 0.04], [0, 0, sx * -0.4]);
    r.tube("head", 0xffd479, [[sx * 0.08, 0.6, 0.28], [sx * 0.15, 0.66, 0.24], [sx * 0.17, 0.6, 0.2]], [0.028, 0.02, 0.01]);
  }
  quadLegs(r, face, 0x2f3358, 0.11, 0.1, -0.14, 0.23, 0.035);
  r.joint("tail", [0, 0.45, -0.36]);
  r.ball("tail", wool, [0, 0.47, -0.39], 0.09);
};

const pilzo = (r: Rig) => {
  const stem = 0xfbeed2;
  r.tube("body", stem, [[0, 0.09, 0], [0, 0.22, 0], [0, 0.36, 0]], [0.13, 0.14, 0.105]);
  r.joint("head", [0, 0.36, 0]);
  r.ball("head", 0xe9514f, [0, 0.46, 0], [0.29, 0.19, 0.29]);
  r.ball("head", 0xf5d9b0, [0, 0.4, 0], [0.265, 0.055, 0.265]);
  for (const [a, h, s] of [
    [0, 0.75, 0.055],
    [1.3, 0.45, 0.062],
    [2.5, 0.8, 0.043],
    [3.6, 0.4, 0.058],
    [5, 0.55, 0.05],
    [0, 1.5, 0.06],
  ]) {
    const ring = Math.cos(h);
    r.ball("head", 0xfff7e8, [Math.sin(a) * ring * 0.278, 0.46 + Math.sin(h) * 0.183, Math.cos(a) * ring * 0.278], [s, s * 0.6, s]);
  }
  r.joint("eyes", [0, 0.25, 0.13]);
  for (const sx of sides) r.eye("eyes", [sx * 0.056, 0.255, 0.132], 0.033, sx * 0.3, 0x3c7a4a);
  mouth(r, "body", [0, 0.185, 0.14], 0.028);
  cheeks(r, "body", 0.096, 0.21, 0.105, 0.028);
  for (const sx of sides) {
    const leg = sx < 0 ? "legL" : "legR";
    r.joint(leg, [sx * 0.07, 0.1, 0]);
    r.ball(leg, 0xd9b58a, [sx * 0.08, 0.04, 0.03], [0.062, 0.04, 0.085]);
    const wing = sx < 0 ? "wingL" : "wingR";
    r.joint(wing, [sx * 0.125, 0.23, 0]);
    r.limb(wing, stem, [sx * 0.125, 0.23, 0], [sx * 0.2, 0.16, 0.04], 0.03, 0.024);
  }
};

const krabbix = (r: Rig) => {
  const shell = 0xf4724a;
  r.ball("body", shell, [0, 0.19, 0], [0.22, 0.12, 0.17]);
  r.ball("body", 0xffd9b0, [0, 0.16, 0.05], [0.17, 0.09, 0.14]);
  r.rock("body", 0x8f8a86, [0, 0.29, -0.04], [0.16, 0.11, 0.13], 3);
  r.rock("body", 0xaaa39a, [0.1, 0.31, -0.07], [0.07, 0.07, 0.07], 5);
  r.ball("body", 0xffa8c8, [-0.09, 0.37, -0.02], [0.04, 0.025, 0.04]);
  r.joint("eyes", [0, 0.34, 0.1]);
  for (const sx of sides) {
    r.limb("body", shell, [sx * 0.06, 0.24, 0.1], [sx * 0.075, 0.33, 0.12], 0.022, 0.02);
    r.eye("eyes", [sx * 0.078, 0.355, 0.13], 0.042, sx * 0.2);
  }
  mouth(r, "body", [0, 0.19, 0.19], 0.035);
  cheeks(r, "body", 0.12, 0.2, 0.15, 0.03);
  for (const sx of sides) {
    const claw = sx < 0 ? "wingL" : "wingR";
    r.joint(claw, [sx * 0.18, 0.18, 0.08]);
    r.limb(claw, shell, [sx * 0.18, 0.18, 0.08], [sx * 0.31, 0.2, 0.16], 0.035, 0.03);
    r.ball(claw, shell, [sx * 0.34, 0.23, 0.2], [0.085, 0.075, 0.07]);
    r.cone(claw, 0xffc2a0, [sx * 0.36, 0.26, 0.23], [sx * 0.31, 0.32, 0.33], 0.04);
    r.cone(claw, 0xffc2a0, [sx * 0.36, 0.2, 0.24], [sx * 0.31, 0.21, 0.35], 0.033);
    for (let i = 0; i < 3; i++) {
      const leg = i === 1 ? (sx < 0 ? "legL" : "legR") : sx < 0 ? "legBL" : "legBR";
      if (i !== 2) r.joint(leg, [sx * 0.17, 0.15, -0.02 - i * 0.05]);
      r.tube(leg, 0xd85636, [[sx * 0.17, 0.15, 0.02 - i * 0.07], [sx * 0.29, 0.17, -0.01 - i * 0.09], [sx * 0.33, 0.01, -0.02 - i * 0.11]], [0.025, 0.022, 0.01]);
    }
  }
};

const quallina = (r: Rig) => {
  const pink = 0xf6a8ea;
  r.ball("body", pink, [0, 0.82, 0], [0.24, 0.2, 0.24]);
  r.ball("body", 0xffd3f4, [0, 0.74, 0], [0.225, 0.08, 0.225]);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    r.ball("body", 0xc8f4ff, [Math.cos(a) * 0.22, 0.75, Math.sin(a) * 0.22], 0.034);
  }
  for (const [x, y, z] of [
    [0.09, 0.98, 0.07],
    [-0.11, 0.96, -0.03],
    [0.02, 1.01, -0.09],
  ]) {
    r.ball("body", 0x8fe9ff, [x, y, z], 0.026, [0, 0, 0], "glow");
  }
  r.joint("eyes", [0, 0.84, 0.21]);
  for (const sx of sides) r.eye("eyes", [sx * 0.082, 0.84, 0.215], 0.043, sx * 0.34, 0x7a4ad0);
  mouth(r, "body", [0, 0.775, 0.236], 0.028);
  cheeks(r, "body", 0.14, 0.795, 0.19, 0.033);
  r.joint("tail", [0, 0.72, 0]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.3;
    const x = Math.cos(a) * 0.15;
    const z = Math.sin(a) * 0.15;
    r.tube("tail", i % 2 ? 0xd88ae8 : 0x9fdcff, [[x, 0.72, z], [x * 1.3, 0.55, z * 1.3], [x * 0.9, 0.4, z * 0.9], [x * 1.35, 0.24 + (i % 3) * 0.05, z * 1.35]], [0.032, 0.026, 0.018, 0.008]);
  }
};

const ottilo = (r: Rig) => {
  const fur = 0xa96e46;
  const cream = 0xf7e3c4;
  r.ball("body", fur, [0, 0.3, -0.04], [0.15, 0.2, 0.17], [0.25, 0, 0]);
  r.ball("body", cream, [0, 0.29, 0.06], [0.11, 0.16, 0.11], [0.25, 0, 0]);
  r.joint("head", [0, 0.46, 0.04]);
  r.ball("head", fur, [0, 0.58, 0.08], [0.17, 0.145, 0.15]);
  r.ball("head", cream, [0, 0.535, 0.175], [0.11, 0.072, 0.08]);
  r.ball("head", BLACK, [0, 0.565, 0.252], [0.032, 0.022, 0.02]);
  r.joint("eyes", [0, 0.625, 0.2], "head");
  for (const sx of sides) r.eye("eyes", [sx * 0.078, 0.625, 0.198], 0.036, sx * 0.4, 0x46301c);
  mouth(r, "head", [0, 0.505, 0.252], 0.03);
  cheeks(r, "head", 0.125, 0.555, 0.175, 0.03);
  for (const sx of sides) {
    r.ball("head", fur, [sx * 0.135, 0.69, 0.05], 0.045);
    for (const dy of [0, -0.03]) r.tube("head", WHITE, [[sx * 0.08, 0.545 + dy, 0.22], [sx * 0.2, 0.555 + dy * 2, 0.2]], [0.005, 0.003]);
    const arm = sx < 0 ? "wingL" : "wingR";
    r.joint(arm, [sx * 0.11, 0.37, 0.05]);
    r.limb(arm, fur, [sx * 0.11, 0.37, 0.05], [sx * 0.045, 0.28, 0.18], 0.04, 0.03);
    const leg = sx < 0 ? "legL" : "legR";
    r.joint(leg, [sx * 0.1, 0.16, -0.04]);
    r.limb(leg, fur, [sx * 0.1, 0.16, -0.05], [sx * 0.11, 0.05, 0], 0.06, 0.045);
    r.ball(leg, 0x6a4128, [sx * 0.115, 0.032, 0.06], [0.055, 0.032, 0.09]);
  }
  r.rock("body", 0x9fb6c4, [0, 0.285, 0.2], [0.055, 0.045, 0.04], 9, 1, 0.12);
  r.joint("tail", [0, 0.17, -0.16]);
  r.tube("tail", fur, [[0, 0.17, -0.15], [0, 0.07, -0.3], [0.08, 0.05, -0.46], [0.2, 0.06, -0.52]], [0.085, 0.07, 0.045, 0.02]);
};

const koikoi = (r: Rig) => {
  const orange = 0xff6a32;
  r.ball("body", 0xfff6ee, [0, 0.72, 0], [0.16, 0.19, 0.34]);
  r.ball("body", orange, [0, 0.83, 0.1], [0.12, 0.1, 0.15]);
  r.ball("body", orange, [0.04, 0.79, -0.15], [0.13, 0.13, 0.13]);
  r.ball("body", 0x2b2b3a, [-0.06, 0.86, -0.06], [0.07, 0.055, 0.08]);
  r.joint("eyes", [0, 0.75, 0.27]);
  for (const sx of sides) r.eye("eyes", [sx * 0.11, 0.755, 0.245], 0.042, sx * 0.85, 0x2255aa);
  r.ball("body", 0xff9a80, [0, 0.69, 0.335], [0.05, 0.035, 0.025]);
  r.ball("body", 0xffd34a, [0, 0.9, 0.2], 0.035, [0, 0, 0], "glow");
  for (const sx of sides) {
    r.tube("body", 0xffc04a, [[sx * 0.05, 0.68, 0.32], [sx * 0.14, 0.62, 0.36], [sx * 0.2, 0.53, 0.33]], [0.012, 0.009, 0.004]);
    const fin = sx < 0 ? "wingL" : "wingR";
    r.joint(fin, [sx * 0.13, 0.66, 0.06]);
    r.ball(fin, 0xffa070, [sx * 0.23, 0.6, 0.0], [0.13, 0.015, 0.085], [0.2, sx * 0.5, sx * -0.45]);
  }
  r.cone("body", orange, [0, 0.87, 0.02], [0, 1.04, -0.18], 0.1, "solid", 10, 0.12);
  r.joint("tail", [0, 0.72, -0.3]);
  r.tube("tail", 0xfff6ee, [[0, 0.72, -0.28], [0, 0.72, -0.44]], [0.085, 0.04]);
  for (const sy of sides) {
    r.cone("tail", 0xffa070, [0, 0.72, -0.4], [0, 0.72 + sy * 0.2, -0.68], 0.1, "solid", 10, 0.1);
    r.cone("tail", 0xffd0b0, [0, 0.72, -0.42], [0, 0.72 + sy * 0.08, -0.73], 0.06, "solid", 8, 0.1);
  }
};

const sandino = (r: Rig) => {
  const sand = 0xeab65e;
  const stripe = 0xa8662e;
  r.ball("body", sand, [0, 0.2, -0.02], [0.14, 0.11, 0.25]);
  r.ball("body", 0xffeac0, [0, 0.17, 0.04], [0.11, 0.08, 0.2]);
  for (let i = 0; i < 4; i++) r.ball("body", stripe, [0, 0.29 - Math.abs(i - 1.5) * 0.012, 0.11 - i * 0.09], [0.1, 0.028, 0.024]);
  r.joint("head", [0, 0.24, 0.18]);
  r.ball("head", sand, [0, 0.31, 0.29], [0.15, 0.11, 0.155]);
  r.ball("head", 0xffeac0, [0, 0.265, 0.35], [0.11, 0.055, 0.1]);
  r.joint("eyes", [0, 0.375, 0.36], "head");
  for (const sx of sides) {
    r.ball("head", sand, [sx * 0.08, 0.37, 0.33], 0.058);
    r.eye("eyes", [sx * 0.092, 0.378, 0.372], 0.04, sx * 0.55, 0x8a4a12);
    r.ball("head", BLACK, [sx * 0.03, 0.31, 0.437], 0.008);
  }
  mouth(r, "head", [0, 0.27, 0.447], 0.055);
  for (const sx of sides) {
    const ear = sx < 0 ? "earL" : "earR";
    r.joint(ear, [sx * 0.12, 0.33, 0.23], "head");
    for (let i = 0; i < 3; i++) r.cone(ear, i % 2 ? stripe : 0xff8a3a, [sx * 0.11, 0.3 + i * 0.035, 0.24], [sx * (0.27 - i * 0.02), 0.27 + i * 0.1, 0.14], 0.038, "solid", 6, 0.3);
  }
  for (const [name, sx, z] of [
    ["legFL", -1, 0.13],
    ["legFR", 1, 0.13],
    ["legBL", -1, -0.15],
    ["legBR", 1, -0.15],
  ] as const) {
    r.joint(name, [sx * 0.1, 0.18, z]);
    r.tube(name, sand, [[sx * 0.1, 0.18, z], [sx * 0.21, 0.14, z + 0.03], [sx * 0.23, 0.025, z + 0.05]], [0.048, 0.036, 0.028]);
    for (const t of [-1, 0, 1]) r.ball(name, stripe, [sx * 0.23 + t * 0.035, 0.022, z + 0.1], [0.02, 0.018, 0.035]);
  }
  r.joint("tail", [0, 0.19, -0.24]);
  r.tube("tail", sand, [[0, 0.19, -0.22], [0, 0.13, -0.42], [0.12, 0.1, -0.57], [0.24, 0.16, -0.6]], [0.085, 0.055, 0.03, 0.01]);
  for (let i = 0; i < 3; i++) r.ball("tail", stripe, [i * 0.04, 0.17 - i * 0.02, -0.34 - i * 0.09], [0.055 - i * 0.01, 0.026, 0.022]);
};

const kaktini = (r: Rig) => {
  const green = 0x58b060;
  r.tube("body", green, [[0, 0.16, 0], [0, 0.34, 0], [0, 0.52, 0]], [0.14, 0.16, 0.13]);
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4;
    const y = 0.18 + (i % 9) * 0.045;
    if (Math.cos(a) > 0.55 && y > 0.2) continue;
    r.cone("body", 0xfff2c0, [Math.sin(a) * 0.15, y, Math.cos(a) * 0.15], [Math.sin(a) * 0.195, y + 0.012, Math.cos(a) * 0.195], 0.009, "solid", 4);
  }
  r.joint("head", [0, 0.6, 0]);
  for (let p = 0; p < 7; p++) {
    const a = (p / 7) * Math.PI * 2;
    r.ball("head", 0xff6fae, [Math.cos(a) * 0.075, 0.665, Math.sin(a) * 0.075], [0.062, 0.025, 0.04], [0, -a, 0.35]);
  }
  r.ball("head", 0xffd23e, [0, 0.68, 0], 0.048);
  r.joint("eyes", [0, 0.41, 0.15]);
  for (const sx of sides) r.eye("eyes", [sx * 0.064, 0.41, 0.152], 0.038, sx * 0.3, 0x2f7d46);
  mouth(r, "body", [0, 0.34, 0.168], 0.032);
  cheeks(r, "body", 0.11, 0.365, 0.125, 0.03);
  for (const sx of sides) {
    const arm = sx < 0 ? "wingL" : "wingR";
    r.joint(arm, [sx * 0.14, 0.31, 0]);
    r.tube(arm, green, [[sx * 0.13, 0.31, 0], [sx * 0.25, 0.32, 0.02], [sx * 0.265, 0.45, 0.02]], [0.055, 0.052, 0.05]);
    const leg = sx < 0 ? "legL" : "legR";
    r.joint(leg, [sx * 0.08, 0.14, 0]);
    r.limb(leg, 0x47924e, [sx * 0.08, 0.16, 0], [sx * 0.09, 0.045, 0.03], 0.062, 0.05);
  }
};

const kiesel = (r: Rig) => {
  const stone = 0xa29a92;
  r.rock("body", stone, [0, 0.21, 0], [0.19, 0.17, 0.16], 1, 2, 0.14);
  r.rock("body", 0x8a827a, [0.12, 0.31, -0.06], [0.08, 0.08, 0.08], 4);
  r.joint("eyes", [0, 0.25, 0.165]);
  for (const sx of sides) r.eye("eyes", [sx * 0.066, 0.25, 0.168], 0.04, sx * 0.3, 0xb77a1e);
  mouth(r, "body", [0, 0.175, 0.177], 0.028);
  cheeks(r, "body", 0.12, 0.2, 0.135, 0.03);
  r.joint("head", [0, 0.36, 0]);
  r.cone("head", 0x5fe6e0, [-0.03, 0.34, -0.01], [-0.08, 0.53, -0.03], 0.045, "glow", 5);
  r.cone("head", 0x8ff4ff, [0.02, 0.35, 0.0], [0.04, 0.47, 0.01], 0.03, "glow", 5);
  for (const sx of sides) {
    const arm = sx < 0 ? "wingL" : "wingR";
    r.joint(arm, [sx * 0.18, 0.2, 0]);
    r.rock(arm, 0x8a827a, [sx * 0.24, 0.16, 0.04], [0.065, 0.06, 0.065], sx * 7);
    const leg = sx < 0 ? "legL" : "legR";
    r.joint(leg, [sx * 0.08, 0.1, 0]);
    r.rock(leg, 0x7a726c, [sx * 0.095, 0.045, 0.02], [0.065, 0.048, 0.085], sx * 11);
  }
};

const bergolem = (r: Rig) => {
  const stone = 0x928880;
  const dark = 0x746a64;
  const moss = 0x63a845;
  r.rock("body", stone, [0, 0.92, -0.02], [0.46, 0.4, 0.34], 2, 2, 0.14);
  r.rock("body", dark, [0, 0.56, 0], [0.28, 0.2, 0.24], 8, 1, 0.16);
  r.rock("body", moss, [-0.2, 1.23, -0.06], [0.22, 0.09, 0.2], 13, 2, 0.3);
  r.rock("body", moss, [0.25, 1.16, -0.12], [0.17, 0.08, 0.16], 17, 2, 0.3);
  for (const [x, y, z, c] of [
    [-0.27, 1.33, -0.02, 0xffa8cc],
    [-0.14, 1.34, -0.12, 0xffd84a],
    [0.29, 1.25, -0.1, 0xff7a9c],
  ]) {
    r.ball("body", c, [x, y, z], 0.04);
  }
  r.cone("body", 0x5fe6e0, [0.12, 1.15, -0.2], [0.24, 1.52, -0.3], 0.09, "glow", 5);
  r.cone("body", 0x8ff4ff, [0.02, 1.18, -0.2], [-0.02, 1.43, -0.34], 0.06, "glow", 5);
  r.joint("head", [0, 1.2, 0.14]);
  r.rock("head", stone, [0, 1.33, 0.2], [0.2, 0.17, 0.18], 5, 2, 0.1);
  r.rock("head", dark, [0, 1.45, 0.22], [0.22, 0.06, 0.18], 6);
  r.joint("eyes", [0, 1.33, 0.38], "head");
  for (const sx of sides) r.eye("eyes", [sx * 0.078, 1.335, 0.375], 0.042, sx * 0.25, 0xffb52e);
  mouth(r, "head", [0, 1.245, 0.375], 0.05);
  for (const sx of sides) {
    const arm = sx < 0 ? "wingL" : "wingR";
    r.joint(arm, [sx * 0.45, 1.08, 0]);
    r.rock(arm, dark, [sx * 0.5, 1.08, 0], [0.17, 0.17, 0.17], sx * 21);
    r.rock(arm, stone, [sx * 0.6, 0.75, 0.05], [0.13, 0.22, 0.14], sx * 23);
    r.rock(arm, dark, [sx * 0.64, 0.38, 0.1], [0.2, 0.19, 0.2], sx * 27, 2);
    const leg = sx < 0 ? "legL" : "legR";
    r.joint(leg, [sx * 0.2, 0.5, 0]);
    r.rock(leg, stone, [sx * 0.22, 0.32, 0], [0.14, 0.22, 0.15], sx * 31);
    r.rock(leg, dark, [sx * 0.24, 0.09, 0.05], [0.17, 0.11, 0.21], sx * 33);
  }
};

const magmolch = (r: Rig) => {
  const basalt = 0x49323a;
  const lava = 0xff6a10;
  r.ball("body", basalt, [0, 0.23, -0.02], [0.17, 0.14, 0.27]);
  r.ball("body", 0xc25a34, [0, 0.19, 0.05], [0.13, 0.1, 0.2]);
  for (let i = 0; i < 4; i++) {
    r.cone("body", basalt, [0, 0.32, 0.12 - i * 0.11], [0, 0.47 - i * 0.02, 0.06 - i * 0.12], 0.052, "solid", 6);
    r.ball("body", lava, [0.075 * (i % 2 ? 1 : -1), 0.345, 0.07 - i * 0.09], [0.035, 0.016, 0.06], [0, 0.5 * (i % 2 ? 1 : -1), 0], "glow");
  }
  r.joint("head", [0, 0.28, 0.2]);
  r.ball("head", basalt, [0, 0.37, 0.31], [0.18, 0.13, 0.16]);
  r.ball("head", 0xc25a34, [0, 0.32, 0.38], [0.13, 0.07, 0.11]);
  r.joint("eyes", [0, 0.43, 0.43], "head");
  for (const sx of sides) {
    r.eye("eyes", [sx * 0.092, 0.428, 0.43], 0.043, sx * 0.48, 0xffb21e);
    r.cone("head", basalt, [sx * 0.11, 0.46, 0.28], [sx * 0.22, 0.6, 0.18], 0.05, "solid", 6);
    r.ball("head", lava, [sx * 0.165, 0.36, 0.34], [0.016, 0.03, 0.05], [0, 0, 0], "glow");
  }
  mouth(r, "head", [0, 0.325, 0.49], 0.06);
  quadLegs(r, basalt, 0x2c1c22, 0.14, 0.13, -0.18, 0.18, 0.056);
  r.joint("tail", [0, 0.22, -0.27]);
  r.tube("tail", basalt, [[0, 0.22, -0.25], [0, 0.17, -0.45], [0, 0.25, -0.62]], [0.1, 0.06, 0.03]);
  flame(r, "tail", [0, 0.24, -0.63], 0.1);
};

const irrlumi = (r: Rig) => {
  const paper = 0xfff0d0;
  const frame = 0x4a3470;
  r.ball("body", paper, [0, 0.72, 0], [0.19, 0.22, 0.19]);
  r.ball("body", frame, [0, 0.93, 0], [0.11, 0.035, 0.11]);
  r.ball("body", frame, [0, 0.51, 0], [0.11, 0.035, 0.11]);
  r.tube("body", frame, [[-0.07, 0.95, 0], [0, 1.05, 0], [0.07, 0.95, 0]], [0.012, 0.012, 0.012]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.52;
    const pts: V3[] = [-1, -0.5, 0, 0.5, 1].map((t) => {
      const w = Math.sqrt(1 - t * t * 0.72) * 0.192;
      return [Math.sin(a) * w, 0.72 + t * 0.2, Math.cos(a) * w];
    });
    r.tube("body", 0xb69cff, pts, [0.009, 0.009, 0.009, 0.009, 0.009]);
  }
  r.joint("eyes", [0, 0.75, 0.185]);
  for (const sx of sides) r.eye("eyes", [sx * 0.068, 0.75, 0.182], 0.042, sx * 0.34, 0xb46aff);
  mouth(r, "body", [0, 0.665, 0.19], 0.028);
  cheeks(r, "body", 0.12, 0.69, 0.15, 0.03);
  r.joint("tail", [0, 0.48, 0]);
  r.cone("tail", 0x8a6aff, [0, 0.49, 0], [0.03, 0.2, -0.08], 0.085, "glow", 10);
  r.ball("tail", 0x8fd8ff, [0, 0.45, 0.0], 0.055, [0, 0, 0], "glow");
  for (const sx of sides) {
    const arm = sx < 0 ? "wingL" : "wingR";
    r.joint(arm, [sx * 0.18, 0.68, 0]);
    r.tube(arm, 0xb69cff, [[sx * 0.18, 0.68, 0.02], [sx * 0.27, 0.62, 0.07], [sx * 0.3, 0.68, 0.11]], [0.025, 0.018, 0.026]);
    r.ball("body", 0xc9a8ff, [sx * 0.29, 0.92, -0.06], 0.032, [0, 0, 0], "glow");
  }
};

const ignaron = (r: Rig) => {
  const red = 0xf4481c;
  const orange = 0xff8a1e;
  const gold = 0xffc62e;
  const cream = 0xffedc0;
  r.ball("body", red, [0, 1.25, -0.05], [0.38, 0.4, 0.6], [-0.35, 0, 0]);
  r.ball("body", cream, [0, 1.15, 0.17], [0.28, 0.32, 0.38], [-0.5, 0, 0]);
  r.joint("head", [0, 1.5, 0.35]);
  r.tube("head", red, [[0, 1.4, 0.32], [0, 1.78, 0.56], [0, 2.1, 0.55], [0, 2.24, 0.68]], [0.23, 0.14, 0.13, 0.14]);
  r.ball("head", red, [0, 2.27, 0.73], [0.2, 0.18, 0.23]);
  r.cone("head", gold, [0, 2.27, 0.9], [0, 2.12, 1.2], 0.11, "solid", 12, 0.75);
  r.joint("eyes", [0, 2.32, 0.9], "head");
  for (const sx of sides) {
    r.eye("eyes", [sx * 0.11, 2.32, 0.89], 0.052, sx * 0.55, 0x2ee6d6);
    r.tube("head", gold, [[sx * 0.1, 2.4, 0.7], [sx * 0.24, 2.62, 0.45], [sx * 0.3, 2.68, 0.14]], [0.055, 0.035, 0.01]);
  }
  for (let i = 0; i < 4; i++) flame(r, "head", [0, 2.3 - i * 0.1, 0.6 - i * 0.14], 0.13);
  for (const sx of sides) {
    const wing = sx < 0 ? "wingL" : "wingR";
    r.joint(wing, [sx * 0.3, 1.5, 0.05]);
    r.tube(wing, red, [[sx * 0.3, 1.5, 0.08], [sx * 0.85, 1.92, 0.02], [sx * 1.55, 2.05, -0.12]], [0.14, 0.09, 0.03]);
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      const bx = sx * (0.4 + t * 1.1);
      const by = 1.56 + Math.sin(t * 2.4) * 0.42;
      r.tube(wing, i % 2 ? orange : red, [[bx, by, 0], [bx + sx * (0.12 + t * 0.35), by - 0.58 + t * 0.34, -0.3 - t * 0.14]], [0.1, 0.022]);
      r.tube(wing, gold, [[bx, by + 0.02, 0.03], [bx + sx * t * 0.16, by - 0.3 + t * 0.2, -0.13]], [0.075, 0.02]);
    }
    const leg = sx < 0 ? "legL" : "legR";
    r.joint(leg, [sx * 0.22, 0.95, -0.08]);
    r.tube(leg, red, [[sx * 0.22, 0.98, -0.08], [sx * 0.27, 0.55, 0.06]], [0.15, 0.08]);
    r.limb(leg, gold, [sx * 0.27, 0.55, 0.06], [sx * 0.28, 0.08, 0.08], 0.062, 0.05);
    for (const t of [-1, 0, 1]) r.cone(leg, gold, [sx * 0.28, 0.08, 0.08], [sx * 0.28 + t * 0.15, 0.01, 0.38], 0.055, "solid", 8);
  }
  r.joint("tail", [0, 1.05, -0.55]);
  for (const sx of [-1, 0, 1]) {
    const y = sx === 0 ? 1.15 : 0.75;
    r.tube("tail", sx === 0 ? orange : gold, [[0, 1.08, -0.5], [sx * 0.22, 0.86, -1.0], [sx * 0.45, y - 0.12, -1.45], [sx * 0.55, y, -1.85]], [0.12, 0.09, 0.055, 0.02]);
    flame(r, "tail", [sx * 0.55, y - 0.02, -1.85], 0.19);
  }
};

const nimbara = (r: Rig) => {
  const sky = 0x7fd0ff;
  const belly = 0xeefaff;
  const mane = 0xffffff;
  const gold = 0xffd36a;
  const path: V3[] = [
    [0, 2.2, 0.75],
    [0, 1.85, 0.45],
    [0.45, 1.45, 0.1],
    [0.35, 1.1, -0.45],
    [-0.4, 1.25, -0.8],
    [-0.55, 1.75, -1.15],
    [0, 1.9, -1.5],
    [0.45, 1.55, -1.85],
    [0.25, 1.35, -2.25],
  ];
  const radii = [0.15, 0.18, 0.22, 0.22, 0.2, 0.17, 0.13, 0.09, 0.03];
  r.tube("body", sky, path, radii);
  r.tube("body", belly, path.map(([x, y, z]) => [x, y - 0.07, z + 0.04] as V3), radii.map((v) => v * 0.8));
  for (let i = 1; i < path.length - 1; i++) {
    const [x, y, z] = path[i];
    r.cone("body", 0x8a7cf0, [x, y + radii[i] * 0.85, z], [x, y + radii[i] + 0.22, z - 0.14], 0.08, "solid", 7, 0.3);
    r.ball("body", 0xbff4ff, [x + radii[i] * 0.93, y, z], 0.035, [0, 0, 0], "glow");
    r.ball("body", 0xbff4ff, [x - radii[i] * 0.93, y, z], 0.035, [0, 0, 0], "glow");
  }
  r.joint("head", [0, 2.2, 0.75]);
  r.ball("head", sky, [0, 2.35, 0.95], [0.24, 0.21, 0.27]);
  r.ball("head", sky, [0, 2.27, 1.21], [0.16, 0.12, 0.19]);
  r.ball("head", belly, [0, 2.2, 1.16], [0.15, 0.08, 0.2]);
  r.joint("eyes", [0, 2.44, 1.14], "head");
  for (const sx of sides) {
    r.eye("eyes", [sx * 0.13, 2.44, 1.13], 0.058, sx * 0.55, 0xffc21e);
    r.ball("head", BLACK, [sx * 0.055, 2.32, 1.39], 0.016);
    r.tube("head", gold, [[sx * 0.11, 2.52, 0.88], [sx * 0.24, 2.74, 0.68], [sx * 0.26, 2.9, 0.4]], [0.05, 0.035, 0.012]);
    r.tube("head", gold, [[sx * 0.23, 2.72, 0.69], [sx * 0.4, 2.86, 0.65]], [0.026, 0.01]);
    r.tube("head", belly, [[sx * 0.13, 2.25, 1.3], [sx * 0.42, 2.2, 1.32], [sx * 0.6, 2.38, 1.0], [sx * 0.72, 2.22, 0.7]], [0.028, 0.02, 0.013, 0.006]);
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 8 - 0.5) * 4;
    r.ball("head", mane, [Math.sin(a) * 0.23, 2.3 + Math.cos(a) * 0.23, 0.75], 0.11);
  }
  r.ball("head", 0x8ff0ff, [0, 2.58, 1.06], 0.055, [0, 0, 0], "glow");
  for (const sx of sides) {
    const arm = sx < 0 ? "wingL" : "wingR";
    r.joint(arm, [sx * 0.2, 1.62, 0.25]);
    r.tube(arm, sky, [[sx * 0.25, 1.62, 0.25], [sx * 0.52, 1.42, 0.38], [sx * 0.55, 1.5, 0.62]], [0.085, 0.055, 0.04]);
    for (const t of [-1, 0, 1]) r.cone(arm, gold, [sx * 0.55, 1.5, 0.62], [sx * 0.55 + t * 0.1, 1.45, 0.78], 0.025, "solid", 6);
  }
  r.joint("tail", [0.25, 1.35, -2.25]);
  for (const [x, y, z, s] of [
    [0.25, 1.35, -2.3, 0.14],
    [0.38, 1.42, -2.42, 0.1],
    [0.16, 1.28, -2.45, 0.11],
    [0.27, 1.4, -2.56, 0.08],
  ]) {
    r.ball("tail", mane, [x, y, z], s);
  }
  for (const [x, y, z, s] of [
    [0.6, 0.92, -0.35, 0.2],
    [0.36, 0.86, -0.22, 0.16],
    [0.84, 0.88, -0.42, 0.14],
    [-0.62, 1.04, -0.9, 0.18],
    [-0.4, 0.98, -0.78, 0.14],
  ]) {
    r.ball("body", 0xf1f4ff, [x, y, z], [s, s * 0.7, s]);
  }
};

const BUILDERS: Record<string, (r: Rig) => void> = {
  flammi,
  lohfuchs,
  blubbi,
  wellaxo,
  sprossi,
  florahirsch,
  muemmel,
  piepo,
  schwingo,
  voltigel: (r) => hedgehog(r, false),
  blitzigel: (r) => hedgehog(r, true),
  woelkli,
  pilzo,
  krabbix,
  quallina,
  ottilo,
  koikoi,
  sandino,
  kaktini,
  kiesel,
  bergolem,
  flocki,
  magmolch,
  irrlumi,
  ignaron,
  nimbara,
};

/** Per species scale so that creatures keep believable sizes next to a 1.6 m trainer. */
const SCALES: Record<string, number> = {
  glimmo: 1.05,
  wollbit: 1.05,
  bambu: 1.15,
  krokli: 1.15,
  kristelli: 1.1,
  flammi: 0.95,
  lohfuchs: 1.35,
  blubbi: 1.05,
  wellaxo: 1.75,
  sprossi: 0.95,
  florahirsch: 1.05,
  muemmel: 0.9,
  piepo: 0.95,
  schwingo: 1.15,
  voltigel: 1.05,
  blitzigel: 1.7,
  woelkli: 1.2,
  pilzo: 1.05,
  krabbix: 1.05,
  quallina: 0.95,
  ottilo: 1.15,
  koikoi: 1.1,
  sandino: 1.2,
  kaktini: 1.15,
  kiesel: 1.1,
  bergolem: 1.05,
  flocki: 1.05,
  magmolch: 1.4,
  irrlumi: 0.95,
  ignaron: 1.05,
  nimbara: 1.05,
  quakki: 1.05,
  quakron: 1.65,
  falterin: 1.0,
  eulina: 1.1,
  schildi: 1.15,
  frostino: 1.15,
  buddl: 1.1,
  skorpi: 1.15,
  wurzli: 1.2,
  seesti: 1.05,
  dracli: 1.25,
  waschi: 1.05,
};

export function buildCreatureModel(species: string, shiny: boolean): Model {
  const form = FORMS[species];
  const rig = new Rig(form?.scale ?? SCALES[species] ?? 1, shiny ? 0.42 : 0);
  if (form) buildForm(species, rig);
  else (BUILDERS[species] ?? NEW_BUILDERS[species] ?? MORE_BUILDERS[species] ?? muemmel)(rig);
  return rig.build();
}
