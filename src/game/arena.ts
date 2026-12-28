/** Sucht eine trockene, halbwegs ebene Kampffläche (Trainer 0 m, Partner 1,8 m, Gegner 6,2 m). */
export function findArena(x: number, z: number, angle: number, ground: (x: number, z: number) => number) {
  const fits = (px: number, pz: number, a: number) => {
    const heights = [0, 1.8, 4, 6.2].map((d) => ground(px + Math.sin(a) * d, pz + Math.cos(a) * d));
    return Math.min(...heights) > 0.35 && Math.max(...heights) - Math.min(...heights) < 2.2;
  };
  for (let radius = 0; radius <= 70; radius += 2)
    for (let i = 0; i < (radius ? 12 : 1); i++) {
      const px = x + Math.sin((i / 12) * Math.PI * 2) * radius;
      const pz = z + Math.cos((i / 12) * Math.PI * 2) * radius;
      for (let k = 0; k < 12; k++) {
        const a = angle + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 6);
        if (fits(px, pz, a)) return { x: px, z: pz, angle: a };
      }
    }
  return { x, z, angle };
}
