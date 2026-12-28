# Pocketlings – Die Kirschblüteninsel

3D-Monsterfang-Abenteuer im Anime-Stil. Läuft im Browser mit WebGPU, ersatzweise WebGL 2.

## Start in 3 Schritten

1. `npm install`
2. `.env` anlegen: `DATABASE_URL=postgresql://USER:PASS@HOST:5432/DB`
3. `npm run dev` und `http://localhost:3000` öffnen

Die Tabelle `saves` wird beim ersten Speichern automatisch angelegt.

## Steuerung

| Aktion | Tastatur / Maus | Touch |
|---|---|---|
| Laufen | WASD oder Pfeiltasten | Joystick links unten |
| Rennen | Shift | – |
| Kamera | Maus ziehen, Q/R, Mausrad (Zoom) | Wischen |
| Sprechen | E, Leertaste, Enter | Button antippen |
| Team / Dex / Karte | T oder Tab / P / M | Buttons, Minikarte |
| Einstellungen | Esc oder O | ⚙ |

## So spielst du

1. Wähle **Glimmli** (Feuer), **Tropfi** (Wasser) oder **Sprossi** (Pflanze).
2. Laufe in ein wildes Pocketling, um den Kampf zu starten.
3. Senke seine KP und wirf eine **Fangkapsel**. Die Fangchance steht oben links.
4. Heile dein Team bei **Schwester Mina** in Kirschhain (kostenlos).
5. Kaufe Kapseln und Tränke bei den Händlern in Kirschhain und Azurhafen.

**Ziele:** 14 Pocketlings im Dex, 5 Trainer besiegen (= Champion), 9 Orte entdecken.

## Die Insel

| Gebiet | Lage | Pocketlings (Auswahl) |
|---|---|---|
| Blütenwiesen, Kirschhain | Mitte | Glimmli, Wollblitz, Flaumi |
| Flüsterwald, Spiegelsee | Westen | Moosli, Nebulo |
| Frostgrat-Gebirge, Tannfels, Bergsee | Norden | Kiesling, Frostpuff |
| Sonnensand, Oasendorf, Rotschlucht | Osten | Dünix, Kaktino |
| Glutkegel | Nordosten | Magmok, Funkelix |
| Azurküste, Azurhafen, Leuchtturm | Süden | Muschli, Tropfi |

## Typen

| Angriff | Stark gegen |
|---|---|
| Feuer | Pflanze |
| Wasser | Feuer, Stein |
| Pflanze | Wasser, Stein |
| Elektro | Wasser, Wind |
| Stein | Feuer, Wind, Elektro |
| Wind | Pflanze |
| Geist | Geist |

## Speichern

- Automatisch alle 30 s, nach Kämpfen und beim Heilen. Manuell mit **Speichern**.
- Der Spielstand liegt in PostgreSQL und als Kopie im Browser.
- Er ist an diesen Browser gebunden (zufällige Kennung im `localStorage`).

## Grafik

**Einstellungen → Qualität:** Niedrig, Mittel, Hoch (Standard am PC), Ultra (2K-Texturen, SSR, SSGI). Touch-Geräte starten mit „Mittel“.

Ruckelt das Spiel:
1. „Mittel“ oder „Niedrig“ wählen und **Jetzt anwenden** klicken.
2. Renderauflösung senken.
3. Wasserspiegelungen und God Rays ausschalten.

Wetter, Jahreszeit und Uhrzeit laufen automatisch und lassen sich im selben Menü festlegen.
