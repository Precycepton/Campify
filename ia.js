'use strict';
/* Internet Archive music search (public APIs, frontend only). Only items with a Creative Commons / public-domain licence are shown. */
const IA=(()=>{
  const POP=1000,API='https://archive.org',ROWS=20,MINLEN=2;
  const st={sort:'popular',q:'',items:[],num:0,page:0,loading:false,err:'',done:false,open:{}};
  const memS=new Map(),memM=new Map();let tok=0,ctl=null,deb=0;
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  async function getJSON(url,signal,ms=12000){
    let last;for(let n=0;n<2;n++){const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);if(signal)signal.addEventListener('abort',()=>c.abort(),{once:true});
      try{const r=await fetch(url,{signal:c.signal});clearTimeout(t);if(!r.ok){last=new Error('HTTP '+r.status);if(r.status<500)throw last;await sleep(600);continue}return await r.json()}
      catch(e){clearTimeout(t);if(signal&&signal.aborted)throw e;last=e;if(n===0)await sleep(500)}}
    throw last||new Error('network')}
  const lq=s=>s.replace(/([+\-&|!(){}\[\]^"~*?:\\\/])/g,'\\$1');
  function query(q){const t=q.trim().split(/\s+/).filter(Boolean).slice(0,6).map(lq).join(' AND ');
    return `mediatype:audio AND (licenseurl:*creativecommons.org* OR licenseurl:*publicdomain*) AND (title:(${t}) OR creator:(${t}) OR subject:(${t}))`}
  const arr=v=>Array.isArray(v)?v.join(', '):(v==null?'':String(v));
  /* licence parsing: only CC / public domain accepted */
  function licInfo(u){u=arr(u).split(', ')[0].trim();if(!u)return null;
    let m=u.match(/creativecommons\.org\/licenses\/([a-z\-]+)\/([\d.]+)/i);if(m)return{label:'CC '+m[1].toUpperCase()+' '+m[2],url:u,nc:/nc/i.test(m[1])};
    m=u.match(/creativecommons\.org\/publicdomain\/(zero|mark)/i);if(m)return{label:m[1]==='zero'?'CC0':'Public domain',url:u};
    if(/creativecommons\.org\/publicdomain/i.test(u))return{label:'Public domain',url:u};
    return null}
  const cov=id=>`${API}/services/img/${encodeURIComponent(id)}`;
  const parseLen=v=>{if(v==null||v==='')return 0;const s=String(v);if(s.includes(':')){return s.split(':').reduce((a,b)=>a*60+(+b||0),0)}return Math.round(parseFloat(s))||0};
  const pretty=n=>n.replace(/\.[a-z0-9]+$/i,'').replace(/^\d+[\s._\-]+/,'').replace(/[_]+/g,' ').trim()||n;
  const BAD=/(^|[_\-\s.(])(sample|preview|snippet|clip|teaser|spectrogram)([_\-\s.)]|$)/i;
  function tracksFrom(id,m){
    const md=m.metadata||{};
    if(m.is_dark||arr(md['access-restricted-item'])==='true')return{err:'This item is restricted on the Internet Archive.'};
    const lic=licInfo(md.licenseurl);if(!lic)return{err:'No clear Creative Commons or public-domain licence, so it is hidden.'};
    const rank=f=>{const fm=String(f.format||'');if(/^(VBR MP3|MP3)$/i.test(fm))return 4;if(/128kbps mp3/i.test(fm))return 3;if(/64kbps mp3/i.test(fm))return 2;if(/mp3/i.test(fm)||/\.mp3$/i.test(f.name))return 3;if(/ogg vorbis/i.test(fm))return 1;return 0};
    const ok=(m.files||[]).filter(f=>f&&f.name&&String(f.private)!=='true'&&String(f.source||'')!=='metadata'&&/\.(mp3|ogg|oga)$/i.test(f.name)&&!BAD.test(f.name)&&!BAD.test(String(f.format||''))&&!(+f.size<50000)&&!(parseLen(f.length)>0&&parseLen(f.length)<30));
    const mp3=ok.filter(f=>/\.mp3$/i.test(f.name)),pool=mp3.length?mp3:ok;
    const g=new Map();for(const f of pool){const k=f.name.replace(/\.[a-z0-9]+$/i,'').replace(/[_\-.]?(64kb|128kb|vbr)$/i,'').toLowerCase(),o=g.get(k);if(!o||rank(f)>rank(o))g.set(k,f)}
    const base=arr(md.creator),alb=arr(md.title);
    const list=[...g.values()].map(f=>({name:f.name,url:`${API}/download/${encodeURIComponent(id)}/${f.name.split('/').map(encodeURIComponent).join('/')}`,title:arr(f.title)||pretty(f.name.split('/').pop()),artist:arr(f.creator)||base||'',album:arr(f.album)||alb,track:parseInt(f.track)||0,dur:parseLen(f.length),size:+f.size||0}))
      .sort((a,b)=>(a.track||999)-(b.track||999)||a.name.localeCompare(b.name,undefined,{numeric:true})).slice(0,120);
    if(!list.length)return{err:'No playable MP3 or Ogg files found in this item.'};
    return{lic,tracks:list,year:arr(md.year||md.date).slice(0,4),page:`${API}/details/${encodeURIComponent(id)}`}}
  async function meta(id){if(memM.has(id))return memM.get(id);
    const j=await getJSON(`${API}/metadata/${encodeURIComponent(id)}`,null);if(!j||!j.files)throw new Error('no metadata');const r=tracksFrom(id,j);memM.set(id,r);return r}
  async function avail(url){ // explicit 4xx means unavailable; network/CORS errors fall through to the audio element
    try{const c=new AbortController(),t=setTimeout(()=>c.abort(),8000);const r=await fetch(url,{method:'HEAD',signal:c.signal});clearTimeout(t);return r.status<400}catch(e){return true}}

  /* ----- search ----- */
  async function searchRaw(q,page,signal){const key=q.trim().toLowerCase()+'|'+page+'|'+st.sort;let d=memS.get(key);if(d)return d;
    const u=`${API}/advancedsearch.php?q=${encodeURIComponent(query(q))}&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=licenseurl&fl[]=year&fl[]=subject&fl[]=downloads&rows=${ROWS}&page=${page}${st.sort==='popular'?'&sort[]='+encodeURIComponent('downloads desc'):''}&output=json`;
    const j=await getJSON(u,signal);if(!j||!j.response)throw new Error('bad response');d=j.response;memS.set(key,d);return d}
  const toItems=d=>(d.docs||[]).map(x=>({id:x.identifier,title:arr(x.title)||x.identifier,creator:arr(x.creator),lic:licInfo(x.licenseurl),year:arr(x.year),dl:+x.downloads||0,subj:[].concat(x.subject||[]).map(String).slice(0,3)})).filter(x=>x.id&&x.lic);
  async function run(q,page){
    const my=++tok;if(ctl)ctl.abort();ctl=new AbortController();
    if(q.trim().length<MINLEN){Object.assign(st,{items:[],num:0,page:0,loading:false,err:'',done:false});paint();return}
    const key=q.trim().toLowerCase()+'|'+page;
    st.loading=true;st.err='';paint();
    try{const d=await searchRaw(q,page,ctl.signal);
      if(my!==tok)return;
      const got=toItems(d);
      const seen=new Set(page>1?st.items.map(i=>i.id):[]);const add=got.filter(x=>!seen.has(x.id));
      st.items=page>1?[...st.items,...add]:add;st.num=d.numFound||0;st.page=page;st.done=(d.docs||[]).length<ROWS||page*ROWS>=st.num;st.loading=false}
    catch(e){if(my!==tok||(e&&e.name==='AbortError'&&ctl.signal.aborted))return;st.loading=false;st.err=navigator.onLine?'Couldn’t reach the Internet Archive. Please try again.':'You’re offline. Internet Archive search needs a connection.'}
    st.q=q;paint()}
  function input(q){st.q=q;clearTimeout(deb);if(q.trim().length<MINLEN){run(q,1);return}st.loading=true;st.err='';paint();deb=setTimeout(()=>run(q,1),400)}
  const more=()=>{if(!st.loading&&!st.done)run(st.q,st.page+1)};

  /* ----- songs / library ----- */
  async function persist(it,r,t,sq){const key='ia:'+it.id+'/'+t.name;sq=sq||st.q;let s=[...S.songs.values()].find(x=>x.key===key);if(s)return s;
    s={...SONG_DEFAULTS,id:uid(),key,title:t.title,artist:t.artist||'Internet Archive',noArtist:!t.artist,album:t.album,track:t.track,year:r.year||'',dur:t.dur,added:Date.now(),cover:null,coverUrl:cov(it.id),url:t.url,src:'Internet Archive',iaId:it.id,license:r.lic.label,licenseUrl:r.lic.url,page:r.page,size:t.size,sq:(sq||'').trim(),subj:it.subj||[]};
    S.songs.set(s.id,s);dirtyLib();await dbPut('songs',s);return s}
  async function load(it){const o=st.open[it.id]||(st.open[it.id]={});if(o.r||o.loading)return o;o.loading=true;o.err='';paint();
    try{const r=await meta(it.id);if(r.err)o.err=r.err;else o.r=r}catch(e){o.err=navigator.onLine?'Couldn’t load this item’s files.':'You’re offline.'}o.loading=false;paint();return o}
  const item=id=>st.items.find(x=>x.id===id);
  async function playTrack(id,idx){const it=item(id),o=st.open[id];if(!it||!o||!o.r)return;const r=o.r,t=r.tracks[idx];
    if(!navigator.onLine){toast('You’re offline');return}
    toast('Checking file…');if(!await avail(t.url)){toast('This file is unavailable on the Internet Archive');return}
    const ids=[];let startId;for(let i=0;i<r.tracks.length;i++){const s=await persist(it,r,r.tracks[i]);ids.push(s.id);if(i===idx)startId=s.id}
    startQueue(ids,startId,it.title);render()}
  async function addTrack(id,idx){const it=item(id),o=st.open[id];if(!it||!o||!o.r)return;const s=await persist(it,o.r,o.r.tracks[idx]);render();pickPlaylist(s.id)}
  async function playAll(id){const o=st.open[id];if(o&&o.r)playTrack(id,0)}
  async function addAll(id){const it=item(id),o=st.open[id];if(!it||!o||!o.r)return;const ids=[];for(const t of o.r.tracks)ids.push((await persist(it,o.r,t)).id);render();
    sheet(`<h3>Add ${ids.length} song${ids.length===1?'':'s'} to playlist</h3><button data-a="new">${ic('plus')}New playlist</button>${S.pl.filter(p=>!p.local).map(p=>`<button data-a="p:${p.id}">${ic('queue')}<span>${esc(p.name)}<small>${p.ids.length} song${p.ids.length===1?'':'s'}</small></span></button>`).join('')}`,async a=>{
      closeSheet();
      if(a==='new'){const r=await form('New playlist',[{k:'name',label:'Name',value:it.title}],'Create');if(r&&r.name){const p=await newPlaylist(r.name,ids);toast(`Created ${p.name} with ${ids.length} songs`);render()}}
      else if(a.startsWith('p:')){const p=S.pl.find(x=>x.id===a.slice(2));if(!p)return;const add=ids.filter(i=>!p.ids.includes(i));p.ids.push(...add);await savePl(p);toast(add.length?`Added ${add.length} to ${p.name}`:'Already in '+p.name);render()}})}

  async function lucene(lqs){const key='L|'+lqs;let d=memS.get(key);
    if(!d){const u=`${API}/advancedsearch.php?q=${encodeURIComponent(`mediatype:audio AND (licenseurl:*creativecommons.org* OR licenseurl:*publicdomain*) AND (${lqs})`)}&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=licenseurl&fl[]=year&fl[]=subject&fl[]=downloads&rows=8&page=1&sort[]=${encodeURIComponent('downloads desc')}&output=json`;
      const j=await getJSON(u,null);if(!j||!j.response)throw new Error('bad response');d=j.response;memS.set(key,d)}
    return toItems(d)}
  /* ----- similar songs (used when the queue ends) ----- */
  const shuf2=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
  async function similar(cur,exclude){
    const seeds=[];if(cur){if(cur.sq)seeds.push(cur.sq);(cur.subj||[]).forEach(s=>seeds.push(s));if(cur.artist&&!cur.noArtist)seeds.push(cur.artist)}
    if(st.q.trim().length>=MINLEN)seeds.push(st.q);
    const pool=[...new Set(seeds.map(s=>s.trim()).filter(s=>s.length>=MINLEN))];if(!pool.length)return[];
    const out=[],used=new Set(cur&&cur.iaId?[cur.iaId]:[]);
    for(const q of shuf2(pool).slice(0,3)){
      for(const pg of [1+Math.floor(Math.random()*3),1]){
        let items;try{items=toItems(await searchRaw(q,pg,null))}catch(e){items=[]}
        for(const it of shuf2(items.filter(x=>!used.has(x.id))).slice(0,4)){
          used.add(it.id);let r;try{r=await meta(it.id)}catch(e){continue}if(!r||r.err)continue;
          for(const t of shuf2(r.tracks).slice(0,4)){const s=await persist(it,r,t,q);if(!exclude.has(s.id)&&s.id!==S.cur)out.push(s.id)}
          if(out.length>=10)break}
        if(out.length>=10)break}
      if(out.length>=10)break}
    return shuf2(out).slice(0,14)}

  /* ----- view ----- */
  const fmtD=s=>s?fmt(s):'';
  const kfmt=n=>n>=1e6?(n/1e6).toFixed(1).replace('.0','')+'M':n>=1e3?(n/1e3).toFixed(n>=1e4?0:1).replace('.0','')+'K':String(n);
  function html(){
    if(st.q.trim().length<MINLEN)return `<div class="iab"><p class="hint">Search free, legally shareable music on the Internet Archive. Only Creative Commons and public-domain recordings are shown.</p></div>`;
    let o=`<div class="chips smode"><button class="chip${st.sort==='popular'?' on':''}" data-ia="sort:popular">Most popular</button><button class="chip${st.sort==='popular'?'':' on'}" data-ia="sort:match">Best match</button></div>`;
    if(st.err)o+=`<div class="iaerr">${esc(st.err)}<button class="btn ghost sm" data-ia="retry">Retry</button></div>`;
    if(!st.items.length&&st.loading)o+=`<div class="iaload"><i class="spin"></i>Searching the Internet Archive…</div>`;
    else if(!st.items.length&&!st.err)o+=`<p class="hint">No freely licensed recordings found for “${esc(st.q)}”. Try different keywords or an artist name.</p>`;
    o+=st.items.map(it=>{const x=st.open[it.id],open=x&&x.show;
      let body='';
      if(open){if(x.loading)body=`<div class="iaload sm"><i class="spin"></i>Loading tracks…</div>`;
        else if(x.err)body=`<div class="iaerr sm">${esc(x.err)}</div>`;
        else if(x.r)body=`<div class="iatools"><button class="btn sm" data-ia="playall:${it.id}">${ic('play')}Play all</button><button class="btn ghost sm" data-ia="addall:${it.id}">${ic('plus')}Add all to playlist</button><a class="iapage" href="${x.r.page}" target="_blank" rel="noopener">View on archive.org</a></div>`+
          x.r.tracks.map((t,i)=>`<div class="iat"><button class="ib" data-ia="play:${it.id}:${i}" aria-label="Play ${esc(t.title)}">${ic('play')}</button><div class="meta"><div class="t">${esc(t.title)}</div><div class="a">${esc(t.artist||'Internet Archive')}${t.album&&t.album!==it.title?' · '+esc(t.album):''}</div></div><span class="rdur">${fmtD(t.dur)}</span><button class="ib" data-ia="add:${it.id}:${i}" aria-label="Add to playlist">${ic('plus')}</button></div>`).join('')}
      return `<div class="iai${open?' open':''}"><button class="iah" data-ia="toggle:${it.id}"><div class="thw"><div class="th" style="--h:${hue(it.title)}"><span>${esc((it.title[0]||'♪').toUpperCase())}</span><img src="${cov(it.id)}" alt="" loading="lazy" decoding="async" onerror="this.remove()"></div></div><div class="meta"><div class="t">${esc(it.title)}</div><div class="a ia1"><span class="cr">${esc(it.creator||'Internet Archive')}</span>${it.dl>=POP?`<i class="pop" role="img" aria-label="Popular on the Internet Archive" title="Popular on the Internet Archive (${kfmt(it.dl)} downloads). This is a popularity mark, not identity verification."><svg viewBox="0 0 24 24" width="16" height="16"><path fill="#1d9bf0" fill-rule="evenodd" d="M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.81-3.91s-2.52-1.27-3.91-.81c-.66-1.31-1.91-2.19-3.34-2.19s-2.67.88-3.33 2.19c-1.4-.46-2.91-.2-3.92.81s-1.26 2.52-.8 3.91c-1.31.67-2.2 1.91-2.2 3.34s.89 2.67 2.2 3.34c-.46 1.39-.21 2.9.8 3.91s2.52 1.26 3.91.81c.67 1.31 1.91 2.19 3.34 2.19s2.68-.88 3.34-2.19c1.39.45 2.9.2 3.91-.81s1.27-2.52.81-3.91c1.31-.67 2.19-1.91 2.19-3.34zm-11.71 4.2L6.8 12.46l1.41-1.42 2.26 2.26 4.8-5.23 1.47 1.36-6.2 6.77z"/></svg></i>`:''}</div><div class="a ia2">${it.year?`<span>${esc(it.year)}</span>`:''}${it.dl>0?`<span class="dls" title="${it.dl.toLocaleString()} downloads">${ic('dl')}${kfmt(it.dl)}</span>`:''}</div></div><span class="lic">${esc(it.lic.label)}</span><i class="chev">${ic('down')}</i></button>${body}</div>`}).join('');
    if(st.loading&&st.items.length)o+=`<div class="iaload sm"><i class="spin"></i>Loading more…</div>`;
    else if(!st.done&&st.items.length)o+=`<button class="btn ghost" style="margin:10px auto;display:block" data-ia="more">Show more results</button>`;
    return o+`<p class="hint sm">Results come from archive.org. Streaming only — these tracks aren’t saved for offline use.</p>`}
  function paint(){if(typeof S==='undefined'||S.smode!=='ia')return;const r=document.getElementById('results');if(r){const y=document.getElementById('main').scrollTop;r.innerHTML=html();document.getElementById('main').scrollTop=y}}
  function click(a){const [k,id,i]=a.split(':');
    if(k==='toggle'){const it=item(id);if(!it)return;const x=st.open[id]||(st.open[id]={});x.show=!x.show;paint();if(x.show)load(it)}
    else if(k==='play')playTrack(id,+i);else if(k==='add')addTrack(id,+i);else if(k==='playall')playAll(id);else if(k==='addall')addAll(id);
    else if(k==='sort'){if(st.sort!==id){st.sort=id;run(st.q,1)}}
    else if(k==='more')more();else if(k==='retry')run(st.q,st.page>1&&!st.err?st.page:1)}
  return{lucene,meta,persist,esc:lq,similar,html,input,click,paint,state:st,tracksFrom,licInfo,query,run}})();
