'use strict';
let npOpen=false,lyr={id:null,lines:[],synced:false,idx:-1};
const wide=()=>matchMedia('(min-width:1180px)').matches;
const npVisible=()=>S.cur&&(npOpen||wide());
const enc=encodeURIComponent;

/* ---------- sheets ---------- */
function sheet(html,handler,onclose){const el=$('#sheet'),pn=$('.panel',el);pn.innerHTML=html;pn.scrollTop=0;
  pn.onclick=e=>{const b=e.target.closest('[data-a]');if(b&&handler)handler(b.dataset.a,b,e)};
  $('.scrim',el).onclick=()=>{closeSheet();onclose&&onclose()};el.classList.add('open')}
const closeSheet=()=>$('#sheet').classList.remove('open');
function form(title,fields,ok='Save'){return new Promise(res=>{
  const f=x=>x.area?`<label class="fld">${esc(x.label)}<textarea name="${x.k}" class="ta" style="min-height:160px">${esc(x.value||'')}</textarea></label>`:`<label class="fld">${esc(x.label)}<input name="${x.k}" value="${esc(x.value||'')}" autocomplete="off"></label>`;
  sheet(`<h3>${esc(title)}</h3>${fields.map(f).join('')}<div class="btns"><button class="btn ghost" data-a="cancel">Cancel</button><button class="btn" data-a="ok">${esc(ok)}</button></div>`,
    a=>{if(a==='ok'){const o={};$$('#sheet input,#sheet textarea').forEach(i=>o[i.name]=i.value.trim());closeSheet();res(o)}else{closeSheet();res(null)}},()=>res(null));
  const first=$('#sheet input,#sheet textarea');if(first){setTimeout(()=>{first.focus();first.select()},80);$$('#sheet input').forEach(i=>i.onkeydown=e=>{if(e.key==='Enter')$('#sheet [data-a=ok]').click()})}})}
const confirmBox=(title,msg,label)=>new Promise(res=>{
  sheet(`<h3>${esc(title)}</h3><p>${esc(msg)}</p><div class="btns"><button class="btn ghost" data-a="no">Cancel</button><button class="btn danger" data-a="yes">${esc(label)}</button></div>`,a=>{closeSheet();res(a==='yes')},()=>res(false))});
function optSheet(title,items,cur,onPick){sheet(`<h3>${esc(title)}</h3>${items.map(([v,l])=>`<button class="${String(v)===String(cur)?'on':''}" data-a="${esc(v)}">${esc(l)}${String(v)===String(cur)?`<span style="margin-left:auto">${ic('check')}</span>`:''}</button>`).join('')}`,a=>{closeSheet();onPick(a)})}

/* ---------- collections ---------- */
function mixes(){const all=[...S.songs.values()];if(all.length<6)return[];
  const groups=new Map();for(const s of all){const k=s.genre||mainArtist(s);if(!k)continue;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(s)}
  let list=[...groups.values()].filter(a=>a.length>=3).sort((a,b)=>b.length-a.length).slice(0,6);if(!list.length)list=[all];
  const day=Math.floor(Date.now()/864e5);
  return list.map((a,i)=>{const ids=shufR(a.map(x=>x.id),mulberry(day*31+i+1)).slice(0,40);
    const ars=[...new Set(ids.map(id=>mainArtist(S.songs.get(id))).filter(Boolean))].slice(0,3).join(', ');
    return{id:'mix'+(i+1),name:'Daily Mix '+(i+1),desc:ars+' and more',ids,kind:'Mix',virt:true,icon:'spark'}})}
function vcoll(id){const all=[...S.songs.values()];
  if(id==='fav')return{id,name:'Liked Songs',desc:'Songs you love',ids:favIds(),kind:'Playlist',virt:true,fav:true};
  if(id==='all')return{id,name:'All songs',desc:'Your entire library',ids:sorted(all,S.sort).map(s=>s.id),kind:'Library',virt:true,sortable:true};
  if(id==='recent')return{id,name:'Recently played',ids:sorted(all.filter(s=>s.last),'last').map(s=>s.id).slice(0,100),kind:'Auto playlist',virt:true,icon:'clock'};
  if(id==='top')return{id,name:'On repeat',desc:'Your most played songs',ids:sorted(all.filter(s=>s.plays>0),'plays').map(s=>s.id).slice(0,100),kind:'Auto playlist',virt:true,icon:'repeat'};
  if(id==='new')return{id,name:'Recently added',ids:sorted(all,'recent').map(s=>s.id).slice(0,100),kind:'Auto playlist',virt:true,icon:'plus'};
  if(id==='discover')return{id,name:'Discover your library',desc:'Songs you haven\'t played yet',ids:shuf(all.filter(s=>!s.plays).map(s=>s.id)).slice(0,60),kind:'Auto playlist',virt:true,icon:'spark'};
  return mixes().find(m=>m.id===id)}
function coll(r){
  if(r.n==='pl'){const p=S.pl.find(x=>x.id===r.id);return p&&{...p,kind:p.local?'On this device':'Playlist',pl:p}}
  if(r.n==='c')return vcoll(r.id);
  if(r.n==='album'){const a=lib().albums.get(r.id);return a&&{id:a.key,name:a.name,ids:a.ids,kind:'Album',artist:a.artist,year:a.year,virt:true}}
  if(r.n==='genre'){const g=lib().genres.get(r.id);return g&&{id:r.id,name:g.name,ids:sorted(g.ids.map(i=>S.songs.get(i)),'recent').map(s=>s.id),kind:'Genre',virt:true}}}

/* ---------- components ---------- */
function row(s,i){return `<div class="row${S.cur===s.id?' playing':''}" data-id="${s.id}">
  <div class="rn"><span>${i==null?'':i+1}</span><i class="eqb"><b></b><b></b><b></b></i></div>
  <div class="thw">${thumb(s)}</div>
  <div class="meta"><div class="t">${esc(s.title)}</div><div class="a">${esc(s.artist)}</div></div>
  <div class="alb a">${esc(s.album)}</div>
  <button class="ib fav${s.fav?' on':''}" data-act="fav" aria-label="Like">${ic(s.fav?'heartf':'heart')}</button>
  <span class="rdur">${fmt(s.dur)}</span>
  <button class="ib" data-act="menu" aria-label="More options">${ic('more')}</button></div>`}
const songRows=(ids,o={})=>`<div class="list${o.num?' num':''}" data-ctx="${esc(o.ctx||'Library')}"${o.pl?` data-pl="${o.pl}"`:''}>${ids.map((id,i)=>{const s=S.songs.get(id);return s?row(s,o.num?i:null):''}).join('')}</div>`;
const card=(go,cv,t,a,cls='')=>`<button class="card ${cls}" data-go="${go}"><div class="cv">${cv}</div><div class="t">${esc(t)}</div><div class="a">${esc(a)}</div></button>`;
const iconCv=(name,cls='')=>`<div class="th ${cls}" style="--h:${hue(name)}">${ic(cls==='favth'?'heartf':'music')}</div>`;
const plCv=p=>p.local?`<div class="th localth">${ic('local')}</div>`:collCover(p.ids,`<div class="th" style="--h:${hue(p.name)}">${ic('queue')}</div>`);
const vCv=c=>c.fav?`<div class="th favth">${ic('heartf')}</div>`:collCover(c.ids,`<div class="th" style="--h:${hue(c.name)}">${ic(c.icon||'music')}</div>`);
const plCard=p=>card('pl/'+p.id,plCv(p),p.name,`${p.local?'On this device':'Playlist'} · ${p.ids.length} song${p.ids.length===1?'':'s'}`);
const vCard=c=>card('c/'+c.id,vCv(c),c.name,c.desc||c.kind);
const albumCard=a=>card('album/'+enc(a.key),collCover(a.ids),a.name,`${a.artist}${a.year?' · '+a.year:''}`);
const artistCard=a=>card('artist/'+enc(a.name),collCover(a.ids,`<div class="th" style="--h:${hue(a.name)}"><span>${esc(a.name[0].toUpperCase())}</span></div>`),a.name,`${a.ids.length} song${a.ids.length===1?'':'s'}`,'rd');
const songCard=(s)=>`<button class="card" data-song="${s.id}"><div class="cv">${thumb(s)}</div><div class="t">${esc(s.title)}</div><div class="a">${esc(s.artist)}</div></button>`;
const shelf=(title,html,more)=>html?`<section><div class="sech"><h2>${title}</h2>${more?`<button data-go="${more}">Show all</button>`:''}</div><div class="hs">${html}</div></section>`:'';
function mobTop(){return `<div class="mobtop top" style="margin-bottom:8px"><div class="logo" style="padding:0"><img src="icon-192.png" alt=""><span class="gt">Auralis</span></div><div style="display:flex"><button class="ib prof" data-go="stats" aria-label="Profile and stats"><span>A</span></button><button class="ib" data-go="settings" aria-label="Settings">${ic('settings')}</button></div></div>`}
const emptyState=()=>`<div class="empty"><div class="big">${ic('music')}</div><h2>Add your music</h2><p>Pick MP3 files from your device. They're saved inside Auralis and ready to play. Titles, artists, album art and lyrics are read from the files.</p><button class="btn" data-c="import">${ic('plus')}Choose MP3 files</button></div>`;

/* ---------- views ---------- */
function vHome(){const all=[...S.songs.values()],h=new Date().getHours(),g=h<5?'Still up?':h<12?'Good morning':h<18?'Good afternoon':'Good evening';
  let o=mobTop()+`<div class="top"><h1 class="gt">${g}</h1></div>`;if(!all.length)return o+emptyState();
  const mx=mixes(),imp=sorted(all,'recent').slice(0,14),played=sorted(all.filter(s=>s.last),'last').slice(0,14),topS=sorted(all.filter(s=>s.plays>0),'plays').slice(0,14),L=lib();
  o+=`<div class="quick"><button class="tile" data-go="c/fav"><div class="cv"><div class="th favth">${ic('heartf')}</div></div><span>Liked Songs</span></button>
    <button class="tile" data-c="shuffleall"><div class="cv"><div class="th cyan">${ic('shuffle')}</div></div><span>Shuffle all</span></button>
    ${S.pl.slice(0,4).map(p=>`<button class="tile" data-go="pl/${p.id}"><div class="cv">${plCv(p)}</div><span>${esc(p.name)}</span></button>`).join('')}</div>`;
  o+=shelf('Made for you',[...mx.map(vCard),all.some(s=>!s.plays)?vCard(vcoll('discover')):'',topS.length>=3?vCard(vcoll('top')):''].join(''));
  o+=shelf('Recently played',played.map(songCard).join(''),'c/recent');
  o+=shelf('Recently added',imp.map(songCard).join(''),'c/new');
  const rec=shuf(all.filter(s=>!s.plays)).slice(0,14);
  o+=shelf('Recommended',(rec.length?rec:shuf(all).slice(0,14)).map(songCard).join(''),'c/discover');
  o+=shelf('Most played',topS.map(songCard).join(''),'c/top');
  const topAr=[...L.artists.values()].map(a=>({...a,pl:a.ids.reduce((x,i)=>x+S.songs.get(i).plays,0)})).sort((a,b)=>b.pl-a.pl||b.ids.length-a.ids.length).slice(0,12);
  o+=shelf('Your artists',topAr.map(artistCard).join(''),'library/artists');
  o+=shelf('Your playlists',S.pl.filter(p=>!p.local).map(plCard).join(''),'library/playlists');
  o+=shelf('Recently imported',imp.slice(0,10).map(songCard).join(''),'library/imported');
  o+=shelf('Discover',[...L.albums.values()].slice(0,14).map(albumCard).join(''),'library/albums');
  return o}
function vLibrary(tab){const lp0=S.pl.find(x=>x.local),tabs=[['playlists','Playlists'],['albums','Albums'],['artists','Artists'],['songs','Songs'],['liked','Liked'],['imported','Imported'],['downloaded','Downloaded']],L=lib(),all=[...S.songs.values()];
  let o=mobTop()+`<div class="top"><h1 class="gt">Your Library</h1><div class="acts"><button class="ib" data-c="viewtog" aria-label="Toggle view">${ic(S.view==='grid'?'list':'grid')}</button><button class="btn sm dsk-only" data-c="newpl">${ic('plus')}New playlist</button></div></div>
  <div class="chips">${tabs.map(([k,l])=>`<button class="chip${tab===k?' on':''}" data-go="library/${k}">${l}</button>`).join('')}</div>`;
  if(lp0&&tab!=='imported')o+=`<div class="list" style="margin:4px 0 6px"><button class="li" data-go="pl/${lp0.id}" style="padding:6px 8px"><div class="thw">${plCv(lp0)}</div><div class="meta"><div class="t">Local files</div><div class="a">On this device · ${lp0.ids.length} song${lp0.ids.length===1?'':'s'}</div></div></button></div>`;
  if(!all.length&&tab!=='playlists')return o+emptyState();
  const lst=(items,fn)=>S.view==='grid'?`<div class="grid">${items.map(fn[0]).join('')}</div>`:`<div class="list">${items.map(fn[1]).join('')}</div>`;
  const lrow=(go,cv,t,a,rd)=>`<button class="li" data-go="${go}" style="padding:6px 8px"><div class="thw" style="${rd?'border-radius:50%':''}">${cv}</div><div class="meta"><div class="t">${esc(t)}</div><div class="a">${esc(a)}</div></div></button>`;
  if(tab==='playlists'){const favC=vcoll('fav');o+=lst([favC,...S.pl.filter(p=>!p.local)],[x=>x.fav?vCard(x):plCard(x),x=>x.fav?lrow('c/fav',vCv(x),x.name,`${x.ids.length} songs`):lrow('pl/'+x.id,plCv(x),x.name,`Playlist · ${x.ids.length} songs`)]);
    if(!S.pl.length)o+=`<p class="hint">Create a playlist to organize your music.</p>`}
  else if(tab==='albums'){const a=[...L.albums.values()].sort((x,y)=>x.name.localeCompare(y.name));o+=a.length?lst(a,[albumCard,x=>lrow('album/'+enc(x.key),collCover(x.ids),x.name,x.artist)]):`<p class="hint">No albums yet. Album tags are read from your MP3 files.</p>`}
  else if(tab==='artists'){const a=[...L.artists.values()].sort((x,y)=>x.name.localeCompare(y.name));o+=lst(a,[artistCard,x=>lrow('artist/'+enc(x.name),collCover(x.ids,`<div class="th" style="--h:${hue(x.name)}"><span>${esc(x.name[0].toUpperCase())}</span></div>`),x.name,`${x.ids.length} songs`,true)])}
  else if(tab==='imported'){const ids=sorted(all.filter(s=>!s.url),'recent').map(s=>s.id);const lp=S.pl.find(x=>x.local);if(lp)o+=lrow('pl/'+lp.id,plCv(lp),'Local files',`On this device · ${lp.ids.length} song${lp.ids.length===1?'':'s'}`);o+=songRows(ids,{ctx:'Imported music',num:true})}
  else if(tab==='downloaded'){const ids=sorted(all.filter(s=>s.dl),'recent').map(s=>s.id);o+=ids.length?songRows(ids,{ctx:'Downloaded music',num:true}):`<p class="hint">Songs you save with the download button on the player show up here.</p>`}
  else if(tab==='liked'){const ids=favIds();o+=ids.length?songRows(ids,{ctx:'Liked Songs',num:true,pl:'fav'}):`<p class="hint">Tap the heart on any song to like it.</p>`}
  else{o+=`<div class="acts" style="margin-bottom:10px"><select id="sort" aria-label="Sort"><option value="recent">Recently added</option><option value="title">Title</option><option value="artist">Artist</option><option value="plays">Most played</option></select><span class="a">${all.length} songs</span></div>`+songRows(sorted(all,S.sort).map(s=>s.id),{ctx:'Library',num:true})}
  return o}
function head(c,ph){return `<button class="ib crumb" data-c="back" aria-label="Back">${ic('back')}</button>${ph}`}
function vColl(c){if(!c)return `<div class="empty"><p>Nothing here.</p><button class="btn" data-go="home">Go home</button></div>`;
  const songs=c.ids.map(i=>S.songs.get(i)).filter(Boolean),tot=songs.reduce((a,s)=>a+(s.dur||0),0),canEdit=!!c.pl&&!c.pl.local,cv=c.pl?plCv(c):vCv(c);
  const sub=[c.artist?`<a class="lnk" data-go="artist/${enc(c.artist)}">${esc(c.artist)}</a>`:'',c.year,`${songs.length} song${songs.length===1?'':'s'}`,tot?fmtLong(tot):''].filter(Boolean).join(' · ');
  return head(c,`<div class="ph"><div class="cv">${cv}</div><div class="info"><div class="a" style="text-transform:uppercase;letter-spacing:.1em">${esc(c.kind)}</div><h1 class="gt">${esc(c.name)}</h1>${c.desc?`<div class="a" style="margin-top:6px;font-size:14px">${esc(c.desc)}</div>`:''}<div class="sub">${sub}</div>
  <div class="acts"><button class="play big" data-c="cplay" aria-label="Play">${ic('play')}</button><button class="ib u-shuffle${S.shuffle?' on':''}" data-c="cshuffle" aria-label="Shuffle" style="font-size:26px">${ic('shuffle')}</button>
  ${canEdit?`<button class="btn ghost sm" data-c="pladd">${ic('plus')}Add songs</button><button class="ib" data-c="plmenu" aria-label="More">${ic('more')}</button>`:''}</div></div></div>`)+
  (songs.length?songRows(c.ids,{ctx:c.name,num:true,pl:canEdit?'pl:'+c.id:c.fav?'fav':''}):`<div class="hint">${c.fav?'Tap the heart on any song to add it here.':canEdit?`<button class="btn" data-c="pladd">${ic('plus')}Add songs</button>`:'Nothing here yet.'}</div>`)}
function vArtist(name){const a=lib().artists.get(name);if(!a)return vColl(null);
  const songs=a.ids.map(i=>S.songs.get(i)),pop=[...songs].sort((x,y)=>y.plays-x.plays||y.added-x.added).slice(0,5).map(s=>s.id),albums=[...a.albums].map(k=>lib().albums.get(k));
  return head(a,`<div class="ph rd"><div class="cv">${collCover(a.ids,`<div class="th" style="--h:${hue(a.name)}"><span>${esc(a.name[0].toUpperCase())}</span></div>`)}</div><div class="info"><div class="a" style="text-transform:uppercase;letter-spacing:.1em">Artist</div><h1 class="gt">${esc(a.name)}</h1><div class="sub">${a.ids.length} songs${albums.length?` · ${albums.length} album${albums.length===1?'':'s'}`:''}</div>
  <div class="acts"><button class="play big" data-c="aplay" data-n="${esc(a.name)}">${ic('play')}</button><button class="ib" data-c="ashuffle" data-n="${esc(a.name)}" style="font-size:26px">${ic('shuffle')}</button></div></div></div>`)+
  `<section><h2>Popular</h2>${songRows(pop,{ctx:a.name,num:true})}</section>`+(albums.length?shelf('Albums',albums.map(albumCard).join('')):'')+`<section><h2>All songs</h2>${songRows(sorted(songs,'title').map(s=>s.id),{ctx:a.name,num:true})}</section>`}
function vPlaylists(){return vLibrary('playlists')}
const srcMod=()=>S.smode==='au'?(typeof AU!=='undefined'&&AU):S.smode==='jm'?(typeof JM!=='undefined'&&JM):(typeof IA!=='undefined'&&IA);
function vSearch(){return mobTop()+`<div class="top"><h1 class="gt">Search</h1></div><div class="sbox">${ic('search')}<input id="q" type="search" placeholder="${{au:'Search songs and artists on Audius',jm:'Search free music on Jamendo'}[S.smode]||'Search free music on the Internet Archive'}" value="${esc(S.query)}" autocomplete="off" enterkeyhint="search"></div><div class="chips smode">${[['au','Audius'],['jm','Jamendo'],['ia','Internet Archive']].map(([k,l])=>`<button class="chip${S.smode===k?' on':''}" data-smode="${k}">${l}</button>`).join('')}</div><div id="results">${results()}</div>`}
function results(){{const m=srcMod();if(m)return m.html()}const q=S.query.trim().toLowerCase(),L=lib();
  if(!q){const rs=lsGet('auralis-rs',[]),gs=[...L.genres.values()].sort((a,b)=>b.ids.length-a.ids.length);
    return (rs.length?`<section><div class="sech"><h2>Recent searches</h2><button data-c="clearrs">Clear</button></div><div class="chips" style="flex-wrap:wrap">${rs.map(r=>`<button class="chip" data-rs="${esc(r)}">${esc(r)}</button>`).join('')}</div></section>`:'')+
      (gs.length?`<h2>Browse genres</h2><div class="genres">${gs.map(g=>`<button class="gtile" style="--h:${hue(g.name)}" data-go="genre/${enc(g.name)}">${esc(g.name)}<small>${g.ids.length} songs</small></button>`).join('')}</div>`:`<p class="hint">Search your whole library by title, artist, album or genre.</p>`)}
  const m=t=>String(t||'').toLowerCase().includes(q),f=S.sf;
  const songs=sorted([...S.songs.values()].filter(s=>m(s.title)||m(s.artist)||m(s.album)||m(s.genre)),'title'),ars=[...L.artists.values()].filter(a=>m(a.name)),als=[...L.albums.values()].filter(a=>m(a.name)||m(a.artist)),pls=S.pl.filter(p=>m(p.name));
  const chips=`<div class="chips">${[['all','All'],['songs','Songs'],['artists','Artists'],['albums','Albums'],['playlists','Playlists']].map(([k,l])=>`<button class="chip${f===k?' on':''}" data-sf="${k}">${l}</button>`).join('')}</div>`;
  const show=k=>f==='all'||f===k;let o=chips;
  if(!songs.length&&!ars.length&&!als.length&&!pls.length)return o+`<p class="hint">Nothing matches “${esc(S.query)}”.</p>`;
  if(show('artists')&&ars.length)o+=shelf('Artists',ars.map(artistCard).join(''));
  if(show('albums')&&als.length)o+=shelf('Albums',als.map(albumCard).join(''));
  if(show('playlists')&&pls.length)o+=shelf('Playlists',pls.map(plCard).join(''));
  if(show('songs')&&songs.length)o+=`<section><h2>Songs</h2>${songRows(songs.slice(0,f==='songs'?500:8).map(s=>s.id),{ctx:'Search'})}</section>`;
  return o}
function vStats(){const all=[...S.songs.values()];if(!all.length)return mobTop()+`<h1 class="gt">Your Stats</h1>`+emptyState();
  const plays=all.reduce((a,s)=>a+s.plays,0),secs=all.reduce((a,s)=>a+s.listen,0),topS=sorted(all.filter(s=>s.plays>0),'plays').slice(0,10),L=lib();
  const ar=[...L.artists.values()].map(a=>({a,n:a.ids.reduce((x,i)=>x+S.songs.get(i).plays,0)})).filter(x=>x.n>0).sort((x,y)=>y.n-x.n).slice(0,6);
  const gn=[...L.genres.values()].map(g=>({g,n:g.ids.reduce((x,i)=>x+S.songs.get(i).plays,0)})).filter(x=>x.n>0).sort((x,y)=>y.n-x.n).slice(0,6);
  const bar=(l,n,max)=>`<div style="margin-bottom:10px"><div style="display:flex;justify-content:space-between"><span>${esc(l)}</span><span class="a">${n} play${n===1?'':'s'}</span></div><div class="bar2"><i style="width:${Math.max(4,n/max*100)}%"></i></div></div>`;
  return mobTop()+`<div class="top"><h1 class="gt">Your Stats</h1></div><div class="stats"><div class="stat"><b>${plays}</b><span>Total plays</span></div><div class="stat"><b>${fmtLong(secs)}</b><span>Time listened</span></div><div class="stat"><b>${all.length}</b><span>Songs</span></div><div class="stat"><b>${fmtLong(all.reduce((a,s)=>a+s.dur,0))}</b><span>Library length</span></div></div>`+
  (topS.length?`<section><h2>Top songs</h2>${songRows(topS.map(s=>s.id),{ctx:'Top songs',num:true})}</section><div class="row2" style="gap:24px;align-items:start"><section><h2>Top artists</h2>${ar.map(x=>bar(x.a.name,x.n,ar[0].n)).join('')}</section><section><h2>Top genres</h2>${gn.length?gn.map(x=>bar(x.g.name,x.n,gn[0].n)).join(''):'<p class="hint">Genres come from your MP3 tags.</p>'}</section></div>`:`<p class="hint">Play some music and your stats will show up here. A song counts after 30 seconds.</p>`)}
const sw=(k,on)=>`<button class="sw${on?' on':''}" role="switch" aria-checked="${!!on}" data-tog="${k}"><i></i></button>`;
function vSettings(){const sl=S.sleep?(S.sleep.eot?'End of song':Math.max(1,Math.round((S.sleep.end-Date.now())/60000))+' min left'):'Off';
  return mobTop()+`<div class="top"><h1 class="gt">Settings</h1></div>
  <h2>Playback</h2><div class="set">
   <div class="sr col"><div style="display:flex;justify-content:space-between"><div>Crossfade<small>Blend the end of one song into the next.</small></div><b id="xfv">${S.xf?S.xf+' s':'Off'}</b></div><input type="range" min="0" max="12" step="1" value="${S.xf}" data-rng="xf" style="--p:${S.xf/12*100}%"></div>
   <div class="sr"><div>Playback speed</div><div class="ctl"><button class="btn ghost sm" data-c="speed">${S.speed}×</button></div></div>
   <div class="sr"><div>Sleep timer<small>Fades out and pauses.</small></div><div class="ctl"><button class="btn ghost sm" data-c="sleep">${sl}</button></div></div>
   <div class="sr"><div>Autoplay<small>When the queue ends, keep playing similar songs (from your library, or the Internet Archive for streamed tracks).</small></div>${sw('autoplay',S.autoplay)}</div>
   <div class="sr"><div>Normalize volume<small>Evens out loud and quiet songs.</small></div>${sw('norm',S.norm)}</div></div>
  <h2 id="eqh">Equalizer</h2><div class="set">
   <div class="sr"><div>Enable equalizer<small>Uses the browser audio engine. If background playback ever acts up, turn it off.</small></div>${sw('eqOn',S.eqOn)}</div>
   <div class="sr col"><div class="chips" style="margin:0;flex-wrap:wrap">${Object.keys(EQP).map(k=>`<button class="chip${S.eq.preset===k?' on':''}" data-eqp="${k}">${k}</button>`).join('')}</div>
   <div class="eqw">${EQF.map((f,i)=>`<label><span>${S.eq.g[i]>0?'+':''}${S.eq.g[i]}</span><input type="range" min="-12" max="12" step="1" value="${S.eq.g[i]}" data-eqb="${i}" style="--p:100%" aria-label="${f} Hz"><span>${f>=1000?f/1000+'k':f}</span></label>`).join('')}</div></div></div>
  <h2>Appearance</h2><div class="set">
   <div class="sr col"><div>Wallpaper<small>Real anime scenery, refreshed weekly and cached for offline.</small></div>
    <div class="walls"><button class="wp${S.wall==='online'?' on':''}" data-wall="online"><img src="${Wall.cur&&S.wall==='online'?Wall.cur:Wall.thumb('moon')}" alt=""><span>Anime scenery</span></button>${Wall.has?`<button class="wp${S.wall==='custom'?' on':''}" data-wall="custom"><img src="${Wall.url}" alt=""><span>Your photo</span></button>`:''}<button class="wp add" data-c="wallpick"><div style="text-align:center">${ic('image')}<div>Upload photo</div></div></button></div>
    <div class="wstat" id="wstat">${esc(Wall.msg)}</div>
    <div class="chips2"><button data-c="wallnext">${Wall.busy?'Loading…':'Randomize'}</button><button data-c="wallrefresh">Refresh online images</button></div></div>
   <div class="sr col"><div>Auto-rotate<small>Change the wallpaper automatically while the app is open.</small></div><div class="chips2">${[[0,'Off'],[15,'15 min'],[60,'1 hour'],[360,'6 hours'],[1440,'Daily']].map(([m,l])=>`<button class="${S.wrot===m?'on':''}" data-wrot="${m}">${l}</button>`).join('')}</div></div>
   <div class="sr"><div>Save data<small>Load smaller wallpaper images on mobile connections.</small></div>${sw('wqs',S.wq==='save')}</div>
   <div class="sr col"><div style="display:flex;justify-content:space-between"><div>Darkness<small>Dims the wallpaper for readability.</small></div><b id="wdv">${S.wdim}%</b></div><input type="range" min="15" max="85" step="1" value="${S.wdim}" data-rng="wdim" style="--p:${(S.wdim-15)/70*100}%"></div>
   <div class="sr col"><div style="display:flex;justify-content:space-between"><div>Wallpaper blur<small>Soft focus behind the glass.</small></div><b id="wbv">${S.wblur}px</b></div><input type="range" min="0" max="16" step="1" value="${S.wblur}" data-rng="wblur" style="--p:${S.wblur/16*100}%"></div>
   <div class="sr"><div>Album art background<small>Uses the cover as a blurred backdrop on the expanded player.</small></div>${sw('ambient',S.ambient)}</div>
   <div class="sr"><div>Animated visuals<small>Twinkling stars and a spinning disc. Pauses when the screen is off.</small></div>${sw('anim',S.anim)}</div>
   <div class="sr"><div>Visualizer<small>Live spectrum on the Now Playing screen.</small></div>${sw('viz',S.viz)}</div></div>
  <h2>Library &amp; data</h2><div class="set">
   <div class="sr"><div>Add music<small>MP3 files only for now.</small></div><div class="ctl"><button class="btn sm" data-c="import">${ic('plus')}Add</button></div></div>
   <div class="sr col"><div>Spotify link reader<small>Optional override. Auralis already has a built-in reader; only change this to use your own.</small></div><input id="wproxy" class="sbox" style="width:100%;padding:10px 12px" inputmode="url" autocomplete="off" placeholder="https://your-worker.your-name.workers.dev" value="${esc(S.wproxy||'')}"></div>
   <div class="sr"><div>Import playlist<small>From a CSV (Exportify, TuneMyMusic) or an Auralis backup. Matches songs already in your library.</small></div><div class="ctl"><button class="btn ghost sm" data-c="spimport">Spotify link</button><button class="btn ghost sm" data-c="importcsv">${ic('upload')}CSV</button></div></div>
   <div class="sr"><div>Export playlists<small>Saves playlists and likes as a backup file.</small></div><div class="ctl"><button class="btn ghost sm" data-c="exportpl">${ic('install')}Export</button></div></div>
   <div class="sr"><div>Storage<small id="stor">Checking…</small></div></div>
   ${deferredInstall?`<div class="sr"><div>Install Auralis</div><div class="ctl"><button class="btn sm" data-c="install">${ic('install')}Install</button></div></div>`:''}
   <div class="sr"><div style="color:#ff6b8a">Delete all music &amp; playlists</div><div class="ctl"><button class="btn danger sm" data-c="wipe">Delete</button></div></div></div>
  <p class="a" style="text-align:center">Auralis · ${S.songs.size} songs · ${S.pl.length} playlists</p>`}

function render(){const m=$('#main'),top=m.scrollTop,fq=document.activeElement&&document.activeElement.id==='q',r=S.route;
  m.innerHTML=r.n==='home'?vHome():r.n==='library'?vLibrary(r.id||'playlists'):r.n==='playlists'?vPlaylists():r.n==='search'?vSearch():r.n==='stats'?vStats():r.n==='settings'?vSettings():r.n==='artist'?vArtist(r.id):vColl(coll(r));
  m.scrollTop=top;const sel=$('#sort');if(sel)sel.value=S.sort;
  const q0=$('#q');if(fq&&q0){q0.focus();q0.setSelectionRange(q0.value.length,q0.value.length)}
  const key=r.n==='library'?'library/'+(r.id||'playlists'):r.n==='pl'||r.n==='c'||r.n==='album'||r.n==='artist'||r.n==='genre'?'':r.n;
  $$('.nl[data-go]').forEach(b=>b.classList.toggle('on',b.dataset.go===key||(key==='library/playlists'&&b.dataset.go==='library/playlists')||(r.n==='library'&&b.dataset.go.startsWith('library'))));
  renderSide();markPlaying();
  if(r.n==='settings')updStorage()}
function renderSide(){const el=$('#liblist');if(!el)return;const favs=favIds().length,cur=S.route.n==='pl'?S.route.id:S.route.n==='c'&&S.route.id==='fav'?'fav':'';
  el.innerHTML=`<button class="li${cur==='fav'?' on':''}" data-go="c/fav"><div class="thw"><div class="th favth">${ic('heartf')}</div></div><div class="meta"><div class="t">Liked Songs</div><div class="a">${favs} songs</div></div></button>`+
  S.pl.map(p=>`<button class="li${cur===p.id?' on':''}" data-go="pl/${p.id}"><div class="thw">${plCv(p)}</div><div class="meta"><div class="t">${esc(p.name)}</div><div class="a">${p.ids.length} songs</div></div></button>`).join('')}
async function updStorage(){const e=$('#stor');if(!e)return;try{const s=await navigator.storage.estimate(),p=await navigator.storage.persisted();e.textContent=`${(s.usage/1048576).toFixed(0)} MB used${s.quota?' of '+(s.quota/1073741824).toFixed(1)+' GB':''} · ${p?'protected from auto-clear':'not protected yet'}`}catch(err){e.textContent='Unavailable'}}
function route(){const h=(location.hash||'#/home').slice(2).split('/'),n=h[0]||'home',id=h[1]?decodeURIComponent(h[1]):undefined;
  S.route=['home','search','stats','settings','playlists'].includes(n)?{n}:['library','pl','c','album','artist','genre'].includes(n)?{n,id}:{n:'home'};
  render();$('#main').scrollTop=0}
const go=p=>{if(location.hash==='#/'+p)route();else location.hash='#/'+p};

/* ---------- player UI ---------- */
function tick(){const a=D(),d=a.duration||0,t=a.currentTime||0,p=d?t/d:0,s=S.songs.get(S.cur);
  if(!S.drag)$$('.seek').forEach(r=>{r.value=Math.round(p*1000);r.style.setProperty('--p',p*100+'%')});
  $$('.tcur').forEach(e=>e.textContent=fmt(t));$$('.ttot').forEach(e=>e.textContent=fmt(d||(s&&s.dur)||0));
  const mp=$('.mprog i');if(mp)mp.style.width=p*100+'%';
  if(lyr.synced&&lyr.id===S.cur&&npVisible()&&S.tab==='lyrics')lyricTick(t)}
function ui(){const s=S.songs.get(S.cur),pl=!D().paused&&hasSrc(D());
  document.body.classList.toggle('has-song',!!s);document.body.classList.toggle('is-playing',pl);document.body.classList.toggle('vizon',S.viz);
  if(s){$$('.u-title').forEach(e=>e.textContent=s.title);$$('.u-artist').forEach(e=>{e.textContent=s.artist;e.classList.toggle('lnk',!s.noArtist)});
    $$('.u-thumb').forEach(e=>{if(e.dataset.sid!==s.id){e.dataset.sid=s.id;e.innerHTML=thumb(s)}});
    $$('.u-fav').forEach(b=>{b.innerHTML=ic(s.fav?'heartf':'heart');b.classList.toggle('on',!!s.fav)});
    $$('.u-src').forEach(e=>e.textContent=s.url?(s.src||'Internet Archive')+' \u00b7 streaming'+(s.license?' \u00b7 '+s.license:''):'On this device \u00b7 MP3'+(s.dl?' \u00b7 downloaded':''));
    const au=coverUrl(s);$('#np').style.setProperty('--art',au?`url(${au})`:'none')}
  $$('[data-c=play]').forEach(b=>b.innerHTML=ic(pl?'pause':'play'));
  $$('.u-shuffle').forEach(b=>b.classList.toggle('on',S.shuffle));
  $$('.u-repeat').forEach(b=>{b.classList.toggle('on',S.repeat>0);b.dataset.m=S.repeat;b.innerHTML=ic('repeat')});
  $$('.u-viz').forEach(b=>b.classList.toggle('on',S.viz));
  const sb=$('.u-sleep');sb.hidden=!S.sleep;sb.textContent=S.sleep?(S.sleep.eot?'1':Math.max(1,Math.round((S.sleep.end-Date.now())/60000))+'m'):'';
  const sp=$('.u-speed');sp.hidden=S.speed===1;sp.textContent=S.speed+'×';
  $$('.vol').forEach(v=>{v.value=Math.round(S.vol*100);v.style.setProperty('--p',S.vol*100+'%')});
  $('#qctx').textContent='Playing from '+(S.q.ctx||'Library');
  tick()}
function markPlaying(){$$('.row').forEach(r=>r.classList.toggle('playing',r.dataset.id===S.cur));$$('.opt[data-q]').forEach(r=>r.classList.toggle('playing',+r.dataset.q===S.q.pos))}
function parseLyrics(txt){const lines=[];let timed=0;
  for(const raw of String(txt||'').split(/\r?\n/)){const ts=[...raw.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)],text=raw.replace(/\[[^\]]*\]/g,'').trim();
    if(ts.length){timed++;ts.forEach(m=>lines.push({t:+m[1]*60+ +m[2],text}))}else if(!/^\[(ar|ti|al|by|offset|length):/i.test(raw.trim()))lines.push({t:null,text:raw.trim()})}
  const synced=timed>=2;if(synced)return{lines:lines.filter(l=>l.t!=null).sort((a,b)=>a.t-b.t),synced};return{lines:lines.map(l=>({t:null,text:l.text})),synced:false}}
function renderLyrics(){const el=$('#lyr'),s=S.songs.get(S.cur);if(!s){el.innerHTML='';return}
  if(!s.lyrics){lyr={id:s.id,lines:[],synced:false,idx:-1};el.className='lyr plain';el.innerHTML=`<div class="empty" style="margin-top:20px"><div class="big">${ic('lyrics')}</div><p>No lyrics for this song.</p>${s.url?'':`<button class="btn" data-c="editlyrics">${ic('plus')}Add lyrics</button>`}</div>`;return}
  const p=parseLyrics(s.lyrics);lyr={id:s.id,lines:p.lines,synced:p.synced,idx:-1};el.className='lyr'+(p.synced?'':' plain');
  el.innerHTML=p.lines.map((l,i)=>`<p data-i="${i}"${p.synced?` data-t="${l.t}"`:''}>${esc(l.text)||'&nbsp;'}</p>`).join('');if(p.synced)lyricTick(D().currentTime,true)}
function lyricTick(t,force){let i=-1;for(let k=0;k<lyr.lines.length;k++){if(lyr.lines[k].t<=t+.25)i=k;else break}
  if(i===lyr.idx&&!force)return;lyr.idx=i;const ps=$$('#lyr p');ps.forEach((p,k)=>{p.classList.toggle('on',k===i);p.classList.toggle('past',k<i)});
  const c=ps[i];if(c){const box=$('#lyr');box.scrollTo({top:c.offsetTop-box.clientHeight/2+c.clientHeight/2,behavior:force?'auto':'smooth'})}}
function renderQueue(){const q=S.q,cur=S.songs.get(S.cur),up=q.order.slice(q.pos+1,q.pos+81);
  $('#qlist').innerHTML=(cur?`<div class="qh">Now playing</div><div class="opt playing" data-q="${q.pos}" data-a="q:${q.pos}"><div class="thw">${thumb(cur)}</div><div class="meta"><div class="t">${esc(cur.title)}</div><div class="a">${esc(cur.artist)}</div></div></div>`:'')+
  `<div class="qh">Next up</div>`+(up.length?up.map((id,i)=>{const s=S.songs.get(id);return s?`<div class="opt" data-q="${q.pos+1+i}"><div class="thw" data-qp="${q.pos+1+i}">${thumb(s)}</div><div class="meta" data-qp="${q.pos+1+i}"><div class="t">${esc(s.title)}</div><div class="a">${esc(s.artist)}</div></div><button class="ib" data-qrm="${q.pos+1+i}" aria-label="Remove">${ic('x')}</button></div>`:''}).join(''):`<p class="hint">Nothing queued. Autoplay ${S.autoplay?'will pick similar songs':'is off'}.</p>`)}
function npChanged(){if(!npVisible()&&!document.hidden)return;if(S.tab==='queue')renderQueue();else if(S.tab==='lyrics')renderLyrics();else{const s=S.songs.get(S.cur);if(s&&lyr.id!==s.id)lyr.id=null}}
function setTab(t){S.tab=t;$$('.tabs button').forEach(b=>b.classList.toggle('on',b.dataset.tab===t));$$('.pane').forEach(p=>p.classList.toggle('on',p.dataset.pane===t));
  if(t==='queue')renderQueue();else if(t==='lyrics'){renderLyrics()}vizLoop()}
function openNP(tab){if(!S.cur)return;if(tab)setTab(tab);else if(wide()&&S.tab!=='play'){}
  if(wide()){if(tab)setTab(tab);return}
  if(!npOpen){npOpen=true;$('#np').classList.add('open');history.pushState({np:1},'')}npChanged();vizLoop()}
function hideNP(){npOpen=false;$('#np').classList.remove('open')}
function closeNP(){if(!npOpen)return;if(history.state&&history.state.np)history.back();else hideNP()}
function leaveNP(){if(npOpen){hideNP();if(history.state&&history.state.np)history.replaceState(null,'')}}

/* ---------- data ops ---------- */
async function toggleFav(id){const s=S.songs.get(id);if(!s)return;s.fav=!s.fav;await dbPut('songs',s);ui();const r=S.route;if(r.n==='c'&&r.id==='fav'){}render()}
async function newPlaylist(name,ids=[]){const p={id:uid(),name,desc:'',ids:[...ids],created:Date.now()};S.pl.push(p);await dbPut('playlists',p);renderSide();return p}
async function syncLocal(){const ids=[...S.songs.values()].filter(s=>!s.url).sort((a,b)=>(a.added||0)-(b.added||0)).map(s=>s.id);
  let p=S.pl.find(x=>x.local);if(!p){if(!ids.length)return;p=await newPlaylist('Local files',[]);p.local=true;p.desc='Your imported MP3 files';await dbPut('playlists',p)}
  if(!ids.length){S.pl=S.pl.filter(x=>x!==p);await dbDel('playlists',p.id);renderSide();if(S.route.n==='pl'&&S.route.id===p.id)go('library');return}
  const set=new Set(ids),keep=p.ids.filter(i=>set.has(i)),add=ids.filter(i=>!keep.includes(i)),n=[...keep,...add];
  if(n.length!==p.ids.length||n.some((x,i)=>x!==p.ids[i])){p.ids=n;await savePl(p)}}
async function savePl(p){await dbPut('playlists',p);renderSide()}
async function addToPl(pid,sid){const p=S.pl.find(x=>x.id===pid);if(!p)return;if(p.ids.includes(sid)){toast('Already in '+p.name);return}p.ids.push(sid);await savePl(p);toast('Added to '+p.name);render()}
async function deleteSong(id){
  await txDone(['songs','blobs'],t=>{t.objectStore('songs').delete(id);t.objectStore('blobs').delete(id)});
  for(const p of S.pl)if(p.ids.includes(id)){p.ids=p.ids.filter(x=>x!==id);await dbPut('playlists',p)}
  const u=covers.get(id);if(u){URL.revokeObjectURL(u);covers.delete(id)}
  S.songs.delete(id);dirtyLib();const q=S.q;q.base=q.base.filter(x=>x!==id);
  if(S.cur===id){const was=q.pos;playTok++;killFade();pauseAll();decks.forEach((_,i)=>clearDeck(i));q.order=q.order.filter(x=>x!==id);q.pos=Math.min(was,q.order.length-1);S.cur=q.order[q.pos]||null;if(!S.cur)q.pos=-1}
  else{q.order=q.order.filter(x=>x!==id);q.pos=q.order.indexOf(S.cur)}
  try{await syncLocal()}catch(e){}
  ui();render();savePrefs();npChanged();toast('Deleted')}
async function saveSong(s){dirtyLib();await dbPut('songs',s);if(S.cur===s.id){updateMeta(s);ui()}render()}

function songMenu(id,ctx){const s=S.songs.get(id);if(!s)return;const pid=ctx&&ctx.startsWith('pl:')?ctx.slice(3):null,p=pid&&S.pl.find(x=>x.id===pid);
  sheet(`<div class="sh-head"><div class="thw">${thumb(s)}</div><div><b>${esc(s.title)}</b><span>${esc(s.artist)}</span></div></div>
  <button data-a="next">${ic('playnext')}Play next</button><button data-a="queue">${ic('queue')}Add to queue</button><button data-a="addpl">${ic('plus')}Add to playlist</button>
  <button data-a="fav">${ic(s.fav?'heartf':'heart')}${s.fav?'Remove from Liked Songs':'Add to Liked Songs'}</button>
  ${s.noArtist?'':`<button data-a="artist">${ic('person')}Go to artist</button>`}${s.album?`<button data-a="album">${ic('album')}Go to album</button>`:''}
  ${s.url?'':`<button data-a="lyrics">${ic('lyrics')}${s.lyrics?'Edit lyrics':'Add lyrics'}</button>`}
  ${p?`<button data-a="up">${ic('up')}Move up</button><button data-a="down">${ic('down')}Move down</button><button data-a="rm">${ic('x')}Remove from this playlist</button>`:''}
  ${s.url?'':`<button data-a="edit">${ic('edit')}Edit info &amp; cover</button>`}<button class="danger" data-a="del">${ic('trash')}${s.url?'Remove from library':'Delete from library'}</button>`,async a=>{
    closeSheet();
    if(a==='next')enqueue(id,true);else if(a==='queue')enqueue(id,false);else if(a==='addpl')pickPlaylist(id);else if(a==='fav')toggleFav(id);
    else if(a==='artist'){leaveNP();go('artist/'+enc(mainArtist(s)))}
    else if(a==='album'){leaveNP();go('album/'+enc(s.album+'\u0001'+mainArtist(s)))}
    else if(a==='lyrics')editLyrics(id);
    else if(a==='rm'){if(p.local){toast('Local files can only be removed by deleting them');return}p.ids=p.ids.filter(x=>x!==id);await savePl(p);render()}
    else if(a==='up'||a==='down'){const i=p.ids.indexOf(id),j=a==='up'?i-1:i+1;if(j>=0&&j<p.ids.length){[p.ids[i],p.ids[j]]=[p.ids[j],p.ids[i]];await savePl(p);render()}}
    else if(a==='edit')editSong(id);
    else if(a==='del'&&await confirmBox('Delete song?',`"${s.title}" will be removed from this device.`,'Delete'))deleteSong(id)})}
async function editSong(id){const s=S.songs.get(id);if(!s||s.url){toast('Streamed songs can\u2019t be edited');return}
  sheet(`<h3>Edit info</h3><label class="fld">Title<input name="title" value="${esc(s.title)}"></label><label class="fld">Artist<input name="artist" value="${esc(s.noArtist?'':s.artist)}"></label><div class="row2"><label class="fld">Album<input name="album" value="${esc(s.album)}"></label><label class="fld">Genre<input name="genre" value="${esc(s.genre)}"></label></div><div class="row2"><label class="fld">Year<input name="year" value="${esc(s.year)}" inputmode="numeric"></label><label class="fld">Track #<input name="track" value="${s.track||''}" inputmode="numeric"></label></div>
  <div class="btns" style="justify-content:space-between"><div style="display:flex;gap:8px"><button class="btn ghost sm" data-a="cover">${ic('image')}Change cover</button>${s.cover?`<button class="btn ghost sm" data-a="nocover">Remove cover</button>`:''}</div><div style="display:flex;gap:8px"><button class="btn ghost" data-a="cancel">Cancel</button><button class="btn" data-a="ok">Save</button></div></div>`,async a=>{
    if(a==='cover'){imgTarget=id;closeSheet();$('#img').click();return}
    if(a==='nocover'){closeSheet();s.cover=null;const u=covers.get(id);if(u){URL.revokeObjectURL(u);covers.delete(id)}tints.delete(id);$$('.u-thumb').forEach(e=>delete e.dataset.sid);return saveSong(s)}
    if(a!=='ok'){closeSheet();return}
    const v=n=>$(`#sheet [name=${n}]`).value.trim();closeSheet();s.title=v('title')||s.title;{const av=v('artist');s.artist=av||(s.url?'Internet Archive':'Imported MP3');s.noArtist=!av}s.album=v('album');s.genre=v('genre');s.year=v('year').slice(0,4);s.track=parseInt(v('track'))||0;saveSong(s)})}
let imgTarget=null;
$('#img').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';const s=S.songs.get(imgTarget);if(!f||!s)return;
  s.cover=await shrinkImage(f);const u=covers.get(s.id);if(u){URL.revokeObjectURL(u);covers.delete(s.id)}tints.delete(s.id);$$('.u-thumb').forEach(x=>delete x.dataset.sid);await saveSong(s);applyAmbient(s);toast('Cover updated')});
async function editLyrics(id){const s=S.songs.get(id);if(!s||s.url){toast('Streamed songs can\u2019t be edited');return}
  sheet(`<h3>Lyrics</h3><p>Paste plain lyrics, or synced lyrics in LRC format like <b>[01:23.45] line</b>.</p><textarea class="ta" id="lyt" placeholder="Paste lyrics here">${esc(s.lyrics)}</textarea><div class="btns" style="justify-content:space-between"><button class="btn ghost sm" data-a="file">${ic('upload')}Load .lrc / .txt</button><div style="display:flex;gap:8px"><button class="btn ghost" data-a="cancel">Cancel</button><button class="btn" data-a="ok">Save</button></div></div>`,async a=>{
    if(a==='file'){lrcTarget=id;$('#lrc').click();return}
    closeSheet();if(a==='ok'){s.lyrics=$('#lyt').value.trim();await saveSong(s);lyr.id=null;npChanged()}})}
let lrcTarget=null;
$('#lrc').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const t=await f.text();const ta=$('#lyt');if(ta)ta.value=t.trim()});
function pickPlaylist(sid){
  sheet(`<h3>Add to playlist</h3><button data-a="new">${ic('plus')}New playlist</button>${S.pl.filter(p=>!p.local).map(p=>`<button data-a="p:${p.id}">${ic('queue')}<span>${esc(p.name)}<small>${p.ids.length} song${p.ids.length===1?'':'s'}</small></span></button>`).join('')}`,async a=>{
    closeSheet();
    if(a==='new'){const r=await form('New playlist',[{k:'name',label:'Name',value:''}],'Create');if(r&&r.name){const p=await newPlaylist(r.name,[sid]);toast('Added to '+p.name);render()}}
    else if(a.startsWith('p:'))addToPl(a.slice(2),sid)})}
function pickSongs(pid){const p=S.pl.find(x=>x.id===pid);if(!p||p.local)return;if(!S.songs.size){toast('Add music to your library first');return}
  const sel=new Set();let q='';
  const draw=()=>{const w=$('#pickList'),top=w.scrollTop,list=sorted([...S.songs.values()].filter(s=>!q||(s.title+' '+s.artist+' '+s.album).toLowerCase().includes(q)),'title');
    w.innerHTML=list.map(s=>{const inn=p.ids.includes(s.id),on=sel.has(s.id);return `<div class="opt pick${on?' sel':''}${inn?' in':''}" data-a="t:${s.id}"><div class="thw">${thumb(s)}</div><div class="meta"><div class="t">${esc(s.title)}</div><div class="a">${esc(s.artist)}${inn?' · already added':''}</div></div><i class="chk">${inn||on?ic('check'):''}</i></div>`}).join('')||'<p>No matches.</p>';
    w.scrollTop=top;const b=$('#pickGo');b.textContent=sel.size?`Add ${sel.size} song${sel.size===1?'':'s'}`:'Select songs';b.disabled=!sel.size};
  sheet(`<h3>Add songs to ${esc(p.name)}</h3><div class="sbox sm">${ic('search')}<input id="pq" type="search" placeholder="Search your library" autocomplete="off"></div><div id="pickList" class="pickwrap"></div><div class="btns"><button class="btn ghost" data-a="cancel">Cancel</button><button class="btn" id="pickGo" data-a="go" disabled>Select songs</button></div>`,async a=>{
    if(a.startsWith('t:')){const id=a.slice(2);if(p.ids.includes(id))return;sel.has(id)?sel.delete(id):sel.add(id);draw()}
    else if(a==='go'){closeSheet();p.ids.push(...sel);await savePl(p);toast(`Added ${sel.size} song${sel.size===1?'':'s'}`);render()}else closeSheet()});
  $('#pq').oninput=e=>{q=e.target.value.trim().toLowerCase();draw()};draw()}
async function createPlaylistFlow(){const r=await form('New playlist',[{k:'name',label:'Name',value:''}],'Create');if(!r||!r.name)return;const p=await newPlaylist(r.name);go('pl/'+p.id);setTimeout(()=>pickSongs(p.id),250)}
function plMenu(){const p=S.pl.find(x=>x.id===S.route.id);if(!p||p.local)return;
  sheet(`<h3>${esc(p.name)}</h3><button data-a="add">${ic('plus')}Add songs</button><button data-a="ren">${ic('edit')}Rename</button><button data-a="desc">${ic('lyrics')}Edit description</button><button data-a="sort">${ic('list')}Sort songs</button><button class="danger" data-a="del">${ic('trash')}Delete playlist</button>`,async a=>{
    closeSheet();
    if(a==='add')pickSongs(p.id);
    else if(a==='ren'){const r=await form('Rename playlist',[{k:'name',label:'Name',value:p.name}]);if(r&&r.name){p.name=r.name;await savePl(p);render()}}
    else if(a==='desc'){const r=await form('Description',[{k:'desc',label:'Description',value:p.desc||''}]);if(r){p.desc=r.desc;await savePl(p);render()}}
    else if(a==='sort')optSheet('Sort by',[['title','Title'],['artist','Artist'],['recent','Date added (newest)'],['plays','Most played']],'',async k=>{const ss=sorted(p.ids.map(i=>S.songs.get(i)).filter(Boolean),k);p.ids=ss.map(s=>s.id);await savePl(p);render()});
    else if(a==='del'&&p.local&&p.ids.length){toast('Delete all the local files first to remove this playlist')}
    else if(a==='del'&&await confirmBox('Delete playlist?',`"${p.name}" will be deleted. Your songs stay in the library.`,'Delete')){await dbDel('playlists',p.id);S.pl=S.pl.filter(x=>x.id!==p.id);renderSide();go('library/playlists')}})}

/* ---------- import playlists (CSV / JSON) ---------- */
function parseCSV(t){const rows=[];let r=[],f='',q=false;t=t.replace(/^﻿/,'');
  for(let i=0;i<t.length;i++){const c=t[i];if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++}else q=false}else f+=c}else if(c==='"')q=true;else if(c===','){r.push(f);f=''}else if(c==='\n'||c==='\r'){if(c==='\r'&&t[i+1]==='\n')i++;r.push(f);f='';if(r.some(x=>x))rows.push(r);r=[]}else f+=c}
  if(f||r.length){r.push(f);rows.push(r)}return rows}
function matchSong(title,artist,key){const all=[...S.songs.values()];if(key){const k=all.find(s=>s.key===key);if(k)return k}
  const nt=norm(title),na=norm(artist);if(!nt)return null;
  const byT=all.filter(s=>norm(s.title)===nt);if(!byT.length)return null;
  if(na){const x=byT.find(s=>{const sa=norm(s.artist);return sa&&(sa.includes(na)||na.includes(sa)||norm(mainArtist(s))===norm(String(artist).split(SEP)[0]))});if(x)return x}
  return byT.length===1?byT[0]:null}
async function importPlaylistFile(f){const txt=await f.text();let lists=[];
  if(/\.json$/i.test(f.name)){try{const j=JSON.parse(txt);if(j.likes){let n=0;for(const k of j.likes){const s=[...S.songs.values()].find(x=>x.key===k);if(s&&!s.fav){s.fav=true;await dbPut('songs',s);n++}}if(n)toast(`Restored ${n} likes`)}
      lists=(j.playlists||[]).map(p=>({name:p.name,desc:p.desc||'',tracks:(p.tracks||[]).map(t=>({t:t.t,a:t.a,k:t.k}))}))}catch(e){toast('That backup file is not valid');return}}
  else{const rows=parseCSV(txt);if(rows.length<2){toast('That CSV looks empty');return}
    const hd=rows[0].map(x=>x.toLowerCase().trim()),ti=hd.findIndex(x=>/^(track name|track|title|name|song)$/.test(x)),ai=hd.findIndex(x=>/^(artist name\(s\)|artist name|artists?|artist\(s\))$/.test(x));
    if(ti<0){toast('Could not find a track name column');return}
    lists=[{name:f.name.replace(/\.[^.]+$/,'').replace(/_/g,' '),desc:'Imported playlist',tracks:rows.slice(1).map(r=>({t:r[ti],a:ai>=0?r[ai]:''})).filter(t=>t.t)}]}
  if(!lists.length){toast('No playlists found in that file');return}
  const res=lists.map(l=>{const hit=[],miss=[];for(const t of l.tracks){const s=matchSong(t.t,t.a,t.k);if(s&&!hit.includes(s.id))hit.push(s.id);else if(!s)miss.push(`${t.t}${t.a?' — '+t.a:''}`)}return{...l,hit,miss}});
  sheet(`<h3>Import ${res.length===1?'playlist':res.length+' playlists'}</h3>`+res.map((r,i)=>`<div class="kv"><span>${esc(r.name)}</span><b>${r.hit.length} of ${r.tracks.length} found</b></div>${r.miss.length?`<div class="misslist"><b>Not in your library (${r.miss.length}):</b><br>${r.miss.slice(0,200).map(esc).join('<br>')}</div>`:''}`).join('')+`<p style="margin-top:12px">Matched songs are added to new playlists. Add the missing MP3s later and import again.</p><div class="btns"><button class="btn ghost" data-a="no">Cancel</button><button class="btn" data-a="yes">Create</button></div>`,async a=>{
    closeSheet();if(a!=='yes')return;let last;for(const r of res){if(!r.hit.length)continue;last=await newPlaylist(r.name||'Imported',r.hit);if(r.desc){last.desc=r.desc;await savePl(last)}}
    if(last){toast('Playlist created');go('pl/'+last.id)}else toast('No songs matched')})}
async function exportPlaylists(){const ks=id=>S.songs.get(id),out={v:1,app:'Auralis',likes:[...S.songs.values()].filter(s=>s.fav).map(s=>s.key),
  playlists:S.pl.filter(p=>!p.local).map(p=>({name:p.name,desc:p.desc||'',tracks:p.ids.map(ks).filter(Boolean).map(s=>({t:s.title,a:s.artist,k:s.key}))}))};
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(out,null,1)],{type:'application/json'}));a.download='auralis-backup.json';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500);toast('Backup saved')}

/* ---------- events ---------- */
function listIds(el){return $$('.row',el.closest('.list')).map(r=>r.dataset.id)}
let deferredInstall=null;
document.addEventListener('click',async e=>{
  const act=e.target.closest('[data-act]');
  if(act){const r=act.closest('.row');if(r){e.stopPropagation();if(act.dataset.act==='fav')toggleFav(r.dataset.id);else songMenu(r.dataset.id,r.closest('.list').dataset.pl||'')}return}
  const qrm=e.target.closest('[data-qrm]');if(qrm){removeFromQueue(+qrm.dataset.qrm);return}
  const qp=e.target.closest('[data-qp]');if(qp){playAt(+qp.dataset.qp);return}
  const qa=e.target.closest('#qlist [data-a]');if(qa){playAt(+qa.dataset.a.slice(2));return}
  const tab=e.target.closest('[data-tab]');if(tab){setTab(tab.dataset.tab);return}
  const c=e.target.closest('[data-c]');if(c){e.stopPropagation();ctl(c.dataset.c,c);return}
  const tg=e.target.closest('[data-tog]');if(tg){toggleSet(tg);return}
  const eqp=e.target.closest('[data-eqp]');if(eqp){S.eq={preset:eqp.dataset.eqp,g:[...EQP[eqp.dataset.eqp]]};if(!S.eqOn){S.eqOn=true}useGraph();savePrefs();render();return}
  const wp=e.target.closest('[data-wall]');if(wp){S.wall=wp.dataset.wall;Wall.render();savePrefs();$$('[data-wall]').forEach(b=>b.classList.toggle('on',b===wp));return}
  const sm=e.target.closest('[data-smode]');if(sm){S.smode=sm.dataset.smode;render();const f=srcMod();if(f&&f.state.q!==S.query)f.input(S.query);return}
  const jmB=e.target.closest('[data-jm]');if(jmB&&typeof JM!=='undefined'){JM.click(jmB.dataset.jm);return}
  const auB=e.target.closest('[data-au]');if(auB&&typeof AU!=='undefined'){AU.click(auB.dataset.au);return}
  const iaB=e.target.closest('[data-ia]');if(iaB&&typeof IA!=='undefined'){IA.click(iaB.dataset.ia);return}
  const wr=e.target.closest('[data-wrot]');if(wr){S.wrot=+wr.dataset.wrot;$$('[data-wrot]').forEach(b=>b.classList.toggle('on',b===wr));Wall.startRot();savePrefs();return}
  const sf=e.target.closest('[data-sf]');if(sf){S.sf=sf.dataset.sf;$('#results').innerHTML=results();return}
  const rs=e.target.closest('[data-rs]');if(rs){S.query=rs.dataset.rs;$('#q').value=S.query;$('#results').innerHTML=results();return}
  const g=e.target.closest('[data-go]');if(g){if(g.closest('.row,.card,.li,.gtile')&&S.route.n==='search'&&S.query.trim())addRecent(S.query.trim());go(g.dataset.go);return}
  const sc=e.target.closest('[data-song]');if(sc){const hs=sc.closest('.hs');startQueue($$('[data-song]',hs).map(x=>x.dataset.song),sc.dataset.song,hs.previousElementSibling?.querySelector('h2')?.textContent||'Library');return}
  const r=e.target.closest('.row');if(r){const l=r.closest('.list');if(S.route.n==='search'&&S.query.trim())addRecent(S.query.trim());startQueue(listIds(r),r.dataset.id,l.dataset.ctx)}
});
function addRecent(q){const a=lsGet('auralis-rs',[]).filter(x=>x!==q);a.unshift(q);lsSet('auralis-rs',a.slice(0,8))}
function toggleSet(el){const k=el.dataset.tog;if(k==='wqs'){S.wq=S.wq==='save'?'full':'save';el.classList.toggle('on',S.wq==='save');savePrefs();return}S[k]=!S[k];el.classList.toggle('on',S[k]);el.setAttribute('aria-checked',S[k]);
  if(k==='eqOn'||k==='norm'||k==='viz'){useGraph();if(k==='viz'){ui();vizLoop()}}
  if(k==='ambient')applyTheme();
  if(k==='anim')applyTheme();
  savePrefs()}
async function ctl(c,el){
  const co=S.route.n==='pl'||S.route.n==='c'||S.route.n==='album'||S.route.n==='genre'?coll(S.route):null;
  switch(c){
    case'open':openNP();break;case'close':closeNP();break;case'back':history.length>1?history.back():go('home');break;
    case'play':toggle();break;case'next':next();break;case'prev':prev();break;
    case'shuffle':toggleShuffle();break;case'repeat':cycleRepeat();break;
    case'fav':toggleFav(S.cur);break;
    case'lyricsbtn':openNP('lyrics');break;case'queuebtn':openNP('queue');break;
    case'clearq':clearQueue();break;
    case'toartist':{const s=S.songs.get(S.cur);if(s&&!s.noArtist){leaveNP();go('artist/'+enc(mainArtist(s)))}break}
    case'npmenu':{const s=S.songs.get(S.cur);if(s)songMenu(s.id,'');break}
    case'viz':{S.viz=!S.viz;useGraph();ui();vizLoop();savePrefs();break}
    case'eq':leaveNP();go('settings');setTimeout(()=>{const e=$('#eqh');e&&e.scrollIntoView({behavior:'smooth'})},120);break;
    case'speed':optSheet('Playback speed',[0.5,0.75,1,1.25,1.5,1.75,2].map(v=>[v,v===1?'Normal (1×)':v+'×']),S.speed,v=>{setSpeed(+v);if(S.route.n==='settings')render()});break;
    case'sleep':optSheet('Sleep timer',[['0','Off'],['15','15 minutes'],['30','30 minutes'],['45','45 minutes'],['60','1 hour'],['90','1.5 hours'],['eot','End of this song']],S.sleep?(S.sleep.eot?'eot':''):'0',v=>{setSleep(v==='eot'?'eot':+v);if(S.route.n==='settings')render()});break;
    case'dl':{const s=S.songs.get(S.cur);if(!s)break;if(s.url){window.open(s.page||s.url,'_blank','noopener');toast('Opened the source page');break}const r=await dbGet('blobs',s.id);if(!r||!r.blob){toast('File not found');break}const a=document.createElement('a'),u=URL.createObjectURL(r.blob);a.href=u;a.download=(s.artist?s.artist+' - ':'')+s.title+'.mp3';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4e3);if(!s.dl){s.dl=true;await dbPut('songs',s)}toast('Saved to your downloads');break}
    case'wallnext':S.wall='online';Wall.render();Wall.next({force:1});break;
    case'wallrefresh':S.wall='online';Wall.refresh();break;
    case'wallpick':$('#wallf').click();break;
    case'import':$('#file').click();break;case'importcsv':$('#csv').click();break;case'exportpl':exportPlaylists();break;
    case'install':if(deferredInstall){deferredInstall.prompt();deferredInstall=null;render()}break;
    case'create':sheet(`<h3>Create</h3><button data-a="pl">${ic('queue')}New playlist</button><button data-a="mp3">${ic('plus')}Add MP3 files</button><button data-a="sp">${ic('upload')}Import Spotify playlist</button><button data-a="csv">${ic('upload')}Import playlist (CSV / backup)</button>`,a=>{closeSheet();if(a==='sp'){SP.open();return}if(a==='pl')createPlaylistFlow();else if(a==='mp3')$('#file').click();else $('#csv').click()});break;
    case'spimport':SP.open();break;
    case'newpl':createPlaylistFlow();break;
    case'viewtog':S.view=S.view==='grid'?'list':'grid';savePrefs();render();break;
    case'shuffleall':shuffleStart([...S.songs.keys()],'Library');break;
    case'cplay':if(co&&co.ids.length){S.shuffle=false;startQueue(co.ids,co.ids[0],co.name)}break;
    case'cshuffle':if(co&&co.ids.length)shuffleStart(co.ids,co.name);break;
    case'aplay':{const a=lib().artists.get(el.dataset.n);if(a){S.shuffle=false;startQueue(sorted(a.ids.map(i=>S.songs.get(i)),'title').map(s=>s.id),null,a.name)}break}
    case'ashuffle':{const a=lib().artists.get(el.dataset.n);if(a)shuffleStart(a.ids,a.name);break}
    case'pladd':if(co&&co.pl)pickSongs(co.pl.id);break;
    case'plmenu':plMenu();break;
    case'editlyrics':editLyrics(S.cur);break;
    case'clearrs':lsSet('auralis-rs',[]);$('#results').innerHTML=results();break;
    case'wipe':if(await confirmBox('Delete everything?','All imported music, playlists and stats will be removed from this device.','Delete all')){
      decks.forEach((_,i)=>clearDeck(i));await txDone(['songs','blobs','playlists','meta'],t=>['songs','blobs','playlists','meta'].forEach(n=>t.objectStore(n).clear()));location.reload()}break;
  }}
document.addEventListener('input',e=>{const t=e.target;
  if(t.id==='wproxy'){S.wproxy=t.value.trim().replace(/\/+$/,'');savePrefs();return}if(t.id==='q'){S.query=t.value;{const m=srcMod();if(m)m.input(t.value);else $('#results').innerHTML=results()}}
  else if(t.id==='pq'){}
  else if(t.classList.contains('seek')){const d=D().duration;if(d)D().currentTime=t.value/1000*d;$$('.seek').forEach(r=>{r.value=t.value;r.style.setProperty('--p',t.value/10+'%')})}
  else if(t.classList.contains('vol')){S.vol=t.value/100;if(!xfading)applyVol(D());$$('.vol').forEach(v=>{v.value=t.value;v.style.setProperty('--p',t.value+'%')});savePrefs()}
  else if(t.dataset.rng==='xf'){S.xf=+t.value;t.style.setProperty('--p',t.value/12*100+'%');$('#xfv').textContent=S.xf?S.xf+' s':'Off';savePrefs()}
  else if(t.dataset.rng==='wdim'){S.wdim=+t.value;t.style.setProperty('--p',(t.value-15)/70*100+'%');$('#wdv').textContent=S.wdim+'%';Wall.vars();savePrefs()}
  else if(t.dataset.rng==='wblur'){S.wblur=+t.value;t.style.setProperty('--p',t.value/16*100+'%');$('#wbv').textContent=S.wblur+'px';Wall.vars();savePrefs()}
  else if(t.dataset.eqb!=null){const i=+t.dataset.eqb;S.eq.g[i]=+t.value;S.eq.preset='Custom';t.previousElementSibling.textContent=(t.value>0?'+':'')+t.value;if(!S.eqOn){S.eqOn=true;const sw=$('[data-tog=eqOn]');sw&&sw.classList.add('on')}useGraph();$$('[data-eqp]').forEach(b=>b.classList.remove('on'));savePrefs()}});
document.addEventListener('change',e=>{if(e.target.id==='sort'){S.sort=e.target.value;savePrefs();render()}});
document.addEventListener('pointerdown',e=>{if(e.target.classList&&e.target.classList.contains('seek'))S.drag=true});
document.addEventListener('pointerup',()=>{S.drag=false});
$('#file').addEventListener('change',e=>{const f=e.target.files;if(f&&f.length)importFiles(f);e.target.value=''});
$('#csv').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(f)importPlaylistFile(f)});
document.addEventListener('wallstatus',()=>{const e=$('#wstat');if(e)e.textContent=Wall.msg;const b=$('[data-c=wallnext]');if(b)b.textContent=Wall.busy?'Loading…':'Randomize'});
$('#wallf').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const b=await shrinkImage(f,1920);await dbPut('meta',{k:'wallpaper',blob:b});Wall.setCustom(b);S.wall='custom';Wall.render();savePrefs();if(S.route.n==='settings')render();toast('Wallpaper updated')});
$('#lyr').addEventListener('click',e=>{const p=e.target.closest('p[data-t]');if(p){D().currentTime=+p.dataset.t}});
document.addEventListener('keydown',e=>{const tag=(e.target.tagName||'').toLowerCase();if((tag==='input'&&e.target.type!=='range')||tag==='textarea'||e.ctrlKey||e.metaKey)return;
  if(e.code==='Space'){e.preventDefault();toggle()}
  else if(e.shiftKey&&e.code==='ArrowRight')next();else if(e.shiftKey&&e.code==='ArrowLeft')prev();
  else if(e.code==='ArrowRight'&&tag!=='input'){D().currentTime+=5}else if(e.code==='ArrowLeft'&&tag!=='input'){D().currentTime-=5}
  else if(e.code==='ArrowUp'){e.preventDefault();S.vol=Math.min(1,S.vol+.05);applyVol(D());ui();savePrefs()}else if(e.code==='ArrowDown'){e.preventDefault();S.vol=Math.max(0,S.vol-.05);applyVol(D());ui();savePrefs()}
  else if(e.key==='s'||e.key==='S')toggleShuffle();else if(e.key==='r'||e.key==='R')cycleRepeat();else if(e.key==='l'||e.key==='L')toggleFav(S.cur);
  else if(e.key==='/'){e.preventDefault();go('search');setTimeout(()=>{const q=$('#q');q&&q.focus()},60)}});
let dragN=0;
window.addEventListener('dragenter',e=>{e.preventDefault();dragN++;$('#drop').classList.add('on')});
window.addEventListener('dragleave',()=>{if(--dragN<=0){dragN=0;$('#drop').classList.remove('on')}});
window.addEventListener('dragover',e=>e.preventDefault());
window.addEventListener('drop',e=>{e.preventDefault();dragN=0;$('#drop').classList.remove('on');if(e.dataTransfer.files.length)importFiles(e.dataTransfer.files)});
window.addEventListener('hashchange',route);
window.addEventListener('popstate',()=>{if(npOpen)hideNP()});
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstall=e;if(S.route.n==='settings')render()});
window.addEventListener('appinstalled',()=>{deferredInstall=null;toast('Auralis installed')});
setInterval(()=>{if(S.sleep&&!S.sleep.eot)ui()},30000);

/* ---------- init ---------- */
(async()=>{
  $$('[data-ic]').forEach(b=>{b.innerHTML=ic(b.dataset.ic)+(b.dataset.l?`<span>${b.dataset.l}</span>`:'')});
  try{
    db=await openDB();
    const [songs,pls,pref,wp]=await Promise.all([dbAll('songs'),dbAll('playlists'),dbGet('meta','prefs'),dbGet('meta','wallpaper')]);
    if(wp&&wp.blob)Wall.setCustom(wp.blob);
    songs.forEach(s=>S.songs.set(s.id,{...SONG_DEFAULTS,...s}));S.pl=pls.sort((a,b)=>a.created-b.created).map(p=>({desc:'',...p}));
    if(pref){PREF_KEYS.forEach(k=>{if(pref[k]!==undefined)S[k]=pref[k]});if(!S.eq||!Array.isArray(S.eq.g))S.eq={preset:'Flat',g:Array(10).fill(0)};
      const q=pref.q;if(q&&q.order&&q.order.length&&q.order.every(i=>S.songs.has(i))&&(q.base||[]).every(i=>S.songs.has(i))){S.q=q;S.cur=q.order[q.pos]||null;if(S.cur)S.resume={id:S.cur,t:pref.t||0};else S.q.pos=-1}}
  }catch(e){toast('Storage unavailable in this browser mode')}
  try{for(const s of S.songs.values()){if(!s.noArtist&&(!s.artist||/^unknown artist$/i.test(s.artist))){s.artist=s.url?'Internet Archive':'Imported MP3';s.noArtist=true;await dbPut('songs',s)}}dirtyLib()}catch(e){}
  S.smode='au';try{await syncLocal()}catch(e){}try{if(typeof SP!=='undefined')setTimeout(()=>SP.boot(),400)}catch(e){}
  if(!S.wmig2){S.wmig2=1;S.wblur=0;S.wdim=20}if(!S.wmig){S.wmig=1;if(S.wall!=='custom')S.wall='online'}if(S.wall==='custom'&&!Wall.has)S.wall='online';if(!['online','moon','mountains','city','clouds','custom'].includes(S.wall))S.wall='online';if(!Array.isArray(S.wcats)||!S.wcats.length)S.wcats=['city'];
  applyVol(D());decks.forEach(prepDeck);FX.size();Wall.render();applyTheme();
  route();ui();if(S.cur){const s=S.songs.get(S.cur);updateMeta(s);applyAmbient(s)}
  if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
