# Design-Schema

## Leitbild
Gemütlich, freundlich, kräftige Farben, klare Linien. Mildes asiatisches Klima: sonnig bis bewölkt, teils Regen.

## Stil
| Element | Umsetzung |
|---|---|
| Figuren | Toon-Shading in 3 Stufen, dunkle Kontur (umgestülpte Hülle), große Anime-Augen |
| Welt | PBR, satte Farbkorrektur (Sättigung 1,2), Tiefenkanten in Violett-Dunkel |
| UI | Weiße Karten, 4 px Rand in Slate-900, runde Ecken (2xl/3xl), Amber als Akzent |

## Typfarben
Feuer `#ef4444` · Wasser `#3b82f6` · Pflanze `#22c55e` · Elektro `#eab308` · Stein `#a16207` · Eis `#22d3ee` · Luft `#818cf8` · Licht `#f59e0b` · Normal `#a8a29e`

## Maßstab (Meter)
Trainer 1,6 · Pocketlings 0,6–1,8 · Haus 5–10 · Bäume 6–8 · Leuchtturm 29 · Vulkan ca. 80 · Gipfel ca. 105 · Insel ca. 720 Durchmesser

## Weltkarte
Norden Gebirge · Nordost Vulkan · Osten Wüste/Canyon · Süden Azurhafen · Südost Leuchtturm · Südwest See · Westen Wald · Mitte Blütendorf

## Jahreszeiten
| Jahreszeit | Laub | Blütenbäume | Effekt |
|---|---|---|---|
| Frühling | frisches Grün | Rosa | Blütenblätter |
| Sommer | sattes Grün | Grün | Glühwürmchen nachts |
| Herbst | Orange | Rot | fallende Blätter |
| Winter | Graugrün | Weiß | Schnee und Schneedecke |

## Render-Kette
Szene (MRT: Farbe, Normale, Metalness/Rauheit) → GTAO → SSR → Tiefenkanten → God Rays → DoF → Bloom → Farbkorrektur → ACES + sRGB → FXAA
