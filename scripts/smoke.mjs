// Headless-Smoketest: node scripts/smoke.mjs [webgl|webgpu] [preset]
// Voraussetzung: npm run build && npx playwright install chromium
import { chromium } from "playwright";
import http from "node:http";
import { readFileSync, mkdirSync } from "node:fs";

const mode = process.argv[2] || "webgl";
const preset = process.argv[3] || "niedrig";
const out = process.env.SHOTS || "/tmp/shots";
mkdirSync(out, { recursive: true });
const html = readFileSync(new URL("../dist/index.html", import.meta.url));
const server = http.createServer((_, r) => { r.setHeader("content-type", "text/html; charset=utf-8"); r.end(html); }).listen(0);
const url = `http://localhost:${server.address().port}/?preset=${preset}${mode === "webgl" ? "&webgl" : ""}`;
const args = mode === "webgpu"
  ? ["--enable-unsafe-webgpu", "--enable-features=Vulkan", "--use-vulkan=swiftshader", "--use-webgpu-adapter=swiftshader", "--use-angle=swiftshader"]
  : ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
const browser = await chromium.launch({ args });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
const errors = [];
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") errors.push(m.type() + ": " + m.text().slice(0, 600)); });
const t0 = Date.now();
const log = (s) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)}s] ${s}`);
const shot = async (n) => { await page.screenshot({ path: `${out}/${mode}-${n}.png`, timeout: 120000 }); log("shot " + n); };
let failed = false;
const check = (c, msg) => { log((c ? "PASS " : "FAIL ") + msg); if (!c) failed = true; };
try {
  await page.goto(url);
  await page.waitForFunction(() => ["title", "error"].includes(window.__pocketlings?.store.get().screen), null, { timeout: 420000, polling: 500 });
  const st = await page.evaluate(() => ({ s: window.__pocketlings.store.get().screen, b: window.__pocketlings.store.get().backend, t: window.__pocketlings.store.get().loadingText }));
  check(st.s === "title", `Titelbild erreicht (${st.b}) ${st.s === "error" ? st.t : ""}`);
  await page.waitForTimeout(4000);
  await shot("1-title");
  await page.getByRole("button", { name: "Neues Spiel" }).click();
  await page.evaluate(() => { const e = window.__pocketlings; e.advance(); e.advance(); e.chooseStarter(3); while (e.store.get().dialog) e.advance(); });
  check(await page.evaluate(() => window.__pocketlings.save.party.length === 1), "Starter gewaehlt");
  await page.waitForTimeout(6000);
  await shot("2-village");
  const go = async (name, x, z, yaw, pitch = 0.3, dist = 14, hour = 10) => {
    await page.evaluate(([x, z, yaw, pitch, dist, hour]) => {
      const e = window.__pocketlings; e.grace = 999; e.pos.set(x, 0, z); e.yaw = yaw; e.pitch = pitch; e.dist = dist;
      e.env.hour = hour; e.env.update(0, e.pos, true); e.terrain.update(x, z, e.settings.detail, 20);
    }, [x, z, yaw, pitch, dist, hour]);
    await page.waitForTimeout(5000);
    await shot(name);
  };
  if (!process.env.QUICK) {
    await go("3-city", 40, 385, Math.PI, 0.45, 28);
    await go("4-volcano", 330, -300, -0.9 + 0.0, 0.15, 24, 18.6);
    await go("5-mountain", -20, -340, 0, 0.12, 20);
    await go("6-lighthouse", -390, 560, 2.4, 0.15, 24, 21);
    await go("7-canyon", 320, -20, -Math.PI / 2, 0.3, 22);
    await go("8-forest", -380, -55, Math.PI / 2, 0.2, 16);
  }
  await page.evaluate(() => {
    const e = window.__pocketlings; e.pos.set(30, 0, 60); e.env.hour = 11; e.env.update(0, e.pos, true); e.grace = 0;
    e.addWild(10, 3, 30, 64); e.startWild(e.wild[e.wild.length - 1]);
  });
  await page.waitForFunction(() => window.__pocketlings.store.get().battle?.ready, null, { timeout: 120000, polling: 300 });
  await page.waitForTimeout(3000);
  await shot("9-battle");
  // Kampf bis zum Ende durchspielen
  await page.evaluate(async () => {
    const e = window.__pocketlings;
    for (let i = 0; i < 600 && e.battle; i++) {
      const v = e.store.get().battle;
      if (v?.ready) e.battle.choose({ type: "move", id: "funke" });
      else e.battle.next();
      await new Promise((r) => setTimeout(r, 60));
    }
  });
  check(await page.evaluate(() => !window.__pocketlings.battle), "Kampf beendet");
  await page.evaluate(() => window.__pocketlings.persist());
  check(await page.evaluate(() => !!localStorage.getItem("pocketlings-save-v1")), "Spielstand gespeichert");
} catch (e) {
  check(false, String(e));
}
const uniq = [...new Set(errors)];
console.log(`Konsole (${uniq.length}):\n` + uniq.slice(0, 15).join("\n"));
check(!uniq.some((e) => e.startsWith("pageerror") || e.startsWith("error")), "keine Fehler in der Konsole");
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
