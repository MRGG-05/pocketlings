// Twelve more Pokemuns: chunky shapes and big eyes, close to the look of the classic games.
import { BLACK, WHITE, cheeks, flame, leaf, mouth, quadLegs, sides } from "./models";
import type { Rig, V3 } from "./rig";

const earName = (sx: number) => (sx < 0 ? "earL" : "earR");
const wingName = (sx: number) => (sx < 0 ? "wingL" : "wingR");
const legName = (sx: number) => (sx < 0 ? "legL" : "legR");
const armName = (sx: number) => (sx < 0 ? "armL" : "armR");

/** Two stubby feet under a round body. */
function feet(r: Rig, color: number, x: number, z: number, s: number) {
  for (const sx of sides) {
    const leg = legName(sx);
    r.joint(leg, [sx * x, s, z]);
    r.ball(leg, color, [sx * x, s * 0.62, z + s * 0.35], [s, s * 0.65, s * 1.3]);
  }
}

/** Eyes on their own joint so that they can blink. */
function face(r: Rig, y: number, z: number, x: number, size: number, iris: number) {
  r.joint("eyes", [0, y, z], "head");
  for (const sx of sides) r.eye("eyes", [sx * x, y, z], size, sx * 0.28, iris);
}

const glimmo = (r: Rig) => {
  const shell = 0x3c3a8c;
  const soft = 0xf6e7b0;
  const light = 0xffe45c;
  r.ball("body", soft, [0, 0.2, 0.02], [0.11, 0.11, 0.1]);
  r.ball("body", light, [0, 0.19, -0.11], [0.125, 0.115, 0.135], [0, 0, 0], "glow");
  r.ball("body", shell, [0, 0.28, -0.06], [0.14, 0.065, 0.14]);
  r.joint("head", [0, 0.3, 0.06]);
  r.ball("head", shell, [0, 0.39, 0.08], [0.14, 0.125, 0.115]);
  r.ball("head", soft, [0, 0.365, 0.125], [0.12, 0.095, 0.085]);
  face(r, 0.395, 0.19, 0.056, 0.042, 0x2a7ad0);
  mouth(r, "head", [0, 0.33, 0.208], 0.022);
  cheeks(r, "head", 0.1, 0.345, 0.172, 0.025);
  for (const sx of sides) {
    const ear = earName(sx);
    r.joint(ear, [sx * 0.05, 0.49, 0.08], "head");
    r.tube(ear, shell, [[sx * 0.05, 0.48, 0.08], [sx * 0.09, 0.58, 0.07], [sx * 0.14, 0.6, 0.1]], [0.013, 0.011, 0.009]);
    r.ball(ear, light, [sx * 0.15, 0.6, 0.11], 0.032, [0, 0, 0], "glow");
    const wing = wingName(sx);
    r.joint(wing, [sx * 0.08, 0.31, -0.05]);
    r.ball(wing, 0xcfefff, [sx * 0.21, 0.35, -0.11], [0.125, 0.012, 0.068], [0, sx * 0.5, sx * 0.45]);
  }
  feet(r, shell, 0.065, 0.03, 0.042);
};

const wollbit = (r: Rig) => {
  const wool = 0xfff4dc;
  const skin = 0xf0c095;
  const spark = 0xffd21f;
  r.ball("body", wool, [0, 0.31, -0.04], [0.17, 0.15, 0.19]);
  const tufts: V3[] = [[0.13, 0.36, 0.02], [-0.13, 0.36, 0.02], [0.12, 0.38, -0.14], [-0.12, 0.38, -0.14], [0, 0.45, -0.06], [0, 0.36, -0.22], [0.14, 0.27, -0.09], [-0.14, 0.27, -0.09], [0, 0.3, 0.11]];
  for (const t of tufts) r.ball("body", wool, t, 0.085);
  r.joint("head", [0, 0.42, 0.14]);
  r.ball("head", skin, [0, 0.475, 0.19], [0.125, 0.115, 0.1]);
  for (const [x, y] of [[0, 0.59], [0.072, 0.565], [-0.072, 0.565]]) r.ball("head", wool, [x, y, 0.16], 0.062);
  face(r, 0.49, 0.28, 0.053, 0.038, 0x8a5a2a);
  r.ball("head", 0xe0707a, [0, 0.44, 0.29], [0.022, 0.016, 0.012]);
  mouth(r, "head", [0, 0.412, 0.284], 0.022);
  cheeks(r, "head", 0.092, 0.435, 0.255, 0.027);
  for (const sx of sides) {
    r.tube("head", spark, [[sx * 0.11, 0.55, 0.16], [sx * 0.2, 0.57, 0.13], [sx * 0.21, 0.48, 0.15], [sx * 0.165, 0.47, 0.2]], [0.032, 0.029, 0.022, 0.012]);
  }
  quadLegs(r, skin, 0x5a3c34, 0.09, 0.07, -0.14, 0.2, 0.042);
  r.joint("tail", [0, 0.33, -0.23]);
  r.ball("tail", spark, [0, 0.39, -0.3], 0.045, [0, 0, 0], "glow");
};

const pingolino = (r: Rig) => {
  const navy = 0x2b5cb8;
  const white = 0xf4fbff;
  const orange = 0xff9d18;
  r.ball("body", navy, [0, 0.22, 0], [0.15, 0.18, 0.13]);
  r.ball("body", white, [0, 0.2, 0.056], [0.122, 0.15, 0.095]);
  r.joint("head", [0, 0.38, 0.02]);
  r.ball("head", navy, [0, 0.47, 0.02], [0.155, 0.14, 0.132]);
  for (const sx of sides) r.ball("head", white, [sx * 0.056, 0.47, 0.105], [0.072, 0.082, 0.05]);
  face(r, 0.487, 0.143, 0.058, 0.038, 0x1f6fd0);
  r.cone("head", orange, [0, 0.43, 0.13], [0, 0.415, 0.24], 0.043, "solid", 14, 0.6);
  cheeks(r, "head", 0.108, 0.422, 0.112, 0.028);
  r.cone("head", 0x8fe0ff, [0, 0.59, 0.02], [0.03, 0.7, -0.03], 0.038);
  for (const sx of sides) {
    const wing = wingName(sx);
    r.joint(wing, [sx * 0.13, 0.3, 0]);
    r.ball(wing, navy, [sx * 0.178, 0.23, 0.01], [0.035, 0.11, 0.062], [0, 0, sx * 0.45]);
  }
  feet(r, orange, 0.072, 0.03, 0.047);
};

const bambu = (r: Rig) => {
  const white = 0xf6f2e6;
  const black = 0x34303e;
  r.ball("body", white, [0, 0.23, -0.02], [0.16, 0.16, 0.14]);
  r.ball("body", black, [0, 0.305, -0.01], [0.158, 0.07, 0.14]);
  r.joint("head", [0, 0.38, 0.02]);
  r.ball("head", white, [0, 0.49, 0.04], [0.178, 0.152, 0.146]);
  for (const sx of sides) {
    r.ball("head", black, [sx * 0.076, 0.492, 0.15], [0.056, 0.068, 0.03], [0, sx * 0.4, sx * 0.5]);
    const ear = earName(sx);
    r.joint(ear, [sx * 0.12, 0.6, 0.02], "head");
    r.ball(ear, black, [sx * 0.132, 0.628, 0.02], [0.064, 0.064, 0.038]);
  }
  face(r, 0.5, 0.172, 0.07, 0.033, 0x5a3a24);
  r.ball("head", black, [0, 0.455, 0.19], [0.023, 0.016, 0.012]);
  mouth(r, "head", [0, 0.428, 0.184], 0.024);
  cheeks(r, "head", 0.132, 0.44, 0.122, 0.028);
  quadLegs(r, black, black, 0.097, 0.08, -0.12, 0.16, 0.054);
  leaf(r, "head", 0x5cbf3a, [0, 0.63, 0.03], [0.14, 0.08, -0.02], 0.045);
  r.joint("tail", [0, 0.2, -0.17]);
  r.ball("tail", black, [0, 0.22, -0.18], 0.047);
};

const lavling = (r: Rig) => {
  const rock = 0x6e4840;
  const hot = 0xff8a1f;
  r.rock("body", rock, [0, 0.2, 0], [0.17, 0.15, 0.16], 3.1, 2, 0.14);
  for (const [x, y, z] of [[0.1, 0.16, 0.14], [-0.125, 0.25, 0.09], [0.02, 0.1, 0.16], [-0.08, 0.13, -0.15], [0.14, 0.24, -0.08]]) {
    r.ball("body", hot, [x, y, z], [0.04, 0.016, 0.022], [0, 0, x * 4], "glow");
  }
  r.joint("head", [0, 0.3, 0.02]);
  r.ball("head", 0x9a6250, [0, 0.335, 0.05], [0.135, 0.105, 0.118]);
  face(r, 0.35, 0.158, 0.056, 0.04, 0xd0481c);
  mouth(r, "head", [0, 0.292, 0.168], 0.026);
  cheeks(r, "head", 0.097, 0.302, 0.135, 0.025);
  flame(r, "head", [0, 0.41, 0.01], 0.115);
  for (const sx of sides) {
    const arm = armName(sx);
    r.joint(arm, [sx * 0.15, 0.22, 0.03]);
    r.limb(arm, rock, [sx * 0.15, 0.22, 0.03], [sx * 0.25, 0.17, 0.08], 0.036, 0.048);
  }
  feet(r, 0x4a2e30, 0.082, 0.02, 0.052);
};

const tintling = (r: Rig) => {
  const pink = 0xe4548e;
  const light = 0xffc2d6;
  r.ball("body", light, [0, 0.19, 0], [0.105, 0.065, 0.105]);
  r.joint("head", [0, 0.22, 0]);
  r.ball("head", pink, [0, 0.36, -0.02], [0.17, 0.175, 0.158]);
  r.ball("head", light, [0.065, 0.49, 0.025], [0.042, 0.025, 0.03]);
  face(r, 0.335, 0.132, 0.063, 0.046, 0x6a2ad0);
  mouth(r, "head", [0, 0.265, 0.138], 0.024);
  cheeks(r, "head", 0.115, 0.28, 0.096, 0.028);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const x = Math.sin(a);
    const z = Math.cos(a);
    r.joint(`tent${i}`, [x * 0.09, 0.2, z * 0.09]);
    r.tube(`tent${i}`, pink, [[x * 0.08, 0.22, z * 0.08], [x * 0.18, 0.08, z * 0.18], [x * 0.27, 0.035, z * 0.27], [x * 0.31, 0.095, z * 0.31]], [0.056, 0.043, 0.028, 0.015]);
  }
};

const flatti = (r: Rig) => {
  const purple = 0x6c4bb8;
  const membrane = 0x9e70e6;
  r.ball("body", purple, [0, 0.38, 0], [0.11, 0.12, 0.1]);
  r.ball("body", 0xdcc8ff, [0, 0.36, 0.056], [0.072, 0.086, 0.06]);
  r.joint("head", [0, 0.48, 0.01]);
  r.ball("head", purple, [0, 0.555, 0.02], [0.14, 0.122, 0.118]);
  face(r, 0.568, 0.128, 0.056, 0.043, 0xf0a020);
  mouth(r, "head", [0, 0.5, 0.134], 0.025);
  cheeks(r, "head", 0.102, 0.52, 0.1, 0.022);
  for (const sx of sides) {
    r.cone("head", WHITE, [sx * 0.018, 0.497, 0.134], [sx * 0.018, 0.468, 0.14], 0.009);
    const ear = earName(sx);
    r.joint(ear, [sx * 0.08, 0.64, 0], "head");
    r.cone(ear, purple, [sx * 0.08, 0.63, 0], [sx * 0.2, 0.84, -0.02], 0.072, "solid", 12, 0.45);
    r.cone(ear, 0xffa9cf, [sx * 0.09, 0.64, 0.022], [sx * 0.175, 0.785, 0.008], 0.036, "solid", 8, 0.3);
    const wing = wingName(sx);
    r.joint(wing, [sx * 0.09, 0.42, -0.02]);
    r.tube(wing, purple, [[sx * 0.09, 0.42, -0.02], [sx * 0.25, 0.54, -0.05], [sx * 0.43, 0.48, -0.07]], [0.022, 0.018, 0.009]);
    for (const [x, w] of [[0.18, 0.088], [0.28, 0.078], [0.37, 0.055]]) r.ball(wing, membrane, [sx * x, 0.44, -0.055], [w, 0.072, 0.01], [0, 0, sx * 0.22]);
    r.ball("body", purple, [sx * 0.045, 0.262, 0.02], [0.022, 0.03, 0.03]);
  }
};

const kristelli = (r: Rig) => {
  const skin = 0xb2e6c6;
  const gem = 0x74e4ff;
  r.tube("body", skin, [[0, 0.07, -0.22], [0, 0.07, -0.05], [0, 0.09, 0.12], [0, 0.2, 0.17]], [0.03, 0.075, 0.082, 0.076]);
  r.ball("body", 0x8a74cc, [0, 0.25, -0.07], [0.132, 0.162, 0.152]);
  r.ball("body", 0xb09ae6, [0, 0.265, -0.07], [0.14, 0.1, 0.1]);
  for (const [x, y, z, h] of [[0, 0.38, -0.08, 0.17], [0.08, 0.33, -0.13, 0.12], [-0.088, 0.32, -0.05, 0.13], [0.02, 0.3, -0.2, 0.09]]) {
    r.cone("body", gem, [x, y, z], [x * 1.9, y + h, z - 0.012], 0.042, "shine", 6);
  }
  r.joint("head", [0, 0.22, 0.15]);
  r.ball("head", skin, [0, 0.272, 0.17], [0.102, 0.092, 0.092]);
  r.joint("eyes", [0, 0.425, 0.2], "head");
  for (const sx of sides) {
    r.tube("head", skin, [[sx * 0.045, 0.32, 0.18], [sx * 0.072, 0.41, 0.19]], [0.022, 0.018]);
    r.eye("eyes", [sx * 0.074, 0.43, 0.2], 0.041, sx * 0.25, 0x2a9a8a);
  }
  mouth(r, "head", [0, 0.25, 0.262], 0.022);
  cheeks(r, "head", 0.07, 0.266, 0.242, 0.02);
};

const summsi = (r: Rig) => {
  const yellow = 0xffc414;
  const dark = 0x3a2a30;
  r.ball("body", yellow, [0, 0.36, -0.04], [0.14, 0.132, 0.17]);
  r.ball("body", dark, [0, 0.36, -0.04], [0.146, 0.137, 0.036]);
  r.ball("body", dark, [0, 0.36, -0.132], [0.123, 0.116, 0.03]);
  r.cone("body", dark, [0, 0.34, -0.2], [0, 0.32, -0.29], 0.032);
  r.joint("head", [0, 0.44, 0.08]);
  r.ball("head", yellow, [0, 0.475, 0.13], [0.128, 0.118, 0.108]);
  face(r, 0.49, 0.228, 0.053, 0.041, 0x3a8a2a);
  mouth(r, "head", [0, 0.428, 0.235], 0.022);
  cheeks(r, "head", 0.092, 0.44, 0.2, 0.024);
  // A blossom it carries on its head.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    r.ball("head", 0xff6fa8, [-0.06 + Math.cos(a) * 0.03, 0.592, 0.1 + Math.sin(a) * 0.03], [0.024, 0.011, 0.024]);
  }
  r.ball("head", 0xfff08a, [-0.06, 0.6, 0.1], 0.017);
  for (const sx of sides) {
    const ear = earName(sx);
    r.joint(ear, [sx * 0.05, 0.57, 0.13], "head");
    r.tube(ear, dark, [[sx * 0.05, 0.57, 0.14], [sx * 0.085, 0.65, 0.15], [sx * 0.125, 0.665, 0.19]], [0.012, 0.009, 0.008]);
    r.ball(ear, dark, [sx * 0.13, 0.667, 0.195], 0.023);
    const wing = wingName(sx);
    r.joint(wing, [sx * 0.07, 0.46, -0.04]);
    r.ball(wing, 0xdff6ff, [sx * 0.2, 0.545, -0.07], [0.115, 0.012, 0.072], [0, sx * 0.4, sx * 0.55]);
    r.ball("body", dark, [sx * 0.062, 0.232, 0.03], [0.026, 0.042, 0.026]);
  }
};

const wuehli = (r: Rig) => {
  const fur = 0x8c5a42;
  const belly = 0xdcae86;
  r.ball("body", 0xa07a4e, [0, 0.035, 0], [0.245, 0.055, 0.225]);
  r.ball("body", fur, [0, 0.2, 0], [0.15, 0.18, 0.135]);
  r.ball("body", belly, [0, 0.17, 0.066], [0.1, 0.12, 0.085]);
  r.joint("head", [0, 0.32, 0.02]);
  r.ball("head", fur, [0, 0.385, 0.03], [0.135, 0.112, 0.122]);
  r.ball("head", belly, [0, 0.355, 0.12], [0.072, 0.052, 0.056]);
  r.ball("head", 0xff7f9a, [0, 0.376, 0.178], [0.044, 0.034, 0.03]);
  face(r, 0.43, 0.13, 0.056, 0.03, 0x4a2a16);
  mouth(r, "head", [0, 0.318, 0.162], 0.02);
  cheeks(r, "head", 0.097, 0.36, 0.106, 0.024);
  for (const [x, h] of [[0, 0.095], [0.045, 0.068], [-0.045, 0.068]]) r.cone("head", fur, [x, 0.475, 0.03], [x * 1.8, 0.475 + h, 0], 0.026);
  for (const sx of sides) {
    const arm = armName(sx);
    r.joint(arm, [sx * 0.13, 0.22, 0.04]);
    r.limb(arm, fur, [sx * 0.13, 0.22, 0.04], [sx * 0.2, 0.13, 0.12], 0.046, 0.041);
    for (const t of [-1, 0, 1]) r.cone(arm, 0xfff1d6, [sx * 0.2 + t * 0.028, 0.125, 0.14], [sx * 0.21 + t * 0.036, 0.08, 0.205], 0.013);
  }
};

const lichtel = (r: Rig) => {
  const wax = 0xf2eaff;
  const shade = 0xb39be8;
  r.tube("body", wax, [[0, 0.15, 0], [0, 0.3, 0], [0, 0.42, 0]], [0.05, 0.12, 0.11]);
  r.tube("body", shade, [[0, 0.17, 0], [0.02, 0.09, -0.06], [0.08, 0.06, -0.12]], [0.05, 0.03, 0.008]);
  r.joint("head", [0, 0.42, 0]);
  r.ball("head", wax, [0, 0.475, 0], [0.128, 0.112, 0.118]);
  for (const [x, y] of [[0.082, 0.44], [-0.092, 0.46], [0.03, 0.39]]) r.ball("head", wax, [x, y, 0.08], [0.022, 0.046, 0.02]);
  face(r, 0.485, 0.108, 0.053, 0.043, 0x8a3ad8);
  mouth(r, "head", [0, 0.43, 0.118], 0.02);
  cheeks(r, "head", 0.092, 0.442, 0.086, 0.023);
  r.tube("head", BLACK, [[0, 0.575, 0], [0.006, 0.625, 0]], [0.01, 0.008]);
  r.ball("head", 0x8a52ff, [0, 0.665, 0], [0.052, 0.068, 0.052], [0, 0, 0], "glow");
  r.cone("head", 0x6a36e8, [0, 0.69, 0], [0.025, 0.81, -0.02], 0.042, "glow", 8);
  r.ball("head", 0xe2d0ff, [0, 0.655, 0.014], [0.027, 0.038, 0.03], [0, 0, 0], "glow");
  for (const sx of sides) {
    const arm = armName(sx);
    r.joint(arm, [sx * 0.11, 0.3, 0.02]);
    r.tube(arm, shade, [[sx * 0.11, 0.3, 0.02], [sx * 0.2, 0.3, 0.06], [sx * 0.245, 0.365, 0.08]], [0.033, 0.025, 0.019]);
  }
};

const krokli = (r: Rig) => {
  const green = 0x38b058;
  const belly = 0xf5e79a;
  const ridge = 0x1f7238;
  r.ball("body", green, [0, 0.17, -0.04], [0.132, 0.112, 0.19]);
  r.ball("body", belly, [0, 0.142, 0], [0.102, 0.082, 0.152]);
  r.joint("head", [0, 0.24, 0.1]);
  r.ball("head", green, [0, 0.315, 0.14], [0.132, 0.112, 0.112]);
  r.tube("head", green, [[0, 0.285, 0.18], [0, 0.272, 0.33]], [0.072, 0.05]);
  r.tube("head", belly, [[0, 0.238, 0.18], [0, 0.232, 0.31]], [0.046, 0.031]);
  for (const sx of sides) {
    r.ball("head", ridge, [sx * 0.022, 0.318, 0.365], 0.013);
    for (const z of [0.24, 0.29]) r.cone("head", WHITE, [sx * 0.046, 0.26, z], [sx * 0.05, 0.226, z + 0.005], 0.01);
    r.ball("head", green, [sx * 0.072, 0.402, 0.13], 0.052);
  }
  r.joint("eyes", [0, 0.42, 0.17], "head");
  for (const sx of sides) r.eye("eyes", [sx * 0.072, 0.418, 0.168], 0.037, sx * 0.3, 0xd0a020);
  cheeks(r, "head", 0.112, 0.292, 0.18, 0.022);
  for (let i = 0; i < 5; i++) r.cone("body", ridge, [0, 0.262 - i * 0.01, 0.06 - i * 0.065], [0, 0.338 - i * 0.014, 0.04 - i * 0.065], 0.03, "solid", 8, 0.5);
  quadLegs(r, green, belly, 0.1, 0.06, -0.15, 0.13, 0.038);
  r.joint("tail", [0, 0.17, -0.22]);
  r.tube("tail", green, [[0, 0.17, -0.2], [0, 0.12, -0.34], [0.05, 0.09, -0.46], [0.12, 0.13, -0.52]], [0.072, 0.049, 0.029, 0.01]);
};

export const MORE_BUILDERS: Record<string, (r: Rig) => void> = {
  glimmo,
  wollbit,
  pingolino,
  bambu,
  lavling,
  tintling,
  flatti,
  kristelli,
  summsi,
  wuehli,
  lichtel,
  krokli,
};
