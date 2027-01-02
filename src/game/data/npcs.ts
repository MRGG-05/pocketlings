import type { Appearance } from "../types";
import { ARENAS, arenaPeople, LEADER_SPOT } from "./arenas";

export type NpcRole = "professor" | "healer" | "shop" | "trainer" | "talk" | "shrine";

export interface NpcDef {
  id: string;
  name: string;
  role: NpcRole;
  x: number;
  z: number;
  facing: number;
  look: Appearance;
  headwear?: "cap" | "straw" | "none" | "hood";
  lines: string[];
  team?: { species: string; level: number }[];
  badge?: string;
  reward?: number;
  winLine?: string;
}

export const BADGES: Record<string, { name: string; icon: string }> = {
  wald: { name: "Waldsiegel", icon: "🌳" },
  welle: { name: "Wellensiegel", icon: "🌊" },
  sand: { name: "Sandsiegel", icon: "🏜️" },
  frost: { name: "Frostsiegel", icon: "🏔️" },
  blitz: { name: "Blitzsiegel", icon: "⚡" },
  nebel: { name: "Nebelsiegel", icon: "🔮" },
  glut: { name: "Glutsiegel", icon: "🔥" },
  kristall: { name: "Kristallsiegel", icon: "❄️" },
};

const skin = "#ffd9b8";

export const NPCS: NpcDef[] = [
  {
    id: "professor", name: "Professorin Ume", role: "professor", x: -13, z: 49, facing: 0.6,
    look: { hair: "#8a5a9e", jacket: "#f7f7fb", cap: "#8a5a9e", skin }, headwear: "none",
    lines: ["Willkommen in der Region Hanami! Hier leben Menschen und Pokemuns Seite an Seite."],
  },
  {
    id: "healer_village", name: "Heilerin Hana", role: "healer", x: 15, z: 50.5, facing: 0,
    look: { hair: "#e86f9a", jacket: "#ffb3c7", cap: "#ffffff", skin }, headwear: "hood",
    lines: ["Ruh dich aus! Ich päpple deine Pokemuns wieder auf."],
  },
  {
    id: "shop_village", name: "Händler Kenji", role: "shop", x: 20.5, z: 66, facing: -1.4,
    look: { hair: "#2b2b35", jacket: "#2f86f6", cap: "#1d4ed8", skin: "#f1c49b" }, headwear: "cap",
    lines: ["Fangkugeln, Tränke, alles frisch eingetroffen!"],
  },
  {
    id: "villager_lio", name: "Lio", role: "talk", x: -6, z: 72, facing: 2.6,
    look: { hair: "#c9792f", jacket: "#34c178", cap: "#34c178", skin }, headwear: "straw",
    lines: [
      "Pokemuns verstecken sich im hohen Gras. Lauf hindurch – dort kann dich jederzeit eines überraschen!",
      "Schwäche ein wildes Pokemun, bevor du eine Fangkugel wirfst. Schlaf und Paralyse helfen auch!",
      "Nachts kommen geheimnisvolle Pokemuns heraus …",
    ],
  },
  {
    id: "villager_mei", name: "Oma Mei", role: "talk", x: 6, z: 58, facing: -0.9,
    look: { hair: "#d9d9e3", jacket: "#b85c8a", cap: "#b85c8a", skin }, headwear: "none",
    lines: [
      "Im Frühling blüht ganz Sakurahain rosa. Gibt es etwas Schöneres?",
      "Wenn der Regen kommt, spiegelt sich der Himmel in jeder Pfütze.",
    ],
  },
  {
    id: "rin", name: "Wanderin Rin", role: "trainer", x: -150, z: 38, facing: 1.6,
    look: { hair: "#5b3a29", jacket: "#f97316", cap: "#fb923c", skin }, headwear: "cap",
    lines: ["He! Du siehst aus, als hättest du Lust auf einen Kampf!"],
    team: [{ species: "muemmel", level: 6 }, { species: "piepo", level: 7 }],
    reward: 350, winLine: "Wow, du und dein Team seid wirklich eingespielt!",
  },
  {
    id: "taro", name: "Förster Taro", role: "trainer", x: -288, z: 12, facing: 1.6,
    look: { hair: "#3b2a1a", jacket: "#2f7d4a", cap: "#6b4f2a", skin: "#e9b98e" }, headwear: "straw",
    lines: ["Der Wald prüft jeden. Zeig mir, dass du auf ihn achtest – im Kampf!"],
    team: [{ species: "pilzo", level: 9 }, { species: "voltigel", level: 10 }, { species: "sprossi", level: 12 }],
    badge: "wald", reward: 900, winLine: "Du hast das Herz eines Försters. Nimm das Waldsiegel!",
  },
  {
    id: "mika", name: "Kapitänin Mika", role: "trainer", x: -58, z: 436, facing: Math.PI,
    look: { hair: "#1d3c78", jacket: "#1e40af", cap: "#f8fafc", skin: "#f3c7a0" }, headwear: "cap",
    lines: ["Ahoi! Wer die Wellen nicht fürchtet, darf gegen mich antreten!"],
    team: [{ species: "krabbix", level: 13 }, { species: "quallina", level: 14 }, { species: "ottilo", level: 15 }],
    badge: "welle", reward: 1400, winLine: "Volle Fahrt voraus! Das Wellensiegel gehört dir.",
  },
  {
    id: "ravi", name: "Forscher Ravi", role: "trainer", x: 424, z: 46, facing: -1.6,
    look: { hair: "#121212", jacket: "#d6a756", cap: "#f4e1b5", skin: "#c98f62" }, headwear: "hood",
    lines: ["Unter dem Sand schlummern alte Geheimnisse. Aber zuerst: ein Kampf!"],
    team: [{ species: "kaktini", level: 16 }, { species: "sandino", level: 17 }, { species: "kiesel", level: 18 }],
    badge: "sand", reward: 1800, winLine: "Beeindruckend! Dieses Sandsiegel soll dich begleiten.",
  },
  {
    id: "sora", name: "Kletterer Sora", role: "trainer", x: 336, z: 236, facing: -0.4,
    look: { hair: "#e8c14c", jacket: "#e23b4e", cap: "#e23b4e", skin }, headwear: "cap",
    lines: ["Der Canyon hallt wider vom Jubel der Sieger. Bist du einer?"],
    team: [{ species: "piepo", level: 14 }, { species: "sandino", level: 16 }],
    reward: 800, winLine: "Das hallt jetzt noch lange nach!",
  },
  {
    id: "yuki", name: "Bergsteigerin Yuki", role: "trainer", x: -30, z: -352, facing: 0,
    look: { hair: "#e9f6ff", jacket: "#38bdf8", cap: "#0ea5e9", skin }, headwear: "hood",
    lines: ["Die Luft hier oben ist dünn und klar. Dein Kampfgeist auch?"],
    team: [{ species: "flocki", level: 19 }, { species: "schwingo", level: 20 }, { species: "bergolem", level: 22 }],
    badge: "frost", reward: 2400, winLine: "Du hast den Gipfel erreicht. Das Frostsiegel ist dein!",
  },
  {
    id: "healer_town", name: "Heiler Jun", role: "healer", x: -82, z: 384, facing: 0.4,
    look: { hair: "#4b5563", jacket: "#ffb3c7", cap: "#ffffff", skin }, headwear: "hood",
    lines: ["Die Meeresluft tut gut – und deinen Pokemuns auch!"],
  },
  {
    id: "shop_town", name: "Händlerin Nami", role: "shop", x: -40, z: 381, facing: -0.5,
    look: { hair: "#0f766e", jacket: "#14b8a6", cap: "#0d9488", skin }, headwear: "straw",
    lines: ["Frisch vom Hafen: alles, was Abenteurer brauchen."],
  },
  {
    id: "fisher", name: "Angler Ken", role: "talk", x: -98, z: -108, facing: -2.2,
    look: { hair: "#8b8b8b", jacket: "#5b7a3a", cap: "#7c6a46", skin: "#e2b08a" }, headwear: "straw",
    lines: [
      "Im Spiegelsee schwimmen schwebende Koikoi. Man sagt, sie erfüllen Wünsche.",
      "Bei Regen kommen die Blubbi aus dem Schilf.",
    ],
  },
  {
    id: "keeper", name: "Leuchtturmwärter Oto", role: "talk", x: 213, z: 456, facing: -0.6,
    look: { hair: "#f1f1f1", jacket: "#1f2a44", cap: "#1f2a44", skin: "#e2b08a" }, headwear: "cap",
    lines: [
      "Willkommen am Möwenkap! Nachts weist mein Licht den Schiffen den Weg.",
      "Wenn du genug Siegel trägst und es regnet, tanzt manchmal ein Wolkendrache über dem Meer …",
    ],
  },
  {
    id: "shrine", name: "Glutschrein", role: "shrine", x: 268, z: -200, facing: 0,
    look: { hair: "#000000", jacket: "#000000", cap: "#000000", skin }, headwear: "none",
    lines: ["Eine warme Glut pulsiert im Schrein."],
  },
];

// The older leaders now wait in their arenas; arena trainers and new townsfolk join.
for (const a of ARENAS) {
  const leader = NPCS.find((n) => n.id === a.leader);
  if (leader) Object.assign(leader, LEADER_SPOT(a), { facing: a.face });
}
NPCS.push(...arenaPeople());
