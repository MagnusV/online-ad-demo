// node tools/labimang.mjs LAIUS KÕRGUS ESIMENE VIIMANE [kaust] : mängib tasemed päris puudutustega läbi ja mõõdab (server pordil 8125).
// jump = kaamera suurim hüpe px kaadris, bad = halvasti paigutatud jutumullid, waits = lasust järgmise sihtimiseni (s), end = lõpuakna tekstid, mis ei mahu. Pildid /tmp/labimang.
import { chromium } from 'playwright';
import fs from 'fs';
const [W,H,A,B,tag]=[+process.argv[2],+process.argv[3],+process.argv[4],+process.argv[5],process.argv[6]||'r1'],touch=W<900;
const dir=`/tmp/labimang/${tag}`;fs.mkdirSync(dir,{recursive:true});
const b=await chromium.launch(),ctx=await b.newContext({locale:process.env.LOC||'et-EE',viewport:{width:W,height:H},hasTouch:touch,isMobile:touch});
const p=await ctx.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message+' '+(e.stack||'').split('\n')[1]));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
await p.goto('http://localhost:8125/index.html?koik=1');await p.evaluate(()=>localStorage.setItem('angry-kremlins:seen',JSON.stringify(['terrain','circle','barrel','fuel','fence','hang','tnt','tv','cage','sign','facade','concrete','brick','wire','speaker','tough','soldier','boss','shot:basic','shot:split','shot:boost','shot:heavy','shot:bomb','used:basic','used:split','used:boost','used:heavy','used:bomb'].concat([0,1,2,3].flatMap(i=>['ch:'+i,'ch'+i,'chapter:'+i])))));
await p.reload();await p.waitForTimeout(1200);await p.click('#startB');await p.waitForTimeout(400);
const cdp=touch?await ctx.newCDPSession(p):null;
const T=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
await p.evaluate(()=>{ // mõõtja
  const M=window.__M={};window.__reset=()=>Object.assign(M,{f:0,jump:0,jumpAt:'',ballOut:0,ballOutMax:0,bubN:0,bubBad:{},stT:{},maxSt:{},last:null,lost:0});__reset();
  (function f(t){const a=__api,g=a.game,v=a.view;if(g&&!a.isPaused()){M.f++;const st=g.state;if(st!==M.st){M.st=st;M.t0=t;}const d=t-M.t0;M.maxSt[st]=Math.max(M.maxSt[st]||0,d);
    const top=v.toScreen(800,500);if(M.last&&t-M.lt<60){const j=Math.hypot(top.x-M.last.x,top.y-M.last.y)/Math.max(1,(t-M.lt)/16.7);if(j>M.jump){M.jump=j;M.jumpAt=st+' '+Math.round(d);}}M.last=top;M.lt=t;
    const c=g.current&&g.current.body;if(st==='fly'&&c&&!g.current.exploded&&c.position.x<1700&&c.position.x>0){const q=v.toScreen(c.position.x,c.position.y);if(q.x<-5||q.x>v.cw+5||q.y<-5){M.ballOut++;M.ballOutMax=Math.max(M.ballOutMax,-q.y,q.x-v.cw,-q.x);}}
    const deck=document.querySelector('#deck'),dk=deck.offsetHeight&&getComputedStyle(deck).display!=='none'?deck.getBoundingClientRect().top:1e9,ph=document.querySelector('#photo'),pb=getComputedStyle(ph).opacity>0.5&&ph.offsetHeight&&getComputedStyle(ph).display!=='none'?ph.getBoundingClientRect().bottom:0;
    const L=a.bubbles.filter(q=>q.box&&q.t>12&&q.t<q.life-14);M.bubN+=L.length;const bad=(k,q)=>{M.bubBad[k]=M.bubBad[k]||{n:0,ex:q.txt+' '+st+' ['+q.box.map(Math.round)+']'};M.bubBad[k].n++;};
    L.forEach((q,i)=>{const [x,y,w,h]=q.box;if(x<0||x+w>v.cw+1)bad('küljest väljas',q);if(y<54)bad('HUD-i all',q);if(pb&&y<pb-2)bad('foto all',q);if(y+h>dk)bad('paneeli all',q);const o=g.targets.concat(g.blocks).find(z=>z.id===q.id);if(o){const s=v.toScreen(o.position.x,o.position.y);if(s.x<-10||s.x>v.cw+10)bad('rääkija pole ekraanil',q);}
      L.slice(i+1).forEach(r=>{const z=r.box;if(x<z[0]+z[2]-3&&x+w>z[0]+3&&y<z[1]+z[3]-3&&y+h>z[1]+3)bad('kattuvad',q);});});}
    requestAnimationFrame(f);})(performance.now());
});
const aim=()=>p.evaluate(()=>{const g=__api.game,a=g.anchor,t=g.current.type,L=g.targets.filter(q=>!q.sl.dead);if(!L.length)return null;let c=[];const R=L[Math.floor(Math.random()*Math.min(2,L.length))];
  for(let an=6;an<=66;an+=3)for(let f=.6;f<=1.001;f+=.08){const r=an*Math.PI/180,px=-Math.cos(r)*g.cfg.maxPull*f,py=Math.sin(r)*g.cfg.maxPull*f,P=g.trajectory(px,py,70,2);let m=1e9,mi=0;P.forEach((q,i)=>{const d=Math.hypot(q.x-R.position.x,q.y-R.position.y);if(d<m){m=d;mi=i;}});c.push({px,py,m,mi});}
  c.sort((x,y)=>x.m-y.m);const s=c[Math.floor(Math.random()*4)];const v=__api.view;return {px:s.px,py:s.py,k:v.finger/g.cfg.maxPull,type:t,tap:s.mi*2*(.45+Math.random()*.35),b:v.toScreen(a.x,a.y)};});
const out=[];
for(let l=A;l<=B;l++){await p.evaluate(l=>{document.querySelector('#toSelect1').click();},l).catch(()=>{});await p.waitForTimeout(250);await p.evaluate(l=>{document.querySelectorAll('#levels button')[l-1].click();__reset();},l);
  const t0=Date.now();await p.waitForTimeout(700);await p.screenshot({path:`${dir}/${W}-${String(l).padStart(2,'0')}-a.png`});let sh=0,res='?',waits=[];
  while(Date.now()-t0<110000){if(await p.isVisible('#tipB')){await p.click('#tipB').catch(()=>{});await p.waitForTimeout(300);continue;}
    if(await p.evaluate(()=>document.querySelector('#end').classList.contains('on')||document.querySelector('#finale').classList.contains('on'))){res=await p.textContent('#endT');break;}
    const st=await p.evaluate(()=>({s:__api.game.state,l:__api.looking,c:!!__api.game.current}));
    if(st.s==='aim'&&!st.l&&st.c){await p.waitForTimeout(500);if(sh===0)await p.screenshot({path:`${dir}/${W}-${String(l).padStart(2,'0')}-b.png`});const q=await aim();if(!q){await p.waitForTimeout(300);continue;}
      const x0=touch?W*.62:q.b.x<20?W*.4:q.b.x,y0=touch?H*.6:q.b.y,ex=x0+q.px*q.k,ey=y0+q.py*q.k,n=sh;
      if(touch){await T('touchStart',x0,y0);for(let i=1;i<=6;i++){await T('touchMove',x0+(ex-x0)*i/6,y0+(ey-y0)*i/6);await p.waitForTimeout(35);}await p.waitForTimeout(120);await T('touchEnd');}
      else{await p.mouse.move(x0,y0);await p.mouse.down();await p.mouse.move(ex,ey,{steps:6});await p.waitForTimeout(120);await p.mouse.up();}
      sh++;const t1=Date.now();await p.waitForTimeout(30);const s2=await p.evaluate(()=>__api.game.state);if(s2==='aim')out.push(`tase ${l}: lask ei läinud lendu`);
      await p.waitForTimeout(Math.min(1500,q.tap*16.7));if(touch){await T('touchStart',W*.5,H*.5);await T('touchEnd');}else{await p.mouse.move(W*.5,H*.4);await p.mouse.down();await p.mouse.up();}
      await p.waitForTimeout(550);if(sh<=2)await p.screenshot({path:`${dir}/${W}-${String(l).padStart(2,'0')}-${sh===1?'c':'d'}.png`});
      await p.waitForFunction(()=>['aim','won','lost'].includes(__api.game.state),null,{timeout:25000}).catch(()=>out.push(`tase ${l}: lask ei lõppe 25 s jooksul`));waits.push(((Date.now()-t1)/1000).toFixed(1));}
    else await p.waitForTimeout(120);}
  if(res==='?')console.log('KINNI',JSON.stringify(await p.evaluate(()=>{const g=__api.game;return{st:g.state,cur:g.current&&{t:g.current.type,ex:g.current.exploded,b:!!g.current.body},q:g.queue,left:g.targets.map(t=>[t.sl.who,t.sl.dead,Math.round(t.position.x),Math.round(t.position.y)]),pa:__api.isPaused(),look:__api.looking,tip:document.querySelector('#tip').className,tipB:!!document.querySelector('#tipB').offsetWidth,txt:document.querySelector('#tipT').textContent,scr:(document.querySelector('.screen.on')||{}).id};})));
  await p.waitForTimeout(900);await p.screenshot({path:`${dir}/${W}-${String(l).padStart(2,'0')}-e.png`});
  const m=await p.evaluate(()=>{const o=[];document.querySelectorAll('#end button,#end h2,#endS,#endH,#tally div').forEach(e=>{if(!e.offsetWidth)return;const r=e.getBoundingClientRect();if(r.bottom>innerHeight+1||r.right>innerWidth+1||r.left<-1||r.top<-1)o.push((e.id||e.textContent.slice(0,15))+' väljas');if(e.scrollWidth>e.clientWidth+2)o.push((e.id||e.textContent.slice(0,15))+' tekst ei mahu');});const M=__M;return {end:o,jump:+M.jump.toFixed(1),jumpAt:M.jumpAt,ballOut:M.ballOut,bo:Math.round(M.ballOutMax),bub:M.bubN,bad:M.bubBad,max:Object.fromEntries(Object.entries(M.maxSt).map(([k,v])=>[k,+(v/1000).toFixed(1)])),score:__api.getState().score};});
  console.log(JSON.stringify({l,res,sh,s:Math.round((Date.now()-t0)/1000),waits:waits.join(' '),...m}));}
console.log('LÕPP',W,'vead',errs.length,errs.slice(0,5),out);await b.close();
