// Builds the newer Pokemuns from a short body description (plan, colours, ears, horns, tail, wings, extras).
import { FORMS, type Form } from "../data/species-more";
import { cheeks, mouth, sides } from "./models";
import type { Rig, V3 } from "./rig";

const DARK = 0x24182a;
const HORN = 0xfff1cf;
const CRYSTAL = 0x9ff0ff;

const side = (base: string, sx: number) => base + (sx < 0 ? "L" : "R");

function face(r: Rig, y: number, z: number, x: number, size: number, iris: number) {
  r.joint("eyes", [0, y, z], "head");
  for (const sx of sides) r.eye("eyes", [sx * x, y, z], size, sx * 0.28, iris);
}

/** Ears, horns and crest on top of a head centred at c with radius s. */
function headgear(r: Rig, f: Form, c: V3, s: number) {
  const [main, belly, accent] = f.colors;
  const [x0, y0, z0] = c;
  for (const sx of sides) {
    const ear = side("ear", sx);
    r.joint(ear, [x0 + sx * s * 0.6, y0 + s * 0.65, z0], "head");
    const root: V3 = [x0 + sx * s * 0.62, y0 + s * 0.55, z0 - s * 0.05];
    if (f.ears === "point") {
      r.cone(ear, main, root, [x0 + sx * s * 1.15, y0 + s * 1.75, z0 - s * 0.15], s * 0.42, "solid", 14, 0.6);
      r.cone(ear, accent, [root[0], root[1] + s * 0.1, root[2] + s * 0.12], [x0 + sx * s * 1.02, y0 + s * 1.4, z0], s * 0.22, "solid", 10, 0.5);
    } else if (f.ears === "round") {
      r.ball(ear, main, [x0 + sx * s * 0.82, y0 + s * 0.85, z0 - s * 0.1], [s * 0.42, s * 0.42, s * 0.18]);
      r.ball(ear, accent, [x0 + sx * s * 0.82, y0 + s * 0.85, z0 + s * 0.06], [s * 0.24, s * 0.24, s * 0.08]);
    } else if (f.ears === "long") {
      const mid: V3 = [x0 + sx * s * 0.95, y0 + s * 1.65, z0 - s * 0.2];
      const tip: V3 = [x0 + sx * s * 1.35, y0 + s * 2.35, z0 - s * 0.45];
      r.tube(ear, main, [root, mid, tip], [s * 0.24, s * 0.3, s * 0.1]);
      r.ball(ear, accent, tip, s * 0.17);
    } else if (f.ears === "fin") {
      r.ball(ear, accent, [x0 + sx * s * 1.12, y0 + s * 0.15, z0 - s * 0.1], [s * 0.5, s * 0.3, s * 0.07], [0, sx * 0.4, sx * 0.6]);
    } else if (f.ears === "leaf") {
      r.ball(ear, accent, [x0 + sx * s * 0.75, y0 + s * 1.25, z0], [s * 0.62, s * 0.1, s * 0.3], [0, 0, sx * 0.7]);
    } else if (f.ears === "antenna") {
      const tip: V3 = [x0 + sx * s * 1.0, y0 + s * 1.9, z0 + s * 0.2];
      r.tube(ear, DARK, [root, [x0 + sx * s * 0.7, y0 + s * 1.5, z0], tip], [s * 0.07, s * 0.06, s * 0.05]);
      r.ball(ear, accent, tip, s * 0.18, [0, 0, 0], "glow");
    }
  }
  if (f.horns === "one") r.cone("head", HORN, [x0, y0 + s * 0.8, z0 + s * 0.3], [x0, y0 + s * 1.85, z0 + s * 0.55], s * 0.22);
  if (f.horns === "two") {
    for (const sx of sides) r.tube("head", HORN, [[x0 + sx * s * 0.35, y0 + s * 0.8, z0], [x0 + sx * s * 0.62, y0 + s * 1.35, z0 - s * 0.1], [x0 + sx * s * 0.5, y0 + s * 1.75, z0 + s * 0.15]], [s * 0.2, s * 0.13, s * 0.03]);
  }
  if (f.horns === "antlers") {
    for (const sx of sides) {
      const a: V3 = [x0 + sx * s * 0.3, y0 + s * 0.8, z0 - s * 0.1];
      const b: V3 = [x0 + sx * s * 0.9, y0 + s * 1.7, z0 - s * 0.25];
      r.tube("head", HORN, [a, b, [x0 + sx * s * 1.55, y0 + s * 2.1, z0 - s * 0.2]], [s * 0.15, s * 0.11, s * 0.04]);
      r.tube("head", HORN, [b, [x0 + sx * s * 0.75, y0 + s * 2.35, z0 - s * 0.2]], [s * 0.09, s * 0.03]);
      r.tube("head", HORN, [[x0 + sx * s * 0.62, y0 + s * 1.3, z0 - s * 0.18], [x0 + sx * s * 0.5, y0 + s * 1.65, z0 + s * 0.25]], [s * 0.08, s * 0.03]);
    }
  }
  if (f.horns === "crown") {
    for (let i = -2; i <= 2; i++) {
      r.cone("head", i % 2 ? accent : belly, [x0 + i * s * 0.3, y0 + s * 0.82, z0], [x0 + i * s * 0.48, y0 + s * (1.75 - Math.abs(i) * 0.14), z0 - s * 0.1], s * 0.16, "solid", 8);
    }
  }
  if (f.horns === "crystal") {
    for (const [dx, h, w] of [[0, 1.05, 0.26], [0.45, 0.65, 0.17], [-0.45, 0.65, 0.17]]) {
      r.cone("head", CRYSTAL, [x0 + dx * s, y0 + s * 0.75, z0], [x0 + dx * s * 1.5, y0 + s * (0.75 + h), z0 - s * 0.1], s * w, "shine", 5);
    }
  }
}

function tail(r: Rig, f: Form, at: V3, s: number) {
  const [main, belly, accent] = f.colors;
  if (f.tail === "none" || f.tail === "-") return;
  const [x, y, z] = at;
  r.joint("tail", at);
  if (f.tail === "fluffy") {
    r.tube("tail", main, [at, [x, y + s * 0.7, z - s * 0.9], [x, y + s * 1.6, z - s * 1.0]], [s * 0.22, s * 0.52, s * 0.34]);
    r.ball("tail", belly, [x, y + s * 1.75, z - s * 0.98], s * 0.36);
  } else if (f.tail === "long") {
    r.tube("tail", main, [at, [x, y + s * 0.2, z - s * 1.1], [x + s * 0.5, y + s * 0.9, z - s * 1.6]], [s * 0.24, s * 0.16, s * 0.07]);
    r.ball("tail", accent, [x + s * 0.5, y + s * 0.95, z - s * 1.62], s * 0.17);
  } else if (f.tail === "flame") {
    r.tube("tail", main, [at, [x, y + s * 0.4, z - s * 0.9], [x, y + s * 1.0, z - s * 1.25]], [s * 0.24, s * 0.17, s * 0.1]);
    r.cone("tail", 0xff6a1a, [x, y + s * 0.95, z - s * 1.25], [x, y + s * 2.1, z - s * 1.35], s * 0.36, "glow", 12);
    r.cone("tail", 0xffd83a, [x, y + s * 1.05, z - s * 1.18], [x, y + s * 1.7, z - s * 1.2], s * 0.22, "glow", 10);
  } else if (f.tail === "leaf") {
    r.tube("tail", main, [at, [x, y + s * 0.6, z - s * 0.8]], [s * 0.14, s * 0.08]);
    r.ball("tail", accent, [x, y + s * 1.05, z - s * 1.05], [s * 0.16, s * 0.75, s * 0.42], [-0.6, 0, 0]);
  } else if (f.tail === "fin") {
    r.tube("tail", main, [at, [x, y, z - s * 0.9]], [s * 0.34, s * 0.14]);
    for (const sy of sides) r.ball("tail", accent, [x, y + sy * s * 0.36, z - s * 1.18], [s * 0.07, s * 0.46, s * 0.3], [sy * 0.7, 0, 0]);
  } else if (f.tail === "bolt") {
    const pts: V3[] = [at, [x, y + s * 0.8, z - s * 0.55], [x, y + s * 0.65, z - s * 1.05], [x, y + s * 1.75, z - s * 1.35]];
    for (let i = 0; i < 3; i++) r.limb("tail", i === 2 ? 0xfff27a : accent, pts[i], pts[i + 1], s * (0.12 + i * 0.07), s * (0.12 + i * 0.04));
  } else if (f.tail === "curl") {
    r.tube("tail", main, [at, [x, y + s * 0.3, z - s * 0.7], [x, y + s * 0.85, z - s * 0.6], [x, y + s * 0.6, z - s * 0.25]], [s * 0.22, s * 0.17, s * 0.13, s * 0.08]);
  }
}

function wings(r: Rig, f: Form, at: V3, s: number) {
  const [main, belly, accent] = f.colors;
  if (f.wings === "none" || f.wings === "-") return;
  for (const sx of sides) {
    const wing = side("wing", sx);
    const root: V3 = [at[0] + sx * s * 0.55, at[1], at[2]];
    r.joint(wing, root);
    if (f.wings === "feather") {
      for (let i = 0; i < 4; i++) {
        r.ball(wing, i < 2 ? main : i === 2 ? accent : belly, [root[0] + sx * s * (0.55 + i * 0.32), root[1] + s * (0.3 - i * 0.17), root[2] - s * 0.12 * i], [s * (0.72 - i * 0.07), s * 0.09, s * 0.3], [0, sx * 0.35, sx * (0.55 - i * 0.12)]);
      }
    } else if (f.wings === "bat") {
      const tip: V3 = [root[0] + sx * s * 1.7, root[1] + s * 0.95, root[2] - s * 0.3];
      r.tube(wing, DARK, [root, [root[0] + sx * s * 0.8, root[1] + s * 0.85, root[2] - s * 0.15], tip], [s * 0.1, s * 0.08, s * 0.03]);
      for (let i = 0; i < 3; i++) r.cone(wing, accent, [root[0] + sx * s * (0.35 + i * 0.42), root[1] + s * (0.5 + i * 0.16), root[2] - s * 0.15], [root[0] + sx * s * (0.65 + i * 0.5), root[1] - s * (0.45 - i * 0.12), root[2] - s * 0.3], s * 0.34, "solid", 3, 0.16);
    } else if (f.wings === "bug") {
      r.ball(wing, 0xd8f4ff, [root[0] + sx * s * 0.85, root[1] + s * 0.4, root[2] - s * 0.2], [s * 0.9, s * 0.05, s * 0.38], [0, sx * 0.45, sx * 0.4], "shine");
      r.ball(wing, belly, [root[0] + sx * s * 0.62, root[1] + s * 0.05, root[2] - s * 0.55], [s * 0.6, s * 0.05, s * 0.26], [0, sx * 0.9, sx * 0.2], "shine");
    } else if (f.wings === "crystal") {
      for (let i = 0; i < 3; i++) r.cone(wing, i === 1 ? accent : CRYSTAL, root, [root[0] + sx * s * (1.9 - i * 0.35), root[1] + s * (1.15 - i * 0.65), root[2] - s * (0.2 + i * 0.25)], s * 0.22, "shine", 5, 0.4);
    }
  }
}

/** Patterns and decorations on a body centred at c with radii rad. */
function extras(r: Rig, f: Form, c: V3, rad: V3, headAt: V3, hs: number) {
  const [, belly, accent] = f.colors;
  const [x, y, z] = c;
  const [rx, ry, rz] = rad;
  for (const extra of f.extras) {
    if (extra === "stripes") {
      for (let i = -1; i <= 1; i++) r.ball("body", accent, [x, y + ry * 0.62, z + i * rz * 0.48], [rx * 0.86, ry * 0.46, rz * 0.11]);
    } else if (extra === "spots") {
      for (const [a, b, d] of [[0.8, 0.45, 0.1], [-0.72, 0.5, -0.4], [0.2, 0.93, -0.25], [-0.35, 0.82, 0.4], [0.55, 0.68, -0.6]]) r.ball("body", accent, [x + a * rx, y + b * ry, z + d * rz], Math.min(rx, ry) * 0.22);
    } else if (extra === "spikes") {
      for (let i = 0; i < 5; i++) {
        const t = i / 4 - 0.5;
        for (const sx of [-0.45, 0, 0.45]) {
          const base: V3 = [x + sx * rx, y + ry * (sx ? 0.68 : 0.86), z + t * rz * 1.5 - rz * 0.15];
          r.cone("body", accent, base, [base[0] + sx * rx * 0.55, base[1] + ry * (sx ? 0.5 : 0.75), base[2] - rz * 0.3], rx * 0.18, "solid", 7);
        }
      }
    } else if (extra === "mane") {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const base: V3 = [headAt[0] + Math.cos(a) * hs * 0.78, headAt[1] + Math.sin(a) * hs * 0.78, headAt[2] - hs * 0.4];
        r.cone("head", i % 2 ? belly : accent, base, [headAt[0] + Math.cos(a) * hs * 1.55, headAt[1] + Math.sin(a) * hs * 1.5, headAt[2] - hs * 0.75], hs * 0.3, "solid", 8);
      }
    } else if (extra === "glow") {
      for (const [a, b, d] of [[1.05, 0.15, 0.3], [-1.05, 0.15, 0.3], [0.75, -0.1, -0.75], [-0.75, -0.1, -0.75], [0, 1.08, -0.35]]) r.ball("body", accent, [x + a * rx, y + b * ry, z + d * rz], Math.min(rx, ry) * 0.16, [0, 0, 0], "glow");
    } else if (extra === "mask") {
      for (const sx of sides) r.ball("head", DARK, [headAt[0] + sx * hs * 0.4, headAt[1] + hs * 0.08, headAt[2] + hs * 0.74], [hs * 0.4, hs * 0.34, hs * 0.2], [0, sx * 0.4, sx * 0.3]);
    } else if (extra === "scarf") {
      r.tube("body", accent, [[headAt[0] - hs * 0.85, headAt[1] - hs * 0.82, headAt[2]], [headAt[0], headAt[1] - hs * 0.98, headAt[2] + hs * 0.75], [headAt[0] + hs * 0.85, headAt[1] - hs * 0.82, headAt[2]]], [hs * 0.17, hs * 0.2, hs * 0.17]);
      r.tube("body", accent, [[headAt[0] + hs * 0.35, headAt[1] - hs, headAt[2] + hs * 0.7], [headAt[0] + hs * 0.6, headAt[1] - hs * 1.6, headAt[2] + hs * 0.85]], [hs * 0.16, hs * 0.1]);
    }
  }
}

function head(r: Rig, f: Form, c: V3, s: number, snout = true) {
  const [main, belly, accent] = f.colors;
  r.joint("head", [c[0], c[1] - s * 0.7, c[2]]);
  r.ball("head", main, c, [s, s * 0.92, s * 0.9]);
  if (snout) {
    r.ball("head", belly, [c[0], c[1] - s * 0.28, c[2] + s * 0.62], [s * 0.55, s * 0.4, s * 0.42]);
    r.ball("head", DARK, [c[0], c[1] - s * 0.12, c[2] + s * 1.03], s * 0.1);
  }
  face(r, c[1] + s * 0.14, c[2] + s * 0.76, s * 0.42, s * 0.27, accent);
  mouth(r, "head", [c[0], c[1] - s * 0.38, c[2] + s * (snout ? 1.0 : 0.88)], s * 0.18);
  cheeks(r, "head", s * 0.68, c[1] - s * 0.22, c[2] + s * 0.64, s * 0.17);
  headgear(r, f, c, s);
}

const PLANS: Record<string, (r: Rig, f: Form) => void> = {
  quad(r, f) {
    const [main, belly, accent] = f.colors;
    r.ball("body", main, [0, 0.26, -0.04], [0.14, 0.135, 0.21]);
    r.ball("body", belly, [0, 0.22, 0.0], [0.115, 0.1, 0.17]);
    for (const [name, sx, z] of [["legFL", -1, 0.1], ["legFR", 1, 0.1], ["legBL", -1, -0.17], ["legBR", 1, -0.17]] as const) {
      r.joint(name, [sx * 0.09, 0.22, z]);
      r.limb(name, main, [sx * 0.09, 0.23, z], [sx * 0.105, 0.05, z + 0.01], 0.056, 0.044);
      r.ball(name, belly, [sx * 0.105, 0.035, z + 0.03], [0.05, 0.035, 0.065]);
    }
    const headAt: V3 = [0, 0.45, 0.17];
    head(r, f, headAt, 0.135);
    tail(r, f, [0, 0.31, -0.22], 0.12);
    wings(r, f, [0, 0.36, -0.05], 0.15);
    extras(r, f, [0, 0.27, -0.05], [0.14, 0.135, 0.21], headAt, 0.135);
    void accent;
  },

  biped(r, f) {
    const [main, belly] = f.colors;
    r.ball("body", main, [0, 0.29, -0.02], [0.155, 0.19, 0.14]);
    r.ball("body", belly, [0, 0.27, 0.06], [0.11, 0.14, 0.09]);
    for (const sx of sides) {
      const leg = side("leg", sx);
      r.joint(leg, [sx * 0.08, 0.14, 0]);
      r.limb(leg, main, [sx * 0.08, 0.16, 0], [sx * 0.095, 0.05, 0.02], 0.06, 0.05);
      r.ball(leg, belly, [sx * 0.1, 0.035, 0.06], [0.06, 0.038, 0.09]);
      const arm = side("arm", sx);
      r.joint(arm, [sx * 0.13, 0.36, 0]);
      r.limb(arm, main, [sx * 0.13, 0.37, 0], [sx * 0.23, 0.23, 0.06], 0.05, 0.038);
      r.ball(arm, belly, [sx * 0.235, 0.22, 0.07], 0.045);
    }
    const headAt: V3 = [0, 0.57, 0.02];
    head(r, f, headAt, 0.15);
    tail(r, f, [0, 0.22, -0.14], 0.12);
    wings(r, f, [0, 0.4, -0.1], 0.15);
    extras(r, f, [0, 0.29, -0.02], [0.155, 0.19, 0.14], headAt, 0.15);
  },

  bird(r, f) {
    const [main, belly, accent] = f.colors;
    r.ball("body", main, [0, 0.29, -0.03], [0.15, 0.15, 0.17]);
    r.ball("body", belly, [0, 0.26, 0.04], [0.12, 0.12, 0.12]);
    for (const sx of sides) {
      const leg = side("leg", sx);
      r.joint(leg, [sx * 0.065, 0.15, 0]);
      r.limb(leg, 0xf2a52e, [sx * 0.065, 0.16, 0], [sx * 0.07, 0.02, 0.01], 0.022, 0.016);
      for (const t of [-1, 0, 1]) r.limb(leg, 0xf2a52e, [sx * 0.07, 0.02, 0.01], [sx * 0.07 + t * 0.035, 0.012, 0.085], 0.014, 0.008);
    }
    const headAt: V3 = [0, 0.49, 0.07];
    r.joint("head", [0, 0.4, 0.05]);
    r.ball("head", main, headAt, [0.115, 0.11, 0.105]);
    r.cone("head", 0xffb02a, [0, 0.47, 0.155], [0, 0.445, 0.27], 0.045, "solid", 10, 0.7);
    face(r, 0.505, 0.15, 0.055, 0.035, accent);
    headgear(r, f, headAt, 0.11);
    wings(r, f, [0, 0.33, -0.04], 0.16);
    if (f.tail !== "-") tail(r, f, [0, 0.27, -0.18], 0.12);
    else for (let i = -1; i <= 1; i++) r.ball("body", i ? main : accent, [i * 0.05, 0.25, -0.22], [0.035, 0.015, 0.11], [0.35, i * 0.35, 0]);
    extras(r, f, [0, 0.29, -0.03], [0.15, 0.15, 0.17], headAt, 0.11);
  },

  blob(r, f) {
    const [main, belly, accent] = f.colors;
    const c: V3 = [0, 0.25, 0];
    r.joint("head", [0, 0.2, 0]);
    r.ball("head", main, c, [0.23, 0.215, 0.21]);
    r.ball("head", belly, [0, 0.18, 0.07], [0.17, 0.12, 0.16]);
    face(r, 0.31, 0.19, 0.08, 0.052, accent);
    mouth(r, "head", [0, 0.22, 0.235], 0.04);
    cheeks(r, "head", 0.145, 0.24, 0.17, 0.035);
    for (const sx of sides) {
      const leg = side("leg", sx);
      r.joint(leg, [sx * 0.11, 0.07, 0.02]);
      r.ball(leg, belly, [sx * 0.12, 0.04, 0.07], [0.07, 0.042, 0.095]);
    }
    headgear(r, f, [0, 0.28, -0.01], 0.17);
    tail(r, f, [0, 0.2, -0.19], 0.13);
    wings(r, f, [0, 0.3, -0.06], 0.17);
    extras(r, f, c, [0.23, 0.215, 0.21], [0, 0.29, 0.03], 0.19);
  },

  serpent(r, f) {
    const [main, belly, accent] = f.colors;
    const coil: V3[] = [];
    const radii: number[] = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const a = t * Math.PI * 2.4 + 2.2;
      const rad = 0.26 - t * 0.14;
      coil.push([Math.cos(a) * rad, 0.075 + t * t * 0.16, Math.sin(a) * rad - 0.05]);
      radii.push(0.035 + t * 0.05);
    }
    coil.push([0, 0.36, -0.03], [0, 0.48, 0.05]);
    radii.push(0.08, 0.07);
    r.tube("body", main, coil, radii);
    r.tube("body", belly, [[0, 0.25, 0.045], [0, 0.36, 0.04], [0, 0.47, 0.11]], [0.055, 0.055, 0.04]);
    const headAt: V3 = [0, 0.55, 0.1];
    head(r, f, headAt, 0.11);
    for (let i = 1; i < 9; i += 2) r.cone("body", accent, [coil[i][0], coil[i][1] + radii[i] * 0.8, coil[i][2]], [coil[i][0], coil[i][1] + radii[i] + 0.09, coil[i][2]], 0.03, "solid", 6, 0.35);
    if (f.tail === "fin") for (const sy of sides) r.ball("body", accent, [coil[0][0], coil[0][1] + sy * 0.04, coil[0][2]], [0.014, 0.075, 0.05], [sy * 0.7, 0, 0]);
    wings(r, f, [0, 0.38, -0.05], 0.14);
    extras(r, f, [0, 0.2, -0.05], [0.17, 0.12, 0.17], headAt, 0.11);
  },

  fish(r, f) {
    const [main, belly, accent] = f.colors;
    const c: V3 = [0, 0.4, 0];
    r.joint("head", [0, 0.4, 0]);
    r.ball("head", main, c, [0.14, 0.165, 0.23]);
    r.ball("head", belly, [0, 0.35, 0.04], [0.12, 0.11, 0.19]);
    face(r, 0.45, 0.185, 0.072, 0.045, accent);
    mouth(r, "head", [0, 0.375, 0.235], 0.03);
    cheeks(r, "head", 0.11, 0.39, 0.15, 0.03);
    for (const sx of sides) {
      const wing = side("wing", sx);
      r.joint(wing, [sx * 0.12, 0.37, 0.02]);
      r.ball(wing, accent, [sx * 0.2, 0.34, -0.01], [0.12, 0.018, 0.065], [0, sx * 0.5, -sx * 0.35]);
    }
    r.cone("head", accent, [0, 0.54, 0.03], [0, 0.69, -0.12], 0.075, "solid", 8, 0.22);
    tail(r, { ...f, tail: "fin" }, [0, 0.4, -0.19], 0.15);
    headgear(r, f, [0, 0.42, 0.04], 0.13);
    if (f.wings !== "-") wings(r, f, [0, 0.46, -0.04], 0.15);
    extras(r, f, c, [0.14, 0.165, 0.23], [0, 0.42, 0.04], 0.14);
  },

  bug(r, f) {
    const [main, belly, accent] = f.colors;
    r.ball("body", main, [0, 0.25, -0.13], [0.13, 0.12, 0.16]);
    r.ball("body", belly, [0, 0.22, -0.13], [0.11, 0.095, 0.14]);
    r.ball("body", accent, [0, 0.27, 0.01], [0.095, 0.09, 0.09]);
    for (const sx of sides) {
      for (const [i, z] of [[0, 0.06], [1, -0.04], [2, -0.14]] as const) {
        const leg = i === 0 ? side("arm", sx) : i === 1 ? side("leg", sx) : "body";
        if (i < 2) r.joint(leg, [sx * 0.07, 0.22, z]);
        r.tube(leg, DARK, [[sx * 0.07, 0.22, z], [sx * 0.2, 0.2, z + 0.02], [sx * 0.22, 0.015, z + 0.06]], [0.022, 0.018, 0.014]);
      }
    }
    const headAt: V3 = [0, 0.35, 0.14];
    head(r, f, headAt, 0.125, false);
    wings(r, f, [0, 0.35, -0.08], 0.17);
    if (f.tail !== "-") tail(r, f, [0, 0.27, -0.27], 0.11);
    extras(r, f, [0, 0.25, -0.13], [0.13, 0.12, 0.16], headAt, 0.125);
  },

  golem(r, f) {
    const [main, belly, accent] = f.colors;
    r.rock("body", main, [0, 0.33, -0.02], [0.2, 0.2, 0.17], 3.1, 1, 0.16);
    r.rock("body", belly, [0, 0.29, 0.1], [0.12, 0.11, 0.08], 8.4, 1, 0.12);
    r.ball("body", accent, [0, 0.31, 0.18], 0.035, [0, 0, 0], "glow");
    for (const sx of sides) {
      const leg = side("leg", sx);
      r.joint(leg, [sx * 0.11, 0.17, 0]);
      r.rock(leg, main, [sx * 0.12, 0.09, 0.02], [0.08, 0.095, 0.095], 5 + sx, 1, 0.14);
      const arm = side("arm", sx);
      r.joint(arm, [sx * 0.19, 0.43, 0]);
      r.limb(arm, belly, [sx * 0.18, 0.42, 0], [sx * 0.29, 0.27, 0.04], 0.052, 0.05);
      r.rock(arm, main, [sx * 0.31, 0.2, 0.06], [0.09, 0.09, 0.09], 11 + sx, 1, 0.2);
    }
    const headAt: V3 = [0, 0.6, 0.05];
    r.joint("head", [0, 0.5, 0.03]);
    r.rock("head", main, headAt, [0.115, 0.095, 0.1], 17, 1, 0.1);
    face(r, 0.61, 0.15, 0.052, 0.035, accent);
    headgear(r, f, headAt, 0.11);
    wings(r, f, [0, 0.45, -0.1], 0.18);
    if (f.tail !== "-") tail(r, f, [0, 0.25, -0.17], 0.13);
    extras(r, f, [0, 0.33, -0.02], [0.2, 0.2, 0.17], headAt, 0.11);
  },

  plant(r, f) {
    const [main, belly, accent] = f.colors;
    r.ball("body", belly, [0, 0.2, 0], [0.14, 0.17, 0.13]);
    for (const sx of sides) {
      const leg = side("leg", sx);
      r.joint(leg, [sx * 0.08, 0.08, 0]);
      r.ball(leg, belly, [sx * 0.09, 0.045, 0.04], [0.065, 0.048, 0.085]);
      const arm = side("arm", sx);
      r.joint(arm, [sx * 0.12, 0.24, 0]);
      r.ball(arm, f.ears === "leaf" ? accent : main, [sx * 0.22, 0.22, 0.02], [0.12, 0.022, 0.065], [0, 0, -sx * 0.5]);
    }
    const headAt: V3 = [0, 0.46, 0.02];
    r.joint("head", [0, 0.34, 0]);
    r.ball("head", belly, headAt, [0.125, 0.12, 0.115]);
    face(r, 0.47, 0.115, 0.055, 0.036, accent);
    mouth(r, "head", [0, 0.415, 0.135], 0.024);
    cheeks(r, "head", 0.085, 0.43, 0.105, 0.022);
    // Cap or flower: a wide crown of petals above the face.
    r.ball("head", main, [0, 0.58, -0.01], [0.19, 0.095, 0.17]);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      r.ball("head", i % 2 ? accent : main, [Math.cos(a) * 0.17, 0.57, Math.sin(a) * 0.14 - 0.03], [0.075, 0.032, 0.06], [0, -a, 0]);
    }
    r.ball("head", accent, [0, 0.665, -0.01], [0.06, 0.04, 0.06]);
    headgear(r, { ...f, ears: "none" }, [0, 0.55, 0], 0.13);
    if (f.tail !== "-") tail(r, f, [0, 0.2, -0.12], 0.12);
    extras(r, f, [0, 0.2, 0], [0.14, 0.17, 0.13], headAt, 0.125);
    if (f.extras.includes("spots")) for (const [x, y, z] of [[0.1, 0.65, 0.07], [-0.11, 0.64, 0.05], [0.02, 0.66, -0.12]]) r.ball("head", belly, [x, y, z], 0.028);
  },

  ghost(r, f) {
    const [main, belly, accent] = f.colors;
    r.tube("body", main, [[0.12, 0.07, -0.16], [0.02, 0.13, -0.08], [0, 0.27, 0], [0, 0.4, 0]], [0.012, 0.07, 0.15, 0.16]);
    for (const sx of sides) {
      const arm = side("arm", sx);
      r.joint(arm, [sx * 0.16, 0.36, 0]);
      r.ball(arm, main, [sx * 0.25, 0.33, 0.04], [0.085, 0.052, 0.052], [0, 0, -sx * 0.5]);
    }
    const headAt: V3 = [0, 0.5, 0.02];
    r.joint("head", [0, 0.4, 0]);
    r.ball("head", main, headAt, [0.19, 0.17, 0.165]);
    r.ball("head", belly, [0, 0.46, 0.08], [0.13, 0.1, 0.1]);
    face(r, 0.52, 0.165, 0.075, 0.048, accent);
    mouth(r, "head", [0, 0.44, 0.185], 0.05);
    headgear(r, f, headAt, 0.16);
    wings(r, f, [0, 0.42, -0.1], 0.17);
    extras(r, f, [0, 0.3, -0.02], [0.15, 0.14, 0.13], headAt, 0.17);
  },

  crab(r, f) {
    const [main, belly, accent] = f.colors;
    r.ball("body", main, [0, 0.2, -0.02], [0.24, 0.12, 0.17]);
    r.ball("body", belly, [0, 0.165, 0.04], [0.19, 0.085, 0.13]);
    for (const sx of sides) {
      for (const z of [0.04, -0.05, -0.13]) r.tube("body", main, [[sx * 0.17, 0.17, z], [sx * 0.3, 0.17, z], [sx * 0.33, 0.012, z + 0.02]], [0.028, 0.022, 0.014]);
      const arm = side("arm", sx);
      r.joint(arm, [sx * 0.18, 0.22, 0.09]);
      r.limb(arm, main, [sx * 0.18, 0.22, 0.09], [sx * 0.28, 0.28, 0.2], 0.038, 0.033);
      r.ball(arm, main, [sx * 0.31, 0.32, 0.23], [0.08, 0.07, 0.065]);
      r.cone(arm, accent, [sx * 0.33, 0.35, 0.26], [sx * 0.29, 0.45, 0.33], 0.035, "solid", 8);
      r.cone(arm, accent, [sx * 0.29, 0.31, 0.28], [sx * 0.24, 0.35, 0.38], 0.028, "solid", 8);
    }
    r.joint("head", [0, 0.24, 0.08]);
    for (const sx of sides) r.limb("head", main, [sx * 0.07, 0.25, 0.1], [sx * 0.08, 0.36, 0.13], 0.03, 0.028);
    face(r, 0.39, 0.14, 0.08, 0.042, accent);
    mouth(r, "head", [0, 0.2, 0.18], 0.035);
    headgear(r, { ...f, ears: "none" }, [0, 0.25, -0.03], 0.15);
    extras(r, f, [0, 0.2, -0.02], [0.24, 0.12, 0.17], [0, 0.3, 0.05], 0.14);
  },
};

export function buildForm(species: string, r: Rig) {
  const form = FORMS[species];
  (PLANS[form.plan] ?? PLANS.blob)(r, form);
}
