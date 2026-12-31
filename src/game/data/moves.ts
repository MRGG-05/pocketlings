import type { ElementType, StatKey, StatusId } from "../types";

export type VfxKind =
  | "impact"
  | "fire"
  | "water"
  | "leaf"
  | "spark"
  | "rock"
  | "wind"
  | "ice"
  | "star"
  | "heal"
  | "buff"
  | "debuff"
  | "sleep";

export interface Move {
  id: string;
  name: string;
  type: ElementType;
  power: number;
  accuracy: number;
  pp: number;
  priority?: number;
  effect?: {
    status?: StatusId;
    chance?: number;
    stat?: StatKey;
    stages?: number;
    target?: "self" | "foe";
    heal?: number;
  };
  vfx: VfxKind;
  description: string;
}

const list: Move[] = [
  { id: "rempler", name: "Rempler", type: "normal", power: 40, accuracy: 100, pp: 35, vfx: "impact", description: "Ein stürmischer Körperstoß." },
  { id: "kratzer", name: "Kratzer", type: "normal", power: 45, accuracy: 100, pp: 30, vfx: "impact", description: "Kratzt mit kleinen Krallen." },
  { id: "flitzer", name: "Flitzangriff", type: "normal", power: 40, accuracy: 100, pp: 30, priority: 1, vfx: "impact", description: "Schlägt immer zuerst zu." },
  { id: "biss", name: "Biss", type: "normal", power: 60, accuracy: 100, pp: 25, vfx: "impact", description: "Ein kräftiger Biss." },
  { id: "kopfnuss", name: "Kopfnuss", type: "normal", power: 70, accuracy: 90, pp: 15, vfx: "impact", description: "Ein harter Stoß mit dem Kopf." },
  { id: "anfeuern", name: "Anfeuern", type: "normal", power: 0, accuracy: 100, pp: 20, effect: { stat: "atk", stages: 1, target: "self" }, vfx: "buff", description: "Erhöht den eigenen Angriff." },
  { id: "panzern", name: "Panzern", type: "normal", power: 0, accuracy: 100, pp: 30, effect: { stat: "def", stages: 1, target: "self" }, vfx: "buff", description: "Erhöht die eigene Verteidigung." },
  { id: "glitzerschrei", name: "Glitzerschrei", type: "normal", power: 0, accuracy: 100, pp: 30, effect: { stat: "atk", stages: -1, target: "foe" }, vfx: "debuff", description: "Senkt den Angriff des Gegners." },

  { id: "glutfunke", name: "Glutfunke", type: "feuer", power: 40, accuracy: 100, pp: 25, effect: { status: "burn", chance: 0.1 }, vfx: "fire", description: "Kleine Flammen. Kann verbrennen." },
  { id: "flammenwirbel", name: "Flammenwirbel", type: "feuer", power: 65, accuracy: 100, pp: 15, effect: { status: "burn", chance: 0.1 }, vfx: "fire", description: "Ein wirbelnder Feuerstrahl." },
  { id: "inferno", name: "Inferno", type: "feuer", power: 100, accuracy: 80, pp: 5, effect: { status: "burn", chance: 0.3 }, vfx: "fire", description: "Gewaltiges Feuer mit Verbrennungsgefahr." },

  { id: "blubberstrahl", name: "Blubberstrahl", type: "wasser", power: 40, accuracy: 100, pp: 25, vfx: "water", description: "Schießt glitzernde Blasen." },
  { id: "wellenschlag", name: "Wellenschlag", type: "wasser", power: 65, accuracy: 100, pp: 20, vfx: "water", description: "Eine Welle trifft den Gegner." },
  { id: "sturmflut", name: "Sturmflut", type: "wasser", power: 95, accuracy: 85, pp: 5, vfx: "water", description: "Eine mächtige Flutwelle." },

  { id: "rankenhieb", name: "Rankenhieb", type: "pflanze", power: 45, accuracy: 100, pp: 25, vfx: "leaf", description: "Peitscht mit zarten Ranken." },
  { id: "blattklinge", name: "Blattklinge", type: "pflanze", power: 60, accuracy: 95, pp: 20, vfx: "leaf", description: "Scharfe Blätter fliegen heran." },
  { id: "bluetensturm", name: "Blütensturm", type: "pflanze", power: 90, accuracy: 90, pp: 10, vfx: "leaf", description: "Ein Sturm aus Blütenblättern." },
  { id: "sonnenkraft", name: "Sonnenkraft", type: "pflanze", power: 0, accuracy: 100, pp: 10, effect: { heal: 0.5, target: "self" }, vfx: "heal", description: "Tankt Sonne und heilt KP." },

  { id: "funkenschlag", name: "Funkenschlag", type: "elektro", power: 40, accuracy: 100, pp: 30, effect: { status: "paralyze", chance: 0.1 }, vfx: "spark", description: "Ein kleiner Stromschlag." },
  { id: "blitzball", name: "Blitzball", type: "elektro", power: 65, accuracy: 100, pp: 20, effect: { status: "paralyze", chance: 0.2 }, vfx: "spark", description: "Wirft eine knisternde Kugel." },
  { id: "donnerkrone", name: "Donnerkrone", type: "elektro", power: 95, accuracy: 80, pp: 5, effect: { status: "paralyze", chance: 0.3 }, vfx: "spark", description: "Ein donnernder Blitzeinschlag." },

  { id: "kieselwurf", name: "Kieselwurf", type: "gestein", power: 45, accuracy: 95, pp: 30, vfx: "rock", description: "Schleudert Kieselsteine." },
  { id: "felssturz", name: "Felssturz", type: "gestein", power: 75, accuracy: 90, pp: 10, vfx: "rock", description: "Felsen stürzen herab." },
  { id: "bergzorn", name: "Bergzorn", type: "gestein", power: 100, accuracy: 80, pp: 5, vfx: "rock", description: "Die ganze Kraft des Berges." },

  { id: "windstoss", name: "Windstoß", type: "luft", power: 40, accuracy: 100, pp: 35, vfx: "wind", description: "Eine frische Brise mit Wucht." },
  { id: "fluegelhieb", name: "Flügelhieb", type: "luft", power: 60, accuracy: 100, pp: 25, vfx: "wind", description: "Ein Schlag mit ausgebreiteten Flügeln." },
  { id: "wirbelsturm", name: "Wirbelsturm", type: "luft", power: 90, accuracy: 85, pp: 10, vfx: "wind", description: "Ein mächtiger Luftwirbel." },

  { id: "frosthauch", name: "Frosthauch", type: "eis", power: 45, accuracy: 100, pp: 25, effect: { status: "freeze", chance: 0.1 }, vfx: "ice", description: "Eiskalter Atem." },
  { id: "eiszapfen", name: "Eiszapfen", type: "eis", power: 70, accuracy: 100, pp: 15, vfx: "ice", description: "Spitze Eiszapfen prasseln nieder." },
  { id: "schneesturm", name: "Schneesturm", type: "eis", power: 100, accuracy: 75, pp: 5, effect: { status: "freeze", chance: 0.2 }, vfx: "ice", description: "Ein wilder Blizzard." },

  { id: "traumstaub", name: "Traumstaub", type: "mystik", power: 0, accuracy: 65, pp: 15, effect: { status: "sleep", chance: 1, target: "foe" }, vfx: "sleep", description: "Versetzt den Gegner in Schlaf." },
  { id: "geisterlicht", name: "Geisterlicht", type: "mystik", power: 55, accuracy: 100, pp: 25, vfx: "star", description: "Ein schimmerndes Zauberlicht." },
  { id: "sternenregen", name: "Sternenregen", type: "mystik", power: 85, accuracy: 95, pp: 10, vfx: "star", description: "Sterne regnen herab." },
  { id: "mondschein", name: "Mondschein", type: "mystik", power: 0, accuracy: 100, pp: 5, effect: { heal: 0.5, target: "self" }, vfx: "heal", description: "Sanftes Mondlicht heilt KP." },
];

export const MOVES: Record<string, Move> = Object.fromEntries(list.map((m) => [m.id, m]));
