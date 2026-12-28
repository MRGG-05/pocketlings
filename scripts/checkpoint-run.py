#!/usr/bin/env python3
"""Checkpoint-Helfer für das arena-wa-state Verfahren.

Aufruf: python3 scripts/checkpoint-run.py STEP "Zusammenfassung" "Nächster Schritt"
Ablauf: STATE.md schreiben -> commit -> push -> Remote-SHA prüfen -> Checks -> Ergebnis festhalten.
Daten liegen in scripts/state.json. Zugangsdaten kommen aus dem Git-Credential-Helper, nie aus Dateien im Repo.
"""
import json
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "scripts" / "state.json"
CHECKS = [
    ("npx next typegen", "typegen"),
    ("npm exec tsc -- --noEmit --pretty false", "tsc"),
    ("if ls tests/*.test.ts >/dev/null 2>&1; then npx tsx --test tests/*.test.ts; fi", "tests"),
    ("npm run build", "build"),
]


def sh(cmd, check=True):
    r = subprocess.run(["bash", "-c", cmd], cwd=ROOT, capture_output=True, text=True)
    if check and r.returncode:
        sys.exit(f"FEHLER: {cmd}\n{r.stdout[-3000:]}\n{r.stderr[-3000:]}")
    return r


def now():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ")


def render(d, step, status, note, nxt):
    todo = []
    for num, (title, steps) in enumerate(d["parts"], 1):
        done = all(s in d["done"] for s, _ in steps)
        todo.append(f"{num}. [{'x' if done else ' '}] *Part {num}: {title}*")
        todo += [f"   - [{'x' if s in d['done'] else ' '}] *{s}: {t}*" for s, t in steps]
    checks = "\n".join("| " + " | ".join(r) + " |" for r in d["checks"])
    return f"""# STATE.md
Part of the Skill: arena-wa-state

## GIT

**Repo:** `https://github.com/MRGG-05/pocketlings.git`

**Base Branch:** `arena_dev` at `{d['base']}`

**Session Branch:** `arena_dev_claude-A10`

**Last Successful Commit:** `{d['green']}`

**Remote:** `origin`

**Pull Request:** Not opened. Target the base branch. Stop for review unless merging is authorized.

## TASK DESCRIPTION

**Session Number:** 1

**Goal:** Pocketlings als 3D-Monstersammel-Spiel im Anime-Stil (Next.js, three.js WebGPU mit WebGL-Fallback, PostgreSQL).

**Scope and exclusions:** Auftrag des Nutzers (Welt, Wetter, Jahreszeiten, Grafikoptionen, Doku). Keine Markennamen/Assets von Pokémon. Der Titel "Podracer" im Auftrag wird als Vorlagenrest behandelt.

**Acceptance criteria:** Spiel startet, Welt wird gerendert, Starterwahl, Kampf, Fangen und Speichern funktionieren.

**Required checks:** next typegen, tsc, Unit-Tests, npm run build.

## TODO PROGRESS LIST

{chr(10).join(todo)}

## DETAILS

### CURRENT PART/STEP

**Step:** {step}

**Status:** `{status}`

{note}

### NEXT STEP

{nxt}

### LAST CHANGES

#### FILES

- **`src/`** ({step}): Spielcode.
- **`STATE.md`** ({step}): Track the task, recovery point and checks.

#### COMPLETED STEPS

{chr(10).join(f'- {s}: Checks bestanden.' for s in d['done']) or '- None verified yet.'}

### CHECKS

| UTC | Step | Commit | Command or procedure | Result | Evidence |
|---|---|---|---|---|---|
{checks}

## PROBLEMS/LIMITS

- Der GitHub-Token steht bewusst nicht im Repo; der Nutzer liefert ihn pro Session.
- Headless-Tests laufen mit Software-Rendering; echte GPU-Leistung ist ungemessen.
- Das WebGPU-Bild ist unverifiziert (headless nicht auslesbar); WebGL2 ist per Screenshot geprüft.

## COMMITS

{chr(10).join(d['commits'])}
"""


def publish(msg, paths="-A"):
    sh(f"git add {paths}")
    bad = sh("git diff --cached | grep -c 'github_pat_[A-Za-z0-9_]\\{30,\\}'", check=False).stdout.strip()
    if bad not in ("0", ""):
        sys.exit("FEHLER: Token im Staging gefunden. Abbruch.")
    subprocess.run(["git", "commit", "-q", "-m", msg], cwd=ROOT, check=True)
    sh("git push -q -u origin arena_dev_claude-A10")
    head = sh("git rev-parse HEAD").stdout.strip()
    remote = sh("git ls-remote origin refs/heads/arena_dev_claude-A10").stdout.split()[0]
    if head != remote:
        sys.exit("FEHLER: Remote-SHA weicht von HEAD ab.")
    return head


def main():
    step, summary, nxt = sys.argv[1:4]
    d = json.loads(DATA.read_text())
    d["commits"] = [c.replace("`THIS`", f"`{sh('git log -1 --format=%h -- STATE.md').stdout.strip()}`") for c in d["commits"]]
    d["checks"] = [r for r in d["checks"] if r[4] != "PENDING"]
    d["checks"].insert(0, [now(), step, "`THIS`", "typegen, tsc, tests, build", "PENDING", "Nach Push."])
    d["commits"].insert(0, f"- **`THIS`:** {step}: {summary}")
    DATA.write_text(json.dumps(d, indent=1, ensure_ascii=False))
    (ROOT / "STATE.md").write_text(render(d, step, "PENDING_CHECKS", summary, "Checks für diesen Commit ausführen."))
    sha = publish(f"{step}: {summary}")
    short = sha[:7]
    print(f"Gepusht und verifiziert: {short}")
    failed = None
    for cmd, name in CHECKS:
        r = sh(f"({cmd}) > /tmp/cp-{name}.log 2>&1", check=False)
        print(f"  {name}: {'PASS' if r.returncode == 0 else 'FAIL'}")
        if r.returncode:
            failed = name
            print(Path(f"/tmp/cp-{name}.log").read_text()[-3000:])
            break
    d["commits"][0] = d["commits"][0].replace("`THIS`", f"`{short}`")
    result = "FAIL" if failed else "PASS"
    d["checks"][0] = [now(), step, f"`{short}`", "typegen, tsc, tests, build", result, failed or "alle grün"]
    if not failed:
        d["green"] = short
        if step not in d["done"]:
            d["done"].append(step)
    d["commits"].insert(0, f"- **`THIS`:** {step}: Prüfbeleg ({result})")
    DATA.write_text(json.dumps(d, indent=1, ensure_ascii=False))
    (ROOT / "STATE.md").write_text(render(d, step, "FAILED" if failed else ("FINAL_REVIEW" if step == "4A" else "VERIFIED"), summary, nxt))
    publish(f"{step}: Prüfbeleg {result}", "STATE.md scripts/state.json")
    sys.exit(1 if failed else 0)


main()
