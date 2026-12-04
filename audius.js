'use strict';
/* Audius search + streaming (public REST API, public app key only - never put the API secret or bearer token in this file). */
const AU=(()=>{
  const API='https://api.audius.co/v1',KEY='874ef8cc9a9bbaf04d007d91d3636bfbc0fc509d',APP='Auralis',MINLEN=2;
  const st={q:'',items:[],loading:false,err:''};let tok=0,deb=0,ctl=null;const mem=new Map();
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const qs=o=>Object.entries({...o,app_name:APP,api_key:KEY}).map(([k,v])=>k+'='+encodeURIComponent(v)).join('&');
  async function getJSON(path,params,signal,ms=12000){let last;
    for(let n=0;n<2;n++){const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);if(signal)signal.addEventListener('abort',()=>c.abort(),{once:true});
      try{const r=await fetch(`${API}${path}?${qs(params)}`,{signal:c.signal});clearTimeout(t);if(!r.ok){last=new Error('HTTP '+r.status);if(r.status<500)throw last;await sleep(600);continue}return await r.json()}
      catch(e){clearTimeout(t);if(signal&&signal.aborted)throw e;last=e;if(n===0)await sleep(500)}}
    throw last||new Error('network')}
  const streamUrl=id=>`${API}/tracks/${encodeURIComponent(id)}/stream?${qs({})}`;
  const art=t=>{const a=t.artwork||{},p=(t.user&&t.user.profile_picture)||{};return a['480x480']||a['1000x1000']||a['150x150']||p['480x480']||p['150x150']||''};
  const okTrack=t=>t&&t.id&&!t.is_delete&&!t.is_unlisted&&t.is_streamable!==false&&!t.stream_conditions&&!(t.access&&t.access.stream===false)&&(t.duration||0)>=30;
  const norm=t=>({id:t.id,title:t.title||'Untitled',artist:(t.user&&t.user.name)||'',handle:(t.user&&t.user.handle)||'',verified:!!(t.user&&t.user.is_verified),dur:t.duration||0,plays:t.play_count||0,cover:art(t),page:t.permalink?'https://audius.co'+t.permalink:'https://audius.co',genre:t.genre||'',url:streamUrl(t.id)});
  async function search(q,limit=20,signal){const key=q.trim().toLowerCase()+'|'+limit;if(mem.has(key))return mem.get(key);
    const j=await getJSON('/tracks/search',{query:q.trim(),limit},signal);const out=(j.data||[]).filter(okTrack).map(norm);mem.set(key,out);return out}
  async function persist(t,sq){const key='au:'+t.id;let s=[...S.songs.values()].find(x=>x.key===key);if(s)return s;
    s={...SONG_DEFAULTS,id:uid(),key,title:t.title,artist:t.artist||'Audius',noArtist:!t.artist,album:'',genre:t.genre||'',dur:t.dur,added:Date.now(),cover:null,coverUrl:t.cover||null,url:t.url,src:'Audius',auId:t.id,verified:t.verified,page:t.page,sq:(sq||'').trim(),subj:[]};
    S.songs.set(s.id,s);dirtyLib();await dbPut('songs',s);return s}
  async function run(q){const my=++tok;if(ctl)ctl.abort();ctl=new AbortController();
    if(q.trim().length<MINLEN){Object.assign(st,{items:[],loading:false,err:''});paint();return}
    st.loading=true;st.err='';paint();
    try{const items=await search(q,25,ctl.signal);if(my!==tok)return;st.items=items;st.loading=false}
    catch(e){if(my!==tok||(e&&e.name==='AbortError'&&ctl.signal.aborted))return;st.loading=false;st.items=[];st.err=navigator.onLine?'Couldn’t reach Audius. Please try again.':'You’re offline. Audius search needs a connection.'}
    paint()}
  function input(q){st.q=q;clearTimeout(deb);if(q.trim().length<MINLEN){run(q);return}st.loading=true;st.err='';paint();deb=setTimeout(()=>run(q),400)}
  const kfmt=n=>n>=1e6?(n/1e6).toFixed(1).replace('.0','')+'M':n>=1e3?(n/1e3).toFixed(n>=1e4?0:1).replace('.0','')+'K':String(n);
  const BADGE='<i class="pop" role="img" aria-label="Verified on Audius" title="Verified on Audius"><svg viewBox="0 0 24 24" width="16" height="16"><path fill="#1d9bf0" fill-rule="evenodd" d="M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.81-3.91s-2.52-1.27-3.91-.81c-.66-1.31-1.91-2.19-3.34-2.19s-2.67.88-3.33 2.19c-1.4-.46-2.91-.2-3.92.81s-1.26 2.52-.8 3.91c-1.31.67-2.2 1.91-2.2 3.34s.89 2.67 2.2 3.34c-.46 1.39-.21 2.9.8 3.91s2.52 1.26 3.91.81c.67 1.31 1.91 2.19 3.34 2.19s2.68-.88 3.34-2.19c1.39.45 2.9.2 3.91-.81s1.27-2.52.81-3.91c1.31-.67 2.19-1.91 2.19-3.34zm-11.71 4.2L6.8 12.46l1.41-1.42 2.26 2.26 4.8-5.23 1.47 1.36-6.2 6.77z"/></svg></i>';
  function html(){
    if(st.q.trim().length<MINLEN)return `<p class="hint">Search songs and artists on Audius. Verified artists are marked with a blue checkmark.</p>`;
    let o='';
    if(st.err)o+=`<div class="iaerr">${esc(st.err)}<button class="btn ghost sm" data-au="retry">Retry</button></div>`;
    if(st.loading&&!st.items.length)o+=`<div class="iaload"><i class="spin"></i>Searching Audius…</div>`;
    else if(!st.items.length&&!st.err)o+=`<p class="hint">No songs found for “${esc(st.q)}”. Try different keywords or an artist name.</p>`;
    o+=st.items.map((t,i)=>`<div class="iai"><div class="iah"><div class="thw"><div class="th" style="--h:${hue(t.title)}"><span>${esc((t.title[0]||'♪').toUpperCase())}</span>${t.cover?`<img src="${esc(t.cover)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">`:''}</div></div><div class="meta"><div class="t">${esc(t.title)}</div><div class="a ia1"><span class="cr">${esc(t.artist||'Audius')}</span>${t.verified?BADGE:''}</div><div class="a ia2">${t.dur?`<span>${fmt(t.dur)}</span>`:''}${t.plays>0?`<span class="dls">${ic('play')}${kfmt(t.plays)} plays</span>`:''}</div></div><button class="ib" data-au="play:${i}" aria-label="Play ${esc(t.title)}">${ic('play')}</button><button class="ib" data-au="add:${i}" aria-label="Add to playlist">${ic('plus')}</button></div></div>`).join('');
    return o+`<p class="hint sm">Songs stream from Audius and aren’t saved for offline use.</p>`}
  function paint(){if(typeof S==='undefined'||S.smode!=='au')return;const r=document.getElementById('results');if(r){const m=document.getElementById('main'),y=m.scrollTop;r.innerHTML=html();m.scrollTop=y}}
  async function click(a){const [k,i]=a.split(':'),t=st.items[+i];
    if(k==='retry'){run(st.q);return}
    if(!t)return;
    if(k==='play'){if(!navigator.onLine){toast('You’re offline');return}const s=await persist(t,st.q);startQueue([s.id],s.id,'Audius');render()}
    else if(k==='add'){const s=await persist(t,st.q);render();pickPlaylist(s.id)}}
  const shuf=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
  async function similar(cur,exclude){
    const seeds=[...new Set([cur&&cur.sq,cur&&cur.genre,cur&&!cur.noArtist&&cur.artist].filter(s=>s&&String(s).trim().length>=MINLEN))];
    if(!seeds.length&&st.q.trim().length>=MINLEN)seeds.push(st.q);if(!seeds.length)return[];
    const out=[],seen=new Set(cur&&cur.auId?[cur.auId]:[]);
    for(const q of shuf(seeds).slice(0,2)){let l=[];try{l=await search(q,25,null)}catch(e){}
      for(const t of shuf(l)){if(seen.has(t.id))continue;seen.add(t.id);const s=await persist(t,q);if(!exclude.has(s.id)&&s.id!==S.cur)out.push(s.id);if(out.length>=12)break}
      if(out.length>=12)break}
    return out.slice(0,12)}
  return{search,persist,similar,html,input,click,paint,state:st}})();
