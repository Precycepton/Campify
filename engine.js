'use strict';
/* ---------- decks ---------- */
const decks=[new Audio(),new Audio()];decks.forEach(a=>{a.preload='auto'});
let ci=0;const D=()=>decks[ci];
const urls=[null,null];
let playTok=0,xfTimer=0,xfOld=null,xfading=false,trk=null,sleepT=0,sleepEot=false,errRun=0;
const hasSrc=a=>!!a.getAttribute('src');
const applyVol=(a,m=1)=>{a.volume=Math.max(0,Math.min(1,S.vol*m))};
function setSrc(i,blob){if(urls[i])URL.revokeObjectURL(urls[i]);urls[i]=URL.createObjectURL(blob);decks[i].src=urls[i]}
function setUrl(i,url){if(urls[i]){URL.revokeObjectURL(urls[i]);urls[i]=null}const d=decks[i];d._noco=0;d.crossOrigin='anonymous';d.src=url}
function clearDeck(i){const a=decks[i];a.pause();a.removeAttribute('src');a.load();if(urls[i]){URL.revokeObjectURL(urls[i]);urls[i]=null}}
function prepDeck(a){a.loop=S.repeat===2;a.playbackRate=S.speed;a.preservesPitch=true;a.mozPreservesPitch=true;a.webkitPreservesPitch=true}
function killFade(){if(xfTimer){clearInterval(xfTimer);xfTimer=0}if(xfOld!=null){clearDeck(xfOld);xfOld=null;applyVol(D())}xfading=false}

/* ---------- queue ---------- */
function buildOrder(first){const b=S.q.base;
  if(S.shuffle){const rest=b.filter(x=>x!==first);shuf(rest);S.q.order=first?[first,...rest]:rest}else S.q.order=[...b]}
function startQueue(ids,startId,ctx){ids=ids.filter(i=>S.songs.has(i));if(!ids.length)return;if(!ids.includes(startId))startId=ids[0];
  S.q.base=[...ids];S.q.ctx=ctx||'Library';buildOrder(startId);playAt(Math.max(0,S.q.order.indexOf(startId)))}
function shuffleStart(ids,ctx){ids=ids.filter(i=>S.songs.has(i));if(!ids.length)return;S.shuffle=true;startQueue(ids,ids[Math.floor(Math.random()*ids.length)],ctx)}
function ensureGraphIfNeeded(){if((S.eqOn||S.norm||S.viz)&&navigator.userActivation&&navigator.userActivation.hasBeenActive)ensureGraph()}
async function playAt(pos,o={}){
  const id=S.q.order[pos],s=S.songs.get(id);if(!s)return;
  killFade();const tok=++playTok;
  S.q.pos=pos;S.cur=id;trk={id,acc:0,last:-1,counted:false};
  updateMeta(s);ui();markPlaying();applyAmbient(s);npChanged();
  if(s.url){if(!navigator.onLine){toast("You're offline \u2014 this track streams from the Internet Archive");return}
    clearDeck(1-ci);ensureGraphIfNeeded();setUrl(ci,s.url);const a=D();prepDeck(a);applyVol(a);if(o.start>0)a.currentTime=o.start;
    try{await a.play()}catch(e){}savePrefs();return}
  let rec;try{rec=await dbGet('blobs',id)}catch(e){}
  if(tok!==playTok)return;
  if(!rec){toast('Audio file missing');return}
  clearDeck(1-ci);ensureGraphIfNeeded();
  setSrc(ci,rec.blob);const a=D();prepDeck(a);applyVol(a);
  if(o.start>0)a.currentTime=o.start;
  try{await a.play()}catch(e){}
  savePrefs()}
function toggle(){if(!S.cur)return;const a=D();
  if(!hasSrc(a)){const st=S.resume&&S.resume.id===S.cur?S.resume.t:0;S.resume=null;playAt(S.q.pos,{start:st});return}
  if(G&&G.ctx.state==='suspended')G.ctx.resume();
  if(a.paused)a.play().catch(()=>{});else pauseAll()}
function pauseAll(){killFade();D().pause()}
function autoFill(){const q=S.q,cur=S.songs.get(S.cur);if(!cur)return false;
  const recent=new Set(q.order.slice(-60)),ar=mainArtist(cur);
  let pool=[...S.songs.values()].filter(s=>!recent.has(s.id));
  const sim=pool.filter(s=>(ar&&mainArtist(s)===ar)||(cur.genre&&s.genre===cur.genre));
  pool=shuf(sim.length>=5?sim:pool).slice(0,20);if(!pool.length)return false;
  q.order.push(...pool.map(s=>s.id));q.base.push(...pool.map(s=>s.id));q.ctx='Autoplay';return true}
function next(auto){const q=S.q;if(!q.order.length)return;
  if(auto&&sleepEot){sleepEot=false;S.sleep=null;pauseAll();toast('Sleep timer: paused');ui();return}
  let p=q.pos+1;
  if(p>=q.order.length){
    if(S.repeat===1){if(S.shuffle)buildOrder(null);p=0}
    else if(S.autoplay){const cs=S.songs.get(S.cur);if(!(cs&&cs.url)&&autoFill()){p=q.pos+1}else{suggestNext(auto);return}}
    else if(!auto){if(S.shuffle)buildOrder(null);p=0}
    else{pauseAll();D().currentTime=0;ui();return}}
  playAt(p)}
let sugBusy=false;
async function suggestNext(auto){if(sugBusy)return;sugBusy=true;const q=S.q,cur=S.songs.get(S.cur);let ids=[];
  try{if(typeof IA!=='undefined'&&navigator.onLine){toast('Finding similar songs\u2026');if(cur&&cur.src==='Jamendo'&&typeof JM!=='undefined')ids=await JM.similar(cur,new Set(q.order));else if(cur&&cur.src==='Audius'&&typeof AU!=='undefined')ids=await AU.similar(cur,new Set(q.order));if(!ids.length)ids=await IA.similar(cur,new Set(q.order))}}catch(e){}
  sugBusy=false;
  if(ids.length){const start=q.order.length;q.order.push(...ids);q.base.push(...ids);q.ctx='Similar songs';playAt(start);return}
  if(autoFill()){playAt(q.pos+1);return}
  if(auto){pauseAll();D().currentTime=0;ui()}else{if(S.shuffle)buildOrder(null);playAt(0)}}
function prev(){const q=S.q;if(!q.order.length)return;if(D().currentTime>3){D().currentTime=0;return}
  if(q.pos>0)return playAt(q.pos-1);if(S.repeat===1)return playAt(q.order.length-1);D().currentTime=0}
function toggleShuffle(){S.shuffle=!S.shuffle;const q=S.q;
  if(q.order.length){if(S.shuffle)buildOrder(S.cur);else q.order=[...q.base];q.pos=Math.max(0,q.order.indexOf(S.cur))}
  ui();npChanged();savePrefs()}
function cycleRepeat(){S.repeat=(S.repeat+1)%3;decks.forEach(a=>a.loop=S.repeat===2);ui();savePrefs();toast(['Repeat off','Repeat all','Repeat one'][S.repeat])}
function enqueue(id,nextUp){const q=S.q;if(!q.order.length){startQueue([id],id,'Queue');return}
  q.order.splice(nextUp?q.pos+1:q.order.length,0,id);
  const bi=q.base.indexOf(S.cur);q.base.splice(nextUp&&bi>=0?bi+1:q.base.length,0,id);
  toast(nextUp?'Playing next':'Added to queue');npChanged();savePrefs()}
function removeFromQueue(pos){const q=S.q;if(pos<=q.pos||pos>=q.order.length)return;const id=q.order[pos];q.order.splice(pos,1);const bi=q.base.lastIndexOf(id);if(bi>=0)q.base.splice(bi,1);npChanged();savePrefs()}
function clearQueue(){const q=S.q;q.order=q.order.slice(0,q.pos+1);q.base=[...q.order];npChanged();savePrefs();toast('Queue cleared')}

/* ---------- crossfade ---------- */
function maybeCrossfade(){
  if(xfading||S.xf<=0||S.repeat===2||sleepEot)return;
  const a=D(),d=a.duration,t=a.currentTime;if(!isFinite(d)||d<S.xf*2+2||a.paused||d-t>S.xf)return;
  const q=S.q;let p=q.pos+1;if(p>=q.order.length){if(S.repeat===1)p=0;else return}
  startFade(p)}
async function startFade(p){
  xfading=true;const id=S.q.order[p],s=S.songs.get(id);if(!s){xfading=false;return}
  const tok=++playTok;let rec;if(s.url)rec=navigator.onLine?{url:s.url}:null;else try{rec=await dbGet('blobs',id)}catch(e){}
  if(tok!==playTok||!rec){if(tok===playTok)xfading=false;return}
  const old=ci,nw=1-ci;clearDeck(nw);ensureGraphIfNeeded();(rec.url?setUrl(nw,rec.url):setSrc(nw,rec.blob));const b=decks[nw];prepDeck(b);b.volume=0;
  try{await b.play()}catch(e){if(tok===playTok)xfading=false;return}
  if(tok!==playTok){b.pause();return}
  ci=nw;xfOld=old;S.q.pos=p;S.cur=id;trk={id,acc:0,last:-1,counted:false};
  updateMeta(s);ui();markPlaying();applyAmbient(s);npChanged();savePrefs();
  const od=decks[old],dur=Math.max(800,Math.min(S.xf*1000,((od.duration||S.xf)-od.currentTime)*1000)),t0=performance.now();
  xfTimer=setInterval(()=>{const k=Math.min(1,(performance.now()-t0)/dur);applyVol(decks[nw],Math.sin(k*Math.PI/2));applyVol(decks[old],Math.cos(k*Math.PI/2));
    if(k>=1){clearInterval(xfTimer);xfTimer=0;clearDeck(old);xfOld=null;xfading=false;applyVol(decks[nw])}},70)}

/* ---------- stats ---------- */
const dirty=new Set();let dirtyT=0;
function markDirty(id){dirty.add(id);if(!dirtyT)dirtyT=setTimeout(flushStats,5000)}
async function flushStats(){dirtyT=0;for(const id of [...dirty]){const s=S.songs.get(id);if(s)try{await dbPut('songs',s)}catch(e){}}dirty.clear()}
function trackStats(a){if(!trk||a.paused)return;const t=a.currentTime;
  if(trk.last>=0){const dt=t-trk.last;if(dt>0&&dt<1.5){trk.acc+=dt;const s=S.songs.get(trk.id);if(s){s.listen=(s.listen||0)+dt}}}
  trk.last=t;
  if(!trk.counted&&trk.acc>=Math.min(30,(a.duration||60)/2)){trk.counted=true;const s=S.songs.get(trk.id);if(s){s.plays=(s.plays||0)+1;s.last=Date.now();markDirty(s.id)}}}
window.addEventListener('pagehide',()=>{flushStats();savePrefs(true)});
document.addEventListener('visibilitychange',()=>{if(document.hidden){flushStats();savePrefs(true)}});

/* ---------- deck events ---------- */
decks.forEach(a=>{
  const mine=e=>e.target===D();
  a.addEventListener('play',e=>{if(!mine(e))return;ui();if('mediaSession'in navigator)navigator.mediaSession.playbackState='playing';vizLoop()});
  a.addEventListener('pause',e=>{if(!mine(e))return;ui();if('mediaSession'in navigator)navigator.mediaSession.playbackState='paused';savePrefs()});
  a.addEventListener('ended',e=>{if(mine(e))next(true)});
  a.addEventListener('playing',e=>{if(mine(e))errRun=0});
  a.addEventListener('loadedmetadata',e=>{if(mine(e)){tick();posState()}});
  a.addEventListener('error',e=>{if(!mine(e)||!hasSrc(a))return;const cs=S.songs.get(S.cur);
    if(cs&&cs.url&&a.crossOrigin&&!G&&!a._noco){a._noco=1;a.removeAttribute('crossorigin');a.src=cs.url;a.play().catch(()=>{});return}
    toast(cs&&cs.url?"Couldn't stream this track":"Can't play this file");if(++errRun<4&&S.q.order.length>1)setTimeout(()=>next(true),700)});
  let lastPos=0;a.addEventListener('timeupdate',e=>{if(!mine(e))return;tick();trackStats(a);if(S.xf>0)maybeCrossfade();const n=Date.now();if(n-lastPos>1000){lastPos=n;posState()}if(n-svT>6000){svT=n;savePrefs()}})});
let svT=0;
function posState(){try{const a=D();if('mediaSession'in navigator&&isFinite(a.duration)&&a.duration>0)navigator.mediaSession.setPositionState({duration:a.duration,position:Math.min(a.currentTime,a.duration),playbackRate:a.playbackRate||1})}catch(e){}}
function updateMeta(s){if(!('mediaSession'in navigator))return;const u=coverUrl(s);
  navigator.mediaSession.metadata=new MediaMetadata({title:s.title,artist:s.artist,album:s.album||'Auralis',artwork:u?[{src:u,sizes:'512x512',type:(s.cover&&s.cover.type)||'image/jpeg'}]:[{src:new URL('icon-512.png',location.href).href,sizes:'512x512',type:'image/png'}]})}
if('mediaSession'in navigator){const ms=navigator.mediaSession;
  [['play',()=>{const a=D();if(!hasSrc(a))toggle();else a.play().catch(()=>{})}],['pause',()=>pauseAll()],['previoustrack',()=>prev()],['nexttrack',()=>next()],
   ['seekbackward',d=>{D().currentTime=Math.max(0,D().currentTime-(d.seekOffset||10))}],
   ['seekforward',d=>{D().currentTime=Math.min(D().duration||1e9,D().currentTime+(d.seekOffset||10))}],
   ['seekto',d=>{D().currentTime=d.seekTime}],
   ['stop',()=>{pauseAll();D().currentTime=0}]].forEach(([a,f])=>{try{ms.setActionHandler(a,f)}catch(e){}})}

/* ---------- speed / sleep ---------- */
function setSpeed(v){S.speed=v;decks.forEach(a=>{a.playbackRate=v});savePrefs();ui()}
function setSleep(m){clearTimeout(sleepT);sleepEot=false;S.sleep=null;
  if(m==='eot'){sleepEot=true;S.sleep={eot:true};toast('Will pause when this song ends')}
  else if(m){S.sleep={end:Date.now()+m*60000};sleepT=setTimeout(sleepFire,m*60000);toast(`Sleep timer: ${m} min`)}
  else toast('Sleep timer off');ui()}
function sleepFire(){S.sleep=null;const a=D(),v0=S.vol,t0=performance.now();
  const iv=setInterval(()=>{const k=Math.min(1,(performance.now()-t0)/6000);a.volume=Math.max(0,v0*(1-k));if(k>=1){clearInterval(iv);pauseAll();applyVol(a);ui();toast('Sleep timer: good night')}},100);ui()}

/* ---------- equalizer / normalizer / analyser ---------- */
const EQF=[32,64,125,250,500,1000,2000,4000,8000,16000];
const EQP={Flat:[0,0,0,0,0,0,0,0,0,0],'Bass boost':[6,5,4,2,0,0,0,0,0,0],'Treble boost':[0,0,0,0,0,0,2,4,5,6],Vocal:[-2,-2,-1,1,3,4,3,1,0,-1],Rock:[4,3,2,-1,-2,-1,2,3,4,4],Electronic:[5,4,1,0,-2,2,1,2,4,5],'Hip-hop':[5,4,2,3,-1,-1,2,0,2,3],Acoustic:[4,3,2,1,2,2,3,3,2,1],Loudness:[6,4,0,0,-2,0,-1,-5,5,1]};
let G=null;
function ensureGraph(){if(G)return G;const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;
  try{const ctx=new AC();
    const filters=EQF.map((f,i)=>{const b=ctx.createBiquadFilter();b.type=i===0?'lowshelf':i===9?'highshelf':'peaking';b.frequency.value=f;b.Q.value=1.1;return b});
    const comp=ctx.createDynamicsCompressor(),an=ctx.createAnalyser(),pre=ctx.createGain();an.fftSize=256;an.smoothingTimeConstant=.8;
    decks.forEach(d=>ctx.createMediaElementSource(d).connect(pre));
    let n=pre;filters.forEach(f=>{n.connect(f);n=f});n.connect(comp);comp.connect(an);an.connect(ctx.destination);
    G={ctx,filters,comp,an,pre};applyEq();ctx.resume().catch(()=>{});return G}catch(e){G=null;return null}}
function applyEq(){if(!G)return;const g=S.eqOn?S.eq.g:Array(10).fill(0);G.filters.forEach((f,i)=>{f.gain.value=g[i]});
  G.pre.gain.value=Math.pow(10,-Math.max(0,...g)*.6/20);
  const c=G.comp;if(S.norm){c.threshold.value=-24;c.knee.value=20;c.ratio.value=3.5;c.attack.value=.01;c.release.value=.25}else{c.threshold.value=0;c.knee.value=0;c.ratio.value=1}}
function useGraph(){if(S.eqOn||S.norm||S.viz){const g=ensureGraph();if(!g)toast('Audio effects not supported here')}applyEq()}

/* ---------- visualizer ---------- */
let vizRaf=0;
function vizLoop(){cancelAnimationFrame(vizRaf);vizRaf=0;
  if(!S.viz||!G||document.hidden||D().paused||!npVisible())return;
  const cv=$('#viz'),cx=cv.getContext('2d'),bins=new Uint8Array(G.an.frequencyBinCount);let last=0;
  const draw=t=>{vizRaf=requestAnimationFrame(draw);if(t-last<40)return;last=t;if(D().paused||document.hidden||!npVisible()){cancelAnimationFrame(vizRaf);vizRaf=0;return}
    G.an.getByteFrequencyData(bins);const W=cv.width,H=cv.height,n=32,bw=W/n;cx.clearRect(0,0,W,H);
    const cs=getComputedStyle(document.documentElement),g=cx.createLinearGradient(0,H,0,0);g.addColorStop(0,cs.getPropertyValue('--a1').trim()||'#6fb9ee');g.addColorStop(1,cs.getPropertyValue('--a3').trim()||'#9bd8ff');cx.fillStyle=g;
    for(let i=0;i<n;i++){const v=bins[Math.floor(i*i/n*(bins.length*.8)/n)+1]/255,h=Math.max(3,v*H);cx.beginPath();cx.roundRect?cx.roundRect(i*bw+2,H-h,bw-4,h,3):cx.rect(i*bw+2,H-h,bw-4,h);cx.fill()}};
  vizRaf=requestAnimationFrame(draw)}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)vizLoop()});

/* ---------- ambient colour / theme / starfield ---------- */
const tints=new Map();
async function songTint(s){if(tints.has(s.id))return tints.get(s.id);
  let r={h:hue((s.album||'')+s.artist+s.title),s:62};
  if(s.cover){try{const bm=await createImageBitmap(s.cover,{resizeWidth:24,resizeHeight:24}),c=document.createElement('canvas');c.width=c.height=24;const x=c.getContext('2d');x.drawImage(bm,0,0);
    const d=x.getImageData(0,0,24,24).data;let X=0,Y=0,W=0,SS=0;
    for(let i=0;i<d.length;i+=4){const R=d[i]/255,Gc=d[i+1]/255,B=d[i+2]/255,mx=Math.max(R,Gc,B),mn=Math.min(R,Gc,B),l=(mx+mn)/2,dl=mx-mn;if(dl<.04)continue;
      const sat=dl/(1-Math.abs(2*l-1)||1);let h=mx===R?((Gc-B)/dl)%6:mx===Gc?(B-R)/dl+2:(R-Gc)/dl+4;h*=60;if(h<0)h+=360;
      const w=sat*(1-Math.abs(2*l-1))+.01;X+=Math.cos(h*Math.PI/180)*w;Y+=Math.sin(h*Math.PI/180)*w;W+=w;SS+=sat*w}
    if(W>.2){let h=Math.atan2(Y,X)*180/Math.PI;if(h<0)h+=360;r={h:Math.round(h),s:Math.max(40,Math.min(88,Math.round(SS/W*100)))}}}catch(e){}}
  tints.set(s.id,r);return r}
async function applyAmbient(s){if(!s)return;const t=await songTint(s);if(S.cur!==s.id)return;const r=document.documentElement.style;r.setProperty('--amb-h',t.h);r.setProperty('--amb-s',Math.round(t.s*.55))}
function applyTheme(){document.body.classList.toggle('noart',!S.ambient);document.body.classList.toggle('anim',S.anim);
  const m=document.querySelector('meta[name=theme-color]');if(m)m.content='#02050b';FX.run()}
const FX=(()=>{const cv=$('#stars'),cx=cv.getContext('2d');let W=0,H=0,stars=[],shoot=null,raf=0,last=0;
  function size(){const d=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;cv.width=W*d;cv.height=H*d;cx.setTransform(d,0,0,d,0,0);
    const r=mulberry(42);stars=Array.from({length:Math.round(W*H/9000)},()=>({x:r()*W,y:r()*H,r:r()*1.2+.25,p:r()*6.28,s:r()*1.4+.4,c:r()<.2}))}
  function draw(t,anim){cx.clearRect(0,0,W,H);if(!anim)return;const tint='#bfe0ff';
    for(const s of stars){const a=anim?.3+.7*(.5+.5*Math.sin(t/1000*s.s+s.p)):.7;cx.globalAlpha=a;cx.fillStyle=s.c?tint:'#fff';cx.beginPath();cx.arc(s.x,s.y,s.r,0,6.283);cx.fill()}cx.globalAlpha=1;
    if(anim){if(!shoot&&Math.random()<.004)shoot={x:W*(.3+Math.random()*.7),y:Math.random()*H*.4,l:1};
      if(shoot){const k=shoot,g=cx.createLinearGradient(k.x,k.y,k.x+70,k.y-35);g.addColorStop(0,`rgba(255,255,255,${k.l})`);g.addColorStop(1,'rgba(255,255,255,0)');cx.strokeStyle=g;cx.lineWidth=1.6;cx.beginPath();cx.moveTo(k.x,k.y);cx.lineTo(k.x+70,k.y-35);cx.stroke();k.x-=11;k.y+=5.5;k.l-=.025;if(k.l<=0)shoot=null}}}
  const loop=t=>{raf=requestAnimationFrame(loop);if(t-last<42)return;last=t;draw(t,true)};
  function run(){cancelAnimationFrame(raf);raf=0;if(S.anim&&!document.hidden&&!matchMedia('(prefers-reduced-motion: reduce)').matches)raf=requestAnimationFrame(loop);else draw(0,false)}
  return{size,run,draw:()=>draw(0,false),get w(){return W},get h(){return H}}})();
document.addEventListener('visibilitychange',()=>FX.run());
let rsT=0;addEventListener('resize',()=>{if(innerWidth!==FX.w||Math.abs(innerHeight-FX.h)>160){FX.size();FX.run();clearTimeout(rsT);rsT=setTimeout(()=>Wall.render(),250)}});

/* performance fallback: if frames are slow right after load, drop backdrop blur */
(()=>{if(!CSS.supports('backdrop-filter','blur(1px)')&&!CSS.supports('-webkit-backdrop-filter','blur(1px)')){document.body.classList.add('lowfx');return}
  let n=0,t0=0,slow=0;const f=t=>{if(!t0)t0=t;if(t-t0>1000){n++;if(t-t0>1600){} }
    if(document.hidden){return}
    const dt=t-(f.p||t);f.p=t;if(dt>50)slow++;if(++n<140)requestAnimationFrame(f);else if(slow>22)document.body.classList.add('lowfx')};
  setTimeout(()=>requestAnimationFrame(f),2500)})();
