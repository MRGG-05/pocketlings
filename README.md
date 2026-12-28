# Pocketlings

Pocketlings ist ein 3D-Sammelspiel im Stil klassischer Monster-Sammel-RPGs: freundliche Welt, kräftige Farben, klare Linien und rundenbasierte Kämpfe. Alle Figuren, Kreaturen, Namen, Orte und Grafiken sind eigenständig entworfen und keine Kopien bestehender Spiele.

## Schnellstart

1. Abhängigkeiten installieren: `npm install`
2. Datenbank bereitstellen. `.env` enthält `DATABASE_URL` (lokales PostgreSQL). Das Schema anwenden: `npx drizzle-kit push`
3. Entwicklungsserver starten: `npm run dev`, dann `http://localhost:3000` öffnen.
4. Produktionsbuild: `npm run build && npm run start`

## Steuerung

| Taste / Aktion | Wirkung |
|---|---|
| W A S D / Pfeiltasten | Trainer laufen (relativ zur Kamera) |
| Ziehen mit der Maus | Kamera drehen und neigen |
| Mausrad | Kamera zoomen |
| Hohes Gras betreten | Wilde Pocketlings können erscheinen |
| Heilen (in Dörfern) | Team kostenlos heilen |
| Team | Team anzeigen, neues Spiel starten |
| Speichern | Spielstand in PostgreSQL sichern (auch automatisch alle 30 s) |

## Welt

- **Brightmeadow** (Startdorf, Mitte): Wiesen und Blumen, freundliche Häuser.
- **Pinecrest** (Nordwesten): Kiefernwald und Gras.
- **Dunehollow** (Südwesten): Wüste mit Dünen und Kakteen.
- **Harbor Bay** (Osten): Hafenstadt an der Küste.
- **Gull Point Lighthouse** (Küste): Leuchtturm, nachts leuchtet das Licht.
- **Ember Peak** (Nordosten): Vulkan mit Lavaglut.
- Außerdem: Gebirge im Norden, rote Schlucht, Flüsse, ein See und das Meer.

## Wetter, Jahreszeiten, Tageszeit

- Wetter wechselt automatisch (klar, bewölkt, Regen). Im Winter fällt der Regen als Schnee.
- Jahreszeiten wechseln alle drei Spieltage: Frühling (Blütenlaub), Sommer, Herbst (orange Kronen), Winter (Frost).
- Ein Spieltag dauert ca. 12 Minuten (×1). Mit ×10 oder ×60 geht die Zeit schneller.
- Im Panel „Umwelt“ lassen sich Wetter, Jahreszeit und Uhrzeit direkt einstellen.

## Grafik-Einstellungen

Panel „Grafik“: Qualität (Niedrig, Mittel, Hoch, Ultra), Schatten an/aus, Wetter-Partikel, Nebeldichte. Die Einstellungen werden im Browser gespeichert.

Der Renderer nutzt **WebGPU**, wenn der Browser es unterstützt. Andernfalls startet automatisch **WebGL 2**. Die Anzeige oben rechts zeigt, welcher Renderer aktiv ist.

## Kämpfe und Fangen

- Im hohen Gras wird nach einiger Laufstrecke ein Kampf ausgelöst.
- Aktionen: zwei Angriffe, Pocketball, Superball, Trank, Team wechseln, Flucht.
- Typen (Feuer, Wasser, Pflanze, Stein, Elektro, Eis, Geist) haben Stärken und Schwächen.
- Besiegte Gegner geben Erfahrung. Pocketlings steigen im Level auf und werden stärker.
- Gefangene Pocketlings kommen ins Team (bis 6) oder in die Box.
- Wird das Team besiegt, wird es in Brightmeadow geheilt.

## Speicherstand

Jeder Browser erhält eine Profil-ID (localStorage). Team, Box, Items und Position werden in der Tabelle `players` in PostgreSQL gespeichert. Ein Neustart lädt den Stand. „Neues Spiel starten“ löscht ihn.

## Projektstruktur

```
src/app/                 Next.js-Seiten und API-Routen (/api/health, /api/save)
src/components/          React-UI (Spielshell, Kampf, Steuerung)
src/game/                Spiellogik und 3D (Engine, Welt, Umwelt, Kampf, Speicher)
src/db/                  Drizzle-Schema und Datenbankverbindung
skills/                  Arbeitsmethode des Agenten (nicht Teil des Spiels)
```

## Bekannte Einschränkungen

Siehe `TODO.md` und `HANDOFF.md`. Wichtig: Die Grafik wurde in der Entwicklungsumgebung ohne echten Browser-Test geprüft (Typecheck und Build sind grün). Kampfregeln haben noch keine automatisierten Tests.
