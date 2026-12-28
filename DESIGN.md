# Design-Schema

## Leitbild
Gemütlich und freundlich. Anime-Look: kräftige Farben, klare Konturen, mildes asiatisches Klima.

## Zwei Materialstile (bewusst getrennt)
| Objekte | Material | Zweck |
|---|---|---|
| Figuren, Pocketlings, Kugeln | Toon (3 Helligkeitsstufen) + dunkle Hülle `#1c1430` | sofort lesbar |
| Landschaft, Bauten, Wasser | PBR (Rauheit, Normalen, IBL) | Tiefe, Nässe, Spiegelung |

## UI
- Tinte `#1c1430`, Papier `#fffaf0`; 3 px Rahmen, harter Schatten `0 6px 0`, Radius 16 px.
- Aktionen: Kampf Rose, Beutel Gelb, Team Grün, Karte/Flucht Blau.
- Schrift: System-Rundschrift, Gewichte 700–900.
- Bausteine in `src/ui/parts.tsx` (`Btn`, `Modal`, `HpBar`, `TypeBadge`).

## Typfarben
Quelle: `TYPE_COLOR` in `src/game/data.ts`.

## Maßstab (1 Einheit = 1 m)
Mensch ≈ 2 m · Pocketlings 0,8–2,5 m · Haustür 2,2 m · Baum 6–8 m · Leuchtturm 30 m · Welt 1600 × 1600 m · Vulkan ≈ 170 m.

## Weltlayout (x Osten, z Süden)
| Region | Lage | Merkmal |
|---|---|---|
| Blütenhain | Mitte | Startdorf, Pagode, Torii, Labor |
| Nebelgebirge / Wolkenrast | Norden | Schneegipfel |
| Glutberg / Glutfeld | Nordosten | Lava, Rauch, Funken |
| Rotschlucht | Osten | Gesteinsschichten |
| Sonnendünen / Oasendorf | Südosten | Dünen |
| Azurin-Stadt | Süden | Hafen, Pier, Boote |
| Leuchtturm-Kap | Südwesten | drehende Lichtkegel |
| Flüsterwald / Mooshütten | Westen | Kiefern, Bambus |
| Spiegelsee + Fluss | Nordwest → Süd | rote Bogenbrücken |

## Jahreszeiten (Palette in `environment.ts`)
Frühling rosa Kirschblüten · Sommer sattes Grün · Herbst Gold/Orange · Winter Schneedecke.
Eine Jahreszeit dauert 2 Spieltage; ein Spieltag dauert 12 Minuten.
