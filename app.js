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
const dOK=v=>DAYRE.test(str(v))?v:"";
const isObj=o=>!!o&&typeof o==="object"&&!Array.isArray(o);
const str=v=>typeof v==="string"?v:"";
const strMap=o=>{const r={};if(isObj(o))for(const k in o)if(typeof o[k]==="string")r[k]=o[k];return r};
const blank=()=>({schema:SCHEMA,answers:{},ints:{},game:{antivision:"",vision:"",year:"",month:"",levers:[],constraints:""},log:{},day:"",archive:[],reviews:[],wake:"08:00",boss:{start:"",hitos:[]},bosses:[],gameSince:""});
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
  b.wake=/^([01]\d|2[0-3]):[0-5]\d$/.test(str(o.wake))?o.wake:"08:00";
  const bo=isObj(o.boss)?o.boss:{};
  b.boss={start:DAYRE.test(str(bo.start))?bo.start:"",hitos:(Array.isArray(bo.hitos)?bo.hitos:[]).filter(isObj).map(h=>({id:idOK(h.id),t:str(h.t),done:!!h.done}))};
  b.bosses=(Array.isArray(o.bosses)?o.bosses:[]).filter(isObj).map(x=>({date:dOK(x.date),t:str(x.t),estado:x.estado==="aplazado"?"aplazado":"derrotado",n:Number.isFinite(x.n)?x.n:0,hechos:Number.isFinite(x.hechos)?x.hechos:0}));
  b.gameSince=DAYRE.test(str(o.gameSince))?o.gameSince:((b.game.vision||b.game.antivision||items.some(x=>x.t.trim()))?ymd(new Date()):"");
  return b;
}
let S=normalize(store.get(KEY,{}));
let ui=Object.assign({tab:"hoy",step:"manana",gi:0},store.get(KEY+".ui",{}));
let PREF=Object.assign({theme:"auto",fs:"m"},store.get(KEY+".pref",{}));
let saveOk=true;
function avisoGuardado(){const a=document.getElementById("aviso-guardado");if(a)a.hidden=saveOk;document.body.classList.toggle("warn",!saveOk)}
const save=()=>{const ok=store.set(KEY,S)&&store.set(KEY+".ui",ui);if(ok!==saveOk){saveOk=ok;avisoGuardado()}return ok};
// Deshacer: guarda una foto del estado antes de la acción y la restaura si se toca «Deshacer»
function conDeshacer(msg,fn){
  const foto=JSON.stringify(S);fn();
  toast(msg,{label:"Deshacer",fn:()=>{S=normalize(JSON.parse(foto));save();render();toast("Deshecho")}});
}
const savePref=()=>store.set(KEY+".pref",PREF);
if(!PREF.since){PREF.since=Date.now();savePref()}
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}

const $=s=>document.querySelector(s);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const keyOf=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const today=()=>keyOf(new Date());
const filled=ids=>ids.filter(id=>(S.answers[id]||"").trim()).length;
const fmtDate=s=>{const [y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d).toLocaleDateString("es-ES",{weekday:"long",day:"numeric",month:"long"})};
function toast(msg,act){const t=$("#toast");t.textContent=msg;t.classList.remove("act");
  if(act){const b=document.createElement("button");b.className="toast-act";b.textContent=act.label;b.addEventListener("click",()=>{t.classList.remove("on");act.fn()});t.append(b);t.classList.add("act")}
  t.classList.add("on");clearTimeout(toast._t);toast._t=setTimeout(()=>t.classList.remove("on"),act?6000:2400)}
function autosize(t){t.style.height="auto";t.style.height=(t.scrollHeight+2)+"px"}
function verCmp(a,b){const x=String(a).split(".").map(Number),y=String(b).split(".").map(Number);for(let i=0;i<Math.max(x.length,y.length);i++){const d=(x[i]||0)-(y[i]||0);if(d)return d}return 0}

/* ===================== APARIENCIA ===================== */
const THEMES=[["auto","Automático"],["light","Claro"],["dark","Oscuro"]];
const FS=[["s","Pequeña",.92],["m","Normal",1],["l","Grande",1.12],["xl","Muy grande",1.25]];
const mqDark=matchMedia("(prefers-color-scheme: dark)");
function applyLook(){
  const dark=PREF.theme==="dark"||(PREF.theme==="auto"&&mqDark.matches);
  document.documentElement.dataset.theme=dark?"dark":"light";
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
const minAviso=i=>Math.max(0,Math.min(1435,BASE_MIN[i]+wakeMin()-480));
const fmtMin=m=>String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
const horaAviso=i=>fmtMin(minAviso(i));
const pasoAhora=()=>{const m=minAhora();return m<minAviso(0)?"manana":m<minAviso(INTERRUPTS.length-1)?"dia":"noche"};
function curInterrupt(){const m=minAhora();let cur=-1;INTERRUPTS.forEach((_,i)=>{if(m>=minAviso(i))cur=i});return cur}
const flat=blocks=>{let n=0;const r=[];blocks.forEach(b=>b.qs.forEach((q,qi)=>{n++;r.push({b,first:qi===0,n,q})}));return r};
function primeraSinResponder(blocks){const ids=blocks.flatMap(b=>b.qs.map(q=>q[0]));const i=ids.findIndex(id=>!(S.answers[id]||"").trim());return i<0?0:i}
const walkText=t=>{const id=(S.answers.m9||"").trim().replace(/\s+/g," ");return id?t.replace("[la identidad de la pregunta 9]","«"+(id.length>90?id.slice(0,87)+"…":id)+"»"):t};
const RECAP=[["m2","Mis quejas de siempre"],["m5","Mi martes dentro de 5 años (anti-visión)"],["m9","La identidad a la que tendría que renunciar"],["m12","Mi martes dentro de 3 años (visión)"],["m13","Mi frase de identidad"]];
function recapHTML(){
  const r=RECAP.filter(([id])=>(S.answers[id]||"").trim());
  if(!r.length)return `<p class="hint">Cuando respondas la mañana, aquí podrás releer tu anti-visión y tu visión durante el día.</p>`;
  return `<details class="card recap"><summary>Releer mi anti-visión y mi visión</summary>${r.map(([id,l])=>`<div class="lbl" style="margin-top:12px">${l}</div><p class="rtext">${esc(S.answers[id])}</p>`).join("")}</details>`;
}
// Temporizador de la mañana (no se guarda; sobrevive a cambiar de pestaña)
let timerEnd=0;
const fmtT=()=>{const s=Math.max(0,Math.round((timerEnd-Date.now())/1000));return Math.floor(s/60)+":"+String(s%60).padStart(2,"0")};
function timerInner(){return timerEnd?`<span class="tchip" id="tchip">⏱ ${fmtT()}</span><button class="btn" data-timer="0">Parar</button>`:`<span class="hint" style="margin:0">Temporizador opcional:</span><button class="btn" data-timer="15">15 min</button><button class="btn" data-timer="30">30 min</button>`}
setInterval(()=>{if(!timerEnd)return;
  if(Date.now()>=timerEnd){timerEnd=0;const bx=$("#timerBox");if(bx)bx.innerHTML=timerInner();toast("Se acabó el tiempo. Termina lo que estás escribiendo.");navigator.vibrate&&navigator.vibrate([200,100,200]);return}
  const c=$("#tchip");if(c)c.textContent="⏱ "+fmtT()},1000);

function qCard(id,n,q,hint,big,pre){
  return `<div class="card"><p class="q" id="q-${id}" ${big?'tabindex="-1"':""}>${pre?`<span class="sr">${pre}</span>`:""}<span class="qn">${n}.</span>${esc(q)}</p>${hint?`<p class="hint" id="h-${id}">${esc(hint)}</p>`:""}
  <textarea data-a="${id}" aria-labelledby="q-${id}" ${hint?`aria-describedby="h-${id}"`:""} ${big?'style="min-height:170px"':""} placeholder="Escribe aquí…">${esc(S.answers[id])}</textarea><div class="saved" data-s="${id}" aria-hidden="true">✓ Guardado</div></div>`;
}
function guiadoHTML(blocks,lastLabel){
  const L=flat(blocks),i=Math.max(0,Math.min(ui.gi||0,L.length-1)),it=L[i],last=i===L.length-1;
  return `<div class="gtop"><span>Pregunta ${i+1} de ${L.length}</span><button class="link" data-guided="0">Ver todas a la vez</button></div>
  <div class="bar" aria-hidden="true"><i style="width:${Math.round((i+1)/L.length*100)}%"></i></div>
  <h2 class="block-title" style="margin-top:16px">${it.b.title}</h2>${it.first?`<p class="hint">${it.b.intro}</p>`:""}
  ${qCard(it.q[0],it.n,it.q[1],it.q[2],true,`Pregunta ${i+1} de ${L.length}. `)}
  <div class="row gnav"><button class="btn" data-gnav="-1" ${i===0?"disabled":""}>← Anterior</button><button class="btn primary" data-gnav="1">${last?lastLabel:"Siguiente →"}</button></div>`;
}
function vProtocolo(){
  const mN=filled(MQ),nN=filled(NQ),iN=INTERRUPTS.filter((_,i)=>(S.ints["i"+i]||"").trim()).length,ahora=pasoAhora();
  const steps=[["manana","Mañana",mN,MQ.length],["dia","Durante el día",iN,6],["noche","Noche",nN,NQ.length]];
  let h=`<div class="kicker">Protocolo de un día</div><h1>Arregla tu vida en un día</h1>
  <p class="sub">Basado en «How to fix your entire life in 1 day», de Dan Koe. Bolígrafo, papel —o esta app— y mente abierta.</p>
  <div class="steps" role="group" aria-label="Partes del día">${steps.map(([k,l,c,t])=>`<button data-step="${k}" ${ui.step===k?'aria-current="step"':""}><b>${l}</b>${ahora===k?'<span class="pill">AHORA</span>':""}${c}/${t}<span class="sr"> respondidas</span><div class="bar" aria-hidden="true"><i style="width:${Math.round(c/t*100)}%"></i></div></button>`).join("")}</div>`;
  const guiado=ui.guided!==false;
  if(ui.step==="manana"){
    h+=`<p class="intro" style="margin-top:16px">Excavación psicológica: de 15 a 30 minutos, a primera hora. No le pases esta reflexión a una IA; rompe el limitador de tu propia cabeza.</p><div class="timer" id="timerBox">${timerInner()}</div>`;
    if(guiado)h+=guiadoHTML(MORNING,"Siguiente: durante el día →");
    else{h+=`<div class="gtop"><span></span><button class="link" data-guided="1">Modo guiado (una a una)</button></div>`;
      let n=0;MORNING.forEach(b=>{h+=`<h2 class="block-title">${b.title}</h2><p class="hint">${b.intro}</p>`;b.qs.forEach(q=>{n++;h+=qCard(q[0],n,q[1],q[2])})});
      h+=`<button class="btn primary block" data-step="dia" style="margin-top:12px">Siguiente: durante el día →</button>`}
  }else if(ui.step==="dia"){
    const isDay=S.day===today(),cur=curInterrupt();
    h+=`<p class="intro" style="margin-top:16px">Rompe el piloto automático. Contempla durante todo el día lo que escribiste por la mañana. Cuando salte cada aviso, para y responde aunque sea una línea.</p>${recapHTML()}
    <div class="card"><h2 class="h3" id="ics-t">Avisos en tu calendario</h2><p class="hint">Crea los 6 avisos, con la pregunta dentro, para el día que elijas. En el iPhone se abre Calendario y los añades con un toque. Salen a la hora de tu móvil.</p>
    <div class="row"><label class="sr" for="icsDate">Día del protocolo</label><input type="date" id="icsDate" value="${S.day||today()}"><button class="btn primary" id="icsBtn">Añadir avisos al calendario</button></div></div>`;
    INTERRUPTS.forEach((it,i)=>{const id="i"+i,now=isDay&&i===cur;
      h+=`<div class="card ${now?"now":""}"><div class="int"><div class="time" aria-hidden="true">${horaAviso(i)}</div><div style="flex:1"><p class="q" id="q-${id}"><span class="sr">A las ${horaAviso(i)}: </span>${esc(it[1])}${now?'<span class="pill">AHORA</span>':""}</p>
      <textarea data-i="${id}" aria-labelledby="q-${id}" placeholder="Lo que te viene…" style="min-height:70px">${esc(S.ints[id])}</textarea><div class="saved" data-s="${id}" aria-hidden="true">✓ Guardado</div></div></div></div>`});
    h+=`<h2 class="block-title">Para paseos, trayectos o ratos tumbado</h2>`;
    WALKS.forEach(w=>{h+=`<div class="card"><p class="q" id="q-${w[0]}">${esc(walkText(w[1]))}</p><textarea data-i="${w[0]}" aria-labelledby="q-${w[0]}" placeholder="…" style="min-height:70px">${esc(S.ints[w[0]])}</textarea><div class="saved" data-s="${w[0]}" aria-hidden="true">✓ Guardado</div></div>`});
    h+=`<button class="btn primary block" data-step="noche" style="margin-top:12px">Siguiente: la noche →</button>`;
  }else{
    h+=`<p class="intro" style="margin-top:16px">Sintetiza lo descubierto en una dirección que empezarás a seguir mañana.</p>`;
    if(guiado)h+=guiadoHTML(NIGHT,"Crear mi juego →");
    else{h+=`<div class="gtop"><span></span><button class="link" data-guided="1">Modo guiado (una a una)</button></div>`;
      let n=0;NIGHT.forEach(b=>{h+=`<h2 class="block-title">${b.title}</h2><p class="hint">${b.intro}</p>`;b.qs.forEach(q=>{n++;h+=qCard(q[0],n,q[1],q[2])})});
      h+=`<div class="card"><h3>Cierra el día</h3><p class="hint">Vuelca tus frases y lentes en «Mi juego». Lo que ya hayas escrito allí no se sobrescribe.</p><button class="btn primary block" id="toGame">Crear mi juego →</button></div>`}
  }
  return h;
}
// Racha: días seguidos con al menos una misión. Se perdona un día de descanso por semana.
function streakDays(){
  let n=0,perdon=-99;
  for(let k=0;k<400;k++){const d=new Date();d.setDate(d.getDate()-k);const L=S.log[ymd(d)];
    if(L&&L.done&&L.done.length)n++;
    else if(k===0)continue;
    else if(k-perdon>=7){perdon=k}
    else break}
  return n;
}
// Qué toca ahora según la hora y lo ya respondido
function proximoPaso(){
  const mN=filled(MQ),nN=filled(NQ),m=minAhora(),fin=minAviso(INTERRUPTS.length-1),cur=curInterrupt(),activo=S.day===today(),g=S.game;
  const hayJuego=!!(g.vision||g.antivision||levActivas().length);
  if(mN>=MQ.length&&nN>=NQ.length)return null;
  if(hayJuego&&!activo)return null;
  if(m<fin&&mN<MQ.length)return {t:mN?"Sigue con la mañana":"Empieza por la mañana",x:`${mN}/${MQ.length} preguntas respondidas. De 15 a 30 minutos, sin prisa.`,b:mN?"Seguir":"Empezar",step:"manana"};
  if(m<fin&&activo&&cur>=0)return {t:`Aviso de las ${horaAviso(cur)}`,x:INTERRUPTS[cur][1],b:"Responder",step:"dia",focus:"i"+cur};
  if(m<fin)return {t:"Durante el día",x:"Tu mañana está hecha. Responde a los avisos según vayan saltando.",b:"Ver los avisos",step:"dia"};
  if(nN<NQ.length)return {t:"Es hora de la síntesis",x:`${nN}/${NQ.length} respuestas de la noche.`,b:nN?"Seguir con la noche":"Ir a la noche",step:"noche"};
  return null;
}
const pasoBtn=p=>`<button class="btn primary block" data-go="protocolo" data-gostep="${p.step}"${p.focus?` data-gofocus="${p.focus}"`:""}>${p.b}</button>`;
const pasoCard=p=>`<div class="card next"><div class="lbl">Ahora toca</div><h2 class="h3">${esc(p.t)}</h2><p class="hint">${esc(p.x)}</p>${pasoBtn(p)}</div>`;
function copiaHTML(){
  if(!(filled([...MQ,...NQ])||S.game.vision||S.game.antivision))return "";
  const t=Date.now(),last=PREF.lastBackup||0;
  if(t-(last||PREF.since||t)<(last?7:2)*864e5||(PREF.snooze||0)>t)return "";
  return `<div class="card"><h2 class="h3">Haz una copia de seguridad</h2><p class="hint">${last?"Hace más de una semana que no la haces.":"Todavía no has hecho ninguna."} Todo vive solo en este móvil.</p><div class="row"><button class="btn primary" id="exp">${lblCopia()}</button><button class="btn" id="bk-later">Más tarde</button></div></div>`;
}
function ringSVG(done,total,full){
  const r=40,c=2*Math.PI*r,p=total?Math.min(1,done/total):0;
  return `<svg class="ring" viewBox="0 0 100 100" role="img" aria-label="${done} de ${total} misiones hechas hoy${full?", todas completadas":""}"><circle cx="50" cy="50" r="48" class="rg-d"/><circle cx="50" cy="50" r="30" class="rg-d"/><circle cx="50" cy="50" r="${r}" class="rg-b"/><circle cx="50" cy="50" r="${r}" class="rg-p" stroke-dasharray="${(c*p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 50 50)"/><circle cx="50" cy="50" r="${r}" class="rg-o"/><text x="50" y="57" text-anchor="middle" class="rg-t">${done}/${total}</text></svg>`;
}
const diasEntre=(a,b)=>Math.round((new Date(b+"T00:00")-new Date(a+"T00:00"))/864e5);
function bossHoy(){
  const t=(S.game.month||"").trim();if(!t)return "";
  const B=S.boss,hs=B.hitos.filter(x=>x.t.trim()),hechos=hs.filter(x=>x.done).length,dia=B.start?diasEntre(B.start,today())+1:0,fin=dia>30;
  return `<div class="card"><div class="lbl">Jefe del mes${B.start?` · día ${Math.max(1,Math.min(dia,30))} de 30`:""}</div><p style="margin:0 0 8px">${esc(t)}</p>
  ${hs.length?`<div class="bar" aria-hidden="true"><i style="width:${Math.round(hechos/hs.length*100)}%"></i></div><p class="hint" style="margin:6px 0">${hechos}/${hs.length} hitos${B.start&&!fin?` · quedan ${30-dia} días`:""}</p>`+hs.map(x=>`<button class="quest" role="checkbox" aria-checked="${x.done}" data-hq="${x.id}"><span class="chk" aria-hidden="true"></span><span class="qt">${esc(x.t)}</span></button>`).join(""):""}
  ${fin?`<div class="hintbox" style="margin-top:8px"><b>Han pasado los 30 días.</b> ¿Cómo va el jefe?</div><div class="row" style="margin-top:8px"><button class="btn primary" id="boss-win">Derrotado: nuevo jefe</button><button class="btn" id="boss-more">Sigue vivo: 30 días más</button></div>`:""}</div>`;
}
function vHoy(){
  const g=S.game,d=today(),log=S.log[d]||{done:[]},lev=levHoy(),todas=levActivas();
  const banner=installBannerHTML(),p=proximoPaso();
  if(!g.vision&&!g.antivision&&!todas.length){
    const started=filled([...MQ,...NQ])>0;
    const q=p||(started?{t:"Crea tu juego",x:"Ya tienes las respuestas. Falta volcarlas en «Mi juego».",b:"Ir a la noche",step:"noche"}:{t:"Empieza el protocolo",x:"Unos 15 minutos por la mañana para empezar.",b:"Empezar el protocolo",step:"manana"});
    return `<div class="kicker">${fmtDate(d)}</div><h1>Empieza por el principio</h1>${banner}
    <div class="card empty-state"><p style="font-size:2.2rem;margin:0;color:var(--accent-ink)" aria-hidden="true">◎</p><p>Todavía no tienes tu juego. Haz el protocolo de un día: preguntas por la mañana, avisos durante el día y síntesis por la noche.</p>
    <p class="q">${esc(q.t)}</p><p class="hint">${esc(q.x)}</p>${pasoBtn(q)}</div>`;
  }
  const total=lev.length,done=lev.filter(x=>log.done.includes(x.id)).length,streak=streakDays(),cel=celebrar;celebrar=false;
  const full=total>0&&done>=total,nN=filled(NQ);
  let week="",sr=[];
  for(let k=6;k>=0;k--){const dd=new Date();dd.setDate(dd.getDate()-k);const L=S.log[ymd(dd)];const c=L&&L.done?L.done.length:0;
    const nn=k===0?total:((L&&L.n)||(c?todas.length:0)),comp=nn>0&&c>=nn,r=Math.min(1,c/Math.max(nn||1,c));
    week+=`<div class="${k===0?"hoy-d":""}"><span class="col${k===0?" hoy":""}"><i style="height:${Math.round(r*100)}%"></i></span>${"DLMXJVS"[dd.getDay()]}<b>${c}${comp?" ✓":""}</b></div>`;
    sr.push(dd.toLocaleDateString("es-ES",{weekday:"long"})+": "+c+(comp?" (completo)":""))}
  const lastRev=S.reviews.length?S.reviews[S.reviews.length-1].date:"",ref=lastRev||S.gameSince;
  const toca=!!ref&&Math.floor((Date.now()-new Date(ref+"T00:00").getTime())/864e5)>=7;
  const misiones=total?lev.map(x=>{const on=log.done.includes(x.id);return `<button class="quest" role="checkbox" aria-checked="${on}" data-q="${x.id}"><span class="chk" aria-hidden="true"></span><span class="qt">${esc(x.t)}</span></button>`}).join("")
    :(todas.length?`<p class="hint" style="margin:12px 0">Hoy no tienes misiones programadas. Descansa, o cambia los días de cada palanca en «Mi juego».</p>`
    :`<p class="hint" style="margin:12px 0">Una palanca es una acción pequeña que repites a diario y que mueve tu proyecto del mes. Añade dos o tres.</p><button class="btn" data-go="juego" style="margin-bottom:12px">Añadir palancas</button>`);
  const cierre=full?`<div class="card cierre"><div class="lbl">✓ Día completo</div><p class="motto" style="margin:0">Hoy: ${done}/${total}. Racha de ${streak} ${streak===1?"día":"días"}.</p>${S.day===d&&nN<NQ.length?`<p class="hint" style="margin:8px 0">Te falta la síntesis de la noche.</p><button class="btn primary" data-go="protocolo" data-gostep="noche">Ir a la síntesis</button>`:`<p class="hint" style="margin:8px 0 0">Hasta mañana.</p>`}</div>`:"";
  return `<div class="kicker">${fmtDate(d)}</div><h1>Hoy</h1>${banner}${p?pasoCard(p):""}
  <h2>Misiones de hoy</h2>
  <div class="card" style="padding-top:4px;padding-bottom:4px">${misiones}</div>
  ${cierre}
  <div class="card rumbo"><div class="rm anti"><div class="lbl">✕ Me niego a esto</div><p class="motto ${g.antivision?"":"empty"}">${esc(g.antivision)||"Escribe tu anti-visión en «Mi juego»"}</p></div>
  <div class="rm vis"><div class="lbl">→ Estoy construyendo esto</div><p class="motto ${g.vision?"":"empty"}">${esc(g.vision)||"Escribe tu visión en «Mi juego»"}</p></div></div>
  ${bossHoy()}
  <div class="card ringcard${full?" full":""}${cel?" cel":""}">${ringSVG(done,total,full)}<div><div class="lbl">Misiones de hoy</div><div class="stat">${done}/${total}</div><div class="lbl" style="margin-top:10px">Racha</div><div class="stat">${streak} ${streak===1?"día":"días"}</div><p class="hint" style="margin:6px 0 0">Un día de descanso por semana no la rompe.</p></div></div>
  <div class="card"><div class="lbl" id="w-t">Últimos 7 días · misiones hechas (✓ = todas)</div><div class="week" role="img" aria-labelledby="w-t" aria-describedby="w-d">${week}</div><p class="sr" id="w-d">${sr.join(", ")}</p></div>
  <div class="card"><h2 class="h3">Revisión de la semana${toca?'<span class="pill">TOCA</span>':""}</h2><p class="hint">${lastRev?`La última fue el ${fmtDate(lastRev)}.`:"Dos minutos para ver qué avanzó tu jefe del mes y qué ajustas."}</p><button class="btn${toca?" primary":""}" id="rv-open">Hacer la revisión</button></div>
  ${copiaHTML()}
  <div class="card"><label class="lbl" for="note">Nota del día</label><textarea id="note" data-note="${d}" placeholder="¿Qué he aprendido hoy? ¿Qué me ha frenado?" style="min-height:70px">${esc(log.note)}</textarea><div class="saved" data-s="note" aria-hidden="true">✓ Guardado</div></div>`;
}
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
function bossEdit(){
  const B=S.boss;
  return `<div class="boss"><label class="lbl" for="bossStart" style="display:block;margin-top:12px">Empieza el</label><input type="date" id="bossStart" value="${B.start}">
  <div class="lbl" style="margin-top:12px">Hitos del mes</div>
  ${B.hitos.map((x,i)=>`<div class="lever"><button class="x" role="checkbox" aria-checked="${x.done}" data-hitotg="${i}" aria-label="Hito ${i+1} hecho">${x.done?"✓":""}</button><input type="text" data-hito="${i}" value="${esc(x.t)}" placeholder="Hito ${i+1}" aria-label="Hito ${i+1}"><button class="x" data-hitodel="${i}" aria-label="Quitar hito ${i+1}">×</button></div>`).join("")}
  <button class="btn" id="addHito">+ Añadir hito</button></div>`;
}
function vJuego(){
  const g=S.game,vacio=GAME.every(([k])=>textoJuego(k)==="");
  let h=`<div class="kicker">Tu vida como videojuego</div><h1>Mi juego</h1>
  <p class="sub">Círculos concéntricos que protegen tu mente de distracciones. Cuanto más juegas, más fuerza tienen. Toca uno para verlo.</p>`;
  if(vacio)h+=`<div class="card empty-state"><p style="margin:0 0 8px">Aquí vive tu juego: seis círculos, de lo que te niegas a vivir a lo que haces cada día. Empieza por el primero, o haz el protocolo y se rellenarán solos.</p><button class="btn primary" data-jump="antivision">Escribir mi anti-visión</button></div>`;
  h+=juegoRingsHTML();
  GAME.forEach(([k,name,tag,what])=>{
    h+=`<section class="g" aria-labelledby="gh-${k}"><div class="tag">${tag}</div><h2 class="h3" id="gh-${k}">${name}</h2><p class="what" id="gw-${k}">${what}</p>`;
    if(k==="levers"){
      const L=g.levers.length?g.levers:[{id:"",t:"",dias:[]}],n=L.length;
      h+=L.map((v,i)=>`<div class="lv"><div class="lever"><input type="text" data-lev="${i}" value="${esc(v.t)}" placeholder="Palanca ${i+1}" aria-label="Palanca ${i+1}">${n>1?`<button class="x" data-movelev="${i}" data-dir="-1" aria-label="Subir palanca ${i+1}" ${i===0?"disabled":""}>↑</button><button class="x" data-movelev="${i}" data-dir="1" aria-label="Bajar palanca ${i+1}" ${i===n-1?"disabled":""}>↓</button>`:""}<button class="x" data-dellev="${i}" aria-label="Quitar palanca ${i+1}">×</button></div>
        ${v.id?`<details class="dias"><summary>Días: ${diasTxt(v)}</summary><div class="dgrid">${DIAS.map(([w,nom,c])=>`<button class="dbtn" data-dia="${i}" data-wd="${w}" aria-pressed="${!!(v.dias&&v.dias.includes(w))}" aria-label="${nom}">${c}</button>`).join("")}</div><p class="hint" style="margin:0 0 6px">Si no marcas ninguno, la palanca sale todos los días.</p></details>`:""}</div>`).join("");
      h+=`<button class="btn" id="addLev">+ Añadir palanca</button>`;
    }else{
      h+=`<textarea data-g="${k}" aria-labelledby="gh-${k}" aria-describedby="gw-${k}" style="min-height:${k==="antivision"||k==="vision"?84:70}px" placeholder="…">${esc(g[k])}</textarea>`;
      if(k==="month")h+=bossEdit();
    }
    h+=`<div class="saved" data-s="g-${k}" aria-hidden="true">✓ Guardado</div></section>`;
  });
  h+=`<button class="btn block" id="fromNight" style="margin-top:4px">Rellenar huecos con mis respuestas de la noche</button>`;
  return h;
}
// ---- Diario
let dq="",diarioAll=false;
const QTXT=(()=>{const m={};MORNING.concat(NIGHT).forEach(b=>b.qs.forEach(q=>{m[q[0]]=q[1]}));WALKS.forEach(w=>{m[w[0]]=w[1]});INTERRUPTS.forEach((it,i)=>{m["i"+i]=it[1]});return m})();
const ORDEN=[...MQ,...INTERRUPTS.map((_,i)=>"i"+i),...WALKS.map(w=>w[0]),...NQ];
function diarioLista(){
  const q=dq.trim().toLowerCase(),hit=t=>!q||t.toLowerCase().includes(q);
  const notas=Object.keys(S.log).filter(d=>(S.log[d].note||"").trim()&&hit(S.log[d].note+" "+fmtDate(d))).sort().reverse();
  const revs=S.reviews.filter(r=>hit([r.date,r.a1,r.a2,r.a3].join(" "))).slice().reverse();
  const ciclos=S.archive.filter(a=>hit([a.date,...Object.values(a.answers),...Object.values(a.ints)].join(" "))).slice().reverse();
  const jefes=S.bosses.filter(b=>hit(b.t+" "+b.date)).slice().reverse();
  const total=notas.length+revs.length+ciclos.length+jefes.length;
  const vistas=diarioAll?notas:notas.slice(0,20);
  let h=q?`<p class="hint" role="status">${total} ${total===1?"resultado":"resultados"}</p>`:"";
  if(!total)return h+`<div class="card empty-state"><p style="margin:0">${q?"No hay nada que coincida.":"Aún no hay nada. Tus notas del día, revisiones semanales, ciclos archivados y jefes del mes aparecerán aquí."}</p></div>`;
  if(notas.length){h+=`<h2>Notas del día</h2>`+vistas.map(d=>`<div class="card"><div class="lbl">${fmtDate(d)}</div><p class="rtext">${esc(S.log[d].note)}</p></div>`).join("");
    if(notas.length>vistas.length)h+=`<button class="btn block" data-more="1">Ver las ${notas.length-vistas.length} notas anteriores</button>`}
  if(revs.length)h+=`<h2>Revisiones semanales</h2>`+revs.map(r=>`<div class="card"><div class="lbl">${fmtDate(r.date)}</div><p class="rtext"><b>Avance del jefe del mes:</b> ${esc(r.a1)||"—"}\n<b>Lo que evité:</b> ${esc(r.a2)||"—"}\n<b>Ajuste:</b> ${esc(r.a3)||"—"}</p></div>`).join("");
  if(ciclos.length)h+=`<h2>Ciclos archivados</h2>`+ciclos.map(a=>{const ids=ORDEN.filter(id=>(a.answers[id]||a.ints[id]||"").trim());return `<details class="card recap"><summary>Ciclo del ${fmtDate(a.date)} · ${ids.length} respuestas</summary>${ids.map(id=>`<div class="lbl" style="margin-top:12px">${esc(QTXT[id]||id)}</div><p class="rtext">${esc(a.answers[id]||a.ints[id])}</p>`).join("")}</details>`}).join("");
  if(jefes.length)h+=`<h2>Jefes del mes</h2>`+jefes.map(b=>`<div class="card"><div class="lbl">${b.estado==="derrotado"?"🏆 Derrotado":"Aplazado"} · ${fmtDate(b.date)}</div><p style="margin:0">${esc(b.t)}</p><p class="hint" style="margin:6px 0 0">${b.hechos}/${b.n} hitos</p></div>`).join("");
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
  return `<div class="kicker">Lo que has escrito</div><h1>Diario</h1><p class="sub">Tus notas, revisiones, ciclos archivados y jefes del mes. Solo en este móvil.</p>
  ${tendenciaHTML()}<label class="sr" for="dq">Buscar en el diario</label><input type="search" id="dq" placeholder="Buscar en el diario…" value="${esc(dq)}" autocomplete="off"><div id="dl" class="dl">${diarioLista()}</div>`;
}
const copiaVieja=()=>{if(!(filled([...MQ,...NQ])||S.game.vision||S.game.antivision||Object.keys(S.log).length))return false;const t=Date.now(),last=PREF.lastBackup||0;return t-(last||PREF.since||t)>14*864e5};
function vAjustes(){
  return `<div class="kicker">Ajustes</div><h1>Ajustes</h1><div class="set">
  <h2>Apariencia</h2>
  <div class="card"><h3 id="fs-t">Tamaño de letra</h3><div class="seg" role="group" aria-labelledby="fs-t">${FS.map(([k,l])=>`<button data-fsz="${k}" aria-pressed="${PREF.fs===k}">${l}</button>`).join("")}</div>
  <h3 id="th-t" style="margin-top:14px">Aspecto</h3><div class="seg" role="group" aria-labelledby="th-t">${THEMES.map(([k,l])=>`<button data-theme-set="${k}" aria-pressed="${PREF.theme===k}">${l}</button>`).join("")}</div>
  <p class="hint" style="margin:8px 0 0">«Automático» sigue el modo claro u oscuro del móvil.</p></div>

  <h2>Tus horarios</h2>
  <div class="card"><label for="wakeIn"><h3>Hora a la que empiezas la mañana</h3></label><p class="hint">Los avisos del día se reparten desde esta hora (por defecto, las 08:00).</p><input type="time" id="wakeIn" value="${S.wake}"><p class="hint" id="wake-msg" style="margin:8px 0 0">Avisos a las ${INTERRUPTS.map((_,i)=>horaAviso(i)).join(" · ")}.</p></div>

  <h2>Tus datos</h2>
  <div class="card"><label for="dayIn"><h3>Día del protocolo</h3></label><p class="hint">Sirve para marcar el aviso «ahora» y para los avisos del calendario.</p><input type="date" id="dayIn" value="${S.day||""}"></div>
  <div class="card"><h3>Copia de seguridad</h3><p class="hint">Todo se guarda solo en este móvil. Descarga una copia de vez en cuando, o recupérala en otro teléfono. ${PREF.lastBackup?`Última copia: ${new Date(PREF.lastBackup).toLocaleDateString("es-ES")}.`:"Todavía no has hecho ninguna copia."}</p>${copiaVieja()?`<div class="hintbox copia-vieja" role="status">⚠ Hace más de 14 días que no haces una copia. Hazla ahora: es lo único que protege lo que has escrito.</div>`:""}<p class="hint" id="persist-msg"></p>
  <div class="row"><button class="btn" id="exp">${lblCopia()}</button><button class="btn" id="imp">Restaurar copia</button></div>
  <input type="file" id="impFile" accept=".json,application/json" hidden>
  <div class="sep"></div><button class="btn block" id="expTxt">Exportar respuestas como texto</button></div>
  <div class="card"><h3>Nuevo ciclo</h3><p class="hint">Dan Koe propone repetir el protocolo cada año. Archiva este ciclo y empieza las preguntas en blanco; tu juego se conserva hasta que lo cambies.</p><button class="btn block" id="newCycle">Archivar y empezar de nuevo</button>
  ${S.archive.length?`<p class="hint" style="margin:10px 0 0">Ciclos archivados: ${S.archive.map(a=>a.date).join(", ")}</p>`:""}</div>
  <div class="card"><h3>Borrar todo</h3><p class="hint">Elimina respuestas, juego y registro de este móvil. No se puede deshacer.</p><button class="btn block danger" id="wipe">Borrar todos los datos</button></div>

  <h2>Instalar en el móvil</h2>
  <div class="card">${isStandalone()?`<p style="margin:0">✓ Ya la estás usando como app instalada.</p>`:`<button class="btn block" id="set-install">📲 Cómo añadirla a la pantalla de inicio</button>`}</div>

  <h2>Acerca de</h2>
  <div class="card"><div class="about"><img src="icon-192.png" alt="" width="48" height="48"><div><b>Reinicio</b><br><span class="hint">Versión ${VERSION}</span></div></div>
  <p style="margin:0 0 6px">Creada por <b>Carlos Moreno Otto</b>.</p>
  <p class="hint">© ${new Date().getFullYear()} Carlos Moreno Otto. Todos los derechos reservados. Uso personal gratuito.</p>
  <div class="row"><a class="btn" href="${REPO}/issues" target="_blank" rel="noopener">✉️ Contacto y sugerencias</a><button class="btn" id="privacy">🔒 Privacidad</button></div></div>

  <h2>Fuente</h2>
  <div class="card"><p style="margin:0 0 6px">Dan Koe, <b>«How to fix your entire life in 1 day»</b>, artículo publicado en X (@thedankoe) el 12 de enero de 2026.</p>
  <p class="hint" style="margin:0">Las preguntas y los textos de la app son una traducción y adaptación propia al castellano de las del artículo, resumidas. La app no reproduce el artículo; para el razonamiento completo, léelo en su fuente.</p></div>
  <div class="card"><p style="margin:0 0 6px">Tipografía de los títulos: <b>Source Serif 4</b> (Adobe), con licencia SIL Open Font License 1.1.</p></div>

  <h2>Aviso</h2>
  <div class="card"><p class="hint" style="margin:0">${DISCLAIMER}</p></div>

  <h2>Versión</h2>
  <div class="card"><p style="margin:0">Reinicio · <b>versión ${VERSION}</b></p><p class="hint">Se actualiza sola cuando hay una versión nueva.</p>
  <div class="row"><button class="btn" id="set-upd">🔄 Buscar actualizaciones</button><button class="btn" id="set-nov">Ver novedades</button></div>
  <p class="hint" id="upd-msg" role="status" style="margin:10px 0 0">La app lo comprueba sola cada vez que la abres o vuelves a ella.</p></div>
  <p class="foot">Reinicio · © 2026 Carlos Moreno Otto</p></div>`;
}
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
  renderTabs();
  const a=$("#app");
  const html=ui.tab==="hoy"?vHoy():ui.tab==="protocolo"?vProtocolo():ui.tab==="juego"?vJuego():ui.tab==="diario"?vDiario():vAjustes();
  const vista=ui.tab+"|"+(ui.tab==="protocolo"?ui.step+"|"+(ui.guided!==false)+"|"+(ui.gi||0):"");
  if(!focusMain&&vista===lastView&&a.firstChild)morphInto(a,html);else a.innerHTML=html;
  lastView=vista;diaPintado=today();
  a.querySelectorAll("textarea").forEach(autosize);
  save();
  if(ui.tab==="ajustes")ajustesPersist();
  if(focusMain){scrollTo(0,0);a.classList.remove("vin");void a.offsetWidth;a.classList.add("vin");const f=focusSel&&a.querySelector(focusSel);(f||a).focus({preventScroll:true})}
}

/* ===================== HOJAS (VENTANAS) ===================== */
let lastFocus=null;
function openSheet(title,body,foot){
  lastFocus=document.activeElement;
  const s=$("#sheet");
  s.innerHTML=`<div class="sheet-bg" data-close="1"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sh-t">
    <div class="grab" aria-hidden="true"></div><button class="xbtn" data-close="1" aria-label="Cerrar">✕</button><h2 id="sh-t">${title}</h2>${body}
    <div style="margin-top:16px">${foot||`<button class="btn primary block" data-close="1">Entendido</button>`}</div></div></div>`;
  s.hidden=false;s.querySelectorAll("textarea").forEach(autosize);setTimeout(()=>{const b=s.querySelector(".xbtn");b&&b.focus()},30);
}
function closeSheet(){IMP=null;const s=$("#sheet");s.hidden=true;s.innerHTML="";if(lastFocus&&document.contains(lastFocus))lastFocus.focus()}
$("#sheet").addEventListener("click",e=>{if(e.target.closest("[data-close]")&&(e.target.dataset.close||e.target.closest("button[data-close]")))closeSheet();
  if(e.target.closest("#inst-now"))installNow();
  if(e.target.closest("#rv-save"))guardarRevision();
  if(e.target.closest("#imp-mrg"))aplicarCopia("mrg");
  if(e.target.closest("#imp-rep"))aplicarCopia("rep");
  const c=e.target.closest("#inst-copy");if(c){const u=location.origin+location.pathname;(navigator.clipboard?navigator.clipboard.writeText(u):Promise.reject()).then(()=>{c.textContent="✓ Enlace copiado"}).catch(()=>{c.textContent=u})}
});
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&!$("#sheet").hidden){closeSheet();return}
  if(e.key==="Tab"&&!$("#sheet").hidden){const f=[...$("#sheet").querySelectorAll("button,a,input,textarea")].filter(x=>!x.disabled);if(!f.length)return;
    if(e.shiftKey&&document.activeElement===f[0]){e.preventDefault();f[f.length-1].focus()}else if(!e.shiftKey&&document.activeElement===f[f.length-1]){e.preventDefault();f[0].focus()}}
});
function openPrivacy(){openSheet("Privacidad",`<p>Reinicio no recoge ningún dato. No hay cuentas, ni analítica, ni publicidad, ni envío de información a nadie.</p>
  <p>Tus respuestas, tu juego y tu registro diario se guardan <b>solo en este móvil</b>, en el almacenamiento del navegador. Si borras los datos del navegador o desinstalas la app, se pierden: usa «Descargar copia» en Ajustes para conservarlos; la app te lo recuerda de vez en cuando.</p>
  <p>Los avisos del calendario se crean como un archivo que abres tú en tu móvil; la app no accede a tu calendario.</p>`)}

/* ===================== EVENTOS ===================== */
let lastType=0,saveT;const pend=new Set();let RV={};
function flash(id,ok){const el=document.querySelector(`[data-s="${id}"]`);if(!el)return;el.textContent=ok===false?"⚠ No se ha guardado":"✓ Guardado";el.classList.toggle("bad",ok===false);el.classList.add("on");clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove("on"),ok===false?4000:1200)}
function soon(id){lastType=Date.now();pend.add(id);clearTimeout(saveT);saveT=setTimeout(()=>{const ok=save();pend.forEach(i=>flash(i,ok));pend.clear()},300)}
function irPaso(step,tab){ui.tab=tab||"protocolo";if(step){ui.step=step;ui.gi=step==="manana"?primeraSinResponder(MORNING):step==="noche"?primeraSinResponder(NIGHT):0}render(true)}
const puedeCompartir=()=>{try{return !!(navigator.canShare&&navigator.canShare({files:[new File(["{}"],"a.json",{type:"application/json"})]}))}catch(e){return false}};
const lblCopia=()=>puedeCompartir()?"Guardar o compartir copia":"Descargar copia";
async function hacerCopia(){
  const name=`reinicio-copia-${today()}.json`,txt=JSON.stringify(S,null,2);
  try{const f=new File([txt],name,{type:"application/json"});
    if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:"Copia de Reinicio"});PREF.lastBackup=Date.now();savePref();toast("Copia guardada");render();return}
  }catch(e){if(e&&e.name==="AbortError")return}
  download(name,txt,"application/json");PREF.lastBackup=Date.now();savePref();toast("Copia descargada");render();
}
// ---- Restaurar copia: vista previa y dos formas de aplicarla
let IMP=null;
function resumenDatos(o){
  const game=GAME.filter(([k])=>k==="levers"?o.game.levers.some(x=>x.t.trim()):(o.game[k]||"").trim()).length;
  return {resp:[...Object.values(o.answers),...Object.values(o.ints)].filter(v=>v.trim()).length,game,
    dias:Object.keys(o.log).filter(d=>o.log[d].done.length||(o.log[d].note||"").trim()).length,revs:o.reviews.length,ciclos:o.archive.length,jefes:o.bosses.length};
}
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
function openReview(){
  RV={};const g=S.game;
  openSheet("Revisión de la semana",`<div class="rv"><p class="hint">Una o dos líneas bastan. Al guardar se anota la fecha.</p>
  <label class="q" for="rv1">¿Qué avanzó esta semana tu jefe del mes?</label><p class="hint" style="margin:0 0 6px">${esc(g.month)||"Aún no has escrito tu proyecto a 1 mes."}</p><textarea id="rv1" data-rv="a1" style="min-height:70px"></textarea>
  <label class="q" for="rv2">¿Qué has evitado esta semana?</label><textarea id="rv2" data-rv="a2" style="min-height:70px"></textarea>
  <label class="q" for="rv3">¿Qué ajustas para la próxima?</label><textarea id="rv3" data-rv="a3" style="min-height:70px"></textarea>
  <label class="q" for="rv4">Proyecto a 1 mes (cámbialo si ya lo has terminado)</label><textarea id="rv4" data-g="month" style="min-height:70px">${esc(g.month)}</textarea></div>`,
  `<button class="btn primary block" id="rv-save">Guardar revisión</button>`);
}
function guardarRevision(){S.reviews.push({date:today(),a1:RV.a1||"",a2:RV.a2||"",a3:RV.a3||""});save();closeSheet();render();toast("Revisión guardada")}
document.addEventListener("input",e=>{
  const t=e.target,d=t.dataset;
  if(t.id==="dq"){dq=t.value;const l=$("#dl");if(l)l.innerHTML=diarioLista();return}
  if(t.tagName==="TEXTAREA")autosize(t);
  let fid=null;
  if(d.a){S.answers[d.a]=t.value;if(!S.day&&MQ.includes(d.a))S.day=today();fid=d.a}
  else if(d.i){S.ints[d.i]=t.value;fid=d.i}
  else if(d.g){S.game[d.g]=t.value;fid="g-"+d.g;if(!S.gameSince&&t.value.trim())S.gameSince=today();if(d.g==="month"&&!S.boss.start&&t.value.trim())S.boss.start=today()}
  else if(d.lev!==undefined){const L=S.game.levers,i=+d.lev;if(!L[i])L[i]={id:uid(),t:"",dias:[]};L[i].t=t.value;fid="g-levers";if(!S.gameSince&&t.value.trim())S.gameSince=today()}
  else if(d.hito!==undefined){const H=S.boss.hitos[+d.hito];if(H)H.t=t.value;fid="g-month"}
  else if(d.note){(S.log[d.note]=S.log[d.note]||{done:[]}).note=t.value;fid="note"}
  else if(d.rv){RV[d.rv]=t.value;return}
  if(fid)soon(fid);
});
document.addEventListener("change",e=>{
  const id=e.target.id;
  if(id==="dayIn"){S.day=e.target.value;save();toast("Día guardado")}
  if(id==="icsDate"){S.day=e.target.value;save()}
  if(id==="wakeIn"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(e.target.value)){S.wake=e.target.value;save();render();toast("Horarios actualizados")}
  if(id==="bossStart"&&DAYRE.test(e.target.value)){S.boss.start=e.target.value;save();render()}
  if(id==="impFile"){const f=e.target.files[0];if(!f)return;
    f.text().then(txt=>{try{const o=JSON.parse(txt);if(!isObj(o)||!isObj(o.answers)||!isObj(o.game))throw 0;const n=normalize(o);
      const hay=filled([...MQ,...NQ])||S.game.vision||S.game.antivision||Object.keys(S.log).length;
      if(!hay){conDeshacer("Copia restaurada",()=>{S=n;save();render()});return}
      IMP=n;vistaPreviaCopia(n)}catch(_){toast("Ese archivo no es una copia válida")}});
    e.target.value=""}
});
document.addEventListener("click",e=>{
  if(e.target.closest("#sheet"))return;
  const sv=e.target.closest(".rings");
  if(sv){const r=sv.getBoundingClientRect(),sc=200/r.width,x=(e.clientX-r.left)*sc-100,y=(e.clientY-r.top)*sc-100,dist=Math.hypot(x,y);
    let best=-1,bd=1e9;RADIOS.forEach((R,i)=>{const dd=Math.abs(dist-R);if(dd<bd){bd=dd;best=i}});
    if(bd<=8){ui.ring=GAME[best][0];render()}return}
  const b=e.target.closest("button");if(!b)return;const d=b.dataset;
  if(d.tab){ui.tab=d.tab;render(true);return}
  if(d.go){irPaso(d.gostep||null,d.go);if(d.gofocus)setTimeout(()=>{const t=document.querySelector(`[data-i="${d.gofocus}"]`);t&&t.scrollIntoView({block:"center"})},60);return}
  if(d.step){irPaso(d.step,"protocolo");return}
  if(d.guided!==undefined){ui.guided=d.guided==="1";if(ui.guided){ui.gi=ui.step==="noche"?primeraSinResponder(NIGHT):primeraSinResponder(MORNING)}render(true);return}
  if(d.gnav!==undefined){const L=flat(ui.step==="noche"?NIGHT:MORNING),n=+d.gnav;
    if(n>0&&(ui.gi||0)>=L.length-1){ui.gi=0;if(ui.step==="manana"){ui.step="dia"}else{const foto=JSON.stringify(S);fillGame();ui.tab="juego";toast("Tu juego está listo. Revísalo y ajústalo.",{label:"Deshacer",fn:()=>{S=normalize(JSON.parse(foto));save();render();toast("Deshecho")}})}render(true);return}
    ui.gi=Math.max(0,Math.min(L.length-1,(ui.gi||0)+n));render(true,'.q[tabindex="-1"]');return}
  if(d.timer!==undefined){const m=+d.timer;timerEnd=m?Date.now()+m*60000:0;const bx=$("#timerBox");bx.innerHTML=timerInner();const f=bx.querySelector("button");f&&f.focus();return}
  if(d.ring!==undefined){ui.ring=ui.ring===d.ring?null:d.ring;render();const nb=document.querySelector(`[data-ring="${d.ring}"]`);nb&&nb.focus();return}
  if(d.jump){const h=document.getElementById("gh-"+d.jump),sec=h&&h.closest("section");
    if(sec){sec.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});const f=sec.querySelector("textarea,input");f&&f.focus({preventScroll:true})}return}
  if(d.q!==undefined){const k=today(),id=d.q,L=(S.log[k]=S.log[k]||{done:[]});L.done=L.done.includes(id)?L.done.filter(x=>x!==id):[...L.done,id];
    const lev=levHoy();L.n=lev.length;const completo=lev.length>0&&lev.every(x=>L.done.includes(x.id));if(completo)celebrar=true;
    render();const nb=document.querySelector(`[data-q="${id}"]`);nb&&nb.focus();if(nb&&L.done.includes(id)){const c=nb.querySelector(".chk");c&&c.classList.add("pop")}navigator.vibrate&&navigator.vibrate(completo?[20,50,20]:12);
    if(completo)toast("Misiones de hoy completadas 🔥");return}
  if(d.hq!==undefined){const h=S.boss.hitos.find(x=>x.id===d.hq);if(h){h.done=!h.done;save();render();const nb=document.querySelector(`[data-hq="${d.hq}"]`);nb&&nb.focus();if(nb&&h.done){const c=nb.querySelector(".chk");c&&c.classList.add("pop")}}return}
  if(d.hitotg!==undefined){const h=S.boss.hitos[+d.hitotg];if(h){h.done=!h.done;save();render();const nb=document.querySelector(`[data-hitotg="${d.hitotg}"]`);nb&&nb.focus();if(nb&&h.done)nb.classList.add("pop")}return}
  if(d.hitodel!==undefined){const i=+d.hitodel,it=S.boss.hitos.splice(i,1)[0];save();render();
    if(it&&it.t.trim())toast("Hito quitado",{label:"Deshacer",fn:()=>{S.boss.hitos.splice(Math.min(i,S.boss.hitos.length),0,it);save();render()}});return}
  if(d.dia!==undefined){const L=S.game.levers[+d.dia];if(L){const w=+d.wd;L.dias=L.dias||[];L.dias=L.dias.includes(w)?L.dias.filter(x=>x!==w):[...L.dias,w].sort();save();render()}return}
  if(d.more){diarioAll=true;render();return}
  if(d.movelev!==undefined){const i=+d.movelev,j=i+ +d.dir,L=S.game.levers;if(j<0||j>=L.length)return;[L[i],L[j]]=[L[j],L[i]];render();
    const nb=document.querySelector(`[data-movelev="${j}"][data-dir="${d.dir}"]`)||document.querySelector(`[data-movelev="${j}"]:not([disabled])`);nb&&nb.focus();return}
  if(d.dellev!==undefined){const i=+d.dellev,it=S.game.levers.splice(i,1)[0];render();
    if(it&&it.t.trim())toast("Palanca quitada",{label:"Deshacer",fn:()=>{S.game.levers.splice(Math.min(i,S.game.levers.length),0,it);save();render()}});return}
  if(d.fsz){PREF.fs=d.fsz;savePref();applyLook();render();document.querySelector(`[data-fsz="${d.fsz}"]`).focus();return}
  if(d.themeSet){PREF.theme=d.themeSet;savePref();applyLook();render();document.querySelector(`[data-theme-set="${d.themeSet}"]`).focus();return}
  switch(b.id){
    case "addLev":S.game.levers=S.game.levers.concat({id:uid(),t:"",dias:[]});if(S.game.levers.length===1)S.game.levers.push({id:uid(),t:"",dias:[]});render();setTimeout(()=>{const ins=document.querySelectorAll("[data-lev]");ins[ins.length-1].focus()},30);break;
    case "addHito":S.boss.hitos.push({id:uid(),t:"",done:false});render();setTimeout(()=>{const ins=document.querySelectorAll("[data-hito]");ins[ins.length-1].focus()},30);break;
    case "icsBtn":makeICS();break;
    case "toGame":conDeshacer("Tu juego está listo. Revísalo y ajústalo.",()=>{fillGame();ui.tab="juego";render(true)});break;
    case "fromNight":{const foto=JSON.stringify(S),n=fillGame();render();
      if(n)toast(`${n} huecos rellenados`,{label:"Deshacer",fn:()=>{S=normalize(JSON.parse(foto));save();render();toast("Deshecho")}});else toast("No había huecos que rellenar");break}
    case "exp":case "exp-w":hacerCopia();break;
    case "bk-later":PREF.snooze=Date.now()+3*864e5;savePref();render();break;
    case "rv-open":openReview();break;
    case "boss-win":case "boss-more":{const win=b.id==="boss-win",foto=JSON.stringify(S),hs=S.boss.hitos.filter(x=>x.t.trim());
      S.bosses.push({date:today(),t:(S.game.month||"").trim(),estado:win?"derrotado":"aplazado",n:hs.length,hechos:hs.filter(x=>x.done).length});
      if(win)S.game.month="",S.boss={start:"",hitos:[]};else S.boss.start=today();
      save();render();
      toast(win?"Jefe derrotado 🏆 Escribe el siguiente en «Mi juego»":"Otros 30 días para el jefe",{label:"Deshacer",fn:()=>{S=normalize(JSON.parse(foto));save();render();toast("Deshecho")}});break}
    case "imp":$("#impFile").click();break;
    case "expTxt":download(`reinicio-respuestas-${today()}.txt`,asText(),"text/plain");break;
    case "newCycle":if(confirm("¿Archivar las respuestas actuales y empezar el protocolo en blanco?")){conDeshacer("Ciclo archivado",()=>{S.archive.push({date:today(),answers:S.answers,ints:S.ints});S.answers={};S.ints={};S.day="";ui.step="manana";ui.gi=0;render()})}break;
    case "wipe":if(confirm("¿Borrar todos los datos de este móvil? No se puede deshacer.")){S=blank();ui={tab:"hoy",step:"manana",gi:0};render(true);toast("Datos borrados")}break;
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

function fillGame(){
  const A=S.answers,g=S.game;let n=0;
  const put=(k,v)=>{if(!(g[k]||"").trim()&&(v||"").trim()){g[k]=v.trim();n++}};
  put("antivision",A.n3);put("vision",A.n4);put("year",A.l1);put("month",A.l2);
  if(!g.levers.some(x=>x.t.trim())&&(A.l3||"").trim()){g.levers=A.l3.split(/\n+/).map(s=>s.replace(/^\s*(?:[-•*]|\d+[.)])\s*/,"").trim()).filter(Boolean).map(t=>({id:uid(),t}));n++}
  if(n&&!S.gameSince)S.gameSince=today();
  save();return n;
}
function download(name,content,type){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([content],{type}));a.download=name;a.tabIndex=-1;a.setAttribute("aria-hidden","true");document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
const icsEsc=s=>s.replace(/\\/g,"\\\\").replace(/;/g,"\\;").replace(/,/g,"\\,").replace(/\n/g,"\\n");
function makeICS(){
  const day=($("#icsDate").value||today());S.day=day;save();
  const [y,m,d]=day.split("-"),stamp=new Date().toISOString().replace(/[-:]/g,"").replace(/\.\d+/,"");
  const hm=n=>String(Math.floor(n/60)).padStart(2,"0")+String(n%60).padStart(2,"0");
  const ev=INTERRUPTS.map((it,i)=>{const ini=minAviso(i),fin=Math.min(1439,ini+5),s=`${y}${m}${d}T${hm(ini)}00`,e=`${y}${m}${d}T${hm(fin)}00`;
    return ["BEGIN:VEVENT",`UID:reinicio-${day}-${i}@indalo-apps`,`DTSTAMP:${stamp}`,`DTSTART:${s}`,`DTEND:${e}`,`SUMMARY:${icsEsc("◎ "+it[1])}`,`DESCRIPTION:${icsEsc("Reinicio · para y responde, aunque sea una línea.")}`,
      "BEGIN:VALARM","ACTION:DISPLAY",`DESCRIPTION:${icsEsc(it[1])}`,"TRIGGER:PT0M","END:VALARM","END:VEVENT"].join("\r\n")});
  // Horas «flotantes» (sin zona): el móvil las pone a la hora local, estés donde estés
  const cal=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//indalo-apps//Reinicio//ES","CALSCALE:GREGORIAN","METHOD:PUBLISH","X-WR-CALNAME:Reinicio",...ev,"END:VCALENDAR"].join("\r\n");
  download(`reinicio-avisos-${day}.ics`,cal,"text/calendar");
  toast("Abre el archivo y añade los 6 avisos al Calendario");
}
function asText(){
  let t=`REINICIO · Protocolo de un día\nExportado: ${today()}\n\n== MAÑANA ==\n`,n=0;
  MORNING.forEach(b=>{t+=`\n-- ${b.title} --\n`;b.qs.forEach(q=>{n++;t+=`\n${n}. ${q[1]}\n${(S.answers[q[0]]||"—").trim()}\n`})});
  t+=`\n\n== DURANTE EL DÍA ==\n`;INTERRUPTS.forEach((it,i)=>{t+=`\n${horaAviso(i)} · ${it[1]}\n${(S.ints["i"+i]||"—").trim()}\n`});
  WALKS.forEach(w=>{t+=`\n${walkText(w[1])}\n${(S.ints[w[0]]||"—").trim()}\n`});
  t+=`\n\n== NOCHE ==\n`;n=0;NIGHT.forEach(b=>{t+=`\n-- ${b.title} --\n`;b.qs.forEach(q=>{n++;t+=`\n${n}. ${q[1]}\n${(S.answers[q[0]]||"—").trim()}\n`})});
  t+=`\n\n== MI JUEGO ==\n`;GAME.forEach(([k,name])=>{const v=k==="levers"?levActivas().map(x=>"· "+x.t).join("\n"):S.game[k];t+=`\n${name}:\n${(v||"—").trim()}\n`});
  if(S.reviews.length){t+=`\n\n== REVISIONES SEMANALES ==\n`;S.reviews.forEach(r=>{t+=`\n${r.date}\n· Avance del jefe del mes: ${(r.a1||"—").trim()}\n· Lo que evité: ${(r.a2||"—").trim()}\n· Ajuste: ${(r.a3||"—").trim()}\n`})}
  if(S.boss.hitos.length||S.bosses.length){t+=`\n\n== JEFE DEL MES ==\n`;S.boss.hitos.forEach(h=>{t+=`\n${h.done?"[x]":"[ ]"} ${h.t||"—"}`});S.bosses.forEach(b=>{t+=`\n\n${b.date} · ${b.estado}: ${b.t||"—"} (${b.hechos}/${b.n} hitos)`});t+="\n"}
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
function installBannerHTML(){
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
  openSheet("Instalar la app",`<div class="about"><img src="icon-192.png" alt="" width="56" height="56"><span class="hint" style="margin:0">Gratis, sin tienda y sin registrarse</span></div>${body}
    <p class="hint">Una vez instalada se abre a pantalla completa, funciona sin conexión y se actualiza sola.</p>`,
    deferredPrompt?`<button class="btn primary block" id="inst-now">Instalar ahora</button>`:null);
}
if(/[?&]instalar\b/.test(location.search)&&!isStandalone()){history.replaceState(null,"",location.pathname);setTimeout(openInstall,400)}

(function(){const m=location.search.match(/[?&]ir=(hoy|protocolo|juego|diario|ajustes)\b/);if(m){ui.tab=m[1];history.replaceState(null,"",location.pathname)}})();
render();

/* ===================== ACTUALIZACIÓN AUTOMÁTICA ===================== */
function verNovedades(desde){
  const todas=NOVEDADES.filter(([v])=>!desde||verCmp(v,desde)>0);if(!todas.length)return;
  openSheet(desde?"¡La app se ha actualizado!":"Novedades",`<div class="nov">${todas.slice(0,4).map(([v,items])=>`<h3>Versión ${v}</h3><ul>${items.map(i=>`<li>${i}</li>`).join("")}</ul>`).join("")}</div>`);
}
(function(){const vista=store.get("reinicio-version",null);store.set("reinicio-version",VERSION);if(vista&&verCmp(VERSION,vista)>0)setTimeout(()=>verNovedades(vista),600)})();
const EN_WEB=/\.github\.io$/.test(location.hostname)||location.hostname==="localhost";
let actPendiente=false;
// Nunca se recarga con una ventana abierta, con el cursor en un campo o mientras se escribe
function seguroRecargar(){
  if(!$("#sheet").hidden)return false;
  const a=document.activeElement;if(a&&/^(TEXTAREA|INPUT)$/.test(a.tagName))return false;
  if(Date.now()-lastType<8000)return false;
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
