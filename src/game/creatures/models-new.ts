// Twelve newer pocketlings, built from the same soft primitives as the first generation.
import { BLACK, BLUSH, WHITE, cheeks, flame, leaf, mouth, quadLegs, sides } from "./models";
import type { Rig, V3 } from "./rig";

const earName = (sx: number) => (sx < 0 ? "earL" : "earR");
const wingName = (sx: number) => (sx < 0 ? "wingL" : "wingR");
const legName = (sx: number) => (sx < 0 ? "legL" : "legR");

/** Flattened dots scattered over the top of an ellipsoid (freckles, shell plates). */
function spots(r: Rig, part: string, color: number, c: V3, radii: V3, list: [number, number, number][]) {
  for (const [yaw, tilt, size] of list) {
    const x = Math.sin(yaw) * Math.sin(tilt);
    const y = Math.cos(tilt);
    const z = Math.cos(yaw) * Math.sin(tilt);
    r.ball(part, color, [c[0] + x * radii[0] * 0.97, c[1] + y * radii[1] * 0.97, c[2] + z * radii[2] * 0.97], [size, size * 0.45, size], [Math.cos(yaw) * tilt, 0, -Math.sin(yaw) * tilt]);
  }
}

function frog(r: Rig, king: boolean) {
  const green = king ? 0x2f9e54 : 0x74d24c;
  const dark = king ? 0x1f6e3c : 0x3f9a34;
  const belly = king ? 0xffe9a8 : 0xf4f8c8;
  r.ball("body", green, [0, 0.17, -0.03], [0.17, 0.13, 0.17]);
  r.ball("body", belly, [0, 0.145, 0.06], [0.125, 0.095, 0.11]);
  spots(r, "body", dark, [0, 0.17, -0.03], [0.17, 0.13, 0.17], [[2.4, 0.6, 0.035], [-2.6, 0.7, 0.03], [3.14, 0.2, 0.04]]);
  r.joint("head", [0, 0.24, 0.05]);
  r.ball("head", green, [0, 0.29, 0.08], [0.175, 0.115, 0.14]);
  r.ball("head", belly, [0, 0.245, 0.125], [0.14, 0.065, 0.1]);
  r.joint("eyes", [0, 0.395, 0.14], "head");
  for (const sx of sides) {
    r.ball("head", green, [sx * 0.092, 0.385, 0.09], 0.066);
    r.eye("eyes", [sx * 0.094, 0.398, 0.145], 0.044, sx * 0.3, 0x35661f);
  }
  mouth(r, "head", [0, 0.29, 0.222], 0.072);
  cheeks(r, "head", 0.135, 0.29, 0.165, 0.032);
  for (const sx of sides) {
    const back = sx < 0 ? "legBL" : "legBR";
    r.joint(back, [sx * 0.12, 0.14, -0.08]);
    r.tube(back, green, [[sx * 0.11, 0.14, -0.08], [sx * 0.23, 0.11, 0.02], [sx * 0.19, 0.03, -0.04]], [0.065, 0.05, 0.028]);
    const front = sx < 0 ? "legFL" : "legFR";
    r.joint(front, [sx * 0.09, 0.14, 0.09]);
    r.limb(front, green, [sx * 0.09, 0.14, 0.09], [sx * 0.11, 0.025, 0.15], 0.032, 0.025);
    for (const t of [-1, 0, 1]) {
      r.ball(front, belly, [sx * 0.11 + t * 0.032, 0.016, 0.185], 0.019);
      r.ball(back, belly, [sx * 0.19 + t * 0.036, 0.018, 0.05], 0.022);
    }
  }
  if (king) {
    r.ball("head", 0x3fbf4a, [0.01, 0.43, 0.03], [0.16, 0.018, 0.16], [-0.12, 0, 0.06]);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      r.cone("head", i % 2 ? 0xff8ac4 : 0xffc2e0, [0.02, 0.44, 0.02], [0.02 + Math.cos(a) * 0.085, 0.52, 0.02 + Math.sin(a) * 0.085], 0.034, "solid", 8, 0.45);
    }
    r.ball("head", 0xffd84a, [0.02, 0.475, 0.02], 0.028, [0, 0, 0], "glow");
  }
}

const falterin = (r: Rig) => {
  const body = 0x6b4bb8;
  r.tube("body", body, [[0, 0.52, -0.17], [0, 0.56, -0.02], [0, 0.6, 0.07]], [0.028, 0.062, 0.05]);
  for (let i = 0; i < 3; i++) r.ball("body", 0xffd86a, [0, 0.532 + i * 0.012, -0.12 + i * 0.045], [0.05, 0.05, 0.012]);
  r.joint("head", [0, 0.62, 0.08]);
  r.ball("head", 0x8d6ae0, [0, 0.66, 0.11], [0.105, 0.1, 0.095]);
  r.joint("eyes", [0, 0.675, 0.19], "head");
  for (const sx of sides) r.eye("eyes", [sx * 0.05, 0.675, 0.192], 0.036, sx * 0.4, 0x2255aa);
  mouth(r, "head", [0, 0.625, 0.205], 0.02);
  cheeks(r, "head", 0.075, 0.64, 0.175, 0.024);
  for (const sx of sides) {
    r.tube("head", body, [[sx * 0.04, 0.74, 0.11], [sx * 0.11, 0.86, 0.13], [sx * 0.16, 0.88, 0.17]], [0.009, 0.007, 0.006]);
    r.ball("head", 0xffe35a, [sx * 0.165, 0.882, 0.175], 0.024, [0, 0, 0], "glow");
    const w = wingName(sx);
    r.joint(w, [sx * 0.04, 0.58, 0]);
    r.ball(w, 0xff6fae, [sx * 0.27, 0.69, 0.02], [0.23, 0.014, 0.17], [0, sx * 0.35, sx * 0.38]);
    r.ball(w, 0xffb14a, [sx * 0.25, 0.685, 0.02], [0.15, 0.018, 0.11], [0, sx * 0.35, sx * 0.38]);
    r.ball(w, 0x7fd8ff, [sx * 0.19, 0.5, -0.08], [0.15, 0.013, 0.12], [0, -sx * 0.5, -sx * 0.2]);
    r.ball(w, WHITE, [sx * 0.39, 0.74, -0.02], 0.03);
    r.ball(w, 0x3a2470, [sx * 0.27, 0.705, 0.02], 0.045);
    r.ball(w, WHITE, [sx * 0.24, 0.515, -0.1], 0.022);
    r.limb("body", body, [sx * 0.03, 0.52, 0.01], [sx * 0.08, 0.43, 0.06], 0.012, 0.008);
  }
};

const eulina = (r: Rig) => {
  const feather = 0x6c58a6;
  const dark = 0x463674;
  const cream = 0xfaeedb;
  r.ball("body", feather, [0, 0.27, 0], [0.175, 0.2, 0.155]);
  r.ball("body", cream, [0, 0.25, 0.065], [0.13, 0.165, 0.11]);
  for (let i = 0; i < 7; i++) {
    const x = ((i % 4) - 1.5) * 0.045 + (i > 3 ? 0.022 : 0);
    r.cone("body", 0xc9a27a, [x, i > 3 ? 0.22 : 0.28, 0.172], [x, i > 3 ? 0.18 : 0.24, 0.185], 0.016, "solid", 4, 0.3);
  }
  r.joint("head", [0, 0.42, 0]);
  r.ball("head", feather, [0, 0.52, 0.02], [0.195, 0.16, 0.15]);
  r.joint("eyes", [0, 0.535, 0.165], "head");
  for (const sx of sides) {
    r.ball("head", cream, [sx * 0.076, 0.525, 0.125], [0.088, 0.092, 0.045], [0, sx * 0.28, 0]);
    r.eye("eyes", [sx * 0.074, 0.532, 0.165], 0.05, sx * 0.26, 0xffb21e);
    const ear = earName(sx);
    r.joint(ear, [sx * 0.12, 0.64, 0.02], "head");
    r.cone(ear, dark, [sx * 0.11, 0.62, 0.02], [sx * 0.21, 0.76, -0.01], 0.052, "solid", 8, 0.45);
    const w = wingName(sx);
    r.joint(w, [sx * 0.15, 0.36, 0]);
    r.ball(w, dark, [sx * 0.2, 0.27, -0.02], [0.045, 0.155, 0.115], [0, 0, sx * 0.32]);
    for (let k = 0; k < 3; k++) r.cone(w, feather, [sx * 0.215, 0.2, -0.07 + k * 0.05], [sx * 0.27, 0.07 + k * 0.012, -0.09 + k * 0.05], 0.028, "solid", 6, 0.4);
    const leg = legName(sx);
    r.joint(leg, [sx * 0.07, 0.09, 0.01]);
    for (const t of [-1, 0, 1]) r.limb(leg, 0xf0a232, [sx * 0.07, 0.075, 0.02], [sx * 0.07 + t * 0.035, 0.015, 0.095], 0.022, 0.011);
  }
  r.cone("head", 0xf0a232, [0, 0.5, 0.16], [0, 0.445, 0.2], 0.032, "solid", 8, 0.7);
  r.ball("head", 0xffe27a, [0, 0.66, 0.12], 0.022, [0, 0, 0], "glow");
  r.joint("tail", [0, 0.16, -0.13]);
  r.cone("tail", dark, [0, 0.17, -0.11], [0, 0.07, -0.28], 0.075, "solid", 8, 0.35);
};

const schildi = (r: Rig) => {
  const skin = 0x8fd66a;
  const shell = 0x2f8f7a;
  r.ball("body", 0xf2e3a8, [0, 0.13, 0], [0.18, 0.075, 0.215]);
  r.ball("body", 0xc9a15a, [0, 0.16, -0.01], [0.215, 0.05, 0.245]);
  r.ball("body", shell, [0, 0.19, -0.02], [0.2, 0.15, 0.225]);
  spots(r, "body", 0x1f6a5a, [0, 0.19, -0.02], [0.2, 0.15, 0.225], [[0, 0.05, 0.072], [0, 0.85, 0.055], [1.57, 0.85, 0.055], [3.14, 0.85, 0.055], [-1.57, 0.85, 0.055], [0.8, 1.15, 0.04], [-0.8, 1.15, 0.04], [2.35, 1.15, 0.04], [-2.35, 1.15, 0.04]]);
  r.rock("body", 0x9aa0a8, [0.04, 0.345, -0.07], [0.055, 0.05, 0.055], 3);
  leaf(r, "body", 0x3fbf4a, [-0.03, 0.335, -0.04], [-0.09, 0.07, 0.02], 0.035);
  r.joint("head", [0, 0.19, 0.19]);
  r.tube("head", skin, [[0, 0.17, 0.17], [0, 0.23, 0.26]], [0.055, 0.06]);
  r.ball("head", skin, [0, 0.27, 0.285], [0.11, 0.095, 0.1]);
  r.joint("eyes", [0, 0.29, 0.37], "head");
  for (const sx of sides) r.eye("eyes", [sx * 0.052, 0.29, 0.365], 0.032, sx * 0.4, 0x2a5a3a);
  mouth(r, "head", [0, 0.25, 0.383], 0.028);
  cheeks(r, "head", 0.078, 0.255, 0.345, 0.024);
  quadLegs(r, skin, 0x6fae4c, 0.16, 0.12, -0.14, 0.13, 0.05);
  r.joint("tail", [0, 0.14, -0.22]);
  r.cone("tail", skin, [0, 0.14, -0.21], [0, 0.11, -0.34], 0.035);
};

const frostino = (r: Rig) => {
  const navy = 0x2f4f86;
  r.ball("body", navy, [0, 0.25, -0.01], [0.175, 0.215, 0.155]);
  r.ball("body", WHITE, [0, 0.23, 0.06], [0.135, 0.175, 0.11]);
  r.joint("head", [0, 0.4, 0]);
  r.ball("head", navy, [0, 0.49, 0.01], [0.155, 0.14, 0.14]);
  r.joint("eyes", [0, 0.51, 0.14], "head");
  for (const sx of sides) {
    r.ball("head", WHITE, [sx * 0.055, 0.495, 0.095], [0.068, 0.075, 0.055]);
    r.eye("eyes", [sx * 0.058, 0.507, 0.14], 0.035, sx * 0.3, 0x2a78d0);
    const w = wingName(sx);
    r.joint(w, [sx * 0.15, 0.34, 0]);
    r.ball(w, navy, [sx * 0.2, 0.25, 0], [0.035, 0.125, 0.07], [0, 0, sx * 0.55]);
    const leg = legName(sx);
    r.joint(leg, [sx * 0.08, 0.06, 0.02]);
    r.ball(leg, 0xffa524, [sx * 0.085, 0.028, 0.08], [0.06, 0.028, 0.09]);
  }
  r.cone("head", 0xffa524, [0, 0.465, 0.135], [0, 0.45, 0.22], 0.04, "solid", 10, 0.6);
  cheeks(r, "head", 0.1, 0.465, 0.115, 0.025);
  r.tube("body", 0xe23b4e, [[-0.14, 0.39, 0.02], [0, 0.375, 0.14], [0.14, 0.39, 0.02], [0, 0.4, -0.13], [-0.14, 0.39, 0.02]], [0.033, 0.035, 0.033, 0.033, 0.033]);
  r.tube("body", 0xe23b4e, [[0.07, 0.375, 0.14], [0.11, 0.27, 0.18]], [0.032, 0.026]);
  for (const [dx, h] of [[0, 0.19], [0.055, 0.11], [-0.055, 0.12]]) {
    r.cone("head", 0x9fe8ff, [dx * 0.5, 0.6, -0.01], [dx * 1.7, 0.6 + h, -0.04], 0.03, "glow", 5);
  }
  r.joint("tail", [0, 0.11, -0.13]);
  r.cone("tail", navy, [0, 0.12, -0.11], [0, 0.06, -0.24], 0.06, "solid", 8, 0.4);
};

const buddl = (r: Rig) => {
  const fur = 0x7d5a48;
  const pink = 0xffa89c;
  r.ball("body", fur, [0, 0.2, -0.03], [0.185, 0.175, 0.2]);
  r.ball("body", 0xc9a58a, [0, 0.17, 0.08], [0.125, 0.12, 0.1]);
  r.joint("head", [0, 0.28, 0.07]);
  r.ball("head", fur, [0, 0.36, 0.09], [0.15, 0.13, 0.135]);
  r.cone("head", 0xc9a58a, [0, 0.335, 0.19], [0, 0.325, 0.31], 0.065);
  r.ball("head", pink, [0, 0.325, 0.31], [0.04, 0.034, 0.03]);
  r.joint("eyes", [0, 0.39, 0.21], "head");
  for (const sx of sides) {
    r.eye("eyes", [sx * 0.062, 0.39, 0.212], 0.026, sx * 0.45, 0x3a2418);
    r.ball("head", fur, [sx * 0.135, 0.42, 0.06], 0.035);
    for (const dy of [0, -0.028]) r.tube("head", WHITE, [[sx * 0.04, 0.325 + dy, 0.27], [sx * 0.17, 0.33 + dy * 2, 0.25]], [0.004, 0.002]);
    const hand = sx < 0 ? "legFL" : "legFR";
    r.joint(hand, [sx * 0.14, 0.17, 0.08]);
    r.ball(hand, pink, [sx * 0.185, 0.075, 0.15], [0.065, 0.045, 0.07]);
    r.limb(hand, fur, [sx * 0.13, 0.17, 0.08], [sx * 0.18, 0.08, 0.13], 0.045, 0.035);
    for (const t of [-1, 0, 1]) r.cone(hand, WHITE, [sx * 0.185 + t * 0.035, 0.06, 0.2], [sx * 0.19 + t * 0.045, 0.02, 0.27], 0.017, "solid", 6);
    const foot = sx < 0 ? "legBL" : "legBR";
    r.joint(foot, [sx * 0.1, 0.08, -0.08]);
    r.ball(foot, pink, [sx * 0.11, 0.035, -0.04], [0.055, 0.035, 0.085]);
  }
  mouth(r, "head", [0, 0.29, 0.245], 0.022);
  cheeks(r, "head", 0.11, 0.34, 0.185, 0.028);
  r.ball("head", 0xffc21e, [0, 0.46, 0.08], [0.125, 0.065, 0.125]);
  r.ball("head", 0xe0a40c, [0, 0.443, 0.09], [0.15, 0.018, 0.155]);
  r.ball("head", 0xfff6b0, [0, 0.465, 0.2], 0.033, [0, 0, 0], "glow");
  r.joint("tail", [0, 0.16, -0.21]);
  r.tube("tail", pink, [[0, 0.16, -0.2], [0, 0.17, -0.3]], [0.025, 0.012]);
};

const skorpi = (r: Rig) => {
  const shell = 0xd5703c;
  const dark = 0x8c3f28;
  r.ball("body", shell, [0, 0.14, -0.02], [0.155, 0.085, 0.175]);
  for (let i = 0; i < 3; i++) r.ball("body", dark, [0, 0.2 - i * 0.008, 0.04 - i * 0.07], [0.11, 0.025, 0.025]);
  r.joint("head", [0, 0.16, 0.13]);
  r.ball("head", shell, [0, 0.19, 0.18], [0.125, 0.095, 0.1]);
  r.joint("eyes", [0, 0.23, 0.26], "head");
  for (const sx of sides) r.eye("eyes", [sx * 0.055, 0.23, 0.258], 0.034, sx * 0.4, 0xc02a2a);
  mouth(r, "head", [0, 0.162, 0.276], 0.028);
  cheeks(r, "head", 0.092, 0.175, 0.235, 0.024);
  for (const sx of sides) {
    const claw = wingName(sx);
    r.joint(claw, [sx * 0.12, 0.14, 0.14]);
    r.tube(claw, dark, [[sx * 0.12, 0.14, 0.14], [sx * 0.25, 0.16, 0.19], [sx * 0.25, 0.14, 0.3]], [0.035, 0.03, 0.028]);
    r.ball(claw, shell, [sx * 0.25, 0.145, 0.34], [0.062, 0.05, 0.07]);
    r.cone(claw, shell, [sx * 0.28, 0.15, 0.37], [sx * 0.25, 0.155, 0.47], 0.03, "solid", 8, 0.6);
    r.cone(claw, dark, [sx * 0.22, 0.14, 0.37], [sx * 0.24, 0.14, 0.45], 0.022, "solid", 8, 0.6);
    for (const [name, z] of [["legFL", 0.07], ["legBL", -0.02], ["legBL", -0.11]] as const) {
      const leg = sx < 0 ? name : name.replace("L", "R");
      r.joint(leg, [sx * 0.12, 0.13, z]);
      r.tube(leg, dark, [[sx * 0.12, 0.13, z], [sx * 0.24, 0.13, z - 0.02], [sx * 0.29, 0.012, z - 0.04]], [0.026, 0.02, 0.01]);
    }
  }
  r.joint("tail", [0, 0.16, -0.16]);
  r.tube("tail", shell, [[0, 0.15, -0.16], [0, 0.24, -0.31], [0, 0.43, -0.31], [0, 0.53, -0.17]], [0.066, 0.055, 0.046, 0.04]);
  for (const [y, z] of [[0.26, -0.32], [0.41, -0.32]]) r.ball("tail", dark, [0, y, z], [0.058, 0.02, 0.058]);
  r.ball("tail", dark, [0, 0.54, -0.14], 0.052);
  r.cone("tail", 0xffd23e, [0, 0.54, -0.11], [0, 0.45, 0.02], 0.034, "glow", 8);
};

const wurzli = (r: Rig) => {
  const bark = 0x9a6b45;
  const dark = 0x6e482c;
  r.tube("body", bark, [[0, 0.1, 0], [0, 0.26, 0], [0, 0.43, 0]], [0.14, 0.125, 0.135]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.39;
    r.tube("body", dark, [[Math.sin(a) * 0.132, 0.12, Math.cos(a) * 0.132], [Math.sin(a) * 0.125, 0.4, Math.cos(a) * 0.125]], [0.014, 0.01]);
  }
  r.joint("eyes", [0, 0.33, 0.13], "body");
  for (const sx of sides) r.eye("eyes", [sx * 0.056, 0.33, 0.132], 0.036, sx * 0.28, 0x3fd06a);
  mouth(r, "body", [0, 0.255, 0.142], 0.034);
  cheeks(r, "body", 0.094, 0.28, 0.105, 0.026);
  r.joint("head", [0, 0.45, 0]);
  for (const [x, y, z, s, c] of [
    [0, 0.57, 0, 0.15, 0x4cae3c],
    [0.12, 0.52, 0.02, 0.1, 0x62c444],
    [-0.12, 0.53, -0.02, 0.1, 0x3f9634],
    [0.02, 0.51, -0.12, 0.1, 0x57b83e],
    [0.04, 0.68, 0.01, 0.085, 0x72d24c],
  ] as const) {
    r.ball("head", c, [x, y, z], s);
  }
  for (const [x, y, z] of [[0.09, 0.67, 0.08], [-0.13, 0.6, 0.07], [0.17, 0.55, -0.03]]) {
    r.ball("head", 0xffc2de, [x, y, z], 0.03);
    r.ball("head", 0xffe25a, [x, y, z + 0.024], 0.012);
  }
  for (const sx of sides) {
    const arm = wingName(sx);
    r.joint(arm, [sx * 0.12, 0.3, 0]);
    r.tube(arm, bark, [[sx * 0.11, 0.3, 0], [sx * 0.22, 0.27, 0.03], [sx * 0.28, 0.34, 0.05]], [0.034, 0.022, 0.012]);
    leaf(r, arm, 0x6fdc5a, [sx * 0.27, 0.33, 0.05], [sx * 0.07, 0.09, 0], 0.035);
    const leg = legName(sx);
    r.joint(leg, [sx * 0.07, 0.12, 0]);
    r.tube(leg, dark, [[sx * 0.07, 0.13, 0], [sx * 0.12, 0.04, 0.05], [sx * 0.17, 0.012, 0.11]], [0.05, 0.03, 0.01]);
    r.tube(leg, dark, [[sx * 0.1, 0.06, -0.01], [sx * 0.17, 0.014, -0.07]], [0.03, 0.01]);
  }
  r.ball("body", 0xe8413c, [0.155, 0.2, 0.02], [0.05, 0.035, 0.05]);
  r.ball("body", WHITE, [0.17, 0.228, 0.035], 0.012);
};

const seesti = (r: Rig) => {
  const coral = 0xff7488;
  const light = 0xffc1a8;
  const c: V3 = [0, 0.31, 0];
  r.ball("body", coral, c, [0.14, 0.14, 0.085]);
  r.ball("body", light, [0, 0.3, 0.045], [0.105, 0.105, 0.055]);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const tip: V3 = [Math.sin(a) * 0.34, 0.31 + Math.cos(a) * 0.32, -0.01];
    const part = i === 2 ? "legR" : i === 3 ? "legL" : i === 1 ? "wingR" : i === 4 ? "wingL" : "head";
    r.joint(part, [Math.sin(a) * 0.08, 0.31 + Math.cos(a) * 0.08, 0]);
    r.cone(part, coral, [Math.sin(a) * 0.05, 0.31 + Math.cos(a) * 0.05, 0], tip, 0.088, "solid", 14, 0.55);
    r.ball(part, coral, [tip[0] * 0.96, 0.31 + (tip[1] - 0.31) * 0.96, -0.01], 0.022);
    for (const t of [0.45, 0.68]) r.ball(part, 0xfff2c0, [tip[0] * t, 0.31 + (tip[1] - 0.31) * t, 0.04 - t * 0.02], 0.016);
    r.ball(part, 0x8ff4ff, [tip[0], tip[1], -0.005], 0.02, [0, 0, 0], "glow");
  }
  r.joint("eyes", [0, 0.335, 0.095]);
  for (const sx of sides) r.eye("eyes", [sx * 0.048, 0.335, 0.095], 0.034, sx * 0.28, 0x7a4cff);
  mouth(r, "body", [0, 0.27, 0.103], 0.028);
  cheeks(r, "body", 0.082, 0.285, 0.085, 0.025);
};

const dracli = (r: Rig) => {
  const red = 0xee5a32;
  const cream = 0xffe6ae;
  const wing = 0x9c2f4a;
  r.ball("body", red, [0, 0.24, -0.03], [0.155, 0.17, 0.165]);
  r.ball("body", cream, [0, 0.215, 0.06], [0.11, 0.135, 0.1]);
  r.joint("head", [0, 0.37, 0.04]);
  r.ball("head", red, [0, 0.49, 0.07], [0.175, 0.155, 0.16]);
  r.ball("head", red, [0, 0.445, 0.19], [0.1, 0.075, 0.1]);
  r.ball("head", cream, [0, 0.415, 0.2], [0.085, 0.045, 0.085]);
  r.joint("eyes", [0, 0.52, 0.2], "head");
  for (const sx of sides) {
    r.eye("eyes", [sx * 0.085, 0.52, 0.2], 0.042, sx * 0.5, 0x1fae8a);
    r.ball("head", BLACK, [sx * 0.035, 0.465, 0.282], 0.011);
    r.cone("head", 0xffd36a, [sx * 0.085, 0.61, 0.03], [sx * 0.17, 0.76, -0.08], 0.042, "solid", 8);
    const ear = earName(sx);
    r.joint(ear, [sx * 0.16, 0.5, 0.02], "head");
    r.cone(ear, wing, [sx * 0.15, 0.49, 0.02], [sx * 0.29, 0.55, -0.05], 0.045, "solid", 6, 0.3);
    const w = wingName(sx);
    r.joint(w, [sx * 0.11, 0.33, -0.1]);
    r.tube(w, red, [[sx * 0.1, 0.33, -0.1], [sx * 0.27, 0.49, -0.15], [sx * 0.42, 0.45, -0.17]], [0.026, 0.018, 0.008]);
    for (let k = 0; k < 3; k++) r.cone(w, wing, [sx * (0.19 + k * 0.08), 0.42 + (k === 1 ? 0.06 : 0.02), -0.14], [sx * (0.17 + k * 0.11), 0.23 + k * 0.03, -0.17], 0.065, "solid", 8, 0.14);
    r.limb("body", red, [sx * 0.11, 0.27, 0.07], [sx * 0.15, 0.19, 0.15], 0.036, 0.027);
    const leg = legName(sx);
    r.joint(leg, [sx * 0.1, 0.13, -0.02]);
    r.limb(leg, red, [sx * 0.1, 0.14, -0.03], [sx * 0.11, 0.045, 0.01], 0.062, 0.05);
    r.ball(leg, red, [sx * 0.11, 0.032, 0.06], [0.056, 0.032, 0.085]);
    for (const t of [-1, 0, 1]) r.ball(leg, WHITE, [sx * 0.11 + t * 0.03, 0.022, 0.14], 0.012);
  }
  for (let i = 0; i < 3; i++) r.cone("body", 0xffd36a, [0, 0.39 - i * 0.07, -0.08 - i * 0.055], [0, 0.46 - i * 0.075, -0.13 - i * 0.065], 0.032, "solid", 6, 0.4);
  mouth(r, "head", [0, 0.4, 0.283], 0.042);
  cheeks(r, "head", 0.135, 0.455, 0.175, 0.03);
  r.joint("tail", [0, 0.17, -0.17]);
  r.tube("tail", red, [[0, 0.17, -0.15], [0, 0.09, -0.3], [0, 0.11, -0.44], [0, 0.23, -0.5]], [0.082, 0.056, 0.036, 0.024]);
  flame(r, "tail", [0, 0.22, -0.5], 0.085);
};

const waschi = (r: Rig) => {
  const grey = 0x9698a8;
  const dark = 0x3a3a4a;
  const light = 0xf2f0ee;
  r.ball("body", grey, [0, 0.22, -0.03], [0.155, 0.15, 0.2]);
  r.ball("body", light, [0, 0.2, 0.09], [0.1, 0.11, 0.095]);
  r.joint("head", [0, 0.33, 0.09]);
  r.ball("head", grey, [0, 0.43, 0.12], [0.175, 0.14, 0.14]);
  r.ball("head", light, [0, 0.385, 0.215], [0.095, 0.064, 0.075]);
  r.ball("head", BLACK, [0, 0.405, 0.288], [0.028, 0.02, 0.018]);
  r.joint("eyes", [0, 0.45, 0.25], "head");
  for (const sx of sides) {
    r.ball("head", dark, [sx * 0.078, 0.445, 0.215], [0.072, 0.052, 0.045], [0, sx * 0.45, sx * 0.3]);
    r.ball("head", light, [sx * 0.07, 0.505, 0.205], [0.06, 0.022, 0.03], [0, sx * 0.4, sx * -0.3]);
    r.eye("eyes", [sx * 0.072, 0.448, 0.248], 0.033, sx * 0.4, 0xc9902a);
    r.cone("head", light, [sx * 0.15, 0.4, 0.13], [sx * 0.27, 0.37, 0.09], 0.05, "solid", 8, 0.5);
    const ear = earName(sx);
    r.joint(ear, [sx * 0.11, 0.53, 0.1], "head");
    r.cone(ear, grey, [sx * 0.1, 0.52, 0.1], [sx * 0.17, 0.66, 0.08], 0.062, "solid", 12, 0.5);
    r.cone(ear, BLUSH, [sx * 0.11, 0.53, 0.125], [sx * 0.16, 0.62, 0.11], 0.032, "solid", 8, 0.3);
  }
  mouth(r, "head", [0, 0.358, 0.282], 0.022);
  cheeks(r, "head", 0.125, 0.39, 0.215, 0.028);
  quadLegs(r, grey, dark, 0.09, 0.09, -0.14, 0.18, 0.042);
  r.joint("tail", [0, 0.24, -0.22]);
  const path: V3[] = [[0, 0.23, -0.2], [0, 0.27, -0.3], [0, 0.35, -0.39], [0, 0.45, -0.43], [0, 0.55, -0.43]];
  for (let i = 0; i < path.length - 1; i++) {
    r.tube("tail", i % 2 ? grey : dark, [path[i], path[i + 1]], [0.07 + i * 0.008, 0.075 + i * 0.006]);
  }
  r.ball("tail", dark, [0, 0.57, -0.43], 0.07);
};

export const NEW_BUILDERS: Record<string, (r: Rig) => void> = {
  quakki: (r) => frog(r, false),
  quakron: (r) => frog(r, true),
  falterin,
  eulina,
  schildi,
  frostino,
  buddl,
  skorpi,
  wurzli,
  seesti,
  dracli,
  waschi,
};
