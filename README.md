# Pokemuns – Die Abenteuer in Hanami

Ein gemütliches 3D-Monstersammel-Abenteuer im Anime-Stil für den Browser.
Man erkundet eine offene Welt mit Jahreszeiten und Wetter, fängt 50 Pokemuns-Arten (sie verstecken sich im hohen Gras), kämpft
gegen wilde Kreaturen und vier Siegel-Trainer und weckt den Wächter am Glutschrein.

![Regenbogen über dem Dorf](docs/screenshots/regenbogen.jpg)

## Sofort spielen (ohne Installation)

1. [`play/pokemuns.html`](play/pokemuns.html) öffnen und oben rechts auf **Download raw file** (↓) klicken.
2. Die Datei doppelt anklicken (am besten Chrome oder Edge).

Spielstände bleiben im Browser gespeichert (drei Plätze).

## Karte

Eine Pixel-Kachel-Karte im Stil klassischer Monsterspiele, gezeichnet aus den Weltdaten (`src/game/core/map.ts`).
Im Menü „Karte“: Ziehen verschiebt, Mausrad, `+`/`−` oder zwei Finger zoomen, ein Klick auf ein Ortsschild reist hin.

![Neue Karte](docs/screenshots/karte.jpg)

## Für Agenten

Arbeitsstand in `STATE.md`, Regeln zu Aufträgen in `docs/agents/issue-tracker.md`, Skills in `skills/`.

## Technik

- Next.js 16 (App Router), React 19, TypeScript
- three.js 0.188 mit WebGPU und WebGL2-Rückfall
- Tailwind CSS 4
- PostgreSQL über Drizzle ORM (optional – ohne Datenbank speichert der Browser lokal)

## Starten (Entwicklung)

```bash
npm install
npm run dev
```

Danach <http://localhost:3000> öffnen.

| Befehl | Wirkung |
|---|---|
| `npm test` | Tests (Speichern, Kampf, Arten, Karte) |
| `npm run typecheck` | TypeScript prüfen |
| `npm run lint` | Code-Regeln prüfen |
| `npm run build` | Next.js-App und Vorschau `dist/index.html` bauen |
| `npm run build:play` | Spielbare Datei `play/pokemuns.html` neu erzeugen |

## Datenbank (optional)

Für Spielstände auf dem Server eine `.env.local` anlegen:

```
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/app_db
```

Die Tabellen legt die App beim ersten Zugriff selbst an. Ohne `DATABASE_URL` antwortet
`/api/saves` mit Fehler 500 und das Spiel sichert nur im Browser
(`localStorage`, je Platz ein Schlüssel `pocketlings.backup.v1.<Platz>`).

## Steuerung

| Eingabe | Wirkung |
|---|---|
| `W A S D` / Pfeiltasten | Laufen |
| `Shift` | Rennen |
| Maus ziehen / Mausrad | Kamera drehen / zoomen |
| `Q` / `R` | Kamera nach links / rechts drehen |
| Klick auf den Boden | Dorthin laufen |
| `Leertaste` | Springen (im Kampf: Text überspringen) |
| `E` / `Enter` | Reden, Aufheben, Bestätigen |
| `Esc` / `Tab` | Menü öffnen/schließen |
| `M` / `I` oder `B` / `T` / `P` / `G` | Karte / Beutel / Team / Pokemundex / Grafik öffnen |
| Touch | Joystick links, Knöpfe rechts |

## Dokumentation

- [`HANDOFF.md`](HANDOFF.md) – Übergabe: Stand, Aufbau, offene Funde, nächste Schritte
- [`STATE.md`](STATE.md) – Fortschrittsstand im Format der Skill `skills/arena-wa-state`
- [`AGENTS.md`](AGENTS.md) – Hinweise für Next.js-Agenten (wird von `next dev` gepflegt)
- Aufträge und Fragen laufen über [GitHub-Issues](https://github.com/MRGG-05/pocketlings/issues)

## Neu in Version 2.1.0

- Wilde Pokemuns erscheinen nur im hohen Gras (auch auf der Karte). Die zwei Legenden bleiben sichtbar.
- Neuer Name: Pokemuns. Spielstände bleiben erhalten (Speicher-Schlüssel unverändert).
- Klareres Bild: mehr Nachschärfen, weniger Glühen und Dunst, Auflösung mindestens 80 %.
- 12 neue Pokemuns (50 Arten), kräftigere Umrisse, zwei Schattenstufen, größere Augen.

## Neu in Version 2.0.0

- **Mehr FPS:** Gezeichnet wird nur, was im Blickfeld liegt; Wasserspiegelung nur in Meeresnähe. Unter *Grafik*: Performance-Modus und automatische Auflösung.
- **Schärfe und Kontrast:** zwei Regler unter *Grafik*.
- **Spielstände:** 💾-Knopf in der Anzeige; unter *Spielstände* als Datei sichern und wieder laden.
- **Neu-im-Spiel-Fenster:** erscheint einmal pro Version (`GAME_VERSION` in `src/game/data/news.ts` erhöhen).
- **Prüfen:** `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`; Spieldatei: `npm run build:play`.
