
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
global.window=global;global.history={replaceState(){}};global.location={search:'?filter=problems&q=vor'};
global.navigator={onLine:true};
const store={};global.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=String(v),removeItem:k=>delete store[k],key:i=>Object.keys(store)[i],get length(){return Object.keys(store).length}};
const ss={pwa_gh_token:'ghp_legacy_secret'};global.sessionStorage={getItem:k=>ss[k]??null,setItem(k,v){ss[k]=v},removeItem(k){delete ss[k]}};
global.addEventListener=()=>{};
store.pwa_gh_user='demo';
const repos=[{id:1,name:'Vortex-Study',owner:{login:'demo'},private:false,has_pages:true,homepage:'',default_branch:'main',html_url:'https://github.com/demo/Vortex-Study'}];
global.confirm=()=>true;const calls=[];global.fetch=async(url,o)=>{const u=String(url);if(o&&o.method)calls.push(o.method+' '+u.replace('https://api.github.com/repos/demo/Vortex-Study',''));const H={get:k=>({'x-ratelimit-remaining':'4900','x-ratelimit-limit':'5000'})[k]??null};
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
const src=fs.readFileSync(require('path').join(__dirname,'..','app.js'),'utf8');
(0,eval)(src+';globalThis.__D=()=>[DATA,RATE];globalThis.__U=async(z)=>{els.upDel=els.upDel||{};const u8=new Uint8Array(await z.arrayBuffer());const files=usableZipEntries(parseZip(u8));UP={owner:\'demo\',name:\'Vortex-Study\',u8,files,root:commonRoot(files.map(e=>e.name)),branch:\'main\',zipName:\'t.zip\',existing:[{path:\'index.html\',size:3}]};document.getElementById(\'upStrip\').checked=true;document.getElementById(\'upDel\').checked=true;renderUpPreview();await runUpload();await undoUpload(\'demo\',\'Vortex-Study\');localStorage.setItem(\'pwa_view\',\'icons\');applyView();};');
(async()=>{const $=id=>document.getElementById(id);
$('lkPw').value='password-test';$('lkPw2').value='password-test';await submitLock();
const vaultTxt=localStorage.getItem('pwa_vault');
console.log('T1 vault senza token in chiaro:',!vaultTxt.includes('ghp_legacy_secret'),'| legacy rimosso:',sessionStorage.getItem('pwa_gh_token')===null,'| token in memoria:',$('tokenInput').value==='ghp_legacy_secret');
lockNow();console.log('T2 dopo blocco token in memoria vuoto:',$('tokenInput').value==='', 'overlay:',$('lockScreen').style.display);
$('lkPw').value='sbagliata';await submitLock();console.log('T3 msg:',$('lkMsg')._h,'| ancora bloccato:',$('lockScreen').style.display==='flex');
$('lkPw').value='password-test';await submitLock();console.log('T4 sbloccato:',$('lockScreen').style.display==='none','| token ripristinato:',$('tokenInput').value==='ghp_legacy_secret');
for(let k=0;k<3;k++){lockNow();$('lkPw').value='no'+k;await submitLock();}
console.log('T5 attesa dopo 3 errori:',$('lkMsg')._h);
$('lkPw').value='password-test';await submitLock();console.log('T6 password giusta durante attesa rifiutata:',$('lockScreen').style.display==='flex');
process.exit(0);})();
setTimeout(()=>{(async()=>{const z=U.makeZip([{name:'s/index.html',data:new TextEncoder().encode('hi')},{name:'s/a.js',data:new TextEncoder().encode('x')}]);try{await __U(z);}catch(e){console.log('ERR',e.stack.split('\n').slice(0,4).join(' | '));}console.log('CALLS',calls.join(' | '));const ok=calls.filter(c=>c.startsWith('POST /git/blobs')).length===2&&calls.filter(c=>c.startsWith('PATCH')).length===2;console.log('LOG',localStorage.getItem('pwa_log'));console.log('PROG',els.upProg&&els.upProg._h,'CNT',els.upCount&&els.upCount._h);console.log('GRIDCLS',typeof els.grid);const d0=__D()[0][0];await testConnection();const conn=String(els.connChecks._h||'');await refreshFavorites();const good=conn.includes('Autenticazione')&&conn.includes('@demo')&&d0.version==='v40.1'&&els.upProg._h.includes('Pubblicato');console.log(good?'SMOKE TEST SUPERATO':'SMOKE TEST FALLITO');process.exit(good?0:1)})();const [DATA,RATE]=__D();console.log('DATA',JSON.stringify(DATA.map(d=>({n:d.name,v:d.version,s:d.source,p:d.problems}))));console.log('RATE',JSON.stringify(RATE));},3500);
