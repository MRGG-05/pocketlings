import { NEWS_IMAGES } from "./news-images";

/** Raise this with every update that should show the "new in the game" window once. */
export const GAME_VERSION = "2.2.0";

export const NEWS: { title: string; text: string; image: string }[] = [
  { title: "🗺️ Neue Karte", text: "Die Karte ist jetzt eine Pixel-Karte mit Häusern, Bäumen, Blumen und hohem Gras.", image: NEWS_IMAGES.karte },
  { title: "🔍 Zoomen und Ziehen", text: "Mit + und − näher ran, mit ⛶ die ganze Region sehen. Ziehen verschiebt die Karte.", image: NEWS_IMAGES.region },
];
