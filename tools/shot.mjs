// usage: node shot.mjs <url-query> <outprefix> [camjs]
import { chromium } from 'playwright-core';
import http from 'http'; import fs from 'fs'; import path from 'path';
const dist = process.env.DIST || '/home/user/sandbox/dist';
const srv = http.createServer((q,r)=>{ let f=path.join(dist, q.url.split('?')[0]); if(f.endsWith('/')) f+='index.html'; fs.readFile(f,(e,d)=>{ if(e){r.writeHead(404);r.end();} else {r.writeHead(200,{'Content-Type': f.endsWith('.html')?'text/html':'application/octet-stream'});r.end(d);} }); }).listen(0);
const port = srv.address().port;
const query = process.argv[2] || 'preset=low'; const out = process.argv[3] || '/tmp/shot'; const js = process.argv[4] || '';
const b = await chromium.launch({ args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-webgl','--use-gl=angle'] });
const p = await b.newPage({ viewport: { width: Number(process.env.W||1280), height: Number(process.env.H||720) } });
const logs=[]; p.on('console', m=>{ const t=m.text(); if(['error','warning'].includes(m.type())) logs.push(m.type()+': '+t.slice(0,400)); });
p.on('pageerror', e=>logs.push('PAGEERROR: '+String(e.stack||e).slice(0,600)));
await p.goto(`http://localhost:${port}/?${query}`);
try { await p.waitForFunction('window.__ready===true', null, { timeout: 150000 }); } catch(e){ logs.push('TIMEOUT waiting for ready'); }
const info = await p.evaluate(()=>{ const g=window.__game; return g? {backend:g.engine.backend, effects:g.engine.effects, errors:g.engine.errors}:null; });
console.log('INFO', JSON.stringify(info));
console.log('LOGS0', logs.filter(l=>!l.includes('GL Driver')).slice(0,15).join('\n'));
const parts = js ? js.split('|||') : [''];
let n=0; for (const part of parts) { if (part) await p.evaluate(part); await p.waitForTimeout(Number(process.env.WAIT||3000)); await p.screenshot({ timeout: 150000, path: out + (parts.length>1?('_'+(n++)):'') + '.png' }); }
const st = await p.evaluate(()=>{ const g=window.__game; return g? {fps: Math.round(g.fps), frame:g.frame}:null; });
console.log('STATE', JSON.stringify(st));
console.log('TEST', JSON.stringify(await p.evaluate(()=>window.__test)));
console.log('LOGS', logs.slice(0,25).join('\n'));
await b.close(); srv.close();
