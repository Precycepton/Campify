'use strict';
/* Jamendo search + streaming (public client id only). */
const JM=(()=>{
  const API='https://api.jamendo.com/v3.0',KEY='6b15d4b0',MINLEN=2;
  const st={q:'',items:[],loading:false,err:''};let tok=0,deb=0,ctl=null;const mem=new Map();
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const qs=o=>Object.entries({client_id:KEY,format:'json',...o}).map(([k,v])=>k+'='+encodeURIComponent(v)).join('&');
  async function getJSON(path,params,signal,ms=12000){let last;
    for(let n=0;n<2;n++){const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);if(signal)signal.addEventListener('abort',()=>c.abort(),{once:true});
      try{const r=await fetch(`${API}${path}?${qs(params)}`,{signal:c.signal});clearTimeout(t);if(!r.ok){last=new Error('HTTP '+r.status);if(r.status<500)throw last;await sleep(600);continue}return await r.json()}
      catch(e){clearTimeout(t);if(signal&&signal.aborted)throw e;last=e;if(n===0)await sleep(500)}}
    throw last||new Error('network')}
  const okTrack=t=>t&&t.id&&t.audio&&t.audiodownload_allowed!==undefined&&(+t.duration||0)>=30;
  const norm=t=>({id:String(t.id),title:t.name||'Untitled',artist:t.artist_name||'',album:t.album_name||'',dur:+t.duration||0,cover:(t.image||t.album_image||'').replace(/width=\d+/,'width=300'),page:t.shareurl||'https://www.jamendo.com',genre:'',lic:t.license_ccurl||'',url:t.audio});
  async function search(q,limit=20,signal){const key=q.trim().toLowerCase()+'|'+limit;if(mem.has(key))return mem.get(key);
    const j=await getJSON('/tracks/',{search:q.trim(),limit,audioformat:'mp32',order:'relevance',include:'musicinfo'},signal);const out=(j.results||[]).filter(t=>t&&t.id&&t.audio).map(norm);mem.set(key,out);return out}
  async function persist(t,sq){const key='jm:'+t.id;let s=[...S.songs.values()].find(x=>x.key===key);if(s)return s;
    s={...SONG_DEFAULTS,id:uid(),key,title:t.title,artist:t.artist||'Jamendo',noArtist:!t.artist,album:t.album||'',genre:t.genre||'',dur:t.dur,added:Date.now(),cover:null,coverUrl:t.cover||null,url:t.url,src:'Jamendo',jmId:t.id,license:'CC',page:t.page,sq:(sq||'').trim(),subj:[]};
    S.songs.set(s.id,s);dirtyLib();await dbPut('songs',s);return s}
  async function run(q){const my=++tok;if(ctl)ctl.abort();ctl=new AbortController();
    if(q.trim().length<MINLEN){Object.assign(st,{items:[],loading:false,err:''});paint();return}
    st.loading=true;st.err='';paint();
    try{const items=await search(q,25,ctl.signal);if(my!==tok)return;st.items=items;st.loading=false}
    catch(e){if(my!==tok||(e&&e.name==='AbortError'&&ctl.signal.aborted))return;st.loading=false;st.items=[];st.err=navigator.onLine?'Couldn’t reach Jamendo. Please try again.':'You’re offline. Jamendo search needs a connection.'}
    paint()}
  function input(q){st.q=q;clearTimeout(deb);if(q.trim().length<MINLEN){run(q);return}st.loading=true;st.err='';paint();deb=setTimeout(()=>run(q),400)}
  function html(){
    if(st.q.trim().length<MINLEN)return `<p class="hint">Search free independent music on Jamendo.</p>`;
    let o='';
    if(st.err)o+=`<div class="iaerr">${esc(st.err)}<button class="btn ghost sm" data-jm="retry">Retry</button></div>`;
    if(st.loading&&!st.items.length)o+=`<div class="iaload"><i class="spin"></i>Searching Jamendo…</div>`;
    else if(!st.items.length&&!st.err)o+=`<p class="hint">No songs found for “${esc(st.q)}”. Try different keywords or an artist name.</p>`;
    o+=st.items.map((t,i)=>`<div class="iai"><div class="iah"><div class="thw"><div class="th" style="--h:${hue(t.title)}"><span>${esc((t.title[0]||'♪').toUpperCase())}</span>${t.cover?`<img src="${esc(t.cover)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">`:''}</div></div><div class="meta"><div class="t">${esc(t.title)}</div><div class="a ia1"><span class="cr">${esc(t.artist||'Jamendo')}</span>${''}</div><div class="a ia2">${t.dur?`<span>${fmt(t.dur)}</span>`:''}${t.album?`<span>${esc(t.album)}</span>`:''}</div></div><button class="ib" data-jm="play:${i}" aria-label="Play ${esc(t.title)}">${ic('play')}</button><button class="ib" data-jm="add:${i}" aria-label="Add to playlist">${ic('plus')}</button></div></div>`).join('');
    return o+`<p class="hint sm">Songs stream from Jamendo and aren’t saved for offline use.</p>`}
  function paint(){if(typeof S==='undefined'||S.smode!=='jm')return;const r=document.getElementById('results');if(r){const m=document.getElementById('main'),y=m.scrollTop;r.innerHTML=html();m.scrollTop=y}}
  async function click(a){const [k,i]=a.split(':'),t=st.items[+i];
    if(k==='retry'){run(st.q);return}
    if(!t)return;
    if(k==='play'){if(!navigator.onLine){toast('You’re offline');return}const s=await persist(t,st.q);startQueue([s.id],s.id,'Jamendo');render()}
    else if(k==='add'){const s=await persist(t,st.q);render();pickPlaylist(s.id)}}
  const shuf=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
  async function similar(cur,exclude){
    const seeds=[...new Set([cur&&cur.sq,cur&&!cur.noArtist&&cur.artist].filter(s=>s&&String(s).trim().length>=MINLEN))];
    if(!seeds.length&&st.q.trim().length>=MINLEN)seeds.push(st.q);if(!seeds.length)return[];
    const out=[],seen=new Set(cur&&cur.jmId?[cur.jmId]:[]);
    for(const q of shuf(seeds).slice(0,2)){let l=[];try{l=await search(q,25,null)}catch(e){}
      for(const t of shuf(l)){if(seen.has(t.id))continue;seen.add(t.id);const s=await persist(t,q);if(!exclude.has(s.id)&&s.id!==S.cur)out.push(s.id);if(out.length>=12)break}
      if(out.length>=12)break}
    return out.slice(0,12)}
  return{search,persist,similar,html,input,click,paint,state:st}})();
