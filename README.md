# Pocketlings – Die Abenteuer in Hanami

![Titelbild](src/assets/keyart.jpg)

Ein gemütliches 3D-Monstersammel-Spiel im Anime-Stil für den Browser. Du erkundest eine
offene Welt mit Wetter und Jahreszeiten, fängst 26 Pocketlings, kämpfst gegen Trainer,
sammelst vier Siegel und weckst den Wächter am Glutschrein.

## Spielen

**Variante A – eine einzige Datei (am einfachsten):**

```bash
npm install        # einmalig: lädt die Bausteine herunter
npm run build      # baut dist/index.html
```

Danach `dist/index.html` im Browser öffnen (Doppelklick). Kein Server nötig.

**Variante B – beim Entwickeln:**

```bash
npm run dev        # Next.js, http://localhost:3000
npm run dev:vite   # oder Vite
```

Empfohlen: aktuelles Chrome oder Edge. Das Spiel nutzt **WebGPU** (moderne Grafik-Schnittstelle)
und wechselt automatisch auf **WebGL 2**, wenn WebGPU fehlt.

## Erste Schritte

1. „✨ Neues Abenteuer“ → Name, Aussehen und Speicherplatz wählen.
2. Mit Professorin Ume sprechen und einen Partner wählen: Flammi, Blubbi oder Sprossi.
3. Wilde Pocketlings berühren, schwächen und mit einer Fangkugel fangen.
4. Siegel-Trainer in Wald, Hafen, Wüste und Gebirge besiegen.

Heiler im Dorf und in der Stadt machen dein Team wieder fit, Händler verkaufen Kugeln und Tränke.

## Steuerung

| Eingabe | Wirkung |
|---|---|
| `W A S D` / Pfeile | Laufen |
| `Shift` | Rennen |
| `Leertaste` | Springen (im Kampf: Text beschleunigen) |
| Maus ziehen / Rad | Kamera drehen / zoomen |
| `Q` / `R` | Kamera nach links / rechts |
| Klick auf den Boden | Dorthin laufen |
| `E` / `Enter` | Reden, Aufheben, Herausfordern |
| `Esc` / `Tab` | Menü |
| `M`, `I`/`B`, `T`, `P`, `G` | Karte, Beutel, Team, Pocketdex, Grafik |
| Kampf `1`–`4` | Attacke wählen |
| Handy | Joystick links, Knöpfe rechts |

## Speichern

- Drei Plätze. Automatisch alle 75 Sekunden, oder Menü → „Jetzt speichern“.
- Die Spielstände liegen im Browser. Browserdaten löschen = Spielstände weg.
- Ein belegter Platz wird erst nach „Wirklich überschreiben?“ ersetzt.
- Optional speichert die Next.js-Version zusätzlich in PostgreSQL: Datei `.env.local` mit
  `DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/app_db`.

## Grafik & Ton (Titelbild oder `G`)

| Einstellung | Bedeutung |
|---|---|
| Niedrig / Mittel / Hoch / Ultra | Fertige Voreinstellungen |
| Render-Skalierung | Interne Auflösung, bis 200 % (Supersampling) |
| Texturauflösung | 512 / 1024 / 2048 px (Neuladen) |
| Feindetails | Körnung und Relief direkt vor der Kamera |
| Schatten | bis Kaskadenschatten (Ultra) |
| SSGI, SSR, GTAO | Indirektes Licht, Spiegelungen, Umgebungsverschattung |
| Volumetrischer Nebel, God Rays | Lichtstrahlen und Dunst |
| Wetter / Jahreszeit / Tageszeit | Im Spiel fest wählen oder „Dynamisch“ |

## Probleme

| Problem | Lösung |
|---|---|
| Ruckelt | Voreinstellung „Niedrig“ oder Render-Skalierung senken |
| Schwarzes Bild / Absturz | „WebGL 2 erzwingen“ aktivieren und neu laden |
| Kein Ton | Einmal ins Spiel klicken (Browser-Regel) |

## Mehr

[`HANDOFF.md`](HANDOFF.md) (Technik und Übergabe) · [`DESIGN.md`](DESIGN.md) ·
[`TODO.md`](TODO.md) · [`CLAUDE.md`](CLAUDE.md) · [`STATE.md`](STATE.md)
