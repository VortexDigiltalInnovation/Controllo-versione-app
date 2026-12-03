
if('serviceWorker' in navigator){navigator.serviceWorker.register('./sw.js').then(r=>r.update());}
const APP_VERSION='34.1.0';
const $=id=>document.getElementById(id);
$('appVer').textContent='v'+APP_VERSION.replace(/\.0$/,'');
document.title='PWA Control Center v'+APP_VERSION;
const userEl=$('userInput'),typeEl=$('accountType'),tokenEl=$('tokenInput'),gridEl=$('grid'),alertEl=$('alertBox'),statsEl=$('statsLabel'),onlyPagesEl=$('onlyPages'),onlyProbEl=$('onlyProblems'),sortEl=$('sortSel'),searchEl=$('searchInput');
userEl.value=localStorage.getItem('pwa_gh_user')||'';
tokenEl.value='';
typeEl.value=localStorage.getItem('pwa_gh_type')||'auto';
let isLoading=false,DATA=[],LAST_AT=null,STALE=false,RATE=null,PENDING_OPEN='',INTEG=null;
const CACHE_KEY='pwa_cache_v34',SEEN_KEY='pwa_seen_v34';
function storeSettings(){localStorage.setItem('pwa_gh_user',userEl.value.trim());localStorage.setItem('pwa_gh_type',typeEl.value);persistToken(tokenEl.value.trim());}
function saveAndReload(){storeSettings();showPage('apps');loadAll();}
function wipeToken(){tokenEl.value='';persistToken('');}
function clearToken(){wipeToken();loadAll();}
async function hardReset(){
try{const regs=await navigator.serviceWorker.getRegistrations();for(const r of regs)await r.unregister();const keys=await caches.keys();for(const k of keys)await caches.delete(k);}catch{}
localStorage.removeItem(CACHE_KEY);location.reload();}
function headers(raw=false){const h={Accept:'application/vnd.github+json'};const t=tokenEl.value.trim();if(t)h.Authorization=`Bearer ${t}`;if(raw)h.Accept='application/vnd.github.raw+json';return h;}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function ghFetch(url,opts){
for(let n=0;;n++){
let res;
try{res=await fetch(url,opts);}
catch(e){if(n<2){await sleep(800*2**n);continue;}throw e;}
trackRate(res);
const w=rateLimitWait(res.status,res.headers,Date.now());
if(w!==null){
if(w<=90000&&n<3){statsEl.textContent=`⏳ Limite GitHub raggiunto: riprovo tra ${Math.ceil(w/1000)} s...`;await sleep(w);continue;}
throw new Error(`Rate limit GitHub. Riprova alle ${new Date(Date.now()+w).toLocaleTimeString('it-IT')}`);}
if(res.status>=500&&n<2){await sleep(800*2**n);continue;}
return res;}}
async function api(url){const res=await ghFetch(url,{headers:headers(),cache:'no-store'});if(!res.ok){let m=`HTTP ${res.status}`;try{const j=await res.json();if(j.message)m+=`: ${j.message}`}catch{};throw new Error(m);}return res.json();}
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
async function waitForPagesBuild(owner,name,progEl){
const max=30;
for(let i=0;i<max;i++){
await sleep(4000);
try{
const b=await api(`https://api.github.com/repos/${owner}/${name}/pages/builds/latest`);
const st=b&&b.status||'?';
if(progEl)progEl.textContent=`Build Pages: ${st}... (${i+1}/${max})`;
if(st==='built'){if(progEl)progEl.textContent='✅ Build Pages completato';return true;}
if(st==='errored'){if(progEl)progEl.textContent='❌ Build Pages fallito'+(b.error&&b.error.message?': '+b.error.message:'');return false;}
}catch(e){if(progEl)progEl.textContent=`Attesa build... (${i+1}/${max})`;}
}
if(progEl)progEl.textContent='⏱️ Timeout attesa build (il sito potrebbe aggiornarsi a breve)';
return false;}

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
return{id:repo.id,pushed:repo.pushed_at||'',logo,branch:repo.default_branch,owner,name,html_url:repo.html_url,private:!!repo.private,pagesOk,pagesMsg,liveUrl,version,source,kind,commitTs,commitDate,commitMsg,sha:commitSha,deploy:dp,problems,logs,cfg,liveVersion:lv.version,repoVersion:rv?rv.version:null,health:lv.health||{}};}

function hueOf(s){let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))%360;return h;}
function logoHtml(d){
const key=`${d.owner}/${d.name}`,custom=localStorage.getItem(`pwa_logo_${key}`),cached=localStorage.getItem(`pwa_logocache_${key}`),src=custom||d.logo||cached,letter=(d.name||'?').charAt(0).toUpperCase();
if(src)return `<img class="app-logo" src="${esc(src)}" alt="" loading="lazy" referrerpolicy="no-referrer" data-letter="${esc(letter)}" data-key="${esc(key)}" onerror="logoFallback(this)">`;
return `<div class="app-logo ph" style="background:hsl(${hueOf(d.name)},45%,35%)" aria-hidden="true">${esc(letter)}</div>`;}
function logoFallback(img){
const c=localStorage.getItem(`pwa_logocache_${img.dataset.key}`);
if(c&&img.getAttribute('src')!==c){img.src=c;return;}
const d=document.createElement('div');d.className='app-logo ph';d.setAttribute('aria-hidden','true');d.textContent=img.dataset.letter||'?';d.style.background=`hsl(${hueOf(img.dataset.letter||'?')},45%,35%)`;img.replaceWith(d);}
async function cacheLogo(d){
try{const key=`${d.owner}/${d.name}`;if(!d.logo||localStorage.getItem(`pwa_logocache_${key}`))return;
const r=await fetch(d.logo);if(!r.ok)return;const blob=await r.blob();const url=URL.createObjectURL(blob);
const img=await new Promise((ok,ko)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=ko;i.src=url;});
const w0=img.naturalWidth||128,h0=img.naturalHeight||128,c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d'),s=Math.min(96/w0,96/h0);
g.drawImage(img,(96-w0*s)/2,(96-h0*s)/2,w0*s,h0*s);URL.revokeObjectURL(url);
localStorage.setItem(`pwa_logocache_${key}`,c.toDataURL('image/png'));}catch{}}
function groupOf(d){return localStorage.getItem(`pwa_group_${d.owner}/${d.name}`)||'';}
function saveGroup(key,v){v=v.trim();v?localStorage.setItem('pwa_group_'+key,v):localStorage.removeItem('pwa_group_'+key);applyView();}
function renderTile(d,seen){
const prev=seen[`${d.owner}/${d.name}`],changed=prev&&prev!==d.version,fav=getFav().has(`${d.owner}/${d.name}`);
const href=d.pagesOk?`${d.liveUrl}${d.liveUrl.includes('?')?'&':'?'}nocache=${Date.now()}`:d.html_url;
const vb=d.kind==='manual'?'badge-manual':d.kind==='fallback'?'badge-fallback':'badge-ver';
const t=document.createElement('div');
t.className='card tile'+(d.problems.length?' problem':'');
t.dataset.name=d.name.toLowerCase();t.dataset.pages=d.pagesOk?'1':'0';t.dataset.problem=d.problems.length?'1':'0';t.dataset.key=`${d.owner}/${d.name}`;
t.innerHTML=`<a class="tile-link" href="${esc(href)}" target="_blank" rel="noopener" onclick="trackUse('${esc(d.owner)}/${esc(d.name)}')" aria-label="Apri ${esc(d.name)}, versione ${esc(d.version)}">${logoHtml(d)}<span class="tile-name">${esc(d.name)}</span><span class="badge ${vb}">${esc(d.version)}</span></a>${fav?'<span class="tile-mark tl" title="Preferito">⭐</span>':''}${d.problems.length?`<span class="tile-mark tr" title="${esc(d.problems.join(' · '))}">⚠️</span>`:''}${changed?'<span class="tile-mark bl" title="Versione cambiata">🆕</span>':''}<button class="tile-info" aria-label="Dettagli di ${esc(d.name)}" title="Dettagli" onclick="openDetails('${esc(d.name)}')">ℹ️</button>`;
return t;}
function openDetails(name){localStorage.setItem('pwa_view','full');searchEl.value=name;applyView();window.scrollTo(0,0);}
function toggleView(){localStorage.setItem('pwa_view',localStorage.getItem('pwa_view')==='icons'?'full':'icons');applyView();}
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
<p class="meta" style="margin-top:.75rem">${esc(d.pagesMsg)}</p>${d.pagesOk&&d.liveUrl?`<p class="meta pages-url" style="margin-top:.4rem;display:flex;align-items:center;gap:.4rem;flex-wrap:wrap">🌐 <a href="${esc(d.liveUrl)}" target="_blank" rel="noopener" style="word-break:break-all;color:inherit">${esc(d.liveUrl)}</a> <button type="button" class="btn-diag" style="flex-shrink:0" aria-label="Copia indirizzo di pubblicazione" title="Copia indirizzo" onclick="copyUrl('${esc(d.liveUrl)}')">📋 Copia</button></p>`:''}<p class="meta">📅 Aggiornato: <strong>${esc(d.commitDate)}</strong></p><div class="commit-box" style="margin-top:.65rem">${esc(d.commitMsg)}</div></div>
<div><div class="actions">${d.pagesOk?`<a href="${esc(launch)}" target="_blank" rel="noopener" class="btn-launch" onclick="trackUse('${esc(d.owner)}/${esc(d.name)}')">🚀 Avvia App</a>`:''}<a href="${esc(d.html_url)}" target="_blank" rel="noopener" class="btn-code">Codice</a><button class="btn-diag" aria-label="Aggiorna solo questa app" title="Aggiorna solo questa app" onclick="refreshOne('${esc(d.owner)}','${esc(d.name)}',this)">↻</button><button class="btn-diag" aria-label="Condividi o copia link" title="Condividi o copia link" onclick="shareApp('${esc(d.liveUrl)}','${esc(d.name)}')">🔗</button>${d.pagesOk&&d.liveUrl?`<button class="btn-diag" aria-label="Copia indirizzo di pubblicazione" title="Copia indirizzo di pubblicazione" onclick="copyUrl('${esc(d.liveUrl)}')">📋</button>`:''}${localStorage.getItem(`pwa_lastup_${d.owner}/${d.name}`)?`<button class="btn-diag" aria-label="Annulla ultimo caricamento ZIP" title="Annulla ultimo caricamento ZIP" onclick="undoUpload('${esc(d.owner)}','${esc(d.name)}')">↩️</button>`:''}<button class="btn-diag" aria-label="Copia la scorciatoia per la schermata Home" title="Scorciatoia: copia un link da aggiungere alla schermata Home" onclick="copyShortcut('${esc(d.owner)}','${esc(d.name)}')">📌</button><button class="btn-diag" aria-label="Carica un tuo ZIP nella repository" title="Carica un tuo ZIP nella repository" onclick="pickZip('${esc(d.owner)}','${esc(d.name)}')">⬆️ ZIP</button><button class="btn-diag" id="zip-${id}" title="Esporta repository in ZIP" onclick="exportRepo('${esc(d.owner)}','${esc(d.name)}','${esc(d.branch||'main')}',${d.private?1:0},'zip-${id}')">📦 ZIP</button><button class="btn-diag" onclick="toggleDiag(${id})">🔍</button></div>
<div style="display:flex;gap:.4rem;margin-top:.5rem"><input class="ver-input" id="ver-${id}" placeholder="es. 2.25.4" value="${d.kind==='manual'?esc(d.version):''}"><button class="secondary" onclick="setManual('${esc(d.owner)}','${esc(d.name)}','ver-${id}')">Salva versione</button></div>
<details style="margin-top:.5rem"><summary class="meta" style="cursor:pointer">⚙️ Regola versione</summary><div style="display:flex;flex-wrap:wrap;gap:.4rem;margin-top:.4rem"><input id="cf-${id}" placeholder="file, es. vs/shell.js" value="${esc((d.cfg&&d.cfg.file)||'')}"><input id="cv-${id}" placeholder="variabile, es. VS_VERSION" value="${esc((d.cfg&&d.cfg.variable)||'')}"><button class="secondary" onclick="setCfg('${esc(d.owner)}','${esc(d.name)}',${id})">Salva regola</button></div></details>
<details style="margin-top:.5rem"><summary class="meta" style="cursor:pointer">🖼️ Logo</summary><div style="display:flex;flex-wrap:wrap;gap:.4rem;margin-top:.4rem"><button class="secondary" onclick="pickLogoFile('${esc(d.owner)}','${esc(d.name)}')">Scegli logo</button><button class="secondary" onclick="removeLogo('${esc(d.owner)}','${esc(d.name)}')">Usa logo automatico</button></div><p class="meta" style="margin-top:.3rem">Il logo automatico viene letto dal manifest o dall'icona dell'app.</p></details>
<details style="margin-top:.5rem"><summary class="meta" style="cursor:pointer">📝 Note e gruppo</summary><input class="grp" style="width:100%;margin-top:.4rem" aria-label="Gruppo" placeholder="Gruppo (es. Studio)" value="${esc(localStorage.getItem('pwa_group_'+d.owner+'/'+d.name)||'')}" onchange="saveGroup('${esc(d.owner)}/${esc(d.name)}',this.value)"><textarea class="note" rows="3" aria-label="Note su ${esc(d.name)}" placeholder="Appunti su questa app..." oninput="saveNote('${esc(d.owner)}/${esc(d.name)}',this.value)">${esc(localStorage.getItem('pwa_note_'+d.owner+'/'+d.name)||'')}</textarea></details>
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
btn.textContent='✅ Scaricato';logEvent('ZIP esportato',`${owner}/${name}`,`${(blob.size/1024/1024).toFixed(2)} MB`);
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
let list=DATA.filter(d=>(!q||d.name.toLowerCase().includes(q))&&(!onlyPagesEl.checked||d.pagesOk)&&(!onlyProbEl.checked||d.problems.length)&&(!onlyFavEl.checked||FAV.has(`${d.owner}/${d.name}`))&&(!groupSel.value||groupOf(d)===groupSel.value));
list.sort((a,b)=>sort==='name'?a.name.localeCompare(b.name):sort==='problem'?(b.problems.length-a.problems.length)||(b.commitTs-a.commitTs):b.commitTs-a.commitTs);
list=[...list.filter(d=>FAV.has(`${d.owner}/${d.name}`)),...list.filter(d=>!FAV.has(`${d.owner}/${d.name}`))];
const seen=JSON.parse(localStorage.getItem(SEEN_KEY)||'{}');
const iconsView=localStorage.getItem('pwa_view')==='icons';
gridEl.classList.toggle('icons',iconsView);$('favModeBtn').textContent=localStorage.getItem('pwa_favmode')==='1'?'⭐ Solo preferiti: SÌ':'⭐ Solo preferiti: NO';$('viewBtn').textContent=iconsView?'📋 Completa':'🔲 Icone';
refreshGroups();
gridEl.innerHTML='';list.forEach(d=>gridEl.appendChild(iconsView?renderTile(d,seen):renderCard(d,seen)));
renderTopUsed(iconsView);maybeOpen();
if(!list.length&&DATA.length)gridEl.innerHTML='<p style="color:#94a3b8">Nessuna app corrisponde ai filtri.</p>';}
function refreshGroups(){
const cur=groupSel.value,gs=[...new Set(DATA.map(groupOf).filter(Boolean))].sort();
const sig=gs.join('|');if(groupSel.dataset.sig===sig)return;groupSel.dataset.sig=sig;
groupSel.innerHTML='<option value="">Tutti i gruppi</option>'+gs.map(g=>`<option value="${esc(g)}">${esc(g)}</option>`).join('');
groupSel.value=gs.includes(cur)?cur:'';}
function saveCache(account){try{LAST_AT=Date.now();localStorage.setItem(CACHE_KEY,JSON.stringify({account,at:LAST_AT,data:DATA}));}catch{}}
function loadCache(account){try{const c=JSON.parse(localStorage.getItem(CACHE_KEY)||'null');if(c&&c.account===account&&Array.isArray(c.data)){DATA=c.data;LAST_AT=c.at;applyView();setBar();statsEl.textContent=`${DATA.length} repository (cache del ${new Date(c.at).toLocaleTimeString('it-IT')}), aggiorno...`;return true;}}catch{}return false;}
function saveSeen(){const s={};DATA.forEach(d=>s[`${d.owner}/${d.name}`]=d.version);localStorage.setItem(SEEN_KEY,JSON.stringify(s));}
async function loadAll(force){
if(LOCKED||isLoading)return;const account=userEl.value.trim();
if(!account){statsEl.textContent='Inserisci username oppure organizzazione GitHub.';return;}
isLoading=true;alertEl.style.display='none';
const hadCache=loadCache(account);
if(!hadCache){gridEl.innerHTML='';DATA=[];statsEl.textContent='Scansione repository in corso...';}
try{
if(!navigator.onLine&&hadCache){STALE=true;setBar();statsEl.textContent=`${DATA.length} repository (offline)`;return;}
const repos=await listRepos(account,typeEl.value);
const seen=new Set();const unique=repos.filter(r=>{if(seen.has(r.id))return false;seen.add(r.id);return true;});
if(!unique.length){gridEl.innerHTML='<p style="color:#94a3b8">Nessuna repository accessibile.</p>';return;}
const cacheMap=new Map(hadCache?DATA.map(d=>[`${d.owner}/${d.name}`,d]):[]);
const fresh=[];let reused=0;const FM=localStorage.getItem('pwa_favmode')==='1',favSet=getFav();let done=0;const queue=[...unique];
async function worker(){while(queue.length){const r=queue.shift();try{const key=`${r.owner.login}/${r.name}`,c=cacheMap.get(key);
if(FM&&!favSet.has(key)){if(c)fresh.push(c);}
else if(!force&&c&&c.pushed&&c.pushed===r.pushed_at&&LAST_AT&&Date.now()-LAST_AT<15*60000){fresh.push(c);reused++;}
else fresh.push(await buildData(r));}catch(e){console.error(e);}done++;statsEl.textContent=`${done}/${unique.length} repository analizzate`;if(!hadCache){DATA=[...fresh];if(done%4===0)applyView();}}}
await Promise.all(Array.from({length:6},worker));
const prevSeen=localStorage.getItem(SEEN_KEY);
DATA=fresh;applyView();saveCache(account);DATA.forEach(cacheLogo);STALE=false;setBar();
if(prevSeen!==null){/* mostra differenze già resa in renderCard */}
saveSeen();
const probs=DATA.filter(d=>d.problems.length).length;
statsEl.textContent=`${DATA.length} repository · ${DATA.filter(d=>d.pagesOk).length} pubblicate · ${probs} con problemi`+(reused?` · ${reused} da cache recente`:'');
}catch(err){alertEl.textContent=`Errore GitHub: ${friendlyError(err.message)}`;alertEl.style.display='block';STALE=hadCache;setBar();statsEl.textContent=hadCache?'Errore: mostro dati in cache':'Errore caricamento';}
finally{isLoading=false;}}

/* ===== v25: preferiti, note, selezione, backup, aggiornamento singolo, condivisione ===== */
const onlyFavEl=$('onlyFav'),groupSel=$('groupSel'),SEL=new Set();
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
async function copyUrl(url){
try{await navigator.clipboard.writeText(url);statsEl.textContent='Indirizzo di pubblicazione copiato';}
catch(e){window.prompt('Copia l\'indirizzo:',url);}}
async function copyDashboardUrl(){
let url=location.href.split('#')[0].split('?')[0];
if(/index\.html?$/i.test(url))url=url.replace(/index\.html?$/i,'');
if(!url.endsWith('/'))url+='/';
try{await navigator.clipboard.writeText(url);statsEl.textContent='Indirizzo dashboard copiato';}
catch(e){window.prompt('Copia l\'indirizzo della dashboard:',url);}
}
function downloadBlob(blob,filename){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename.replace(/[\\/:*?"<>|]+/g,'_');document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);}
async function exportSelected(){
const items=DATA.filter(d=>SEL.has(`${d.owner}/${d.name}`));
if(!items.length)return;
const btn=$('bulkZipBtn');btn.disabled=true;alertEl.style.display='none';
const entries=[],errors=[];let total=0;
for(let i=0;i<items.length;i++){
const d=items[i];btn.textContent=`⏳ ${i+1}/${items.length} ${d.name}`;
try{const res=await fetch(`https://api.github.com/repos/${d.owner}/${d.name}/zipball/${encodeURIComponent(d.branch||'main')}`,{headers:headers()});trackRate(res);
if(!res.ok)throw new Error(`HTTP ${res.status}`);
const buf=new Uint8Array(await res.arrayBuffer());total+=buf.length;if(total>300*1024*1024)throw new Error('limite di 300 MB raggiunto, esporta meno repository alla volta');entries.push({name:`${d.name}-${d.branch||'main'}.zip`,data:buf});}
catch(e){errors.push(`${d.name}: ${friendlyError(e.message)}`);}}
if(entries.length){downloadBlob(makeZip(entries),`repository-selezionate-${new Date().toISOString().slice(0,10)}.zip`);statsEl.textContent=`${entries.length} repository esportate in un unico ZIP`;logEvent('ZIP multiplo','',`${entries.length} repository`);}
if(errors.length){alertEl.textContent=`Non esportate: ${errors.join(' · ')}`;alertEl.style.display='block';}
updateSelBtn();}
const BACKUP_PREFIXES=['pwa_ver_','pwa_cfg_','pwa_note_','pwa_logo_','pwa_group_','pwa_use_'],BACKUP_KEYS=['pwa_fav','pwa_gh_user','pwa_gh_type','pwa_big'];
async function exportBackup(){
const data={};
for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(BACKUP_KEYS.includes(k)||BACKUP_PREFIXES.some(p=>k.startsWith(p)))data[k]=localStorage.getItem(k);}
const out={app:'pwa-control-center',appVersion:APP_VERSION,exportedAt:new Date().toISOString(),note:'Il token GitHub non è incluso.',data};
const pw=prompt('Password per CIFRARE il backup (minimo 8 caratteri).\nLascia vuoto per un backup NON cifrato.');
if(pw===null)return;
const day=new Date().toISOString().slice(0,10);
if(pw){
if(pw.length<8){alertEl.textContent='La password del backup deve avere almeno 8 caratteri.';alertEl.style.display='block';return;}
const enc=await encryptBackup(pw,JSON.stringify(out));
downloadBlob(new Blob([JSON.stringify(enc)],{type:'application/json'}),`pwa-control-center-backup-${day}-cifrato.json`);
}else downloadBlob(new Blob([JSON.stringify(out,null,2)],{type:'application/json'}),`pwa-control-center-backup-${day}.json`);
statsEl.textContent=`Backup ${pw?'cifrato ':''}creato: ${Object.keys(data).length} impostazioni`;localStorage.setItem('pwa_lastbackup',String(Date.now()));logEvent('Backup','',`${Object.keys(data).length} impostazioni${pw?' (cifrato)':''}`);}

async function importBackup(input){
const f=input.files&&input.files[0];if(!f)return;
try{let o=JSON.parse(await f.text());
if(o&&o.enc){const pw=prompt('Password del backup:');if(!pw)throw new Error('password mancante');o=JSON.parse(await decryptBackup(pw,o));}
if(o.app!=='pwa-control-center'||typeof o.data!=='object')throw new Error('file non valido');
let n=0;for(const [k,v] of Object.entries(o.data)){if(typeof v==='string'&&(BACKUP_KEYS.includes(k)||BACKUP_PREFIXES.some(p=>k.startsWith(p)))){localStorage.setItem(k,v);n++;}}
statsEl.textContent=`Ripristinate ${n} impostazioni`;logEvent('Ripristino backup','',`${n} impostazioni`);
userEl.value=localStorage.getItem('pwa_gh_user')||userEl.value;typeEl.value=localStorage.getItem('pwa_gh_type')||typeEl.value;
applyBig();loadAll();}
catch(e){alertEl.textContent=`Ripristino non riuscito: ${e.message}`;alertEl.style.display='block';}
input.value='';}
function applyBig(){document.documentElement.classList.toggle('big',localStorage.getItem('pwa_big')==='1');}
function toggleBig(){localStorage.setItem('pwa_big',localStorage.getItem('pwa_big')==='1'?'0':'1');applyBig();}
applyBig();
(function(){const qs=new URLSearchParams(location.search);
if(qs.get('q'))searchEl.value=qs.get('q');
PENDING_OPEN=qs.get('open')||'';
const f=qs.get('filter');
if(f==='problems'){onlyProbEl.checked=true;onlyPagesEl.checked=false;}
if(f==='fav'||localStorage.getItem('pwa_favmode')==='1'){onlyFavEl.checked=true;onlyPagesEl.checked=false;}})();
updateSelBtn();
function backupReminder(){
const nb=$('noticeBox');if(!nb)return;
const has=Object.keys(localStorage).some(k=>BACKUP_PREFIXES.some(p=>k.startsWith(p))||k==='pwa_fav');
const last=+localStorage.getItem('pwa_lastbackup')||0;
if(has&&Date.now()-last>30*86400000)nb.textContent='💾 Promemoria: non fai un backup delle impostazioni da più di 30 giorni. Note, preferiti, loghi e regole sono salvati solo in questo browser.';
}
backupReminder();

/* ===== v29: modalità preferiti e pagina Connettori ===== */
function toggleFavMode(){
const on=localStorage.getItem('pwa_favmode')!=='1';
localStorage.setItem('pwa_favmode',on?'1':'0');
onlyFavEl.checked=on;if(on)onlyPagesEl.checked=false;
applyView();
if(on){if(!getFav().size)statsEl.textContent='Nessun preferito: tocca ☆ su una card per aggiungerlo.';else refreshFavorites();}
else loadAll(true);}
async function refreshFavorites(){
const favs=[...getFav()];
if(!favs.length){statsEl.textContent='Nessun preferito: tocca ☆ su una card per aggiungerlo.';return;}
let done=0;const errors=[],queue=[...favs];
statsEl.textContent=`Aggiorno ${favs.length} preferiti...`;
async function worker(){while(queue.length){const key=queue.shift(),i=key.indexOf('/'),owner=key.slice(0,i),name=key.slice(i+1);
try{const repo=await api(`https://api.github.com/repos/${owner}/${name}`);const d=await buildData(repo);
const k=DATA.findIndex(x=>x.owner===owner&&x.name===name);if(k>=0)DATA[k]=d;else DATA.push(d);}
catch(e){errors.push(`${name}: ${friendlyError(e.message)}`);}
done++;statsEl.textContent=`Preferiti aggiornati ${done}/${favs.length}`;}}
await Promise.all([worker(),worker(),worker(),worker()]);
saveCache(userEl.value.trim());applyView();
statsEl.textContent=`${favs.length-errors.length}/${favs.length} preferiti aggiornati`;
if(errors.length){alertEl.textContent=`Non aggiornati: ${errors.join(' · ')}`;alertEl.style.display='block';}}
const PAGES={apps:{view:'mainView',nav:'navApps',hash:''},conn:{view:'connPage',nav:'navConn',hash:'#connettori'},set:{view:'settingsPage',nav:'navSet',hash:'#impostazioni'}};
function showPage(p){
if(!PAGES[p])p='apps';
for(const k of Object.keys(PAGES)){const on=k===p;$(PAGES[k].view).style.display=on?'block':'none';$(PAGES[k].nav).classList.toggle('active',on);}
if(p==='conn'){syncConnForm();renderConnStatus();}
if(p==='set'){renderSettings();checkIntegrity(false);}
const h=PAGES[p].hash;
if(h&&location.hash!==h)history.replaceState(null,'',h);
else if(!h&&location.hash)history.replaceState(null,'',location.pathname+(location.search||''));
if(typeof window.scrollTo==='function')window.scrollTo(0,0);}
function route(){const h=location.hash;showPage(h==='#connettori'?'conn':h==='#impostazioni'?'set':'apps');}
function setViewPref(v){localStorage.setItem('pwa_view',v==='icons'?'icons':'full');applyView();}
function renderSettings(){
$('bigChk').checked=localStorage.getItem('pwa_big')==='1';
$('viewSel').value=localStorage.getItem('pwa_view')==='icons'?'icons':'full';
$('favChk').checked=localStorage.getItem('pwa_favmode')==='1';
const lb=+localStorage.getItem('pwa_lastbackup')||0;
$('lastBackup').textContent=lb?`Ultimo backup: ${new Date(lb).toLocaleString('it-IT',{dateStyle:'short',timeStyle:'short'})}`:'Nessun backup eseguito.';
$('infoVer').textContent=`Versione ${APP_VERSION} · Blocco ${VAULT?'attivo':'non configurato'} · Biometria ${VAULT&&VAULT.bio?'attiva':'non attiva'}`;
renderSecurity();}
async function wipeAll(){
if(!confirm('Cancellare TUTTI i dati di questo dispositivo?\nToken, password, preferiti, note, loghi e cache verranno eliminati.'))return;
if(!confirm('Ultima conferma: l\'operazione non si può annullare. Hai fatto un backup?'))return;
try{const regs=await navigator.serviceWorker.getRegistrations();for(const r of regs)await r.unregister();const keys=await caches.keys();for(const k of keys)await caches.delete(k);}catch{}
localStorage.clear();sessionStorage.clear();location.href=location.pathname;}
function syncConnForm(){$('cnUser').value=userEl.value;$('cnType').value=typeEl.value;$('cnToken').value=tokenEl.value;}
function renderConnStatus(){
let c=null;try{c=JSON.parse(localStorage.getItem('pwa_conn')||'null');}catch{}
const ok=!!(c&&c.ok);
$('connBadge').className='badge '+(ok?'badge-ok':'badge-fallback');
$('connBadge').textContent=ok?`🟢 Connesso come @${c.login}`:(tokenEl.value.trim()?'⚪ Token inserito, da verificare':'⚪ Non connesso');
$('connWhen').textContent=c&&c.at?`Ultima verifica: ${new Date(c.at).toLocaleString('it-IT',{dateStyle:'short',timeStyle:'short'})}`:'Mai verificato';
$('navConnLbl').textContent=`Connettori ${ok?'🟢':'⚪'}`;
$('cnKind').textContent=`Tipo di token: ${tokenKind(tokenEl.value)}`;}
async function testConnection(){
const out=$('connChecks'),rows=[];
const add=(ok,t,d)=>{rows.push(`<li class="${ok===true?'ck-ok':ok===false?'ck-ko':'ck-wr'}">${ok===true?'✅':ok===false?'❌':'⚠️'} <b>${esc(t)}</b> — ${esc(d)}</li>`);out.innerHTML=rows.join('');};
out.innerHTML='<li>Verifica in corso...</li>';
const token=tokenEl.value.trim(),account=userEl.value.trim();
let login=null,ok=false;
if(!token)add(null,'Token','Nessun token: funzionano solo le repository pubbliche, con limite basso di richieste.');
try{
const res=await fetch('https://api.github.com/user',{headers:headers(),cache:'no-store'});trackRate(res);
if(res.ok){const j=await res.json();login=j.login;ok=true;const sc=res.headers.get('x-oauth-scopes');
add(true,'Autenticazione',`@${login} · token ${tokenKind(token)}`+(sc?` · scope: ${sc}`:' · permessi per repository (fine-grained)'));}
else if(token)add(false,'Autenticazione',friendlyError(`HTTP ${res.status}`));
}catch(e){add(false,'Rete',friendlyError(e.message));}
if(!account&&!login){add(false,'Account','Inserisci username o organizzazione.');}
else{
try{
const repos=await listRepos(account||login,typeEl.value);const s=summarizePerms(repos);
add(true,'Lettura repository',`${s.total} repository, di cui ${s.private} private e ${s.pages} con Pages`);
if(s.push===s.total&&s.total)add(true,'Scrittura (indicativa)','GitHub indica permesso di scrittura su tutte le repository.');
else if(s.push)add(null,'Scrittura (indicativa)',`Scrittura su ${s.push}/${s.total}. Senza: ${s.noPush.slice(0,6).join(', ')}${s.noPush.length>6?'…':''}`);
else add(null,'Scrittura (indicativa)','Nessuna repository risulta scrivibile con questo token.');
add(null,'Nota sul token','Con i token fine-grained serve Contents: Read and write; la prova definitiva è il primo caricamento ZIP su un branch di prova.');
const p=repos.find(r=>r.has_pages);
if(p){try{await api(`https://api.github.com/repos/${p.owner.login}/${p.name}/pages`);add(true,'Lettura Pages',`ok su ${p.name}`);}catch(e){add(false,'Lettura Pages',friendlyError(e.message));}}
}catch(e){add(false,'Lettura repository',friendlyError(e.message));}}
if(RATE)add(RATE.rem<100?null:true,'Limite API',`${RATE.rem}/${RATE.lim} richieste rimaste`);
localStorage.setItem('pwa_conn',JSON.stringify({ok,login,at:Date.now()}));
renderConnStatus();return ok;}
async function connectGithub(){
userEl.value=$('cnUser').value.trim();typeEl.value=$('cnType').value;
if($('cnToken').value.trim())tokenEl.value=$('cnToken').value.trim();
storeSettings();
const ok=await testConnection();
if(ok){statsEl.textContent='GitHub collegato: carico le app...';loadAll(true);}}
function disconnectGithub(){wipeToken();localStorage.removeItem('pwa_conn');$('cnToken').value='';$('connChecks').innerHTML='<li>Token rimosso da questo dispositivo.</li>';renderConnStatus();}
window.addEventListener('hashchange',route);
renderConnStatus();route();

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
const res=await ghFetch(url,{method,headers:{...headers(),'Content-Type':'application/json'},body:JSON.stringify(body)});
if(!res.ok){let m=`HTTP ${res.status}`;try{const j=await res.json();if(j.message)m+=`: ${j.message}`}catch{};throw new Error(m);}
return res.json();}
function logEvent(type,repo,detail){let L=[];try{L=JSON.parse(localStorage.getItem('pwa_log')||'[]');}catch{}L.unshift({at:Date.now(),type,repo,detail});localStorage.setItem('pwa_log',JSON.stringify(L.slice(0,60)));}
function showLog(){let L=[];try{L=JSON.parse(localStorage.getItem('pwa_log')||'[]');}catch{}
$('logList').textContent=L.length?L.map(x=>`${new Date(x.at).toLocaleString('it-IT',{dateStyle:'short',timeStyle:'short'})}  ${x.type}  ${x.repo||''}  ${x.detail||''}`).join('\n'):'Nessuna azione registrata.';$('logDlg').showModal();}
function clearLog(){localStorage.removeItem('pwa_log');$('logList').textContent='Nessuna azione registrata.';}
function pickZip(owner,name){
if(!tokenEl.value.trim()){alertEl.textContent='Per caricare un ZIP serve un token GitHub con permesso di scrittura (Contents: Read and write, oppure scope repo).';alertEl.style.display='block';return;}
UP={owner,name};$('upFile').click();}
function loadJob(o,n){try{return JSON.parse(localStorage.getItem(`pwa_upjob_${o}/${n}`)||'null');}catch{return null;}}
function upTargets(){
if(!UP)return[];
const strip=$('upStrip').checked?UP.root:'';
const dir=$('upDir').value.trim().replace(/^\/+|\/+$/g,'');
return UP.files.map(e=>{let p=e.name;if(strip&&p.startsWith(strip))p=p.slice(strip.length);return{entry:e,path:(dir?dir+'/':'')+p};});}
function upPlan(){return diffPlan(UP.existing,upTargets(),{del:$('upDel').checked,dir:$('upDir').value});}
function renderUpPreview(){
if(!UP)return;
const t=upTargets(),p=upPlan();
const rc=Object.keys(resumableBlobs(loadJob(UP.owner,UP.name),UP.fp,UP.branch,t.map(x=>x.path),Date.now())).length;
$('upCount').textContent=(rc?`♻️ ${rc} file già caricati in precedenza (ripresa) · `:'')+(UP.existing?`🆕 ${p.added.length} nuovi · ✏️ ${p.overwritten.length} sovrascritti · 🗑️ ${p.deleted.length} eliminati`:`${t.length} file da pubblicare (elenco esistente non disponibile)`);
const ow=new Set(p.overwritten);
const lines=t.slice(0,25).map(x=>`${UP.existing?(ow.has(x.path)?'✏️':'🆕'):'•'} ${x.path}`);
if(t.length>25)lines.push(`... e altri ${t.length-25} file`);
p.deleted.slice(0,10).forEach(x=>lines.push(`🗑️ ${x}`));
if(p.deleted.length>10)lines.push(`... e altri ${p.deleted.length-10} da eliminare`);
$('upList').textContent=lines.join('\n');
$('upBranchRow').style.display=$('upBranchChk').checked?'block':'none';}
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
const branch=(d&&d.branch)||'main';
const fp=await sha256hex(u8);
UP={...UP,fp,u8,files,root:commonRoot(files.map(e=>e.name)),branch,zipName:f.name,existing:null};
$('upTitle').textContent=`Carica ZIP in ${UP.owner}/${UP.name}`;
$('upInfo').textContent=`${f.name} · ${(f.size/1024).toFixed(0)} KB · branch «${branch}»`;
$('upStrip').checked=!!UP.root;$('upStripLbl').style.display=UP.root?'flex':'none';$('upStripName').textContent=UP.root;
$('upDir').value='';$('upDel').checked=false;$('upBranchChk').checked=false;$('upBranch').value=`zip-${new Date().toISOString().slice(0,10)}`;
$('upMsg').value=`Aggiornamento da ZIP: ${f.name}`;$('upProg').textContent='Controllo file esistenti...';$('upBar').value=0;$('upGo').disabled=false;
$('upDlg').showModal();renderUpPreview();
try{
const base=`https://api.github.com/repos/${UP.owner}/${UP.name}`;
const ref=await api(`${base}/git/ref/heads/${encodeURIComponent(branch)}`);
const pc=await api(`${base}/git/commits/${ref.object.sha}`);
const tr=await api(`${base}/git/trees/${pc.tree.sha}?recursive=1`);
UP.existing=(tr.tree||[]).filter(x=>x.type==='blob').map(x=>({path:x.path,size:x.size}));
$('upProg').textContent=tr.truncated?'⚠️ Elenco file molto grande: il confronto potrebbe essere incompleto.':'';
}catch(e){$('upProg').textContent=`Confronto non disponibile: ${friendlyError(e.message)}`;}
renderUpPreview();
}catch(e){alertEl.textContent=`ZIP non utilizzabile: ${e.message}`;alertEl.style.display='block';UP=null;}}
function closeUp(){$('upDlg').close();}
async function runUpload(){
if(!UP)return;
const owner=UP.owner,name=UP.name,branch=UP.branch,u8=UP.u8,base=`https://api.github.com/repos/${owner}/${name}`;
const targets=upTargets(),wantDel=$('upDel').checked,newBranch=$('upBranchChk').checked?$('upBranch').value.trim().replace(/[^A-Za-z0-9._\/-]+/g,'-'):'';
if($('upBranchChk').checked&&!newBranch){$('upProg').textContent='❌ Inserisci il nome del nuovo branch.';return;}
const go=$('upGo'),prog=$('upProg'),bar=$('upBar');go.disabled=true;
try{
prog.textContent='Lettura del branch...';
const ref=await api(`${base}/git/ref/heads/${encodeURIComponent(branch)}`);
const parent=ref.object.sha;
const pc=await api(`${base}/git/commits/${parent}`);
let existing=UP.existing;
if(wantDel){const tr=await api(`${base}/git/trees/${pc.tree.sha}?recursive=1`);if(tr.truncated)throw new Error('elenco file troppo grande per eliminare in sicurezza');existing=(tr.tree||[]).filter(x=>x.type==='blob').map(x=>({path:x.path,size:x.size}));}
const plan=diffPlan(existing,targets,{del:wantDel,dir:$('upDir').value});
let summary=`Pubblicare ${targets.length} file in ${owner}/${name}`+(newBranch?` sul NUOVO branch «${newBranch}»`:` (branch ${branch})`)+`?\n`;
if(existing)summary+=`Nuovi: ${plan.added.length} · Sovrascritti: ${plan.overwritten.length}`+(wantDel?` · Eliminati: ${plan.deleted.length}`:'')+`\n`;
if(!confirm(summary)){go.disabled=false;return;}
if(wantDel&&plan.deleted.length&&!confirm(`ATTENZIONE: verranno eliminati ${plan.deleted.length} file non presenti nello ZIP. Confermi?`)){go.disabled=false;return;}
const jobKey=`pwa_upjob_${owner}/${name}`;
const reuse=resumableBlobs(loadJob(owner,name),UP.fp,branch,targets.map(t=>t.path),Date.now());
const blobs={...reuse};
const saveJob=()=>{try{localStorage.setItem(jobKey,JSON.stringify({fp:UP.fp,branch,zip:UP.zipName,at:Date.now(),blobs}));}catch{}};
const tree=[];let done=0,failed=false;const queue=[...targets];bar.max=targets.length;bar.value=0;
async function worker(){while(queue.length&&!failed){const t=queue.shift();
try{
let sha=blobs[t.path];
if(!sha){const data=await extractZipEntry(u8,t.entry);const b=await apiWrite(`${base}/git/blobs`,'POST',{content:toB64(data),encoding:'base64'});sha=b.sha;blobs[t.path]=sha;saveJob();}
tree.push({path:t.path,mode:'100644',type:'blob',sha});
done++;bar.value=done;prog.textContent=`Caricamento file ${done}/${targets.length}...`+(Object.keys(reuse).length?` (♻️ ${Object.keys(reuse).length} riusati)`:'');
}catch(e){failed=true;throw e;}}}
await Promise.all([worker(),worker(),worker(),worker()]);
if(wantDel)plan.deleted.forEach(p=>tree.push({path:p,mode:'100644',type:'blob',sha:null}));
prog.textContent='Creazione commit...';
const nt=await apiWrite(`${base}/git/trees`,'POST',{base_tree:pc.tree.sha,tree});
const msg=$('upMsg').value.trim()||`Aggiornamento da ZIP: ${UP.zipName}`;
const cm=await apiWrite(`${base}/git/commits`,'POST',{message:msg,tree:nt.sha,parents:[parent]});
if(newBranch){await apiWrite(`${base}/git/refs`,'POST',{ref:`refs/heads/${newBranch}`,sha:cm.sha});
logEvent('ZIP su branch',`${owner}/${name}`,`${newBranch}: ${targets.length} file`);
statsEl.textContent=`Creato il branch «${newBranch}» in ${name}. Controlla e unisci con una Pull Request.`;
localStorage.removeItem(`pwa_upjob_${owner}/${name}`);
prog.textContent='✅ Branch creato';
setTimeout(()=>{closeUp();refreshOne(owner,name,{});},600);}
else{await apiWrite(`${base}/git/refs/heads/${encodeURIComponent(branch)}`,'PATCH',{sha:cm.sha});
localStorage.setItem(`pwa_lastup_${owner}/${name}`,JSON.stringify({prev:parent,next:cm.sha,branch,at:Date.now(),files:targets.length}));
logEvent('ZIP caricato',`${owner}/${name}`,`${branch}: ${targets.length} file`+(wantDel?`, ${plan.deleted.length} eliminati`:''));
statsEl.textContent=`${targets.length} file pubblicati in ${name}. GitHub Pages ricostruirà il sito tra poco.`;
localStorage.removeItem(`pwa_upjob_${owner}/${name}`);
prog.textContent='✅ Pubblicato. Attendo il build di GitHub Pages...';
await waitForPagesBuild(owner,name,prog);
closeUp();
refreshOne(owner,name,{});}
}catch(e){
let m=friendlyError(e.message);
if(/HTTP (403|404)/.test(e.message))m='Il token non può scrivere su questa repository: serve Contents: Read and write (fine-grained) oppure scope repo.';
if(/HTTP 409/.test(e.message))m='Repository vuota o branch in conflitto: crea prima un commit iniziale.';
if(/HTTP 422/.test(e.message))m='Richiesta rifiutata da GitHub (es. il branch esiste già o i file salvati non sono più validi): riprova.';
const jb=loadJob(owner,name);if(/HTTP 422/.test(e.message))localStorage.removeItem(`pwa_upjob_${owner}/${name}`);
else if(jb&&jb.fp===UP.fp&&Object.keys(jb.blobs||{}).length)m+=' ♻️ Puoi riprendere: riseleziona lo stesso ZIP e i file già caricati non verranno rinviati.';
prog.textContent=`❌ ${m}`;go.disabled=false;}}
async function undoUpload(owner,name){
const key=`pwa_lastup_${owner}/${name}`;let lu=null;try{lu=JSON.parse(localStorage.getItem(key)||'null');}catch{}
if(!lu)return;
const base=`https://api.github.com/repos/${owner}/${name}`;
try{
const ref=await api(`${base}/git/ref/heads/${encodeURIComponent(lu.branch)}`);
if(ref.object.sha!==lu.next){alertEl.textContent=`Ripristino bloccato: «${lu.branch}» è cambiato dopo il caricamento ZIP. Annulla a mano da GitHub per non perdere altre modifiche.`;alertEl.style.display='block';return;}
if(!confirm(`Riportare «${lu.branch}» di ${name} allo stato precedente al caricamento ZIP del ${new Date(lu.at).toLocaleString('it-IT')}?`))return;
await apiWrite(`${base}/git/refs/heads/${encodeURIComponent(lu.branch)}`,'PATCH',{sha:lu.prev,force:true});
localStorage.removeItem(key);logEvent('Annullato ZIP',`${owner}/${name}`,lu.branch);
statsEl.textContent=`Caricamento ZIP annullato in ${name}`;refreshOne(owner,name,{});
}catch(e){alertEl.textContent=`Annullamento non riuscito: ${friendlyError(e.message)}`;alertEl.style.display='block';}}


/* ===== v30: sicurezza (password, biometria, blocco automatico) ===== */
let VAULT=null,VK=null,LOCKED=true,LOCK_MODE='unlock',LAST_ACTIVE=Date.now(),HIDDEN_AT=0,LEGACY_TOKEN='',BIO_OK=false;
function loadVault(){try{return JSON.parse(localStorage.getItem('pwa_vault')||'null');}catch{return null;}}
function saveVault(){localStorage.setItem('pwa_vault',JSON.stringify(VAULT));}
async function persistToken(t){if(!VAULT||!VK)return;try{await vaultSave(VAULT,VK,{token:t||''});saveVault();}catch(e){console.error(e);}}
function lockMs(){return(+localStorage.getItem('pwa_lock_min')||5)*60000;}
async function bioAvailable(){try{return !!(window.PublicKeyCredential&&navigator.credentials&&await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());}catch{return false;}}
function showLock(msg){
LOCKED=true;document.body.classList.add('locked');
const setup=LOCK_MODE==='setup';
$('lockScreen').style.display='flex';
$('lkTitle').textContent=setup?'Proteggi la dashboard':'Dashboard bloccata';
$('lkSub').textContent=setup?'Scegli una password (minimo 8 caratteri). Cifrerà il token GitHub su questo dispositivo. Se la dimentichi, il token va ricreato.':'Inserisci la password per sbloccare.';
$('lkPw2').style.display=setup?'block':'none';
$('lkGo').textContent=setup?'Imposta password':'Sblocca';
$('lkForgot').style.display=setup?'none':'inline';
$('lkBio').style.display=(!setup&&VAULT&&VAULT.bio&&BIO_OK)?'block':'none';
$('lkMsg').textContent=msg||'';
setTimeout(()=>{try{$('lkPw').focus();}catch{}},50);}
function hideLock(){LOCKED=false;document.body.classList.remove('locked');$('lockScreen').style.display='none';$('lkPw').value='';$('lkPw2').value='';$('lkMsg').textContent='';}
function afterUnlock(payload){
hideLock();tokenEl.value=(payload&&payload.token)||'';LAST_ACTIVE=Date.now();
localStorage.removeItem('pwa_fail');localStorage.removeItem('pwa_until');
renderConnStatus();renderSecurity();
if(userEl.value)loadAll();
checkIntegrity(true);}
async function submitLock(){
const go=$('lkGo');if(go.dataset.busy==='1')return;
go.dataset.busy='1';go.disabled=true;
try{await submitLockInner();}
catch(e){$('lkMsg').textContent=`Errore: ${e&&e.message?e.message:e}`;}
finally{go.disabled=false;go.dataset.busy='0';}}
async function submitLockInner(){
if(typeof vaultCreate!=='function'||typeof vaultUnlockPassword!=='function')throw new Error('manca il file vault.js: caricalo nella repository, poi premi «Pulisci cache».');
const pw=$('lkPw').value,msg=m=>{$('lkMsg').textContent=m;};
if(LOCK_MODE==='setup'){
if(pw.length<8)return msg('La password deve avere almeno 8 caratteri.');
if(pw!==$('lkPw2').value)return msg('Le due password non coincidono.');
msg('Creo il blocco: può richiedere qualche secondo...');
const r=await vaultCreate(pw,{token:LEGACY_TOKEN||''});
VAULT=r.vault;VK=r.vk;saveVault();
sessionStorage.removeItem('pwa_gh_token');localStorage.removeItem('pwa_gh_token_p');localStorage.removeItem('pwa_gh_remember');
LOCK_MODE='unlock';afterUnlock({token:LEGACY_TOKEN});LEGACY_TOKEN='';return;}
const until=+localStorage.getItem('pwa_until')||0;
if(Date.now()<until)return msg(`Troppi tentativi. Riprova tra ${Math.ceil((until-Date.now())/1000)} secondi.`);
if(!pw)return msg('Inserisci la password.');
msg('Verifico (qualche secondo)...');
try{const r=await vaultUnlockPassword(VAULT,pw);VK=r.vk;afterUnlock(r.payload);}
catch(e){const n=(+localStorage.getItem('pwa_fail')||0)+1;localStorage.setItem('pwa_fail',String(n));
const wait=n>=3?Math.min(300,2**(n-2)):0;if(wait)localStorage.setItem('pwa_until',String(Date.now()+wait*1000));
msg(`${e.message}.`+(wait?` Attendi ${wait} secondi.`:''));$('lkPw').value='';}}
function lockNow(){
if(!VAULT)return;
document.querySelectorAll('dialog').forEach(d=>{if(d.open)d.close();});
VK=null;tokenEl.value='';$('cnToken').value='';UP=null;LOCK_MODE='unlock';showLock();}
function forgotPassword(){
if(!confirm('Reimpostare la password?\nIl token GitHub salvato verrà CANCELLATO e dovrai crearne o incollarne uno nuovo. Note, preferiti e loghi restano.'))return;
localStorage.removeItem('pwa_vault');localStorage.removeItem('pwa_fail');localStorage.removeItem('pwa_until');localStorage.removeItem('pwa_conn');
VAULT=null;VK=null;LEGACY_TOKEN='';LOCK_MODE='setup';showLock();}
async function bioGet(credId,prfSalt){
const a=await navigator.credentials.get({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),rpId:location.hostname,allowCredentials:[{type:'public-key',id:credId}],userVerification:'required',timeout:60000,extensions:{prf:{eval:{first:prfSalt}}}}});
const r=a.getClientExtensionResults();
if(!(r.prf&&r.prf.results&&r.prf.results.first))throw new Error('PRF_NON_SUPPORTATO');
return new Uint8Array(r.prf.results.first);}
async function unlockBio(){
try{const b=VAULT.bio;
if(!b)throw new Error('Biometria non attiva');
if(b.mode==='quick'){
if(!(await bioAvailable()))throw new Error('Biometria non disponibile');
const getOpts={publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),rpId:location.hostname,userVerification:'required',timeout:60000}};
if(b.credId)getOpts.publicKey.allowCredentials=[{type:'public-key',id:b64dec(b.credId)}];
await navigator.credentials.get(getOpts);
const r=await vaultUnlockQuick(VAULT);VK=r.vk;afterUnlock(r.payload);return;}
const out=await bioGet(b64dec(b.credId),b64dec(b.prfSalt));
const r=await vaultUnlockBio(VAULT,out);VK=r.vk;afterUnlock(r.payload);}
catch(e){$('lkMsg').textContent=e.name==='NotAllowedError'?'Sblocco biometrico annullato. Usa la password.':'Biometria non riuscita. Usa la password.';}}
async function enableBio(){
if(LOCKED||!VK)return;
const msg=m=>{$('secMsg').textContent=m;};
if(!(await bioAvailable())){msg('Questo dispositivo o browser non offre uno sblocco biometrico per le web app.');return;}
try{
const prfSalt=crypto.getRandomValues(new Uint8Array(32));
const cred=await navigator.credentials.create({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),rp:{name:'PWA Control Center',id:location.hostname},user:{id:crypto.getRandomValues(new Uint8Array(16)),name:'dashboard',displayName:'Dashboard'},pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],authenticatorSelection:{authenticatorAttachment:'platform',userVerification:'required',residentKey:'preferred'},timeout:60000,extensions:{prf:{}}}});
const ext=cred.getClientExtensionResults();
const prfOn=!!(ext.prf&&ext.prf.enabled);
let out=null,diag='PRF non richiesto';
if(prfOn){try{out=await bioGet(cred.rawId,prfSalt);diag='PRF restituito';}catch(e){out=null;diag='PRF non restituito: '+e.message;}}
const credIdB64=b64enc(new Uint8Array(cred.rawId));
if(out){await vaultAddBio(VAULT,VK,credIdB64,b64enc(prfSalt),out);saveVault();msg('✅ Sblocco biometrico attivato (PRF).');BIO_OK=true;}
else{try{await vaultAddQuick(VAULT,VK,credIdB64);saveVault();msg('✅ Sblocco rapido attivato. La verifica biometrica protegge l\'apertura della dashboard; la password resta necessaria per modificare la sicurezza.');BIO_OK=true;}
catch(e){msg('Attivazione non riuscita: '+e.message);}}
$('bioDiag').textContent='Diagnostica: '+(prfOn?'PRF richiesto · ':'PRF non dichiarato · ')+diag;
}catch(e){msg(`Attivazione non riuscita: ${e.name==='NotAllowedError'?'operazione annullata':e.message}`);
$('bioDiag').textContent='Diagnostica: errore '+(e.name||'sconosciuto')+' · '+(e.message||'');}
renderSecurity();}
function disableBio(){if(VAULT){VAULT.bio=null;saveVault();}try{localStorage.removeItem('pwa_bio_bk');}catch{}$('secMsg').textContent='Sblocco biometrico disattivato.';renderSecurity();}
async function changePassword(){
if(LOCKED||!VK)return;
const p1=prompt('Nuova password (minimo 8 caratteri):');if(p1===null)return;
if(p1.length<8){$('secMsg').textContent='Password troppo corta.';return;}
const p2=prompt('Ripeti la nuova password:');if(p1!==p2){$('secMsg').textContent='Le password non coincidono.';return;}
await vaultChangePassword(VAULT,VK,p1);saveVault();$('secMsg').textContent='✅ Password cambiata.';logEvent('Sicurezza','','password cambiata');}
function setLockMin(v){localStorage.setItem('pwa_lock_min',String(v));renderSecurity();}
function renderSecurity(){
const el=$('secStatus');if(!el)return;
const bio=VAULT&&VAULT.bio;
el.textContent=`🔐 Protezione attiva · Auto-blocco: ${(+localStorage.getItem('pwa_lock_min')||5)} min · Sblocco biometrico: ${bio?'attivo':'non attivo'}`;
$('bioBtn').textContent=bio?'👆 Disattiva sblocco biometrico':'👆 Attiva sblocco biometrico';
$('bioBtn').onclick=bio?disableBio:enableBio;
$('lockSel').value=String(+localStorage.getItem('pwa_lock_min')||5);}
function checkFiles(){
const issues=[];
if(typeof vaultCreate!=='function')issues.push('vault.js mancante');
try{if(typeof getComputedStyle==='function'){const v=(getComputedStyle(document.documentElement).getPropertyValue('--css-v')||'').replace(/["'\s]/g,'');if(v!=='34.1')issues.push('style.css non aggiornato');}}catch{}
$('lkFiles').textContent=issues.length?`⚠️ ${issues.join(' · ')}. Carica tutti i file della v34.1 e premi «Pulisci cache».`:'';
return issues;}
window.addEventListener('error',e=>{if(LOCKED&&$('lkMsg'))$('lkMsg').textContent='Errore: '+(e.message||'sconosciuto');});
window.addEventListener('unhandledrejection',e=>{if(LOCKED&&$('lkMsg'))$('lkMsg').textContent='Errore: '+((e.reason&&e.reason.message)||e.reason||'sconosciuto');});
function initLock(){
checkFiles();
VAULT=loadVault();
LEGACY_TOKEN=sessionStorage.getItem('pwa_gh_token')||localStorage.getItem('pwa_gh_token_p')||'';
LOCK_MODE=VAULT?'unlock':'setup';
showLock();
bioAvailable().then(ok=>{BIO_OK=ok;if(LOCKED)showLock($('lkMsg').textContent);});
['pointerdown','keydown','touchstart','scroll'].forEach(ev=>window.addEventListener(ev,()=>{LAST_ACTIVE=Date.now();},{passive:true}));
setInterval(()=>{if(!LOCKED&&VAULT&&Date.now()-LAST_ACTIVE>lockMs())lockNow();},10000);
document.addEventListener('visibilitychange',()=>{
if(document.visibilityState==='hidden'){HIDDEN_AT=Date.now();}
else if(!LOCKED&&HIDDEN_AT&&Date.now()-HIDDEN_AT>lockMs())lockNow();});}

/* ===== v32: più usate, scorciatoie, riepilogo, integrità ===== */
function usageOf(d){try{return (JSON.parse(localStorage.getItem(`pwa_use_${d.owner}/${d.name}`))||{}).n||0;}catch{return 0;}}
function trackUse(key){const k='pwa_use_'+key;let u={n:0,last:0};try{u=JSON.parse(localStorage.getItem(k))||u;}catch{}u.n=(u.n||0)+1;u.last=Date.now();localStorage.setItem(k,JSON.stringify(u));}
function renderTopUsed(iconsView){
const box=$('topUsed');if(!box)return;
const top=DATA.filter(d=>d.pagesOk).map(d=>({d,n:usageOf(d)})).filter(x=>x.n>0).sort((a,b)=>b.n-a.n).slice(0,6);
if(iconsView||!top.length){box.style.display='none';box.innerHTML='';return;}
box.style.display='block';box.innerHTML='<div class="meta" style="margin:.2rem 0 .4rem">⭐ Più usate</div><div class="top-row"></div>';
const row=box.querySelector('.top-row');if(!row)return;
top.forEach(x=>row.appendChild(renderTile(x.d,{})));}
function maybeOpen(){
if(!PENDING_OPEN||LOCKED)return;
const d=DATA.find(x=>`${x.owner}/${x.name}`===PENDING_OPEN);if(!d)return;
PENDING_OPEN='';trackUse(`${d.owner}/${d.name}`);
const url=d.pagesOk?d.liveUrl:d.html_url;
try{history.replaceState(null,'',location.pathname);}catch{}
location.href=url;}
async function copyShortcut(owner,name){
const url=`${location.origin}${location.pathname}?open=${encodeURIComponent(owner+'/'+name)}`;
try{if(navigator.share){await navigator.share({title:name,url});}else{await navigator.clipboard.writeText(url);}
statsEl.textContent=`Link di ${name} pronto. In Chrome: ⋮ → Aggiungi a schermata Home, per un'icona che apre subito l'app.`;}
catch(e){if(!e||e.name!=='AbortError')window.prompt('Copia questo link e aggiungilo alla schermata Home:',url);}}
async function exportSummary(fmt,share){
if(!DATA.length){statsEl.textContent='Nessun dato da esportare: carica prima le app.';return;}
const text=buildSummary(DATA,fmt,{fav:getFav(),group:groupOf,when:new Date().toISOString()});
const mime={csv:'text/csv',json:'application/json',md:'text/markdown'}[fmt]||'text/plain';
const name=`riepilogo-app-${new Date().toISOString().slice(0,10)}.${fmt}`;
const blob=new Blob([text],{type:mime+';charset=utf-8'});
if(share&&navigator.canShare){try{const f=new File([blob],name,{type:mime});if(navigator.canShare({files:[f]})){await navigator.share({files:[f],title:'Riepilogo app'});logEvent('Riepilogo condiviso','',fmt);return;}}catch(e){if(e&&e.name==='AbortError')return;}}
downloadBlob(blob,name);statsEl.textContent=`Riepilogo ${fmt.toUpperCase()} creato (${DATA.length} app)`;logEvent('Riepilogo esportato','',fmt);}
const INTEGRITY_FILES=['index.html','app.js','vault.js','utils.js','style.css','sw.js'];
async function computeFingerprints(){const out={};
for(const f of INTEGRITY_FILES){try{const r=await fetch('./'+f,{cache:'no-store'});if(r.ok)out[f]=await sha256hex(new Uint8Array(await r.arrayBuffer()));}catch{}}
return out;}
function loadBaseline(){try{return JSON.parse(localStorage.getItem('pwa_integrity')||'null');}catch{return null;}}
function saveBaseline(files){localStorage.setItem('pwa_integrity',JSON.stringify({files,at:Date.now(),version:APP_VERSION}));}
function renderIntegrityList(){
const el=$('integList');if(!el||!INTEG)return;
const bad=new Set((INTEG.cmp.changed||[]).concat(INTEG.cmp.added||[]));
el.textContent=INTEGRITY_FILES.map(f=>`${INTEG.cur[f]?INTEG.cur[f].slice(0,12):'(non letto)'}  ${f}${bad.has(f)?'  ⚠️ cambiato':''}`).join('\n');}
async function checkIntegrity(auto){
const bar=$('integrityBar'),st=$('integStatus');
let cur;try{cur=await computeFingerprints();}catch{return;}
if(!Object.keys(cur).length){if(st)st.textContent='Impossibile leggere i file (offline?).';return;}
let base=loadBaseline();
if(!base){saveBaseline(cur);logEvent('Integrità','','impronta iniziale salvata');base=loadBaseline();}
const cmp=compareFingerprints(base.files,cur);
INTEG={cur,cmp,base};
renderIntegrityList();
if(cmp.ok){bar.style.display='none';if(st)st.textContent=`✅ File invariati rispetto all'impronta del ${new Date(base.at).toLocaleString('it-IT',{dateStyle:'short',timeStyle:'short'})} (v${base.version}).`;return;}
const upd=base.version!==APP_VERSION,list=cmp.changed.concat(cmp.added,cmp.removed).join(', ');
bar.style.display='block';
bar.style.background=upd?'#1e3a8a':'#7f1d1d';bar.style.color=upd?'#bfdbfe':'#fecaca';
bar.innerHTML=upd?`🔄 App aggiornata da v${esc(base.version)} a v${APP_VERSION}. File cambiati: ${esc(list)}. <button class="secondary" onclick="acceptIntegrity()">Conferma aggiornamento</button>`
:`⚠️ <b>File modificati senza cambio di versione:</b> ${esc(list)}. Se non li hai cambiati tu, controlla la repository della dashboard. <button class="secondary" onclick="acceptIntegrity()">Accetta</button>`;
if(st)st.textContent=upd?'🔄 Aggiornamento rilevato: da confermare.':'⚠️ Modifiche non attese: verifica la repository.';}
function acceptIntegrity(){if(!INTEG)return;saveBaseline(INTEG.cur);logEvent('Integrità','','impronta aggiornata');INTEG.cmp=compareFingerprints(INTEG.cur,INTEG.cur);INTEG.base=loadBaseline();$('integrityBar').style.display='none';$('integStatus').textContent='✅ Impronta aggiornata.';renderIntegrityList();}
function dashRepo(){const h=location.hostname;if(!h.endsWith('.github.io'))return null;const owner=h.split('.')[0];return{owner,repo:location.pathname.split('/')[1]||`${owner}.github.io`};}
async function verifyIntegrityManual(){
await checkIntegrity(false);
const r=dashRepo(),el=$('integCommits');if(!el)return;
if(!r){el.textContent='Cronologia commit non disponibile: la dashboard non è su github.io.';return;}
el.textContent='Leggo gli ultimi commit...';const lines=[];
for(const f of INTEGRITY_FILES){try{const c=await api(`https://api.github.com/repos/${r.owner}/${r.repo}/commits?path=${encodeURIComponent(f)}&per_page=1`);
if(c&&c.length)lines.push(`${f}: ${new Date(c[0].commit.author.date).toLocaleString('it-IT',{dateStyle:'short',timeStyle:'short'})} · ${c[0].commit.author.name} · ${String(c[0].commit.message).split('\n')[0].slice(0,60)}`);}
catch(e){lines.push(`${f}: ${friendlyError(e.message)}`);}}
el.textContent=lines.join('\n');}

initLock();
