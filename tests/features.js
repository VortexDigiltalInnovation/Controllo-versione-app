
const fs=require('fs');
const V=require(require('path').join(__dirname,'..','vault.js'));const U=require(require('path').join(__dirname,'..','utils.js'));
// zip file test
(async()=>{
const b=U.makeZip([{name:'a.zip',data:new Uint8Array([1,2,3,4])},{name:'b.zip',data:new TextEncoder().encode('hello')}]);
fs.writeFileSync('/tmp/t.zip',Buffer.from(await b.arrayBuffer()));
})();
function el(){const e=new Proxy(function(){},{get(t,k){if(k==='style')return t._s||(t._s={});if(k==='classList')return{toggle(){},add(){},remove(){}};if(k==='dataset')return t._d||(t._d={});if(k==='value')return t._v??'';if(k==='checked')return t._c??false;if(k==='isConnected')return true;if(k==='querySelector')return()=>null;if(k==='append'||k==='appendChild'||k==='remove'||k==='click')return()=>{};if(k==='innerHTML'||k==='textContent')return t._h??'';if(k===Symbol.toPrimitive)return()=>'';return t[k]},set(t,k,v){if(k==='value')t._v=v;else if(k==='checked')t._c=v;else if(k==='innerHTML'||k==='textContent')t._h=v;else t[k]=v;return true},apply(){return undefined}});return e;}
const els=globalThis.els={};
global.document={addEventListener(){},visibilityState:'visible',getElementById:id=>els[id]||(els[id]=el()),querySelectorAll:()=>[],createElement:()=>el(),body:el(),documentElement:{classList:{toggle(){}}},title:''};
global.window=global;global.history={replaceState(){}};global.location={search:'?open=demo%2FVortex-Study',hostname:'demo.github.io',pathname:'/dash/'};
global.navigator={onLine:true};
const store={};global.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=String(v),removeItem:k=>delete store[k],key:i=>Object.keys(store)[i],get length(){return Object.keys(store).length}};
global.sessionStorage={getItem:()=>null,setItem(){},removeItem(){}};
global.addEventListener=()=>{};
store.pwa_gh_user='demo';
const repos=[{id:1,name:'Vortex-Study',owner:{login:'demo'},private:false,has_pages:true,homepage:'',default_branch:'main',html_url:'https://github.com/demo/Vortex-Study'}];
global.confirm=()=>true;const calls=[];global.fetch=async(url,o)=>{const u=String(url);if(global.__hook){const r=await global.__hook(u,o);if(r)return r;}if(o&&o.method)calls.push(o.method+' '+u.replace('https://api.github.com/repos/demo/Vortex-Study',''));const H={get:k=>({'x-ratelimit-remaining':'4900','x-ratelimit-limit':'5000'})[k]??null};
const ok=(j)=>({ok:true,status:200,headers:H,json:async()=>j,text:async()=>typeof j==='string'?j:JSON.stringify(j)});
if(u.endsWith('/user'))return {ok:true,status:200,headers:{get:k=>({'x-oauth-scopes':'repo','x-ratelimit-remaining':'4800','x-ratelimit-limit':'5000'})[k]??null},json:async()=>({login:'demo'}),text:async()=>''};if(u.includes('/git/trees/t0'))return ok({tree:[{type:'blob',path:'index.html',size:3},{type:'blob',path:'old.txt',size:1}]});if(u.includes('/git/ref/heads'))return ok({object:{sha:calls.some(c=>c.startsWith('PATCH'))?'c1':'p1'}});if(u.includes('/git/commits/p1'))return ok({tree:{sha:'t0'}});if(u.endsWith('/git/blobs'))return ok({sha:'b'+Math.random()});if(u.endsWith('/git/trees'))return ok({sha:'t1'});if(u.endsWith('/git/commits'))return ok({sha:'c1'});if(u.includes('/git/refs/heads'))return ok({});if(u.endsWith('/repos/demo/Vortex-Study'))return ok(repos[0]);if(u.includes('/users/demo/repos'))return ok(repos);
if(u.endsWith('/pages'))return ok({html_url:'https://demo.github.io/Vortex-Study/'});
if(u.includes('/commits'))return ok([{sha:'abc1234',commit:{author:{date:new Date().toISOString()},message:'msg <b>'}}]);
if(u.includes('/pages/builds/latest'))return ok({status:'built',updated_at:''});
if(u.includes('/git/trees'))return ok({tree:[{type:'blob',path:'vs/shell.js'}]});
if(u.includes('/contents/'))return ok("window.AlgorShell.version = '40.1';");
if(u.endsWith('manifest.json'))return ok({icons:[{src:'i192.png',sizes:'192x192'}]});
if(u.includes('github.io'))return {ok:false,status:404,headers:H,text:async()=>''};
return {ok:false,status:404,headers:H,json:async()=>({}),text:async()=>''};};
Object.assign(globalThis,U,V);

const path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');
(0,eval)(src+';globalThis.__X={get DATA(){return DATA},setUP(v){UP=v}};');
const results=[];const T=(n,c,d)=>{results.push(c);console.log(c?'PASS':'FAIL',n,c?'':(d||''));};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
URL.createObjectURL=b=>{global.__blob=b;return 'blob:x';};
(async()=>{
const $=id=>document.getElementById(id);
$('lkPw').value='password-test';$('lkPw2').value='password-test';await submitLock();
for(let i=0;i<50&&!__X.DATA.length;i++)await sleep(100);
T('App caricata dopo lo sblocco',__X.DATA.length===1);
T('Scorciatoia ?open= apre l\'app',location.href==='https://demo.github.io/Vortex-Study/',String(location.href));
// --- limiti API
let n=0;const t0=Date.now();
global.__hook=async u=>{if(u.endsWith('/repos/demo/Vortex-Study')&&n++===0)return{ok:false,status:429,headers:{get:k=>({'retry-after':'1'})[k]??null},json:async()=>({}),text:async()=>''};};
const r1=await api('https://api.github.com/repos/demo/Vortex-Study');
T('Limite API: attesa e nuovo tentativo',r1.name==='Vortex-Study'&&Date.now()-t0>=900,`${Date.now()-t0}ms`);
let m=0;global.__hook=async u=>{if(u.endsWith('/repos/demo/Vortex-Study')&&m++<2)throw new TypeError('Failed to fetch');};
const r2=await api('https://api.github.com/repos/demo/Vortex-Study');
T('Errore di rete: due nuovi tentativi',r2.name==='Vortex-Study'&&m===3,`tentativi ${m}`);
let w=0;global.__hook=async u=>{if(u.endsWith('/repos/demo/Vortex-Study')){w++;return{ok:false,status:403,headers:{get:()=>null},json:async()=>({message:'Resource not accessible'}),text:async()=>''};}};
let e3='';try{await api('https://api.github.com/repos/demo/Vortex-Study');}catch(e){e3=e.message;}
T('403 di permessi: nessun nuovo tentativo',w===1&&e3.startsWith('HTTP 403'),`${w} ${e3}`);
global.__hook=null;
// --- ripresa
const enc=s=>new TextEncoder().encode(s);
const zb=makeZip([1,2,3,4].map(i=>({name:`f${i}.txt`,data:enc('contenuto '+i)})));
const u8=new Uint8Array(await zb.arrayBuffer());
const files=usableZipEntries(parseZip(u8)),fp=await sha256hex(u8);
const setUp=()=>__X.setUP({owner:'demo',name:'Vortex-Study',u8,files,root:'',branch:'main',zipName:'t.zip',existing:[],fp});
setUp();calls.length=0;let b=0;
global.__hook=async u=>{if(u.endsWith('/git/blobs')&&++b>2)return{ok:false,status:400,headers:{get:()=>null},json:async()=>({message:'Bad'}),text:async()=>''};};
await runUpload();
const job=JSON.parse(localStorage.getItem('pwa_upjob_demo/Vortex-Study')||'null');
T('Interruzione: job salvato con i file già caricati',job&&Object.keys(job.blobs).length===2,JSON.stringify(job&&Object.keys(job.blobs)));
T('Interruzione: messaggio di ripresa',String($('upProg')._h).includes('Puoi riprendere'),String($('upProg')._h));
global.__hook=null;calls.length=0;setUp();
await runUpload();
const posted=calls.filter(c=>c.startsWith('POST /git/blobs')).length;
T('Ripresa: rinviati solo i file mancanti',posted===2,`rinviati ${posted}`);
T('Ripresa: pubblicazione completata e job rimosso',String($('upProg')._h).includes('Pubblicato')&&!localStorage.getItem('pwa_upjob_demo/Vortex-Study'));
// --- integrità
const dir=path.join(__dirname,'..');let tamper=false;
global.__hook=async u=>{if(u.startsWith('./')){const f=path.join(dir,u.slice(2));if(!fs.existsSync(f))return{ok:false,status:404};let buf=fs.readFileSync(f);if(tamper&&u==='./app.js')buf=Buffer.concat([buf,Buffer.from('//x')]);return{ok:true,status:200,arrayBuffer:async()=>buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength)};}};
await checkIntegrity(true);
T('Integrità: impronta iniziale salvata',!!localStorage.getItem('pwa_integrity')&&$('integrityBar').style.display==='none');
tamper=true;await checkIntegrity(true);
T('Integrità: modifica rilevata',String($('integrityBar')._h).includes('File modificati senza cambio di versione')&&String($('integrityBar')._h).includes('app.js'),String($('integrityBar')._h));
acceptIntegrity();await checkIntegrity(true);
T('Integrità: dopo "Accetta" torna ok',$('integrityBar').style.display==='none');
const bl=JSON.parse(localStorage.getItem('pwa_integrity'));bl.version='31.0.0';localStorage.setItem('pwa_integrity',JSON.stringify(bl));tamper=false;await checkIntegrity(true);
T('Integrità: aggiornamento di versione da confermare',String($('integrityBar')._h).includes('App aggiornata da v31.0.0'),String($('integrityBar')._h));
global.__hook=null;
// --- riepilogo, più usate
await exportSummary('csv');const txt=await global.__blob.text();
T('Riepilogo CSV esportato',txt.includes('Vortex-Study')&&txt.includes('app;account;versione'));
trackUse('demo/Vortex-Study');trackUse('demo/Vortex-Study');
T('Più usate: conteggio (1 dal link + 2 manuali)',JSON.parse(localStorage.getItem('pwa_use_demo/Vortex-Study')).n===3);
renderTopUsed(false);T('Più usate: sezione mostrata',String($('topUsed')._h).includes('Più usate'));
const bad=results.filter(x=>!x).length;console.log(bad?`FEATURES TEST FALLITO (${bad})`:'FEATURES TEST SUPERATO');process.exit(bad?1:0);
})();
