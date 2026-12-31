export type ItemKind = "ball" | "heal" | "revive" | "cure" | "levelup";

export interface Item {
  id: string;
  name: string;
  icon: string;
  kind: ItemKind;
  value: number;
  price: number;
  description: string;
}

const list: Item[] = [
  { id: "kugel", name: "Fangkugel", icon: "🔴", kind: "ball", value: 1, price: 200, description: "Fängt wilde Pocketlings." },
  { id: "superkugel", name: "Superkugel", icon: "🔵", kind: "ball", value: 1.6, price: 600, description: "Höhere Fangchance als die Fangkugel." },
  { id: "ultrakugel", name: "Ultrakugel", icon: "🟡", kind: "ball", value: 2.3, price: 1200, description: "Sehr hohe Fangchance." },
  { id: "trank", name: "Heiltrank", icon: "🧪", kind: "heal", value: 30, price: 250, description: "Heilt 30 KP." },
  { id: "supertrank", name: "Supertrank", icon: "⚗️", kind: "heal", value: 80, price: 600, description: "Heilt 80 KP." },
  { id: "hypertrank", name: "Hypertrank", icon: "🍶", kind: "heal", value: 200, price: 1300, description: "Heilt 200 KP." },
  { id: "beleber", name: "Beleber", icon: "✨", kind: "revive", value: 0.5, price: 1500, description: "Weckt ein besiegtes Pocketling mit halben KP." },
  { id: "kraut", name: "Heilkraut", icon: "🌿", kind: "cure", value: 0, price: 200, description: "Heilt alle Statusprobleme." },
  { id: "bonbon", name: "Wunderbonbon", icon: "🍬", kind: "levelup", value: 1, price: 0, description: "Erhöht das Level um 1." },
];

export const ITEMS: Record<string, Item> = Object.fromEntries(list.map((i) => [i.id, i]));
export const SHOP_ITEMS = ["kugel", "superkugel", "ultrakugel", "trank", "supertrank", "hypertrank", "beleber", "kraut"];
