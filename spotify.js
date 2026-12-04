'use strict';
/* Import a public Spotify playlist: read the track list from the link, then find each song on the Internet Archive (strict pass, then a broader pass). */
const DEFAULT_READER='https://auralis-reader.precycepton.workers.dev';
const SP=(()=>{
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const idOf=u=>{const m=String(u||'').match(/playlist[\/:]([A-Za-z0-9]{10,32})/);return m?m[1]:null};
  const norm=s=>String(s||'').toLowerCase().replace(/\(.*?\)|\[.*?\]/g,' ').replace(/\s-\s.*$/,' ').replace(/[^\p{L}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim();
  const toks=s=>norm(s).split(' ').filter(Boolean);
  const titleMatch=(a,b)=>{const x=norm(String(a).replace(/^\d+[\s._\-]+/,'')),y=norm(b);if(!x||!y)return false;return x===y||(y.length>=4&&(' '+x+' ').includes(' '+y+' '))};
  async function text(url,ms=12000){const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);try{const r=await fetch(url,{signal:c.signal});if(!r.ok)throw new Error('HTTP '+r.status);return await r.text()}finally{clearTimeout(t)}}
  /* find tracks anywhere in the embed page's JSON */
  function walk(o,out,d=0){if(!o||typeof o!=='object'||d>14)return;
    if(Array.isArray(o)){const tr=o.filter(x=>x&&typeof x==='object'&&((x.title&&x.subtitle!==undefined&&/track/.test(String(x.uri||'track')))||(x.name&&Array.isArray(x.artists))||(x.track&&x.track.name)));
      if(tr.length>=1&&tr.length>=o.length/2)out.push(tr);o.forEach(x=>walk(x,out,d+1));return}
    Object.values(o).forEach(x=>walk(x,out,d+1))}
  function parse(html){let data=null;
    let m=html.match(/<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);if(m){try{data=JSON.parse(m[1])}catch(e){}}
    if(!data){m=html.match(/<script[^>]*id="resource"[^>]*>([\s\S]*?)<\/script>/);if(m){try{data=JSON.parse(m[1])}catch(e){try{data=JSON.parse(decodeURIComponent(m[1]))}catch(e2){}}}}
    if(!data)return null;const out=[];walk(data,out);if(!out.length)return null;out.sort((a,b)=>b.length-a.length);
    const tracks=out[0].map(x=>{const t=x.track||x;const title=String(t.title||t.name||'').trim(),artist=String(t.subtitle!==undefined?t.subtitle:(t.artists||[]).map(a=>a.name).join(', ')).replace(/ /g,' ').trim();return{title,artist}}).filter(t=>t.title);
    let name='';(function f(o,d){if(name||!o||typeof o!=='object'||d>8)return;if(o.type==='playlist'||o.entityType==='playlist'||(o.trackList&&(o.name||o.title))){name=String(o.name||o.title||'')}if(!name)Object.values(o).forEach(v=>f(v,d+1))})(data,0);
    return tracks.length?{name:name.trim(),tracks}:null}
  async function fetchPlaylist(id){
    const target=`https://open.spotify.com/embed/playlist/${id}`;
    const W=(S.wproxy||DEFAULT_READER).replace(/\/+$/,'');
    const chain=[u=>W+'/?url='+encodeURIComponent(u),u=>u,u=>'https://api.allorigins.win/raw?url='+encodeURIComponent(u),u=>'https://api.codetabs.com/v1/proxy?quest='+encodeURIComponent(u),u=>'https://corsproxy.io/?'+encodeURIComponent(u),u=>'https://api.cors.lol/?url='+encodeURIComponent(u),u=>'https://thingproxy.freeboard.io/fetch/'+u,{reader:1}];
    for(const f of chain){try{
      if(f.reader){const cc=new AbortController(),t=setTimeout(()=>cc.abort(),20000);try{const rr=await fetch('https://r.jina.ai/'+target,{headers:{'X-Return-Format':'html'},signal:cc.signal});if(rr.ok){const r=parse(await rr.text());if(r)return r}}finally{clearTimeout(t)}continue}
      const u=f(target);if(!u)continue;const r=parse(await text(u));if(r)return r}catch(e){}}
    return null}
  function parseList(txt){return txt.split(/\r?\n/).map(l=>l.trim()).filter(Boolean).map(l=>{const m=l.split(/\s+[-–—]\s+/);return m.length>=2?{title:m[0].trim(),artist:m.slice(1).join(' ').trim()}:{title:l,artist:''}}).slice(0,150)}

  /* ----- matching on the Internet Archive ----- */
  const strip=s=>String(s).replace(/^\d+[\s._\-]+/,'');
  function titleScore(file,want){const a=toks(strip(file)),b=toks(want);if(!a.length||!b.length)return 0;
    const x=a.join(' '),y=b.join(' ');if(x===y)return 1;
    const short=a.length<=b.length?a:b,long=a.length<=b.length?b:a,ls=' '+long.join(' ')+' ',ss=short.join(' ');
    if((short.length>=2||ss.length>=5)&&ls.includes(' '+ss+' '))return .85-Math.min(.2,(long.length-short.length)*.04);
    const sa=new Set(a),sb=new Set(b);let inter=0;sa.forEach(w=>{if(sb.has(w))inter++});const j=inter/(sa.size+sb.size-inter);return j>=.8?j*.8:0}
  const artistToks=s=>[...new Set(String(s||'').split(/[,;&/]|\band\b|\bfeat\.?\b|\bft\.?\b|\bx\b/i).flatMap(p=>toks(p)).filter(w=>w!=='the'))];
  function artistScore(want,hay){const w=artistToks(want);if(!w.length)return null;const h=new Set(toks(hay).concat(artistToks(hay)));
    const first=toks(String(want).split(/[,;&]/)[0]).filter(x=>x!=='the');const f=first.length?first.filter(x=>h.has(x)).length/first.length:0;
    const all=w.filter(x=>h.has(x)).length/w.length;return Math.max(f,all*.9)}
  const VERS=/\b(live|remix|karaoke|instrumental|cover|demo|acoustic|sped up|slowed|reverb|medley|tribute)\b/i;
  async function verify(items,tr,max){const out=[];
    for(const it of items.slice(0,max)){let r;try{r=await IA.meta(it.id)}catch(e){continue}if(!r||r.err)continue;
      for(const t of r.tracks){const ts=titleScore(t.title,tr.title);if(ts<.7)continue;
        const as=artistScore(tr.artist,`${t.artist} ${it.creator} ${it.title} ${t.album}`);
        if(as!==null&&as<.5)continue;                       // wrong artist: not a candidate
        let sc=ts*.6+(as===null?.25:as*.4);
        if(VERS.test(t.title+' '+it.title)&&!VERS.test(tr.title))sc-=.2;
        if(sc>=.6)out.push({it,r,t,sc})}}
    return out.sort((x,y)=>y.sc-x.sc)}
  const andq=(field,s)=>{const t=toks(s).slice(0,6).map(IA.esc);return t.length?`${field}:(${t.join(' AND ')})`:''};
  const aq=s=>{const t=artistToks(s).slice(0,4).map(IA.esc);return t.length?`creator:(${t.join(' AND ')})`:''};
  async function findIA(tr){
    const A=aq(String(tr.artist).split(/[,;]/)[0]),T=andq('title',tr.title),w=toks(tr.title).slice(0,3);let hits=[];
    const seen=new Set(),add=l=>{for(const h of l){const k=h.it.id+'/'+h.t.name;if(!seen.has(k)){seen.add(k);hits.push(h)}}};
    try{
      if(A&&T)add(await verify(await IA.lucene(`${A} AND ${T}`),tr,4));          // pass 1: creator + title
      if(A)add(await verify(await IA.lucene(A),tr,6));                              // same artist's albums
      if(!hits.length){                                                            // pass 2: broader searches
        if(T)add(await verify(await IA.lucene(`${T} OR ${T.replace(/^title:/,'subject:')}`),tr,6));
        if(!hits.length&&w.length>=2&&w.length<toks(tr.title).length)add(await verify(await IA.lucene(`title:(${w.map(IA.esc).join(' AND ')})`),tr,5));
        if(!hits.length&&tr.artist){const a2=artistToks(String(tr.artist).split(/[,;]/)[0]).slice(0,4).map(IA.esc);if(a2.length)add(await verify(await IA.lucene(`(${a2.join(' AND ')}) AND (${w.length?w.map(IA.esc).join(' OR '):IA.esc(tr.title)})`),tr,6))}}
    }catch(e){if(!navigator.onLine)throw e}
    return hits.sort((x,y)=>y.sc-x.sc).slice(0,6)}
  async function findAu(tr){
    if(typeof AU==='undefined')return[];const out=[],seen=new Set();
    const qs=[`${tr.title} ${tr.artist||''}`.trim()];if(tr.artist)qs.push(tr.title);
    for(const q of qs){let l=[];try{l=await AU.search(q,20)}catch(e){if(!navigator.onLine)throw e;continue}
      for(const t of l){if(seen.has(t.id))continue;const ts=titleScore(t.title,tr.title);if(ts<.7)continue;
        const as=artistScore(tr.artist,`${t.artist} ${t.handle}`);if(as!==null&&as<.5)continue;
        let sc=ts*.6+(as===null?.25:as*.4);if(VERS.test(t.title)&&!VERS.test(tr.title))sc-=.2;
        if(sc>=.6){seen.add(t.id);out.push({src:'au',au:t,it:{creator:t.artist},r:{lic:{label:'Audius'}},t:{title:t.title,artist:t.artist,album:'',dur:t.dur,url:t.url},sc})}}
      if(out.length)break}
    return out.sort((x,y)=>y.sc-x.sc).slice(0,6)}
  async function findJm(tr){
    if(typeof JM==='undefined')return[];const out=[],seen=new Set();
    for(const q of [`${tr.title} ${tr.artist||''}`.trim(),tr.title]){let l=[];try{l=await JM.search(q,20)}catch(e){if(!navigator.onLine)throw e;continue}
      for(const t of l){if(seen.has(t.id))continue;const ts=titleScore(t.title,tr.title);if(ts<.7)continue;
        const as=artistScore(tr.artist,`${t.artist} ${t.album}`);if(as!==null&&as<.5)continue;
        let sc=ts*.6+(as===null?.25:as*.4);if(VERS.test(t.title)&&!VERS.test(tr.title))sc-=.2;
        if(sc>=.6){seen.add(t.id);out.push({src:'jm',jm:t,it:{creator:t.artist},r:{lic:{label:'Jamendo'}},t:{title:t.title,artist:t.artist,album:t.album,dur:t.dur,url:t.url},sc})}}
      if(out.length)break}
    return out.sort((x,y)=>y.sc-x.sc).slice(0,6)}
  async function find(tr){let a=await findAu(tr);if(a.length)return a;a=await findJm(tr);return a.length?a:findIA(tr)}
  function pickCsv(){const i=document.createElement('input');i.type='file';i.accept='.csv,text/csv,text/plain,.txt';
    i.onchange=async()=>{const f=i.files[0];if(!f)return;const t=await f.text();let tracks=[];
      if(/\.txt$/i.test(f.name)){tracks=parseList(t)}else{const rows=parseCSV(t);if(rows.length>=2){const hd=rows[0].map(x=>x.toLowerCase().trim()),ti=hd.findIndex(x=>/^(track name|track|title|name|song)$/.test(x)),ai=hd.findIndex(x=>/^(artist name\(s\)|artist name|artists?|artist\(s\))$/.test(x));
        if(ti>=0)tracks=rows.slice(1).map(r=>({title:(r[ti]||'').trim(),artist:ai>=0?String(r[ai]||'').split(/[;,]/)[0].trim():''})).filter(x=>x.title).slice(0,300)}}
      if(!tracks.length){stepForm('That file has no song names I can read. Use a CSV with a "Track Name" and "Artist Name" column (Exportify works).',true);return}
      begin({name:f.name.replace(/\.[^.]+$/,'').replace(/_/g,' '),tracks})};i.click()}
  /* ----- Spotify login (PKCE, no secret, no backend) ----- */
  const CID='95a47c08e5274f84a65e509898142a4c',SCOPE='playlist-read-private playlist-read-collaborative';
  const redirect=()=>{let p=location.pathname.replace(/index\.html$/,'');if(!p.endsWith('/'))p+='/';return location.origin+p};
  const lsGet=k=>{try{return localStorage.getItem(k)}catch(e){return null}},lsSet=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}};
  const b64=buf=>btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  const rnd=n=>b64(crypto.getRandomValues(new Uint8Array(n)));
  async function connect(){const ver=rnd(48),state=rnd(12);
    const ch=b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(ver)));
    lsSet('sp-ver',ver);lsSet('sp-state',state);
    location.href='https://accounts.spotify.com/authorize?'+new URLSearchParams({response_type:'code',client_id:CID,scope:SCOPE,redirect_uri:redirect(),code_challenge_method:'S256',code_challenge:ch,state}).toString()}
  async function tokenReq(body){const r=await fetch('https://accounts.spotify.com/api/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:CID,...body})});
    if(!r.ok)throw new Error('token '+r.status);const j=await r.json();
    lsSet('sp-tok',j.access_token);lsSet('sp-exp',String(Date.now()+(j.expires_in-60)*1000));if(j.refresh_token)lsSet('sp-ref',j.refresh_token);return j.access_token}
  async function token(){const t=lsGet('sp-tok');if(t&&+lsGet('sp-exp')>Date.now())return t;
    const rf=lsGet('sp-ref');if(!rf)return null;try{return await tokenReq({grant_type:'refresh_token',refresh_token:rf})}catch(e){disconnect();return null}}
  function disconnect(){['sp-tok','sp-exp','sp-ref','sp-ver','sp-state'].forEach(k=>lsSet(k,null))}
  const connected=()=>!!(lsGet('sp-ref')||lsGet('sp-tok'));
  async function api(url){const t=await token();if(!t)throw new Error('auth');
    const r=await fetch(url.startsWith('http')?url:'https://api.spotify.com/v1'+url,{headers:{Authorization:'Bearer '+t}});
    if(r.status===401){disconnect();throw new Error('auth')}if(!r.ok){let m='';try{m=((await r.json()).error||{}).message||''}catch(e){}throw new Error('api '+r.status+(m?': '+m:''))}return r.json()}
  async function myPlaylists(){const out=[];let u='/me/playlists?limit=50';for(let i=0;u&&i<10;i++){const j=await api(u);out.push(...(j.items||[]).filter(Boolean));u=j.next}return out}
  async function myTracks(id){const out=[];
    const walk=async base=>{let u=base+'?limit=100';for(let i=0;u&&i<10;i++){const j=await api(u);for(const x of j.items||[]){const t=x&&(x.track||x.item);if(!t||!t.name||t.is_local)continue;out.push({title:t.name,artist:(t.artists&&t.artists[0]&&t.artists[0].name)||''})}u=j.next}};
    try{await walk(`/playlists/${id}/tracks`)}catch(e){if(e.message==='auth')throw e;out.length=0;await walk(`/playlists/${id}/items`)}
    return out.slice(0,300)}
  async function boot(){const u=new URL(location.href),code=u.searchParams.get('code'),st=u.searchParams.get('state'),err=u.searchParams.get('error');
    if(!code&&!err)return;if(!st||st!==lsGet('sp-state'))return;
    history.replaceState(null,'',redirect());
    if(err){toast('Spotify connection cancelled');return}
    try{await tokenReq({grant_type:'authorization_code',code,redirect_uri:redirect(),code_verifier:lsGet('sp-ver')||''});lsSet('sp-ver',null);lsSet('sp-state',null);picker()}
    catch(e){toast('Couldn\u2019t connect to Spotify')}}
  async function picker(){
    sheet(`<h3>Your Spotify playlists</h3><div class="iaload"><i class="spin"></i>Loading\u2026</div>`,()=>{});
    let l;try{l=await myPlaylists()}catch(e){stepForm(e.message==='auth'?'Spotify sign-in expired. Connect again.':'Couldn\u2019t load your playlists from Spotify ('+e.message+'). '+(/403/.test(e.message)?'In the Spotify dashboard, open your app \u2192 User Management and add the email of the Spotify account you\u2019re using.':''),false);return}
    if(!l.length){stepForm('No playlists found on that Spotify account.',false);return}
    sheet(`<h3>Your Spotify playlists</h3><div style="max-height:55vh;overflow:auto">${l.map((p,i)=>`<button class="spp" style="width:100%;text-align:left;margin:0 0 6px" data-a="p:${i}"><span class="t">${esc(p.name||'Untitled')}</span><span class="a">${(p.tracks&&p.tracks.total!=null)?p.tracks.total+' songs':''}</span></button>`).join('')}</div>
      <div class="btns"><button class="btn ghost" data-a="out">Disconnect Spotify</button><button class="btn ghost" data-a="cancel">Cancel</button></div>`,async a=>{
      if(a==='out'){disconnect();toast('Disconnected from Spotify');closeSheet();return}
      if(!a.startsWith('p:')){closeSheet();return}
      const p=l[+a.slice(2)];sheet(`<h3>${esc(p.name)}</h3><div class="iaload"><i class="spin"></i>Reading playlist\u2026</div>`,()=>{});
      let tracks;try{tracks=await myTracks(p.id)}catch(e){stepForm('Spotify wouldn\u2019t let Auralis read that playlist. Try a playlist you created, or use the link or CSV option.',true);return}
      begin({name:p.name,tracks})})}
  /* ----- UI ----- */
  let run=null;
  const q=s=>document.querySelector('#sheet '+s);
  function stepForm(msg,showPaste,keep){
    sheet(`<h3>Import Spotify playlist</h3>
      <p class="hint" style="margin:0 0 10px">Paste your playlist link. <b>Make sure the playlist is public</b> (in Spotify: playlist ⋯ → Make public), or Auralis can’t read it. Auralis then searches the Internet Archive for each song, so only freely licensed recordings will be found.</p>
      ${msg?`<div class="iaerr sm" style="margin:0 0 10px">${esc(msg)}</div>`:''}
      <label class="fld">Playlist link<input id="spurl" inputmode="url" autocomplete="off" placeholder="https://open.spotify.com/playlist/…" value="${esc(keep&&keep.url||'')}"></label>
      ${showPaste?`<label class="fld">Or paste song names (one per line, “Song - Artist”)<textarea id="sptxt" class="ta" style="min-height:130px">${esc(keep&&keep.txt||'')}</textarea></label>`:''}
      <button class="btn ghost sm" data-a="${connected()?'mine':'connect'}" style="margin:2px 6px 10px 0">${connected()?'Choose from my Spotify playlists':'Connect Spotify (your playlists)'}</button><button class="btn ghost sm" data-a="csv" style="margin:2px 0 10px">Upload a CSV instead (Exportify)</button>
      <div class="btns"><button class="btn ghost" data-a="cancel">Cancel</button><button class="btn" data-a="go">Import</button></div>`,async a=>{
        if(a==='csv'){pickCsv();return}
        if(a==='connect'){connect();return}
        if(a==='mine'){picker();return}
        if(a!=='go'){closeSheet();return}
        const url=(q('#spurl')||{}).value||'',txt=(q('#sptxt')||{}).value||'';
        if(txt.trim()){return begin({name:'Spotify import',tracks:parseList(txt)})}
        const id=idOf(url);if(!id){stepForm('That doesn’t look like a Spotify playlist link. It should look like open.spotify.com/playlist/…',showPaste,{url,txt});return}
        if(!navigator.onLine){stepForm('You’re offline. Importing needs an internet connection.',showPaste,{url,txt});return}
        sheet(`<h3>Import Spotify playlist</h3><div class="iaload"><i class="spin"></i>Reading your playlist…</div>`,()=>{});
        const pl=await fetchPlaylist(id);
        if(!pl){stepForm('Auralis couldn\u2019t read that playlist automatically. Your link is fine \u2014 Spotify blocks direct access from web pages and the free relay sites Auralis uses may be down. Upload an Exportify CSV or paste the song names instead.',true,{url,txt});return}
        begin(pl)}) }
  async function begin(pl){
    const tracks=pl.tracks,n=tracks.length;if(!n){stepForm('No songs found in that list.',true);return}
    const job=run={cancel:false};let done=0,idx=0;const cands=new Array(n).fill(null);
    const draw=cur=>{const bar=q('#spbar'),t=q('#sptxt2');if(bar)bar.style.width=(done/n*100)+'%';if(t)t.textContent=cur||''};
    sheet(`<h3>Searching for \u201c${esc(pl.name||'Spotify playlist')}\u201d</h3><p class="hint" style="margin:0 0 8px"><span id="spcount">0</span> of ${n} checked \u00b7 <span id="spok">0</span> with matches</p><div class="mprog" style="position:relative;left:0;right:0;bottom:0;height:6px;margin:6px 0 10px"><i id="spbar" style="width:0%"></i></div><div class="a" id="sptxt2" style="min-height:18px;font-size:12px"></div><div class="btns"><button class="btn ghost" data-a="stop">Cancel</button></div>`,a=>{if(a==='stop'){job.cancel=true;closeSheet();toast('Import cancelled')}},()=>{job.cancel=true});
    const upd=()=>{const c=q('#spcount'),o=q('#spok');if(c)c.textContent=done;if(o)o.textContent=cands.filter(x=>x&&x.length).length};
    const worker=async()=>{while(!job.cancel){const i=idx++;if(i>=n)return;const tr=tracks[i];draw(`${tr.title}${tr.artist?' \u2014 '+tr.artist:''}`);
        let r=[];try{r=await find(tr)}catch(e){}cands[i]=r;done++;upd();draw();await sleep(150)}};
    await Promise.all([worker(),worker()]);
    if(job.cancel)return;
    // one clear, exact match: use it. Anything less certain or several matches: ask the user.
    const chosen=new Array(n).fill(null),ask=[];
    for(let i=0;i<n;i++){const l=cands[i]||[];if(l.length===1&&l[0].sc>=.9)chosen[i]=l[0];else if(l.length>=1)ask.push(i)}
    const pv=new Audio();pv.preload='none';let pvOn=-1;const stopPv=()=>{try{pv.pause()}catch(e){}pvOn=-1};
    const done2=()=>{stopPv();finish(pl,tracks,chosen)};
    let k=0;
    const show=()=>{if(k>=ask.length){done2();return}
      const i=ask[k],tr=tracks[i],l=cands[i];
      sheet(`<h3>Which one is this?</h3><p class="hint" style="margin:0 0 10px"><b>${esc(tr.title)}</b>${tr.artist?' \u2014 '+esc(tr.artist):''}<br><span style="opacity:.7">Song ${k+1} of ${ask.length} to check</span></p>
        ${l.map((h,j)=>`<div class="spo"><button class="ib" data-a="pv:${j}" aria-label="Preview">${ic('play')}</button><button class="spp" data-a="pick:${j}"><span class="t">${esc(h.t.title)}</span><span class="a">${esc(h.t.artist||h.it.creator||'Internet Archive')}${h.t.album?' \u00b7 '+esc(h.t.album):''}${h.t.dur?' \u00b7 '+fmt(h.t.dur):''} \u00b7 ${esc(h.r.lic.label)}</span></button></div>`).join('')}
        <button class="btn ghost" data-a="none" style="width:100%;margin-top:8px">None of these</button>
        <div class="btns"><button class="btn ghost" data-a="auto">Pick best for the rest</button><button class="btn ghost" data-a="stop">Cancel</button></div>`,a=>{
          const [kind,j]=a.split(':');
          if(kind==='pv'){const h=l[+j];if(pvOn===+j){stopPv();return}try{if(typeof pauseAll==='function')pauseAll()}catch(e){}pv.src=h.t.url;pv.play().catch(()=>toast('Couldn\u2019t preview this one'));pvOn=+j;return}
          stopPv();
          if(kind==='pick'){chosen[i]=l[+j];k++;show()}
          else if(kind==='none'){k++;show()}
          else if(kind==='auto'){for(;k<ask.length;k++)chosen[ask[k]]=cands[ask[k]][0];done2()}
          else{closeSheet();toast('Import cancelled')}},()=>{stopPv()})};
    show()}
  async function finish(pl,tracks,chosen){const n=tracks.length;
    const ids=[],seen=new Set(),nf=[];
    for(let i=0;i<n;i++){const f=chosen[i];if(!f){nf.push(tracks[i]);continue}const s=f.src==='au'?await AU.persist(f.au,`${tracks[i].title} ${tracks[i].artist}`):f.src==='jm'?await JM.persist(f.jm,`${tracks[i].title} ${tracks[i].artist}`):await IA.persist(f.it,f.r,f.t,`${tracks[i].title} ${tracks[i].artist}`);if(!seen.has(s.id)){seen.add(s.id);ids.push(s.id)}}
    if(!ids.length){sheet(`<h3>No songs found</h3><p class="hint">None of the ${n} songs were matched on the Internet Archive (only freely licensed music is searched), so no playlist was made.</p><div class="btns"><button class="btn" data-a="done">Close</button></div>`,()=>closeSheet());return}
    const p=await newPlaylist(pl.name||'Spotify import',ids);render();
    sheet(`<h3>Playlist created</h3><p class="hint" style="margin:0 0 8px"><b>${esc(p.name)}</b> has ${ids.length} of ${n} songs. ${nf.length} not found.</p>
      ${nf.length?`<div class="qh">Not found</div><div style="max-height:34vh;overflow:auto">${nf.map(t=>`<div class="a" style="padding:4px 0">${esc(t.title)}${t.artist?' \u2014 '+esc(t.artist):''}</div>`).join('')}</div>`:''}
      <div class="btns"><button class="btn ghost" data-a="done">Close</button><button class="btn" data-a="open">Open playlist</button></div>`,a=>{closeSheet();if(a==='open')go('pl/'+p.id)})}
  return{open:()=>stepForm('',false),boot,parse,idOf,norm,titleMatch,parseList}})();
