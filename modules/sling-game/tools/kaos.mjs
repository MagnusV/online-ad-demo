// node tools/kaos.mjs [sekundeid] : suvalised puudutused, pööramine, paus, binokkel ja tasemevahetus segamini; otsib vigu ja kinnijäämisi (server pordil 8125).
import { chromium } from 'playwright';
const b=await chromium.launch(),c=await b.newContext({locale:'et-EE',viewport:{width:390,height:660},hasTouch:true,isMobile:true}),p=await c.newPage(),er=[];p.on('pageerror',e=>er.push(e.message+(e.stack||'').split('\n')[1]));p.on('console',m=>m.type()==='error'&&er.push(m.text()));
await p.goto('http://localhost:8125/index.html?koik=1');await p.waitForTimeout(1200);await p.tap('#startB');await p.waitForTimeout(300);await p.evaluate(()=>document.querySelectorAll('#levels button')[0].click());
const cdp=await c.newCDPSession(p),T=(t,pts)=>cdp.send('Input.dispatchTouchEvent',{type:t,touchPoints:pts});const R=n=>Math.floor(Math.random()*n);let W=390,H=660,log={},stuck=[],lastS='',lastT=Date.now();const t0=Date.now(),D=+(process.argv[2]||240)*1000;
while(Date.now()-t0<D){const k=['pull','pull','pull','pull','tap','tap','watch','pause','rotate','two','photo','level','hide','restart','edge','drone'][R(16)];log[k]=(log[k]||0)+1;
 try{
 if(await p.isVisible('#tipB')&&R(2))await p.tap('#tipB',{timeout:500});
 const scr=await p.evaluate(()=>{const s=document.querySelector('.screen.on');return s&&s.id;});
 if(scr){const bs=await p.$$(`#${scr} button`);const vis=[];for(const q of bs)if(await q.isVisible()&&await q.isEnabled())vis.push(q);if(vis.length)await vis[R(Math.min(vis.length,scr==='select'?26:9))].tap({timeout:600}).catch(()=>{});await p.waitForTimeout(200);if(scr==='title'||scr==='settings'||scr==='stats'){await p.evaluate(()=>{document.querySelector('#startB').click();});}continue;}
 if(k==='pull'||k==='edge'){const x=k==='edge'?10+R(30):W*.4+R(W*.5),y=H*.4+R(H*.5);await T('touchStart',[{x,y}]);for(let i=1;i<6;i++){await T('touchMove',[{x:x-22*i,y:y+(R(20)-4)*i}]);await p.waitForTimeout(16);}if(R(6)===0)await T('touchCancel',[]);else await T('touchEnd',[]);}
 if(k==='tap'){await T('touchStart',[{x:R(W),y:H*.3+R(H*.4)}]);await T('touchEnd',[]);}
 if(k==='two'){await T('touchStart',[{x:200,y:300}]);await T('touchStart',[{x:200,y:300,id:0},{x:300,y:320,id:1}]);await T('touchMove',[{x:150,y:310,id:0},{x:310,y:330,id:1}]);await T('touchEnd',[]);}
 if(k==='watch')await p.evaluate(()=>{const e=[...document.querySelectorAll('.watchB')].find(e=>e.offsetWidth&&!e.classList.contains('droneB'));e&&e.click();});
 if(k==='drone')await p.evaluate(()=>{const e=[...document.querySelectorAll('.droneB')].find(e=>e.offsetWidth);e&&e.click();});
 if(k==='photo'&&await p.isVisible('#photo'))await p.evaluate(()=>document.querySelector('#photo').click());
 if(k==='pause'){await p.evaluate(()=>document.querySelector('#pauseB').click());await p.waitForTimeout(150);await p.evaluate(()=>document.querySelector('#resumeB').click());}
 if(k==='rotate'){[W,H]=W<H?[784,331]:[390,660];await p.setViewportSize({width:W,height:H});}
 if(k==='level'&&R(3)===0)await p.evaluate(l=>{document.querySelector('#toSelect1').click();document.querySelectorAll('#levels button')[l].click();},R(26));
 if(k==='restart'&&R(3)===0)await p.evaluate(()=>document.querySelector('#restartB').click());
 if(k==='hide'){await p.evaluate(()=>{window.dispatchEvent(new Event('blur'));});}
 }catch(e){log.err=(log.err||0)+1;log.last=e.message.slice(0,90);}
 await p.waitForTimeout(100+R(500));
 const s=await p.evaluate(()=>{const g=__api.game,v=__api.view;return {k:g.state+g.shotsUsed+__api.getState().level+(document.querySelector('.screen.on')||{}).id+__api.isPaused(),st:g.state,p:__api.isPaused(),scr:!!document.querySelector('.screen.on'),tip:document.querySelector('#tip').classList.contains('on'),ok:[v.s,v.camX].every(isFinite)&&v.s>.05&&v.s<3,s:v.s,cam:v.camX};});
 if(!s.ok)stuck.push('kaamera '+JSON.stringify(s));if(s.p&&!s.scr&&!s.tip)stuck.push('paus ilma aknata '+k+' '+s.k);if(s.k!==lastS){lastS=s.k;lastT=Date.now();}else if(s.st!=='aim'&&!s.p&&Date.now()-lastT>15000){stuck.push('kinni '+s.k);lastT=Date.now();}
}
const mem=await p.evaluate(()=>performance.memory?Math.round(performance.memory.usedJSHeapSize/1e6):0);await p.screenshot({path:'/tmp/kaos.png'});
console.log(JSON.stringify(log),'vead',er.length,[...new Set(er)].slice(0,5),'kahtlased',stuck.length,[...new Set(stuck)].slice(0,8),'mälu MB',mem);await b.close();
