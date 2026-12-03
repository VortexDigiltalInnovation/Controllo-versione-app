const V=require('../vault.js');
global.localStorage={store:{},setItem(k,v){this.store[k]=v},getItem(k){return this.store[k]||null},removeItem(k){delete this.store[k]}};
(async()=>{
const cr=await V.vaultCreate('pw',{token:'tok'});
await V.vaultAddQuick(cr.vault,cr.vk,'test-cred');
const r=await V.vaultUnlockQuick(cr.vault);
console.log(r.payload.token==='tok'?'QUICK OK':'QUICK FAIL');
})().catch(e=>{console.error('ERR',e);process.exit(1)});
