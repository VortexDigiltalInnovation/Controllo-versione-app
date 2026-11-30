/* utils.js - funzioni pure, testabili anche in Node */
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function norm(v){if(!v)return null;const s=String(v);let m=s.match(/v?(\d+(?:[._-]\d+)+)/i)||s.match(/v?(\d+)/i);return m?`v${m[1].replace(/[-_]/g,'.')}`:null;}
function fromJson(t){try{const o=JSON.parse(t);for(const k of ['version','appVersion','APP_VERSION','ver','tag_name']){if(o[k]){const n=norm(o[k]);if(n)return n;}}}catch{}return null;}
function fromText(t){
if(!t)return null;
const direct=[/APP_VERSION\s*=\s*['"]([^'"]+)['"]/i,/VS_VERSION\s*=\s*['"]([^'"]+)['"]/i,/window\.AlgorShell\.version\s*=\s*['"]([^'"]+)['"]/i,/(?:const|let|var)\s+VERSION\s*=\s*['"]([^'"]+)['"]/i,/"(?:APP_VERSION|appVersion|version)"\s*:\s*["']([^"']+)["']/i];
for(const rx of direct){const m=t.match(rx);if(m){const n=norm(m[1]);if(n)return n;}}
const g=t.match(/\b(?:versione|version)\s*[:=]?\s*['"]?v?(\d+(?:\.\d+){1,3})\b/i);return g?norm(g[1]):null;}
function fromName(n){const m=String(n).match(/[-_\s]v?(\d+(?:[._-]\d+)+)/i);return m?norm(m[1]):null;}
function parseBy(path,t){return (path.endsWith('.json')||path.endsWith('.webmanifest'))?fromJson(t):fromText(t);}


function cfgVersion(text,variable){
if(!text||!variable)return null;
const name=variable.trim().replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const rx=new RegExp(name+'["\']?\\s*[:=]\\s*["\']?[^"\'\\n]*?v?(\\d+(?:[._-]\\d+)*)','i');
const m=String(text).match(rx);
return m?norm(m[1]):null;}
function friendlyError(msg){
const s=String(msg||'');
if(/Failed to fetch|NetworkError|Load failed/i.test(s))return 'Rete non raggiungibile. Controlla la connessione e riprova.';
if(/rate limit/i.test(s))return s;
if(/HTTP 401/.test(s))return 'Token non valido o scaduto: creane uno nuovo e salvalo.';
if(/HTTP 403/.test(s))return 'Permessi insufficienti: al token servono lettura Contents e Pages sulla repository.';
if(/HTTP 404/.test(s))return 'Non trovato: Pages non attivo, branch inesistente o token senza accesso alla repository.';
return s;}
const _crcTable=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
function crc32(u8){let c=0xFFFFFFFF;for(let i=0;i<u8.length;i++)c=_crcTable[(c^u8[i])&0xFF]^(c>>>8);return(c^0xFFFFFFFF)>>>0;}
function makeZip(entries){
const enc=new TextEncoder(),parts=[],central=[];let offset=0;
const d=new Date(),dosTime=(d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1),dosDate=((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate();
for(const e of entries){
const name=enc.encode(e.name),data=e.data,crc=crc32(data);
const lh=new DataView(new ArrayBuffer(30));
lh.setUint32(0,0x04034b50,true);lh.setUint16(4,20,true);lh.setUint16(6,0x0800,true);lh.setUint16(8,0,true);lh.setUint16(10,dosTime,true);lh.setUint16(12,dosDate,true);lh.setUint32(14,crc,true);lh.setUint32(18,data.length,true);lh.setUint32(22,data.length,true);lh.setUint16(26,name.length,true);lh.setUint16(28,0,true);
parts.push(new Uint8Array(lh.buffer),name,data);
const ch=new DataView(new ArrayBuffer(46));
ch.setUint32(0,0x02014b50,true);ch.setUint16(4,20,true);ch.setUint16(6,20,true);ch.setUint16(8,0x0800,true);ch.setUint16(10,0,true);ch.setUint16(12,dosTime,true);ch.setUint16(14,dosDate,true);ch.setUint32(16,crc,true);ch.setUint32(20,data.length,true);ch.setUint32(24,data.length,true);ch.setUint16(28,name.length,true);ch.setUint32(42,offset,true);
central.push(new Uint8Array(ch.buffer),name);
offset+=30+name.length+data.length;}
const cdSize=central.reduce((s,p)=>s+p.length,0);
const eo=new DataView(new ArrayBuffer(22));
eo.setUint32(0,0x06054b50,true);eo.setUint16(8,entries.length,true);eo.setUint16(10,entries.length,true);eo.setUint32(12,cdSize,true);eo.setUint32(16,offset,true);
return new Blob([...parts,...central,new Uint8Array(eo.buffer)],{type:'application/zip'});}

function toB64(u8){let s='';const ch=0x8000;for(let i=0;i<u8.length;i+=ch)s+=String.fromCharCode.apply(null,u8.subarray(i,i+ch));return btoa(s);}
function pickLogo(base,manifestFile,manifestText,htmlText){
const abs=(src,from)=>{try{return new URL(src,from).href;}catch{return null;}};
if(manifestText&&manifestFile){try{
const m=JSON.parse(manifestText);const icons=(m.icons||[]).filter(i=>i&&i.src);
const sizeOf=i=>{const s=String(i.sizes||'');if(/any/i.test(s))return 192;const n=s.split(/\s+/).map(x=>parseInt(x)).filter(Boolean);return n.length?Math.max(...n):0;};
const score=i=>Math.abs(sizeOf(i)-192)+(String(i.purpose||'any').trim()==='maskable'?1000:0);
icons.sort((a,b)=>score(a)-score(b));
if(icons.length){const u=abs(icons[0].src,base+manifestFile);if(u)return u;}
}catch{}}
if(htmlText){
const links=[...String(htmlText).matchAll(/<link\b[^>]*>/gi)].map(x=>x[0]);
for(const rel of ['apple-touch-icon','icon']){
for(const l of links){
const r=l.match(/\brel=["']([^"']+)["']/i),hr=l.match(/\bhref=["']([^"']+)["']/i);
if(r&&hr&&r[1].toLowerCase().split(/\s+/).includes(rel)){const u=abs(hr[1],base);if(u)return u;}}}}
return null;}
function parseZip(u8){
const dv=new DataView(u8.buffer,u8.byteOffset,u8.byteLength);
let e=-1;for(let i=u8.length-22;i>=Math.max(0,u8.length-22-65535);i--){if(dv.getUint32(i,true)===0x06054b50){e=i;break;}}
if(e<0)throw new Error('File ZIP non valido');
const n=dv.getUint16(e+10,true),cdOff=dv.getUint32(e+16,true),dec=new TextDecoder(),out=[];
let p=cdOff;
for(let i=0;i<n;i++){
if(dv.getUint32(p,true)!==0x02014b50)throw new Error('Directory ZIP corrotta');
const flags=dv.getUint16(p+8,true),method=dv.getUint16(p+10,true),csize=dv.getUint32(p+20,true),usize=dv.getUint32(p+24,true),nl=dv.getUint16(p+28,true),el=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),off=dv.getUint32(p+42,true);
const name=dec.decode(u8.subarray(p+46,p+46+nl));
out.push({name,flags,method,csize,usize,off});p+=46+nl+el+cl;}
return out;}
async function extractZipEntry(u8,en){
if(en.flags&1)throw new Error(`${en.name}: file protetto da password`);
if(en.csize===0xFFFFFFFF||en.usize===0xFFFFFFFF)throw new Error('ZIP64 non supportato');
const dv=new DataView(u8.buffer,u8.byteOffset,u8.byteLength),p=en.off;
if(dv.getUint32(p,true)!==0x04034b50)throw new Error(`${en.name}: intestazione non valida`);
const nl=dv.getUint16(p+26,true),el=dv.getUint16(p+28,true),start=p+30+nl+el,raw=u8.subarray(start,start+en.csize);
if(en.method===0)return raw.slice();
if(en.method===8){const ds=new DecompressionStream('deflate-raw');return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(ds)).arrayBuffer());}
throw new Error(`${en.name}: compressione ${en.method} non supportata`);}
function usableZipEntries(entries){
return entries.filter(e=>!e.name.endsWith('/')&&!/(^|\/)(__MACOSX|\.git)\//.test(e.name)&&!/(^|\/)(\.DS_Store|Thumbs\.db)$/.test(e.name));}
function unsafePath(p){return /^\/|(^|\/)\.\.(\/|$)|\\|^[A-Za-z]:/.test(p);}
function commonRoot(paths){
if(!paths.length||!paths.every(p=>p.includes('/')))return '';
const first=paths[0].split('/')[0]+'/';
return paths.every(p=>p.startsWith(first))?first:'';}
function diffPlan(existing,targets,opts){
opts=opts||{};const ex=new Map((existing||[]).map(e=>[e.path,e.size]));
const tset=new Set(targets.map(t=>t.path));
const added=[],overwritten=[],deleted=[];
for(const t of targets)(ex.has(t.path)?overwritten:added).push(t.path);
if(opts.del){const dir=(opts.dir||'').replace(/^\/+|\/+$/g,''),pre=dir?dir+'/':'';
for(const p of ex.keys())if(p.startsWith(pre)&&!tset.has(p))deleted.push(p);}
return{added,overwritten,deleted};}
function tokenKind(t){t=String(t||'').trim();if(!t)return 'nessuno';if(t.startsWith('github_pat_'))return 'fine-grained';if(/^gh[pousr]_/.test(t))return t.startsWith('ghp_')?'classico':'app/OAuth';return 'sconosciuto';}
function summarizePerms(repos){
const s={total:repos.length,private:0,push:0,pages:0,noPush:[]};
for(const r of repos){if(r.private)s.private++;if(r.has_pages)s.pages++;if(r.permissions&&r.permissions.push)s.push++;else s.noPush.push(r.name);}
return s;}

function rateLimitWait(status,h,now){
const get=k=>h&&typeof h.get==='function'?h.get(k):null;
if(status!==403&&status!==429)return null;
const ra=get('retry-after');if(ra&&!isNaN(+ra))return Math.max(1000,(+ra)*1000);
if(get('x-ratelimit-remaining')==='0'){const rs=+get('x-ratelimit-reset');return rs?Math.max(1000,rs*1000-now+1000):60000;}
if(status===429)return 30000;
return null;}
function resumableBlobs(job,fp,branch,paths,now,maxAge){
maxAge=maxAge||86400000;
if(!job||job.fp!==fp||job.branch!==branch||!job.blobs||now-job.at>maxAge)return{};
const out={};for(const p of paths)if(job.blobs[p])out[p]=job.blobs[p];return out;}
async function sha256hex(u8){const d=await crypto.subtle.digest('SHA-256',u8);return [...new Uint8Array(d)].map(b=>b.toString(16).padStart(2,'0')).join('');}
function compareFingerprints(base,cur){
const changed=[],added=[],removed=[];
for(const k of Object.keys(cur)){if(!(k in base))added.push(k);else if(base[k]!==cur[k])changed.push(k);}
for(const k of Object.keys(base))if(!(k in cur))removed.push(k);
return{changed,added,removed,ok:!changed.length&&!added.length&&!removed.length};}
function csvCell(v){v=String(v??'');return /[";\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;}
function summaryRows(data,meta){meta=meta||{};
return data.map(d=>({app:d.name,account:d.owner,versione:d.version,fonte:d.source,pubblicata:d.pagesOk?'sì':'no',visibilita:d.private?'privata':'pubblica',deploy:d.deploy?d.deploy.status:'',problemi:(d.problems||[]).join(' | '),aggiornato:d.commitDate||'',preferito:meta.fav&&meta.fav.has(d.owner+'/'+d.name)?'sì':'no',gruppo:meta.group?meta.group(d):'',url:d.liveUrl||d.html_url||''}));}
function buildSummary(data,fmt,meta){
const rows=summaryRows(data,meta),when=(meta&&meta.when)||new Date().toISOString();
if(fmt==='json')return JSON.stringify({generato:when,app:rows},null,2);
if(fmt==='md'){const cols=['app','versione','pubblicata','deploy','problemi','aggiornato'];
return `# Riepilogo app\n\nGenerato: ${when}\n\n| ${cols.join(' | ')} |\n| ${cols.map(()=>'---').join(' | ')} |\n`+rows.map(r=>'| '+cols.map(c=>String(r[c]).replace(/\|/g,'/')).join(' | ')+' |').join('\n')+'\n';}
const cols=Object.keys(rows[0]||{app:'',versione:''});
return '\ufeff'+[cols.join(';'),...rows.map(r=>cols.map(c=>csvCell(r[c])).join(';'))].join('\n')+'\n';}
if(typeof module!=='undefined')module.exports={rateLimitWait,resumableBlobs,sha256hex,compareFingerprints,buildSummary,summaryRows,tokenKind,summarizePerms,diffPlan,toB64,pickLogo,parseZip,extractZipEntry,usableZipEntries,unsafePath,commonRoot,esc,norm,fromJson,fromText,fromName,parseBy,cfgVersion,friendlyError,crc32,makeZip};
