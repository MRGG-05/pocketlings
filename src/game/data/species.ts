import type { BiomeId, ElementType } from "../types";
import { buildMoreSpecies, MORE_SPAWNS } from "./species-more";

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
    id: "ignaron", dex: 25, name: "Ignaron", types: ["feuer", "luft"], base: { hp: 106, atk: 104, def: 88, spd: 92 }, xpYield: 270, catchRate: 5, legendary: true, flying: true,
    learnset: [[1, "flammenwirbel"], [1, "fluegelhieb"], [1, "anfeuern"], [30, "inferno"], [36, "wirbelsturm"]],
    description: "Der legendäre Wächter des Glutbergs. Seine Schwingen bringen den Sommer.",
    habitat: "Glutschrein", height: 2.6, weight: 160, color: "#ff5a1f",
  },
  {
    id: "nimbara", dex: 26, name: "Nimbara", types: ["mystik", "wasser"], base: { hp: 102, atk: 92, def: 98, spd: 94 }, xpYield: 270, catchRate: 5, legendary: true, flying: true,
    learnset: [[1, "wellenschlag"], [1, "geisterlicht"], [1, "mondschein"], [30, "sturmflut"], [36, "sternenregen"]],
    description: "Ein Wolkendrache aus alten Sagen. Er zeigt sich nur bei Regen über dem Möwenkap.",
    habitat: "Möwenkap bei Regen", height: 3.2, weight: 90, color: "#7fd6ff",
  },
  {
    id: "quakki", dex: 27, name: "Quakki", types: ["wasser"], base: { hp: 48, atk: 50, def: 46, spd: 58 }, xpYield: 62, catchRate: 170, evolvesTo: { id: "quakron", level: 18 },
    learnset: [[1, "rempler"], [4, "blubberstrahl"], [9, "flitzer"], [13, "glitzerschrei"], [18, "wellenschlag"], [28, "sturmflut"]],
    description: "Ein fröhlicher Laubfrosch. Sein Quaken kündigt den nächsten Regenschauer an.",
    habitat: "Spiegelsee & Klarfluss", height: 0.4, weight: 3.2, color: "#74d24c",
  },
  {
    id: "quakron", dex: 28, name: "Quakron", types: ["wasser", "pflanze"], base: { hp: 80, atk: 72, def: 68, spd: 66 }, xpYield: 145, catchRate: 75,
    learnset: [[1, "rempler"], [1, "blubberstrahl"], [18, "rankenhieb"], [22, "wellenschlag"], [26, "blattklinge"], [32, "sturmflut"]],
    description: "Trägt stolz ein Seerosenblatt mit Blüte. Man nennt es den König des Spiegelsees.",
    habitat: "Entwickelt sich aus Quakki", height: 1.1, weight: 27, color: "#2f9e54",
  },
  {
    id: "falterin", dex: 29, name: "Falterin", types: ["luft", "pflanze"], base: { hp: 52, atk: 58, def: 46, spd: 84 }, xpYield: 88, catchRate: 110, flying: true,
    learnset: [[1, "windstoss"], [5, "rankenhieb"], [10, "traumstaub"], [15, "blattklinge"], [22, "wirbelsturm"], [28, "bluetensturm"]],
    description: "Ihre bunten Flügel verstreuen Blütenstaub, aus dem neue Blumen wachsen.",
    habitat: "Blumenwiesen & Wald", height: 0.6, weight: 1.1, color: "#ff6fae",
  },
  {
    id: "eulina", dex: 30, name: "Eulina", types: ["mystik", "luft"], base: { hp: 62, atk: 66, def: 56, spd: 70 }, xpYield: 92, catchRate: 90, flying: true,
    learnset: [[1, "geisterlicht"], [6, "windstoss"], [12, "traumstaub"], [18, "fluegelhieb"], [24, "mondschein"], [30, "sternenregen"]],
    description: "Eine weise kleine Eule. Sie liest Träume und wacht nachts über den Wald.",
    habitat: "Flüsterwald bei Nacht", height: 0.7, weight: 5.4, color: "#6c58a6",
  },
  {
    id: "schildi", dex: 31, name: "Schildi", types: ["wasser", "gestein"], base: { hp: 54, atk: 54, def: 86, spd: 30 }, xpYield: 80, catchRate: 140,
    learnset: [[1, "rempler"], [1, "panzern"], [6, "blubberstrahl"], [12, "kieselwurf"], [19, "wellenschlag"], [27, "felssturz"]],
    description: "Auf ihrem Panzer wächst ein kleiner Garten. Sie hat es niemals eilig.",
    habitat: "Strände & Spiegelsee", height: 0.5, weight: 16, color: "#2f8f7a",
  },
  {
    id: "frostino", dex: 32, name: "Frostino", types: ["eis", "wasser"], base: { hp: 58, atk: 56, def: 60, spd: 50 }, xpYield: 82, catchRate: 130,
    learnset: [[1, "rempler"], [4, "frosthauch"], [10, "blubberstrahl"], [16, "eiszapfen"], [22, "panzern"], [30, "schneesturm"]],
    description: "Ein Pinguin mit rotem Schal, der die steilsten Hänge auf dem Bauch hinabrutscht.",
    habitat: "Nebelgipfel-Gebirge", height: 0.6, weight: 9.5, color: "#2f4f86",
  },
  {
    id: "buddl", dex: 33, name: "Buddl", types: ["gestein", "normal"], base: { hp: 50, atk: 68, def: 50, spd: 48 }, xpYield: 68, catchRate: 170,
    learnset: [[1, "kratzer"], [5, "kieselwurf"], [10, "biss"], [16, "kopfnuss"], [22, "felssturz"], [30, "bergzorn"]],
    description: "Ein Maulwurf mit Grubenhelm. Seine Tunnel reichen bis unter das Dorf.",
    habitat: "Wiesen & Canyon", height: 0.5, weight: 11, color: "#7d5a48",
  },
  {
    id: "skorpi", dex: 34, name: "Skorpi", types: ["gestein"], base: { hp: 48, atk: 74, def: 62, spd: 58 }, xpYield: 88, catchRate: 120,
    learnset: [[1, "kratzer"], [6, "kieselwurf"], [11, "anfeuern"], [17, "biss"], [23, "felssturz"], [31, "bergzorn"]],
    description: "Sein Stachel leuchtet in der Wüstennacht. Es ist wehrhaft, aber sehr treu.",
    habitat: "Goldsand-Wüste & Canyon", height: 0.6, weight: 13, color: "#d5703c",
  },
  {
    id: "wurzli", dex: 35, name: "Wurzli", types: ["pflanze", "mystik"], base: { hp: 70, atk: 58, def: 72, spd: 30 }, xpYield: 84, catchRate: 120,
    learnset: [[1, "rempler"], [5, "rankenhieb"], [10, "panzern"], [14, "traumstaub"], [18, "sonnenkraft"], [24, "blattklinge"], [30, "bluetensturm"]],
    description: "Ein wandelnder Baumstumpf. Wo es rastet, sprießen über Nacht Pilze.",
    habitat: "Flüsterwald", height: 0.8, weight: 22, color: "#9a6b45",
  },
  {
    id: "seesti", dex: 36, name: "Seesti", types: ["wasser", "mystik"], base: { hp: 52, atk: 52, def: 58, spd: 52 }, xpYield: 72, catchRate: 150,
    learnset: [[1, "blubberstrahl"], [6, "glitzerschrei"], [11, "geisterlicht"], [17, "wellenschlag"], [23, "mondschein"], [30, "sternenregen"]],
    description: "Ein Seestern, dessen Spitzen wie kleine Sterne funkeln, wenn er träumt.",
    habitat: "Strände & Azurmeer", height: 0.5, weight: 4.8, color: "#ff7488",
  },
  {
    id: "dracli", dex: 37, name: "Dracli", types: ["feuer", "luft"], base: { hp: 60, atk: 74, def: 56, spd: 68 }, xpYield: 110, catchRate: 60,
    learnset: [[1, "kratzer"], [5, "glutfunke"], [10, "windstoss"], [15, "biss"], [20, "flammenwirbel"], [26, "fluegelhieb"], [34, "inferno"]],
    description: "Ein junger Drache, der noch fliegen übt. Niest er, fliegen die Funken.",
    habitat: "Glutberg", height: 0.9, weight: 19, color: "#ee5a32",
  },
  {
    id: "waschi", dex: 38, name: "Waschi", types: ["normal"], base: { hp: 56, atk: 60, def: 50, spd: 70 }, xpYield: 72, catchRate: 160,
    learnset: [[1, "kratzer"], [5, "flitzer"], [9, "glitzerschrei"], [14, "biss"], [20, "kopfnuss"], [26, "anfeuern"]],
    description: "Ein neugieriger Waschbär. Nachts durchstöbert er die Marktstände.",
    habitat: "Dörfer bei Nacht", height: 0.6, weight: 8.2, color: "#9698a8",
  },
  {
    id: "glimmo", dex: 39, name: "Glimmo", types: ["elektro"], base: { hp: 44, atk: 50, def: 46, spd: 68 }, xpYield: 66, catchRate: 170,
    learnset: [[1,  "rempler"],  [4,  "funkenschlag"],  [9,  "glitzerschrei"],  [14,  "flitzer"],  [19,  "blitzball"],  [30,  "donnerkrone"]],
    description: "Sein leuchtender Hinterleib blinkt im Takt seiner Laune. Nachts weist es Wanderern den Weg.",
    habitat: "Blumenwiesen & Flüsterwald (nachts)", height: 0.4, weight: 2, color: "#ffe45c",
  },
  {
    id: "wollbit", dex: 40, name: "Wollbit", types: ["elektro",  "normal"], base: { hp: 60, atk: 44, def: 58, spd: 42 }, xpYield: 64, catchRate: 190,
    learnset: [[1,  "rempler"],  [4,  "glitzerschrei"],  [8,  "funkenschlag"],  [13,  "panzern"],  [18,  "kopfnuss"],  [24,  "blitzball"]],
    description: "In seiner weichen Wolle knistert Strom. Streichle es lieber nur mit Gummihandschuhen.",
    habitat: "Blumenwiesen & Sakurahain", height: 0.6, weight: 12, color: "#ffe9b0",
  },
  {
    id: "pingolino", dex: 41, name: "Pingolino", types: ["eis",  "wasser"], base: { hp: 54, atk: 50, def: 54, spd: 44 }, xpYield: 68, catchRate: 150,
    learnset: [[1,  "rempler"],  [4,  "frosthauch"],  [9,  "blubberstrahl"],  [15,  "panzern"],  [20,  "eiszapfen"],  [30,  "schneesturm"]],
    description: "Es rutscht am liebsten auf dem Bauch – im Schnee wie im Sand.",
    habitat: "Küste & Nebelgipfel", height: 0.5, weight: 9, color: "#5a9cff",
  },
  {
    id: "bambu", dex: 42, name: "Bambu", types: ["pflanze",  "normal"], base: { hp: 66, atk: 58, def: 56, spd: 36 }, xpYield: 70, catchRate: 140,
    learnset: [[1,  "kratzer"],  [5,  "rankenhieb"],  [10,  "anfeuern"],  [14,  "blattklinge"],  [19,  "kopfnuss"],  [30,  "bluetensturm"]],
    description: "Ein gemütlicher Bär, der sein Blatt niemals hergibt.",
    habitat: "Flüsterwald", height: 0.7, weight: 18, color: "#7fcf5a",
  },
  {
    id: "lavling", dex: 43, name: "Lavling", types: ["feuer",  "gestein"], base: { hp: 46, atk: 60, def: 66, spd: 34 }, xpYield: 72, catchRate: 120,
    learnset: [[1,  "rempler"],  [1,  "glutfunke"],  [10,  "kieselwurf"],  [16,  "panzern"],  [22,  "flammenwirbel"],  [28,  "felssturz"],  [36,  "inferno"]],
    description: "Durch die Ritzen seiner Steinhaut schimmert flüssige Glut.",
    habitat: "Glutberg & Rotfels-Canyon", height: 0.5, weight: 24, color: "#ff7a2a",
  },
  {
    id: "tintling", dex: 44, name: "Tintling", types: ["wasser"], base: { hp: 50, atk: 56, def: 48, spd: 56 }, xpYield: 66, catchRate: 160,
    learnset: [[1,  "rempler"],  [4,  "blubberstrahl"],  [9,  "glitzerschrei"],  [15,  "biss"],  [20,  "wellenschlag"],  [30,  "sturmflut"]],
    description: "Sechs flinke Arme und zwei große Augen: Nichts am Strand entgeht ihm.",
    habitat: "Küste, Meer & Spiegelsee", height: 0.5, weight: 5, color: "#e4548e",
  },
  {
    id: "flatti", dex: 45, name: "Flatti", types: ["mystik",  "luft"], base: { hp: 46, atk: 52, def: 42, spd: 72 }, xpYield: 68, catchRate: 150, flying: true,
    learnset: [[1,  "windstoss"],  [1,  "glitzerschrei"],  [8,  "biss"],  [13,  "geisterlicht"],  [19,  "fluegelhieb"],  [26,  "sternenregen"]],
    description: "Es flattert erst los, wenn der Mond aufgeht.",
    habitat: "Wald & Gebirge (nachts)", height: 0.4, weight: 3, color: "#8a66d8",
  },
  {
    id: "kristelli", dex: 46, name: "Kristelli", types: ["gestein",  "mystik"], base: { hp: 58, atk: 46, def: 78, spd: 24 }, xpYield: 74, catchRate: 110,
    learnset: [[1,  "rempler"],  [1,  "panzern"],  [8,  "kieselwurf"],  [14,  "geisterlicht"],  [21,  "felssturz"],  [30,  "sternenregen"]],
    description: "In den Kristallen auf seinem Haus bricht sich das Licht zu kleinen Regenbogen.",
    habitat: "Canyon & Nebelgipfel", height: 0.5, weight: 16, color: "#8a74cc",
  },
  {
    id: "summsi", dex: 47, name: "Summsi", types: ["pflanze",  "luft"], base: { hp: 44, atk: 56, def: 40, spd: 74 }, xpYield: 62, catchRate: 190, flying: true,
    learnset: [[1,  "rempler"],  [4,  "windstoss"],  [8,  "rankenhieb"],  [13,  "fluegelhieb"],  [18,  "blattklinge"],  [28,  "wirbelsturm"]],
    description: "Trägt immer eine Blüte bei sich. Wo es summt, ist der Frühling nicht weit.",
    habitat: "Blumenwiesen", height: 0.4, weight: 2, color: "#ffc414",
  },
  {
    id: "wuehli", dex: 48, name: "Wühli", types: ["gestein"], base: { hp: 52, atk: 64, def: 46, spd: 50 }, xpYield: 64, catchRate: 170,
    learnset: [[1,  "kratzer"],  [6,  "kieselwurf"],  [11,  "anfeuern"],  [16,  "biss"],  [22,  "felssturz"],  [32,  "bergzorn"]],
    description: "Gräbt schneller, als du „Hallo“ sagen kannst. Seine Hügel findet man überall.",
    habitat: "Wiesen, Wüste & Canyon", height: 0.4, weight: 8, color: "#a07a4e",
  },
  {
    id: "lichtel", dex: 49, name: "Lichtel", types: ["mystik",  "feuer"], base: { hp: 48, atk: 62, def: 44, spd: 58 }, xpYield: 78, catchRate: 90,
    learnset: [[1,  "glutfunke"],  [1,  "glitzerschrei"],  [9,  "geisterlicht"],  [14,  "traumstaub"],  [20,  "flammenwirbel"],  [30,  "sternenregen"]],
    description: "Ein schüchterner Kerzengeist. Seine Flamme brennt nur, wenn niemand pustet.",
    habitat: "Azurhafen & Sakurahain (nachts)", height: 0.6, weight: 1, color: "#b39be8",
  },
  {
    id: "krokli", dex: 50, name: "Krokli", types: ["wasser"], base: { hp: 56, atk: 66, def: 54, spd: 40 }, xpYield: 68, catchRate: 150,
    learnset: [[1,  "kratzer"],  [1,  "blubberstrahl"],  [9,  "biss"],  [15,  "panzern"],  [20,  "wellenschlag"],  [30,  "sturmflut"]],
    description: "Grinst mit allen Zähnen – meint es aber meistens gut.",
    habitat: "Klarfluss & Spiegelsee", height: 0.6, weight: 11, color: "#38b058",
  },
];

list.push(...buildMoreSpecies(list.length + 1));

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
  snow: [],
  autumn: [],
  heath: [],
  swamp: [],
  island: [],
  ash: [],
  meadow: [
    { species: "glimmo", weight: 14, min: 5, max: 9, when: "night" },
    { species: "wollbit", weight: 16, min: 4, max: 9 },
    { species: "summsi", weight: 14, min: 4, max: 9, when: "day" },
    { species: "wuehli", weight: 8, min: 5, max: 10 },
    { species: "falterin", weight: 10, min: 4, max: 9, when: "day" },
    { species: "buddl", weight: 9, min: 4, max: 9 },
    { species: "muemmel", weight: 30, min: 2, max: 7 },
    { species: "piepo", weight: 25, min: 2, max: 7 },
    { species: "woelkli", weight: 14, min: 4, max: 9, when: "day" },
    { species: "voltigel", weight: 12, min: 4, max: 9 },
    { species: "sprossi", weight: 3, min: 5, max: 8 },
    { species: "irrlumi", weight: 20, min: 6, max: 10, when: "night" },
  ],
  village: [
    { species: "wollbit", weight: 10, min: 2, max: 5 },
    { species: "lichtel", weight: 10, min: 3, max: 6, when: "night" },
    { species: "waschi", weight: 14, min: 3, max: 6, when: "night" },
    { species: "muemmel", weight: 30, min: 2, max: 4 },
    { species: "piepo", weight: 25, min: 2, max: 4 },
  ],
  town: [
    { species: "lichtel", weight: 8, min: 4, max: 7, when: "night" },
    { species: "pingolino", weight: 6, min: 4, max: 8 },
    { species: "waschi", weight: 10, min: 4, max: 7, when: "night" },
    { species: "seesti", weight: 6, min: 4, max: 8 },
    { species: "piepo", weight: 30, min: 3, max: 6 },
    { species: "krabbix", weight: 8, min: 4, max: 7 },
  ],
  forest: [
    { species: "bambu", weight: 12, min: 6, max: 11 },
    { species: "flatti", weight: 14, min: 8, max: 13, when: "night" },
    { species: "glimmo", weight: 10, min: 6, max: 11, when: "night" },
    { species: "summsi", weight: 6, min: 6, max: 10, when: "day" },
    { species: "wurzli", weight: 12, min: 6, max: 11 },
    { species: "eulina", weight: 22, min: 8, max: 13, when: "night" },
    { species: "falterin", weight: 7, min: 6, max: 10, when: "day" },
    { species: "waschi", weight: 8, min: 5, max: 10 },
    { species: "pilzo", weight: 30, min: 5, max: 11 },
    { species: "muemmel", weight: 12, min: 5, max: 9 },
    { species: "voltigel", weight: 14, min: 6, max: 11 },
    { species: "sprossi", weight: 6, min: 6, max: 10 },
    { species: "irrlumi", weight: 30, min: 8, max: 13, when: "night" },
  ],
  coast: [
    { species: "tintling", weight: 14, min: 6, max: 12 },
    { species: "pingolino", weight: 10, min: 6, max: 12 },
    { species: "schildi", weight: 14, min: 6, max: 12 },
    { species: "seesti", weight: 14, min: 5, max: 11 },
    { species: "krabbix", weight: 30, min: 4, max: 10 },
    { species: "piepo", weight: 15, min: 4, max: 9 },
    { species: "quallina", weight: 15, min: 7, max: 13 },
    { species: "quallina", weight: 20, min: 8, max: 14, when: "rain" },
  ],
  sea: [
    { species: "tintling", weight: 14, min: 8, max: 14 },
    { species: "quallina", weight: 30, min: 8, max: 14 },
    { species: "seesti", weight: 8, min: 8, max: 13 },
  ],
  lake: [
    { species: "krokli", weight: 10, min: 6, max: 11 },
    { species: "tintling", weight: 8, min: 6, max: 11 },
    { species: "quakki", weight: 20, min: 4, max: 9 },
    { species: "schildi", weight: 7, min: 6, max: 11 },
    { species: "quakki", weight: 14, min: 6, max: 11, when: "rain" },
    { species: "ottilo", weight: 25, min: 6, max: 11 },
    { species: "blubbi", weight: 6, min: 6, max: 10 },
    { species: "koikoi", weight: 8, min: 10, max: 15 },
    { species: "blubbi", weight: 15, min: 7, max: 11, when: "rain" },
  ],
  river: [
    { species: "krokli", weight: 12, min: 5, max: 10 },
    { species: "quakki", weight: 16, min: 4, max: 9 },
    { species: "ottilo", weight: 30, min: 5, max: 10 },
    { species: "blubbi", weight: 6, min: 5, max: 9 },
    { species: "piepo", weight: 10, min: 4, max: 8 },
  ],
  desert: [
    { species: "wuehli", weight: 12, min: 11, max: 16 },
    { species: "skorpi", weight: 14, min: 11, max: 17 },
    { species: "sandino", weight: 30, min: 10, max: 17 },
    { species: "kaktini", weight: 30, min: 10, max: 17 },
    { species: "irrlumi", weight: 10, min: 12, max: 16, when: "night" },
  ],
  canyon: [
    { species: "kristelli", weight: 10, min: 12, max: 18 },
    { species: "lavling", weight: 8, min: 14, max: 19 },
    { species: "wuehli", weight: 8, min: 11, max: 17 },
    { species: "skorpi", weight: 9, min: 12, max: 18 },
    { species: "buddl", weight: 10, min: 11, max: 17 },
    { species: "sandino", weight: 25, min: 12, max: 19 },
    { species: "kiesel", weight: 25, min: 11, max: 18 },
    { species: "schwingo", weight: 12, min: 15, max: 20, when: "day" },
  ],
  mountain: [
    { species: "pingolino", weight: 12, min: 13, max: 19 },
    { species: "kristelli", weight: 12, min: 13, max: 20 },
    { species: "flatti", weight: 10, min: 14, max: 20, when: "night" },
    { species: "frostino", weight: 20, min: 13, max: 19 },
    { species: "kiesel", weight: 25, min: 13, max: 19 },
    { species: "flocki", weight: 25, min: 13, max: 20 },
    { species: "schwingo", weight: 10, min: 16, max: 22 },
    { species: "bergolem", weight: 4, min: 20, max: 24 },
  ],
  volcano: [
    { species: "lavling", weight: 20, min: 18, max: 26 },
    { species: "lichtel", weight: 8, min: 18, max: 24, when: "night" },
    { species: "dracli", weight: 6, min: 20, max: 26 },
    { species: "magmolch", weight: 30, min: 18, max: 26 },
    { species: "kiesel", weight: 15, min: 16, max: 19 },
    { species: "flammi", weight: 8, min: 12, max: 15 },
  ],
};

for (const [biome, entries] of Object.entries(MORE_SPAWNS) as [BiomeId, SpawnEntry[]][]) SPAWNS[biome] = [...SPAWNS[biome], ...entries];
