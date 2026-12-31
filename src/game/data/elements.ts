import type { ElementType, StatusId } from "../types";

export const ELEMENTS: Record<ElementType, { name: string; color: string; icon: string }> = {
  normal: { name: "Normal", color: "#a8a29e", icon: "⭐" },
  feuer: { name: "Feuer", color: "#f4652a", icon: "🔥" },
  wasser: { name: "Wasser", color: "#2f86f6", icon: "💧" },
  pflanze: { name: "Pflanze", color: "#2fb457", icon: "🍃" },
  elektro: { name: "Elektro", color: "#f2b705", icon: "⚡" },
  gestein: { name: "Gestein", color: "#a0703a", icon: "⛰️" },
  luft: { name: "Luft", color: "#46b9ee", icon: "🌀" },
  eis: { name: "Eis", color: "#4fd1d9", icon: "❄️" },
  mystik: { name: "Mystik", color: "#a45ee5", icon: "🔮" },
};

const CHART: Record<ElementType, { strong: ElementType[]; weak: ElementType[] }> = {
  normal: { strong: [], weak: ["gestein"] },
  feuer: { strong: ["pflanze", "eis"], weak: ["feuer", "wasser", "gestein"] },
  wasser: { strong: ["feuer", "gestein"], weak: ["wasser", "pflanze"] },
  pflanze: { strong: ["wasser", "gestein"], weak: ["feuer", "pflanze", "luft"] },
  elektro: { strong: ["wasser", "luft"], weak: ["pflanze", "elektro", "gestein"] },
  gestein: { strong: ["feuer", "eis", "luft"], weak: ["pflanze", "gestein"] },
  luft: { strong: ["pflanze", "mystik"], weak: ["elektro", "gestein"] },
  eis: { strong: ["pflanze", "luft", "gestein"], weak: ["feuer", "wasser", "eis"] },
  mystik: { strong: ["mystik", "elektro"], weak: ["gestein", "normal"] },
};

export function effectiveness(attack: ElementType, defender: ElementType[]): number {
  return defender.reduce((acc, type) => {
    if (CHART[attack].strong.includes(type)) return acc * 2;
    if (CHART[attack].weak.includes(type)) return acc * 0.5;
    return acc;
  }, 1);
}

export const STATUS_INFO: Record<StatusId, { short: string; color: string; name: string }> = {
  burn: { short: "BRT", color: "#ea580c", name: "Verbrennung" },
  paralyze: { short: "PAR", color: "#ca8a04", name: "Paralyse" },
  sleep: { short: "SLF", color: "#64748b", name: "Schlaf" },
  freeze: { short: "GFR", color: "#0891b2", name: "Vereisung" },
};
