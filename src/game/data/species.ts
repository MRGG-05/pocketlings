import type { BiomeId, ElementType } from "../types";

export interface Species {
  id: string;
  dex: number;
  name: string;
  types: ElementType[];
  base: { hp: number; atk: number; def: number; spd: number };
  xpYield: number;
  catchRate: number;
  evolvesTo?: { id: string; level: number };
  learnset: [number, string][];
  description: string;
  habitat: string;
  height: number;
  weight: number;
  color: string;
  legendary?: boolean;
  flying?: boolean;
}

const list: Species[] = [
  {
    id: "flammi", dex: 1, name: "Flammi", types: ["feuer"], base: { hp: 42, atk: 52, def: 43, spd: 65 }, xpYield: 62, catchRate: 45,
    evolvesTo: { id: "lohfuchs", level: 16 },
    learnset: [[1, "kratzer"], [1, "glitzerschrei"], [5, "glutfunke"], [9, "flitzer"], [13, "biss"], [18, "flammenwirbel"], [28, "inferno"]],
    description: "Ein quirliger Fuchswelpe. Die Flamme an seiner Schweifspitze flackert fröhlich, wenn es sich wohlfühlt.",
    habitat: "Glutberg", height: 0.6, weight: 8.5, color: "#f98a3c",
  },
  {
    id: "lohfuchs", dex: 2, name: "Lohfuchs", types: ["feuer"], base: { hp: 66, atk: 80, def: 62, spd: 90 }, xpYield: 142, catchRate: 45,
    learnset: [[1, "kratzer"], [1, "glutfunke"], [9, "flitzer"], [13, "biss"], [18, "flammenwirbel"], [24, "anfeuern"], [30, "inferno"]],
    description: "Seine drei Schweife lodern wie Abendrot. Es beschützt Reisende in kalten Nächten.",
    habitat: "Entwickelt sich aus Flammi", height: 1.2, weight: 24, color: "#ef6a2e",
  },
  {
    id: "blubbi", dex: 3, name: "Blubbi", types: ["wasser"], base: { hp: 48, atk: 48, def: 62, spd: 45 }, xpYield: 63, catchRate: 45,
    evolvesTo: { id: "wellaxo", level: 16 },
    learnset: [[1, "rempler"], [1, "panzern"], [5, "blubberstrahl"], [10, "flitzer"], [13, "frosthauch"], [18, "wellenschlag"], [28, "sturmflut"]],
    description: "Ein lächelnder Axolotl mit rosa Kiemenwedeln. Es liebt Regentage über alles.",
    habitat: "Flüsse & Spiegelsee", height: 0.5, weight: 6.2, color: "#6cc4f5",
  },
  {
    id: "wellaxo", dex: 4, name: "Wellaxo", types: ["wasser"], base: { hp: 74, atk: 72, def: 84, spd: 62 }, xpYield: 142, catchRate: 45,
    learnset: [[1, "rempler"], [1, "blubberstrahl"], [13, "frosthauch"], [18, "wellenschlag"], [22, "panzern"], [30, "sturmflut"]],
    description: "Seine Flossen erzeugen sanfte Wellen. Fischer sehen in ihm ein Glückszeichen.",
    habitat: "Entwickelt sich aus Blubbi", height: 1.3, weight: 31, color: "#3d9be9",
  },
  {
    id: "sprossi", dex: 5, name: "Sprossi", types: ["pflanze"], base: { hp: 50, atk: 49, def: 52, spd: 55 }, xpYield: 64, catchRate: 45,
    evolvesTo: { id: "florahirsch", level: 16 },
    learnset: [[1, "rempler"], [1, "glitzerschrei"], [5, "rankenhieb"], [10, "panzern"], [13, "blattklinge"], [20, "sonnenkraft"], [28, "bluetensturm"]],
    description: "Auf seinem Kopf wächst ein junger Trieb. Er öffnet sich im Sonnenschein.",
    habitat: "Flüsterwald", height: 0.6, weight: 7.1, color: "#8fd16a",
  },
  {
    id: "florahirsch", dex: 6, name: "Florahirsch", types: ["pflanze"], base: { hp: 76, atk: 76, def: 70, spd: 78 }, xpYield: 142, catchRate: 45,
    learnset: [[1, "rempler"], [1, "rankenhieb"], [13, "blattklinge"], [16, "kopfnuss"], [20, "sonnenkraft"], [28, "bluetensturm"]],
    description: "Sein Geweih trägt Kirschblüten, die mit den Jahreszeiten ihre Farbe wechseln.",
    habitat: "Entwickelt sich aus Sprossi", height: 1.5, weight: 42, color: "#6dbb4a",
  },
  {
    id: "muemmel", dex: 7, name: "Mümmel", types: ["normal"], base: { hp: 48, atk: 46, def: 42, spd: 62 }, xpYield: 45, catchRate: 235,
    learnset: [[1, "rempler"], [3, "glitzerschrei"], [6, "flitzer"], [11, "biss"], [15, "kopfnuss"], [20, "mondschein"]],
    description: "Ein flauschiges Häschen mit riesigen Ohren. Es hört Regen, lange bevor er fällt.",
    habitat: "Wiesen", height: 0.4, weight: 4, color: "#f2d9b8",
  },
  {
    id: "piepo", dex: 8, name: "Piepo", types: ["luft", "normal"], base: { hp: 40, atk: 45, def: 40, spd: 70 }, xpYield: 48, catchRate: 225,
    evolvesTo: { id: "schwingo", level: 15 },
    learnset: [[1, "rempler"], [3, "windstoss"], [7, "flitzer"], [12, "fluegelhieb"], [18, "anfeuern"], [26, "wirbelsturm"]],
    description: "Kugelrund und immer am Zwitschern. Morgens weckt es ganze Dörfer.",
    habitat: "Wiesen & Küste", height: 0.3, weight: 1.8, color: "#9fd4f7",
  },
  {
    id: "schwingo", dex: 9, name: "Schwingo", types: ["luft", "normal"], base: { hp: 66, atk: 76, def: 56, spd: 96 }, xpYield: 130, catchRate: 90, flying: true,
    learnset: [[1, "windstoss"], [1, "flitzer"], [12, "fluegelhieb"], [18, "anfeuern"], [24, "wirbelsturm"], [30, "kopfnuss"]],
    description: "Es reitet auf den Winden der Canyons und kann tagelang ohne Pause fliegen.",
    habitat: "Canyon & Gebirge", height: 1.1, weight: 12, color: "#4a8fe0",
  },
  {
    id: "voltigel", dex: 10, name: "Voltigel", types: ["elektro"], base: { hp: 42, atk: 55, def: 46, spd: 80 }, xpYield: 70, catchRate: 150,
    evolvesTo: { id: "blitzigel", level: 18 },
    learnset: [[1, "rempler"], [3, "funkenschlag"], [8, "flitzer"], [12, "glitzerschrei"], [16, "blitzball"], [26, "donnerkrone"]],
    description: "Seine Stacheln knistern bei Gewitter. Vorsicht beim Streicheln!",
    habitat: "Wiesen & Wald", height: 0.4, weight: 5.5, color: "#ffd12e",
  },
  {
    id: "blitzigel", dex: 11, name: "Blitzigel", types: ["elektro"], base: { hp: 66, atk: 88, def: 68, spd: 102 }, xpYield: 150, catchRate: 75,
    learnset: [[1, "funkenschlag"], [1, "flitzer"], [16, "blitzball"], [20, "kopfnuss"], [26, "donnerkrone"], [32, "anfeuern"]],
    description: "Rollt sich zu einem Blitzball zusammen und rast schneller als der Donner.",
    habitat: "Entwickelt sich aus Voltigel", height: 0.9, weight: 21, color: "#f6b300",
  },
  {
    id: "woelkli", dex: 12, name: "Wölkli", types: ["luft", "normal"], base: { hp: 66, atk: 40, def: 62, spd: 40 }, xpYield: 58, catchRate: 180,
    learnset: [[1, "rempler"], [4, "windstoss"], [8, "panzern"], [12, "traumstaub"], [18, "kopfnuss"], [24, "wirbelsturm"]],
    description: "Ein Schäfchen aus Wolkenwatte. Wer darauf schläft, träumt vom Fliegen.",
    habitat: "Wiesen", height: 0.8, weight: 3, color: "#f4f6ff",
  },
  {
    id: "pilzo", dex: 13, name: "Pilzo", types: ["pflanze"], base: { hp: 55, atk: 45, def: 56, spd: 32 }, xpYield: 59, catchRate: 190,
    learnset: [[1, "rempler"], [4, "rankenhieb"], [8, "traumstaub"], [14, "sonnenkraft"], [18, "blattklinge"], [26, "bluetensturm"]],
    description: "Versteckt sich zwischen Baumwurzeln. Sein Hut leuchtet schwach im Dunkeln.",
    habitat: "Flüsterwald", height: 0.5, weight: 4.4, color: "#e85d5d",
  },
  {
    id: "krabbix", dex: 14, name: "Krabbix", types: ["wasser", "gestein"], base: { hp: 38, atk: 66, def: 76, spd: 44 }, xpYield: 62, catchRate: 190,
    learnset: [[1, "kratzer"], [5, "blubberstrahl"], [9, "panzern"], [13, "kieselwurf"], [19, "wellenschlag"], [27, "felssturz"]],
    description: "Schwingt stolz seine Scheren am Strand und sammelt bunte Muscheln.",
    habitat: "Strände", height: 0.4, weight: 9, color: "#f2764b",
  },
  {
    id: "quallina", dex: 15, name: "Quallina", types: ["wasser", "mystik"], base: { hp: 48, atk: 44, def: 64, spd: 56 }, xpYield: 68, catchRate: 150, flying: true,
    learnset: [[1, "blubberstrahl"], [6, "glitzerschrei"], [10, "traumstaub"], [15, "geisterlicht"], [20, "wellenschlag"], [28, "mondschein"]],
    description: "Schwebt wie ein Lampion über der Brandung und summt leise Melodien.",
    habitat: "Meeresküste", height: 0.7, weight: 2.2, color: "#f0a6e6",
  },
  {
    id: "ottilo", dex: 16, name: "Ottilo", types: ["wasser"], base: { hp: 58, atk: 58, def: 48, spd: 66 }, xpYield: 66, catchRate: 150,
    learnset: [[1, "rempler"], [4, "blubberstrahl"], [8, "flitzer"], [13, "biss"], [18, "wellenschlag"], [28, "sturmflut"]],
    description: "Ein verspielter Otter, der seinen Lieblingsstein nie aus den Augen lässt.",
    habitat: "Klarfluss", height: 0.8, weight: 11, color: "#a9704a",
  },
  {
    id: "koikoi", dex: 17, name: "Koikoi", types: ["wasser", "mystik"], base: { hp: 62, atk: 56, def: 62, spd: 64 }, xpYield: 110, catchRate: 75, flying: true,
    learnset: [[1, "blubberstrahl"], [8, "glitzerschrei"], [12, "geisterlicht"], [18, "wellenschlag"], [24, "mondschein"], [30, "sternenregen"]],
    description: "Ein schwebender Koi aus dem Spiegelsee. Er soll Wünsche erhören.",
    habitat: "Spiegelsee", height: 0.9, weight: 7.7, color: "#ff7a45",
  },
  {
    id: "sandino", dex: 18, name: "Sandino", types: ["gestein"], base: { hp: 46, atk: 62, def: 48, spd: 76 }, xpYield: 70, catchRate: 150,
    learnset: [[1, "kratzer"], [6, "kieselwurf"], [11, "flitzer"], [15, "biss"], [21, "felssturz"], [30, "bergzorn"]],
    description: "Ein flinker Wüstengecko, der durch die Dünen taucht wie durch Wasser.",
    habitat: "Goldsand-Wüste & Canyon", height: 0.6, weight: 6, color: "#e9b45c",
  },
  {
    id: "kaktini", dex: 19, name: "Kaktini", types: ["pflanze"], base: { hp: 58, atk: 66, def: 62, spd: 34 }, xpYield: 70, catchRate: 150,
    learnset: [[1, "kratzer"], [5, "rankenhieb"], [10, "panzern"], [15, "blattklinge"], [20, "sonnenkraft"], [28, "bluetensturm"]],
    description: "Ein kleiner Kaktus mit großem Herz. Seine Blüte blüht nur, wenn es glücklich ist.",
    habitat: "Goldsand-Wüste", height: 0.7, weight: 14, color: "#58a65c",
  },
  {
    id: "kiesel", dex: 20, name: "Kiesel", types: ["gestein"], base: { hp: 46, atk: 62, def: 82, spd: 26 }, xpYield: 62, catchRate: 170,
    evolvesTo: { id: "bergolem", level: 20 },
    learnset: [[1, "rempler"], [1, "panzern"], [6, "kieselwurf"], [14, "kopfnuss"], [20, "felssturz"], [30, "bergzorn"]],
    description: "Sieht wie ein gewöhnlicher Stein aus – bis er dich mit großen Augen anblinzelt.",
    habitat: "Canyon & Gebirge", height: 0.4, weight: 20, color: "#9a8f85",
  },
  {
    id: "bergolem", dex: 21, name: "Bergolem", types: ["gestein"], base: { hp: 82, atk: 98, def: 112, spd: 36 }, xpYield: 160, catchRate: 60,
    learnset: [[1, "kieselwurf"], [1, "panzern"], [14, "kopfnuss"], [20, "felssturz"], [26, "anfeuern"], [32, "bergzorn"]],
    description: "Ein sanfter Riese, auf dessen Schultern Moos und kleine Blumen wachsen.",
    habitat: "Entwickelt sich aus Kiesel", height: 1.6, weight: 180, color: "#7d746c",
  },
  {
    id: "flocki", dex: 22, name: "Flocki", types: ["eis"], base: { hp: 52, atk: 58, def: 50, spd: 76 }, xpYield: 74, catchRate: 120,
    learnset: [[1, "kratzer"], [8, "frosthauch"], [12, "flitzer"], [18, "biss"], [22, "eiszapfen"], [32, "schneesturm"]],
    description: "Ein Schneefuchs mit kristallenem Schweif. Seine Pfotenabdrücke funkeln.",
    habitat: "Nebelgipfel-Gebirge", height: 0.6, weight: 7, color: "#dff3ff",
  },
  {
    id: "magmolch", dex: 23, name: "Magmolch", types: ["feuer", "gestein"], base: { hp: 58, atk: 72, def: 58, spd: 50 }, xpYield: 96, catchRate: 90,
    learnset: [[1, "kratzer"], [1, "glutfunke"], [15, "kieselwurf"], [20, "flammenwirbel"], [26, "felssturz"], [32, "inferno"]],
    description: "In seinen Rissen glüht Magma. Es badet genüsslich in Lavapfützen.",
    habitat: "Glutberg", height: 0.8, weight: 33, color: "#4a3030",
  },
  {
    id: "irrlumi", dex: 24, name: "Irrlumi", types: ["mystik"], base: { hp: 42, atk: 56, def: 46, spd: 82 }, xpYield: 80, catchRate: 90, flying: true,
    learnset: [[1, "geisterlicht"], [6, "glitzerschrei"], [12, "traumstaub"], [18, "glutfunke"], [22, "mondschein"], [28, "sternenregen"]],
    description: "Ein schwebendes Laternengeistchen, das nachts verirrten Wanderern den Weg zeigt.",
    habitat: "Nachts überall", height: 0.5, weight: 0.3, color: "#b69cff",
  },
  {
    id: "ignaron", dex: 25, name: "Ignaron", types: ["feuer", "luft"], base: { hp: 106, atk: 104, def: 88, spd: 92 }, xpYield: 270, catchRate: 30, legendary: true, flying: true,
    learnset: [[1, "flammenwirbel"], [1, "fluegelhieb"], [1, "anfeuern"], [30, "inferno"], [36, "wirbelsturm"]],
    description: "Der legendäre Wächter des Glutbergs. Seine Schwingen bringen den Sommer.",
    habitat: "Glutschrein", height: 2.6, weight: 160, color: "#ff5a1f",
  },
  {
    id: "nimbara", dex: 26, name: "Nimbara", types: ["mystik", "wasser"], base: { hp: 102, atk: 92, def: 98, spd: 94 }, xpYield: 270, catchRate: 30, legendary: true, flying: true,
    learnset: [[1, "wellenschlag"], [1, "geisterlicht"], [1, "mondschein"], [30, "sturmflut"], [36, "sternenregen"]],
    description: "Ein Wolkendrache aus alten Sagen. Er zeigt sich nur bei Regen über dem Möwenkap.",
    habitat: "Möwenkap bei Regen", height: 3.2, weight: 90, color: "#7fd6ff",
  },
];

export const SPECIES: Record<string, Species> = Object.fromEntries(list.map((s) => [s.id, s]));
export const DEX_ORDER: string[] = list.map((s) => s.id);
export const STARTERS = ["flammi", "blubbi", "sprossi"];

export interface SpawnEntry {
  species: string;
  weight: number;
  min: number;
  max: number;
  when?: "day" | "night" | "rain";
}

export const SPAWNS: Record<BiomeId, SpawnEntry[]> = {
  meadow: [
    { species: "muemmel", weight: 30, min: 2, max: 7 },
    { species: "piepo", weight: 25, min: 2, max: 7 },
    { species: "woelkli", weight: 14, min: 4, max: 9, when: "day" },
    { species: "voltigel", weight: 12, min: 4, max: 9 },
    { species: "sprossi", weight: 3, min: 5, max: 8 },
    { species: "irrlumi", weight: 20, min: 6, max: 10, when: "night" },
  ],
  village: [
    { species: "muemmel", weight: 30, min: 2, max: 4 },
    { species: "piepo", weight: 25, min: 2, max: 4 },
  ],
  town: [
    { species: "piepo", weight: 30, min: 3, max: 6 },
    { species: "krabbix", weight: 8, min: 4, max: 7 },
  ],
  forest: [
    { species: "pilzo", weight: 30, min: 5, max: 11 },
    { species: "muemmel", weight: 12, min: 5, max: 9 },
    { species: "voltigel", weight: 14, min: 6, max: 11 },
    { species: "sprossi", weight: 6, min: 6, max: 10 },
    { species: "irrlumi", weight: 30, min: 8, max: 13, when: "night" },
  ],
  coast: [
    { species: "krabbix", weight: 30, min: 4, max: 10 },
    { species: "piepo", weight: 15, min: 4, max: 9 },
    { species: "quallina", weight: 15, min: 7, max: 13 },
    { species: "quallina", weight: 20, min: 8, max: 14, when: "rain" },
  ],
  sea: [{ species: "quallina", weight: 30, min: 8, max: 14 }],
  lake: [
    { species: "ottilo", weight: 25, min: 6, max: 11 },
    { species: "blubbi", weight: 6, min: 6, max: 10 },
    { species: "koikoi", weight: 8, min: 10, max: 15 },
    { species: "blubbi", weight: 15, min: 7, max: 11, when: "rain" },
  ],
  river: [
    { species: "ottilo", weight: 30, min: 5, max: 10 },
    { species: "blubbi", weight: 6, min: 5, max: 9 },
    { species: "piepo", weight: 10, min: 4, max: 8 },
  ],
  desert: [
    { species: "sandino", weight: 30, min: 10, max: 17 },
    { species: "kaktini", weight: 30, min: 10, max: 17 },
    { species: "irrlumi", weight: 10, min: 12, max: 16, when: "night" },
  ],
  canyon: [
    { species: "sandino", weight: 25, min: 12, max: 19 },
    { species: "kiesel", weight: 25, min: 11, max: 18 },
    { species: "schwingo", weight: 12, min: 15, max: 20, when: "day" },
  ],
  mountain: [
    { species: "kiesel", weight: 25, min: 13, max: 19 },
    { species: "flocki", weight: 25, min: 13, max: 20 },
    { species: "schwingo", weight: 10, min: 16, max: 22 },
    { species: "bergolem", weight: 4, min: 20, max: 24 },
  ],
  volcano: [
    { species: "magmolch", weight: 30, min: 18, max: 26 },
    { species: "kiesel", weight: 15, min: 16, max: 19 },
    { species: "flammi", weight: 8, min: 12, max: 15 },
  ],
};
