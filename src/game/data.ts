/** Arten, Typen und Attacken. Alle Namen und Designs sind eigenständig. */
import type { Biome } from "./world/terrain";

export type Element = "Normal" | "Feuer" | "Wasser" | "Pflanze" | "Elektro" | "Stein" | "Eis" | "Luft" | "Licht";

export const TYPE_COLOR: Record<Element, string> = {
  Normal: "#a8a29e", Feuer: "#ef4444", Wasser: "#3b82f6", Pflanze: "#22c55e", Elektro: "#eab308",
  Stein: "#a16207", Eis: "#22d3ee", Luft: "#818cf8", Licht: "#f59e0b",
};

/** Angreifer -> Verteidiger mit doppeltem Schaden */
export const STRONG: Record<Element, Element[]> = {
  Normal: [], Feuer: ["Pflanze", "Eis"], Wasser: ["Feuer", "Stein"], Pflanze: ["Wasser", "Stein"],
  Elektro: ["Wasser", "Luft"], Stein: ["Feuer", "Elektro", "Eis"], Eis: ["Pflanze", "Luft"],
  Luft: ["Pflanze"], Licht: ["Stein"],
};
export const WEAK: Record<Element, Element[]> = {
  Normal: ["Stein"], Feuer: ["Feuer", "Wasser", "Stein"], Wasser: ["Wasser", "Pflanze"],
  Pflanze: ["Pflanze", "Feuer", "Luft"], Elektro: ["Elektro", "Pflanze", "Stein"], Stein: ["Pflanze", "Wasser"],
  Eis: ["Eis", "Feuer", "Wasser"], Luft: ["Stein", "Elektro"], Licht: ["Licht"],
};

export interface Move {
  name: string;
  type: Element;
  power: number;
  accuracy: number;
}

const move = (name: string, type: Element, power: number, accuracy = 100): Move => ({ name, type, power, accuracy });

export const MOVES: Record<Element, [Move, Move]> = {
  Normal: [move("Rempler", "Normal", 40), move("Sternsprung", "Normal", 60, 90)],
  Feuer: [move("Funkenhauch", "Feuer", 45), move("Glutwirbel", "Feuer", 75, 85)],
  Wasser: [move("Blubberstoß", "Wasser", 45), move("Sturzflut", "Wasser", 75, 85)],
  Pflanze: [move("Blattklinge", "Pflanze", 45), move("Rankensturm", "Pflanze", 75, 85)],
  Elektro: [move("Zickzackblitz", "Elektro", 45), move("Donnerball", "Elektro", 75, 85)],
  Stein: [move("Kieselwurf", "Stein", 45), move("Felsbeben", "Stein", 75, 85)],
  Eis: [move("Frostkuss", "Eis", 45), move("Hagelschauer", "Eis", 75, 85)],
  Luft: [move("Windschnitt", "Luft", 45), move("Wirbelböe", "Luft", 75, 85)],
  Licht: [move("Glanzstrahl", "Licht", 55), move("Morgenröte", "Licht", 85, 90)],
};

export interface Look {
  body: string;
  belly: string;
  accent: string;
  ears: "spitz" | "lang" | "rund" | "flosse" | "blatt" | "horn" | "fluegel" | "kristall";
  tail: "flamme" | "fisch" | "blatt" | "blitz" | "puschel" | "fels" | "keine";
  shape: "rund" | "aufrecht" | "vierbein";
  size: number;
  halo?: boolean;
}

export interface Species {
  id: number;
  name: string;
  type: Element;
  hp: number;
  atk: number;
  def: number;
  speed: number;
  catchRate: number;
  habitat: Biome[];
  text: string;
  look: Look;
  evolvesTo?: number;
  evolvesAt?: number;
  rareWeather?: "regen" | "nacht";
}

const s = (
  id: number, name: string, type: Element, stats: [number, number, number, number], catchRate: number,
  habitat: Biome[], look: Look, text: string, extra: Partial<Species> = {},
): Species => ({ id, name, type, hp: stats[0], atk: stats[1], def: stats[2], speed: stats[3], catchRate, habitat, look, text, ...extra });

export const SPECIES: Species[] = [
  s(1, "Flammli", "Feuer", [42, 54, 42, 58], 0.35, [], { body: "#ff7a2f", belly: "#ffe3a8", accent: "#ff3b1f", ears: "spitz", tail: "flamme", shape: "aufrecht", size: 0.8 }, "Seine Schwanzflamme flackert, wenn es sich freut.", { evolvesTo: 2, evolvesAt: 14 }),
  s(2, "Flamaro", "Feuer", [70, 80, 62, 76], 0.15, [], { body: "#e8501c", belly: "#ffd27a", accent: "#ffb01f", ears: "horn", tail: "flamme", shape: "vierbein", size: 1.25 }, "Läuft über heiße Lava, ohne zu blinzeln."),
  s(3, "Tropfi", "Wasser", [46, 48, 50, 46], 0.35, [], { body: "#3aa8ff", belly: "#d8f3ff", accent: "#1666d6", ears: "flosse", tail: "fisch", shape: "rund", size: 0.75 }, "Speichert Regen in seinen Wangen.", { evolvesTo: 4, evolvesAt: 14 }),
  s(4, "Aquarell", "Wasser", [78, 70, 76, 60], 0.15, [], { body: "#1f7fe0", belly: "#c4ecff", accent: "#6ee7ff", ears: "flosse", tail: "fisch", shape: "vierbein", size: 1.3 }, "Sein Gesang glättet jede Welle."),
  s(5, "Blattlu", "Pflanze", [48, 49, 49, 45], 0.35, [], { body: "#63c94a", belly: "#f3ffc9", accent: "#2f8f2f", ears: "blatt", tail: "blatt", shape: "rund", size: 0.75 }, "Schläft am liebsten in der Frühlingssonne.", { evolvesTo: 6, evolvesAt: 14 }),
  s(6, "Florando", "Pflanze", [80, 72, 72, 58], 0.15, [], { body: "#3fae55", belly: "#fff2b0", accent: "#ff7fb0", ears: "blatt", tail: "blatt", shape: "vierbein", size: 1.3 }, "Trägt Blüten, die die Jahreszeit anzeigen."),
  s(7, "Zappel", "Elektro", [38, 56, 36, 88], 0.3, ["wiese"], { body: "#ffd92e", belly: "#fff6bd", accent: "#3a2c1c", ears: "lang", tail: "blitz", shape: "aufrecht", size: 0.7 }, "Lädt sich bei Regen auf.", { rareWeather: "regen" }),
  s(8, "Kiesling", "Stein", [52, 55, 80, 25], 0.35, ["gebirge", "wueste"], { body: "#a8917a", belly: "#d8c8b0", accent: "#6f5d4b", ears: "horn", tail: "fels", shape: "rund", size: 0.85 }, "Tarnt sich als Felsbrocken."),
  s(9, "Frostel", "Eis", [50, 52, 52, 62], 0.25, ["gebirge"], { body: "#bfefff", belly: "#ffffff", accent: "#47b9e8", ears: "kristall", tail: "puschel", shape: "aufrecht", size: 0.85 }, "Sein Atem malt Eisblumen."),
  s(10, "Windflaum", "Luft", [40, 45, 40, 80], 0.4, ["wiese", "kueste", "gebirge"], { body: "#cdc4ff", belly: "#ffffff", accent: "#7c6ce0", ears: "fluegel", tail: "puschel", shape: "rund", size: 0.65 }, "Treibt mit den Kirschblüten."),
  s(11, "Dünli", "Stein", [46, 62, 48, 66], 0.3, ["wueste"], { body: "#e8b45c", belly: "#fff0cc", accent: "#b0611f", ears: "lang", tail: "puschel", shape: "vierbein", size: 0.85 }, "Gräbt sich blitzschnell in den Sand."),
  s(12, "Glutzahn", "Feuer", [60, 72, 50, 48], 0.22, ["vulkan"], { body: "#5a2a2e", belly: "#ff8a3c", accent: "#ff4d1a", ears: "horn", tail: "flamme", shape: "vierbein", size: 1.05 }, "Knabbert an glühendem Gestein."),
  s(13, "Muschi-Lu", "Wasser", [55, 44, 70, 34], 0.4, ["kueste", "see"], { body: "#ff9fc0", belly: "#fff0f5", accent: "#4fc4d8", ears: "rund", tail: "fisch", shape: "rund", size: 0.7 }, "Sammelt glänzende Muscheln am Strand."),
  s(14, "Moosbert", "Pflanze", [66, 46, 62, 28], 0.3, ["wald", "see"], { body: "#6f9a3a", belly: "#d9e6a0", accent: "#e8552f", ears: "rund", tail: "blatt", shape: "aufrecht", size: 0.95 }, "Ein gemütlicher Waldbewohner."),
  s(15, "Lumira", "Licht", [96, 84, 78, 90], 0.08, ["gebirge"], { body: "#fff6dc", belly: "#ffffff", accent: "#ffc53d", ears: "fluegel", tail: "puschel", shape: "vierbein", size: 1.5, halo: true }, "Legendär. Zeigt sich nur auf dem Wolkenkamm."),
];

export const species = (id: number) => SPECIES[id - 1];
export const STARTERS = [1, 3, 5];
