export type ElementType =
  | "normal"
  | "feuer"
  | "wasser"
  | "pflanze"
  | "elektro"
  | "gestein"
  | "luft"
  | "eis"
  | "mystik";

export type StatusId = "burn" | "paralyze" | "sleep" | "freeze";
export type Season = "spring" | "summer" | "autumn" | "winter";
export type WeatherId = "sunny" | "partly" | "cloudy" | "rain" | "storm" | "fog";
export type BiomeId =
  | "meadow"
  | "forest"
  | "village"
  | "town"
  | "coast"
  | "sea"
  | "lake"
  | "river"
  | "desert"
  | "canyon"
  | "mountain"
  | "volcano"
  | "snow"
  | "autumn"
  | "heath"
  | "swamp"
  | "island"
  | "ash";

export type StatKey = "atk" | "def" | "spd";

export interface MoveSlot {
  id: string;
  pp: number;
}

export interface CreatureInstance {
  uid: string;
  species: string;
  level: number;
  xp: number;
  hp: number;
  moves: MoveSlot[];
  status: StatusId | null;
  shiny: boolean;
}

export interface Appearance {
  hair: string;
  jacket: string;
  cap: string;
  skin: string;
}

export interface SaveData {
  version: 1;
  playerName: string;
  appearance: Appearance;
  position: { x: number; z: number; yaw: number };
  team: CreatureInstance[];
  box: CreatureInstance[];
  inventory: Record<string, number>;
  money: number;
  seen: string[];
  caught: string[];
  badges: string[];
  defeated: string[];
  flags: Record<string, boolean>;
  visited: string[];
  collected: string[];
  world: { time: number; day: number; season: Season };
  respawn: { x: number; z: number };
  playSeconds: number;
}

export interface SaveSummary {
  id: string;
  slot: number;
  playerName: string;
  badges: number;
  dexCaught: number;
  playSeconds: number;
  updatedAt: string;
}
