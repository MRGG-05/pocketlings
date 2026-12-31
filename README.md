# Pocketlings – Die Abenteuer in Hanami

Ein gemütliches 3D-Monstersammel-Abenteuer im Anime-Stil für den Browser.
Man erkundet eine offene Welt mit Jahreszeiten und Wetter, fängt Pocketlings, kämpft gegen
wilde Kreaturen und vier Siegel-Trainer und weckt den Wächter am Glutschrein.

## Technik

- Next.js 16 (App Router), React 19, TypeScript
- three.js 0.188 mit WebGPU und WebGL2-Rückfall
- Tailwind CSS 4
- PostgreSQL über Drizzle ORM (optional – ohne Datenbank speichert der Browser lokal)

## Starten

```bash
npm install
npm run dev
```

Danach <http://localhost:3000> öffnen.

Weitere Befehle:

```bash
npm run typecheck
npm run lint
npm run build
```

## Datenbank (optional)

Für Spielstände auf dem Server eine `.env.local` anlegen:

```
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/app_db
```

Die Tabellen legt die App beim ersten Zugriff selbst an. Ohne `DATABASE_URL` läuft das Spiel
trotzdem: `/api/saves` und `/api/health` antworten mit 503 („Datenbank nicht konfiguriert“),
und das Spiel sichert nur lokal im Browser. Lokale Sicherungen liegen pro Spielplatz unter
`pocketlings.backup.v1.1`, `.2` und `.3` in `localStorage`.

**Spielstand löschen:** Der Eintrag auf dem Server und die lokale Sicherung dieses Platzes
werden zusammen gelöscht. „Weiterspielen“ nimmt den neuesten Stand (Server oder Sicherung).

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
| `M` / `I` oder `B` / `T` / `P` / `G` | Karte / Beutel / Team / Pocketdex / Grafik öffnen |
| Touch | Joystick links, Knöpfe rechts |

## Dokumentation

- [`HANDOFF.md`](HANDOFF.md) – Übergabe: Stand, Aufbau, alle offenen Audit-Funde, nächste Schritte
- [`STATE.md`](STATE.md) – Fortschrittsstand im Format der Skill `skills/arena-wa-state`
- [`AGENTS.md`](AGENTS.md) – Hinweise für Next.js-Agenten (wird von `next dev` gepflegt)
