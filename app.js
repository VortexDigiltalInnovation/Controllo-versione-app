
if('serviceWorker' in navigator){navigator.serviceWorker.register('./sw.js').then(r=>r.update());}
const APP_VERSION='26.0.0';
const $=id=>document.getElementById(id);
$('appVer').textContent='v'+APP_VERSION.replace(/\.0$/,'');
document.title='PWA Control Center v'+APP_VERSION;
const userEl=$('userInput'),typeEl=$('accountType'),tokenEl=$('tokenInput'),gridEl=$('grid'),alertEl=$('alertBox'),statsEl=$('statsLabel'),onlyPagesEl=$('onlyPages'),onlyProbEl=$('onlyProblems'),sortEl=$('sortSel'),searchEl=$('searchInput');
userEl.value=localStorage.getItem('pwa_gh_user')||'';
tokenEl.value=sessionStorage.getItem('pwa_gh_token')||'';
typeEl.value=localStorage.getItem('pwa_gh_type')||'auto';
let isLoading=false,DATA=[],LAST_AT=null,STALE=false,RATE=null;
const CACHE_KEY='pwa_cache_v26',SEEN_KEY='pwa_seen_v26';
function saveAndReload(){localStorage.setItem('pwa_gh_user',userEl.value.trim());localStorage.setItem('pwa_gh_type',typeEl.value);if(tokenEl.value.trim())sessionStorage.setItem('pwa_gh_token',tokenEl.value.trim());loadAll();}
function clearToken(){sessionStorage.removeItem('pwa_gh_token');tokenEl.value='';loadAll();}
async function hardReset(){
try{const regs=await navigator.serviceWorker.getRegistrations();for(const r of regs)await r.unregister();const keys=await caches.keys();for(const k of keys)await caches.delete(k);}catch{}
localStorage.removeItem(CACHE_KEY);location.reload();}
function headers(raw=false){const h={Accept:'application/vnd.github+json'};const t=tokenEl.value.trim();if(t)h.Authorization=`Bearer ${t}`;if(raw)h.Accept='application/vnd.github.raw+json';return h;}
async function api(url){const res=await fetch(url,{headers:headers(),cache:'no-store'});trackRate(res);if(res.status===403||res.status===429){const reset=res.headers.get('x-ratelimit-reset');throw new Error(reset?`Rate limit GitHub. Riprova alle ${new Date(reset*1000).toLocaleTimeString('it-IT')}`:'Rate limit GitHub o permessi token insufficienti.');}if(!res.ok){let m=`HTTP ${res.status}`;try{const j=await res.json();if(j.message)m+=`: ${j.message}`}catch{};throw new Error(m);}return res.json();}
async function raw(url){try{const r=await fetch(url,{headers:headers(true),cache:'no-store'});trackRate(r);return r.ok?await r.text():null;}catch{return null;}}
async function live(url){try{const s=url.includes('?')?'&':'?';const r=await fetch(`${url}${s}nocache=${Date.now()}`,{cache:'no-store'});return r.ok?await r.text():null;}catch{return null;}}
function trackRate(res){
const rem=res.headers.get('x-ratelimit-remaining'),lim=res.headers.get('x-ratelimit-limit'),rst=res.headers.get('x-ratelimit-reset');
if(rem===null)return;
RATE={rem:+rem,lim:+lim,reset:rst?+rst*1000:null};
const el=$('rateInfo');if(!el)return;
el.textContent=`API ${rem}/${lim}`;
el.style.color=RATE.rem<100?'#f87171':RATE.rem<500?'#fbbf24':'#94a3b8';
el.title=RATE.reset?`Si azzera alle ${new Date(RATE.reset).toLocaleTimeString('it-IT')}`:'';}
function setBar(){
const bar=$('offlineBar');if(!bar)return;
const off=!navigator.onLine;
if((off||STALE)&&LAST_AT){bar.style.display='block';bar.textContent=`📴 ${off?'Sei offline':'GitHub non raggiungibile'}: mostro i dati salvati il ${new Date(LAST_AT).toLocaleString('it-IT',{dateStyle:'short',timeStyle:'short'})}.`;}
else if(off){bar.style.display='block';bar.textContent='📴 Sei offline e non ci sono dati salvati.';}
else bar.style.display='none';}
window.addEventListener('offline',setBar);
window.addEventListener('online',()=>{STALE=false;setBar();if(userEl.value.trim())loadAll();});
async function detectLive(base,logs){
const out={version:null,source:null,health:{manifest:false,sw:false,reachable:false}};
const files=['index.html','sw.js','check.js','version.json','manifest.webmanifest','manifest.json','app.js','config.js'];
for(const f of files){
const t=await live(base+f);
if(!t)continue;
out.health.reachable=true;
if(f==='manifest.json'||f==='manifest.webmanifest'){out.manifestText=t;out.manifestFile=f;}
if(f==='index.html')out.htmlText=t;
if(f==='manifest.json'||f==='manifest.webmanifest')out.health.manifest=true;
if(f==='sw.js')out.health.sw=true;
logs.push(`[LIVE] Letto ${f}`);
if(!out.version){const v=parseBy(f,t);if(v){out.version=v;out.source=`live/${f}`;logs.push(`[LIVE] Versione ${v} da ${f}`);}}
}
if(!out.health.reachable){const t=await live(base);if(t)out.health.reachable=true;}
return out;}

async function detectRepo(owner,repo,defaultBranch,logs){
const branches=[...new Set([defaultBranch,'main','master','gh-pages'].filter(Boolean))];
for(const branch of branches){
try{
const tree=await api(`https://api.github.com/repos/${owner}/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`);
const files=(tree.tree||[]).filter(x=>x.type==='blob'&&/\.(html|js|json|webmanifest)$/i.test(x.path));
logs.push(`[REPO:${branch}] Tree: ${files.length} file di codice`);
const prio=p=>{const n=p.toLowerCase();let s=0;if(/(^|\/)index\.html$/.test(n))s+=100;if(/(^|\/)(sw|check|version|config|app|core|shell|main)\.js$/.test(n))s+=80;if(/version/i.test(n))s+=60;if(n.split('/').length<=3)s+=20;if(/vendor|node_modules|dist|assets|icons/i.test(n))s-=30;return s;};
const cand=files.map(f=>({path:f.path,s:prio(f.path)})).sort((a,b)=>b.s-a.s).slice(0,14);
for(const it of cand){
const t=await raw(`https://api.github.com/repos/${owner}/${repo}/contents/${encodeURIComponent(it.path).replace(/%2F/g,'/')}?ref=${branch}`);
const v=parseBy(it.path,t);
if(v){logs.push(`[REPO:${branch}] Versione ${v} in ${it.path}`);return{version:v,source:it.path};}}
const named=files.find(f=>fromName(f.path));
if(named){const v=fromName(named.path);return{version:v,source:named.path};}
return null;
}catch(e){logs.push(`[REPO:${branch}] ${e.message}`);}}
return null;}

async function detectCfg(owner,repo,branch,base,cfg,logs){
const file=cfg.file.replace(/^\/+/,'');
let t=await live(base+file);
let where='live';
if(!t){t=await raw(`https://api.github.com/repos/${owner}/${repo}/contents/${encodeURIComponent(file).replace(/%2F/g,'/')}?ref=${branch}`);where='repo';}
if(!t){logs.push(`[CFG] File non trovato: ${file}`);return null;}
const v=cfgVersion(t,cfg.variable);
if(!v){logs.push(`[CFG] Variabile "${cfg.variable}" non trovata in ${file}`);return null;}
logs.push(`[CFG] ${v} da ${file} (${where})`);
return{version:v,source:`regola: ${file}`};}
async function detectDeploy(owner,repo,logs){
try{const b=await api(`https://api.github.com/repos/${owner}/${repo}/pages/builds/latest`);
logs.push(`[DEPLOY] Stato: ${b.status}`);
return{status:b.status,at:b.updated_at||b.created_at,error:b.error&&b.error.message||null};}
catch(e){logs.push(`[DEPLOY] ${e.message}`);return null;}}

async function listRepos(account,type){
const kinds=type==='org'?['orgs']:type==='user'?['users']:['users','orgs'];
for(const kind of kinds){try{let repos=[];for(let p=1;p<=5;p++){const more=await api(`https://api.github.com/${kind}/${encodeURIComponent(account)}/repos?per_page=100&sort=updated&type=all&page=${p}`);if(!Array.isArray(more)||!more.length)break;repos=repos.concat(more);if(more.length<100)break;}return repos;}catch(e){if(kind===kinds[kinds.length-1])throw e;}}
return [];}

async function buildData(repo){
const owner=repo.owner.login,name=repo.name;
const logs=[`Repo: ${owner}/${name}`,`Visibilità: ${repo.private?'privata':'pubblica'}`,`has_pages: ${repo.has_pages}`,`Branch: ${repo.default_branch}`];
let liveUrl=repo.homepage&&repo.homepage.startsWith('http')?repo.homepage:null;
let pagesOk=!!repo.has_pages,pagesMsg=repo.has_pages?'GitHub Pages attivo':'Pages non rilevato';
if(!liveUrl){try{const p=await api(`https://api.github.com/repos/${owner}/${name}/pages`);if(p&&p.html_url){liveUrl=p.html_url;pagesOk=true;pagesMsg='GitHub Pages attivo';logs.push(`[Pages API] URL: ${liveUrl}`);if(p.cname)logs.push(`[Pages API] Custom domain: ${p.cname}`);}}catch(e){pagesMsg=`Pages non disponibile: ${friendlyError(e.message)}`;logs.push(`[Pages API] ${e.message}`);}}
if(!liveUrl)liveUrl=`https://${owner}.github.io/${name}/`;
logs.push(`URL: ${liveUrl}`);
const base=liveUrl.endsWith('/')?liveUrl:`${liveUrl}/`;
let commitTs=0,commitDate='N/D',commitMsg='Nessun messaggio disponibile',commitSha='0000000';
try{const c=await api(`https://api.github.com/repos/${owner}/${name}/commits?per_page=1`);if(c&&c.length){commitTs=new Date(c[0].commit.author.date).getTime();commitDate=new Date(commitTs).toLocaleString('it-IT',{dateStyle:'short',timeStyle:'short'});commitMsg=c[0].commit.message;commitSha=c[0].sha;}}catch(e){logs.push(`Commit: ${e.message}`);}
const manual=localStorage.getItem(`pwa_ver_${owner}/${name}`);
let cfg=null;try{cfg=JSON.parse(localStorage.getItem(`pwa_cfg_${owner}/${name}`)||'null');}catch{}
let lv={version:null,source:null,health:{}},rv=null,dp=null;
if(pagesOk){[lv,rv,dp]=await Promise.all([detectLive(base,logs),detectRepo(owner,name,repo.default_branch,logs),detectDeploy(owner,name,logs)]);}
else{rv=await detectRepo(owner,name,repo.default_branch,logs);}
const logo=pagesOk?pickLogo(base,lv.manifestFile,lv.manifestText,lv.htmlText):null;
let cv=null;if(cfg&&cfg.file&&cfg.variable){cv=await detectCfg(owner,name,repo.default_branch,base,cfg,logs);}
let version,source,kind;
if(manual){version=manual;source='impostazione manuale';kind='manual';}
else if(cv){version=cv.version;source=cv.source;kind='ver';}
else if(lv.version){version=lv.version;source=lv.source;kind='ver';}
else if(rv){version=rv.version;source=rv.source;kind='ver';}
else{version=`build-${String(commitSha).slice(0,7)}`;source='ultimo commit';kind='fallback';}
const problems=[];
if(pagesOk&&lv.version&&rv&&lv.version!==rv.version)problems.push(`Deploy non aggiornato: repo ${rv.version}, online ${lv.version}`);
if(pagesOk&&lv.health&&!lv.health.reachable)problems.push('Sito non raggiungibile');
if(pagesOk&&lv.health&&lv.health.reachable&&!lv.health.manifest)problems.push('manifest.json non trovato');
if(pagesOk&&lv.health&&lv.health.reachable&&!lv.health.sw)problems.push('sw.js non trovato');
if(dp&&dp.status==='errored')problems.push(`Build Pages fallita${dp.error?': '+dp.error:''}`);
if(dp&&dp.status==='building')problems.push('Build Pages in corso');
return{id:repo.id,logo,branch:repo.default_branch,owner,name,html_url:repo.html_url,private:!!repo.private,pagesOk,pagesMsg,liveUrl,version,source,kind,commitTs,commitDate,commitMsg,sha:commitSha,deploy:dp,problems,logs,cfg,liveVersion:lv.version,repoVersion:rv?rv.version:null,health:lv.health||{}};}

function hueOf(s){let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))%360;return h;}
function logoHtml(d){
const custom=localStorage.getItem(`pwa_logo_${d.owner}/${d.name}`),src=custom||d.logo,letter=(d.name||'?').charAt(0).toUpperCase();
if(src)return `<img class="app-logo" src="${esc(src)}" alt="" loading="lazy" referrerpolicy="no-referrer" data-letter="${esc(letter)}" onerror="logoFallback(this)">`;
return `<div class="app-logo ph" style="background:hsl(${hueOf(d.name)},45%,35%)" aria-hidden="true">${esc(letter)}</div>`;}
function logoFallback(img){const d=document.createElement('div');d.className='app-logo ph';d.setAttribute('aria-hidden','true');d.textContent=img.dataset.letter||'?';d.style.background=`hsl(${hueOf(img.dataset.letter||'?')},45%,35%)`;img.replaceWith(d);}
function renderCard(d,seen){
const FAVS=getFav();
const id=Number(d.id)||0;
const launch=`${d.liveUrl}${d.liveUrl.includes('?')?'&':'?'}nocache=${Date.now()}`;
const vb=d.kind==='manual'?'badge-manual':d.kind==='fallback'?'badge-fallback':'badge-ver';
const prev=seen[`${d.owner}/${d.name}`];
const changed=prev&&prev!==d.version;
let dep='';
if(d.deploy){const s=d.deploy.status;const cls=s==='built'?'badge-ok':s==='errored'?'badge-bad':'badge-warn';const lab=s==='built'?'Deploy OK':s==='errored'?'Deploy fallito':'Deploy in corso';dep=`<span class="badge ${cls}">${lab}</span>`;}
const probs=d.problems.map(p=>`<span class="badge badge-warn">⚠️ ${esc(p)}</span>`).join('');
const card=document.createElement('div');
card.className='card'+(d.problems.length?' problem':'');
card.dataset.name=d.name.toLowerCase();card.dataset.pages=d.pagesOk?'1':'0';card.dataset.problem=d.problems.length?'1':'0';card.dataset.key=`${d.owner}/${d.name}`;
card.innerHTML=`<div><div class="title-row"><label class="sel" title="Seleziona per esportazione"><input type="checkbox" aria-label="Seleziona ${esc(d.name)}" ${SEL.has(d.owner+'/'+d.name)?'checked':''} onchange="toggleSel('${esc(d.owner)}/${esc(d.name)}',this.checked)"></label>${logoHtml(d)}<h2 class="card-title"><a href="${esc(d.html_url)}" target="_blank" rel="noopener">${esc(d.name)} ↗</a></h2><button class="fav-btn" aria-label="Preferito" title="Preferito" onclick="toggleFav('${esc(d.owner)}','${esc(d.name)}')">${FAVS.has(d.owner+'/'+d.name)?'⭐':'☆'}</button></div>
<div class="badges" style="margin-top:.65rem"><span class="badge ${vb}">🏷️ ${esc(d.version)}</span>${changed?`<span class="badge badge-new">🆕 era ${esc(prev)}</span>`:''}<span class="badge badge-src">da ${esc(d.source)}</span><span class="badge ${d.private?'badge-priv':'badge-pub'}">${d.private?'🔒 Privata':'🌐 Pubblica'}</span>${dep}</div>
${probs?`<div class="badges" style="margin-top:.5rem">${probs}</div>`:''}
<p class="meta" style="margin-top:.75rem">${esc(d.pagesMsg)}</p><p class="meta">📅 Aggiornato: <strong>${esc(d.commitDate)}</strong></p><div class="commit-box" style="margin-top:.65rem">${esc(d.commitMsg)}</div></div>
<div><div class="actions">${d.pagesOk?`<a href="${esc(launch)}" target="_blank" rel="noopener" class="btn-launch">🚀 Avvia App</a>`:''}<a href="${esc(d.html_url)}" target="_blank" rel="noopener" class="btn-code">Codice</a><button class="btn-diag" aria-label="Aggiorna solo questa app" title="Aggiorna solo questa app" onclick="refreshOne('${esc(d.owner)}','${esc(d.name)}',this)">↻</button><button class="btn-diag" aria-label="Condividi o copia link" title="Condividi o copia link" onclick="shareApp('${esc(d.liveUrl)}','${esc(d.name)}')">🔗</button><button class="btn-diag" aria-label="Carica un tuo ZIP nella repository" title="Carica un tuo ZIP nella repository" onclick="pickZip('${esc(d.owner)}','${esc(d.name)}')">⬆️ ZIP</button><button class="btn-diag" id="zip-${id}" title="Esporta repository in ZIP" onclick="exportRepo('${esc(d.owner)}','${esc(d.name)}','${esc(d.branch||'main')}',${d.private?1:0},'zip-${id}')">📦 ZIP</button><button class="btn-diag" onclick="toggleDiag(${id})">🔍</button></div>
<div style="display:flex;gap:.4rem;margin-top:.5rem"><input class="ver-input" id="ver-${id}" placeholder="es. 2.25.4" value="${d.kind==='manual'?esc(d.version):''}"><button class="secondary" onclick="setManual('${esc(d.owner)}','${esc(d.name)}','ver-${id}')">Salva versione</button></div>
<details style="margin-top:.5rem"><summary class="meta" style="cursor:pointer">⚙️ Regola versione</summary><div style="display:flex;flex-wrap:wrap;gap:.4rem;margin-top:.4rem"><input id="cf-${id}" placeholder="file, es. vs/shell.js" value="${esc((d.cfg&&d.cfg.file)||'')}"><input id="cv-${id}" placeholder="variabile, es. VS_VERSION" value="${esc((d.cfg&&d.cfg.variable)||'')}"><button class="secondary" onclick="setCfg('${esc(d.owner)}','${esc(d.name)}',${id})">Salva regola</button></div></details>
<details style="margin-top:.5rem"><summary class="meta" style="cursor:pointer">🖼️ Logo</summary><div style="display:flex;flex-wrap:wrap;gap:.4rem;margin-top:.4rem"><button class="secondary" onclick="pickLogoFile('${esc(d.owner)}','${esc(d.name)}')">Scegli logo</button><button class="secondary" onclick="removeLogo('${esc(d.owner)}','${esc(d.name)}')">Usa logo automatico</button></div><p class="meta" style="margin-top:.3rem">Il logo automatico viene letto dal manifest o dall'icona dell'app.</p></details>
<details style="margin-top:.5rem"><summary class="meta" style="cursor:pointer">📝 Note</summary><textarea class="note" rows="3" aria-label="Note su ${esc(d.name)}" placeholder="Appunti su questa app..." oninput="saveNote('${esc(d.owner)}/${esc(d.name)}',this.value)">${esc(localStorage.getItem('pwa_note_'+d.owner+'/'+d.name)||'')}</textarea></details>
<div class="diag-panel" id="diag-${id}" style="margin-top:.6rem">${esc(d.logs.join('\n'))}</div></div>`;
return card;}
function toggleDiag(id){const el=$(`diag-${id}`);if(el)el.style.display=el.style.display==='block'?'none':'block';}
async function exportRepo(owner,name,branch,isPrivate,btnId){
const btn=$(btnId),old=btn.textContent;
btn.disabled=true;btn.textContent='⏳ ZIP...';alertEl.style.display='none';
try{
const res=await fetch(`https://api.github.com/repos/${owner}/${name}/zipball/${encodeURIComponent(branch)}`,{headers:headers()});
trackRate(res);
if(!res.ok)throw new Error(res.status===404?'HTTP 404: branch o permessi mancanti':`HTTP ${res.status}`);
const blob=await res.blob();
if(!blob.size)throw new Error('file vuoto');
const a=document.createElement('a');
a.href=URL.createObjectURL(blob);
a.download=`${name}-${branch}.zip`.replace(/[\\/:*?"<>|]+/g,'_');
document.body.appendChild(a);a.click();a.remove();
setTimeout(()=>URL.revokeObjectURL(a.href),60000);
btn.textContent='✅ Scaricato';
statsEl.textContent=`ZIP di ${name} scaricato (${(blob.size/1024/1024).toFixed(2)} MB)`;
}catch(e){
if(!isPrivate){
window.open(`https://github.com/${owner}/${name}/archive/refs/heads/${encodeURIComponent(branch)}.zip`,'_blank','noopener');
alertEl.textContent=`Download diretto non riuscito (${friendlyError(e.message)}). Ho aperto il link ZIP pubblico di GitHub.`;
}else{
alertEl.textContent=`Esportazione di ${name} non riuscita: ${friendlyError(e.message)}`;
}
alertEl.style.display='block';
btn.textContent='⚠️ Riprova';
}finally{btn.disabled=false;setTimeout(()=>{if(btn.isConnected)btn.textContent=old;},4000);}}
function setCfg(owner,repo,id){
const f=$(`cf-${id}`).value.trim(),v=$(`cv-${id}`).value.trim(),key=`pwa_cfg_${owner}/${repo}`;
if(f&&v)localStorage.setItem(key,JSON.stringify({file:f,variable:v}));else localStorage.removeItem(key);
loadAll();}
function setManual(owner,repo,inputId){const v=$(inputId).value.trim();const key=`pwa_ver_${owner}/${repo}`;if(v)localStorage.setItem(key,norm(v)||v);else localStorage.removeItem(key);loadAll();}
function applyView(){
const q=searchEl.value.toLowerCase().trim(),sort=sortEl.value,FAV=getFav();
let list=DATA.filter(d=>(!q||d.name.toLowerCase().includes(q))&&(!onlyPagesEl.checked||d.pagesOk)&&(!onlyProbEl.checked||d.problems.length)&&(!onlyFavEl.checked||FAV.has(`${d.owner}/${d.name}`)));
list.sort((a,b)=>sort==='name'?a.name.localeCompare(b.name):sort==='problem'?(b.problems.length-a.problems.length)||(b.commitTs-a.commitTs):b.commitTs-a.commitTs);
list=[...list.filter(d=>FAV.has(`${d.owner}/${d.name}`)),...list.filter(d=>!FAV.has(`${d.owner}/${d.name}`))];
const seen=JSON.parse(localStorage.getItem(SEEN_KEY)||'{}');
gridEl.innerHTML='';list.forEach(d=>gridEl.appendChild(renderCard(d,seen)));
if(!list.length&&DATA.length)gridEl.innerHTML='<p style="color:#94a3b8">Nessuna app corrisponde ai filtri.</p>';}
function saveCache(account){try{LAST_AT=Date.now();localStorage.setItem(CACHE_KEY,JSON.stringify({account,at:LAST_AT,data:DATA}));}catch{}}
function loadCache(account){try{const c=JSON.parse(localStorage.getItem(CACHE_KEY)||'null');if(c&&c.account===account&&Array.isArray(c.data)){DATA=c.data;LAST_AT=c.at;applyView();setBar();statsEl.textContent=`${DATA.length} repository (cache del ${new Date(c.at).toLocaleTimeString('it-IT')}), aggiorno...`;return true;}}catch{}return false;}
function saveSeen(){const s={};DATA.forEach(d=>s[`${d.owner}/${d.name}`]=d.version);localStorage.setItem(SEEN_KEY,JSON.stringify(s));}
async function loadAll(){
if(isLoading)return;const account=userEl.value.trim();
if(!account){statsEl.textContent='Inserisci username oppure organizzazione GitHub.';return;}
isLoading=true;alertEl.style.display='none';
const hadCache=loadCache(account);
if(!hadCache){gridEl.innerHTML='';DATA=[];statsEl.textContent='Scansione repository in corso...';}
try{
if(!navigator.onLine&&hadCache){STALE=true;setBar();statsEl.textContent=`${DATA.length} repository (offline)`;return;}
const repos=await listRepos(account,typeEl.value);
const seen=new Set();const unique=repos.filter(r=>{if(seen.has(r.id))return false;seen.add(r.id);return true;});
if(!unique.length){gridEl.innerHTML='<p style="color:#94a3b8">Nessuna repository accessibile.</p>';return;}
const fresh=[];let done=0;const queue=[...unique];
async function worker(){while(queue.length){const r=queue.shift();try{fresh.push(await buildData(r));}catch(e){console.error(e);}done++;statsEl.textContent=`${done}/${unique.length} repository analizzate`;if(!hadCache){DATA=[...fresh];if(done%4===0)applyView();}}}
await Promise.all(Array.from({length:6},worker));
const prevSeen=localStorage.getItem(SEEN_KEY);
DATA=fresh;applyView();saveCache(account);STALE=false;setBar();
if(prevSeen!==null){/* mostra differenze già resa in renderCard */}
saveSeen();
const probs=DATA.filter(d=>d.problems.length).length;
statsEl.textContent=`${DATA.length} repository · ${DATA.filter(d=>d.pagesOk).length} pubblicate · ${probs} con problemi`;
}catch(err){alertEl.textContent=`Errore GitHub: ${friendlyError(err.message)}`;alertEl.style.display='block';STALE=hadCache;setBar();statsEl.textContent=hadCache?'Errore: mostro dati in cache':'Errore caricamento';}
finally{isLoading=false;}}

/* ===== v25: preferiti, note, selezione, backup, aggiornamento singolo, condivisione ===== */
const onlyFavEl=$('onlyFav'),SEL=new Set();
function getFav(){try{return new Set(JSON.parse(localStorage.getItem('pwa_fav')||'[]'));}catch{return new Set();}}
function toggleFav(owner,name){const f=getFav(),k=`${owner}/${name}`;f.has(k)?f.delete(k):f.add(k);localStorage.setItem('pwa_fav',JSON.stringify([...f]));applyView();}
function saveNote(key,v){if(v)localStorage.setItem('pwa_note_'+key,v);else localStorage.removeItem('pwa_note_'+key);}
function updateSelBtn(){const b=$('bulkZipBtn');if(b){b.textContent=`📦 ZIP selezionate (${SEL.size})`;b.disabled=SEL.size===0;}}
function toggleSel(key,on){on?SEL.add(key):SEL.delete(key);updateSelBtn();}
function selectVisible(){const cards=[...document.querySelectorAll('.card')].filter(c=>c.style.display!=='none');const all=cards.every(c=>SEL.has(c.dataset.key));cards.forEach(c=>{all?SEL.delete(c.dataset.key):SEL.add(c.dataset.key);const cb=c.querySelector('.sel input');if(cb)cb.checked=!all;});updateSelBtn();}
async function refreshOne(owner,name,btn){
const old=btn.textContent;btn.disabled=true;btn.textContent='⏳';
try{const repo=await api(`https://api.github.com/repos/${owner}/${name}`);const d=await buildData(repo);
const i=DATA.findIndex(x=>x.owner===owner&&x.name===name);if(i>=0)DATA[i]=d;else DATA.push(d);
saveCache(userEl.value.trim());applyView();statsEl.textContent=`${name} aggiornata: ${d.version}`;}
catch(e){alertEl.textContent=`Aggiornamento di ${name} non riuscito: ${friendlyError(e.message)}`;alertEl.style.display='block';btn.textContent=old;btn.disabled=false;}}
async function shareApp(url,name){
try{if(navigator.share){await navigator.share({title:name,url});return;}await navigator.clipboard.writeText(url);statsEl.textContent=`Link di ${name} copiato`;}
catch(e){if(e&&e.name!=='AbortError'){window.prompt('Copia il link:',url);}}}
function downloadBlob(blob,filename){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename.replace(/[\\/:*?"<>|]+/g,'_');document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);}
async function exportSelected(){
const items=DATA.filter(d=>SEL.has(`${d.owner}/${d.name}`));
if(!items.length)return;
const btn=$('bulkZipBtn');btn.disabled=true;alertEl.style.display='none';
const entries=[],errors=[];
for(let i=0;i<items.length;i++){
const d=items[i];btn.textContent=`⏳ ${i+1}/${items.length} ${d.name}`;
try{const res=await fetch(`https://api.github.com/repos/${d.owner}/${d.name}/zipball/${encodeURIComponent(d.branch||'main')}`,{headers:headers()});trackRate(res);
if(!res.ok)throw new Error(`HTTP ${res.status}`);
entries.push({name:`${d.name}-${d.branch||'main'}.zip`,data:new Uint8Array(await res.arrayBuffer())});}
catch(e){errors.push(`${d.name}: ${friendlyError(e.message)}`);}}
if(entries.length){downloadBlob(makeZip(entries),`repository-selezionate-${new Date().toISOString().slice(0,10)}.zip`);statsEl.textContent=`${entries.length} repository esportate in un unico ZIP`;}
if(errors.length){alertEl.textContent=`Non esportate: ${errors.join(' · ')}`;alertEl.style.display='block';}
updateSelBtn();}
const BACKUP_PREFIXES=['pwa_ver_','pwa_cfg_','pwa_note_','pwa_logo_'],BACKUP_KEYS=['pwa_fav','pwa_gh_user','pwa_gh_type','pwa_big'];
function exportBackup(){
const data={};
for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(BACKUP_KEYS.includes(k)||BACKUP_PREFIXES.some(p=>k.startsWith(p)))data[k]=localStorage.getItem(k);}
const out={app:'pwa-control-center',appVersion:APP_VERSION,exportedAt:new Date().toISOString(),note:'Il token GitHub non è incluso.',data};
downloadBlob(new Blob([JSON.stringify(out,null,2)],{type:'application/json'}),`pwa-control-center-backup-${new Date().toISOString().slice(0,10)}.json`);
statsEl.textContent=`Backup creato: ${Object.keys(data).length} impostazioni`;}
async function importBackup(input){
const f=input.files&&input.files[0];if(!f)return;
try{const o=JSON.parse(await f.text());
if(o.app!=='pwa-control-center'||typeof o.data!=='object')throw new Error('file non valido');
let n=0;for(const [k,v] of Object.entries(o.data)){if(typeof v==='string'&&(BACKUP_KEYS.includes(k)||BACKUP_PREFIXES.some(p=>k.startsWith(p)))){localStorage.setItem(k,v);n++;}}
statsEl.textContent=`Ripristinate ${n} impostazioni`;
userEl.value=localStorage.getItem('pwa_gh_user')||userEl.value;typeEl.value=localStorage.getItem('pwa_gh_type')||typeEl.value;
applyBig();loadAll();}
catch(e){alertEl.textContent=`Ripristino non riuscito: ${e.message}`;alertEl.style.display='block';}
input.value='';}
function applyBig(){document.documentElement.classList.toggle('big',localStorage.getItem('pwa_big')==='1');}
function toggleBig(){localStorage.setItem('pwa_big',localStorage.getItem('pwa_big')==='1'?'0':'1');applyBig();}
applyBig();
(function(){const qs=new URLSearchParams(location.search);
if(qs.get('q'))searchEl.value=qs.get('q');
const f=qs.get('filter');
if(f==='problems'){onlyProbEl.checked=true;onlyPagesEl.checked=false;}
if(f==='fav'){onlyFavEl.checked=true;onlyPagesEl.checked=false;}})();
updateSelBtn();

/* ===== v26: loghi personalizzati e caricamento ZIP nella repository ===== */
let LOGO_TARGET=null,UP=null;
function pickLogoFile(owner,name){LOGO_TARGET={owner,name};$('logoFile').click();}
function removeLogo(owner,name){localStorage.removeItem(`pwa_logo_${owner}/${name}`);applyView();}
async function onLogoChosen(input){
const f=input.files&&input.files[0];input.value='';
if(!f||!LOGO_TARGET)return;
try{
const url=URL.createObjectURL(f);
const img=await new Promise((ok,ko)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>ko(new Error('immagine non leggibile'));i.src=url;});
const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');
const s=Math.min(128/img.width,128/img.height),w=img.width*s,hh=img.height*s;
g.drawImage(img,(128-w)/2,(128-hh)/2,w,hh);URL.revokeObjectURL(url);
localStorage.setItem(`pwa_logo_${LOGO_TARGET.owner}/${LOGO_TARGET.name}`,c.toDataURL('image/png'));
applyView();statsEl.textContent=`Logo di ${LOGO_TARGET.name} aggiornato`;
}catch(e){alertEl.textContent=`Logo non valido: ${e.message}`;alertEl.style.display='block';}}
async function apiWrite(url,method,body){
const res=await fetch(url,{method,headers:{...headers(),'Content-Type':'application/json'},body:JSON.stringify(body)});
trackRate(res);
if(!res.ok){let m=`HTTP ${res.status}`;try{const j=await res.json();if(j.message)m+=`: ${j.message}`}catch{};throw new Error(m);}
return res.json();}
function pickZip(owner,name){
if(!tokenEl.value.trim()){alertEl.textContent='Per caricare un ZIP serve un token GitHub con permesso di scrittura (Contents: Read and write, oppure scope repo).';alertEl.style.display='block';return;}
UP={owner,name};$('upFile').click();}
function upTargets(){
if(!UP)return[];
const strip=$('upStrip').checked?UP.root:'';
let dir=$('upDir').value.trim().replace(/^\/+|\/+$/g,'');
return UP.files.map(e=>{let p=e.name;if(strip&&p.startsWith(strip))p=p.slice(strip.length);return{entry:e,path:(dir?dir+'/':'')+p};});}
function renderUpPreview(){
const t=upTargets();
$('upList').textContent=t.slice(0,25).map(x=>x.path).join('\n')+(t.length>25?`\n... e altri ${t.length-25} file`:'');
$('upCount').textContent=`${t.length} file da pubblicare`;}
async function onZipChosen(input){
const f=input.files&&input.files[0];input.value='';
if(!f||!UP)return;
try{
if(f.size>60*1024*1024)throw new Error('ZIP troppo grande (massimo 60 MB)');
const u8=new Uint8Array(await f.arrayBuffer());
const files=usableZipEntries(parseZip(u8));
if(!files.length)throw new Error('lo ZIP non contiene file utilizzabili');
if(files.length>500)throw new Error(`troppi file (${files.length}, massimo 500)`);
const bad=files.find(e=>unsafePath(e.name));if(bad)throw new Error(`percorso non sicuro: ${bad.name}`);
const d=DATA.find(x=>x.owner===UP.owner&&x.name===UP.name);
UP={...UP,u8,files,root:commonRoot(files.map(e=>e.name)),branch:(d&&d.branch)||'main',zipName:f.name};
$('upTitle').textContent=`Carica ZIP in ${UP.owner}/${UP.name}`;
$('upInfo').textContent=`${f.name} · ${(f.size/1024).toFixed(0)} KB · branch «${UP.branch}»`;
$('upStrip').checked=!!UP.root;$('upStripLbl').style.display=UP.root?'flex':'none';$('upStripName').textContent=UP.root;
$('upDir').value='';$('upMsg').value=`Aggiornamento da ZIP: ${f.name}`;$('upProg').textContent='';$('upGo').disabled=false;
renderUpPreview();$('upDlg').showModal();
}catch(e){alertEl.textContent=`ZIP non utilizzabile: ${e.message}`;alertEl.style.display='block';UP=null;}}
function closeUp(){$('upDlg').close();}
async function runUpload(){
if(!UP)return;
const targets=upTargets();
if(!confirm(`Pubblicare ${targets.length} file in ${UP.owner}/${UP.name} (branch ${UP.branch})?\nI file con lo stesso percorso saranno sovrascritti. Gli altri file restano.`))return;
const {owner,name,branch,u8}=UP,base=`https://api.github.com/repos/${owner}/${name}`;
const go=$('upGo'),prog=$('upProg');go.disabled=true;
try{
prog.textContent='Lettura del branch...';
const ref=await api(`${base}/git/ref/heads/${encodeURIComponent(branch)}`);
const parent=ref.object.sha;
const pc=await api(`${base}/git/commits/${parent}`);
const tree=[];let done=0;const queue=[...targets];
async function worker(){while(queue.length){const t=queue.shift();
const data=await extractZipEntry(u8,t.entry);
const blob=await apiWrite(`${base}/git/blobs`,'POST',{content:toB64(data),encoding:'base64'});
tree.push({path:t.path,mode:'100644',type:'blob',sha:blob.sha});
done++;prog.textContent=`Caricamento file ${done}/${targets.length}...`;}}
await Promise.all([worker(),worker(),worker(),worker()]);
prog.textContent='Creazione commit...';
const nt=await apiWrite(`${base}/git/trees`,'POST',{base_tree:pc.tree.sha,tree});
const msg=$('upMsg').value.trim()||`Aggiornamento da ZIP: ${UP.zipName}`;
const cm=await apiWrite(`${base}/git/commits`,'POST',{message:msg,tree:nt.sha,parents:[parent]});
await apiWrite(`${base}/git/refs/heads/${encodeURIComponent(branch)}`,'PATCH',{sha:cm.sha});
prog.textContent='✅ Pubblicato';
statsEl.textContent=`${targets.length} file pubblicati in ${name}. GitHub Pages ricostruirà il sito tra poco.`;
setTimeout(()=>{closeUp();refreshOne(owner,name,{});},900);
}catch(e){
let m=friendlyError(e.message);
if(/HTTP (403|404)/.test(e.message))m='Il token non può scrivere su questa repository: serve Contents: Read and write (fine-grained) oppure scope repo.';
if(/HTTP 409/.test(e.message))m='Repository vuota o branch in conflitto: crea prima un commit iniziale.';
prog.textContent=`❌ ${m}`;go.disabled=false;}}

if(userEl.value)loadAll();
