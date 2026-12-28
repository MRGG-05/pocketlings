# Pocketlings – Spielanleitung

Ein gemütliches 3D-Monstersammel-Abenteuer im Anime-Stil, direkt im Browser.

## Ziel

Wähle einen Partner, erkunde die Insel, fange alle 15 Pocketlings, besiege die Trainer und hole dir bei Arenaleiterin Yuki in Azurhafen das Azur-Abzeichen.

## Steuerung

| Aktion | Tastatur / Maus | Touch |
|---|---|---|
| Laufen | WASD oder Pfeiltasten | Stick unten links |
| Rennen | Shift | – |
| Kamera drehen | Maus ziehen, Q / R | Wischen |
| Zoom | Mausrad | – |
| Sprechen | E | Knopf antippen |
| Team / Pocketdex / Karte / Einstellungen | T / P / M / G | Knöpfe oben rechts |
| Menü schließen | Esc | ✕ |

## Kampf

Laufe in ein wildes Pocketling, um den Kampf zu starten.

- **Attacke:** Typvorteile verdoppeln den Schaden (z. B. Wasser gegen Feuer).
- **Kapsel:** fängt wilde Pocketlings. Je weniger KP, desto höher die Chance.
- **Trank:** heilt 40 KP.
- **Wechsel / Flucht:** Flucht geht nicht in Trainer-Duellen.

Regen verstärkt Wasser und schwächt Feuer. Sonne verstärkt Feuer. Ab Level 14 entwickeln sich die drei Starter.

## Orte

| Ort | Was dich erwartet |
|---|---|
| Blütendorf | Heilhaus (Heilerin Momo), Laden (Händler Ben), Professorin Linde |
| Flüsterwald | Förster Mika, Waldbewohner |
| Spiegelsee und Fluss | Wasser-Pocketlings, rote Brücken |
| Ockerschlucht | Dünen, Canyons, Wüstenläuferin Sana |
| Wolkenkamm | Schnee, Bergmönch Juro, ein legendäres Wesen in der Gipfelruine |
| Glutberg | Lavakrater, Feuer-Pocketlings |
| Azurhafen | Stadt, Hafen, Arena |
| Kap Leuchtfeuer | Leuchtturm mit Lichtkegel bei Nacht |

Besuchte Orte kannst du auf der Karte (M) anklicken und dorthin reisen. Wenn alle deine Pocketlings erschöpft sind, erwachst du im Heilhaus.

## Wetter, Jahreszeiten, Tageszeit

Alle drei wechseln automatisch. In den Einstellungen (G) kannst du sie festlegen. Regen bildet Pfützen, im Winter fällt Schnee, im Frühling fliegen Blütenblätter.

## Grafik

Stufen **Niedrig, Mittel, Hoch, Ultra** sowie Einzelschalter für Schatten, Ambient Occlusion, Spiegelungen, Bloom, Lichtstrahlen, Konturen, Tiefenunschärfe, Parallax, Auflösung, Vegetation und anisotrope Filterung.

- Ruckelt es: Stufe "Niedrig" wählen oder die Auflösung senken.
- Bleibt das Bild schwarz: **Einstellungen → "WebGL2 erzwingen"**.

## Speichern

Das Spiel speichert automatisch (PostgreSQL, zusätzlich im Browser). Die Spieler-ID liegt im Browser. Wer die Browserdaten löscht, beginnt neu.

## Lokal starten

```bash
npm install
# .env: DATABASE_URL=postgresql://...
npm run build && npm run start
```
