'use strict';
/* Procedural night wallpapers (no image downloads) + custom photo support */
const Wall=(()=>{
  const wrap=$('#wall'),cv=$('#wallc'),L=[$('#wl1'),$('#wl2')],tc={};let customUrl=null,hasBlob=false,front=0,curUrl=null,loading=false,msg='',lastChange=Date.now(),rotT=0,provIdx=0;
  const NAMES={moon:'Moonlit lake',mountains:'Mountains',city:'Night city',clouds:'Cloudy sky'};
  const grad=(c,y0,y1,stops)=>{const g=c.createLinearGradient(0,y0,0,y1);stops.forEach(([p,col])=>g.addColorStop(p,col));return g};
  function glow(c,x,y,rad,rgb,a){const g=c.createRadialGradient(x,y,0,x,y,rad);g.addColorStop(0,`rgba(${rgb},${a})`);g.addColorStop(.4,`rgba(${rgb},${a*.35})`);g.addColorStop(1,`rgba(${rgb},0)`);c.fillStyle=g;c.fillRect(x-rad,y-rad,rad*2,rad*2)}
  function cloud(c,x,y,w,h,a,rgb){c.save();c.translate(x,y);c.scale(1,h/w);const g=c.createRadialGradient(0,0,0,0,0,w);g.addColorStop(0,`rgba(${rgb},${a})`);g.addColorStop(.55,`rgba(${rgb},${a*.5})`);g.addColorStop(1,`rgba(${rgb},0)`);c.fillStyle=g;c.beginPath();c.arc(0,0,w,0,6.2832);c.fill();c.restore()}
  function stars(c,W,H,r,lim,n){for(let i=0;i<n;i++){const x=r()*W,y=Math.pow(r(),1.4)*lim,fade=1-y/lim*.75,big=r()<.05,s=big?1.2+r()*.9:.3+r()*.8;
    c.globalAlpha=Math.min(1,(.25+r()*.75)*fade);c.fillStyle=r()<.2?'#bfe0ff':'#fff';c.beginPath();c.arc(x,y,s,0,6.2832);c.fill();if(big)glow(c,x,y,s*7,'200,225,255',.25*fade)}c.globalAlpha=1}
  function moon(c,x,y,R,a=1){glow(c,x,y,R*9,'150,200,255',.14*a);glow(c,x,y,R*3.2,'190,225,255',.22*a);
    const g=c.createRadialGradient(x-R*.25,y-R*.25,R*.1,x,y,R);g.addColorStop(0,'#fbfdff');g.addColorStop(1,'#c3d6ea');c.globalAlpha=a;c.fillStyle=g;c.beginPath();c.arc(x,y,R,0,6.2832);c.fill();
    const cr=mulberry(7);c.fillStyle='rgba(110,135,165,.22)';for(let i=0;i<7;i++){const an=cr()*6.28,d=Math.sqrt(cr())*R*.7,rr=R*(.08+cr()*.16);c.beginPath();c.arc(x+Math.cos(an)*d,y+Math.sin(an)*d,rr,0,6.2832);c.fill()}c.globalAlpha=1}
  function ridge(c,W,bottom,base,amp,seed,cols,o={}){const r=mulberry(seed),ph=[0,1,2,3,4,5].map(()=>r()*6.2832),f0=o.f||1.4+r()*1.1,rough=o.rough||.52,n=Math.ceil(W/3);
    const y=u=>{let s=0,a=1,t=0;for(let k=0;k<6;k++){const v=u*f0*Math.pow(2,k);s+=a*(o.ridged?1-Math.abs(Math.sin(v*3.1416+ph[k])):.5+.5*Math.sin(v*6.2832+ph[k]));t+=a;a*=rough}return Math.min(bottom-2,base-amp*(s/t-.35))};
    c.beginPath();c.moveTo(0,bottom);for(let i=0;i<=n;i++){const u=i/n;c.lineTo(u*W,y(u))}c.lineTo(W,bottom);c.closePath();c.fillStyle=grad(c,base-amp,base+amp*.6,cols);c.fill();
    if(o.rim){c.beginPath();for(let i=0;i<=n;i++){const u=i/n;i?c.lineTo(u*W,y(u)):c.moveTo(u*W,y(u))}c.strokeStyle=o.rim;c.lineWidth=1;c.stroke()}}
  function vignette(c,W,H,a=.55){const g=c.createRadialGradient(W/2,H*.45,Math.min(W,H)*.35,W/2,H*.5,Math.max(W,H)*.78);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,`rgba(0,2,8,${a})`);c.fillStyle=g;c.fillRect(0,0,W,H)}

  function sceneMoon(c,W,H){const hz=H*.64,mx=W*(W<H?.68:.5),my=H*.2,mr=Math.min(W,H)*.07;
    const sky=()=>{c.fillStyle=grad(c,0,hz,[[0,'#020611'],[.5,'#0a1a33'],[1,'#235078']]);c.fillRect(0,0,W,hz+2);
      glow(c,mx,my,Math.max(W,H)*.45,'80,130,200',.16);stars(c,W,H,mulberry(11),hz*.8,Math.round(W*H/2600));moon(c,mx,my,mr);
      cloud(c,mx-W*.25,my+mr*1.5,W*.35,H*.035,.10,'130,170,220');cloud(c,mx+W*.1,my+mr*3,W*.4,H*.03,.08,'130,170,220');
      cloud(c,W*.3,H*.38,W*.5,H*.05,.30,'3,9,20');cloud(c,W*.8,H*.33,W*.4,H*.04,.25,'3,9,20');
      glow(c,W/2,hz,W*.7,'90,140,205',.14);
      ridge(c,W,hz+2,hz*.97,H*.17,3,[[0,'#10223a'],[1,'#07101e']],{ridged:1,rim:'rgba(190,220,255,.10)'});
      ridge(c,W,hz+2,hz*1.0,H*.09,8,[[0,'#060d1b'],[1,'#03070f']],{rough:.6})};
    sky();
    c.save();c.beginPath();c.rect(0,hz,W,H-hz);c.clip();c.translate(0,hz*2);c.scale(1,-1);sky();c.restore();
    c.fillStyle=grad(c,hz,H,[[0,'rgba(3,8,18,.45)'],[1,'rgba(1,3,9,.9)']]);c.fillRect(0,hz,W,H-hz);
    const r=mulberry(5);c.lineWidth=1;
    for(let i=0;i<360;i++){const t=Math.pow(r(),1.5),y=hz+t*(H-hz),sp=W*(.02+t*.2),x=mx+(r()+r()+r()-1.5)*sp*1.3,len=W*(.01+r()*.05)*(1+t*2);c.strokeStyle=`rgba(215,235,255,${(.12+r()*.4)*(1-t*.6)})`;c.beginPath();c.moveTo(x-len/2,y);c.lineTo(x+len/2,y);c.stroke()}
    for(let i=0;i<70;i++){const y=hz+r()*(H-hz),x=r()*W,len=W*(.05+r()*.2);c.strokeStyle=`rgba(150,190,235,${.03+r()*.04})`;c.beginPath();c.moveTo(x,y);c.lineTo(x+len,y);c.stroke()}
    ridge(c,W,H,H*.995,H*.05,21,[[0,'#02060d'],[1,'#010307']],{rough:.5});vignette(c,W,H,.5)}

  function sceneMountains(c,W,H){c.fillStyle=grad(c,0,H,[[0,'#020611'],[.5,'#0a1a33'],[1,'#1f4468']]);c.fillRect(0,0,W,H);
    glow(c,W*.28,H*.18,Math.max(W,H)*.5,'80,125,190',.14);stars(c,W,H,mulberry(2),H*.55,Math.round(W*H/2800));moon(c,W*.26,H*.17,Math.min(W,H)*.05,.95);
    cloud(c,W*.7,H*.22,W*.5,H*.05,.14,'110,150,200');cloud(c,W*.2,H*.4,W*.6,H*.05,.12,'110,150,200');
    [['#2a4668','#0e2037',.5,.2,31,'rgba(205,228,255,.24)'],['#1b3452','#0a1829',.58,.17,32,'rgba(190,215,250,.15)'],['#10223b','#07111f',.67,.14,33,'rgba(180,205,240,.08)'],['#08111f','#040a14',.76,.11,34,null],['#03070e','#02050a',.87,.09,35,null]]
      .forEach(([a,b,bp,amp,seed,rim],i)=>{ridge(c,W,H,H*bp,H*amp,seed,[[0,a],[1,b]],{ridged:1,rim});cloud(c,W*(.3+i*.12),H*(bp+.07),W*.8,H*.05,.10+i*.02,'120,160,210')});
    vignette(c,W,H,.55)}

  function sceneCity(c,W,H){const hz=H*.74;c.fillStyle=grad(c,0,hz,[[0,'#020611'],[.5,'#0a1a33'],[1,'#25507c']]);c.fillRect(0,0,W,H);
    stars(c,W,H,mulberry(4),H*.45,Math.round(W*H/4200));glow(c,W*.5,hz,W*.85,'100,160,230',.24);cloud(c,W*.3,H*.3,W*.5,H*.04,.12,'120,160,210');
    const layer=(base,minW,maxW,minH,maxH,col,seed,lit,winA)=>{const r=mulberry(seed);let x=-10;
      while(x<W){const w=minW+r()*(maxW-minW),h=minH+r()*(maxH-minH);c.fillStyle=col;c.fillRect(x,base-h,w,h+H);
        if(lit){const ws=Math.max(2,w/9),gap=ws*1.9;for(let yy=base-h+ws*2;yy<base-ws;yy+=gap)for(let xx=x+ws;xx<x+w-ws*1.5;xx+=gap)if(r()<lit){c.fillStyle=r()<.8?`rgba(205,228,250,${winA*(.5+r()*.5)})`:`rgba(255,236,190,${winA*.7})`;c.fillRect(xx,yy,ws*.8,ws*.9)}}
        if(r()<.12){c.fillStyle=col;c.fillRect(x+w/2-1,base-h-H*.03,2,H*.03)}x+=w+(r()<.3?r()*8:0)}};
    layer(hz+H*.02,18,46,H*.08,H*.22,'#0b1a2e',41,.05,.35);
    c.fillStyle=grad(c,hz-H*.12,hz+H*.06,[[0,'rgba(60,110,170,0)'],[1,'rgba(60,110,170,.22)']]);c.fillRect(0,hz-H*.12,W,H*.2);
    layer(hz+H*.06,24,60,H*.06,H*.26,'#07111f',42,.16,.55);
    c.fillStyle=grad(c,hz-H*.05,hz+H*.12,[[0,'rgba(50,95,150,0)'],[1,'rgba(50,95,150,.18)']]);c.fillRect(0,hz-H*.05,W,H*.17);
    layer(hz+H*.14,30,80,H*.05,H*.3,'#030812',43,.22,.75);
    const r=mulberry(77);for(let i=0;i<16;i++){const x=r()*W,y=hz+H*(r()*.15-.03),rad=Math.min(W,H)*(.01+r()*.03);glow(c,x,y,rad*3,'170,210,255',.05+r()*.05)}
    vignette(c,W,H,.55)}

  function sceneClouds(c,W,H){c.fillStyle=grad(c,0,H,[[0,'#020611'],[.5,'#08142a'],[1,'#163354']]);c.fillRect(0,0,W,H);
    const mx=W*.34,my=H*.3;stars(c,W,H,mulberry(6),H*.4,Math.round(W*H/5000));glow(c,mx,my,Math.max(W,H)*.6,'110,160,225',.28);glow(c,mx,my,Math.min(W,H)*.25,'190,220,255',.35);moon(c,mx,my,Math.min(W,H)*.055,.9);
    const r=mulberry(9);for(let i=0;i<46;i++){const x=r()*W*1.2-W*.1,y=H*(.05+r()*.8),w=W*(.18+r()*.4),h=w*(.12+r()*.1),near=Math.hypot(x-mx,y-my)<W*.28;cloud(c,x,y,w,h,near?.2+r()*.12:.3+r()*.25,'2,6,14')}
    for(let i=0;i<22;i++){const x=mx+(r()-.5)*W*.9,y=my+(r()-.4)*H*.5,w=W*(.12+r()*.25);cloud(c,x,y,w,w*.14,.07+r()*.08,'140,180,230')}
    ridge(c,W,H,H*.97,H*.07,51,[[0,'#02060c'],[1,'#010307']],{rough:.6});vignette(c,W,H,.55)}
  const SCENES={moon:sceneMoon,mountains:sceneMountains,city:sceneCity,clouds:sceneClouds};
  const SCENE_NAMES={moon:'Moonlit lake',mountains:'Mountains',city:'Night city',clouds:'Cloudy sky'};
  function paint(c,kind,W,H){c.clearRect(0,0,W,H);(SCENES[kind]||sceneMoon)(c,W,H)}
  function thumb(kind){if(tc[kind])return tc[kind];const t=document.createElement('canvas');t.width=240;t.height=150;paint(t.getContext('2d'),kind,240,150);return tc[kind]=t.toDataURL('image/jpeg',.72)}
  function vars(){const s=document.documentElement.style;s.setProperty('--wb',S.wblur+'px');s.setProperty('--dim',S.wdim/100)}
  function drawBase(){const W=innerWidth+48,H=innerHeight+48,k=Math.min(1,1200/Math.max(W,H));cv.width=Math.round(W*k);cv.height=Math.round(H*k);paint(cv.getContext('2d'),SCENES[S.wall]?S.wall:'moon',cv.width,cv.height)}

  /* ---------- online anime scenery (Wallhaven API: SFW + anime category only) ---------- */
  const CATS={city:['Japanese night city','anime city night'],rain:['Rainy neon streets','anime rain street neon'],sunset:['Sunset skies','anime sunset sky'],sakura:['Cherry blossoms','anime cherry blossom'],country:['Countryside','anime countryside landscape'],moon:['Moonlit mountains','anime moon mountains night'],stars:['Starry skies','anime starry sky'],cyber:['Cyberpunk cities','anime cyberpunk city'],school:['School scenery','anime school'],train:['Train stations','anime train station'],coast:['Coastal scenery','anime beach sea scenery'],dark:['Night atmosphere','anime night scenery']};
  const NOCHAR=' -girl -boy -woman -man -1girl -2girls';
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  function setMsg(m,l){msg=m||'';loading=!!l;document.dispatchEvent(new CustomEvent('wallstatus'))}
  async function getJSON(url){
    const chain=[u=>u,u=>S.wproxy?S.wproxy+(S.wproxy.includes('?')?'&':'?')+'url='+encodeURIComponent(u):null,u=>'https://api.allorigins.win/raw?url='+encodeURIComponent(u),u=>'https://api.codetabs.com/v1/proxy?quest='+encodeURIComponent(u)];
    const order=[provIdx,...chain.keys()].filter((v,i,a)=>a.indexOf(v)===i);let last;
    for(const i of order){const u=chain[i](url);if(!u)continue;
      try{const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),9000);const r=await fetch(u,{signal:ctl.signal,cache:'no-store'});clearTimeout(t);if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();if(!j||!Array.isArray(j.data))throw new Error('bad response');provIdx=i;return j}
      catch(e){last=e}}
    throw last||new Error('offline')}
  const poolKey=c=>'auralis-pool-'+c+(innerHeight>innerWidth?'-p':'-l');
  async function pool(cat,force){const key=poolKey(cat),c=!force&&lsGet(key,null);if(c&&Date.now()-c.t<864e5&&c.items.length)return c.items;
    const portrait=innerHeight>innerWidth,page=1+Math.floor(Math.random()*4);
    const mk=ratio=>`https://wallhaven.cc/api/v1/search?q=${encodeURIComponent(CATS[cat][1]+NOCHAR)}&categories=010&purity=100&sorting=favorites&order=desc&atleast=1600x900${ratio?'&ratios=portrait':''}&page=${page}`;
    let j=await getJSON(mk(portrait));if(portrait&&j.data.length<6)j=await getJSON(mk(false));
    const items=j.data.filter(d=>d.path&&d.purity==='sfw'&&d.category==='anime').map(d=>({i:d.id,p:d.path,t:(d.thumbs&&(d.thumbs.original||d.thumbs.large))||d.path,r:d.resolution,u:d.url||('https://wallhaven.cc/w/'+d.id),c:cat}));
    if(!items.length)throw new Error('no results');lsSet(key,{t:Date.now(),items});return items}
  function pick(items){const seen=lsGet('auralis-seen',[]);let f=items.filter(x=>!seen.includes(x.i));if(!f.length)f=items;return f[Math.floor(Math.random()*f.length)]}
  function markSeen(id){const s=lsGet('auralis-seen',[]).filter(x=>x!==id);s.push(id);lsSet('auralis-seen',s.slice(-80))}
  function loadImg(url){return new Promise((ok,no)=>{const im=new Image();im.decoding='async';const t=setTimeout(()=>no(new Error('timeout')),25000);im.onload=()=>{clearTimeout(t);(im.decode?im.decode().catch(()=>{}):Promise.resolve()).then(()=>ok(url))};im.onerror=()=>{clearTimeout(t);no(new Error('image failed'))};im.src=url})}
  function swap(url){const nx=1-front,a=L[nx],b=L[front];a.style.backgroundImage=`url("${url}")`;a.classList.add('on');b.classList.remove('on');front=nx;curUrl=url;cv.style.opacity='';document.documentElement.style.setProperty('--wp',`url("${url}")`);document.body.classList.add('haswp');lastChange=Date.now()}
  function clearLayers(){L.forEach(l=>{l.classList.remove('on')});curUrl=null;document.documentElement.style.removeProperty('--wp');document.body.classList.remove('haswp')}
  const urlFor=it=>S.wq==='save'?it.t:it.p;
  function tellSW(url){try{if(navigator.serviceWorker&&navigator.serviceWorker.controller)navigator.serviceWorker.controller.postMessage({t:'wall',url})}catch(e){}}
  async function show(it){const url=urlFor(it);await loadImg(url);swap(url);S.wcur=it;markSeen(it.i);tellSW(url);savePrefs();setMsg('')}
  async function next(o={}){if(S.wall!=='online')return;if(loading&&!o.force)return;setMsg('Finding scenery…',true);
    const cats=(S.wcats&&S.wcats.length?S.wcats:['city']);let err;
    for(let n=0;n<3;n++){try{const cat=cats[Math.floor(Math.random()*cats.length)],items=await pool(cat,o.refresh&&n===0);await show(pick(items));startRot();return true}catch(e){err=e;if(!navigator.onLine)break}}
    setMsg(navigator.onLine?'Couldn’t load a wallpaper. Using what’s saved.':'You’re offline. Using your saved wallpaper.');return false}
  async function restore(){ // show last wallpaper (served from cache when offline), else fetch a new one
    if(S.wcur&&S.wcur.p){try{await loadImg(urlFor(S.wcur));swap(urlFor(S.wcur));setMsg('');startRot();return}catch(e){}}
    if(navigator.onLine)await next({force:1});else setMsg('You’re offline. Showing the built-in scene.')}
  function startRot(){clearInterval(rotT);rotT=0;if(S.wall==='online'&&S.wrot>0)rotT=setInterval(()=>{if(!document.hidden&&navigator.onLine)next()},S.wrot*60000)}
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&S.wall==='online'&&S.wrot>0&&Date.now()-lastChange>S.wrot*60000&&navigator.onLine)next()});
  addEventListener('online',()=>{if(S.wall==='online'&&!curUrl)next({force:1})});

  function render(){drawBase();
    if(S.wall==='custom'&&customUrl){clearLayers();wrap.style.backgroundImage=`url("${customUrl}")`;document.documentElement.style.setProperty('--wp',`url("${customUrl}")`);document.body.classList.add('haswp');curUrl=customUrl;clearInterval(rotT)}
    else{wrap.style.backgroundImage='';if(S.wall==='online'){if(!curUrl)restore();startRot()}else{clearLayers();clearInterval(rotT)}}
    vars()}
  function setCustom(blob){if(customUrl)URL.revokeObjectURL(customUrl);customUrl=blob?URL.createObjectURL(blob):null;hasBlob=!!blob}
  function resize(){drawBase()}
  return{render,resize,vars,thumb,setCustom,next,restore,startRot,CATS,SCENE_NAMES,
    refresh:()=>{Object.keys(CATS).forEach(c=>{try{localStorage.removeItem(poolKey(c))}catch(e){}});return next({force:1,refresh:1})},
    get has(){return hasBlob},get url(){return customUrl},get cur(){return curUrl},get busy(){return loading},get msg(){return msg}}})();
