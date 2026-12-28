# Pocketlings

3D-Monstersammelspiel im Anime-Stil. Läuft im Browser (WebGPU, sonst automatisch WebGL2).

## Starten

```bash
npm install
npm run dev        # Entwicklung
npm run build      # erzeugt eine einzige Datei: dist/index.html
```

## Erste Schritte

1. **Neues Spiel** wählen.
2. Dialog mit **E** weiterklicken und einen Partner wählen: Sprossel (Pflanze), Glimmi (Feuer) oder Tropfi (Wasser).
3. Wilde Pocketlings berühren oder mit **E** herausfordern.

## Steuerung

| Aktion | Tastatur / Maus | Touch |
|---|---|---|
| Laufen | WASD oder Pfeile | links ziehen |
| Rennen | Shift | weit ziehen |
| Springen | Leertaste | – |
| Kamera | Maus ziehen, Q/R, Mausrad | rechts ziehen |
| Sprechen / Herausfordern | E | gelber Knopf |
| Team · Beutel · Dex · Karte | T · I · P · M | Menüleiste |
| Menü | Esc | ☰ |

## Spielziel

Vier Orden gewinnen und alle 17 Arten fangen.

| Arena | Ort | Typ | Level |
|---|---|---|---|
| Meisterin Moe | Mooshütten (Flüsterwald, Westen) | Pflanze | 9–10 |
| Meister Kai | Azurin-Stadt (Süden) | Wasser | 13–15 |
| Meisterin Enya | Glutfeld (Glutberg, Nordosten) | Feuer | 17–20 |
| Meister Toro | Wolkenrast (Gebirge, Norden) | Stein | 21–24 |

## Spielregeln

- **Kampf:** rundenbasiert, das schnellere Pocketling zieht zuerst. 4 Attacken mit AP.
- **Fangen:** Kugel aus dem Beutel werfen. Weniger KP = höhere Chance. Trainer-Pocketlings sind nicht fangbar.
- **Entwicklung:** Starter ab Level 14, Kiesling ab Level 18.
- **Heilen:** Heilhaus (rosa Dach, Herzschild). Bei Niederlage kommst du dorthin zurück und verlierst 10 % Geld.
- **Wetter:** Regen stärkt Wasser, schwächt Feuer und lockt Wasser- und Elektro-Arten an.
- **Nacht:** Nachtmauz erscheint nur im Dunkeln.
- **Reisen:** Auf der Karte (M) entdeckte Orte antippen.
- **Speichern:** automatisch alle 30 s, nach Kämpfen und im Heilhaus; manuell über das Menü. Ablage: `localStorage` des Browsers.

## Grafik

Menü → **Grafik & Einstellungen**. Presets: Niedrig, Mittel, Hoch (Standard), Ultra. Optionen mit `*` wirken nach „Neu laden“.
Dort lassen sich auch Wetter, Jahreszeit und Uhrzeit fest einstellen.

**Bei Ruckeln oder schwarzem Bild:** die Adresse mit `?preset=niedrig` oder `?webgl&preset=niedrig` öffnen.
