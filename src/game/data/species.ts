import type { BiomeId } from "../world/map";

export type PType = "Normal" | "Feuer" | "Wasser" | "Pflanze" | "Elektro" | "Stein" | "Wind" | "Geist";

export const TYPE_COLORS: Record<PType, string> = {
  Normal: "#a8a29e", Feuer: "#f4622c", Wasser: "#2f8ee8", Pflanze: "#4caf50",
  Elektro: "#f5b70a", Stein: "#a2825c", Wind: "#5cc8c0", Geist: "#8b6bd6",
};

/** Angreifer-Typ -> Verteidiger-Typ -> Faktor (nicht genannt = 1) */
export const EFFECTIVENESS: Partial<Record<PType, Partial<Record<PType, number>>>> = {
  Feuer: { Pflanze: 2, Wasser: 0.5, Stein: 0.5, Feuer: 0.5 },
  Wasser: { Feuer: 2, Stein: 2, Pflanze: 0.5, Wasser: 0.5 },
  Pflanze: { Wasser: 2, Stein: 2, Feuer: 0.5, Pflanze: 0.5, Wind: 0.5 },
  Elektro: { Wasser: 2, Wind: 2, Pflanze: 0.5, Stein: 0.5, Elektro: 0.5 },
  Stein: { Feuer: 2, Wind: 2, Elektro: 2, Pflanze: 0.5 },
  Wind: { Pflanze: 2, Stein: 0.5, Elektro: 0.5 },
  Geist: { Geist: 2, Normal: 0.5 },
};

export interface Move { name: string; type: PType; power: number; accuracy: number; level: number }

const m = (name: string, type: PType, power: number, accuracy = 100, level = 1): Move => ({ name, type, power, accuracy, level });

export const MOVES: Record<PType, Move[]> = {
  Normal: [m("Rempler", "Normal", 40)],
  Feuer: [m("Funkenstoß", "Feuer", 45), m("Glutwirbel", "Feuer", 65, 92, 8), m("Sonnenflamme", "Feuer", 90, 85, 16)],
  Wasser: [m("Blubbersalve", "Wasser", 45), m("Wellenschlag", "Wasser", 65, 92, 8), m("Springflut", "Wasser", 90, 85, 16)],
  Pflanze: [m("Blattschnitt", "Pflanze", 45), m("Rankenhieb", "Pflanze", 65, 92, 8), m("Blütensturm", "Pflanze", 90, 85, 16)],
  Elektro: [m("Knisterfunke", "Elektro", 45), m("Blitzsprung", "Elektro", 65, 92, 8), m("Donnerkrone", "Elektro", 90, 85, 16)],
  Stein: [m("Kieselwurf", "Stein", 45), m("Felsrolle", "Stein", 65, 92, 8), m("Bergbeben", "Stein", 90, 85, 16)],
  Wind: [m("Windstoß", "Wind", 45), m("Wirbelschwinge", "Wind", 65, 94, 8), m("Orkanruf", "Wind", 90, 85, 16)],
  Geist: [m("Nebelhauch", "Geist", 45), m("Schattenkuss", "Geist", 65, 94, 8), m("Mondklage", "Geist", 90, 85, 16)],
};

export type Shape = "fox" | "otter" | "frog" | "puff" | "rock" | "bird" | "lizard" | "turtle" | "bunny" | "shell" | "ghost" | "cactus";

export interface Species {
  id: string;
  name: string;
  type: PType;
  shape: Shape;
  main: string;
  belly: string;
  accent: string;
  hp: number;
  atk: number;
  def: number;
  spd: number;
  habitat: BiomeId[];
  /** Fangfaktor 0..1 */
  catchRate: number;
  info: string;
}

const s = (
  id: string, name: string, type: PType, shape: Shape, colors: [string, string, string],
  stats: [number, number, number, number], habitat: BiomeId[], catchRate: number, info: string,
): Species => ({ id, name, type, shape, main: colors[0], belly: colors[1], accent: colors[2], hp: stats[0], atk: stats[1], def: stats[2], spd: stats[3], habitat, catchRate, info });

export const SPECIES: Species[] = [
  s("glimmli", "Glimmli", "Feuer", "fox", ["#ff8a2a", "#fff0cf", "#ff3d1f"], [44, 56, 42, 62], ["meadow", "canyon"], 0.4, "Sein Schweif glimmt heller, wenn es sich freut."),
  s("tropfi", "Tropfi", "Wasser", "otter", ["#3aa8ff", "#e2f6ff", "#1c5fd0"], [50, 48, 52, 46], ["meadow", "coast"], 0.4, "Schläft auf dem Rücken im Fluss."),
  s("sprossi", "Sprossi", "Pflanze", "frog", ["#62cc4a", "#f2ffc4", "#ff77a8"], [52, 46, 54, 40], ["meadow", "forest"], 0.4, "Die Knospe blüht nur bei gutem Wetter."),
  s("wollblitz", "Wollblitz", "Elektro", "puff", ["#ffe14a", "#fff7c2", "#3b3b55"], [48, 52, 46, 50], ["meadow"], 0.55, "Sein Fell lädt sich beim Kuscheln auf."),
  s("flaumi", "Flaumi", "Wind", "bird", ["#8fd8ef", "#ffffff", "#ff9f43"], [40, 46, 40, 70], ["meadow", "coast", "mountain"], 0.65, "Reitet auf warmen Aufwinden."),
  s("moosli", "Moosli", "Pflanze", "bunny", ["#9fc96a", "#eef6d2", "#3f7d3a"], [46, 48, 48, 58], ["forest"], 0.55, "Trägt Moos als Tarnmantel."),
  s("nebulo", "Nebulo", "Geist", "ghost", ["#a993ec", "#efe8ff", "#5a3fb0"], [42, 60, 40, 60], ["forest"], 0.35, "Erscheint, wenn Nebel durch den Wald zieht."),
  s("kiesling", "Kiesling", "Stein", "rock", ["#a99a88", "#d8cbb8", "#59d0c4"], [55, 50, 68, 26], ["mountain", "canyon"], 0.5, "Rollt bergab, um Zeit zu sparen."),
  s("frostpuff", "Frostpuff", "Wind", "puff", ["#eaf8ff", "#ffffff", "#64b8f0"], [54, 46, 56, 44], ["mountain"], 0.4, "Niest kleine Schneeflocken."),
  s("duenix", "Dünix", "Stein", "lizard", ["#e8b25c", "#fff0c8", "#c4562c"], [46, 58, 48, 56], ["desert", "canyon"], 0.5, "Taucht durch den Sand wie durch Wasser."),
  s("kaktino", "Kaktino", "Pflanze", "cactus", ["#3fae62", "#bdf0a8", "#ff5f8f"], [58, 54, 58, 28], ["desert"], 0.5, "Umarmungen sind gut gemeint."),
  s("magmok", "Magmok", "Feuer", "turtle", ["#8a3b32", "#ffc36a", "#ff5a14"], [62, 58, 66, 24], ["volcano"], 0.3, "Sein Panzer ist warm wie ein Ofen."),
  s("muschli", "Muschli", "Wasser", "shell", ["#ff9ec0", "#fff0f5", "#6fd8e8"], [44, 44, 70, 30], ["coast"], 0.65, "Sammelt glänzende Dinge."),
  s("funkel", "Funkelix", "Elektro", "lizard", ["#5a6bff", "#dfe4ff", "#ffe23a"], [50, 66, 48, 72], ["volcano", "mountain"], 0.2, "Extrem selten. Jagt Gewitterwolken."),
];

export const speciesById = (id: string) => SPECIES.find((x) => x.id === id) ?? SPECIES[0];
export const STARTERS = ["glimmli", "tropfi", "sprossi"];
