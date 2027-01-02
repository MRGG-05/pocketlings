import { NEWS_IMAGES } from "./news-images";

/** Raise this with every update that should show the "new in the game" window once. */
export const GAME_VERSION = "2.0.0";

export const NEWS: { title: string; text: string; image: string }[] = [
  { title: "⚡ Viel mehr FPS", text: "Es wird nur noch gezeichnet, was du siehst. Ruckelt es trotzdem: ⚙️ Grafik → Performance-Modus.", image: NEWS_IMAGES.perf },
  { title: "💾 Sichere Spielstände", text: "Speichern-Knopf oben rechts. Unter „Spielstände“ kannst du alles als Datei sichern und wieder laden.", image: NEWS_IMAGES.saves },
  { title: "🐾 12 neue Pocketlings", text: "Jetzt leben 38 Arten in Hanami, mit schönerem Aussehen.", image: NEWS_IMAGES.pocketlings },
  { title: "🏯 Neue Bauwerke", text: "Schönere Häuser, neue Gebäude und eine 3D-Karte.", image: NEWS_IMAGES.pagode },
  { title: "🌈 Licht, Himmel & Wasser", text: "Regenbogen, Polarlicht, Abendrot – dazu mehr Kontrast und Schärfe. Viele Fehler sind behoben.", image: NEWS_IMAGES.regenbogen },
];
