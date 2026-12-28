/**
 * Original Pocketlings species, types and encounter tables.
 * Names, designs and moves are invented for this project.
 */

export type TypeName = "fire" | "tide" | "leaf" | "stone" | "spark" | "frost" | "gloom";

export const TYPE_LABELS: Record<TypeName, string> = {
  fire: "Feuer",
  tide: "Wasser",
  leaf: "Pflanze",
  stone: "Stein",
  spark: "Elektro",
  frost: "Eis",
  gloom: "Geist",
};

export const TYPE_COLORS: Record<TypeName, string> = {
  fire: "#ff7a2f",
  tide: "#2fa8ff",
  leaf: "#52c25a",
  stone: "#b08a5a",
  spark: "#ffd23f",
  frost: "#7fe3ff",
  gloom: "#9b6bff",
};

export interface Move {
  name: string;
  type: TypeName;
  power: number;
  accuracy: number;
}

export interface SpeciesStats {
  hp: number;
  atk: number;
  def: number;
  spd: number;
}

export interface Species {
  id: string;
  name: string;
  type: TypeName;
  base: SpeciesStats;
  moves: [Move, Move];
  /** Main body colour for the battle sprite. */
  body: string;
  /** Belly and detail colour. */
  accent: string;
  blurb: string;
}

/** Attacker type -> defender type multiplier. Missing pairs are 1x. */
const CHART: Partial<Record<TypeName, Partial<Record<TypeName, number>>>> = {
  fire: { leaf: 2, frost: 2, tide: 0.5, stone: 0.5 },
  tide: { fire: 2, stone: 2, leaf: 0.5, spark: 0.5 },
  leaf: { tide: 2, stone: 2, fire: 0.5, frost: 0.5 },
  stone: { fire: 2, spark: 2, leaf: 0.5, tide: 0.5 },
  spark: { tide: 2, leaf: 0.5, stone: 0.5 },
  frost: { leaf: 2, tide: 0.5, fire: 0.5 },
  gloom: { gloom: 2, frost: 2, stone: 0.5 },
};

export function effectiveness(attack: TypeName, defend: TypeName): number {
  return CHART[attack]?.[defend] ?? 1;
}

export const SPECIES: Record<string, Species> = {
  emberling: {
    id: "emberling",
    name: "Emberling",
    type: "fire",
    base: { hp: 42, atk: 14, def: 10, spd: 12 },
    moves: [
      { name: "Glutpuff", type: "fire", power: 40, accuracy: 0.95 },
      { name: "Flarestorm", type: "fire", power: 70, accuracy: 0.8 },
    ],
    body: "#ff8a3d",
    accent: "#ffd23f",
    blurb: "Ein Flammenküken, das kalte Pfade wärmt.",
  },
  tidefin: {
    id: "tidefin",
    name: "Tidefin",
    type: "tide",
    base: { hp: 44, atk: 12, def: 12, spd: 11 },
    moves: [
      { name: "Splashkick", type: "tide", power: 40, accuracy: 0.95 },
      { name: "Undertow", type: "tide", power: 65, accuracy: 0.85 },
    ],
    body: "#3fb6ff",
    accent: "#d8f4ff",
    blurb: "Ein flinker Fisch, der die Küsten bewacht.",
  },
  sprig: {
    id: "sprig",
    name: "Sprig",
    type: "leaf",
    base: { hp: 40, atk: 12, def: 12, spd: 13 },
    moves: [
      { name: "Leafslap", type: "leaf", power: 40, accuracy: 0.95 },
      { name: "Thornspin", type: "leaf", power: 65, accuracy: 0.85 },
    ],
    body: "#5fd46b",
    accent: "#e9ffd6",
    blurb: "Ein Sprössling mit neugierigen Blättern.",
  },
  pebblon: {
    id: "pebblon",
    name: "Pebblon",
    type: "stone",
    base: { hp: 50, atk: 13, def: 16, spd: 7 },
    moves: [
      { name: "Rocktoss", type: "stone", power: 45, accuracy: 0.9 },
      { name: "Quakestomp", type: "stone", power: 70, accuracy: 0.8 },
    ],
    body: "#a88a63",
    accent: "#f1e0c2",
    blurb: "Ein gemütlicher Felsbrocken auf vier Stummelbeinen.",
  },
  voltpup: {
    id: "voltpup",
    name: "Voltpup",
    type: "spark",
    base: { hp: 38, atk: 13, def: 9, spd: 15 },
    moves: [
      { name: "Sparknip", type: "spark", power: 40, accuracy: 0.95 },
      { name: "Boltdash", type: "spark", power: 65, accuracy: 0.9 },
    ],
    body: "#ffd84a",
    accent: "#4a3b00",
    blurb: "Ein Welpe, dessen Fell bei Aufregung knistert.",
  },
  frostlet: {
    id: "frostlet",
    name: "Frostlet",
    type: "frost",
    base: { hp: 40, atk: 12, def: 11, spd: 12 },
    moves: [
      { name: "Chilltap", type: "frost", power: 40, accuracy: 0.95 },
      { name: "Glacishard", type: "frost", power: 70, accuracy: 0.8 },
    ],
    body: "#8fe9ff",
    accent: "#ffffff",
    blurb: "Ein Eisgeist, der auf hohen Gipfeln tanzt.",
  },
  gloomwisp: {
    id: "gloomwisp",
    name: "Gloomwisp",
    type: "gloom",
    base: { hp: 36, atk: 14, def: 8, spd: 14 },
    moves: [
      { name: "Shadepinch", type: "gloom", power: 45, accuracy: 0.9 },
      { name: "Hexhaze", type: "gloom", power: 65, accuracy: 0.9 },
    ],
    body: "#9b6bff",
    accent: "#f0e6ff",
    blurb: "Ein Irrlicht, das in stillen Wäldern schwebt.",
  },
  mossbun: {
    id: "mossbun",
    name: "Mossbun",
    type: "leaf",
    base: { hp: 46, atk: 11, def: 13, spd: 12 },
    moves: [
      { name: "Nibble", type: "leaf", power: 35, accuracy: 0.95 },
      { name: "Mossbash", type: "leaf", power: 60, accuracy: 0.9 },
    ],
    body: "#7bbf5a",
    accent: "#c8ff9c",
    blurb: "Ein Hase mit einem Moospelz, der im Wald zu Hause ist.",
  },
  puddlin: {
    id: "puddlin",
    name: "Puddlin",
    type: "tide",
    base: { hp: 38, atk: 10, def: 11, spd: 9 },
    moves: [
      { name: "Bubble", type: "tide", power: 35, accuracy: 0.95 },
      { name: "Aquaram", type: "tide", power: 60, accuracy: 0.9 },
    ],
    body: "#4dd6c8",
    accent: "#d9fff9",
    blurb: "Ein fröhlicher Schleim, der nach Regen auftaucht.",
  },
  sandrill: {
    id: "sandrill",
    name: "Sandrill",
    type: "stone",
    base: { hp: 42, atk: 13, def: 12, spd: 10 },
    moves: [
      { name: "Gritjab", type: "stone", power: 40, accuracy: 0.95 },
      { name: "Dunerol", type: "stone", power: 65, accuracy: 0.85 },
    ],
    body: "#e6b56c",
    accent: "#fff0c2",
    blurb: "Ein Igel aus der Wüste, der sich bei Gefahr einrollt.",
  },
  lavaslug: {
    id: "lavaslug",
    name: "Lavaslug",
    type: "fire",
    base: { hp: 48, atk: 12, def: 14, spd: 6 },
    moves: [
      { name: "Magmaspit", type: "fire", power: 45, accuracy: 0.9 },
      { name: "Ashcloud", type: "fire", power: 65, accuracy: 0.85 },
    ],
    body: "#c4442c",
    accent: "#ffb347",
    blurb: "Eine Schnecke mit glühendem Gehäuse vom Vulkanhang.",
  },
  cloudkit: {
    id: "cloudkit",
    name: "Cloudkit",
    type: "frost",
    base: { hp: 44, atk: 10, def: 12, spd: 11 },
    moves: [
      { name: "Puff", type: "frost", power: 35, accuracy: 0.95 },
      { name: "Blizzapuff", type: "frost", power: 60, accuracy: 0.9 },
    ],
    body: "#f4f8ff",
    accent: "#b9d9ff",
    blurb: "Ein flauschiges Wolkenwesen, das Schnee bringt.",
  },
};

/** Wild species per dominant biome (keys match the world biome names). */
export const ENCOUNTERS: Record<string, string[]> = {
  meadow: ["sprig", "puddlin", "voltpup", "cloudkit"],
  forest: ["mossbun", "sprig", "gloomwisp"],
  mountain: ["frostlet", "pebblon", "cloudkit"],
  canyon: ["pebblon", "sandrill", "emberling"],
  desert: ["sandrill", "lavaslug"],
  beach: ["tidefin", "puddlin"],
  mud: ["tidefin", "puddlin", "sprig"],
  volcano: ["lavaslug", "emberling"],
};
