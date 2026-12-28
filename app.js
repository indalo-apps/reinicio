/* Reinicio · lógica de la app. © 2026 Carlos Moreno Otto. Todos los derechos reservados. */
"use strict";
/* ===================== ESTADO ===================== */
const KEY="reinicio.v1";
const store={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{const j=JSON.stringify(v);if(localStorage.getItem(k)===j)return true;localStorage.setItem(k,j);return true}catch(e){return false}}};
const SCHEMA=2;
const ymd=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const diasOK=a=>Array.isArray(a)?[...new Set(a.filter(n=>Number.isInteger(n)&&n>=0&&n<=6))].sort():[];
const idOK=v=>{const t=str(v).replace(/[^A-Za-z0-9_-]/g,"").slice(0,40);return t||uid()};
const uid=()=>"l"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const DAYRE=/^\d{4}-\d\d-\d\d$/;
const HORARE=/^([01]\d|2[0-3]):[0-5]\d$/;
const dOK=v=>DAYRE.test(str(v))?v:"";
const isObj=o=>!!o&&typeof o==="object"&&!Array.isArray(o);
const str=v=>typeof v==="string"?v:"";
const strMap=o=>{const r={};if(isObj(o))for(const k in o)if(typeof o[k]==="string")r[k]=o[k];return r};
const blank=()=>({schema:SCHEMA,answers:{},ints:{},game:{antivision:"",vision:"",year:"",month:"",levers:[],constraints:""},log:{},day:"",archive:[],reviews:[],wake:"08:00",boss:{start:"",hitos:[]},bosses:[],gameSince:"",plan:[],avisos:{}});
// Valida y migra cualquier copia (v1: palancas como texto y misiones por posición; v2: palancas con id)
function normalize(o){
  const b=blank();if(!isObj(o))return b;
  b.answers=strMap(o.answers);b.ints=strMap(o.ints);b.day=DAYRE.test(str(o.day))?o.day:"";
  const g=isObj(o.game)?o.game:{};
  ["antivision","vision","year","month","constraints"].forEach(k=>{b.game[k]=str(g[k])});
  const lv=Array.isArray(g.levers)?g.levers:[];
  const items=lv.map(x=>typeof x==="string"?{id:uid(),t:x,dias:[]}:(isObj(x)?{id:idOK(x.id),t:str(x.t),dias:diasOK(x.dias)}:null)).filter(Boolean);
  b.game.levers=items;
  const v1=!(o.schema>=2);
  const porPos=v1?items.filter(x=>x.t.trim()):items;
  if(isObj(o.log))for(const d in o.log){const L=o.log[d];if(!isObj(L)||!DAYRE.test(d))continue;
    const done=(Array.isArray(L.done)?L.done:[]).map(x=>typeof x==="number"?(porPos[x]&&porPos[x].id):(typeof x==="string"?x:null)).filter(Boolean);
    b.log[d]={done:[...new Set(done)],note:str(L.note)};if(Number.isFinite(L.n))b.log[d].n=L.n}
  b.archive=(Array.isArray(o.archive)?o.archive:[]).filter(isObj).map(a=>({date:dOK(a.date),answers:strMap(a.answers),ints:strMap(a.ints)}));
  b.reviews=(Array.isArray(o.reviews)?o.reviews:[]).filter(isObj).map(r=>({date:dOK(r.date),a1:str(r.a1),a2:str(r.a2),a3:str(r.a3)}));
  b.wake=HORARE.test(str(o.wake))?o.wake:"08:00";
  if(isObj(o.avisos))INTERRUPTS.forEach((_,i)=>{const v=str(o.avisos["i"+i]);if(HORARE.test(v))b.avisos["i"+i]=v});
  const bo=isObj(o.boss)?o.boss:{};
  b.boss={start:DAYRE.test(str(bo.start))?bo.start:"",hitos:(Array.isArray(bo.hitos)?bo.hitos:[]).filter(isObj).map(h=>({id:idOK(h.id),t:str(h.t),done:!!h.done}))};
  b.bosses=(Array.isArray(o.bosses)?o.bosses:[]).filter(isObj).map(x=>({date:dOK(x.date),t:str(x.t),estado:["aplazado","dejado"].includes(x.estado)?x.estado:"derrotado",n:Number.isFinite(x.n)?x.n:0,hechos:Number.isFinite(x.hechos)?x.hechos:0}));
  b.gameSince=DAYRE.test(str(o.gameSince))?o.gameSince:((b.game.vision||b.game.antivision||items.some(x=>x.t.trim()))?ymd(new Date()):"");
  // Un jefe escrito siempre tiene fecha: sin ella no había cuenta atrás ni forma de cerrarlo
  if(b.game.month.trim()&&!b.boss.start)b.boss.start=b.gameSince||ymd(new Date());
  // Cuántas misiones tocaban cada día de la semana, y desde cuándo (para la racha)
  const pl=new Map();(Array.isArray(o.plan)?o.plan:[]).forEach(x=>{if(isObj(x)&&dOK(x.d)&&Array.isArray(x.n)&&x.n.length===7&&x.n.every(Number.isInteger))pl.set(x.d,{d:x.d,n:x.n.slice()})});
  b.plan=[...pl.values()].sort((x,y)=>x.d<y.d?-1:1);
  return b;
}
// Une tres versiones: «b» (la común), «m» (la mía) y «o» (la otra). Cada dato cambiado en un solo lado se queda con su cambio;
// si han cambiado los dos, vale el mío. Sirve para dos ventanas abiertas y para que «Deshacer» revierta solo su acción.
const J=v=>JSON.stringify(v);
function mezcla(b,m,o){
  if(J(m)===J(b))return o;
  if(J(o)===J(b)||J(o)===J(m))return m;
  if(m===undefined)return o;if(o===undefined)return m;
  if(Array.isArray(m)&&Array.isArray(o)){
    const B=Array.isArray(b)?b:[],cl=x=>isObj(x)&&x.id?x.id:J(x),mp=a=>new Map(a.map(x=>[cl(x),x])),mB=mp(B),mM=mp(m),mO=mp(o);
    const quieto=J([...mM.keys()].filter(k=>mB.has(k)))===J([...mB.keys()].filter(k=>mM.has(k)));
    return [...new Set((quieto?[...o,...m]:[...m,...o]).map(cl))].map(k=>mezcla(mB.get(k),mM.get(k),mO.get(k))).filter(x=>x!==undefined)}
  if(isObj(m)&&isObj(o)){const B=isObj(b)?b:{},r={};for(const k of new Set([...Object.keys(m),...Object.keys(o)])){const v=mezcla(B[k],m[k],o[k]);if(v!==undefined)r[k]=v}return r}
  return m;
}
function mezclaEstado(b,m,o){const r=normalize(mezcla(b,m,o)),f=(x,y)=>x.date<y.date?-1:x.date>y.date?1:0;["reviews","archive","bosses"].forEach(k=>r[k].sort(f));return r}
const lee=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
const quita=k=>{try{localStorage.removeItem(k)}catch(e){}};
const DANADO=KEY+".danado";
// Si lo guardado no se puede leer, se aparta tal cual antes de escribir nada; si ni eso se puede, no se guarda encima
let ultimo=lee(KEY),bloqueado=false,S;
(function(){let o={};
  if(ultimo!=null){let mal=false;try{o=JSON.parse(ultimo);mal=!isObj(o)}catch(e){mal=true}
    if(mal){o={};let k=DANADO;if(lee(k)!=null&&lee(k)!==ultimo)k+="."+Date.now();
      try{localStorage.setItem(k,ultimo)}catch(e){bloqueado=true}}}
  S=normalize(o)})();
let comun=J(S);
const danados=()=>{try{return Object.keys(localStorage).filter(k=>k.startsWith(DANADO))}catch(e){return []}};
// Si otra ventana ha guardado algo, se junta con lo de esta
function sincroniza(){
  const crudo=lee(KEY);if(crudo===ultimo||crudo==null||bloqueado)return false;
  let o;try{o=JSON.parse(crudo)}catch(e){return false}if(!isObj(o))return false;
  o=normalize(o);S=mezclaEstado(JSON.parse(comun),S,o);comun=J(o);ultimo=crudo;return true;
}
let ui=Object.assign({tab:"hoy",step:"manana",gi:0},store.get(KEY+".ui",{}));
let PREF=Object.assign({theme:"auto",fs:"m"},store.get(KEY+".pref",{}));
let saveOk=!bloqueado;
function avisoGuardado(){const a=document.getElementById("aviso-guardado");if(a)a.hidden=saveOk;document.body.classList.toggle("warn",!saveOk)}
function anotaPlan(){
  const act=S.game.levers.filter(x=>x.t.trim()),n=[0,1,2,3,4,5,6].map(w=>act.filter(x=>!x.dias||!x.dias.length||x.dias.includes(w)).length),u=S.plan[S.plan.length-1],h=ymd(new Date());
  if(!u&&!act.length||u&&J(u.n)===J(n))return;
  // La primera anotación vale desde que hay juego: así un cambio de hoy no reescribe los días anteriores
  if(u&&u.d===h)u.n=n;else S.plan.push({d:u?h:S.gameSince||h,n});
}
function save(){
  const junto=sincroniza();anotaPlan();
  let ok=!bloqueado;const j=J(S);
  if(ok&&j!==ultimo){try{localStorage.setItem(KEY,j);ultimo=comun=j;nubePronto()}catch(e){ok=false}}
  ok=store.set(KEY+".ui",ui)&&ok;
  if(ok!==saveOk){saveOk=ok;avisoGuardado()}
  if(junto)setTimeout(()=>render());
  return ok}
addEventListener("storage",e=>{
  if(e.key===KEY&&sincroniza())render();
  if(e.key===KEY+".pref"){PREF=Object.assign(PREF,store.get(KEY+".pref",{}));applyLook()}});
// «Deshacer» revierte solo lo que hizo la acción: lo que se haya escrito o marcado después se queda
function conDeshacer(msg,fn){
  sincroniza();const antes=J(S);fn();const despues=J(S);
  toast(typeof msg==="function"?msg():msg,{label:"Deshacer",fn:()=>{S=mezclaEstado(JSON.parse(despues),S,JSON.parse(antes));save();render();toast("Deshecho")}});
}
const savePref=()=>store.set(KEY+".pref",PREF);
if(!PREF.since){PREF.since=Date.now();savePref()}
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}

const $=s=>document.querySelector(s);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const today=()=>ymd(new Date());
const filled=ids=>ids.filter(id=>(S.answers[id]||"").trim()).length;
const fmtDate=s=>{const [y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d).toLocaleDateString("es-ES",{weekday:"long",day:"numeric",month:"long"})};
function toast(msg,act,ms){const t=$("#toast");t.textContent=msg;t.classList.remove("act");
  if(act){const b=document.createElement("button");b.className="toast-act";b.textContent=act.label;b.addEventListener("click",()=>{t.classList.remove("on");act.fn()});t.append(b);t.classList.add("act")}
  t.classList.add("on");clearTimeout(toast._t);toast._t=setTimeout(()=>t.classList.remove("on"),ms||(act?10000:2600))}
function autosize(t){t.style.height="auto";t.style.height=(t.scrollHeight+2)+"px"}
function verCmp(a,b){const x=String(a).split(".").map(Number),y=String(b).split(".").map(Number);for(let i=0;i<Math.max(x.length,y.length);i++){const d=(x[i]||0)-(y[i]||0);if(d)return d}return 0}

/* ===================== APARIENCIA ===================== */
const THEMES=[["auto","Automático"],["light","Claro"],["dark","Oscuro"]];
const FS=[["s","Pequeña",.92],["m","Normal",1],["l","Grande",1.12],["xl","Muy grande",1.25]];
const mqDark=matchMedia("(prefers-color-scheme: dark)");
function applyLook(){
  const dark=PREF.theme==="dark"||(PREF.theme==="auto"&&mqDark.matches);
  document.documentElement.dataset.theme=dark?"dark":"light";
  document.querySelectorAll('meta[name="theme-color"]').forEach(m=>{m.content=dark?"#0e0e10":"#f6f3ec"});
  document.documentElement.style.setProperty("--fs",(FS.find(f=>f[0]===PREF.fs)||FS[1])[2]);
}
mqDark.addEventListener&&mqDark.addEventListener("change",applyLook);
applyLook();

/* ===================== ICONOS ===================== */
const IC={
  hoy:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  protocolo:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5V5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-1.5z"/><path d="M8 7h6M8 11h6"/></svg>',
  juego:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="2"/></svg>',
  diario:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16M8 14h6"/></svg>',
  ajustes:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></svg>',
};
function renderTabs(){
  const t=[["hoy","Hoy"],["protocolo","Protocolo"],["juego","Mi juego"],["diario","Diario"],["ajustes","Ajustes"]];
  morphInto($("#tabs"),t.map(([k,l])=>`<button data-tab="${k}" ${ui.tab===k?'aria-current="page"':""}>${IC[k]}<span>${l}</span></button>`).join(""));
}

/* ===================== VISTAS ===================== */
const levActivas=()=>S.game.levers.filter(x=>x.t.trim());
const levHoy=()=>levActivas().filter(x=>!x.dias||!x.dias.length||x.dias.includes(new Date().getDay()));
let celebrar=false;
const DIAS=[[1,"Lunes","L"],[2,"Martes","M"],[3,"Miércoles","X"],[4,"Jueves","J"],[5,"Viernes","V"],[6,"Sábado","S"],[0,"Domingo","D"]];
const diasTxt=x=>!x.dias||!x.dias.length?"todos los días":DIAS.filter(([n])=>x.dias.includes(n)).map(d=>d[2]).join(" ");
const BASE_MIN=INTERRUPTS.map(it=>{const [h,m]=it[0].split(":").map(Number);return h*60+m});
const minAhora=()=>{const d=new Date();return d.getHours()*60+d.getMinutes()};
const wakeMin=()=>{const [h,m]=S.wake.split(":").map(Number);return h*60+m};
// Los avisos guardan las distancias del artículo; si se empieza tarde, se reparten hasta las 23:00 en vez de amontonarse
const minBase=i=>{const w=wakeMin(),t=BASE_MIN[i]-480,largo=BASE_MIN[BASE_MIN.length-1]-480,fin=w<1260?1380:1435;
  return w+largo<=1380?w+t:Math.min(1435,Math.round((w+t*(fin-w)/largo)/5)*5)};
const fmtMin=m=>String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
const aMin=t=>{const [h,m]=t.split(":").map(Number);return h*60+m};
// Cada aviso puede moverse a mano; si no, sale de la hora a la que se empieza
const minAviso=i=>S.avisos["i"+i]?aMin(S.avisos["i"+i]):minBase(i);
const porHora=()=>INTERRUPTS.map((_,i)=>i).sort((a,b)=>minAviso(a)-minAviso(b));
const iniAvisos=()=>minAviso(porHora()[0]),finAvisos=()=>minAviso(porHora()[INTERRUPTS.length-1]);
const horaAviso=i=>fmtMin(minAviso(i));
// El día del protocolo pasó y la síntesis se quedó sin hacer
function nochePendiente(){
  if(!S.day||S.day>=today()||filled(MQ)<MQ.length||filled(NQ)>=NQ.length)return false;
  return !hayJuego()||(filled(NQ)===0&&diasEntre(S.day,today())<=2)}
const hayJuego=()=>!!(S.game.vision.trim()||S.game.antivision.trim()||levActivas().length);
const hayResp=()=>[...Object.values(S.answers),...Object.values(S.ints)].some(v=>v.trim());
const todoHecho=()=>filled(MQ)>=MQ.length&&filled(NQ)>=NQ.length;
// El día elegido aún no ha llegado y no se ha empezado
const porVenir=()=>S.day>today()&&!filled(MQ);
// El protocolo ya se hizo (o se dejó atrás con el juego creado): la pestaña pasa a «Mi protocolo»
const protoPasado=()=>hayResp()&&S.day!==today()&&!(S.day>today())&&!nochePendiente()&&(todoHecho()||(!!S.day&&hayJuego()));
// Qué parte lleva «AHORA»; ninguna si no hay un protocolo en marcha
const pasoAhora=()=>{if(nochePendiente())return "noche";if(todoHecho()||protoPasado()||porVenir()||(hayJuego()&&S.day!==today()))return "";
  const m=minAhora();if(filled(MQ)<MQ.length&&!filled(NQ))return m<finAvisos()||filled(MQ)?"manana":"";return m<finAvisos()?"dia":"noche"};
function curInterrupt(){const m=minAhora();let cur=-1;porHora().forEach(i=>{if(m>=minAviso(i))cur=i});return cur}
const flat=blocks=>{let n=0;const r=[];blocks.forEach(b=>b.qs.forEach((q,qi)=>{n++;r.push({b,first:qi===0,n,q})}));return r};
function primeraSinResponder(blocks){const ids=blocks.flatMap(b=>b.qs.map(q=>q[0]));const i=ids.findIndex(id=>!(S.answers[id]||"").trim());return i<0?0:i}
const walkText=t=>{const id=(S.answers.m9||"").trim().replace(/\s+/g," ");return id?t.replace("[la identidad de la pregunta 9]","«"+(id.length>90?id.slice(0,87)+"…":id)+"»"):t};
const RECAP=[["m2","Mis quejas de siempre"],["m5","Mi martes dentro de 5 años (anti-visión)"],["m9","La identidad a la que tendría que renunciar"],["m12","Mi martes dentro de 3 años (visión)"],["m13","Mi frase de identidad"]];
const plegado=(tit,filas)=>`<details class="card recap"><summary>${tit}</summary>${filas.map(([l,t])=>`<div class="lbl" style="margin-top:12px">${esc(l)}</div><p class="rtext">${esc(t)}</p>`).join("")}</details>`;
function recapHTML(){
  const r=RECAP.filter(([id])=>(S.answers[id]||"").trim());
  if(!r.length)return `<p class="hint">Cuando respondas la mañana, aquí podrás releer tu anti-visión y tu visión durante el día.</p>`;
  return plegado("Releer mi anti-visión y mi visión",r.map(([id,l])=>[l,S.answers[id]]));
}
// Para la síntesis: todo lo respondido por la mañana y en los avisos
function recapNoche(){
  const f=ORDEN.filter(id=>!NQ.includes(id)).map(id=>[QTXT[id],MQ.includes(id)?S.answers[id]:S.ints[id],id]).filter(x=>(x[1]||"").trim()).map(([l,t,id])=>[id==="w1"?walkText(l):l,t]);
  return f.length?plegado("Releer lo que he escrito hoy",f):"";
}
// Preguntas que se apoyan en una respuesta anterior
const REFS={m3:["m2","Mis tres quejas (pregunta 2)"],m6:["m5","Mi martes dentro de cinco años (pregunta 5)"],m12:["m5","Mi martes dentro de cinco años (pregunta 5)"],m14:["m13","Mi frase de identidad (pregunta 13)"]};
const refHTML=id=>{const x=REFS[id],t=x&&(S.answers[x[0]]||"").trim();return t?`<details class="ref"><summary>${x[1]}</summary><p class="rtext">${esc(t)}</p></details>`:""};
// Temporizador de la mañana: se guarda la hora de fin, así sobrevive a una recarga
const ponTimer=t=>{timerEnd=t;t?store.set(KEY+".timer",t):quita(KEY+".timer")};
let timerEnd=+store.get(KEY+".timer",0)||0;
const fmtT=()=>{const s=Math.max(0,Math.round((timerEnd-Date.now())/1000));return Math.floor(s/60)+":"+String(s%60).padStart(2,"0")};
function timerInner(){return timerEnd?`<span class="tchip" id="tchip">⏱ ${fmtT()}</span><button class="btn" data-timer="0">Parar</button>`:`<span class="sr">Temporizador opcional:</span><span aria-hidden="true">⏱</span><button class="btn" data-timer="15">15 min</button><button class="btn" data-timer="30">30 min</button>`}
// Mientras corre, la pantalla no se apaga; al acabar suenan tres notas (el sonido se prepara al pulsar, como pide el iPhone)
let audio=null,vela=null;
function preparaSonido(){try{audio=audio||new (window.AudioContext||window.webkitAudioContext)();audio.resume()}catch(e){}}
function suena(){if(!audio)return;try{audio.resume();[0,.35,.7].forEach((t,i)=>{const o=audio.createOscillator(),g=audio.createGain(),c=audio.currentTime+t;o.frequency.value=[523,659,784][i];g.gain.setValueAtTime(.0001,c);g.gain.exponentialRampToValueAtTime(.3,c+.03);g.gain.exponentialRampToValueAtTime(.0001,c+.6);o.connect(g).connect(audio.destination);o.start(c);o.stop(c+.65)})}catch(e){}}
async function pantalla(){try{
  if(timerEnd&&!vela&&navigator.wakeLock&&document.visibilityState==="visible"){vela=await navigator.wakeLock.request("screen");vela.addEventListener("release",()=>{vela=null})}
  if(!timerEnd&&vela)await vela.release()}catch(e){}}
document.addEventListener("visibilitychange",pantalla);pantalla();
const cambiaTimer=m=>{ponTimer(m?Date.now()+m*60000:0);if(m)preparaSonido();pantalla();const bx=$("#timerBox");if(bx)bx.innerHTML=timerInner()};
setInterval(()=>{if(!timerEnd)return;
  if(Date.now()>=timerEnd){cambiaTimer(0);suena();toast("Se acabó el tiempo. Termina lo que estás escribiendo.",{label:"15 min más",fn:()=>cambiaTimer(15)},60000);navigator.vibrate&&navigator.vibrate([200,100,200]);return}
  const c=$("#tchip");if(c)c.textContent="⏱ "+fmtT()},1000);

function qCard(id,n,q,hint,big,pre){
  return `<div class="card"><p class="q" id="q-${id}" ${big?'tabindex="-1"':""}>${pre?`<span class="sr">${pre}</span>`:""}<span class="qn">${n}.</span>${esc(q)}</p>${hint?`<p class="hint" id="h-${id}">${esc(hint)}</p>`:""}${refHTML(id)}
  <textarea data-a="${id}" aria-labelledby="q-${id}" ${hint?`aria-describedby="h-${id}"`:""} ${big?'class="ta-big"':""} placeholder="Escribe aquí…">${esc(S.answers[id])}</textarea><div class="saved" data-s="${id}" aria-hidden="true">✓ Guardado</div></div>`;
}
function guiadoHTML(blocks,lastLabel,antes,pie,crono){
  const L=flat(blocks),i=Math.max(0,Math.min(ui.gi||0,L.length-1)),it=L[i],last=i===L.length-1;
  return `<div class="gtop"><span>Pregunta ${i+1} de ${L.length}</span>${crono?`<div class="timer" id="timerBox">${timerInner()}</div>`:""}</div>
  <div class="bar" aria-hidden="true"><i style="width:${Math.round((i+1)/L.length*100)}%"></i></div>
  <h2 class="block-title" >${it.b.title}</h2>${it.first?`<p class="hint">${it.b.intro}</p>`:""}${antes||""}
  ${qCard(it.q[0],it.n,it.q[1],it.q[2],true,`Pregunta ${i+1} de ${L.length}. `)}
  <div class="row gnav"><button class="btn" data-gnav="-1" ${i===0?"disabled":""}>← Anterior</button><button class="btn primary" data-gnav="1">${last?lastLabel:"Siguiente →"}</button></div>${pie||""}<button class="link" data-guided="0">Ver todas a la vez</button>`;
}
// ---- Preparar el día: fecha, hora de inicio, avisos y calendario en un solo sitio (portada y «Durante el día»)
const enDias=n=>{const d=new Date();d.setDate(d.getDate()+n);return ymd(d)};
const listaHoras=()=>porHora().map(horaAviso).join(" · ");
function prepHTML(tarde){
  const prop=S.day>=today()&&S.day?S.day:tarde&&minAhora()>=wakeMin()+180?enDias(1):today();
  return `<div class="card" id="prep"><h2 class="h3" id="ics-t">Avisos en tu calendario</h2><p class="hint">Crea los 6 avisos, con la pregunta dentro, para el día que elijas. En el iPhone se abre Calendario y los añades con un toque.</p>
  <div class="campos"><div><label for="icsDate">Día del protocolo</label><input type="date" id="icsDate" min="${today()}" value="${prop}"></div><div><label for="wakeIn">Empiezo la mañana a las</label><input type="time" id="wakeIn" value="${S.wake}"></div></div>
  <details class="horas"><summary>Cambiar las horas</summary><p class="hint">Mejor a deshora y sin chocar con tu agenda.</p>${INTERRUPTS.map((it,i)=>`<div class="hora"><input type="time" data-av="${i}" value="${horaAviso(i)}" aria-labelledby="av-${i}"><span id="av-${i}">${esc(it[1])}</span></div>`).join("")}
  <div class="row"><button class="btn" id="av-azar">Horas al azar</button><button class="btn" id="av-base">Las del artículo</button></div></details>
  <p class="hint" id="wake-msg">Avisos a las ${listaHoras()}.</p>
  <button class="btn block" id="icsBtn">Añadir avisos al calendario</button><p class="hint mal" id="ics-msg" role="alert"></p></div>`;
}
// Antes de la primera respuesta, la pestaña se abre con la portada; «corrige»: volver a las preguntas de un protocolo ya hecho
let sinPortada=false,corrige=false;
const verPortada=()=>ui.step==="manana"&&!sinPortada&&!timerEnd&&!filled(MQ);
const verMio=()=>protoPasado()&&!corrige;
function portadaHTML(){
  const fut=porVenir();
  return `<div class="kicker">Protocolo de un día</div><h1>Prepara tu día</h1><p class="sub">Basado en «How to fix your entire life in 1 day», de Dan Koe. Mejor dejarlo listo la víspera.</p>
  <div class="card"><ol class="plan"><li><b>Mañana</b>, a primera hora: 14 preguntas, de 15 a 30 minutos.</li><li><b>Durante el día</b>: 6 avisos para parar y responder una línea.</li><li><b>Noche</b>: 7 preguntas que resumen el día y crean tu juego.</li></ol></div>
  ${prepHTML(true)}${fut?`<p class="hintbox">Lo tienes para el <b>${fmtDate(S.day)}</b>. Ese día, «Hoy» te llevará a la primera pregunta.</p>`:""}
  <button class="btn ${fut?"":"primary "}block" id="prep-go" style="margin-top:12px">${fut?"Empezar hoy de todos modos":"Empezar las preguntas →"}</button>`;
}
const fmtLargo=s=>{const [y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d).toLocaleDateString("es-ES",{day:"numeric",month:"long",year:"numeric"})};
const aniversario=()=>{const [y,m,d]=S.day.split("-").map(Number);return ymd(new Date(y+1,m-1,d))};
function mioHTML(){
  const parte=(tit,ids,ab)=>{const f=ids.map(id=>[id==="w1"?walkText(QTXT[id]):QTXT[id],(S.answers[id]||S.ints[id]||"").trim()]).filter(x=>x[1]);
    return f.length?plegado(`${tit} · ${f.length} ${f.length===1?"respuesta":"respuestas"}`,f).replace("<details",ab?"<details open":"<details"):""};
  const n=filled(MQ)+filled(NQ),t=MQ.length+NQ.length;
  return `<div class="kicker">Protocolo de un día</div><h1>Mi protocolo</h1><p class="sub">${S.day?`Lo hiciste el ${fmtLargo(S.day)}. `:""}${n<t?`Respondiste ${n} de ${t} preguntas.`:"Respondiste todas las preguntas."}</p>
  ${parte("Noche",NQ,true)}${parte("Mañana",MQ)}${parte("Durante el día",ORDEN.filter(id=>!MQ.includes(id)&&!NQ.includes(id)))}
  <button class="btn block" data-corrige="1" style="margin-top:12px">${n<t?"Corregir o completar":"Corregir mis respuestas"}</button>
  <div class="card"><h2 class="h3">Repetir el protocolo</h2><p class="hint">Está pensado para repetirlo cada año. Lo de ahora se archiva en el Diario y tu juego se queda hasta que lo cambies.${S.day?` «Hoy» te lo propondrá el ${fmtLargo(aniversario())}.`:""}</p><button class="btn block" id="newCycle">Archivar y empezar de nuevo</button></div>`;
}
function vProtocolo(){
  if(verMio())return mioHTML();
  if(verPortada())return portadaHTML();
  const mN=filled(MQ),nN=filled(NQ),iN=INTERRUPTS.filter((_,i)=>(S.ints["i"+i]||"").trim()).length,ahora=pasoAhora();
  const steps=[["manana","Mañana",mN,MQ.length],["dia","Durante el día",iN,6],["noche","Noche",nN,NQ.length]];
  const guiado=ui.guided!==false,limpio=guiado&&ui.step!=="dia";
  let h=limpio?`<h1 class="sr">Protocolo de un día: ${ui.step==="noche"?"noche":"mañana"}</h1>`:`<div class="kicker">Protocolo de un día</div><h1>Arregla tu vida en un día</h1>
  <p class="sub">Basado en «How to fix your entire life in 1 day», de Dan Koe. Bolígrafo, papel —o esta app— y mente abierta.</p>`;
  if(protoPasado())h+=`<button class="link" data-corrige="0">‹ Mi protocolo</button>`;
  h+=`<div class="steps${limpio?" finos":""}" role="group" aria-label="Partes del día">${steps.map(([k,l,c,t])=>`<button data-step="${k}" ${ui.step===k?'aria-current="step"':""}><b>${l}</b>${ahora===k?'<span class="pill">AHORA</span>':""}${c}/${t}<span class="sr"> respondidas</span><div class="bar" aria-hidden="true"><i style="width:${Math.round(c/t*100)}%"></i></div></button>`).join("")}</div>`;
  if(ui.step==="manana"){
    const pie=`<p class="intro" style="margin-top:16px">Excavación psicológica: de 15 a 30 minutos, a primera hora. No le pases esta reflexión a una IA; rompe el limitador de tu propia cabeza.</p>`;
    if(guiado)h+=guiadoHTML(MORNING,"Durante el día →","",pie,true);
    else{h+=pie+`<div class="gtop"><div class="timer" id="timerBox">${timerInner()}</div><button class="link" data-guided="1">Modo guiado (una a una)</button></div>`;
      let n=0;MORNING.forEach(b=>{h+=`<h2 class="block-title">${b.title}</h2><p class="hint">${b.intro}</p>`;b.qs.forEach(q=>{n++;h+=qCard(q[0],n,q[1],q[2])})});
      h+=`<button class="btn primary block" data-step="dia" style="margin-top:12px">Siguiente: durante el día →</button>`}
  }else if(ui.step==="dia"){
    const isDay=S.day===today(),cur=curInterrupt();
    h+=`<p class="intro" style="margin-top:16px">Rompe el piloto automático. Contempla durante todo el día lo que escribiste por la mañana. Cuando salte cada aviso, para y responde aunque sea una línea.</p>${recapHTML()}${prepHTML()}`;
    porHora().forEach(i=>{const it=INTERRUPTS[i],id="i"+i,now=isDay&&i===cur;
      h+=`<div class="card ${now?"now":""}"><div class="int"><div class="time" aria-hidden="true">${horaAviso(i)}</div><div style="flex:1"><p class="q" id="q-${id}"><span class="sr">A las ${horaAviso(i)}: </span>${esc(it[1])}${now?'<span class="pill">AHORA</span>':""}</p>
      <textarea data-i="${id}" aria-labelledby="q-${id}" placeholder="Lo que te viene…" style="min-height:70px">${esc(S.ints[id])}</textarea><div class="saved" data-s="${id}" aria-hidden="true">✓ Guardado</div></div></div></div>`});
    h+=`<h2 class="block-title">Para paseos, trayectos o ratos tumbado</h2>`;
    WALKS.forEach(w=>{h+=`<div class="card"><p class="q" id="q-${w[0]}">${esc(walkText(w[1]))}</p><textarea data-i="${w[0]}" aria-labelledby="q-${w[0]}" placeholder="…" style="min-height:70px">${esc(S.ints[w[0]])}</textarea><div class="saved" data-s="${w[0]}" aria-hidden="true">✓ Guardado</div></div>`});
    h+=`<button class="btn primary block" data-step="noche" style="margin-top:12px">Siguiente: la noche →</button>`;
  }else{
    const pie=`<p class="intro" style="margin-top:16px">Sintetiza lo descubierto en una dirección que empezarás a seguir mañana.</p>`;
    if(guiado)h+=guiadoHTML(NIGHT,"Crear mi juego →",recapNoche(),pie);
    else{h+=pie+recapNoche()+`<div class="gtop"><span></span><button class="link" data-guided="1">Modo guiado (una a una)</button></div>`;
      let n=0;NIGHT.forEach(b=>{h+=`<h2 class="block-title">${b.title}</h2><p class="hint">${b.intro}</p>`;b.qs.forEach(q=>{n++;h+=qCard(q[0],n,q[1],q[2])})});
      h+=`<div class="card"><h3>Cierra el día</h3><p class="hint">Vuelca tus frases y lentes en «Mi juego». Si allí ya tienes algo distinto, eliges qué se queda.</p><button class="btn primary block" id="toGame">Crear mi juego →</button></div>`}
  }
  return h;
}
// Misiones que tocaban un día, según el plan que había entonces
function tocaban(d){const f=ymd(d);if(f===today())return levHoy().length;
  let p=S.plan[0];for(const x of S.plan)if(x.d<=f)p=x;return p?p.n[d.getDay()]:levActivas().filter(x=>!x.dias||!x.dias.length||x.dias.includes(d.getDay())).length}
// Racha: días seguidos con al menos una misión. Los días sin misiones se saltan y se perdona un día de descanso por semana.
function streakDays(){
  let n=0,perdon=-99;
  for(let k=0;k<400;k++){const d=new Date();d.setDate(d.getDate()-k);const L=S.log[ymd(d)];
    if(L&&L.done&&L.done.length)n++;
    else if(k===0||tocaban(d)===0)continue;
    else if(k-perdon>=7){perdon=k}
    else break}
  return n;
}
// Qué toca ahora según la hora y lo ya respondido
function proximoPaso(){
  const mN=filled(MQ),nN=filled(NQ),m=minAhora(),fin=finAvisos(),cur=curInterrupt(),activo=S.day===today();
  if(mN>=MQ.length&&nN>=NQ.length)return null;
  if(nochePendiente())return {t:"Te quedó pendiente la síntesis",x:`Hiciste la mañana el ${fmtDate(S.day)}. Falta la noche: ${nN}/${NQ.length} respuestas.`,b:nN?"Seguir con la noche":"Hacer la síntesis",step:"noche"};
  if(porVenir()){const f=diasEntre(today(),S.day);return {t:`Tu protocolo es el ${fmtDate(S.day)}`,x:`${f===1?"Es mañana":`Faltan ${f} días`}. Reserva de 15 a 30 minutos a primera hora.`,b:"Ver los preparativos",step:"manana",prep:true}}
  if(hayJuego()&&!activo)return null;
  // De noche y sin la mañana hecha no hay nada que sintetizar
  if(m>=fin&&mN<MQ.length&&!nN)return mN?{t:"Termina antes la mañana",x:`Llevas ${mN} de ${MQ.length} preguntas. La síntesis de la noche se apoya en ellas.`,b:"Seguir con la mañana",step:"manana",alt:["Ir a la noche","noche"]}
    :{t:"Empieza mañana a primera hora",x:"La síntesis se hace al acabar el día, con la mañana ya escrita. Deja elegidos hoy el día y los avisos.",b:"Preparar el día",step:"manana",prep:true,alt:["Empezar ahora","manana"]};
  if(m<fin&&mN<MQ.length)return {t:mN?"Sigue con la mañana":"Empieza por la mañana",x:`${mN}/${MQ.length} preguntas respondidas. De 15 a 30 minutos, sin prisa.`,b:mN?"Seguir":"Empezar",step:"manana"};
  if(m<fin&&activo&&cur>=0)return {t:`Aviso de las ${horaAviso(cur)}`,x:INTERRUPTS[cur][1],b:"Responder",step:"dia",focus:"i"+cur};
  if(m<fin)return {t:"Durante el día",x:"Tu mañana está hecha. Responde a los avisos según vayan saltando.",b:"Ver los avisos",step:"dia"};
  if(nN<NQ.length)return {t:"Es hora de la síntesis",x:`${nN}/${NQ.length} respuestas de la noche.`,b:nN?"Seguir con la noche":"Ir a la noche",step:"noche"};
  return null;
}
const pasoBtn=p=>`<button class="btn primary block" data-go="protocolo" data-gostep="${p.step}"${p.prep?' data-prep="1"':""}${p.focus?` data-gofocus="${p.focus}"`:""}>${p.b}</button>${p.alt?`<button class="btn block" data-go="protocolo" data-gostep="${p.alt[1]}" style="margin-top:8px">${p.alt[0]}</button>`:""}`;
const faltaCopia=()=>{if(!(filled([...MQ,...NQ])||S.game.vision||S.game.antivision))return false;const t=Date.now(),last=PREF.lastBackup||0;return !(t-(last||PREF.since||t)<(last?7:2)*864e5||(PREF.snooze||0)>t)};
const jefeAcaba=()=>{const hs=S.boss.hitos.filter(x=>x.t.trim());return !S.game.month.trim()?"":S.boss.start&&diasEntre(S.boss.start,today())>=30?"plazo":hs.length&&hs.every(x=>x.done)?"hitos":""};
const revToca=()=>{const ref=(S.reviews.length?S.reviews[S.reviews.length-1].date:"")||S.gameSince;return !!ref&&Math.floor((Date.now()-new Date(ref+"T00:00").getTime())/864e5)>=7};
// Todo lo que pide atención, por orden: lo primero va arriba en grande y lo demás, en una línea cada cosa
function agenda(){
  const r=[],p=proximoPaso(),b=(c,l,pr)=>`<button class="btn${pr?" primary":""}" ${c}>${l}</button>`,j=jefeAcaba();
  if(p)r.push([p.t,p.x,()=>pasoBtn(p)]);
  if(j)r.push([j==="plazo"?"Han pasado los 30 días del jefe":"Todos los hitos hechos",j==="plazo"?"¿Lo has derrotado?":"No hace falta esperar a los 30 días.",pr=>b('id="boss-win"',"Derrotado: nuevo jefe",pr)+(j==="plazo"?b('id="boss-more"',"Sigue vivo: 30 días más"):"")]);
  if(revToca())r.push(["Revisión de la semana","Dos o tres líneas, con tu semana delante.",pr=>b('id="rv-open"',hayBorrador()?"Seguir la revisión empezada":"Hacer la revisión",pr)]);
  if(!S.game.month.trim())r.push([S.bosses.length?"Escribe el siguiente jefe":"Te falta el proyecto del mes",S.game.year.trim()?"Tu meta del año: "+S.game.year.trim():"Un proyecto concreto de 30 días.",pr=>b('id="jefe-nuevo"',"Escribir el jefe del mes",pr)]);
  if(S.archive.length&&!hayResp()&&!S.day&&!((PREF.snoozeCiclo||0)>Date.now()))r.push(["Tu protocolo nuevo","Archivaste el anterior. Elige el día y empieza en blanco.",pr=>b('data-go="protocolo" data-gostep="manana" data-prep="1"',"Preparar el día",pr)+b('data-luego="snoozeCiclo"',"Más tarde")]);
  if(protoPasado()&&S.day&&today()>=aniversario()&&!((PREF.snoozeAnual||0)>Date.now()))r.push(["Hace un año de tu protocolo","Está pensado para repetirlo cada año.",pr=>b('data-go="protocolo"',"Ver mi protocolo",pr)+b('data-luego="snoozeAnual"',"Más tarde")]);
  if(faltaCopia())r.push(["Haz una copia de seguridad",(PREF.lastBackup?"Hace más de una semana que no la haces.":"Todavía no has hecho ninguna.")+(leeNube()?"":" Todo vive solo en este móvil."),pr=>b('id="exp"',lblCopia(),pr)+b('id="bk-later"',"Más tarde")]);
  return r;
}
function agendaHTML(){
  const [a,...o]=agenda();if(!a)return "";
  return `<div class="card next"><div class="lbl">Ahora toca</div><h2 class="h3">${esc(a[0])}</h2><p class="hint">${esc(a[1])}</p><div class="row">${a[2](true)}</div></div>`+
    (o.length?`<div class="card otros"><div class="lbl">También</div>${o.map(x=>`<div class="otro"><div><b>${esc(x[0])}</b><span class="hint">${esc(x[1])}</span></div><div class="ob">${x[2]()}</div></div>`).join("")}</div>`:"");
}
function ringSVG(done,total,full){
  const r=40,c=2*Math.PI*r,p=total?Math.min(1,done/total):0;
  return `<svg class="ring" viewBox="0 0 100 100" role="img" aria-label="${done} de ${total} misiones hechas hoy${full?", todas completadas":""}"><circle cx="50" cy="50" r="48" class="rg-d"/><circle cx="50" cy="50" r="30" class="rg-d"/><circle cx="50" cy="50" r="${r}" class="rg-b"/>${done?`<circle cx="50" cy="50" r="${r}" class="rg-p" stroke-dasharray="${(c*p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 50 50)"/>`:""}<circle cx="50" cy="50" r="${r}" class="rg-o"/><text x="50" y="57" text-anchor="middle" class="rg-t">${done}/${total}</text></svg>`;
}
const diasEntre=(a,b)=>Math.round((new Date(b+"T00:00")-new Date(a+"T00:00"))/864e5);
function bossHoy(){
  const t=(S.game.month||"").trim();if(!t)return "";
  const B=S.boss,hs=B.hitos.filter(x=>x.t.trim()),hechos=hs.filter(x=>x.done).length,dia=B.start?diasEntre(B.start,today())+1:0,fin=dia>30;
  return `<div class="card"><div class="lbl">Jefe del mes${dia<1?` · empieza el ${fmtDate(B.start)}`:` · día ${Math.min(dia,30)} de 30`}</div><p style="margin:0 0 8px">${esc(t)}</p>
  ${hs.length?`<div class="bar" aria-hidden="true"><i style="width:${Math.round(hechos/hs.length*100)}%"></i></div><p class="hint" style="margin:6px 0">${hechos}/${hs.length} hitos${dia>=1&&!fin?` · ${30-dia===1?"queda 1 día":`quedan ${30-dia} días`}`:""}</p>`+hs.map(x=>`<button class="quest" role="checkbox" aria-checked="${x.done}" data-hq="${x.id}"><span class="chk" aria-hidden="true"></span><span class="qt">${esc(x.t)}</span></button>`).join(""):""}
  ${S.game.year.trim()?`<p class="hint" style="margin:8px 0 0"><b>Para la meta del año:</b> ${esc(S.game.year.trim())}</p>`:""}</div>`;
}
function vHoy(){
  const g=S.game,d=today(),log=S.log[d]||{done:[]},lev=levHoy(),todas=levActivas();
  const banner=danadoHTML()+installBannerHTML();
  if(!hayJuego()){
    const p=proximoPaso(),started=filled([...MQ,...NQ])>0;
    const q=p||(started?{t:"Crea tu juego",x:"Ya tienes las respuestas. Falta volcarlas en «Mi juego».",b:"Ir a la noche",step:"noche"}:{t:"Empieza el protocolo",x:"Unos 15 minutos por la mañana para empezar.",b:"Empezar el protocolo",step:"manana"});
    return `<div class="kicker">${fmtDate(d)}</div><h1>Empieza por el principio</h1>${banner}
    <div class="card empty-state"><p style="font-size:2.2rem;margin:0;color:var(--accent-ink)" aria-hidden="true">◎</p><p>Todavía no tienes tu juego. Haz el protocolo de un día: preguntas por la mañana, avisos durante el día y síntesis por la noche.</p>
    <p class="q">${esc(q.t)}</p><p class="hint">${esc(q.x)}</p>${pasoBtn(q)}${!started&&!q.prep?`<button class="btn block" data-go="protocolo" data-gostep="manana" data-prep="1" style="margin-top:8px">Elegir otro día y preparar los avisos</button>`:""}</div>`;
  }
  const total=lev.length,done=lev.filter(x=>log.done.includes(x.id)).length,streak=streakDays(),cel=celebrar;celebrar=false;
  const full=total>0&&done>=total,nN=filled(NQ);
  let week="",sr=[];
  for(let k=6;k>=0;k--){const dd=new Date();dd.setDate(dd.getDate()-k);const L=S.log[ymd(dd)];const c=k===0?done:(L&&L.done?L.done.length:0);
    const nn=k===0?total:((L&&L.n)||(c?tocaban(dd):0)),comp=nn>0&&c>=nn,r=Math.min(1,c/Math.max(nn||1,c));
    week+=`<div class="${k===0?"hoy-d":""}"><span class="col${k===0?" hoy":""}"><i style="height:${Math.round(r*100)}%"></i></span>${"DLMXJVS"[dd.getDay()]}<b>${c}${comp?" ✓":""}</b></div>`;
    sr.push(dd.toLocaleDateString("es-ES",{weekday:"long"})+": "+c+(comp?" (completo)":""))}
  const lastRev=S.reviews.length?S.reviews[S.reviews.length-1].date:"",toca=revToca();
  let plenos=0;for(let k=0;k<30;k++)if(estadoDia(enDias(-k)).comp)plenos++;
  const misiones=total?lev.map(x=>{const on=log.done.includes(x.id);return `<button class="quest" role="checkbox" aria-checked="${on}" data-q="${x.id}"><span class="chk" aria-hidden="true"></span><span class="qt">${esc(x.t)}</span></button>`}).join("")
    :(todas.length?`<p class="hint" style="margin:12px 0">Hoy no tienes misiones programadas. Descansa, o cambia los días de cada palanca en «Mi juego».</p>`
    :`<p class="hint" style="margin:12px 0">Una palanca es una acción pequeña que repites a diario y que mueve tu proyecto del mes. Añade dos o tres.</p><button class="btn" data-go="juego" style="margin-bottom:12px">Añadir palancas</button>`);
  const cierre=full?`<div class="card cierre"><div class="lbl">✓ Día completo</div><p class="motto" style="margin:0">Todas las misiones de hoy, hechas.</p>${S.day===d&&nN<NQ.length?`<p class="hint" style="margin:8px 0">Te falta la síntesis de la noche.</p><button class="btn primary" data-go="protocolo" data-gostep="noche">Ir a la síntesis</button>`:`<p class="hint" style="margin:8px 0 0">Hasta mañana.</p>`}</div>`:"";
  const borr=hayBorrador(),ay=enDias(-1),ea=estadoDia(ay);
  const ayer=minAhora()<720&&ea.toca>0&&!ea.comp&&(!S.gameSince||ay>=S.gameSince)?`<button class="link" data-cal="${ay}">Ayer quedaron ${ea.toca-ea.c} sin marcar: completar ayer</button>`:"";
  return `<div class="kicker">${fmtDate(d)}</div><h1>Hoy</h1>${banner}<div class="dos hoy"><div>${agendaHTML()}
  <h2 class="h2-mis">Misiones de hoy</h2>
  <div class="card" style="padding-top:4px;padding-bottom:4px">${misiones}</div>${ayer}
  ${cierre}
  <div class="card"><label class="lbl" for="note">Nota del día</label><textarea id="note" data-note="${d}" placeholder="¿Qué he aprendido hoy? ¿Qué me ha frenado?" style="min-height:70px">${esc(log.note)}</textarea><div class="saved" data-s="note" aria-hidden="true">✓ Guardado</div></div>
  <div class="card ringcard${full?" full":""}${cel?" cel":""}"><div class="rfila">${ringSVG(done,total,full)}<div><div class="lbl">Racha</div><div class="stat">${streak} ${streak===1?"día":"días"}</div><p class="hint" style="margin:6px 0 0">Días seguidos con al menos una misión. No la rompen los días sin misiones ni un descanso por semana.</p><p class="hint" style="margin:6px 0 0"><b>${plenos} ${plenos===1?"día completo":"días completos"}</b> en los últimos 30.</p></div></div>
  <div class="lbl" id="w-t" style="margin-top:12px">Últimos 7 días (✓ = todas)</div><div class="week" role="img" aria-labelledby="w-t" aria-describedby="w-d">${week}</div><p class="sr" id="w-d">${sr.join(", ")}</p></div></div>
  <div><div class="card rumbo"><div class="rm anti"><div class="lbl">✕ Me niego a esto</div><p class="motto ${g.antivision?"":"empty"}">${esc(g.antivision)||"Escribe tu anti-visión en «Mi juego»"}</p></div>
  <div class="rm vis"><div class="lbl">→ Estoy construyendo esto</div><p class="motto ${g.vision?"":"empty"}">${esc(g.vision)||"Escribe tu visión en «Mi juego»"}</p></div></div>
  ${bossHoy()}
  ${toca?"":`<div class="card rvcard"><h2 class="h3">Revisión de la semana</h2>${lastRev?`<p class="hint">La última fue el ${fmtDate(lastRev)}.</p>`:""}<button class="btn" id="rv-open">${borr?"Seguir la revisión empezada":"Hacer la revisión"}</button></div>`}</div></div>`;
}
// Datos ilegibles apartados al abrir
function danadoHTML(){return danados().length||bloqueado?`<div class="card aviso-dan" role="alert"><h2 class="h3">⚠ No se han podido leer tus datos</h2><p class="hint">${bloqueado?"No se ha tocado nada y la app no guardará encima.":"Se han apartado tal como estaban, sin borrarlos."} Descárgalos antes de seguir; si tienes una copia de seguridad, puedes restaurarla en Ajustes.</p><div class="row"><button class="btn primary" id="dan-dl">Descargar lo apartado</button>${bloqueado?"":`<button class="btn" id="dan-x">Descartarlo</button>`}</div></div>`:""}
const GAMEWHY={antivision:"Lo que te niegas a vivir: te da la energía para moverte.",vision:"La vida que quieres construir: te dice hacia dónde ir.",year:"La misión del año: cómo sabrás que has roto el patrón.",month:"El jefe final del mes: un proyecto concreto que te acerca a la meta del año.",levers:"Las acciones pequeñas de cada día que mueven el proyecto del mes.",constraints:"Lo que no estás dispuesto a sacrificar para lograr tu visión."};
const RADIOS=[92,77,62,47,32,17];
const textoJuego=k=>k==="levers"?levActivas().map(x=>x.t).join(" · "):(S.game[k]||"").trim();
function snipHTML(k){
  const row=GAME.find(g=>g[0]===k),t=textoJuego(k);
  return `<b>${row[1]}</b><p style="margin:4px 0 8px">${t?esc(t.length>160?t.slice(0,157)+"…":t):"Vacía. "+GAMEWHY[k]}</p><button class="btn" data-jump="${k}">${t?"Editar":"Escribir"}</button>`;
}
function juegoRingsHTML(){
  const has=k=>textoJuego(k)!=="",n=GAME.filter(([k])=>has(k)).length,sel=ui.ring&&GAME.some(g=>g[0]===ui.ring)?ui.ring:null;
  const rings=GAME.map(([k],i)=>`<circle cx="100" cy="100" r="${RADIOS[i]}" fill="none" class="gr-${i+1} ${has(k)?"gr-on":"gr-off"}${sel===k?" gr-sel":""}"/>`).join("");
  const nums=GAME.map(([k],i)=>`<circle cx="100" cy="${100-RADIOS[i]}" r="7.5" class="gr-n${has(k)?" on":""}"/><text x="100" y="${100-RADIOS[i]+3.2}" text-anchor="middle" class="gr-t${has(k)?" on":""}">${i+1}</text>`).join("");
  return `<div class="card"><svg class="rings" viewBox="0 0 200 200" role="img" aria-label="Seis círculos concéntricos, de fuera adentro: ${GAME.map(([k,name],i)=>(i+1)+" "+name+(has(k)?" escrita":" vacía")).join(", ")}. ${n} de 6 escritos. Toca uno para verlo.">${rings}${nums}</svg>
  <div class="gl">${GAME.map(([k,name],i)=>`<button class="gbtn" data-ring="${k}" aria-pressed="${sel===k}"><b>${i+1}</b> ${name}<span class="gst">${has(k)?"✓ escrita":"vacía"}</span></button>`).join("")}</div>
  <div class="hintbox" id="gsnip" aria-live="polite">${sel?snipHTML(sel):"Toca un círculo para ver lo que has escrito en él."}</div></div>`;
}
// Cierra el jefe actual, lo apunta en el Diario y deja sitio al siguiente
function cierraJefe(estado,nuevo){
  const hs=S.boss.hitos.filter(x=>x.t.trim()),t=S.game.month.trim();
  if(t)S.bosses.push({date:today(),t,estado,n:hs.length,hechos:hs.filter(x=>x.done).length});
  if(estado==="aplazado"){S.boss.start=today();return}
  S.game.month=nuevo||"";S.boss={start:nuevo?today():"",hitos:[]};
}
function abreCierre(){openSheet("Cerrar este jefe",`<p class="rtext">${esc(S.game.month.trim())}</p><p class="hint">Queda apuntado en el Diario con sus hitos, y podrás escribir el siguiente.</p>`,
  `<button class="btn primary block" data-cierra="derrotado">🏆 Derrotado</button><button class="btn block" data-cierra="dejado" style="margin-top:8px">Lo dejo sin terminar</button><button class="btn block" data-close="1" style="margin-top:8px">Cancelar</button>`)}
const ESTJEFE={derrotado:"🏆 Derrotado",aplazado:"Aplazado 30 días",dejado:"Cerrado sin terminar"};
function bossEdit(){
  const B=S.boss;
  return `<div class="boss"><label class="lbl" for="bossStart" style="display:block;margin-top:12px">Empieza el</label><input type="date" id="bossStart" value="${B.start}">
  <div class="lbl" style="margin-top:12px">Hitos del mes</div>
  ${B.hitos.map((x,i)=>`<div class="lever"><button class="x" role="checkbox" aria-checked="${x.done}" data-hitotg="${i}" aria-label="Hito ${i+1} hecho">${x.done?"✓":""}</button><input type="text" data-hito="${i}" value="${esc(x.t)}" enterkeyhint="next" placeholder="Hito ${i+1}" aria-label="Hito ${i+1}"><button class="x" data-hitodel="${i}" aria-label="Quitar hito ${i+1}">×</button></div>`).join("")}
  <button class="btn" id="addHito">+ Añadir hito</button>${S.game.month.trim()?` <button class="btn" id="boss-close">Cerrar este jefe</button>`:""}</div>`;
}
function vJuego(){
  if(!S.game.levers.length)S.game.levers=[{id:uid(),t:"",dias:[]}];
  const g=S.game,vacio=GAME.every(([k])=>textoJuego(k)==="");
  let h=`<div class="kicker">Tu vida como videojuego</div><h1>Mi juego</h1>
  <p class="sub">Círculos concéntricos que protegen tu mente de distracciones. Cuanto más juegas, más fuerza tienen. Toca uno para verlo.</p>`;
  if(vacio)h+=`<div class="card empty-state"><p style="margin:0 0 8px">Aquí vive tu juego: seis círculos, de lo que te niegas a vivir a lo que haces cada día. Empieza por el primero, o haz el protocolo y se rellenarán solos.</p><button class="btn primary" data-jump="antivision">Escribir mi anti-visión</button></div>`;
  h+=`<div class="dos juego"><div>${juegoRingsHTML()}</div><div>`;
  GAME.forEach(([k,name,tag,what])=>{
    h+=`<section class="g" aria-labelledby="gh-${k}"><div class="tag">${tag}</div><h2 class="h3" id="gh-${k}">${name}</h2><p class="what" id="gw-${k}">${what}</p>`;
    if(k==="levers"){
      const L=g.levers,n=L.length;
      h+=L.map((v,i)=>`<div class="lv"><div class="lever"><input type="text" data-lev="${i}" value="${esc(v.t)}" enterkeyhint="next" placeholder="Palanca ${i+1}" aria-label="Palanca ${i+1}">${n>1?`<button class="x" data-movelev="${i}" data-dir="-1" aria-label="Subir palanca ${i+1}" ${i===0?"disabled":""}>↑</button><button class="x" data-movelev="${i}" data-dir="1" aria-label="Bajar palanca ${i+1}" ${i===n-1?"disabled":""}>↓</button>`:""}<button class="x" data-dellev="${i}" aria-label="Quitar palanca ${i+1}">×</button></div>
        ${v.id?`<details class="dias"><summary>Días: ${diasTxt(v)}</summary><div class="dgrid">${DIAS.map(([w,nom,c])=>`<button class="dbtn" data-dia="${i}" data-wd="${w}" aria-pressed="${!!(v.dias&&v.dias.includes(w))}" aria-label="${nom}">${c}</button>`).join("")}</div><p class="hint" style="margin:0 0 6px">Si no marcas ninguno, la palanca sale todos los días.</p></details>`:""}</div>`).join("");
      h+=`<button class="btn" id="addLev">+ Añadir palanca</button>`;
    }else{
      h+=`<textarea data-g="${k}" aria-labelledby="gh-${k}" aria-describedby="gw-${k}" style="min-height:${k==="antivision"||k==="vision"?84:70}px" placeholder="…">${esc(g[k])}</textarea>`;
      if(k==="month")h+=bossEdit();
    }
    h+=`<div class="saved" data-s="g-${k}" aria-hidden="true">✓ Guardado</div></section>`;
  });
  h+=`<button class="btn block" id="fromNight" style="margin-top:4px">Rellenar huecos con mis respuestas de la noche</button></div></div>`;
  return h;
}
// ---- Diario
let dq="",diarioAll=false,calMes="";
// Un día: misiones hechas, las que tocaban, si se completó y si tiene nota
function estadoDia(d){const L=S.log[d],[y,m,k]=d.split("-").map(Number),f=new Date(y,m-1,k),c=d===today()?levHoy().filter(x=>L&&L.done.includes(x.id)).length:L?L.done.length:0;
  const toca=d>today()?0:d===today()?levHoy().length:(L&&L.n)||(c||(S.gameSince&&d>=S.gameSince)?tocaban(f):0);
  return {c,toca,comp:toca>0&&c>=toca,nota:!!(L&&(L.note||"").trim())}}
function calHTML(){
  const mes=calMes||today().slice(0,7),[y,m]=mes.split("-").map(Number),n=new Date(y,m,0).getDate(),hueco=(new Date(y,m-1,1).getDay()+6)%7;
  let c="";for(let i=0;i<hueco;i++)c+="<span></span>";
  for(let k=1;k<=n;k++){const d=mes+"-"+String(k).padStart(2,"0"),fut=d>today(),e=estadoDia(d),mk=fut?"":e.comp?"✓":e.toca?`${e.c}/${e.toca}`:e.c?String(e.c):"";
    c+=`<button class="cd${e.comp?" comp":e.c?" parte":""}${d===today()?" hoy":""}" data-cal="${d}" ${fut?"disabled":""} ><span class="sr">${fmtDate(d)}${fut?"":`: ${e.toca?`${e.c} de ${e.toca} misiones${e.comp?", completo":""}`:e.c?`${e.c} misiones`:"sin misiones"}${e.nota?", con nota":""}`}</span><b aria-hidden="true">${k}</b><span aria-hidden="true">${mk}${e.nota?"<i>✎</i>":""}</span></button>`}
  return `<div class="card cal"><div class="calt"><button class="x" data-mes="-1" aria-label="Mes anterior">‹</button><h2 class="h3" aria-live="polite">${new Date(y,m-1,1).toLocaleDateString("es-ES",{month:"long",year:"numeric"})}</h2><button class="x" data-mes="1" aria-label="Mes siguiente" ${mes>=today().slice(0,7)?"disabled":""}>›</button></div>
  <div class="cals" aria-hidden="true">${"LMXJVSD".split("").map(x=>`<span>${x}</span>`).join("")}</div><div class="calg">${c}</div><p class="hint" style="margin:8px 0 0">✓ completo · 1/3 a medias · ✎ con nota. Toca un día para corregirlo.</p></div>`;
}
const QTXT=(()=>{const m={};MORNING.concat(NIGHT).forEach(b=>b.qs.forEach(q=>{m[q[0]]=q[1]}));WALKS.forEach(w=>{m[w[0]]=w[1]});INTERRUPTS.forEach((it,i)=>{m["i"+i]=it[1]});return m})();
const ORDEN=[...MQ,...INTERRUPTS.map((_,i)=>"i"+i),...WALKS.map(w=>w[0]),...NQ];
// Para buscar sin que importen las tildes ni las mayúsculas
const llano=t=>t.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const fd=d=>d?fmtDate(d):"";
const pieEd=(tipo,ref,ed)=>`<div class="pie-ed">${ed?`<button class="link" data-ed="${tipo}" data-ref="${esc(ref)}">Editar</button>`:""}<button class="link" data-del="${tipo}" data-ref="${esc(ref)}">Borrar</button></div>`;
function diarioLista(){
  const q=llano(dq.trim()),hit=t=>!q||llano(t).includes(q);
  const notas=Object.keys(S.log).filter(d=>(S.log[d].note||"").trim()&&hit(S.log[d].note+" "+fmtDate(d))).sort().reverse();
  const revs=S.reviews.filter(r=>hit([r.date,fd(r.date),r.a1,r.a2,r.a3].join(" "))).slice().reverse();
  const ciclos=S.archive.filter(a=>hit([a.date,fd(a.date),...Object.values(a.answers),...Object.values(a.ints)].join(" "))).slice().reverse();
  const jefes=S.bosses.filter(b=>hit(b.t+" "+b.date+" "+fd(b.date))).slice().reverse();
  const total=notas.length+revs.length+ciclos.length+jefes.length;
  const vistas=diarioAll?notas:notas.slice(0,20);
  let h=q?`<p class="hint" role="status">${total} ${total===1?"resultado":"resultados"}</p>`:"";
  if(!total)return h+`<div class="card empty-state"><p style="margin:0">${q?"No hay nada que coincida.":"Aún no hay nada. Tus notas del día, revisiones semanales, ciclos archivados y jefes del mes aparecerán aquí."}</p></div>`;
  if(notas.length){h+=`<h2>Notas del día</h2>`+vistas.map(d=>`<div class="card"><div class="lbl">${fmtDate(d)}</div><p class="rtext">${esc(S.log[d].note)}</p>${pieEd("nota",d,true)}</div>`).join("");
    if(notas.length>vistas.length)h+=`<button class="btn block" data-more="1">Ver las ${notas.length-vistas.length} notas anteriores</button>`}
  if(revs.length)h+=`<h2>Revisiones semanales</h2>`+revs.map(r=>`<div class="card"><div class="lbl">${fd(r.date)}</div><p class="rtext"><b>Avance del jefe del mes:</b> ${esc(r.a1)||"—"}\n<b>Lo que evité:</b> ${esc(r.a2)||"—"}\n<b>Ajuste:</b> ${esc(r.a3)||"—"}</p>${pieEd("rev",J(r),true)}</div>`).join("");
  if(ciclos.length)h+=`<h2>Ciclos archivados</h2>`+ciclos.map(a=>{const ids=ORDEN.filter(id=>(a.answers[id]||a.ints[id]||"").trim());return `<details class="card recap"><summary>Ciclo del ${fd(a.date)} · ${ids.length} respuestas</summary>${ids.map(id=>`<div class="lbl" style="margin-top:12px">${esc(QTXT[id]||id)}</div><p class="rtext">${esc(a.answers[id]||a.ints[id])}</p>`).join("")}${pieEd("ciclo",J([a.date,a.answers,a.ints]))}</details>`}).join("");
  if(jefes.length)h+=`<h2>Jefes del mes</h2>`+jefes.map(b=>`<div class="card"><div class="lbl">${ESTJEFE[b.estado]} · ${fmtDate(b.date)}</div><p style="margin:0">${esc(b.t)}</p><p class="hint" style="margin:6px 0 0">${b.hechos}/${b.n} hitos</p>${pieEd("jefe",J(b))}</div>`).join("");
  return h;
}
// Días con al menos una misión hecha, por semana (lunes a domingo), en las últimas 12 semanas
function tendenciaDatos(hoy=new Date(),W=12){
  const h0=new Date(hoy.getFullYear(),hoy.getMonth(),hoy.getDate()),lunes=new Date(h0);lunes.setDate(h0.getDate()-((h0.getDay()+6)%7));
  const cols=[];
  for(let w=W-1;w>=0;w--){const ini=new Date(lunes);ini.setDate(lunes.getDate()-7*w);let c=0,comp=0;
    for(let k=0;k<7;k++){const d=new Date(ini);d.setDate(ini.getDate()+k);if(d>h0)break;const L=S.log[ymd(d)];if(L&&L.done&&L.done.length){c++;if(L.n&&L.done.length>=L.n)comp++}}
    cols.push({ini,c,comp,actual:w===0})}
  const cerradas=cols.filter(x=>!x.actual),media=cerradas.length?cerradas.reduce((a,x)=>a+x.c,0)/cerradas.length:0;
  return {cols,media,alguna:cols.some(x=>x.c>0)};
}
function tendenciaHTML(){
  const T=tendenciaDatos();if(!T.alguna)return "";
  const med=T.media.toFixed(1).replace(".",","),fmt=d=>d.getDate()+"/"+(d.getMonth()+1);
  const sr=T.cols.map(x=>`semana del ${fmt(x.ini)}: ${x.c} ${x.c===1?"día":"días"}${x.comp?` (${x.comp} completos)`:""}`).join("; ");
  return `<div class="card"><div class="lbl" id="tn-t">Tendencia · días con misiones por semana</div>
  <div class="week w12" role="img" aria-labelledby="tn-t" aria-describedby="tn-d">${T.cols.map((x,i)=>`<div><span class="col${x.actual?" hoy":""}"><i style="height:${Math.round(x.c/7*100)}%"></i></span>${i%3===0||x.actual?fmt(x.ini):"&nbsp;"}<b>${x.c}</b></div>`).join("")}</div>
  <p class="sr" id="tn-d">${sr}</p>
  <p class="hint" style="margin:8px 0 0">Últimas 12 semanas, de lunes a domingo (la barra con borde es la semana en curso). Media de las semanas cerradas: <b>${med}</b> ${med==="1,0"?"día":"días"} por semana.</p></div>`;
}
function vDiario(){
  return `<div class="kicker">Lo que has escrito</div><h1>Diario</h1><p class="sub">Tus notas, revisiones, ciclos archivados y jefes del mes.</p>
  ${calHTML()}${tendenciaHTML()}<label class="sr" for="dq">Buscar en el diario</label><input type="search" id="dq" placeholder="Buscar en el diario…" value="${esc(dq)}" autocomplete="off"><button class="btn block" id="nota-otra" style="margin-top:10px">+ Escribir la nota de otro día</button><div id="dl" class="dl">${diarioLista()}</div>`;
}
const copiaVieja=()=>{if(!(filled([...MQ,...NQ])||S.game.vision||S.game.antivision||Object.keys(S.log).length))return false;const t=Date.now(),last=PREF.lastBackup||0;return t-(last||PREF.since||t)>14*864e5};
const fila=(attr,t,est,cls)=>`<button class="fila${cls||""}" ${attr}><span><b>${t}</b>${est?`<small>${est}</small>`:""}</span><i aria-hidden="true">›</i></button>`;
function vAjustes(){
  const cop=PREF.lastBackup?`Última: ${new Date(PREF.lastBackup).toLocaleDateString("es-ES")}`:"Todavía no has hecho ninguna copia";
  return `<div class="kicker">Reinicio</div><h1>Ajustes</h1>${danadoHTML()}<div class="set">
  <h2>Apariencia</h2>
  <div class="card"><h3 id="fs-t">Tamaño de letra</h3><div class="seg" role="group" aria-labelledby="fs-t">${FS.map(([k,l])=>`<button data-fsz="${k}" aria-pressed="${PREF.fs===k}">${l}</button>`).join("")}</div>
  <h3 id="th-t" style="margin-top:14px">Aspecto</h3><div class="seg" role="group" aria-labelledby="th-t">${THEMES.map(([k,l])=>`<button data-theme-set="${k}" aria-pressed="${PREF.theme===k}">${l}</button>`).join("")}</div></div>

  <h2>Tu día</h2>
  <div class="card"><div class="campos"><div><label for="wakeIn">Empiezo la mañana a las</label><input type="time" id="wakeIn" value="${S.wake}"></div><div><label for="dayIn">Día del protocolo</label><input type="date" id="dayIn" value="${S.day||""}"></div></div><p class="hint" id="wake-msg" style="margin:8px 0 0">Avisos a las ${listaHoras()}.</p></div>

  <h2>Tus datos</h2>
  <div class="card filas">${copiaVieja()?`<div class="hintbox copia-vieja" role="status">⚠ Hace más de 14 días que no haces una copia. Hazla ahora${leeNube()?"":": es lo único que protege lo que has escrito"}.</div>`:""}
  ${fila('id="exp"',lblCopia(),cop)}${fila('id="exp-cif"',"Copia con contraseña","Cifrada: solo se abre con ella")}${fila('id="imp"',"Restaurar copia","Combinar o sustituir, con vista previa")}${fila('id="expTxt"',"Exportar respuestas como texto","Sin cifrar: lo lee cualquiera que tenga el archivo")}
  ${NUBE_LISTA?fila('id="nube"',"Sincronizar entre aparatos",`<span data-nube-est>${nubeTexto()}</span>`):""}${fila('id="cerr"',"Bloqueo al abrir",leeCerrojo()?"Activado, con PIN":"Sin activar")}
  ${hayResp()?fila('id="newCycle"',"Repetir el protocolo",`Archiva las respuestas y empieza en blanco${S.archive.length?` · ${S.archive.length} ${S.archive.length===1?"ciclo archivado":"ciclos archivados"}`:""}`):""}${fila('id="wipe"',"Borrar todos los datos","Antes te ofrece una copia"," danger")}
  <input type="file" id="impFile" accept=".json,application/json" hidden><p class="hint" id="persist-msg" style="margin:10px 0"></p></div>

  <h2>La app</h2>
  <div class="card filas">${isStandalone()?`<p class="hint" style="margin:12px 0">✓ Ya la estás usando como app instalada.</p>`:fila('id="set-install"',"Añadir a la pantalla de inicio","Sin tienda y sin registrarse")}
  ${fila('id="set-upd"',"Buscar actualizaciones",`<span id="upd-msg" role="status">Versión ${VERSION}. Se actualiza sola.</span>`)}${fila('id="set-nov"',"Novedades","")}${fila('id="privacy"',"Privacidad","No se recoge ningún dato")}${fila('id="creditos"',"Créditos y aviso","Dan Koe, tipografía y límites de la app")}
  <a class="fila" href="${REPO}/issues" target="_blank" rel="noopener"><span><b>Contacto y sugerencias</b><small>Abre GitHub</small></span><i aria-hidden="true">›</i></a></div>
  <p class="foot">Reinicio · versión ${VERSION}<br>Creada por Carlos Moreno Otto. © ${new Date().getFullYear()} Todos los derechos reservados. Uso personal gratuito.</p></div>`;
}
function abreCreditos(){openSheet("Créditos y aviso",`<p>Dan Koe, <b>«How to fix your entire life in 1 day»</b>, publicado en su boletín el 23 de diciembre de 2025 y en X (@thedankoe) el 12 de enero de 2026.</p><p><a class="btn" href="https://letters.thedankoe.com/p/how-to-fix-your-entire-life-in-1" target="_blank" rel="noopener">Leer el artículo (en inglés)</a></p>
  <p class="hint">Las preguntas y los textos de la app son una traducción y adaptación propia al castellano de las del artículo, resumidas. La app no reproduce el artículo; para el razonamiento completo, léelo en su fuente.</p>
  <p>Tipografía de los títulos: <b>Source Serif 4</b> (Adobe), con licencia SIL Open Font License 1.1.</p><h3>Aviso</h3><p class="hint">${DISCLAIMER}</p>`)}
function ajustesPersist(){const m=$("#persist-msg");if(!m||!navigator.storage||!navigator.storage.persisted)return;navigator.storage.persisted().then(p=>{m.textContent=p?"El navegador ha marcado estos datos como protegidos contra borrados automáticos.":"El navegador podría borrar estos datos si se queda sin espacio. Haz copias de vez en cuando."}).catch(()=>{})}
// Repintado por diferencias: solo se tocan los nodos que cambian, así no se pierden el foco, el cursor ni la posición
function syncAttrs(a,b){
  for(const at of [...b.attributes])if(a.getAttribute(at.name)!==at.value)a.setAttribute(at.name,at.value);
  for(const at of [...a.attributes])if(!b.hasAttribute(at.name)&&!(a.nodeName==="DETAILS"&&at.name==="open"))a.removeAttribute(at.name);
}
function patch(a,b){
  const ca=[...a.childNodes],cb=[...b.childNodes];
  cb.forEach((nb,i)=>{const na=ca[i];
    if(!na){a.appendChild(nb.cloneNode(true));return}
    if(na.nodeType!==nb.nodeType||na.nodeName!==nb.nodeName){a.replaceChild(nb.cloneNode(true),na);return}
    if(nb.nodeType!==1){if(na.nodeValue!==nb.nodeValue)na.nodeValue=nb.nodeValue;return}
    syncAttrs(na,nb);
    const n=na.nodeName;
    if(n==="TEXTAREA"){if(document.activeElement!==na&&na.value!==nb.value)na.value=nb.value;return}
    if(n==="INPUT"){if(document.activeElement!==na&&na.type!=="file"&&na.value!==nb.value)na.value=nb.value;return}
    patch(na,nb)});
  while(a.childNodes.length>cb.length)a.removeChild(a.lastChild);
}
function morphInto(root,html){const t=document.createElement("template");t.innerHTML=html;patch(root,t.content)}
let lastView="",diaPintado="";
function render(focusMain,focusSel){
  if(cerrado){if($("#cerrojo").hidden)pintaCerrojo();return}
  sincroniza();renderTabs();
  const a=$("#app");a.dataset.tab=ui.tab;
  const html=ui.tab==="hoy"?vHoy():ui.tab==="protocolo"?vProtocolo():ui.tab==="juego"?vJuego():ui.tab==="diario"?vDiario():vAjustes();
  const vista=ui.tab+"|"+(ui.tab==="protocolo"?(verMio()?"mio":verPortada()?"portada":ui.step+"|"+(ui.guided!==false)+"|"+(ui.gi||0)):"");
  if(!focusMain&&vista===lastView&&a.firstChild)morphInto(a,html);else a.innerHTML=html;
  if(focusMain)anotaSitio();
  lastView=vista;diaPintado=today();
  a.querySelectorAll("textarea").forEach(autosize);
  save();
  if(ui.tab==="ajustes")ajustesPersist();
  if(focusMain){scrollTo(0,0);a.classList.remove("vin");void a.offsetWidth;a.classList.add("vin");const f=focusSel&&a.querySelector(focusSel);(f||a).focus({preventScroll:true})}
}

/* ===================== «ATRÁS» DEL MÓVIL ===================== */
// Cada pestaña o parte del protocolo es un sitio del historial; una ventana abierta, también. «Atrás» cierra la ventana o vuelve al sitio anterior.
let hojaEnHist=false,volviendo=false,cola=null;
try{history.scrollRestoration="manual"}catch(e){}
const sitio=()=>({tab:ui.tab,step:ui.step});
const mismo=(a,b)=>!!a&&a.tab===b.tab&&(a.tab!=="protocolo"||a.step===b.step);
const anota=st=>{if(volviendo){cola=st;return}
  if(hojaEnHist&&!st.hoja){hojaEnHist=false;history.replaceState(st,"")}else history.pushState(st,"");if(st.hoja)hojaEnHist=true};
function anotaSitio(){const s=sitio();if(!hojaEnHist&&!volviendo&&mismo(history.state,s))return;anota(s)}
addEventListener("popstate",e=>{
  if(volviendo){volviendo=false;if(cola){const c=cola;cola=null;if(c.hoja||!mismo(history.state,c))anota(c)}return}
  if(!$("#sheet").hidden){hojaEnHist=false;
    if(!puedeCerrar()){anota({...sitio(),hoja:true});return}
    closeSheet();return}
  hojaEnHist=false;const st=e.state;
  if(st&&st.tab){ui.tab=st.tab;if(st.step&&st.step!==ui.step){ui.step=st.step;ui.gi=st.step==="noche"?primeraSinResponder(NIGHT):primeraSinResponder(MORNING)}render(true)}
});

/* ===================== HOJAS (VENTANAS) ===================== */
let lastFocus=null,sucia=false,scrollAntes=0;
// Con cambios sin guardar, la propia ventana lo pregunta
function puedeCerrar(){if(!sucia)return true;const s=$("#sheet .sheet");if(!$("#salir")){const d=document.createElement("div");d.id="salir";d.className="hintbox";d.setAttribute("role","alert");d.innerHTML=`<b>¿Cerrar sin guardar los cambios?</b><div class="row" style="margin-top:8px"><button class="btn primary" data-salir="0">Seguir escribiendo</button><button class="btn danger" data-salir="1">Cerrar sin guardar</button></div>`;s.insertBefore(d,s.querySelector("#sh-t").nextSibling)}
  s.scrollTop=0;$('#salir [data-salir="0"]').focus();return false}
// Pregunta con ventana propia: cada botón es [texto, clase, acción, ¿lleva a otra pantalla?]
let PQ=null;
function pregunta(tit,cuerpo,bts){openSheet(tit,cuerpo,bts.map((b,i)=>`<button class="btn ${b[1]} block" data-pq="${i}" style="margin-top:8px">${b[0]}</button>`).join("")+`<button class="btn block" data-close="1" style="margin-top:8px">Cancelar</button>`);PQ=bts}
function openSheet(title,body,foot){
  const s=$("#sheet");sucia=false;
  if(s.hidden){lastFocus=document.activeElement;scrollAntes=scrollY;document.body.style.top=-scrollAntes+"px";document.body.classList.add("con-hoja");if(!hojaEnHist)anota({...sitio(),hoja:true})}
  s.innerHTML=`<div class="sheet-bg" data-close="1"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh-t">
    <div class="grab" aria-hidden="true"></div><button class="xbtn" data-close="1" aria-label="Cerrar">✕</button><h2 id="sh-t">${title}</h2>${body}
    <div style="margin-top:16px">${foot||`<button class="btn primary block" data-close="1">Entendido</button>`}</div></div></div>`;
  s.hidden=false;s.querySelectorAll("textarea").forEach(autosize);setTimeout(()=>{const b=s.querySelector(".xbtn");b&&b.focus()},30);
}
// «sigue»: detrás viene un cambio de pestaña, que ocupa el sitio de la ventana en el historial
function closeSheet(sigue){IMP=null;CJ=null;ED=null;PQ=null;sucia=false;const s=$("#sheet");if(s.hidden)return;s.hidden=true;s.innerHTML="";
  document.body.classList.remove("con-hoja");document.body.style.top="";scrollTo(0,scrollAntes);
  if(lastFocus&&document.contains(lastFocus))lastFocus.focus({preventScroll:true});
  if(hojaEnHist&&sigue!==true){hojaEnHist=false;if(volviendo||cola){cola=null}else{volviendo=true;history.back()}}}
const cierraUsuario=()=>{if(puedeCerrar())closeSheet()};
$("#sheet").addEventListener("click",e=>{if(e.target.closest("[data-close]")&&(e.target.dataset.close||e.target.closest("button[data-close]")))cierraUsuario();
  const dc=e.target.closest("[data-cierra]");if(dc){const est=dc.dataset.cierra;closeSheet();conDeshacer(est==="derrotado"?"Jefe derrotado 🏆 Escribe el siguiente":"Jefe cerrado. Escribe el siguiente",()=>{cierraJefe(est);render()});return}
  const sa=e.target.closest("[data-salir]");if(sa){if(sa.dataset.salir==="1"){sucia=false;closeSheet()}else $("#salir").remove();return}
  const pq=e.target.closest("[data-pq]");if(pq&&PQ){const b=PQ[+pq.dataset.pq];closeSheet(b[3]);b[2]();return}
  const eq=e.target.closest("[data-edq]");if(eq&&ED){const id=eq.dataset.edq,on=!ED.done.has(id);on?ED.done.add(id):ED.done.delete(id);eq.setAttribute("aria-checked",on);sucia=true;return}
  const sb=e.target.closest("[data-seg]");if(sb){accionSeguro(sb.dataset.seg,sb);return}
  if(e.target.closest("#cj-ok"))aplicaJuego();
  if(e.target.closest("#ed-ok"))guardaEdicion();
  if(e.target.closest("#inst-now"))installNow();
  if(e.target.closest("#inst-exp"))hacerCopia();
  if(e.target.closest("#rv-save"))guardarRevision();
  if(e.target.closest("#imp-mrg"))aplicarCopia("mrg");
  if(e.target.closest("#imp-rep"))aplicarCopia("rep");
  const c=e.target.closest("#inst-copy");if(c){const u=location.origin+location.pathname;(navigator.clipboard?navigator.clipboard.writeText(u):Promise.reject()).then(()=>{c.textContent="✓ Enlace copiado"}).catch(()=>{c.textContent=u})}
});
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&!$("#sheet").hidden){cierraUsuario();return}
  if(e.key==="Tab"&&!$("#sheet").hidden){const f=[...$("#sheet").querySelectorAll("button,a,input,textarea,summary")].filter(x=>!x.disabled);if(!f.length)return;
    if(e.shiftKey&&document.activeElement===f[0]){e.preventDefault();f[f.length-1].focus()}else if(!e.shiftKey&&document.activeElement===f[f.length-1]){e.preventDefault();f[0].focus()}}
});
function openPrivacy(){openSheet("Privacidad",`<p>Reinicio no recoge ningún dato. No hay cuentas, ni analítica, ni publicidad, ni envío de información a nadie.</p>
  <p>Tus respuestas, tu juego y tu registro diario se guardan <b>solo en este móvil</b>, en el almacenamiento del navegador${NUBE_LISTA?", salvo que actives «Sincronizar entre aparatos»":""}. Si borras los datos del navegador o desinstalas la app, se pierden: usa la copia de Ajustes para conservarlos; la app te lo recuerda de vez en cuando.</p>
  ${NUBE_LISTA?`<p><b>Si activas la sincronización</b>, lo escrito sale del aparato ya cifrado con tu clave y se guarda en un servidor del autor (Cloudflare). Ni el servidor ni el autor pueden leerlo. Puedes borrarlo desde la propia ventana de sincronizar.</p>`:""}
  <p>El bloqueo con PIN evita que otro abra la app en tu móvil, pero no cifra lo que guarda el navegador.</p>
  <p>Los avisos del calendario se crean como un archivo que abres tú en tu móvil; la app no accede a tu calendario.</p>
  <p>Los enlaces al artículo de Dan Koe y a «Contacto y sugerencias» abren otras webs, con sus propias normas.</p>`)}

/* ===================== EVENTOS ===================== */
let lastType=0,saveT;const pend=new Set();function flash(id,ok){const el=document.querySelector(`[data-s="${id}"]`);if(!el)return;el.textContent=ok===false?"⚠ No se ha guardado":"✓ Guardado";el.classList.toggle("bad",ok===false);el.classList.add("on");clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove("on"),ok===false?4000:1200)}
function soon(id){lastType=Date.now();pend.add(id);clearTimeout(saveT);saveT=setTimeout(()=>{const ok=save();pend.forEach(i=>flash(i,ok));pend.clear()},300)}
function irPaso(step,tab){ui.tab=tab||"protocolo";if(step){ui.step=step;ui.gi=step==="manana"?primeraSinResponder(MORNING):step==="noche"?primeraSinResponder(NIGHT):0}render(true)}
const puedeCompartir=()=>{try{return !!(navigator.canShare&&navigator.canShare({files:[new File(["{}"],"a.json",{type:"application/json"})]}))}catch(e){return false}};
const lblCopia=()=>puedeCompartir()?"Guardar o compartir copia":"Descargar copia";
async function hacerCopia(clave){
  const name=`reinicio-copia-${today()}${clave?"-cifrada":""}.json`,txt=clave?await copiaCifrada(clave,J(S)):JSON.stringify(S,null,2);
  try{const f=new File([txt],name,{type:"application/json"});
    if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:"Copia de Reinicio"});PREF.lastBackup=Date.now();savePref();toast("Copia guardada");render();return true}
  }catch(e){if(e&&e.name==="AbortError")return false}
  download(name,txt,"application/json");PREF.lastBackup=Date.now();savePref();toast("Copia descargada");render();return true;
}
// ---- Restaurar copia: vista previa y dos formas de aplicarla
let IMP=null;
function resumenDatos(o){
  const game=GAME.filter(([k])=>k==="levers"?o.game.levers.some(x=>x.t.trim()):(o.game[k]||"").trim()).length;
  return {resp:[...Object.values(o.answers),...Object.values(o.ints)].filter(v=>v.trim()).length,game,
    dias:Object.keys(o.log).filter(d=>o.log[d].done.length||(o.log[d].note||"").trim()).length,revs:o.reviews.length,ciclos:o.archive.length,jefes:o.bosses.length};
}
const algo=o=>Object.values(resumenDatos(o)).some(v=>v>0)||o.boss.hitos.some(x=>x.t.trim());
function vistaPreviaCopia(n){
  const a=resumenDatos(S),b=resumenDatos(n),fila=(l,k)=>`<tr><th scope="row">${l}</th><td>${a[k]}</td><td>${b[k]}</td></tr>`;
  openSheet("Restaurar copia",`<p>Esto es lo que hay ahora en el móvil y lo que trae la copia. Elige cómo aplicarla.</p>
  <table class="tbl"><caption class="sr">Comparación entre lo que tienes y la copia</caption><thead><tr><th scope="col"></th><th scope="col">Ahora</th><th scope="col">La copia</th></tr></thead><tbody>
  ${fila("Respuestas escritas","resp")}${fila("Círculos del juego escritos","game")}${fila("Días con registro","dias")}${fila("Revisiones semanales","revs")}${fila("Ciclos archivados","ciclos")}${fila("Jefes del mes","jefes")}</tbody></table>
  <p class="hint"><b>Combinar</b> añade lo que falta de la copia y no pisa nada de lo que ya has escrito. <b>Sustituir</b> deja el móvil exactamente como la copia. En ambos casos podrás deshacerlo unos segundos.</p>`,
  `<div class="row"><button class="btn primary" id="imp-mrg">Combinar</button><button class="btn danger" id="imp-rep">Sustituir</button></div><button class="btn block" data-close="1" style="margin-top:8px">Cancelar</button>`);
}
function combinarDatos(a,b){
  const r=normalize(JSON.parse(JSON.stringify(a))),vacio=v=>!(v||"").trim();
  for(const k in b.answers)if(vacio(r.answers[k])&&!vacio(b.answers[k]))r.answers[k]=b.answers[k];
  for(const k in b.ints)if(vacio(r.ints[k])&&!vacio(b.ints[k]))r.ints[k]=b.ints[k];
  ["antivision","vision","year","month","constraints"].forEach(k=>{if(vacio(r.game[k])&&!vacio(b.game[k]))r.game[k]=b.game[k]});
  const porTexto=new Map(r.game.levers.filter(x=>x.t.trim()).map(x=>[x.t.trim().toLowerCase(),x.id])),ids=new Set(r.game.levers.map(x=>x.id)),mapa={};
  b.game.levers.forEach(x=>{const t=x.t.trim().toLowerCase();if(!t)return;
    if(porTexto.has(t)){mapa[x.id]=porTexto.get(t);return}
    const id=ids.has(x.id)?uid():x.id;ids.add(id);porTexto.set(t,id);mapa[x.id]=id;r.game.levers.push({id,t:x.t,dias:x.dias.slice()})});
  for(const d in b.log){const L=b.log[d],R=(r.log[d]=r.log[d]||{done:[]});
    R.done=[...new Set([...(R.done||[]),...L.done.map(i=>mapa[i]||i)])];
    if(vacio(R.note)&&!vacio(L.note))R.note=L.note;
    if(R.n==null&&L.n!=null)R.n=L.n}
  const union=(x,y,clave)=>{const v=new Set(x.map(clave)),o=x.slice();y.forEach(e=>{const c=clave(e);if(!v.has(c)){v.add(c);o.push(e)}});return o.sort((p,q)=>p.date<q.date?-1:p.date>q.date?1:0)};
  r.reviews=union(r.reviews,b.reviews,e=>[e.date,e.a1,e.a2,e.a3].join("|"));
  r.archive=union(r.archive,b.archive,e=>e.date+JSON.stringify(e.answers));
  r.bosses=union(r.bosses,b.bosses,e=>[e.date,e.t,e.estado].join("|"));
  if(!r.boss.start&&!r.boss.hitos.length&&(b.boss.start||b.boss.hitos.length))r.boss=b.boss;
  if(!r.day)r.day=b.day;
  r.gameSince=[r.gameSince,b.gameSince].filter(Boolean).sort()[0]||"";
  return normalize(r);
}
function aplicarCopia(modo){
  if(!IMP)return;const n=IMP;IMP=null;closeSheet();
  conDeshacer(modo==="mrg"?"Copia combinada":"Copia restaurada",()=>{S=modo==="mrg"?combinarDatos(S,n):n;save();render()});
}
function usaCopia(o){
  if(!isObj(o)||!isObj(o.answers)||!isObj(o.game))throw 0;const n=normalize(o);
  if(!algo(n)){toast("Esa copia está vacía: no hay nada que restaurar",null,5000);return}
  if(!algo(S)){conDeshacer("Copia restaurada",()=>{S=n;save();render()});return}
  vistaPreviaCopia(n);IMP=n}
// ---- Ventanas de contraseña, PIN y sincronización
const CLAVE=(id,l,ac,extra)=>`<label class="q" for="${id}">${l}</label><input type="password" id="${id}" autocomplete="${ac}" ${extra||""}>`;
let CIF=null;
function abreCifrada(o){openSheet("Copia con contraseña",`<div class="rv"><p class="hint">Escribe la contraseña con la que la guardaste.</p>${CLAVE("c1","Contraseña","off")}<p class="hint mal" id="seg-msg" role="alert"></p></div>`,`<button class="btn primary block" data-seg="abrir">Abrir la copia</button>`);CIF=o}
function abreCopiaCif(){openSheet("Copia con contraseña",`<div class="rv"><p class="hint">Sin la contraseña, la copia no se puede abrir: nadie la puede recuperar, tampoco el autor de la app.</p>${CLAVE("c1","Contraseña (8 caracteres o más)","new-password")}${CLAVE("c2","Repítela","new-password")}<p class="hint mal" id="seg-msg" role="alert"></p></div>`,`<button class="btn primary block" data-seg="copiar">Guardar la copia cifrada</button>`)}
function abrePin(){
  if(leeCerrojo()){pregunta("Bloqueo al abrir",`<p>Está activado: pide el PIN al abrir la app y cuando llevas más de un minuto fuera.</p>`,[["Cambiar el PIN","",()=>setTimeout(formPin,60)],["Quitar el bloqueo","danger",()=>{quitaCerrojo();render();toast("Bloqueo quitado")}]]);return}
  formPin()}
const PINA='inputmode="numeric" maxlength="8"';
function formPin(){openSheet("Bloqueo al abrir",`<div class="rv"><p class="hint">Pide un PIN al abrir la app y cuando llevas más de un minuto fuera. Protege de quien coge tu móvil desbloqueado; no cifra lo que guarda el navegador.</p>${CLAVE("c1","PIN, de 4 a 8 cifras","off",PINA)}${CLAVE("c2","Repítelo","off",PINA)}<p class="hint mal" id="seg-msg" role="alert"></p></div>`,`<button class="btn primary block" data-seg="pin">Activar</button>`)}
function abreNube(nueva){
  if(leeNube()){openSheet("Sincronizar entre aparatos",`<p>Este aparato está conectado. <b data-nube-est>${nubeTexto()}</b></p><p class="hint">Se sincroniza sola al abrir, al salir y después de cada cambio. Todo viaja cifrado con tu clave.</p><p class="hint mal" id="seg-msg" role="alert"></p>`,`<button class="btn primary block" data-seg="ahora">Sincronizar ahora</button><button class="btn block" data-seg="salir" style="margin-top:8px">Desconectar este aparato</button><button class="btn danger block" data-seg="vaciar" style="margin-top:8px">Borrar lo que hay en el servidor</button>`);return}
  openSheet("Sincronizar entre aparatos",`<div class="rv"><p class="hint">${nueva?"Es el primer aparato: esta será la clave. Apúntala; si la olvidas, nadie puede leer lo del servidor (lo de tus aparatos sigue en ellos).":"Usa la misma clave en el iPhone, el iPad y el Mac. Lo escrito sale de aquí ya cifrado: el servidor no puede leerlo."}</p>${CLAVE("c1","Clave (12 caracteres o más)",nueva?"new-password":"current-password")}${nueva?CLAVE("c2","Repítela","new-password"):""}<p class="hint mal" id="seg-msg" role="alert"></p></div>`,`<button class="btn primary block" data-seg="${nueva?"estrenar":"conectar"}">${nueva?"Crear y sincronizar":"Conectar"}</button>`)}
async function accionSeguro(que,b){
  const v=i=>($(i)||{}).value||"",msg=t=>{const m=$("#seg-msg");if(m)m.textContent=t},c1=v("#c1"),dos=que==="copiar"||que==="pin"||que==="estrenar";
  const min={copiar:8,estrenar:12,conectar:12}[que];
  if(que==="pin"&&!/^\d{4,8}$/.test(c1)){msg("El PIN tiene que tener de 4 a 8 cifras.");return}
  if(min&&c1.length<min){msg(`Tiene que tener ${min} caracteres o más.`);return}
  if(dos&&c1!==v("#c2")){msg("No coinciden.");return}
  const l=b.textContent;b.disabled=true;b.textContent="Un momento…";msg("");
  try{
    if(que==="copiar"){if(await hacerCopia(c1))closeSheet()}
    else if(que==="abrir"){let o;try{o=await abreCopia(c1,CIF)}catch(e){msg("Esa contraseña no abre la copia.");return}closeSheet();setTimeout(()=>{try{usaCopia(o)}catch(e){toast("Ese archivo no es una copia válida")}},60)}
    else if(que==="pin"){const cod=await creaCerrojo(c1);closeSheet();render();setTimeout(()=>openSheet("Guarda este código",`<p>Si olvidas el PIN, es la única forma de entrar sin perder lo escrito.</p><p class="codigo">${cod}</p><p class="hint">Apúntalo fuera de este móvil. No se vuelve a enseñar.</p>`,`<button class="btn primary block" data-close="1">Ya lo he guardado</button>`),60)}
    else if(que==="ahora"){if(!await sincronizaNube(true))msg(nubeTexto())}
    else if(que==="salir"){quitaNube();nubeEstado="";closeSheet();render();toast("Aparato desconectado. Lo escrito sigue aquí.")}
    else if(que==="vaciar"){closeSheet();setTimeout(()=>pregunta("Borrar lo del servidor",`<p>Se borra del servidor y se desconectan todos los aparatos. Lo escrito sigue en cada uno.</p>`,[["Borrar lo del servidor","danger",()=>vaciaNube().then(()=>{render();toast("Servidor vacío")}).catch(e=>toast(e.message,null,6000))]]),60)}
    else{const ok=await conectaNube(c1,que==="estrenar");closeSheet();render();toast(ok?"Conectado y sincronizado":"Conectado. "+nubeTexto(),null,5000)}
  }catch(e){if(e.cod==="sin-clave"){sucia=false;closeSheet();setTimeout(()=>{abreNube(true);$("#c1").value=c1},60)}else msg(e.cod?e.message:"No ha funcionado. Prueba otra vez.")}
  finally{b.disabled=false;b.textContent=l}}
document.addEventListener("keydown",e=>{if(e.key!=="Enter"||e.isComposing)return;const t=e.target;
  if(t.closest&&t.closest("#sheet")&&/^c[12]$/.test(t.id)){e.preventDefault();$("#sheet [data-seg]").click();return}
  // Intro en una palanca o un hito pasa al siguiente; en el último, añade otro
  const k=t.dataset&&(t.dataset.lev!==undefined?"lev":t.dataset.hito!==undefined?"hito":"");if(!k)return;
  e.preventDefault();const s=document.querySelector(`[data-${k}="${+t.dataset[k]+1}"]`);if(s)s.focus();else if(t.value.trim())$(k==="lev"?"#addLev":"#addHito").click()});
// La semana delante de las preguntas: cada palanca con sus días, los hitos y las notas
function semanaHTML(){
  const ds=[6,5,4,3,2,1,0].map(k=>enDias(-k)).filter(d=>!S.gameSince||d>=S.gameSince);
  const pal=levActivas().map(x=>{let t=0,h=0;ds.forEach(d=>{const w=new Date(d+"T12:00").getDay(),si=S.log[d]&&S.log[d].done.includes(x.id);if(si)h++;if(si||!x.dias||!x.dias.length||x.dias.includes(w))t++});return `<li>${esc(x.t)}: <b>${h} de ${t}</b> ${t===1?"día":"días"}</li>`}).join("");
  const hs=S.boss.hitos.filter(x=>x.t.trim()),not=ds.filter(d=>notaDe(d).trim());
  return `<details class="card semana" open><summary>Tus últimos 7 días</summary>${pal?`<ul>${pal}</ul>`:`<p class="hint">Sin palancas todavía.</p>`}
  ${hs.length?`<p><b>Hitos:</b> ${hs.filter(x=>x.done).length} de ${hs.length}</p>`:""}${S.game.year.trim()?`<p><b>Meta del año:</b> ${esc(S.game.year.trim())}</p>`:""}${S.game.constraints.trim()?`<p><b>Lo que no sacrificas:</b> ${esc(S.game.constraints.trim())}</p>`:""}
  ${not.length?`<p><b>Tus notas</b></p>${not.map(d=>`<p class="rtext"><span class="hint">${fmtDate(d)}</span>\n${esc(notaDe(d).trim())}</p>`).join("")}`:""}</details>`;
}
// La revisión se guarda en borrador mientras se escribe: cerrarla sin querer no pierde nada
const BORR=KEY+".rev";
let RV=Object.assign({},strMap(store.get(BORR,{})));
const hayBorrador=()=>["a1","a2","a3"].some(k=>(RV[k]||"").trim())||(RV.mes!==undefined&&RV.mes.trim()!==S.game.month.trim());
const cambiaMes=()=>RV.mes!==undefined&&!!RV.mes.trim()&&!!S.game.month.trim()&&RV.mes.trim()!==S.game.month.trim();
function openReview(){
  const g=S.game,ta=(k,id)=>`<textarea id="${id}" data-rv="${k}" style="min-height:70px">${esc(RV[k])}</textarea>`;
  openSheet("Revisión de la semana",`<div class="rv"><p class="hint">Una o dos líneas bastan. Si la cierras, se queda a medias y puedes seguir luego.</p>${semanaHTML()}
  <label class="q" for="rv1">¿Qué avanzó esta semana tu jefe del mes?</label><p class="hint" style="margin:0 0 6px">${esc(g.month)||"Aún no has escrito tu proyecto a 1 mes."}</p>${ta("a1","rv1")}
  <label class="q" for="rv2">¿Qué has evitado esta semana?</label>${ta("a2","rv2")}
  <label class="q" for="rv3">¿Qué ajustas para la próxima?</label>${ta("a3","rv3")}
  <label class="q" for="rv4">Proyecto a 1 mes (cámbialo si ya lo has terminado)</label><textarea id="rv4" data-rv="mes" style="min-height:70px">${esc(RV.mes!==undefined?RV.mes:g.month)}</textarea>
  <fieldset class="elige" id="rv-tipo"${cambiaMes()?"":" hidden"}><legend>Has cambiado el proyecto</legend><label><input type="radio" name="rvt" value="nuevo" checked> Es un jefe nuevo: el anterior queda derrotado en el Diario y la cuenta empieza hoy</label><label><input type="radio" name="rvt" value="texto"> Es el mismo, solo corrijo el texto</label></fieldset>
  <p class="hint mal" id="rv-msg" role="alert"></p></div>`,
  `<button class="btn primary block" id="rv-save">Guardar revisión</button>`);
}
function guardarRevision(){
  const t=k=>(RV[k]||"").trim(),hayTexto=["a1","a2","a3"].some(t),mes=RV.mes===undefined?S.game.month:RV.mes,otro=mes.trim()!==S.game.month.trim();
  if(!hayTexto&&!otro){$("#rv-msg").textContent="Escribe al menos una línea para guardarla.";$("#rv1").focus();return}
  const nuevo=cambiaMes()&&$('[name="rvt"]:checked').value==="nuevo",rv=RV;closeSheet();
  conDeshacer(hayTexto?"Revisión guardada":"Proyecto cambiado",()=>{
    if(hayTexto)S.reviews.push({date:today(),a1:rv.a1||"",a2:rv.a2||"",a3:rv.a3||""});
    if(nuevo)cierraJefe("derrotado",mes);else if(otro)ponMes(mes);
    RV={};quita(BORR);save();render()});
}
function ponMes(v){S.game.month=v;if(v.trim()&&!S.boss.start)S.boss.start=today();if(!v.trim()&&!S.boss.hitos.some(x=>x.t.trim()))S.boss={start:"",hitos:[]}}

// ---- Diario: corregir, borrar y escribir la nota de otro día
let ED=null;
const buscaReg=(tipo,ref)=>tipo==="rev"?S.reviews.findIndex(r=>J(r)===ref):tipo==="ciclo"?S.archive.findIndex(a=>J([a.date,a.answers,a.ints])===ref):S.bosses.findIndex(b=>J(b)===ref);
const notaDe=d=>(S.log[d]&&S.log[d].note)||"";
function ponNota(d,t){if(t.trim()){(S.log[d]=S.log[d]||{done:[]}).note=t}else if(S.log[d]){S.log[d].note="";if(!S.log[d].done.length)delete S.log[d]}}
function abreEdicion(tipo,ref){
  if(tipo==="rev"){const r=S.reviews[buscaReg("rev",ref)];if(!r)return;ED={tipo,ref,v:{a1:r.a1,a2:r.a2,a3:r.a3}};
    openSheet("Editar la revisión",`<div class="rv"><p class="hint">${fd(r.date)}</p>${[["a1","¿Qué avanzó tu jefe del mes?"],["a2","¿Qué evitaste?"],["a3","¿Qué ajustaste?"]].map(([k,l])=>`<label class="q" for="ed-${k}">${l}</label><textarea id="ed-${k}" data-edv="${k}" style="min-height:70px">${esc(r[k])}</textarea>`).join("")}</div>`,`<button class="btn primary block" id="ed-ok">Guardar cambios</button>`);return}
  const ayer=new Date();ayer.setDate(ayer.getDate()-1);const d=ref||ymd(ayer);ED={tipo:"nota",ref:d,v:{t:notaDe(d)}};
  openSheet(ref?"Editar la nota":"Nota de otro día",`<div class="rv">${ref?`<p class="hint">${fd(d)}</p>`:`<label class="q" for="ed-d">Día</label><input type="date" id="ed-d" max="${today()}" value="${d}">`}<label class="q" for="ed-t">Nota</label><textarea id="ed-t" data-edv="t" style="min-height:120px">${esc(ED.v.t)}</textarea><p class="hint mal" id="ed-msg" role="alert"></p></div>`,`<button class="btn primary block" id="ed-ok">Guardar la nota</button>`);
}
// Un día pasado: sus misiones y su nota
function misionesDe(d){const w=new Date(d+"T12:00").getDay(),hechas=(S.log[d]&&S.log[d].done)||[],L=levActivas();
  const r=L.filter(x=>hechas.includes(x.id)||((!S.gameSince||d>=S.gameSince)&&(!x.dias||!x.dias.length||x.dias.includes(w)))).map(x=>[x.id,x.t]);
  hechas.filter(id=>!L.some(x=>x.id===id)).forEach(id=>r.push([id,"Palanca que ya quitaste"]));return r}
function abreDia(d){
  const M=misionesDe(d),done=new Set((S.log[d]&&S.log[d].done)||[]);
  openSheet(fmtDate(d).replace(/^./,c=>c.toUpperCase()),`<div class="rv">${M.length?`<div role="group" aria-label="Misiones">${M.map(([id,t])=>`<button class="quest" role="checkbox" aria-checked="${done.has(id)}" data-edq="${esc(id)}"><span class="chk" aria-hidden="true"></span><span class="qt">${esc(t)}</span></button>`).join("")}</div>`:`<p class="hint">Ese día no había misiones.</p>`}<label class="q" for="ed-t">Nota</label><textarea id="ed-t" data-edv="t" style="min-height:96px">${esc(notaDe(d))}</textarea><p class="hint mal" id="ed-msg" role="alert"></p></div>`,`<button class="btn primary block" id="ed-ok">Guardar el día</button>`);
  ED={tipo:"dia",ref:d,v:{t:notaDe(d)},done,n:M.length};
}
function abreJefe(){
  const g=S.game,u=S.bosses[S.bosses.length-1];
  openSheet("El jefe del mes",`<div class="rv">${g.year.trim()?`<p><b>Tu meta del año:</b> ${esc(g.year.trim())}</p>`:""}${g.constraints.trim()?`<p><b>Lo que no sacrificas:</b> ${esc(g.constraints.trim())}</p>`:""}${u?`<p class="hint">El anterior: ${esc(u.t)} (${ESTJEFE[u.estado].replace("🏆 ","").toLowerCase()}).</p>`:""}
  <label class="q" for="ed-t">¿Qué proyecto de 30 días te acerca más?</label><textarea id="ed-t" data-edv="t" style="min-height:84px"></textarea>
  <label class="q" for="ed-h">Hitos, uno por línea (si quieres)</label><textarea id="ed-h" data-edv="h" style="min-height:84px"></textarea><p class="hint mal" id="ed-msg" role="alert"></p></div>`,`<button class="btn primary block" id="ed-ok">Empezar hoy</button>`);
  ED={tipo:"jefe",v:{t:"",h:""}};
}
function guardaEdicion(){
  if(!ED)return;const E=ED;
  if(E.tipo==="jefe"){if(!E.v.t.trim()){$("#ed-msg").textContent="Escribe el proyecto.";$("#ed-t").focus();return}
    closeSheet();conDeshacer("Jefe nuevo: 30 días por delante",()=>{S.game.month=E.v.t.trim();S.boss={start:today(),hitos:limpiaPal(E.v.h).map(t=>({id:uid(),t,done:false}))};render()});return}
  if(E.tipo==="dia"){closeSheet();conDeshacer("Día guardado",()=>{const L=S.log[E.ref]=S.log[E.ref]||{done:[]};L.done=[...E.done];if(!L.n||E.ref===today())L.n=Math.max(E.n,1);if(!E.done.size)delete L.n;ponNota(E.ref,E.v.t);render()});return}
  if(E.tipo==="nota"&&(!DAYRE.test(E.ref)||E.ref>today())){$("#ed-msg").textContent="Elige un día que ya haya llegado.";return}
  closeSheet();
  conDeshacer("Guardado",()=>{if(E.tipo==="nota")ponNota(E.ref,E.v.t);else{const i=buscaReg("rev",E.ref);if(i>=0)S.reviews[i]={date:S.reviews[i].date,...E.v}}render()});
}
function borraReg(tipo,ref){
  conDeshacer({nota:"Nota borrada",rev:"Revisión borrada",ciclo:"Ciclo borrado",jefe:"Jefe borrado"}[tipo],()=>{
    if(tipo==="nota")ponNota(ref,"");else{const i=buscaReg(tipo,ref);if(i>=0)({rev:S.reviews,ciclo:S.archive,jefe:S.bosses})[tipo].splice(i,1)}render()});
}
document.addEventListener("input",e=>{
  const t=e.target,d=t.dataset;
  if(t.id==="dq"){dq=t.value;const l=$("#dl");if(l)l.innerHTML=diarioLista();return}
  if(t.tagName==="TEXTAREA")autosize(t);
  let fid=null;
  // El día se fija al empezar la mañana; si se empezó otro día y se quedó a medias, cuenta el día en que se retoma
  const enMarcha=filled(MQ)>=MQ.length||filled(NQ)>0||Object.values(S.ints).some(v=>v.trim());
  if(d.a){S.answers[d.a]=t.value;if(MQ.includes(d.a)&&(!S.day||(S.day<today()&&!enMarcha)))S.day=today();fid=d.a}
  else if(d.i){S.ints[d.i]=t.value;fid=d.i}
  else if(d.g){if(d.g==="month")ponMes(t.value);else S.game[d.g]=t.value;fid="g-"+d.g;if(!S.gameSince&&t.value.trim())S.gameSince=today();}
  else if(d.lev!==undefined){const L=S.game.levers,i=+d.lev;if(!L[i])L[i]={id:uid(),t:"",dias:[]};L[i].t=t.value;fid="g-levers";if(!S.gameSince&&t.value.trim())S.gameSince=today()}
  else if(d.hito!==undefined){const H=S.boss.hitos[+d.hito];if(H)H.t=t.value;fid="g-month"}
  else if(d.note){(S.log[d.note]=S.log[d.note]||{done:[]}).note=t.value;fid="note"}
  else if(d.rv){RV[d.rv]=t.value;store.set(BORR,RV);lastType=Date.now();if(d.rv==="mes")$("#rv-tipo").hidden=!cambiaMes();$("#rv-msg").textContent="";return}
  else if(d.edv&&ED){ED.v[d.edv]=t.value;sucia=true;return}
  if(fid)soon(fid);
});
document.addEventListener("change",e=>{
  const id=e.target.id;
  if(id==="ed-d"&&ED){const d=e.target.value;ED.ref=d;if(!sucia){ED.v.t=notaDe(d);$("#ed-t").value=ED.v.t}else if(notaDe(d)&&!ED.v.t.includes(notaDe(d))){ED.v.t=notaDe(d)+"\n"+ED.v.t;$("#ed-t").value=ED.v.t;$("#ed-msg").textContent="Ese día ya tenía una nota: la tienes encima de lo nuevo."}return}
  if(id==="dayIn"){S.day=e.target.value;save();toast("Día guardado")}
  if(id==="icsDate"){const v=e.target.value;$("#ics-msg").textContent=v&&v<today()?"Ese día ya ha pasado. Elige hoy u otro día.":"";if(v>=today()){S.day=v;save();render()}}
  if(id==="wakeIn"&&HORARE.test(e.target.value)){S.wake=e.target.value;S.avisos={};save();render();toast("Horarios actualizados")}
  if(e.target.dataset.av!==undefined&&HORARE.test(e.target.value)){const i=+e.target.dataset.av;if(aMin(e.target.value)===minBase(i))delete S.avisos["i"+i];else S.avisos["i"+i]=e.target.value;save();render()}
  if(id==="bossStart"&&DAYRE.test(e.target.value)){S.boss.start=e.target.value;save();render()}
  if(id==="impFile"){const f=e.target.files[0];if(!f)return;
    f.text().then(txt=>{try{const o=JSON.parse(txt);if(isObj(o)&&o.cifrada){abreCifrada(o);return}usaCopia(o)}catch(_){toast("Ese archivo no es una copia válida")}});
    e.target.value=""}
});
document.addEventListener("click",e=>{
  if(e.target.closest("#sheet"))return;
  const sv=e.target.closest(".rings");
  if(sv){const r=sv.getBoundingClientRect(),sc=200/r.width,x=(e.clientX-r.left)*sc-100,y=(e.clientY-r.top)*sc-100,dist=Math.hypot(x,y);
    let best=-1,bd=1e9;RADIOS.forEach((R,i)=>{const dd=Math.abs(dist-R);if(dd<bd){bd=dd;best=i}});
    if(bd<=8){ui.ring=GAME[best][0];render()}return}
  const b=e.target.closest("button");if(!b)return;const d=b.dataset;
  if(d.tab){sinPortada=corrige=false;ui.tab=d.tab;render(true);return}
  if(d.go){sinPortada=!d.prep;corrige=!!d.gostep;irPaso(d.gostep||null,d.go);if(d.gofocus)setTimeout(()=>{const t=document.querySelector(`[data-i="${d.gofocus}"]`);t&&t.scrollIntoView({block:"center"})},60);return}
  if(d.corrige){corrige=d.corrige==="1";sinPortada=true;if(corrige){ui.step=filled(MQ)<MQ.length?"manana":"noche";ui.gi=primeraSinResponder(ui.step==="noche"?NIGHT:MORNING)}render(true);return}
  if(d.cal){abreDia(d.cal);return}
  if(d.mes){const [y,m]=(calMes||today().slice(0,7)).split("-").map(Number);calMes=ymd(new Date(y,m-1+ +d.mes,1)).slice(0,7);render();return}
  if(d.luego){PREF[d.luego]=Date.now()+30*864e5;savePref();render();return}
  if(d.step){sinPortada=true;irPaso(d.step,"protocolo");return}
  if(d.guided!==undefined){ui.guided=d.guided==="1";if(ui.guided){ui.gi=ui.step==="noche"?primeraSinResponder(NIGHT):primeraSinResponder(MORNING)}render(true);return}
  if(d.gnav!==undefined){const L=flat(ui.step==="noche"?NIGHT:MORNING),n=+d.gnav;
    if(n>0&&(ui.gi||0)>=L.length-1){ui.gi=0;if(ui.step==="manana"){ui.step="dia";render(true)}else crearJuego();return}
    ui.gi=Math.max(0,Math.min(L.length-1,(ui.gi||0)+n));render(true,'.q[tabindex="-1"]');return}
  if(d.timer!==undefined){const m=+d.timer;cambiaTimer(m);const bx=$("#timerBox"),f=bx.querySelector("button");f&&f.focus();return}
  if(d.ring!==undefined){ui.ring=ui.ring===d.ring?null:d.ring;render();const nb=document.querySelector(`[data-ring="${d.ring}"]`);nb&&nb.focus();return}
  if(d.jump){const h=document.getElementById("gh-"+d.jump),sec=h&&h.closest("section");
    if(sec){sec.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});const f=sec.querySelector("textarea,input");f&&f.focus({preventScroll:true})}return}
  if(d.q!==undefined){const k=today(),id=d.q,L=(S.log[k]=S.log[k]||{done:[]});L.done=L.done.includes(id)?L.done.filter(x=>x!==id):[...L.done,id];
    const lev=levHoy();L.n=lev.length;const completo=lev.length>0&&lev.every(x=>L.done.includes(x.id));if(completo)celebrar=true;
    render();const nb=document.querySelector(`[data-q="${id}"]`);nb&&nb.focus();if(nb&&L.done.includes(id)){const c=nb.querySelector(".chk");c&&c.classList.add("pop")}navigator.vibrate&&navigator.vibrate(completo?[20,50,20]:12);
    if(completo){const n=streakDays();toast(`Misiones de hoy completadas 🔥 Racha de ${n} ${n===1?"día":"días"}`)};return}
  if(d.hq!==undefined){const h=S.boss.hitos.find(x=>x.id===d.hq);if(h){h.done=!h.done;save();render();const nb=document.querySelector(`[data-hq="${d.hq}"]`);nb&&nb.focus();if(nb&&h.done){const c=nb.querySelector(".chk");c&&c.classList.add("pop")}}return}
  if(d.hitotg!==undefined){const h=S.boss.hitos[+d.hitotg];if(h){h.done=!h.done;save();render();const nb=document.querySelector(`[data-hitotg="${d.hitotg}"]`);nb&&nb.focus();if(nb&&h.done)nb.classList.add("pop")}return}
  if(d.hitodel!==undefined){const i=+d.hitodel,it=S.boss.hitos[i],q=()=>{S.boss.hitos.splice(i,1);render()};it&&it.t.trim()?conDeshacer("Hito quitado",q):q();return}
  if(d.dia!==undefined){const L=S.game.levers[+d.dia];if(L){const w=+d.wd;L.dias=L.dias||[];L.dias=L.dias.includes(w)?L.dias.filter(x=>x!==w):[...L.dias,w].sort();save();render()}return}
  if(d.ed){abreEdicion(d.ed,d.ref);return}
  if(d.del){borraReg(d.del,d.ref);return}
  if(d.more){diarioAll=true;render();return}
  if(d.movelev!==undefined){const i=+d.movelev,j=i+ +d.dir,L=S.game.levers;if(j<0||j>=L.length)return;[L[i],L[j]]=[L[j],L[i]];render();
    const nb=document.querySelector(`[data-movelev="${j}"][data-dir="${d.dir}"]`)||document.querySelector(`[data-movelev="${j}"]:not([disabled])`);nb&&nb.focus();return}
  if(d.dellev!==undefined){const i=+d.dellev,it=S.game.levers[i],q=()=>{S.game.levers.splice(i,1);render()};it&&it.t.trim()?conDeshacer("Palanca quitada",q):q();return}
  if(d.fsz){PREF.fs=d.fsz;savePref();applyLook();render();document.querySelector(`[data-fsz="${d.fsz}"]`).focus();return}
  if(d.themeSet){PREF.theme=d.themeSet;savePref();applyLook();render();document.querySelector(`[data-theme-set="${d.themeSet}"]`).focus();return}
  switch(b.id){
    case "addLev":S.game.levers.push({id:uid(),t:"",dias:[]});render();setTimeout(()=>{const ins=document.querySelectorAll("[data-lev]");ins[ins.length-1].focus()},30);break;
    case "addHito":S.boss.hitos.push({id:uid(),t:"",done:false});render();setTimeout(()=>{const ins=document.querySelectorAll("[data-hito]");ins[ins.length-1].focus()},30);break;
    case "prep-go":sinPortada=true;S.day=today();irPaso("manana");break;
    case "av-azar":{let u=wakeMin()+30;INTERRUPTS.forEach((_,i)=>{const q=INTERRUPTS.length-1-i;u=Math.min(1435-5*q,Math.max(u+20,Math.round((minBase(i)+Math.random()*70-35)/5)*5));S.avisos["i"+i]=fmtMin(u)});save();render();break}
    case "av-base":S.avisos={};save();render();break;
    case "jefe-nuevo":abreJefe();break;
    case "exp-cif":abreCopiaCif();break;
    case "nube":abreNube();break;
    case "cerr":abrePin();break;
    case "creditos":abreCreditos();break;
    case "icsBtn":makeICS();break;
    case "toGame":crearJuego();break;
    case "fromNight":{let n=0;const previa=huecos();if(!previa){toast("No había huecos que rellenar");break}
      conDeshacer(()=>n===1?"1 hueco rellenado":`${n} huecos rellenados`,()=>{n=fillGame();render()});break}
    case "nota-otra":abreEdicion("nota","");break;
    case "dan-dl":{const k=danados();download(`reinicio-ilegible-${today()}.txt`,bloqueado?ultimo:k.map(lee).join("\n\n"),"text/plain");break}
    case "dan-x":pregunta("Descartar lo apartado",`<p>Se borran los datos que no se pudieron leer. No se puede deshacer.</p>`,[["Descartarlo","danger",()=>{danados().forEach(quita);render()}]]);break;
    case "exp":case "exp-w":hacerCopia();break;
    case "bk-later":PREF.snooze=Date.now()+3*864e5;savePref();render();break;
    case "rv-open":openReview();break;
    case "boss-win":conDeshacer("Jefe derrotado 🏆 Escribe el siguiente en «Mi juego»",()=>{cierraJefe("derrotado");render()});break;
    case "boss-more":conDeshacer("Otros 30 días para el jefe",()=>{cierraJefe("aplazado");render()});break;
    case "boss-close":abreCierre();break;
    case "imp":$("#impFile").click();break;
    case "expTxt":download(`reinicio-respuestas-${today()}.txt`,asText(),"text/plain");break;
    case "newCycle":if(![...Object.values(S.answers),...Object.values(S.ints)].some(v=>v.trim())){toast("Todavía no hay respuestas que archivar");break}
      pregunta("Repetir el protocolo",`<p>Tus respuestas se archivan en el Diario y las preguntas quedan en blanco. Tu juego se conserva hasta que lo cambies.</p>`,[["Archivar y empezar de nuevo","primary",()=>conDeshacer("Ciclo archivado",()=>{S.archive.push({date:today(),answers:S.answers,ints:S.ints});S.answers={};S.ints={};S.day="";ui.tab="protocolo";ui.step="manana";ui.gi=0;sinPortada=corrige=false;render(true)}),true]]);break;
    case "wipe":{const ya=()=>borraTodo();pregunta("Borrar todos los datos",`<p>Se borran de este aparato las respuestas, el juego y el Diario, y se quitan el PIN y la sincronización. No se puede deshacer.${leeNube()?" Lo que hay en el servidor y en tus otros aparatos no se toca.":""}</p>`,
      algo(S)?[["Hacer antes una copia","primary",()=>{hacerCopia().then(ok=>{if(ok)pregunta("¿Has guardado la copia?",`<p>Compruébalo antes de seguir: después de borrar, es lo único que queda.</p>`,[["Sí, borrar todos los datos","danger",ya,true]])})}],["Borrar sin copia","danger",ya,true]]:[["Borrar","danger",ya,true]]);break}
    case "privacy":openPrivacy();break;
    case "set-install":case "ib-how":openInstall();break;
    case "ib-x":store.set("reinicio-install-hide",1);render();break;
    case "set-nov":verNovedades(null);break;
    case "set-upd":{const m=$("#upd-msg");b.disabled=true;m.textContent="Comprobando…";
      buscarVersion(true).then(v=>{b.disabled=false;
        if(!EN_WEB)m.textContent="Solo se puede comprobar en la app publicada.";
        else if(v==null)m.textContent="No se ha podido comprobar. ¿Tienes conexión a internet?";
        else if(verCmp(v,VERSION)>0)m.textContent=`Hay una versión nueva (${v}). Se instalará en un momento.`;
        else m.textContent=`✓ Tienes la última versión (${VERSION}).`});break}
  }
});

function borraTodo(){sincroniza();quitaNube();nubeEstado="";quitaCerrojo();S=blank();RV={};quita(BORR);cambiaTimer(0);danados().forEach(quita);["lastBackup","snooze","snoozeCiclo","snoozeAnual"].forEach(k=>delete PREF[k]);PREF.since=Date.now();savePref();ui={tab:"hoy",step:"manana",gi:0};calMes="";render(true);toast("Datos borrados")}
const limpiaPal=t=>t.split(/\n+/).map(s=>s.replace(/^\s*(?:[-•*]|\d+[.)])\s*/,"").trim()).filter(Boolean);
const DENOCHE=[["antivision","n3"],["vision","n4"],["year","l1"],["month","l2"]];
// Un proyecto que ya se cerró no vuelve solo desde las respuestas de la noche
const jefeCerrado=t=>S.bosses.some(b=>b.estado!=="aplazado"&&b.t.trim()===t.trim());
const deNoche=k=>{const id=(DENOCHE.find(x=>x[0]===k)||[])[1],t=(S.answers[id]||"").trim();return k==="month"&&jefeCerrado(t)?"":t};
const huecos=()=>DENOCHE.filter(([k])=>!S.game[k].trim()&&deNoche(k)).length+(!levActivas().length&&limpiaPal(S.answers.l3||"").length?1:0);
function fillGame(){
  const g=S.game;let n=0;
  DENOCHE.forEach(([k])=>{const v=deNoche(k);if(!g[k].trim()&&v){k==="month"?ponMes(v):g[k]=v;n++}});
  if(!levActivas().length&&limpiaPal(S.answers.l3||"").length){g.levers=limpiaPal(S.answers.l3).map(t=>({id:uid(),t,dias:[]}));n++}
  if(n&&!S.gameSince)S.gameSince=today();
  save();return n;
}
// «Crear mi juego»: rellena lo vacío y, donde ya hay algo distinto, enseña lo de antes y lo nuevo para elegir
let CJ=null;
function conflictos(){
  const r=DENOCHE.filter(([k])=>S.game[k].trim()&&deNoche(k)&&S.game[k].trim()!==deNoche(k)).map(([k])=>[k,S.game[k].trim(),deNoche(k)]);
  const a=levActivas().map(x=>x.t.trim()),b=limpiaPal(S.answers.l3||"");
  if(a.length&&b.some(t=>!a.some(x=>llano(x)===llano(t))))r.push(["levers",a.join("\n"),b.join("\n")]);
  return r;
}
function crearJuego(){
  const C=conflictos();
  if(!C.length){if(!huecos()){ui.gi=0;ui.tab="juego";render(true);toast(hayJuego()?"Tu juego ya estaba al día":"Escribe antes tus frases de la noche");return}
    conDeshacer("Tu juego está listo. Revísalo y ajústalo.",()=>{fillGame();ui.gi=0;ui.tab="juego";render(true)});return}
  const def=S.archive.length?"new":"old";
  openSheet("Tu juego, antes y ahora",`<p class="hint">Ya tenías esto escrito y tus respuestas de la noche dicen otra cosa. Elige qué se queda.</p>${C.map(([k,a,b])=>{const pal=k==="levers",op=(v,l,t)=>`<label><input type="radio" name="cj-${k}" value="${v}"${def===v?" checked":""}><span><b>${l}</b>${t?`<span class="rtext">${esc(t)}</span>`:""}</span></label>`;
    return `<fieldset class="elige"><legend>${GAME.find(g=>g[0]===k)[1]}</legend>${op("old","Lo de antes",a)}${op("new","Lo nuevo",b)}${pal?op("both","Las dos cosas",""):""}</fieldset>`}).join("")}`,
    `<button class="btn primary block" id="cj-ok">Guardar mi juego</button><button class="btn block" data-close="1" style="margin-top:8px">Cancelar</button>`);
  CJ=C;
}
function aplicaJuego(){
  if(!CJ)return;const el=CJ.map(([k,,b])=>[k,$(`[name="cj-${k}"]:checked`).value,b]);closeSheet(true);
  conDeshacer("Tu juego está listo. Revísalo y ajústalo.",()=>{
    el.forEach(([k,v,b])=>{if(v==="old")return;
      if(k==="month"){const hs=S.boss.hitos.filter(x=>x.t.trim());cierraJefe(hs.length&&hs.every(x=>x.done)?"derrotado":"dejado",b)}
      else if(k==="levers"){const ant=S.game.levers.filter(x=>x.t.trim()),nue=limpiaPal(b).map(t=>ant.find(x=>llano(x.t.trim())===llano(t))||{id:uid(),t,dias:[]});S.game.levers=v==="both"?[...ant,...nue.filter(x=>!ant.includes(x))]:nue}
      else S.game[k]=b});
    fillGame();ui.gi=0;ui.tab="juego";render(true)});
}
function download(name,content,type){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([content],{type}));a.download=name;a.tabIndex=-1;a.setAttribute("aria-hidden","true");document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
const icsEsc=s=>s.replace(/\\/g,"\\\\").replace(/;/g,"\\;").replace(/,/g,"\\,").replace(/\n/g,"\\n");
function makeICS(){
  const day=($("#icsDate").value||today()),msg=$("#ics-msg"),hoy=day===today();
  // Los avisos que ya han pasado no se crean
  const van=INTERRUPTS.map((_,i)=>i).filter(i=>!hoy||minAviso(i)>minAhora());
  if(day<today()){msg.textContent="Ese día ya ha pasado. Elige hoy u otro día.";return}
  if(!van.length){msg.textContent="Los avisos de hoy ya han pasado. Elige otro día.";return}
  msg.textContent="";S.day=day;save();
  // En el iPhone, un enlace se abre en Safari, que no ve los datos de la app instalada: allí se indica en vez de enlazar
  const enIcono=IS_IOS&&isStandalone(),enlace=location.origin+location.pathname+"?ir=dia";
  const [y,m,d]=day.split("-"),stamp=new Date().toISOString().replace(/[-:]/g,"").replace(/\.\d+/,"");
  const hm=n=>String(Math.floor(n/60)).padStart(2,"0")+String(n%60).padStart(2,"0");
  const ev=van.map(i=>{const it=INTERRUPTS[i],ini=minAviso(i),fin=Math.min(1439,ini+5),s=`${y}${m}${d}T${hm(ini)}00`,e=`${y}${m}${d}T${hm(fin)}00`;
    return ["BEGIN:VEVENT",`UID:reinicio-${day}-${i}@indalo-apps`,`DTSTAMP:${stamp}`,`DTSTART:${s}`,`DTEND:${e}`,`SUMMARY:${icsEsc("◎ "+it[1])}`,`DESCRIPTION:${icsEsc("Reinicio · para y responde, aunque sea una línea.\n"+(enIcono?"Abre Reinicio desde su icono: «Hoy» te lleva a esta pregunta.":enlace))}`,...(enIcono?[]:[`URL:${enlace}`]),
      "BEGIN:VALARM","ACTION:DISPLAY",`DESCRIPTION:${icsEsc(it[1])}`,"TRIGGER:PT0M","END:VALARM","END:VEVENT"].join("\r\n")});
  // Horas «flotantes» (sin zona): el móvil las pone a la hora local, estés donde estés
  const cal=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//indalo-apps//Reinicio//ES","CALSCALE:GREGORIAN","METHOD:PUBLISH","X-WR-CALNAME:Reinicio",...ev,"END:VCALENDAR"].join("\r\n");
  download(`reinicio-avisos-${day}.ics`,cal,"text/calendar");
  toast(van.length===6?"Abre el archivo y añade los 6 avisos al Calendario":`Abre el archivo y añade ${van.length===1?"el aviso que queda":`los ${van.length} avisos que quedan`} hoy`,null,5000);
}
function asText(){
  let t=`REINICIO · Protocolo de un día\nExportado: ${today()}\n\n== MAÑANA ==\n`,n=0;
  MORNING.forEach(b=>{t+=`\n-- ${b.title} --\n`;b.qs.forEach(q=>{n++;t+=`\n${n}. ${q[1]}\n${(S.answers[q[0]]||"—").trim()}\n`})});
  t+=`\n\n== DURANTE EL DÍA ==\n`;INTERRUPTS.forEach((it,i)=>{t+=`\n${horaAviso(i)} · ${it[1]}\n${(S.ints["i"+i]||"—").trim()}\n`});
  WALKS.forEach(w=>{t+=`\n${walkText(w[1])}\n${(S.ints[w[0]]||"—").trim()}\n`});
  t+=`\n\n== NOCHE ==\n`;n=0;NIGHT.forEach(b=>{t+=`\n-- ${b.title} --\n`;b.qs.forEach(q=>{n++;t+=`\n${n}. ${q[1]}\n${(S.answers[q[0]]||"—").trim()}\n`})});
  t+=`\n\n== MI JUEGO ==\n`;GAME.forEach(([k,name])=>{const v=k==="levers"?levActivas().map(x=>"· "+x.t).join("\n"):S.game[k];t+=`\n${name}:\n${(v||"—").trim()}\n`});
  if(S.reviews.length){t+=`\n\n== REVISIONES SEMANALES ==\n`;S.reviews.forEach(r=>{t+=`\n${r.date}\n· Avance del jefe del mes: ${(r.a1||"—").trim()}\n· Lo que evité: ${(r.a2||"—").trim()}\n· Ajuste: ${(r.a3||"—").trim()}\n`})}
  if(S.boss.hitos.length||S.bosses.length){t+=`\n\n== JEFE DEL MES ==\n`;S.boss.hitos.forEach(h=>{t+=`\n${h.done?"[x]":"[ ]"} ${h.t||"—"}`});S.bosses.forEach(b=>{t+=`\n\n${b.date} · ${ESTJEFE[b.estado]}: ${b.t||"—"} (${b.hechos}/${b.n} hitos)`});t+="\n"}
  const notas=Object.keys(S.log).filter(d=>notaDe(d).trim()).sort();
  if(notas.length){t+=`\n\n== NOTAS DEL DÍA ==\n`;notas.forEach(d=>{t+=`\n${d}\n${notaDe(d).trim()}\n`})}
  S.archive.forEach(a=>{t+=`\n\n== CICLO ARCHIVADO EL ${a.date||"(sin fecha)"} ==\n`;ORDEN.forEach(id=>{const v=(a.answers[id]||a.ints[id]||"").trim();if(v)t+=`\n${QTXT[id]}\n${v}\n`})});
  return t;
}

/* ===================== INSTALAR EN LA PANTALLA DE INICIO ===================== */
const UA=navigator.userAgent;
const IS_IOS=/iPhone|iPad|iPod/.test(UA)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
const IS_ANDROID=/Android/.test(UA);
const IN_APP=/FBAN|FBAV|Instagram|Line\/|; wv\)|GSA\//.test(UA);
const IOS_OTHER=IS_IOS&&/CriOS|FxiOS|EdgiOS/.test(UA);
const IS_IPAD=/iPad/.test(UA)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
let deferredPrompt=null;
function iosVersion(){const sv=UA.match(/Version\/(\d+)(?:\.(\d+))?.*Safari/);if(sv&&!IOS_OTHER)return [+sv[1],+(sv[2]||0)];const os=UA.match(/OS (\d+)_(\d+)/);return os?[+os[1],+os[2]]:[0,0]}
function isStandalone(){return matchMedia("(display-mode: standalone)").matches||navigator.standalone===true}
addEventListener("beforeinstallprompt",ev=>{ev.preventDefault();deferredPrompt=ev;if(ui.tab==="hoy"&&$("#sheet").hidden)render()});
addEventListener("appinstalled",()=>{deferredPrompt=null;store.set("reinicio-install-hide",1);closeSheet();render()});
// En Safari sin instalar, lo escrito puede borrarse: mientras haya respuestas y no se sincronice, el aviso no se puede quitar
const enRiesgo=()=>IS_IOS&&!isStandalone()&&!leeNube()&&algo(S);
function installBannerHTML(){
  if(enRiesgo())return `<div class="install-banner" role="note"><img src="icon-192.png" alt=""><div><b>⚠ Aquí puede borrarse lo que escribes</b>Safari borra lo que guarda una web tras siete días de uso sin abrirla. En la app instalada no pasa.</div><button class="btn primary" id="ib-how">Ver cómo</button></div>`;
  if(isStandalone()||store.get("reinicio-install-hide",0))return "";
  if(!IS_IOS&&!IS_ANDROID&&!deferredPrompt)return "";
  return `<div class="install-banner"><img src="icon-192.png" alt=""><div><b>📲 Instálala en tu móvil</b>Tenla en la pantalla de inicio, como una app.</div>
    <button class="btn primary" id="ib-how">${deferredPrompt?"Instalar":"Ver cómo"}</button><button class="x" id="ib-x" aria-label="No mostrar más el aviso de instalar">×</button></div>`;
}
async function installNow(){if(!deferredPrompt)return;deferredPrompt.prompt();try{await deferredPrompt.userChoice}catch(e){}deferredPrompt=null}
const SV=p=>`<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const SHARE_SVG=SV('<path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/>');
const DOTS_SVG=SV('<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>');
const MENU3_SVG=SV('<path d="M5 7h14M5 12h14M5 17h10"/>');
const HDOTS_SVG=SV('<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>');
const PLUS_SVG=SV('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/>');
function openInstall(){
  if(deferredPrompt&&!IS_IOS){installNow();return}
  let body;
  if(IN_APP){
    body=`<p>Has abierto el enlace dentro de otra app. Para instalarla, ábrela primero en el navegador:</p>
      <ol class="steps-list"><li><span>Toca el menú ${DOTS_SVG} o el botón ${SHARE_SVG} de esta pantalla.</span></li>
      <li><span>Elige <b>«Abrir en ${IS_IOS?"Safari":"Chrome"}»</b> (o «Abrir en el navegador»).</span></li>
      <li><span>Allí, ve a <b>Ajustes → Cómo añadirla a la pantalla de inicio</b>.</span></li></ol>`;
  }else if(IS_IOS){
    const [maj,min]=iosVersion(),dev=IS_IPAD?"iPad":"iPhone";
    const ver=maj?`<p class="hintbox">Tu ${dev} tiene <b>iOS ${maj}${min?"."+min:""}</b>. Estos son los pasos para esa versión.</p>`:"";
    const end=`<li><span>Si aparece <b>«Abrir como app web»</b>, déjalo activado y pulsa <span class="kbd">Añadir</span> (arriba a la derecha).</span></li>
      <li><span>Listo: el icono <b>Reinicio</b> aparecerá en tu pantalla de inicio. Ábrela siempre desde ahí.</span></li>`;
    if(maj&&(maj<16||(maj===16&&min<4))&&IOS_OTHER){
      body=ver+`<p>En esta versión de iOS solo se puede instalar desde <b>Safari</b>:</p>
        <ol class="steps-list"><li><span>Copia el enlace y ábrelo en <b>Safari</b>. <button class="btn" id="inst-copy" style="margin-top:6px">Copiar enlace</button></span></li>
        <li><span>Toca el botón <b>Compartir</b> ${SHARE_SVG} de la barra de abajo.</span></li>
        <li><span>Elige <b>«Añadir a pantalla de inicio»</b> ${PLUS_SVG}.</span></li>${end}</ol>`;
    }else if(IOS_OTHER){
      body=ver+`<p>Desde este navegador (o desde Safari):</p>
        <ol class="steps-list"><li><span>Toca el botón <b>Compartir</b> ${SHARE_SVG}, en la barra de direcciones o en el menú del navegador.</span></li>
        <li><span>Elige <b>«Añadir a pantalla de inicio»</b> ${PLUS_SVG}. Si no está, toca <b>«Más»</b> o baja en la lista.</span></li>${end}</ol>`;
    }else if(maj>=26){
      body=ver+`<ol class="steps-list">
        <li><span>${maj>=27&&!IS_IPAD?`Toca el botón ${MENU3_SVG} de tres rayas que está a la izquierda, dentro de la barra de la dirección (abajo).`:`Toca el botón ${HDOTS_SVG} que está a la derecha de la barra de la dirección${IS_IPAD?" (arriba)":" (abajo)"}.`}</span></li>
        <li><span>Toca <b>«Compartir»</b> ${SHARE_SVG}.</span></li>
        <li><span>Toca <b>«Ver más»</b> si hace falta, baja en la lista y elige <b>«Añadir a pantalla de inicio»</b> ${PLUS_SVG}.</span></li>${end}</ol>`;
    }else{
      body=ver+`<ol class="steps-list">
        <li><span>Toca el botón <b>Compartir</b> ${SHARE_SVG}${IS_IPAD?", arriba a la derecha.":", en el centro de la barra de abajo. Si no ves la barra, desliza un poco la página hacia arriba."}</span></li>
        <li><span>Baja en la lista y elige <b>«Añadir a pantalla de inicio»</b> ${PLUS_SVG}.</span></li>${end}</ol>`;
    }
  }else if(IS_ANDROID){
    body=`<p>En el móvil Android, con Chrome:</p><ol class="steps-list">
      <li><span>Toca el menú ${DOTS_SVG} (arriba a la derecha).</span></li>
      <li><span>Elige <b>«Añadir a pantalla de inicio»</b> o <b>«Instalar aplicación»</b>.</span></li>
      <li><span>Pulsa <span class="kbd">Instalar</span>. El icono aparecerá en tu pantalla de inicio.</span></li></ol>`;
  }else{
    body=`<p>Está pensada para el móvil: abre este mismo enlace en el teléfono y sigue los pasos que salen allí.</p>
      <ol class="steps-list"><li><span>En el ordenador también se puede instalar con Chrome o Edge: busca el icono de instalar ${PLUS_SVG} a la derecha de la barra de direcciones.</span></li></ol>`;
  }
  openSheet("Instalar la app",`<div class="about"><img src="icon-192.png" alt="" width="56" height="56"><span class="hint" style="margin:0">Gratis, sin tienda y sin registrarse</span></div>${IS_IOS&&!IN_APP&&algo(S)?`<div class="hintbox"><b>Haz antes una copia.</b> En el ${IS_IPAD?"iPad":"iPhone"}, la app instalada empieza vacía: no ve lo escrito en Safari. Guarda la copia aquí y, ya en la app, ve a <b>Ajustes → Restaurar copia</b>.<button class="btn block" id="inst-exp" style="margin-top:8px">${lblCopia()}</button></div>`:""}${body}
    <p class="hint">Una vez instalada se abre a pantalla completa, funciona sin conexión y se actualiza sola.</p>`,
    deferredPrompt?`<button class="btn primary block" id="inst-now">Instalar ahora</button>`:null);
}
if(/[?&]instalar\b/.test(location.search)&&!isStandalone()){history.replaceState(null,"",location.pathname);cerrado?alAbrir.push(openInstall):setTimeout(openInstall,400)}

(function(){const m=location.search.match(/[?&]ir=(hoy|protocolo|juego|diario|ajustes|dia)\b/);if(m){if(m[1]==="dia"){ui.tab="protocolo";ui.step="dia";const baja=()=>setTimeout(()=>{const c=$(".card.now");c&&c.scrollIntoView({block:"center"})},120);cerrado?alAbrir.push(baja):baja()}else ui.tab=m[1];history.replaceState(null,"",location.pathname)}})();
history.replaceState(sitio(),"");
render();avisoGuardado();

/* ===================== ACTUALIZACIÓN AUTOMÁTICA ===================== */
function verNovedades(desde){
  const todas=NOVEDADES.filter(([v])=>!desde||verCmp(v,desde)>0);if(!todas.length)return;
  openSheet(desde?"¡La app se ha actualizado!":"Novedades",`<div class="nov">${todas.slice(0,4).map(([v,items])=>`<h3>Versión ${v}</h3><ul>${items.map(i=>`<li>${i}</li>`).join("")}</ul>`).join("")}</div>`);
}
(function(){const vista=store.get("reinicio-version",null);store.set("reinicio-version",VERSION);if(vista&&verCmp(VERSION,vista)>0){const f=()=>setTimeout(()=>verNovedades(vista),600);cerrado?alAbrir.push(f):f()}})();
const EN_WEB=/\.github\.io$/.test(location.hostname)||location.hostname==="localhost";
let actPendiente=false;
// Nunca se recarga con una ventana abierta, con el cursor en un campo o mientras se escribe
function seguroRecargar(){
  if(!$("#sheet").hidden)return false;
  const a=document.activeElement;if(a&&/^(TEXTAREA|INPUT)$/.test(a.tagName))return false;
  if(Date.now()-lastType<8000||timerEnd)return false;
  return true;
}
function actualizar(){
  if(!seguroRecargar()){actPendiente=true;return}
  save();$("#barra-act").hidden=false;
  setTimeout(()=>location.replace(location.pathname+"?u="+Date.now()),900);
}
let lastCheck=0;
async function buscarVersion(force){
  if(!EN_WEB)return null;
  if(!force&&Date.now()-lastCheck<4000)return null;
  lastCheck=Date.now();
  try{let v=null;
    try{const j=await (await fetch("version.json?v="+Date.now(),{cache:"no-store"})).json();v=str(j&&j.version)||null}catch(_){}
    if(!v){const txt=await (await fetch(location.pathname+"?v="+Date.now(),{cache:"no-store"})).text();const m=txt.match(/name="app-version" content="([^"]+)"/);v=m&&m[1]}
    if(v&&verCmp(v,VERSION)>0){actualizar();return v}return v?VERSION:null}catch(e){return null}
}
setInterval(()=>{if(actPendiente&&seguroRecargar()){actPendiente=false;actualizar()}},3000);
document.addEventListener("focusout",()=>setTimeout(()=>{if(actPendiente&&seguroRecargar()){actPendiente=false;actualizar()}},300));
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")buscarVersion();else save()});
setInterval(buscarVersion,90*1000);
buscarVersion();
addEventListener("focus",()=>buscarVersion());
addEventListener("pageshow",()=>buscarVersion());
addEventListener("pagehide",save);
// «Hoy» se repinta si cambia el día mientras la app está abierta o en segundo plano
function chequeaDia(){const a=document.activeElement;if(diaPintado&&diaPintado!==today()&&document.visibilityState==="visible"&&!(a&&/^(TEXTAREA|INPUT)$/.test(a.tagName)))render()}
document.addEventListener("visibilitychange",chequeaDia);addEventListener("focus",chequeaDia);addEventListener("pageshow",chequeaDia);setInterval(chequeaDia,60000);
// Con el teclado del móvil abierto se esconde la barra de pestañas para dejar sitio a escribir
const vv=window.visualViewport;
function revisaTeclado(){const a=document.activeElement,campo=a&&/^(TEXTAREA|INPUT)$/.test(a.tagName),abierto=vv&&vv.height<innerHeight*.8;document.body.classList.toggle("escribiendo",!!(campo&&abierto))}
vv&&vv.addEventListener("resize",revisaTeclado);
document.addEventListener("focusin",()=>setTimeout(revisaTeclado,250));
document.addEventListener("focusout",()=>setTimeout(revisaTeclado,150));
if(/[?&]u=/.test(location.search))history.replaceState(history.state,"",location.pathname);
if(EN_WEB&&"serviceWorker" in navigator){addEventListener("load",()=>navigator.serviceWorker.register("sw.js").then(r=>r.update()).catch(()=>{}))}

if(leeNube())nubePronto(1500);
