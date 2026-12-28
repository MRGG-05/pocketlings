/** Arten, Attacken, Typen, Items, Arenen. */
import type { Biome } from "./world/map";

export type Type = "Normal" | "Feuer" | "Wasser" | "Pflanze" | "Elektro" | "Stein" | "Luft" | "Eis" | "Schatten" | "Drache";

export const TYPE_COLOR: Record<Type, string> = {
  Normal: "#a8a29e", Feuer: "#f97316", Wasser: "#3b82f6", Pflanze: "#22c55e", Elektro: "#eab308",
  Stein: "#a16207", Luft: "#38bdf8", Eis: "#67e8f9", Schatten: "#7c3aed", Drache: "#4f46e5",
};

const STRONG: Partial<Record<Type, Type[]>> = {
  Feuer: ["Pflanze", "Eis"],
  Wasser: ["Feuer", "Stein"],
  Pflanze: ["Wasser", "Stein"],
  Elektro: ["Wasser", "Luft"],
  Stein: ["Feuer", "Luft", "Eis"],
  Luft: ["Pflanze"],
  Eis: ["Pflanze", "Luft", "Drache"],
  Schatten: ["Schatten"],
  Drache: ["Drache"],
};
const WEAK: Partial<Record<Type, Type[]>> = {
  Normal: ["Stein"],
  Feuer: ["Feuer", "Wasser", "Stein", "Drache"],
  Wasser: ["Wasser", "Pflanze", "Drache"],
  Pflanze: ["Feuer", "Pflanze", "Luft", "Drache"],
  Elektro: ["Elektro", "Pflanze", "Stein", "Drache"],
  Stein: ["Pflanze"],
  Luft: ["Elektro", "Stein"],
  Eis: ["Feuer", "Wasser", "Eis"],
};
export const effectiveness = (atk: Type, def: Type) => (STRONG[atk]?.includes(def) ? 2 : WEAK[atk]?.includes(def) ? 0.5 : 1);

export interface Move { name: string; type: Type; power: number; acc: number; pp: number; heal?: number }
const mv = (name: string, type: Type, power: number, acc = 100, pp = 20, heal?: number): Move => ({ name, type, power, acc, pp, heal });

export const MOVES = {
  rempler: mv("Rempler", "Normal", 40, 100, 35),
  biss: mv("Knabberbiss", "Normal", 55, 95, 25),
  wucht: mv("Wuchtstoß", "Normal", 80, 85, 12),
  erholen: mv("Nickerchen", "Normal", 0, 100, 5, 0.5),
  funke: mv("Funkenflug", "Feuer", 45, 100, 25),
  flamme: mv("Flammenwirbel", "Feuer", 70, 95, 15),
  inferno: mv("Glutsturm", "Feuer", 100, 80, 6),
  platsch: mv("Platschschuss", "Wasser", 45, 100, 25),
  welle: mv("Wellenbrecher", "Wasser", 70, 95, 15),
  flut: mv("Springflut", "Wasser", 100, 80, 6),
  blatt: mv("Blattwirbel", "Pflanze", 45, 100, 25),
  ranke: mv("Rankenpeitsche", "Pflanze", 70, 95, 15),
  bluete: mv("Blütensturm", "Pflanze", 100, 80, 6),
  zap: mv("Zappelfunke", "Elektro", 45, 100, 25),
  blitz: mv("Donnerkeil", "Elektro", 85, 90, 10),
  kiesel: mv("Kieselhagel", "Stein", 50, 95, 20),
  fels: mv("Felsenfall", "Stein", 85, 85, 10),
  boee: mv("Windböe", "Luft", 45, 100, 25),
  sturzflug: mv("Sturzflug", "Luft", 80, 90, 10),
  frost: mv("Frosthauch", "Eis", 55, 100, 20),
  blizzard: mv("Schneegestöber", "Eis", 90, 80, 8),
  schemen: mv("Schemenklaue", "Schatten", 65, 100, 15),
  traum: mv("Albtraumwelle", "Schatten", 90, 85, 8),
  drachen: mv("Drachenfauch", "Drache", 90, 90, 8),
};
export type MoveId = keyof typeof MOVES;

export interface Species {
  id: number;
  name: string;
  type: Type;
  hp: number;
  atk: number;
  def: number;
  spd: number;
  catchRate: number; // 0..1
  learn: [number, MoveId][];
  evolve?: { level: number; into: number };
  biomes: Biome[];
  night?: boolean;
  rarity: number;
  desc: string;
}

const sp = (s: Species) => s;

export const SPECIES: Species[] = [
  sp({ id: 1, name: "Sprossel", type: "Pflanze", hp: 48, atk: 48, def: 50, spd: 45, catchRate: 0.35, learn: [[1, "rempler"], [1, "blatt"], [8, "erholen"], [12, "ranke"], [20, "bluete"]], evolve: { level: 14, into: 2 }, biomes: ["wald"], rarity: 1, desc: "Trägt einen Keimling, der bei Sonne schneller wächst." }),
  sp({ id: 2, name: "Floradon", type: "Pflanze", hp: 72, atk: 70, def: 70, spd: 58, catchRate: 0.15, learn: [[1, "rempler"], [1, "blatt"], [8, "erholen"], [14, "ranke"], [20, "bluete"], [24, "wucht"]], biomes: [], rarity: 0, desc: "Seine Blüte duftet so gut, dass Streit sofort endet." }),
  sp({ id: 3, name: "Glimmi", type: "Feuer", hp: 44, atk: 55, def: 42, spd: 60, catchRate: 0.35, learn: [[1, "rempler"], [1, "funke"], [9, "biss"], [12, "flamme"], [20, "inferno"]], evolve: { level: 14, into: 4 }, biomes: ["vulkan"], rarity: 1, desc: "Die Flamme am Schweif zeigt seine Laune." }),
  sp({ id: 4, name: "Fuchsfeuer", type: "Feuer", hp: 66, atk: 82, def: 58, spd: 82, catchRate: 0.15, learn: [[1, "rempler"], [1, "funke"], [9, "biss"], [14, "flamme"], [20, "inferno"]], biomes: [], rarity: 0, desc: "Drei Schweife aus Glut. Läuft schneller als sein Schatten." }),
  sp({ id: 5, name: "Tropfi", type: "Wasser", hp: 52, atk: 48, def: 54, spd: 44, catchRate: 0.35, learn: [[1, "rempler"], [1, "platsch"], [9, "biss"], [12, "welle"], [20, "flut"]], evolve: { level: 14, into: 6 }, biomes: ["kueste", "wiese"], rarity: 1, desc: "Sein Körper speichert Regenwasser für trockene Tage." }),
  sp({ id: 6, name: "Wellodon", type: "Wasser", hp: 82, atk: 70, def: 76, spd: 56, catchRate: 0.15, learn: [[1, "rempler"], [1, "platsch"], [9, "biss"], [14, "welle"], [20, "flut"], [22, "erholen"]], biomes: [], rarity: 0, desc: "Ein sanfter Riese, der Boote durch den Sturm begleitet." }),
  sp({ id: 7, name: "Zappi", type: "Elektro", hp: 40, atk: 55, def: 38, spd: 85, catchRate: 0.3, learn: [[1, "rempler"], [1, "zap"], [10, "biss"], [16, "blitz"]], biomes: ["wiese"], rarity: 0.5, desc: "Lädt sich auf, indem es durch hohes Gras flitzt." }),
  sp({ id: 8, name: "Kiesling", type: "Stein", hp: 55, atk: 60, def: 75, spd: 25, catchRate: 0.35, learn: [[1, "rempler"], [1, "kiesel"], [15, "fels"], [18, "erholen"]], evolve: { level: 18, into: 9 }, biomes: ["berge", "canyon"], rarity: 1, desc: "Hält stundenlang still und wird für einen Stein gehalten." }),
  sp({ id: 9, name: "Felsgrom", type: "Stein", hp: 85, atk: 92, def: 105, spd: 32, catchRate: 0.12, learn: [[1, "rempler"], [1, "kiesel"], [18, "fels"], [18, "erholen"], [24, "wucht"]], biomes: [], rarity: 0, desc: "Kristalle auf dem Rücken wachsen ein Leben lang." }),
  sp({ id: 10, name: "Flattri", type: "Luft", hp: 42, atk: 48, def: 40, spd: 72, catchRate: 0.55, learn: [[1, "rempler"], [1, "boee"], [8, "biss"], [15, "sturzflug"]], biomes: ["wiese", "wald", "kueste", "berge"], rarity: 1, desc: "Singt kurz vor einem Wetterwechsel." }),
  sp({ id: 11, name: "Pilzel", type: "Pflanze", hp: 55, atk: 45, def: 55, spd: 30, catchRate: 0.5, learn: [[1, "rempler"], [1, "blatt"], [7, "erholen"], [14, "ranke"]], biomes: ["wald"], rarity: 0.9, desc: "Liebt Regen und wächst danach sichtbar." }),
  sp({ id: 12, name: "Sandur", type: "Stein", hp: 50, atk: 65, def: 55, spd: 60, catchRate: 0.4, learn: [[1, "rempler"], [1, "kiesel"], [9, "biss"], [17, "fels"]], biomes: ["wueste", "canyon"], rarity: 1, desc: "Schwimmt durch Dünen wie ein Fisch durch Wasser." }),
  sp({ id: 13, name: "Frostel", type: "Eis", hp: 50, atk: 55, def: 55, spd: 55, catchRate: 0.3, learn: [[1, "rempler"], [1, "frost"], [12, "erholen"], [18, "blizzard"]], biomes: ["berge"], rarity: 0.7, desc: "Sein Atem malt Eisblumen auf Fensterscheiben." }),
  sp({ id: 14, name: "Magmak", type: "Feuer", hp: 58, atk: 62, def: 68, spd: 35, catchRate: 0.35, learn: [[1, "rempler"], [1, "funke"], [13, "flamme"], [16, "kiesel"]], biomes: ["vulkan"], rarity: 1, desc: "Trägt erkaltete Lava als Panzer." }),
  sp({ id: 15, name: "Quallina", type: "Wasser", hp: 46, atk: 45, def: 45, spd: 52, catchRate: 0.5, learn: [[1, "rempler"], [1, "platsch"], [11, "erholen"], [16, "welle"]], biomes: ["kueste"], rarity: 1, desc: "Schwebt nachts leuchtend über den Stränden." }),
  sp({ id: 16, name: "Nachtmauz", type: "Schatten", hp: 50, atk: 68, def: 46, spd: 78, catchRate: 0.25, learn: [[1, "rempler"], [1, "schemen"], [10, "biss"], [18, "traum"]], biomes: ["wald", "wiese", "canyon"], night: true, rarity: 0.8, desc: "Zeigt sich nur, wenn die Laternen brennen." }),
  sp({ id: 17, name: "Drakolin", type: "Drache", hp: 70, atk: 85, def: 65, spd: 70, catchRate: 0.1, learn: [[1, "biss"], [1, "boee"], [1, "drachen"], [20, "inferno"]], biomes: ["berge", "vulkan"], rarity: 0.12, desc: "Legenden sagen, es hüte das Feuer im Glutberg." }),
];
export const species = (id: number) => SPECIES[id - 1];
export const STARTERS = [1, 3, 5];

export const ITEMS = {
  kugel: { name: "Pocketkugel", price: 100, desc: "Fängt wilde Pocketlings.", ball: 1 },
  superkugel: { name: "Superkugel", price: 300, desc: "Bessere Fangchance.", ball: 1.7 },
  trank: { name: "Trank", price: 80, desc: "Heilt 30 KP.", heal: 30 },
  supertrank: { name: "Supertrank", price: 220, desc: "Heilt 80 KP.", heal: 80 },
  beleber: { name: "Beleber", price: 400, desc: "Belebt ein besiegtes Pocketling.", revive: 0.5 },
} as const;
export type ItemId = keyof typeof ITEMS;

export interface Trainer {
  id: string;
  name: string;
  x: number;
  z: number;
  color: number;
  team: [number, number][]; // [Art, Level]
  intro: string;
  win: string;
  reward: number;
  badge?: string;
}

export const TRAINERS: Trainer[] = [
  { id: "moos", name: "Meisterin Moe", x: -430, z: -74, color: 0x22c55e, team: [[11, 9], [1, 10], [10, 10]], intro: "Der Wald flüstert mir deine Züge zu. Bereit?", win: "Du bist gewachsen wie junger Bambus.", reward: 900, badge: "Blattorden" },
  { id: "azurin", name: "Meister Kai", x: 90, z: 424, color: 0x3b82f6, team: [[15, 13], [5, 13], [6, 15]], intro: "Die Gezeiten warten auf niemanden!", win: "Eine starke Strömung steckt in dir.", reward: 1300, badge: "Wellenorden" },
  { id: "glut", name: "Meisterin Enya", x: 366, z: -273, color: 0xef4444, team: [[14, 18], [3, 17], [4, 20]], intro: "Hoffentlich verträgst du Hitze.", win: "Deine Flamme brennt heller als meine.", reward: 1900, badge: "Glutorden" },
  { id: "wolken", name: "Meister Toro", x: -36, z: -459, color: 0xa16207, team: [[8, 21], [13, 22], [9, 24]], intro: "Der Berg weicht nicht. Und du?", win: "Sogar Berge verneigen sich vor dir.", reward: 2600, badge: "Gipfelorden" },
  { id: "mika", name: "Wanderer Mika", x: 30, z: 196, color: 0xf59e0b, team: [[10, 5], [7, 5]], intro: "Hey! Unsere Blicke haben sich getroffen!", win: "Puh, ich muss mehr trainieren.", reward: 200 },
  { id: "yuki", name: "Bergsteigerin Yuki", x: -14, z: -250, color: 0x06b6d4, team: [[8, 11], [13, 12]], intro: "Nur wer mich schlägt, darf hoch hinaus!", win: "Na gut, der Pfad gehört dir.", reward: 500 },
  { id: "ren", name: "Schatzsucher Ren", x: 400, z: 180, color: 0x8b5cf6, team: [[12, 14], [12, 15], [16, 15]], intro: "Finger weg von meinem Schatz!", win: "Der Schatz war die Freundschaft. Oder so.", reward: 800 },
];
