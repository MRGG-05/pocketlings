# Claude Agent Manual

## Pflicht zu Beginn
1. Skill lesen: `./skills/arena-wa-state/SKILL.md`
2. `STATE.md`, dann `HANDOFF.md` lesen.
3. Antwortstil: https://raw.githubusercontent.com/ayghri/i-have-adhd/refs/heads/main/skills/i-have-adhd/SKILL.md
4. Branch: `arena_dev_claude-A10` (Basis `arena_dev`). Nie auf die Basis pushen, nie force-push.
5. Den GitHub-Token liefert der Nutzer. **Nie committen.** Außerhalb des Repos ablegen (Credential-Helper).

## Befehle
```bash
npx next typegen
npm exec tsc -- --noEmit --pretty false
npx tsx --test tests/*.test.ts
npm run build
npx drizzle-kit push        # Schema (die API legt die Tabelle notfalls selbst an)
python3 scripts/checkpoint-run.py STEP "Zusammenfassung" "Nächster Schritt"
```
`checkpoint-run.py` macht `git add -A`. Vorher temporäre Dateien löschen. Neue Schritt-IDs in `scripts/state.json` unter `parts` eintragen.

## Regeln
- `package.json` nicht von Hand ändern.
- Spielregeln bleiben ohne three.js (`rules.ts`, `battle.ts`, `terrain.ts`, `arena.ts`) und bekommen Tests.
- Alle Texte im Spiel auf Deutsch. Keine Pokémon-Namen oder -Assets.

## Fallstricke
- In `normalNode`-Materialien `normalWorldGeometry` benutzen, nicht `normalWorld` (sonst Zirkelbezug: Schnee und Pfützen verschwinden).
- Toon-/Basic-Materialien schreiben Rauheit 0 ins MRT. Der SSR-Pass filtert das mit `step(0.012, …)`.
- `endBattle()` entfernt Modelle: danach sofort `return`.
- `pkill -f "next start"` beendet die eigene Shell. Muster `"[n]ext-server"` verwenden.
- TSL-Typen sind streng; `as any` ist in Shadercode akzeptiert.

## Visuell testen
Playwright außerhalb des Repos installieren (z. B. `/tmp/pw`), Chromium mit `--use-angle=swiftshader --enable-unsafe-swiftshader`.
- `window.__pocket` (Game): `pickStarter(3)`, `setEnvironment({season,weather,time})`, `teleport(x,z)`, `setView(yaw,pitch,dist)`, `cooldown = 1e9` (keine Kämpfe).
- Software-Rendering ist sehr langsam (teils 1 Bild in 3 s): großzügige Wartezeiten.
- WebGPU-Canvas lässt sich headless nicht abbilden. Nur WebGL2 liefert Screenshots.
