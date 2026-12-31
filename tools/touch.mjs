import { chromium } from 'playwright-core';
import sparticuz from '@sparticuz/chromium';
import http from 'http'; import fs from 'fs'; import path from 'path';
const dist = process.env.DIST || '/home/user/sandbox/dist';
const srv = http.createServer((q,r)=>{ let f=path.join(dist, q.url.split('?')[0]); if(f.endsWith('/')) f+='index.html'; fs.readFile(f,(e,d)=>{ if(e){r.writeHead(404);r.end();} else {r.writeHead(200,{'Content-Type': f.endsWith('.html')?'text/html':'application/octet-stream'});r.end(d);} }); }).listen(0);
const port = srv.address().port;
const exe = await sparticuz.executablePath();
const b = await chromium.launch({ executablePath: exe, args:[...sparticuz.args,'--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-webgl','--use-gl=angle','--disable-dev-shm-usage'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 }, hasTouch: true });
p.setDefaultTimeout(180000);
const logs=[]; p.on('console', m=>{ const t=m.text(); if(['error'].includes(m.type())&&!t.includes('GL Driver')) logs.push(m.type()+': '+t.slice(0,300)); });
p.on('pageerror', e=>logs.push('PAGEERROR: '+String(e.stack||e).slice(0,500)));
await p.goto(`http://localhost:${port}/?preset=low&webgl=1&autostart=1&starter=embrix&touch=1`, { waitUntil: 'domcontentloaded' });
try { await p.waitForFunction('window.__ready===true && window.__game.frame>45', null, { timeout: 170000 }); } catch(e){ logs.push('TIMEOUT ready'); }
await p.waitForTimeout(1200);
const r = await p.evaluate(async () => {
  const g = window.__game; const o = {};
  const pad = document.querySelector('[data-joystick="1"]');
  o.joystick = !!pad; o.actionBtn = !!document.querySelector('[data-testid="touch-action"]'); o.menuBtn = !!document.querySelector('[data-testid="touch-menu"]');
  o.mode0 = g.mode; o.p0 = [g.player.x, g.player.z];
  if (pad) {
    const r = pad.getBoundingClientRect(); const cx = r.left + r.width/2, cy = r.top + r.height/2;
    pad.dispatchEvent(new PointerEvent('pointerdown', { clientX: cx, clientY: cy, pointerId: 7, pointerType: 'touch', bubbles: true, cancelable: true }));
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: cx, clientY: cy - 46, pointerId: 7, pointerType: 'touch', bubbles: true }));
    o.touchMove = [g.touchMove.x, g.touchMove.y];
  }
  await new Promise(res => setTimeout(res, 2600));
  o.p1 = [g.player.x, g.player.z];
  o.dist = Math.hypot(o.p1[0]-o.p0[0], o.p1[1]-o.p0[1]);
  window.dispatchEvent(new PointerEvent('pointerup', { clientX: 0, clientY: 0, pointerId: 7, pointerType: 'touch', bubbles: true }));
  await new Promise(res => setTimeout(res, 400));
  o.touchMoveAfter = [g.touchMove.x, g.touchMove.y];
  o.movedWhileJoystick = o.dist;
  return o;
});
await p.waitForTimeout(600);
await p.screenshot({ path: '/tmp/touch-play.png', timeout: 170000 });
// menu button round trip
const m = await p.evaluate(async () => {
  const g = window.__game; const o = {};
  const btn = document.querySelector('[data-testid="touch-menu"]');
  if (btn) btn.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 9, pointerType: 'touch', bubbles: true, cancelable: true }));
  await new Promise(res => setTimeout(res, 700));
  o.modeAfterOpen = g.mode; o.menu = window.__ui.get().menu;
  return o;
});
await p.waitForTimeout(500);
await p.screenshot({ path: '/tmp/touch-menu.png', timeout: 170000 });
const c = await p.evaluate(async () => {
  const g = window.__game; const o = {};
  const btn = document.querySelector('[data-testid="touch-menu"]');
  if (btn) btn.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 10, pointerType: 'touch', bubbles: true, cancelable: true }));
  await new Promise(res => setTimeout(res, 700));
  o.modeAfterClose = g.mode; o.menu = window.__ui.get().menu;
  return o;
});
console.log('TOUCH', JSON.stringify(r));
console.log('MENU', JSON.stringify(m), JSON.stringify(c));
console.log('ERRORS', logs.slice(0,10).join(' | ') || 'none');
await b.close(); srv.close();
