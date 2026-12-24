// teleripilt „Luikede järv“ kaadrireaks (tv/*.jpg): mängib vana lõuendifinaali (ballett.js) sammhaaval; vajab serverit pordil 8125
import { chromium } from 'playwright';import fs from 'fs';const b=await chromium.launch();const p=await b.newPage({viewport:{width:1180,height:740},locale:'et-EE'});p.on('pageerror',e=>console.log('VIGA',e.message));
const D=new URL('.',import.meta.url).pathname;fs.mkdirSync(D+'tv',{recursive:true});let s=fs.readFileSync(D+'lift.js','utf8')+'\n'+fs.readFileSync(D+'ballett.js','utf8');const R=(a,c)=>{if(!s.includes(a))throw a;s=s.replace(a,c)};
R("function screen(b, t, n) {","function screen(b, t, n) { if (scr.width !== 960) { scr.width = 960; scr.height = Math.round(960 * SH / SW); }");
R("if (!gone) screen(b, t, n);","screen(b, t, n); window.__scr = scr; return;");
R("var th = 50; x.fillStyle = '#1c1c1c'; x.fillRect(-20, H - th, W + 40, th);","var th = 0;");R("x.fillText(NEWS, i * nw + nx, H - 22);",";");
R("{ x: b > 6.9 ? (b > 7.6 ? 0 : -0.8) : 0, y: b > 6.9 ? -0.9 : 0 }","{ x: b > 6.5 ? (b > 7.3 ? 0.15 : 0.8) : 0, y: b > 6.5 ? -0.9 : 0 }");
R("snow(on < 1","0 && snow(on < 1");
await p.route('**/sling-finale.js*',r=>r.fulfill({body:s,contentType:'text/javascript'}));
await p.addInitScript(()=>{delete window.AudioContext;delete window.webkitAudioContext;let q=[],T=0;window.__real=false;const A=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=cb=>window.__real?(q.push(cb),q.length):A(cb);window.__step=ms=>{T+=ms;const l=q;q=[];l.forEach(f=>f(1e6+T))}});
await p.goto('http://localhost:8125/index.html?test=1');await p.waitForTimeout(1200);await p.click('#startB');await p.waitForTimeout(300);await p.evaluate(()=>{window.__real=true});await p.waitForTimeout(100);await p.click('#finaleB');await p.waitForFunction(()=>window.__fin,null,{timeout:60000,polling:200});await p.waitForTimeout(3000);
for(let i=0;i<20*60;i++){const d=await p.evaluate(()=>{__step(1000/60);return window.__scr?__scr.toDataURL('image/jpeg',.93):''});if(d&&i>=130)fs.writeFileSync(`${D}tv/${String(i).padStart(4,'0')}.jpg`,Buffer.from(d.split(',')[1],'base64'))}
await b.close();
