(async()=>{ const g=window.__game,U=window.__ui,w=ms=>new Promise(r=>setTimeout(r,ms)); const o={};
const until=async(f,ms=60000)=>{const t=Date.now(); while(!f()&&Date.now()-t<ms) await w(200); return f();};
const tp=async(x,z)=>{ g.player.set(x,g.map.height(x,z),z); await until(()=>g.nearest&&Math.hypot(g.nearest.x-x,g.nearest.z-z)<4,30000); };
const talk=async()=>{ g.interact(); await w(100); while(U.get().dialog){ g.advance(); await w(50);} };
const act=async(a)=>{ await until(()=>!g.busy,90000); await g.battleAct(a); };
try{
 await until(()=>g.frame>40,150000);
 g.newGame(); await w(200); while(U.get().dialog) g.advance();
 await tp(-24,26); o.prompt=U.get().hud.prompt; await talk(); await until(()=>U.get().starter,5000); o.starterOpen=U.get().starter; g.chooseStarter('plipp'); o.party=g.party.length; while(U.get().dialog) g.advance();
 g.party[0].hp=3; await w(300); await tp(-6,-4); await talk(); o.healed=g.party[0].hp;
 await tp(17,6); await talk(); o.shop=U.get().shop; g.coins=500; g.buy('great'); o.great=g.items.great; g.closeShop();
 g.items.ball=9; g.debugBattle('zappi',3); await until(()=>g.battle&&!g.busy,120000); o.battleMode=g.mode; g.battle.foe.hp=1; g.battle.rng=()=>0; await act({type:'ball',ball:'great'}); await until(()=>g.mode==='explore',90000); o.caught=g.party.length; o.dexZappi=g.dex.zappi;
 g.party[0].lv=15; g.party[0].xp=3000; g.coins=100;
 await tp(-12,430); await talk(); await until(()=>g.battle&&!g.busy,120000); o.trainer=g.battle&&g.battle.trainer&&g.battle.trainer.name;
 for(let i=0;i<3&&g.battle;i++){ g.battle.foe.hp=1; g.battle.rng=()=>0.5; await act({type:'move',idx:0}); await until(()=>!g.battle||!g.busy,120000); }
 await until(()=>g.mode==='explore',90000);
 o.mode=g.mode;o.badges=g.badges.join(',');o.coins=g.coins;o.lead=g.party[0].sp;o.lv=g.party[0].lv;
 g.save(); o.saved=!!localStorage.getItem('pocketlings.save.v1'); g.toggleMenu(); await w(200); o.menu=U.get().menu; g.closeMenu();
 g.debugBattle('pebblo',3); await until(()=>g.battle&&!g.busy,120000); g.battle.rng=()=>0; await act({type:'run'}); await until(()=>g.mode==='explore',60000); o.runMode=g.mode;
}catch(e){o.error=String(e&&e.stack||e);} window.__test=o; return o; })()
