/* Reinicio · cifrado, copia con contraseña, bloqueo al abrir y sincronización. © 2026 Carlos Moreno Otto. Todos los derechos reservados. */
"use strict";
/* ===================== CIFRADO (WebCrypto) ===================== */
const aB64=u=>{let s="";const b=new Uint8Array(u);for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)};
const deB64=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0));
const azar=n=>crypto.getRandomValues(new Uint8Array(n));
async function deriva(clave,sal,bits,vueltas){
  const k=await crypto.subtle.importKey("raw",new TextEncoder().encode(clave.normalize("NFC")),"PBKDF2",false,["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:sal,iterations:vueltas},k,bits))}
const claveAES=raw=>crypto.subtle.importKey("raw",raw,"AES-GCM",false,["encrypt","decrypt"]);
// Devuelve base64 de «iv (12 bytes) + texto cifrado»
async function cifra(raw,texto){const iv=azar(12),c=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},await claveAES(raw),new TextEncoder().encode(texto))),r=new Uint8Array(12+c.length);r.set(iv);r.set(c,12);return aB64(r)}
async function descifra(raw,b64){const u=deB64(b64);return new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:u.subarray(0,12)},await claveAES(raw),u.subarray(12)))}

/* ===================== COPIA CON CONTRASEÑA ===================== */
const V_COPIA=600000;
async function copiaCifrada(clave,texto){const sal=azar(16);return JSON.stringify({app:"reinicio",cifrada:1,vueltas:V_COPIA,sal:aB64(sal),datos:await cifra(await deriva(clave,sal,256,V_COPIA),texto)})}
async function abreCopia(clave,o){return JSON.parse(await descifra(await deriva(clave,deB64(o.sal),256,Math.min(5e6,+o.vueltas||V_COPIA)),o.datos))}

/* ===================== BLOQUEO AL ABRIR ===================== */
// Es una puerta para quien coge el móvil ya desbloqueado; no cifra lo guardado en el navegador (la app lo dice al activarlo)
const LK="reinicio.v1.cerrojo",LKS="reinicio.abierto",GRACIA=60000;
const leeCerrojo=()=>{try{const o=JSON.parse(localStorage.getItem(LK));return o&&o.sal&&o.h?o:null}catch(e){return null}};
let cerrado=!!leeCerrojo()&&!(()=>{try{return Date.now()-(+sessionStorage.getItem(LKS)||0)<GRACIA}catch(e){return false}})();
const alAbrir=[];
const marcaAbierto=()=>{try{sessionStorage.setItem(LKS,Date.now())}catch(e){}};
const huellaPin=async(t,sal)=>aB64(await deriva(t,sal,256,200000));
const limpiaCod=t=>t.toUpperCase().replace(/[^A-Z0-9]/g,"");
async function creaCerrojo(pin){
  const L="ABCDEFGHJKMNPQRSTUVWXYZ23456789",cod=[...azar(12)].map(n=>L[n%L.length]).join(""),sal=azar(16);
  const o={sal:aB64(sal),h:await huellaPin(pin,sal),r:await huellaPin(cod,sal),n:0,hasta:0};
  localStorage.setItem(LK,JSON.stringify(o));marcaAbierto();return cod.match(/.{4}/g).join("-")}
function quitaCerrojo(){try{localStorage.removeItem(LK)}catch(e){}}
function pintaCerrojo(recuperar){
  document.body.classList.add("cerrado");const c=document.getElementById("cerrojo");c.hidden=false;
  c.innerHTML=`<form class="cj" autocomplete="off"><img src="icon-192.png" alt="" width="72" height="72"><h1>Reinicio</h1>
  <label for="pin">${recuperar?"Código de recuperación":"PIN"}</label><input id="pin" ${recuperar?'type="text" autocapitalize="characters"':'type="password" inputmode="numeric" maxlength="8"'} autocomplete="off">
  <p class="hint mal" id="pin-msg" role="alert"></p><button class="btn primary block" type="submit">Abrir</button>
  <button class="link" type="button" id="pin-otro">${recuperar?"Volver al PIN":"He olvidado el PIN"}</button></form>`;
  const inp=c.querySelector("#pin"),msg=c.querySelector("#pin-msg");inp.focus();
  c.querySelector("#pin-otro").onclick=()=>pintaCerrojo(!recuperar);
  let ocupado=false;
  c.querySelector("form").onsubmit=async e=>{e.preventDefault();if(ocupado)return;const o=leeCerrojo();if(!o){abreCerrojo();return}
    const falta=Math.ceil(((o.hasta||0)-Date.now())/1000);if(falta>0){msg.textContent=`Demasiados intentos. Espera ${falta>=60?Math.ceil(falta/60)+" min":falta+" s"}.`;return}
    ocupado=true;msg.textContent="";const h=await huellaPin(recuperar?limpiaCod(inp.value):inp.value,deB64(o.sal));ocupado=false;
    if(h===(recuperar?o.r:o.h)){if(recuperar)quitaCerrojo();else{o.n=0;o.hasta=0;localStorage.setItem(LK,JSON.stringify(o))}abreCerrojo();if(recuperar)toast("PIN quitado. Puedes poner otro en Ajustes.",null,6000);return}
    o.n=(o.n||0)+1;if(o.n>=5)o.hasta=Date.now()+Math.min(900,30*2**(o.n-5))*1000;localStorage.setItem(LK,JSON.stringify(o));
    inp.value="";inp.focus();msg.textContent=recuperar?"Ese código no es correcto.":"PIN incorrecto."};
}
function abreCerrojo(){cerrado=false;marcaAbierto();document.body.classList.remove("cerrado","tapado");const c=document.getElementById("cerrojo");c.hidden=true;c.innerHTML="";render();alAbrir.splice(0).forEach(f=>f())}
let oculto=0;
document.addEventListener("visibilitychange",()=>{
  if(!leeCerrojo())return;
  if(document.visibilityState==="hidden"){if(!cerrado){oculto=Date.now();marcaAbierto();document.body.classList.add("tapado")}return}
  document.body.classList.remove("tapado");
  if(!cerrado&&oculto&&Date.now()-oculto>=GRACIA){cerrado=true;pintaCerrojo()}oculto=0});

/* ===================== SINCRONIZAR ENTRE APARATOS ===================== */
// Lo escrito sale del aparato ya cifrado. De la clave salen dos cosas distintas: la que cifra (no sale de aquí) y la que abre
// el servidor. El servidor guarda un documento que no puede leer. Las diferencias se juntan aquí, dato a dato, con mezcla().
// Hasta que el Worker de servidor/ esté desplegado, la app no ofrece la sincronización. Al ponerlo en marcha: true.
let NUBE_LISTA=false;
const NUBE_URL="https://reinicio-nube.carlos-bd9.workers.dev",NK="reinicio.v1.nube";
const leeNube=()=>{try{const o=JSON.parse(localStorage.getItem(NK));return o&&o.t&&o.k?o:null}catch(e){return null}};
const ponNube=o=>{try{localStorage.setItem(NK,JSON.stringify(o));return true}catch(e){return false}};
const quitaNube=()=>{try{localStorage.removeItem(NK)}catch(e){}};
const estable=v=>JSON.stringify(v,(k,x)=>x&&typeof x==="object"&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(c=>[c,x[c]])):x);
// Lo que viaja: sin las palancas ni los hitos vacíos que la pantalla crea para escribir en ellos
function paraNube(){const o=JSON.parse(JSON.stringify(S));o.game.levers=o.game.levers.filter(x=>x.t.trim());o.boss.hitos=o.boss.hitos.filter(x=>x.t.trim());return normalize(o)}
class FalloNube extends Error{constructor(cod,txt){super(txt);this.cod=cod}}
async function pideNube(nb,ruta,op={}){
  let r;try{r=await fetch(NUBE_URL+ruta,{method:op.method||"GET",body:op.body,cache:"no-store",signal:AbortSignal.timeout?AbortSignal.timeout(20000):undefined,headers:{Authorization:"Bearer "+nb.t,...(op.nueva?{"X-Nueva":"1"}:{}),...(op.body?{"Content-Type":"application/json"}:{})}})}
  catch(e){throw new FalloNube("red","No se ha podido llegar al servidor. Se volverá a intentar.")}
  if(r.ok||r.status===409)return r;
  let j={};try{j=await r.json()}catch(e){}
  throw new FalloNube(j.error||"servidor",j.texto||"El servidor ha dado un error. Se volverá a intentar.")}
let nubeOcupada=false,nubeEstado="",nubeT;
const enCampo=()=>{const a=document.activeElement;return !!a&&/^(TEXTAREA|INPUT)$/.test(a.tagName)};
function pintaNube(t){nubeEstado=t;document.querySelectorAll("[data-nube-est]").forEach(e=>{e.textContent=nubeTexto()})}
function nubeTexto(){const nb=leeNube();if(!nb)return "Sin activar";if(nubeEstado)return nubeEstado;return nb.hora?`Al día · ${new Date(nb.hora).toLocaleString("es-ES",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}`:"Pendiente"}
async function sincronizaNube(manual){
  if(!leeNube()||nubeOcupada)return false;
  // Con el cursor en un cuadro se espera: así no cambia nada debajo de lo que se escribe
  if(!manual&&enCampo()&&document.visibilityState==="visible"){nubePronto(20000);return false}
  nubeOcupada=true;pintaNube("Sincronizando…");
  try{
    for(let vuelta=0;vuelta<5;vuelta++){
      const nb=leeNube();if(!nb)return false;const raw=deB64(nb.k);
      const {v}=await (await pideNube(nb,"/info")).json();
      if(v!==nb.v){
        const r=await pideNube(nb,"/estado");
        if(r.status===200){
          const real=+r.headers.get("X-Version")||v;let o;
          try{o=normalize(JSON.parse(await descifra(raw,(await r.json()).c)))}catch(e){throw new FalloNube("cifrado","Lo del servidor no se puede leer con esta clave.")}
          sincroniza();
          S=nb.base?mezclaEstado(JSON.parse(nb.base),S,o):combinarDatos(o,paraNube());
          nb.v=real;nb.base=estable(o);if(!leeNube())return false;
          save();ponNube(nb);render();
        }else{nb.v=0;nb.base="";ponNube(nb)}
      }
      const mio=estable(paraNube());
      if(mio!==nb.base){
        const r=await pideNube(nb,"/estado?v="+nb.v,{method:"PUT",body:JSON.stringify({app:"reinicio",c:await cifra(raw,mio)})});
        if(r.status===409)continue;
        nb.v=(await r.json()).v;nb.base=mio}
      nb.hora=Date.now();if(leeNube())ponNube(nb);pintaNube("");return true}
    throw new FalloNube("choque","Otro aparato está guardando a la vez. Se volverá a intentar.");
  }catch(e){
    if(e.cod==="sin-clave"){quitaNube();pintaNube("El servidor se vació desde otro aparato: vuelve a activarla");return false}
    pintaNube(e.cod==="clave"?"La clave ya no vale: vuelve a activarla":e.cod?e.message:"Error al sincronizar");return false}
  finally{nubeOcupada=false}}
function nubePronto(ms){if(!leeNube())return;clearTimeout(nubeT);nubeT=setTimeout(()=>sincronizaNube(),ms||10000)}
// nueva=true: este aparato estrena el servidor y deja puesta la clave
async function conectaNube(clave,nueva){
  const b=await deriva(clave,new TextEncoder().encode("reinicio·nube·v1"),512,600000);
  const nb={k:aB64(b.slice(0,32)),t:[...b.slice(32)].map(x=>x.toString(16).padStart(2,"0")).join(""),v:0,base:""};
  await pideNube(nb,"/info",{nueva});
  if(!ponNube(nb))throw new FalloNube("sitio","No queda sitio en este aparato.");
  nubeEstado="";return sincronizaNube(true)}
async function vaciaNube(){const nb=leeNube();if(nb)await pideNube(nb,"/estado",{method:"DELETE"});quitaNube();nubeEstado=""}
document.addEventListener("visibilitychange",()=>{if(leeNube())sincronizaNube()});
addEventListener("online",()=>nubePronto(500));
setInterval(()=>{if(document.visibilityState==="visible")sincronizaNube()},180000);
