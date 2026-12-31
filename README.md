# Pocketlings

Ein 3D-Sammel- und Kampfspiel im Anime-Stil – eine offene Insel mit Wiesen, Wäldern, Gebirge, Canyon, Wüste, Vulkan, Seen, Flüssen und Meer, mit Tag/Nacht, Jahreszeiten und dynamischem Wetter. Läuft direkt im Browser (WebGPU, automatischer WebGL2-Fallback).

## Starten

```bash
npm install
npm run dev        # Entwicklung (http://localhost:5173)
npm run build      # Produktions-Build -> dist/index.html (eine einzige Datei)
```

Empfohlen: aktueller Chrome/Edge (WebGPU). Safari/Firefox nutzen den WebGL2-Fallback. Beim Start werden Welt und Texturen prozedural erzeugt (ca. 5–20 s, Ladebalken).

## Steuerung

| Aktion | Taste |
|---|---|
| Laufen | `W A S D` / Pfeiltasten |
| Rennen | `Shift` |
| Kamera drehen | Maus ziehen (linke Taste) |
| Zoom | Mausrad |
| Sprechen / Weiter im Dialog | `E`, `Enter` oder `Leertaste` (oder Klick auf die Dialogbox) |
| Menü | `Esc`, `M` oder `Tab` |

### Touch-Steuerung (Handy/Tablet)
Auf Geräten mit Touch wird automatisch eine Touch-Oberfläche eingeblendet:
- **Joystick** links unten: laufen (analog, Richtung relativ zur Kamera).
- **Aktion** rechts unten: sprechen / Dialog weiter / interagieren.
- **Rennen**: Schalter für schnelleres Laufen.
- **Menü**: öffnet das Spielmenü und schließt es wieder.
- Kamera: mit dem Finger über die Spielfläche ziehen.

Erzwingen oder abschalten: `?touch=1` bzw. `?touch=0` (nützlich für Tests am Desktop).

## Spielablauf

1. **Neues Spiel** – du startest im Dorf *Sakuraha*. Sprich mit **Professorin Sakura** (westlich vom Dorfplatz, gelbe Raute) und wähle **Sprouli** (Flora), **Embrix** (Flamme) oder **Plipp** (Aqua).
2. **Wilde Pocketlings** laufen sichtbar durch die Landschaft. Berührst du eines, beginnt ein Kampf. Wer erscheint, hängt von **Gebiet, Wetter und Tageszeit** ab (bei Regen häufiger Aqua- und Funke-Typen).
3. **Kampf** (rundenbasiert): *Kampf* (4 Attacken), *Beutel* (Taschenkugel, Superkugel, Trank), *Team* (wechseln), *Flucht*. Typen-Vorteile: z. B. Flamme > Flora > Aqua > Flamme, Funke > Aqua/Wind, Stein > Flamme/Funke/Frost/Wind, Staub > Flamme/Funke/Stein. STAB (+50 %) und Volltreffer gibt es auch.
4. **Fangen**: Schwäche das Pocketling, dann wirf eine Kugel – je weniger KP, desto höher die Chance. Du trägst bis zu 6 Pocketlings, weitere landen in der Box.
5. **Entwicklung**: Sprouli, Embrix und Plipp entwickeln sich ab Level 16.
6. **Heilen & Einkaufen**: *Pocket-Center* (rotes Dach, Schwester Mimi / Rina) heilt alles. Händler verkaufen Kugeln und Tränke gegen Münzen.
7. **Arenen / Trainer**: Arena-Meisterin **Umi** in *Minato* (Süden, Wasser-Arena) und Vulkan-Wächter **Gō** am *Honō-Schrein*. Siegreich = Münzen + Orden.
8. **Pocketdex** im Menü: 16 Arten – *gesehen* und *gefangen*.
9. Der Spielstand wird automatisch gespeichert (localStorage) und im Menü unter *System* manuell.

### Orte

| Ort | Lage vom Start |
|---|---|
| Sakuraha-Dorf (Start) | Mitte |
| Kumo-Schrein & Gebirge | Norden |
| Minato-Hafenstadt, Arena | Süden |
| Leuchtturm Hoshi-Misaki | Südküste (Kap) |
| Akai-Canyon / Akai-Posten | Osten |
| Sunasa-Wüste / Oase | Südosten |
| Vulkan Mt. Honō / Schrein | Nordosten |
| Mori-Wald / Mori-no-Sato | Westen |
| Biwa-See | Südwesten |

Die große **Karte** findest du im Menü (Spielerposition als roter Punkt).

## Jahreszeiten, Tageszeit und Wetter

- Tag/Nacht: Standard 10 Minuten pro Tag (einstellbar). Nachts: Sterne, Mond, leuchtende Fenster, Glühwürmchen (Sommer/Frühling), Leuchtturmstrahl.
- Jahreszeiten (Standard: 2 Tage je Jahreszeit): **Frühling** Kirschblüten und Blütenblätter, **Sommer** sattes Grün, **Herbst** rote Ahornblätter, **Winter** kahle Laubbäume, Frost, Schnee im Gebirge (mildes asiatisches Klima).
- Wetter: sonnig, bewölkt, Regen, Nebel – mit sanften Übergängen. Regen macht Böden nass, es bilden sich **Pfützen mit Spiegelungen und Regenringen**. Im Gebirge/Winter fällt Schnee, in der Wüste regnet es kaum.
- Im Menü *Kalender* kannst du Uhrzeit, Jahreszeit und Wetter direkt setzen.

## Grafik

Menü → *Grafik* (auch im Titelbildschirm). Profile **LOW / MEDIUM / HIGH / ULTRA** plus Einzelschalter:
Render-Skalierung, Pixeldichte, Sichtweite, Texturauflösung (512–2048), anisotrope Filterung (1–16×), Parallax-Mapping, Schatten (1024–4096), Vegetationsdichte, Gras, Partikel; Post-Processing: Ambient Occlusion (GTAO), Screen-Space-Reflexionen, volumetrischer Nebel, Godrays, Bloom, Tiefenunschärfe (im Kampf), FXAA, Vignette, Filmkorn; Tone-Mapping (ACES / AgX / Neutral / Cineon), automatische Belichtung, Sättigung, dynamische Himmelsbeleuchtung (IBL), Tages- und Jahreszeitenlänge, FPS-Anzeige.
Texturauflösung, Filterung und „WebGL2 erzwingen" greifen nach einem Neuladen.

Hinweis zur Bildwirkung: Der Bloom ist bewusst hoch angesetzt (nur Sonne, Lampen, Lava und Magie glühen), der Grundnebel ist leicht, und eine sanfte Display-S-Kurve gibt der Anime-Palette Tiefe, ohne Lichter auszuwaschen.

Tipp bei geringer Leistung: Profil **LOW** oder Render-Skalierung 0,75.

## URL-Parameter (Debug / Teilen)

`?preset=low|medium|high|ultra` · `?webgl=1` (WebGL2 erzwingen) · `?fps=1` · `?autostart=1&starter=embrix` · `?hour=22` · `?season=0..3` · `?weather=clear|cloudy|rain|fog` · `?touch=1|0` (Touch-Oberfläche erzwingen/abschalten)

## Technik in Kürze

React + Vite + Tailwind für die Oberfläche, three.js (`WebGPURenderer`, TSL-Shader) für die Welt. Alle Texturen, Modelle, Gebäude und Pocketlings werden **prozedural** erzeugt – es gibt keine externen Assets. Details: `DESIGN.md` (Design/Rendering), `CLAUDE.md` (Entwicklerhandbuch), `HANDOFF.md`, `TODO.md`.
