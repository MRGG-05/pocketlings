// Spielablauf-Tests: node scripts/flows.mjs   (nach npm run build)
// Prueft Erreichbarkeit, Bruecken, Fangen, Arena, Niederlage, Laden, Menues.
import { chromium } from "playwright";
import http from "node:http";
import { readFileSync, mkdirSync } from "node:fs";
const out = process.env.SHOTS || "/tmp/shots";
mkdirSync(out, { recursive: true });
const html = readFileSync(new URL("../dist/index.html", import.meta.url));
const server = http.createServer((_, r) => { r.setHeader("content-type", "text/html; charset=utf-8"); r.end(html); }).listen(0);
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 500)));
let failed = false;
const check = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) failed = true; };
const shot = (n) => page.screenshot({ path: `${out}/ui-${n}.png`, timeout: 120000 });
const url = `http://localhost:${server.address().port}/?webgl&preset=niedrig`;
const boot = async () => {
  await page.goto(url);
  await page.waitForFunction(() => window.__pocketlings?.store.get().screen === "title", null, { timeout: 420000, polling: 500 });
};
try {
  await boot();
  await page.evaluate(() => {
    const e = window.__pocketlings;
    e.start(false);
    while (e.store.get().dialog) e.advance();
    // Hilfen fuer die Tests
    window.__drive = async (pick) => {
      for (let i = 0; i < 3000 && e.battle; i++) {
        const v = e.store.get().battle;
        if (v?.ready) e.battle.choose(pick(v)); else e.battle.next();
        await new Promise((r) => setTimeout(r, 5));
      }
    };
  });
  await page.waitForTimeout(1500);
  await shot("starter");
  await page.evaluate(() => { const e = window.__pocketlings; e.chooseStarter(5); while (e.store.get().dialog) e.advance(); });

  // NPCs und Aktionspunkte: an Land und nicht in Gebaeuden
  const stuck = await page.evaluate(() => {
    const e = window.__pocketlings;
    const bad = [];
    for (const n of e.npcs) {
      e.pos.set(n.x, 0, n.z + 2.2);
      e.updatePlayer(0.001);
      const y = n.rig.root.position.y;
      if (y < 0.5) bad.push(`${n.id} unter Wasser (${y.toFixed(1)})`);
    }
    for (const s of e.spots) if (s.kind !== "arena" && !e.npcs.some((n) => Math.hypot(n.x - s.x, n.z - s.z) < 3.5) && s.kind !== "sign") bad.push(`${s.id} ohne NPC`);
    return bad;
  });
  check(stuck.length === 0, "NPCs stehen an Land " + stuck.join(", "));

  // Zu Fuss entlang aller Wege laufen (Kollision, Bruecken, Steigung)
  const walk = await page.evaluate(() => {
    const e = window.__pocketlings;
    const routes = {
      norden: [[0, 0], [10, 90], [50, 200], [30, 320], [40, 450]],
      berg: [[0, 0], [-20, -110], [10, -230], [-20, -340], [-40, -440]],
      west: [[0, 0], [-72, 8], [-145, -5], [-210, -20], [-320, -70], [-430, -60]],
      ost: [[0, 0], [120, 10], [230, -30], [320, -10], [390, -20]],
      glut: [[390, -20], [370, -120], [330, -200], [360, -270]],
      oase: [[390, -20], [420, 120], [400, 220], [440, 300]],
      sued: [[440, 300], [330, 380], [180, 440], [40, 450]],
      kap: [[40, 450], [-100, 500], [-250, 480], [-360, 540], [-420, 580]],
    };
    const res = [];
    for (const [name, pts] of Object.entries(routes)) {
      e.pos.set(pts[0][0], 0, pts[0][1]);
      let ok = true;
      for (let i = 1; i < pts.length && ok; i++) {
        const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
        const len = Math.hypot(bx - ax, bz - az);
        // Zielpunkte alle 4 m auf dem Segment
        for (let d = 4; d <= len && ok; d += 4) {
          const tx = ax + ((bx - ax) * d) / len, tz = az + ((bz - az) * d) / len;
          let n = 0;
          while (Math.hypot(tx - e.pos.x, tz - e.pos.z) > 3.5 && n++ < 80) {
            e.yaw = Math.atan2(-(tx - e.pos.x), -(tz - e.pos.z));
            e.keys.add("KeyW");
            e.updatePlayer(0.05);
          }
          // Figuren/Laternen am Weg seitlich umgehen
          if (n >= 80) {
            for (const side of [1.2, -1.2]) {
              let m = 0;
              while (Math.hypot(tx - e.pos.x, tz - e.pos.z) > 3.5 && m++ < 60) {
                e.yaw = Math.atan2(-(tx - e.pos.x), -(tz - e.pos.z)) + (m < 20 ? side : 0);
                e.updatePlayer(0.05);
              }
            }
            if (Math.hypot(tx - e.pos.x, tz - e.pos.z) > 8) { ok = false; res.push(`${name} blockiert bei ${e.pos.x.toFixed(0)},${e.pos.z.toFixed(0)}`); }
          }
        }
      }
    }
    e.keys.clear();
    return res;
  });
  check(walk.length === 0, "alle Wege begehbar " + walk.join(" | "));

  // Fangen
  const caught = await page.evaluate(async () => {
    const e = window.__pocketlings;
    e.pos.set(30, 0, 60); e.grace = 999; e.save.bag.kugel = 60;
    e.addWild(10, 2, 30, 64); e.startWild(e.wild.at(-1));
    await window.__drive(() => ({ type: "item", item: "kugel" }));
    return { n: e.save.party.length, dex: e.save.caught.includes(10) };
  });
  check(caught.n === 2 && caught.dex, "Fangen fuegt Pocketling hinzu");

  // Arena: Orden, Entwicklung
  const arena = await page.evaluate(async () => {
    const e = window.__pocketlings;
    const m = e.save.party[0];
    m.lvl = 40; m.moves = [{ id: "flut", pp: 99 }]; e.useOnMon("trank", 0); m.hp = 999;
    const n = e.npcs.find((x) => x.id === "glut");
    e.pos.set(n.x, 0, n.z + 2); e.grace = 999; e.talk(n);
    while (e.store.get().dialog) e.advance();
    await window.__drive(() => { m.hp = 999; m.moves[0].pp = 99; return { type: "move", id: m.moves[0].id }; });
    return { badges: e.save.badges, sp: m.sp, battle: !!e.battle };
  });
  check(arena.badges.includes("Glutorden") && !arena.battle, "Arena liefert Orden");
  check(arena.sp === 6, "Entwicklung nach Levelaufstieg (Tropfi -> Wellodon)");

  // Niederlage
  const lost = await page.evaluate(async () => {
    const e = window.__pocketlings;
    e.save.party = [e.save.party[1]]; e.save.party[0].hp = 1;
    e.pos.set(30, 0, 60); e.addWild(9, 40, 30, 64); e.startWild(e.wild.at(-1));
    await window.__drive(() => ({ type: "move", id: "rempler" }));
    return { hp: e.save.party[0].hp, x: e.pos.x, d: e.store.get().dialog?.name };
  });
  check(lost.hp > 1 && Math.abs(lost.x + 20) < 40 && !!lost.d, "Niederlage: zurueck zum Heilhaus, Team geheilt");

  // Menues
  await page.evaluate(() => { const e = window.__pocketlings; while (e.store.get().dialog) e.advance(); e.save.money = 5000; });
  for (const m of ["team", "shop", "dex", "map", "settings", "pause"]) {
    await page.evaluate((m) => window.__pocketlings.openMenu(m), m);
    await page.waitForTimeout(900);
    check(await page.getByRole("dialog").isVisible(), "Menue " + m);
    await shot(m);
    await page.evaluate(() => window.__pocketlings.openMenu(null));
  }
  const bought = await page.evaluate(() => { const e = window.__pocketlings; const a = e.save.bag.trank; e.buy("trank"); return e.save.bag.trank - a; });
  check(bought === 1, "Einkaufen");
  // Einstellungen live umschalten (Post-Kette neu)
  await page.evaluate(() => window.__pocketlings.applySettings({ ssr: true, ao: true, bloom: true, dof: true, godrays: true, outline: true, aa: "smaa", tonemap: "aces" }));
  await page.waitForTimeout(5000);
  await shot("all-effects");

  // Laden
  await page.evaluate(() => window.__pocketlings.persist());
  await boot();
  check(await page.getByRole("button", { name: "Weiterspielen" }).isVisible(), "Weiterspielen wird angeboten");
  await page.getByRole("button", { name: "Weiterspielen" }).click();
  check(await page.evaluate(() => window.__pocketlings.save.badges.length === 1), "Spielstand geladen");

  await page.setViewportSize({ width: 390, height: 780 });
  await page.waitForTimeout(3000);
  await shot("mobile");
} catch (e) {
  check(false, String(e));
}
check(errors.length === 0, "keine Konsolenfehler " + [...new Set(errors)].slice(0, 6).join("\n"));
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
