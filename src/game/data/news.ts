import { NEWS_IMAGES } from "./news-images";

/** Raise this with every update that should show the "new in the game" window once. */
export const GAME_VERSION = "2.1.0";

export const NEWS: { title: string; text: string; image: string }[] = [
  { title: "🌿 Ab ins hohe Gras", text: "Wilde Pokemuns verstecken sich jetzt im hohen Gras, wie im Original. Die Flächen stehen auch auf der Karte.", image: NEWS_IMAGES.gras },
  { title: "🐾 12 neue Pokemuns", text: "Jetzt leben 50 Arten in Hanami, mit kräftigen Umrissen und großen Augen.", image: NEWS_IMAGES.neue },
  { title: "✨ Neuer Name: Pokemuns", text: "Deine Spielstände bleiben erhalten.", image: NEWS_IMAGES.pagode },
  { title: "🔍 Klareres Bild", text: "Mehr Schärfe, weniger Dunst. Feinjustieren kannst du unter ⚙️ Grafik.", image: NEWS_IMAGES.regenbogen },
];
