'use strict';
/* ---------- helpers ---------- */
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const fmt=t=>{if(!isFinite(t)||t<0)t=0;const h=Math.floor(t/3600),m=Math.floor(t%3600/60),s=Math.floor(t%60);return h?h+':'+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0'):m+':'+String(s).padStart(2,'0')};
const fmtLong=t=>{const m=Math.round(t/60);if(m<60)return Math.max(1,m)+' min';const h=Math.floor(m/60);return h+' hr'+(m%60?' '+m%60+' min':'')};
const shufR=(a,r)=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const shuf=a=>shufR(a,Math.random);
const hue=s=>{let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))%360;return h};
const mulberry=seed=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const norm=s=>String(s||'').toLowerCase().replace(/\(.*?\)|\[.*?\]/g,' ').replace(/\b(feat|ft|featuring)\b.*$/,' ').replace(/[^a-z0-9À-￿]+/g,'');
const lsGet=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};

const P={local:'M17 1H7a2 2 0 0 0-2 2v18a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V3a2 2 0 0 0-2-2zm0 18H7V5h10v14zM12.5 7.5v5.3a2.2 2.2 0 1 0 1.4 2V10h2V7.5h-3.4z',dl:'M5 20h14v-2H5v2zM19 9h-4V3H9v6H5l7 7 7-7z',play:'M8 5v14l11-7z',pause:'M6 19h4V5H6v14zm8-14v14h4V5h-4z',next:'M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z',prev:'M6 6h2v12H6zm3.5 6l8.5 6V6z',
shuffle:'M10.59 9.17L5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5zm.33 9.41l-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z',
repeat:'M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z',
heart:'M16.5 3c-1.74 0-3.41.81-4.5 2.09C10.91 3.81 9.24 3 7.5 3 4.42 3 2 5.42 2 8.5c0 3.78 3.4 6.86 8.55 11.54L12 21.35l1.45-1.32C18.6 15.36 22 12.28 22 8.5 22 5.42 19.58 3 16.5 3zm-4.4 15.55l-.1.1-.1-.1C7.14 14.24 4 11.39 4 8.5 4 6.5 5.5 5 7.5 5c1.54 0 3.04.99 3.57 2.36h1.87C13.46 5.99 14.96 5 16.5 5c2 0 3.5 1.5 3.5 3.5 0 2.89-3.14 5.74-7.9 10.05z',
heartf:'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z',
more:'M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z',
plus:'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
search:'M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
home:'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z',
music:'M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z',
queue:'M15 6H3v2h12V6zm0 4H3v2h12v-2zM3 16h8v-2H3v2zM17 6v8.18c-.31-.11-.65-.18-1-.18-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3V8h3V6h-5z',
library:'M20 2H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-2 5h-3v5.5c0 1.38-1.12 2.5-2.5 2.5S10 13.88 10 12.5s1.12-2.5 2.5-2.5c.57 0 1.08.19 1.5.51V5h4v2zM4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6z',
album:'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 14.5c-2.49 0-4.5-2.01-4.5-4.5S9.51 7.5 12 7.5s4.5 2.01 4.5 4.5-2.01 4.5-4.5 4.5zm0-5.5c-.55 0-1 .45-1 1s.45 1 1 1 1-.45 1-1-.45-1-1-1z',
person:'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z',
chart:'M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zM9 17H7v-7h2v7zm4 0h-2V7h2v10zm4 0h-2v-4h2v4z',
settings:'M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.488.488 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.484.484 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2z',
back:'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z',
down:'M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z',
up:'M7.41 15.41L12 10.83l4.59 4.58L18 14l-6-6-6 6z',
trash:'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z',
edit:'M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z',
x:'M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
volume:'M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 7.97v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z',
install:'M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z',
upload:'M9 16h6v-6h4l-7-7-7 7h4zm-4 2h14v2H5z',
playnext:'M4 10h12v2H4zm0-4h12v2H4zm0 8h8v2H4zm10 0v6l5-3z',
check:'M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z',
lyrics:'M14 17H4v2h10v-2zm6-8H4v2h16V9zM4 15h16v-2H4v2zM4 5v2h16V5H4z',
tune:'M3 17v2h6v-2H3zM3 5v2h10V5H3zm10 16v-2h8v-2h-8v-2h-2v6h2zM7 9v2H3v2h4v2h2V9H7zm14 4v-2H11v2h10zm-6-4h2V7h4V5h-4V3h-2v6z',
moon:'M9 2c-1.05 0-2.05.16-3 .46 4.06 1.27 7 5.06 7 9.54 0 4.48-2.94 8.27-7 9.54.95.3 1.95.46 3 .46 5.52 0 10-4.48 10-10S14.52 2 9 2z',
speed:'M20.38 8.57l-1.23 1.85a8 8 0 0 1-.22 7.58H5.07A8 8 0 0 1 15.58 6.85l1.85-1.23A10 10 0 0 0 3.35 19a2 2 0 0 0 1.72 1h13.85a2 2 0 0 0 1.74-1 10 10 0 0 0-.27-10.44zm-9.79 6.84a2 2 0 0 0 2.83 0l5.66-8.49-8.49 5.66a2 2 0 0 0 0 2.83z',
bars:'M4 20h3V10H4v10zm6 0h3V4h-3v16zm6 0h3v-7h-3v7z',
image:'M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z',
spark:'M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4z',
clock:'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z',
grid:'M3 3h8v8H3V3zm10 0h8v8h-8V3zM3 13h8v8H3v-8zm10 0h8v8h-8v-8z',
list:'M3 13h2v-2H3v2zm0 4h2v-2H3v2zm0-8h2V7H3v2zm4 4h14v-2H7v2zm0 4h14v-2H7v2zM7 7v2h14V7H7z'};
const ic=n=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;

/* ---------- storage ---------- */
let db;
const openDB=()=>new Promise((ok,no)=>{const r=indexedDB.open('campify',1);
  r.onupgradeneeded=()=>{const d=r.result;['songs','blobs','playlists'].forEach(n=>d.createObjectStore(n,{keyPath:'id'}));d.createObjectStore('meta',{keyPath:'k'})};
  r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const rq=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const os=(n,m='readonly')=>db.transaction(n,m).objectStore(n);
const dbAll=n=>rq(os(n).getAll()),dbGet=(n,k)=>rq(os(n).get(k)),dbPut=(n,v)=>rq(os(n,'readwrite').put(v)),dbDel=(n,k)=>rq(os(n,'readwrite').delete(k));
const txDone=(names,fn)=>new Promise((ok,no)=>{const t=db.transaction(names,'readwrite');fn(t);t.oncomplete=ok;t.onerror=()=>no(t.error);t.onabort=()=>no(t.error)});

/* ---------- state ---------- */
const PREF_KEYS=['vol','shuffle','repeat','speed','xf','autoplay','norm','eqOn','eq','viz','theme','ambient','anim','view','sort','wall','wblur','wdim','wmig','wmig2','wcats','wrot','wq','wcur','wproxy'];
const S={songs:new Map(),pl:[],route:{n:'home'},q:{base:[],order:[],pos:-1,ctx:'Library'},cur:null,
  shuffle:false,repeat:0,vol:1,speed:1,xf:0,autoplay:true,norm:false,eqOn:false,eq:{preset:'Flat',g:Array(10).fill(0)},viz:false,
  theme:'midnight',wall:'online',wcats:['city','rain','sunset','sakura','moon','stars'],wrot:0,wq:'full',wcur:null,wproxy:'',wblur:0,wdim:20,ambient:true,anim:false,view:'grid',sort:'recent',query:'',sf:'all',drag:false,sleep:null,resume:null,tab:'play'};
const SONG_DEFAULTS={plays:0,last:0,listen:0,genre:'',year:'',track:0,lyrics:'',albumArtist:'',album:'',fav:false};
const covers=new Map();
const coverUrl=s=>{if(s&&!s.cover&&s.coverUrl)return s.coverUrl;if(!s||!s.cover)return null;let u=covers.get(s.id);if(!u){u=URL.createObjectURL(s.cover);covers.set(s.id,u)}return u};
const thumb=s=>{const u=coverUrl(s);if(!u&&!s.url)return `<div class="th localth">${ic('local')}</div>`;return `<div class="th" style="--h:${hue((s.album||'')+s.artist+s.title)}">${u?`<img src="${u}" alt="" loading="lazy" decoding="async">`:`<span>${esc((s.title[0]||'♪').toUpperCase())}</span>`}</div>`};
let prefT;
function savePrefs(now){clearTimeout(prefT);const go=()=>{if(!db)return;const o={k:'prefs',q:S.q,t:(typeof D==='function'&&D().currentTime)||0};PREF_KEYS.forEach(k=>o[k]=S[k]);dbPut('meta',o).catch(()=>{})};now?go():prefT=setTimeout(go,400)}
let toastT;const toast=(m,sticky)=>{const t=$('#toast');t.textContent=m;t.classList.add('show');clearTimeout(toastT);if(!sticky)toastT=setTimeout(()=>t.classList.remove('show'),2600)};

/* ---------- derived library ---------- */
const SEP=/\s*(?:,|;|\sfeat\.?\s|\sft\.?\s|\sfeaturing\s|\s&\s)\s*/i;
const mainArtist=s=>s.noArtist?'':((s.albumArtist||s.artist||'').split(SEP)[0]||'').trim();
const sorted=(arr,k)=>[...arr].sort(k==='title'?(a,b)=>a.title.localeCompare(b.title):k==='artist'?(a,b)=>a.artist.localeCompare(b.artist)||a.title.localeCompare(b.title):k==='plays'?(a,b)=>b.plays-a.plays||b.last-a.last:k==='last'?(a,b)=>b.last-a.last:(a,b)=>b.added-a.added);
let LIB=null;const dirtyLib=()=>{LIB=null};
function lib(){if(LIB)return LIB;const albums=new Map(),artists=new Map(),genres=new Map();
  for(const s of S.songs.values()){const ar=mainArtist(s);let ak=null;
    if(s.album){ak=s.album+'\u0001'+ar;let a=albums.get(ak);if(!a){a={key:ak,name:s.album,artist:ar,ids:[],year:s.year||''};albums.set(ak,a)}a.ids.push(s.id);if(!a.year&&s.year)a.year=s.year}
    if(ar){let r=artists.get(ar);if(!r){r={name:ar,ids:[],albums:new Set()};artists.set(ar,r)}r.ids.push(s.id);if(ak)r.albums.add(ak)}
    if(s.genre){let g=genres.get(s.genre);if(!g){g={name:s.genre,ids:[]};genres.set(s.genre,g)}g.ids.push(s.id)}}
  for(const a of albums.values())a.ids.sort((x,y)=>{const p=S.songs.get(x),q=S.songs.get(y);return(p.track||999)-(q.track||999)||p.title.localeCompare(q.title)});
  LIB={albums,artists,genres};return LIB}
const coverSong=ids=>ids.map(i=>S.songs.get(i)).find(s=>s&&(s.cover||s.coverUrl));
function collCover(ids,fallback){const cs=[];for(const i of ids){const s=S.songs.get(i);if(s&&(s.cover||s.coverUrl)&&!cs.some(c=>(c.cover||c.coverUrl)===(s.cover||s.coverUrl)))cs.push(s);if(cs.length>=4)break}
  if(cs.length>=4)return `<div class="mos">${cs.map(thumb).join('')}</div>`;
  if(cs.length)return thumb(cs[0]);return fallback||''}
const favIds=()=>sorted([...S.songs.values()].filter(s=>s.fav),'recent').map(s=>s.id);

/* ---------- tag reading (ID3v2.3/2.4) ---------- */
function decBytes(enc,d){let lab='iso-8859-1';
  if(enc===1){if(d[0]===0xFF&&d[1]===0xFE){lab='utf-16le';d=d.subarray(2)}else if(d[0]===0xFE&&d[1]===0xFF){lab='utf-16be';d=d.subarray(2)}else lab='utf-16le'}
  else if(enc===2)lab='utf-16be';else if(enc===3)lab='utf-8';
  return new TextDecoder(lab).decode(d)}
const frameText=b=>decBytes(b[0],b.subarray(1)).split('\0')[0].trim();
const syncsafe=(b,i)=>((b[i]&127)<<21)|((b[i+1]&127)<<14)|((b[i+2]&127)<<7)|(b[i+3]&127);
async function readTags(file){const out={};
  try{
    const h=new Uint8Array(await file.slice(0,10).arrayBuffer());
    if(h[0]!==0x49||h[1]!==0x44||h[2]!==0x33||(h[3]!==3&&h[3]!==4))return out;
    const ver=h[3],size=syncsafe(h,6);
    const buf=new Uint8Array(await file.slice(10,10+Math.min(size,8e6)).arrayBuffer()),dv=new DataView(buf.buffer);
    let p=0;if(h[5]&0x40)p=ver===3?4+dv.getUint32(0):syncsafe(buf,0);
    while(p+10<=buf.length){
      const id=String.fromCharCode(buf[p],buf[p+1],buf[p+2],buf[p+3]);
      if(!/^[A-Z0-9]{4}$/.test(id))break;
      const fs=ver===4?syncsafe(buf,p+4):dv.getUint32(p+4);
      if(fs<=0||p+10+fs>buf.length)break;
      const body=buf.subarray(p+10,p+10+fs);
      if(id==='TIT2')out.title=frameText(body);
      else if(id==='TPE1')out.artist=frameText(body);
      else if(id==='TPE2')out.albumArtist=frameText(body);
      else if(id==='TALB')out.album=frameText(body);
      else if(id==='TCON')out.genre=frameText(body).replace(/\(\d+\)|\(RX\)|\(CR\)/g,'').trim();
      else if(id==='TYER'||id==='TDRC')out.year=frameText(body).slice(0,4);
      else if(id==='TRCK')out.track=parseInt(frameText(body))||0;
      else if(id==='USLT'&&!out.lyrics){const enc=body[0];let i=4;
        if(enc===1||enc===2){while(i+1<body.length&&!(body[i]===0&&body[i+1]===0))i+=2;i+=2}else{while(i<body.length&&body[i]!==0)i++;i++}
        out.lyrics=decBytes(enc,body.subarray(i)).replace(/\0+$/,'').trim()}
      else if(id==='APIC'&&!out.cover&&fs<5e6){
        const enc=body[0];let i=1;while(i<body.length&&body[i]!==0)i++;
        const mime=String.fromCharCode(...body.subarray(1,i));i+=2;
        if(enc===1||enc===2){while(i+1<body.length&&!(body[i]===0&&body[i+1]===0))i+=2;i+=2}else{while(i<body.length&&body[i]!==0)i++;i++}
        if(i<body.length)out.cover=new Blob([body.slice(i)],{type:/^image\//.test(mime)?mime:'image/jpeg'});
      }
      p+=10+fs;
    }
  }catch(e){}
  return out}
function nameGuess(fn){const n=fn.replace(/\.[^.]+$/,'').replace(/_/g,' ').replace(/^\d{1,3}[\s.\-]+(?=\D)/,'').trim();const m=n.split(/\s+-\s+/);
  return m.length>=2?{artist:m[0].trim(),title:m.slice(1).join(' - ').trim()}:{artist:'',title:n||fn}}
function getDuration(blob){return new Promise(r=>{const a=new Audio(),u=URL.createObjectURL(blob);let done=false;
  const fin=d=>{if(done)return;done=true;URL.revokeObjectURL(u);a.removeAttribute('src');r(d)};
  a.preload='metadata';a.onloadedmetadata=()=>fin(isFinite(a.duration)?a.duration:0);a.onerror=()=>fin(0);setTimeout(()=>fin(0),8000);a.src=u})}
async function shrinkImage(file,max=700){try{const bm=await createImageBitmap(file);const k=Math.min(1,max/Math.max(bm.width,bm.height));
  const c=document.createElement('canvas');c.width=Math.round(bm.width*k);c.height=Math.round(bm.height*k);c.getContext('2d').drawImage(bm,0,0,c.width,c.height);
  return await new Promise(r=>c.toBlob(b=>r(b||file),'image/jpeg',.88))}catch(e){return file}}

async function importFiles(list){
  const all=[...list],files=all.filter(f=>/\.mp3$/i.test(f.name)||f.type==='audio/mpeg');
  if(!files.length){toast('Auralis only supports MP3 files for now');return}
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
  const have=new Set([...S.songs.values()].map(s=>s.key));let n=0,dup=0,bad=0;
  for(let i=0;i<files.length;i++){
    const f=files[i],key=f.name+'|'+f.size;
    toast(`Importing ${i+1} of ${files.length}…`,true);
    if(have.has(key)){dup++;continue}
    try{
      const blob=f.type==='audio/mpeg'?f:new Blob([f],{type:'audio/mpeg'});
      const tags=await readTags(f),g=nameGuess(f.name),dur=await getDuration(blob);
      const s={...SONG_DEFAULTS,id:uid(),key,title:tags.title||g.title,artist:(tags.artist||g.artist)||'Imported MP3',noArtist:!(tags.artist||g.artist),albumArtist:tags.albumArtist||'',album:tags.album||'',genre:tags.genre||'',year:tags.year||'',track:tags.track||0,lyrics:tags.lyrics||'',dur,added:Date.now()+i,cover:tags.cover||null,size:f.size};
      await txDone(['songs','blobs'],t=>{t.objectStore('songs').put(s);t.objectStore('blobs').put({id:s.id,blob})});
      S.songs.set(s.id,s);have.add(key);n++;
    }catch(e){bad++;if(e&&e.name==='QuotaExceededError'){toast('Device storage is full');break}}
  }
  dirtyLib();try{if(typeof syncLocal==='function')await syncLocal()}catch(e){}
  const skipped=all.length-files.length;
  toast(`Added ${n} song${n===1?'':'s'}${dup?` · ${dup} duplicate${dup===1?'':'s'}`:''}${skipped?` · ${skipped} non-MP3 skipped`:''}${bad?` · ${bad} failed`:''}`);
  render();renderSide();
}
