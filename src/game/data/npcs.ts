import type { Outfit } from "../entities/characters";

export interface Npc {
  id: string;
  name: string;
  role: "healer" | "shop" | "trainer" | "talk";
  x: number;
  z: number;
  outfit: Outfit;
  text: string;
  team?: [string, number][];
}

const o = (hair: string, jacket: string, pants: string, hat: string | null, eye: string, long = false): Outfit =>
  ({ skin: "#ffd5b2", hair, jacket, pants, hat, accent: "#ffd23f", eye, long });

export const NPCS: Npc[] = [
  { id: "heiler", name: "Schwester Mina", role: "healer", x: 14.6, z: 23, outfit: o("#ff7fa8", "#ffffff", "#ff8fb0", "#ffffff", "#c0407a", true), text: "Willkommen im Heilhaus! Deine Pocketlings sind wieder putzmunter." },
  { id: "haendler", name: "Händler Bodo", role: "shop", x: -9, z: 39, outfit: o("#6b3f1f", "#3a9a5b", "#5a4632", "#d9a23a", "#3b6e2a"), text: "Fangkapseln und Heiltränke, frisch aus der Werkstatt!" },
  { id: "haendlerin", name: "Händlerin Coco", role: "shop", x: 173, z: 228, outfit: o("#8a3ad0", "#ffb02e", "#4a3a7a", null, "#7a3ad0", true), text: "Hafenpreise! Was darf es sein?" },
  { id: "alt", name: "Opa Kenji", role: "talk", x: -4, z: 18, outfit: o("#e8e8ee", "#6b6fa8", "#3a3a4a", null, "#5a4a3a"), text: "Im Wald spukt Nebulo, am Vulkan glüht Magmok. Und der Leuchtturm im Südwesten? Die Aussicht lohnt sich!" },
  { id: "t_lina", name: "Trainerin Lina", role: "trainer", x: -89, z: -158, outfit: o("#2a2a6a", "#5fb8e8", "#2a3a5a", "#ff6a8a", "#2a70c0", true), text: "Die Bergluft macht stark. Kämpfen wir!", team: [["flaumi", 7], ["kiesling", 8]] },
  { id: "t_taro", name: "Trainer Taro", role: "trainer", x: 205, z: 75, outfit: o("#2b1a12", "#e89a3a", "#7a4a2a", "#f4e2b0", "#8a4a1a"), text: "Sand in den Schuhen, Feuer im Herzen!", team: [["duenix", 10], ["kaktino", 11]] },
  { id: "t_marie", name: "Kapitänin Marie", role: "trainer", x: 156, z: 248, outfit: o("#e8c04a", "#2a5fb0", "#ffffff", "#2a3a7a", "#2a8aa0", true), text: "Ahoi! Zeig mir, ob du seetauglich bist.", team: [["muschli", 11], ["tropfi", 13]] },
  { id: "t_finn", name: "Wärter Finn", role: "trainer", x: -169, z: 279, outfit: o("#c0502a", "#f2d22e", "#33404a", "#f2d22e", "#3a7a5a"), text: "Mein Licht weist Schiffen den Weg. Und Herausforderern!", team: [["wollblitz", 14], ["flaumi", 14], ["muschli", 15]] },
  { id: "t_ryu", name: "Meister Ryu", role: "trainer", x: 232, z: -168, outfit: o("#101018", "#7a1f2a", "#1f1a22", null, "#c02a2a"), text: "Nur wer dem Glutkegel trotzt, ist ein Meister.", team: [["duenix", 18], ["magmok", 19], ["funkel", 20]] },
];

export const PRICES = { capsule: 60, potion: 90 };
