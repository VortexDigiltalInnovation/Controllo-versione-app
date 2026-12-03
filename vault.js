/* vault.js - cifratura locale (Web Crypto). Funziona nel browser e in Node 20+ */
const _enc=new TextEncoder(),_dec=new TextDecoder();
function b64enc(u8){let s='';for(let i=0;i<u8.length;i++)s+=String.fromCharCode(u8[i]);return btoa(s);}
function b64dec(s){const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u;}
function _rand(n){return crypto.getRandomValues(new Uint8Array(n));}
async function _pwKey(password,salt,iter){
const base=await crypto.subtle.importKey('raw',_enc.encode(password),'PBKDF2',false,['deriveKey']);
return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:iter,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);}
async function _seal(key,bytes){const iv=_rand(12);const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,bytes));return{iv:b64enc(iv),ct:b64enc(ct)};}
async function _open(key,box){return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:b64dec(box.iv)},key,b64dec(box.ct)));}
async function _importKey(raw){return crypto.subtle.importKey('raw',raw,{name:'AES-GCM',length:256},true,['encrypt','decrypt']);}
async function vaultCreate(password,payload,iter){
iter=iter||600000;
const salt=_rand(16),pk=await _pwKey(password,salt,iter);
const vk=await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt','decrypt']);
const raw=new Uint8Array(await crypto.subtle.exportKey('raw',vk));
return{vault:{v:1,iter,salt:b64enc(salt),wrapPw:await _seal(pk,raw),data:await _seal(vk,_enc.encode(JSON.stringify(payload||{}))),bio:null},vk};}
async function vaultUnlockPassword(vault,password){
const pk=await _pwKey(password,b64dec(vault.salt),vault.iter);
let raw;try{raw=await _open(pk,vault.wrapPw);}catch{throw new Error('Password errata');}
const vk=await _importKey(raw);
return{vk,payload:JSON.parse(_dec.decode(await _open(vk,vault.data)))};}
async function vaultSave(vault,vk,payload){vault.data=await _seal(vk,_enc.encode(JSON.stringify(payload||{})));return vault;}
async function vaultChangePassword(vault,vk,newPassword){
const salt=_rand(16),pk=await _pwKey(newPassword,salt,vault.iter),raw=new Uint8Array(await crypto.subtle.exportKey('raw',vk));
vault.salt=b64enc(salt);vault.wrapPw=await _seal(pk,raw);return vault;}
async function vaultAddQuick(vault,vk,credId){
const bk=_rand(32);
const raw=new Uint8Array(await crypto.subtle.exportKey('raw',vk));
vault.bio={mode:'quick',credId:credId||'',wrap:await _seal(await _importKey(bk),raw)};
try{localStorage.setItem('pwa_bio_bk',b64enc(bk));}catch{}
return vault;}
async function vaultUnlockQuick(vault){
if(!vault||!vault.bio||vault.bio.mode!=='quick')throw new Error('Sblocco rapido non attivo');
let bkU8;
try{bkU8=b64dec(localStorage.getItem('pwa_bio_bk')||'');}catch{throw new Error('Chiave biometrica mancante');}
if(!bkU8||bkU8.length<32)throw new Error('Chiave biometrica mancante');
const bk=await _importKey(bkU8.slice(0,32));
let raw;
try{raw=await _open(bk,vault.bio.wrap);}catch{throw new Error('Biometria non valida');}
const vk=await _importKey(raw);
return{vk,payload:JSON.parse(_dec.decode(await _open(vk,vault.data)))};}
async function vaultAddBio(vault,vk,credId,prfSalt,prfOut){
const bk=await _importKey(prfOut.slice(0,32)),raw=new Uint8Array(await crypto.subtle.exportKey('raw',vk));
vault.bio={credId,prfSalt,wrap:await _seal(bk,raw)};
try{localStorage.removeItem('pwa_bio_bk');}catch{}
return vault;}
async function vaultUnlockBio(vault,prfOut){
if(!vault.bio)throw new Error('Biometria non attiva');
const bk=await _importKey(prfOut.slice(0,32));let raw;
try{raw=await _open(bk,vault.bio.wrap);}catch{throw new Error('Biometria non valida');}
const vk=await _importKey(raw);
return{vk,payload:JSON.parse(_dec.decode(await _open(vk,vault.data)))};}
async function encryptBackup(password,text,iter){
iter=iter||600000;const salt=_rand(16),key=await _pwKey(password,salt,iter),box=await _seal(key,_enc.encode(text));
return{enc:true,v:1,app:'pwa-control-center',iter,salt:b64enc(salt),iv:box.iv,ct:box.ct};}
async function decryptBackup(password,obj){
const key=await _pwKey(password,b64dec(obj.salt),obj.iter);
try{return _dec.decode(await _open(key,{iv:obj.iv,ct:obj.ct}));}catch{throw new Error('Password del backup errata');}}
if(typeof module!=='undefined')module.exports={b64enc,b64dec,vaultCreate,vaultUnlockPassword,vaultSave,vaultChangePassword,vaultAddBio,vaultUnlockBio,vaultAddQuick,vaultUnlockQuick,encryptBackup,decryptBackup};
