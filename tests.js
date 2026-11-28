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
return R;}
if(typeof module!=='undefined')module.exports={runTests};
