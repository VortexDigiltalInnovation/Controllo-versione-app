/* tests.js - eseguibili in tests.html o in Node */
async function runTests(){
const R=[];const eq=(n,a,b)=>R.push({name:n,ok:a===b,detail:`atteso ${b}, ottenuto ${a}`});
eq('VortexHub APP_VERSION',fromText("const APP_VERSION = '2.25.4';"),'v2.25.4');
eq('VortexHub sw VERSION',fromText("const VERSION = 'unica-v2-25-4';"),'v2.25.4');
eq('Vortex Study sw VERSION',fromText("const VERSION = 'vortex-study-v40.1-aurora';"),'v40.1');
eq('Vortex Study VS_VERSION',fromText("const VS_VERSION='40.1';"),'v40.1');
eq('AlgorShell.version',fromText("window.AlgorShell.version = '40.1';"),'v40.1');
eq('JSON version',fromJson('{"version":"15.0.0"}'),'v15.0.0');
eq('JSON non valido',fromJson('non json'),null);
eq('Nome file',fromName('Home_v2.3_final.zip'),'v2.3');
eq('Nessuna versione',fromText('<html>niente</html>'),null);
eq('Regola variabile punto',cfgVersion("window.AlgorShell.version = '40.1';",'window.AlgorShell.version'),'v40.1');
eq('Regola VS_VERSION',cfgVersion("const VS_VERSION='40.1';",'VS_VERSION'),'v40.1');
eq('Regola assente',cfgVersion("const X=1;",'VS_VERSION'),null);
eq('Escape HTML',esc('<b>"x"</b>'),'&lt;b&gt;&quot;x&quot;&lt;/b&gt;');
eq('Errore 404',friendlyError('HTTP 404').startsWith('Non trovato'),true);
eq('Errore rete',friendlyError('Failed to fetch').startsWith('Rete'),true);
eq('CRC32',crc32(new TextEncoder().encode('123456789')),0xCBF43926);
const blob=makeZip([{name:'a.txt',data:new TextEncoder().encode('ciao')},{name:'b.txt',data:new TextEncoder().encode('mondo')}]);
const u=new Uint8Array(await blob.arrayBuffer());const dv=new DataView(u.buffer);
eq('ZIP firma',dv.getUint32(0,true),0x04034b50);
eq('ZIP voci',dv.getUint16(u.length-22+10,true),2);

eq('Logo da manifest (192 preferito)',pickLogo('https://x.github.io/app/','manifest.json','{"icons":[{"src":"i512.png","sizes":"512x512"},{"src":"i192.png","sizes":"192x192"}]}',''),'https://x.github.io/app/i192.png');
eq('Logo maskable penalizzato',pickLogo('https://x.io/a/','manifest.json','{"icons":[{"src":"m.png","sizes":"192x192","purpose":"maskable"},{"src":"n.png","sizes":"128x128","purpose":"any"}]}',''),'https://x.io/a/n.png');
eq('Logo da apple-touch-icon',pickLogo('https://x.io/a/','',null,'<link rel="apple-touch-icon" href="ic.png">'),'https://x.io/a/ic.png');
eq('Logo da icon svg',pickLogo('https://x.io/a/','',null,'<link rel="icon" href="./icon.svg" type="image/svg+xml">'),'https://x.io/a/icon.svg');
eq('Logo assente',pickLogo('https://x.io/a/','',null,'<html></html>'),null);
const zb=makeZip([{name:'app/index.html',data:new TextEncoder().encode('<h1>ciao</h1>')},{name:'app/js/a.js',data:new TextEncoder().encode('x=1')},{name:'__MACOSX/._a',data:new Uint8Array([0])}]);
const zu=new Uint8Array(await zb.arrayBuffer());const ents=parseZip(zu);
eq('parseZip voci',ents.length,3);
const use=usableZipEntries(ents);
eq('ZIP voci utilizzabili',use.length,2);
eq('Radice comune',commonRoot(use.map(e=>e.name)),'app/');
eq('Radice assente',commonRoot(['a.txt','b/c.txt']),'');
eq('Estrazione contenuto',new TextDecoder().decode(await extractZipEntry(zu,use[0])),'<h1>ciao</h1>');
eq('Percorso pericoloso ..',unsafePath('a/../b'),true);
eq('Percorso sicuro',unsafePath('a/b.js'),false);
eq('Base64',toB64(new TextEncoder().encode('ciao')),'Y2lhbw==');

const dp=diffPlan([{path:'a.js',size:1},{path:'old.txt',size:1},{path:'x/keep.txt',size:1}],[{path:'a.js'},{path:'b.js'}],{});
eq('Diff nuovi',dp.added.join(),'b.js');eq('Diff sovrascritti',dp.overwritten.join(),'a.js');eq('Diff senza eliminazioni',dp.deleted.length,0);
const dd=diffPlan([{path:'a.js',size:1},{path:'old.txt',size:1},{path:'x/keep.txt',size:1}],[{path:'a.js'}],{del:true,dir:''});
eq('Diff eliminati',dd.deleted.join(),'old.txt,x/keep.txt');
const dd2=diffPlan([{path:'x/a.js',size:1},{path:'x/old.txt',size:1},{path:'y/z.txt',size:1}],[{path:'x/a.js'}],{del:true,dir:'x'});
eq('Eliminati solo nella cartella',dd2.deleted.join(),'x/old.txt');

eq('Token fine-grained',tokenKind('github_pat_abc'),'fine-grained');eq('Token classico',tokenKind('ghp_abc'),'classico');eq('Token vuoto',tokenKind(''),'nessuno');eq('Token strano',tokenKind('xyz'),'sconosciuto');
const sp=summarizePerms([{name:'a',private:true,has_pages:true,permissions:{push:true}},{name:'b',private:false,has_pages:false,permissions:{push:false}},{name:'c'}]);
eq('Perm totale',sp.total,3);eq('Perm private',sp.private,1);eq('Perm push',sp.push,1);eq('Perm senza scrittura',sp.noPush.join(),'b,c');eq('Perm pages',sp.pages,1);
if(typeof vaultCreate==='function'){
const cr=await vaultCreate('password-lunga',{token:'ghp_segreto'},1000);const V=cr.vault;
eq('Vault: token non in chiaro',JSON.stringify(V).includes('ghp_segreto'),false);
eq('Vault: sblocco con password',(await vaultUnlockPassword(V,'password-lunga')).payload.token,'ghp_segreto');
let err='';try{await vaultUnlockPassword(V,'sbagliata');}catch(e){err=e.message;}
eq('Vault: password errata rifiutata',err,'Password errata');
await vaultSave(V,cr.vk,{token:'nuovo'});
eq('Vault: salvataggio token',(await vaultUnlockPassword(V,'password-lunga')).payload.token,'nuovo');
await vaultChangePassword(V,cr.vk,'altra-password-1');
let old='';try{await vaultUnlockPassword(V,'password-lunga');}catch(e){old=e.message;}
eq('Vault: vecchia password non vale più',old,'Password errata');
eq('Vault: nuova password',(await vaultUnlockPassword(V,'altra-password-1')).payload.token,'nuovo');
const prf=new Uint8Array(32).fill(7);await vaultAddBio(V,cr.vk,'cred1','salt1',prf);
eq('Vault: sblocco biometrico',(await vaultUnlockBio(V,prf)).payload.token,'nuovo');
let be='';try{await vaultUnlockBio(V,new Uint8Array(32).fill(9));}catch(e){be=e.message;}
eq('Vault: biometria sbagliata rifiutata',be,'Biometria non valida');
const eb=await encryptBackup('backup-pw-1','{"a":1,"nota":"segreta"}',1000);
eq('Backup: cifrato',JSON.stringify(eb).includes('segreta'),false);
eq('Backup: decifrato',await decryptBackup('backup-pw-1',eb),'{"a":1,"nota":"segreta"}');
let bk='';try{await decryptBackup('no',eb);}catch(e){bk=e.message;}
eq('Backup: password errata',bk,'Password del backup errata');
}
return R;}
if(typeof module!=='undefined')module.exports={runTests};
