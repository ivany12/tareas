import * as FB from './fb.js';
const OWNER=(window.TAREAS_OWNER||'').toLowerCase();

const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DIAS=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
const DL=['D','L','M','M','J','V','S'];
const MESES=['ENE','FEB','MAR','ABR','MAY','JUN','JUL','AGO','SEP','OCT','NOV','DIC'];
const DORDER=[1,2,3,4,5,6,0];
const COLORS=['#F1BB00','#FF8A3D','#4ADE80','#4FC3F7','#B388FF','#FF6F91','#FFFFFF','#A7E22E'];
const UNITS={kg:'kg',L:'litros',u:'unidades',porc:'porciones',pan:'panes',bolson:'bolsones'};
const STEP={kg:0.5,L:0.5,u:1,porc:1,pan:1,bolson:1};
const PERC=[5,10,15,20,25,30,40,45,60,75,90,120];
const PAUSE_R=['Baño / descanso','Falta un insumo','Me pidieron otra cosa','Falla de un equipo'];
const SKIP_R=['No hace falta, hay stock suficiente','No tengo insumo'];
const FLAGS={rend_bajo:'Salió mucho menos de lo esperable',rend_alto:'Salió más de lo que entró (imposible)',cant_alta:'Cantidad más alta de lo normal',cant_baja:'Cantidad menor a la esperada',cierre_rapido:'Cerrada en menos de un tercio del tiempo estimado',sin_foto:'Sin foto',pasos_rapidos:'Pasos tildados demasiado rápido',reloj_local:'Hora no verificada con el servidor',omitida:'Tarea omitida',editada:'Cantidad modificada después de cargada',muy_rapida:'Mucho más rápida que lo habitual',muy_lenta:'Mucho más lenta que lo habitual'};
const lsGet=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:v}catch(e){return d}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};

/* ---------- hora confiable: se calibra con el servidor, el reloj de la tablet no manda ---------- */
let srvBase=null,perfBase=0;
const T=()=>srvBase==null?Date.now():Math.round(srvBase+(performance.now()-perfBase));
function ymd(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
const opDate=()=>ymd(new Date(T()-5*3600e3));
const dObj=s=>new Date(s+'T12:00:00');
const addDays=(s,n)=>{const d=dObj(s);d.setDate(d.getDate()+n);return ymd(d)};
const hhmm=t=>{const d=new Date(t);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')};

const S={db:null,dl:null,as:null,cfg:null,cfgLoaded:false,cfgErr:'',date:opDate(),runs:{},att:{},recs:{},mermas:{},sync:'cache',q:[],retrying:false,view:'hoy',turno:'all',unlocked:false,modal:null,stats:null,rev:null,range:30,sort:{k:'n',d:-1},statsTab:'tareas',adminTab:'tareas',dbNull:false,gate:'loading',email:'',isOwner:false,localDoc:null,started:false,me:null,cur:null,fails:{},clk:'local',camCtx:null};

async function calib(){
  try{
    const r=await Promise.race([FB.ping(),new Promise((_,rej)=>setTimeout(()=>rej(new Error('t')),4000))]);
    srvBase=r.ms+(r.t1-r.t0)/2;perfBase=r.t1;S.clk='srv';return true;
  }catch(e){return false}
}
const skewS=()=>Math.round((Date.now()-T())/1000);
function stamp(){const o={};if(S.clk!=='srv')o.clk='L';const s=skewS();if(Math.abs(s)>60)o.skw=s;return o}

/* ---------- time helpers ---------- */
function elapsed(r,now){now=now||T();if(!r||!r.startedAt)return 0;const end=r.endedAt||now;let ms=end-r.startedAt-(r.pausedMs||0);if(r.status==='pausada'&&r.pauseAt&&!r.endedAt)ms-=(now-r.pauseAt);return Math.max(0,ms)}
function fmtClock(ms){const s=Math.floor(ms/1000),h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return (h?h+':'+String(m).padStart(2,'0'):m)+':'+String(x).padStart(2,'0')}
function fmtDur(min){if(min==null||isNaN(min))return '–';if(min<1)return Math.round(min*60)+' s';if(min<60)return (Math.round(min*10)/10).toString().replace('.',',')+' min';const h=Math.floor(min/60),m=Math.round(min%60);return h+' h '+(m?m+' min':'')}
const fmtPct=x=>x==null||isNaN(x)?'–':(x>0?'+':'')+Math.round(x*100)+'%';
const num=x=>(Math.round(x*100)/100).toString().replace('.',',');
const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
const median=a=>{if(!a.length)return null;const b=[...a].sort((x,y)=>x-y),m=b.length>>1;return b.length%2?b[m]:(b[m-1]+b[m])/2};
const baseId=id=>String(id).split('~')[0];

/* ---------- config helpers ---------- */
const turnoIdx=id=>Math.max(0,(S.cfg.turnos||[]).findIndex(t=>t.id===id));
const staffBy=id=>(S.cfg.staff||[]).find(s=>s.id===id);
const cfgTask=id=>(S.cfg.tasks||[]).find(t=>t.id===baseId(id));
const initials=n=>String(n||'?').trim().slice(0,1).toUpperCase();
function avatar(id,name){const s=staffBy(id);return `<span class="av" style="background:${esc(s?s.color:'#888')}">${esc(initials(name||(s&&s.name)))}</span>`}
function toast(t){const b=$('#toastbox');b.innerHTML=`<div class="toast">${esc(t)}</div>`;clearTimeout(toast.t);toast.t=setTimeout(()=>{b.innerHTML=''},3600)}

/* ---------- cola de escritura (tolera wifi inestable) ---------- */
function persistQ(){lsSet('sv_q',JSON.stringify(S.q))}
function enqueue(op){S.q.push(op);persistQ();pump()}
let busy=false;
async function pump(){
  if(busy||!S.q.length||!S.db)return;busy=true;const op=S.q[0];
  try{
    const grp=op.grp||'runs',id=op.id||op.taskId;
    if(grp==='ev'){await S.db.doc('ev/'+id).set(op.patch)}
    else{await S.db.doc('days/'+op.date).update({date:op.date,[grp]:{[id]:op.patch}})}
    S.q.shift();persistQ();busy=false;S.retrying=false;render();pump();
  }catch(e){
    busy=false;
    if(e&&(e.code==='quota_exceeded'||e.code==='permission-denied'||e.code==='invalid-argument')){S.q.shift();persistQ();toast('No se pudo guardar ('+(e.code)+')');render();pump()}
    else{S.retrying=true;render();setTimeout(pump,4000)}
  }
}
function put(grp,id,patch,base){
  const store=S[grp];const cur=Object.assign({},base||{},store[id]||{},patch);
  S[grp]=Object.assign({},store,{[id]:cur});
  patch.upd=T();cur.upd=patch.upd;
  enqueue({date:opDate(),grp,id,patch,full:cur});render();
}
const patchRun=(id,patch,base)=>put('runs',id,patch,base);
function logEv(k,data){const id=T()+'_'+Math.random().toString(36).slice(2,6);enqueue({date:opDate(),grp:'ev',id,patch:Object.assign({t:T(),k,e:(S.me&&S.me.id)||''},stamp(),data||{})})}
function overlay(d){
  const out={runs:Object.assign({},d&&d.runs),att:Object.assign({},d&&d.att),recs:Object.assign({},d&&d.recs),mermas:Object.assign({},d&&d.mermas)};
  for(const op of S.q){if(op.date!==S.date)continue;const g=op.grp||'runs';if(!out[g])continue;const id=op.id||op.taskId;out[g][id]=Object.assign({},out[g][id]||{},op.patch)}
  return out;
}

/* ---------- suscripciones ---------- */
let unsubDay=null;
function rollover(){if(S.db&&S.date!==opDate()){S.date=opDate();subDay();render()}}
function subDay(){
  if(unsubDay){unsubDay();unsubDay=null}
  S.runs={};S.att={};S.recs={};S.mermas={};S.sync='cache';
  unsubDay=S.db.doc('days/'+S.date).onSnapshot(snap=>{
    const d=snap.exists?snap.data():null;const o=overlay(d);
    S.runs=o.runs;S.att=o.att;S.recs=o.recs;S.mermas=o.mermas;
    S.sync=snap.metadata.fromCache?'cache':'ok';
    render();
  },e=>{S.sync='error';render()});
}
let migrated=false;
const MIG4={"p_tomate": {"days": [2, 5], "unit": "", "inUnit": "u", "inLabel": "¿Cuántos tomates vas a cortar?", "steps": ["Lavar los tomates", "Cortarlos", "Envasar al vacío (aprox. 2 tomates por bolsa)"], "stepsMode": "guia", "est": 30, "max": 40, "minQty": 0, "yMin": 0, "yMax": 0}, "p_cebbrun": {"days": [2, 5], "unit": "", "inUnit": "u", "inLabel": "¿Cuántas cebollas vas a cortar?", "steps": ["Lavar las cebollas", "Cortarlas en brunoise", "Envasar al vacío"], "stepsMode": "guia", "est": 40, "max": 60, "minQty": 0, "yMin": 0, "yMax": 0}, "p_cebcar": {"days": [3, 4, 5], "unit": "", "inUnit": "u", "inLabel": "¿Cuántas cebollas vas a cortar? (mínimo esperado: 15)", "steps": ["Cortar las cebollas a la mitad", "Lavarlas", "Pasarlas a la batea", "Enfilmar la batea, lista para caramelizar en el turno"], "stepsMode": "guia", "est": 25, "max": 60, "minQty": 15, "yMin": 0, "yMax": 0}, "p_alioli": {"days": [2, 4, 5], "unit": "", "inUnit": "u", "inLabel": "¿Cuántas mamaderas de alioli vas a hacer?", "stepsMode": "tildar", "max": 4, "minQty": 0, "yMin": 0, "yMax": 0}, "p_salshivos": {"days": [3, 5], "unit": "", "inUnit": "u", "inLabel": "¿Cuántas mamaderas de salsa Shivo's vas a hacer?", "stepsMode": "tildar", "max": 4, "minQty": 0, "yMin": 0, "yMax": 0}, "p_lechuga": {"unit": "", "inUnit": "u", "inLabel": "¿Cuántas lechugas recibidas vas a lavar y cortar? (se hacen todas)", "steps": ["Lavar todas las lechugas recibidas", "Cortarlas", "Envasarlas"], "stepsMode": "guia", "est": 45, "max": 15, "minQty": 0, "yMin": 0, "yMax": 0}, "p_rucula": {"days": [2, 5], "unit": "", "inUnit": "", "inLabel": "", "steps": ["Lavar UN solo atado de rúcula", "Cortarlo y guardarlo en tupper", "El resto de los atados, envueltos en papel"], "stepsMode": "guia", "est": 20, "max": 0, "minQty": 0, "yMin": 0, "yMax": 0}, "p_crispy": {"active": false}, "p_panceta": {"days": [2, 3, 5], "unit": "", "inUnit": "u", "inLabel": "¿Cuántas piezas de panceta vas a cortar?", "steps": ["Cortar la panceta", "Guardarla cruda"], "stepsMode": "guia", "est": 20, "max": 20, "minQty": 0, "yMin": 0, "yMax": 0}, "p_provoleta": {"unit": "", "inUnit": "", "inLabel": "", "steps": ["Cortar una horma entera de provoleta"], "stepsMode": "guia", "est": 15, "max": 0, "minQty": 0, "yMin": 0, "yMax": 0}};
const MIG5T={p_lechuga:{days:[2,5]},p_provoleta:{days:[5]},p_med90:{days:[2],unit:'',inUnit:'u',inLabel:'¿Cuántos medallones de 90 g vas a hacer?',max:0,minQty:0,yMin:0,yMax:0,est:30},p_med120:{days:[3,4,5],unit:'',inUnit:'u',inLabel:'¿Cuántos medallones de 120 g vas a hacer?',max:0,minQty:0,yMin:0,yMax:0,est:40}};
const MIG5I={tomate:{unit:'u',max:0},lechuga:{unit:'u',max:15},rucula:{unit:'u',max:0},cebolla:{unit:'bolson',max:2}};
function migrate(){
  if(migrated||!S.isOwner||!S.cfg||(S.cfg.v||0)>=5)return;migrated=true;
  const tasks=(S.cfg.tasks||[]).map(t=>{const n=Object.assign({},t,{photo:''},MIG4[t.id]||{},MIG5T[t.id]||{});if(t.id==='p_alioli'&&!t.confirms)n.confirms=['¿Rotulaste las mamaderas?'];return n});
  const items=(S.cfg.items||[]).map(i=>Object.assign({},i,MIG5I[i.id]||{}));
  saveCfg({tasks,items,v:5});
}
function subCfg(){
  S.db.doc('config/main').onSnapshot(snap=>{S.cfg=snap.exists?snap.data():null;migrate();S.cfgLoaded=true;render()},e=>{S.cfgErr=e&&e.code||'error';S.cfgLoaded=true;render()});
}

/* ---------- tareas del día ---------- */
function dayItems(){
  const wd=dObj(S.date).getDay(),cfg=S.cfg;
  const sched=(cfg.tasks||[]).filter(t=>t.active!==false&&(t.days||[]).includes(wd));
  const ids=new Set(sched.map(t=>t.id));
  const arr=sched.map(t=>({id:t.id,name:t.name,turno:t.turno,est:t.est,unit:t.unit,station:t.station,order:t.order||0,run:S.runs[t.id]||null}));
  for(const id of Object.keys(S.runs)){if(!ids.has(id)){const r=S.runs[id];const b=cfgTask(id);arr.push({id,name:r.name,turno:r.turno,est:r.est,unit:r.unit,station:r.station,order:(b?b.order||0:9999)+(id.includes('~')?0.5:0),extra:!ids.has(baseId(id)),tanda:id.includes('~'),run:r})}}
  arr.sort((a,b)=>turnoIdx(a.turno)-turnoIdx(b.turno)||a.order-b.order);
  return arr;
}
const stOf=it=>it.run?(it.run.rev==='anulada'?'anulada':it.run.status):'pendiente';
const isAct=r=>r&&(r.status==='en_curso'||r.status==='pausada');
const myActive=()=>S.me?Object.values(S.runs).find(r=>r.empId===S.me.id&&isAct(r)):null;

/* ---------- shell ---------- */
function syncInfo(){
  if(S.dbNull)return{c:'bad',t:'Sin base de datos'};
  if(S.q.length)return S.retrying?{c:'bad',t:'Sin conexión · '+S.q.length+' sin guardar'}:{c:'warn',t:'Guardando…'};
  if(S.sync==='ok')return{c:'ok',t:'En línea'};
  if(S.sync==='error')return{c:'bad',t:'Sin conexión'};
  return{c:'warn',t:'Conectando…'};
}
function render(){
  const app=$('#app');const sy=window.scrollY;
  setTimeout(hydratePh,0);
  if(!S.cfgLoaded){app.innerHTML=shell('<div class="empty">Cargando…</div>');return}
  if(S.gate==='login'){app.innerHTML=shell(`<div class="gate"><h1 class="hv">ENTRÁ A LA COCINA</h1><p>Esta tablet entra con una cuenta de Google que Ivan dio de alta. Una sola vez; después queda abierta.</p><button class="btn big" data-act="glogin">ENTRAR CON GOOGLE</button></div>`);return}
  if(S.gate==='denied'){app.innerHTML=shell(`<div class="gate"><h1 class="hv">ESTA CUENTA NO ENTRA</h1><p><b>${esc(S.email)}</b> no tiene acceso${S.gateErr?' ('+esc(S.gateErr)+')':''}. Pedile a Ivan que sume este mail en Ajustes, o entrá con otra cuenta.</p><button class="btn ghost" data-act="glogout">CAMBIAR DE CUENTA</button></div>`);return}
  if(S.gate==='create'){app.innerHTML=shell(`<div class="gate"><h1 class="hv">PRIMERA VEZ</h1><p>Todavía no existe el local en la base. Como sos el dueño (<b>${esc(S.email)}</b>), lo creo con las 12 tareas de producción y el equipo.</p><button class="btn big" data-act="gcreate">CREAR SHIVO'S TAREAS</button></div>`);return}
  if(S.dbNull){app.innerHTML=shell('<div class="empty"><h3 class="hv" style="font-size:28px;color:var(--y)">SIN BASE DE DATOS</h3><p style="margin-top:8px">Abrí esta página desde la cuenta de Ivan en Claude (con sesión iniciada) para que las dos tablets compartan datos.</p></div>');return}
  if(!S.cfg){app.innerHTML=shell('<div class="empty"><h3 class="hv" style="font-size:28px;color:var(--y)">FALTA LA CONFIGURACIÓN</h3><p style="margin-top:8px">No encuentro empleados ni tareas cargados'+(S.cfgErr?' ('+esc(S.cfgErr)+')':'')+'. Pedile a Claude que cargue la configuración inicial.</p></div>');return}
  let body='';
  if(S.view==='hoy'){
    if(!S.me)body=viewWho();
    else{const cr=S.cur&&S.runs[S.cur];body=(cr&&isAct(cr)&&cr.empId===S.me.id)?viewTarea(cr):viewHoy()}
  }
  else if(S.unlocked){body=S.view==='stats'?viewStats():S.view==='rev'?viewRev():viewAjustes()}
  app.innerHTML=shell(body);
  window.scrollTo(0,sy);
  tick();
}
function shell(body){
  const si=syncInfo(),d=dObj(S.date),nrev=S.rev&&S.rev.items?S.rev.items.length:0;
  const mid=S.me&&S.view==='hoy'?`<div class="dayc"><div class="who">${avatar(S.me.id,S.me.name)}<div class="d" style="text-align:left;font-size:24px">${esc(S.me.name.toUpperCase())}<small>${att0(S.me.id)?'Ingresó '+hhmm(att0(S.me.id).i):''}</small></div></div></div>`
    :`<div class="dayc"><div class="d">${DIAS[d.getDay()].toUpperCase()} ${d.getDate()} ${MESES[d.getMonth()]}<small id="clock"></small></div></div>`;
  return `<header class="top">
    <div class="brand"><b>SHIVO'S</b><small>COCINA</small></div>
    ${mid}
    <div class="nav">
      <span class="sync ${si.c}"><i></i>${esc(si.t)}</span>
      <button class="navb ${S.view==='hoy'?'on':''}" data-act="nav" data-v="hoy">HOY</button>
      ${S.isOwner?`<button class="navb ${S.view==='rev'?'on':''}" data-act="nav" data-v="rev">REVISIÓN${nrev?` <em class="badge">${nrev}</em>`:''}</button>
      <button class="navb ${S.view==='stats'?'on':''}" data-act="nav" data-v="stats">ESTADÍSTICAS</button>
      <button class="navb ${S.view==='ajustes'?'on':''}" data-act="nav" data-v="ajustes">AJUSTES</button>`:''}
    </div>
  </header>
  <div class="tape"></div>${body}`;
}
function att0(id){const a=S.att[id];if(!a||!a.segs||!a.segs.length)return null;return a.segs[0]}
function attOpen(id){const a=S.att[id];if(!a||!a.segs||!a.segs.length)return null;const l=a.segs[a.segs.length-1];return l.o?null:l}

/* ---------- pantalla: ¿quién sos? ---------- */
function viewWho(){
  const staff=(S.cfg.staff||[]).filter(s=>s.active!==false);
  const busyBy={};for(const r of Object.values(S.runs)){if(isAct(r)&&r.empId)busyBy[r.empId]=r.name}
  return `<div class="who-h"><h1>¿QUIÉN SOS?</h1><p class="note" style="margin-top:8px">Tocá tu nombre y poné tu PIN. Tu ingreso queda marcado con la hora. No vale entrar con el nombre de otro.</p></div>
  <div class="tiles" style="max-width:1000px;margin:0 auto">${staff.map(s=>{const o=attOpen(s.id);return `<button class="tile big" data-act="who" data-e="${esc(s.id)}"><span class="av" style="background:${esc(s.color)}">${esc(initials(s.name))}</span>${esc(s.name)}${busyBy[s.id]?`<small>haciendo: ${esc(busyBy[s.id])}</small>`:o?`<small>en el local desde ${hhmm(o.i)}</small>`:''}</button>`}).join('')}</div>`;
}

/* ---------- pantalla: HOY (con sesión) ---------- */
function greet(){const h=new Date(T()).getHours();return h<12?'Buen día':h<20?'Buenas tardes':'Buenas noches'}
function viewHoy(){
  const all=dayItems(),turnos=(S.cfg.turnos||[]).filter(t=>(S.cfg.tasks||[]).some(x=>x.turno===t.id&&x.active!==false));
  const sel=S.turno==='all'?all:all.filter(i=>i.turno===S.turno);
  const active=sel.filter(i=>isAct(i.run));
  const pend=sel.filter(i=>stOf(i)==='pendiente');
  const done=sel.filter(i=>['hecha','omitida','anulada'].includes(stOf(i)));
  const cnt=id=>{const a=id==='all'?all:all.filter(i=>i.turno===id);return a.filter(i=>stOf(i)==='pendiente'||isAct(i.run)).length};
  const tabs=`<div class="turnos"><button class="tb ${S.turno==='all'?'on':''}" data-act="turno" data-v="all">TODO EL DÍA <em>${cnt('all')}</em></button>`+turnos.map(t=>`<button class="tb ${S.turno===t.id?'on':''}" data-act="turno" data-v="${esc(t.id)}">${esc(t.nombre.toUpperCase())} ${t.hora?`<small>${esc(t.hora)}</small>`:''}<em>${cnt(t.id)}</em></button>`).join('')+`</div>`;
  const wd=dObj(S.date).getDay();
  const bar=`<div class="mebar"><div><b class="nm">${greet()}, ${esc(S.me.name)}.</b><small>${att0(S.me.id)?'Ingresaste a las '+hhmm(att0(S.me.id).i)+' · ':''}hoy es ${DIAS[wd].toLowerCase()}</small></div><span class="sp"></span><button class="mini rec" data-act="rec">RECIBÍ MERCADERÍA</button><button class="mini" data-act="out">TERMINÉ MI TURNO</button></div>`;
  const quick='';
  const sech=(l)=>`<div class="sech"><div class="sec">${l}</div><button class="tiny" data-act="extra">+ otra tarea</button></div>`;
  let main='';
  const mineAct=active.some(i=>i.run&&S.me&&i.run.empId===S.me.id);
  const nxt=(!mineAct&&pend.length)?pend[0]:null;
  const pend2=nxt?pend.slice(1):pend;
  if(nxt)main+=`<div class="next"><div class="nl">SIGUIENTE</div><div class="nn">${esc(nxt.name)}</div><button class="btn big" data-act="start" data-id="${esc(nxt.id)}">ARRANCAR</button></div>`;
  if(active.length)main+=`<div class="sec">EN CURSO</div><div class="grid">${active.map(card).join('')}</div>`;
  if(!pend.length||active.length)main+=sech('LAS DE HOY');else main+=`<div style="display:flex;justify-content:flex-end;margin:4px 0 -4px"><button class="tiny" data-act="extra">+ otra tarea</button></div>`;
  if(pend2.length)main+=`<div class="sec">DESPUÉS</div><div class="grid">${pend2.map(card).join('')}</div>`;
  else if(!active.length&&!nxt)main+=`<div class="empty" style="margin-top:6px"><span class="hv" style="font-size:34px;color:var(--ok)">${all.length?'¡TODO LISTO!':'HOY NO HAY TAREAS'}</span><br>${all.length?'No quedan tareas pendientes'+(S.turno==='all'?'':' en este turno')+'. Si querés seguir, tocá "+ otra tarea".':'No hay nada programado para este día. Si querés aprovechar, tocá "+ otra tarea".'}</div>`;
  if(done.length)main+=`<div class="sec">HECHAS</div><div class="grid">${done.map(card).join('')}</div>`;
  return `<div class="wrap"><main>${bar}${quick}${tabs}${main}<div style="text-align:center;margin-top:26px"><button class="linkb" data-act="swap">Cambiar persona</button></div></main><aside>${sidePanel(all)}</aside></div>`;
}
function card(it){
  const r=it.run,st=stOf(it);
  const meta=`<div class="chips">${it.station?`<span class="chip">${esc(it.station)}</span>`:''}${it.unit?`<span class="chip">${esc(UNITS[it.unit]||it.unit)}</span>`:''}${it.extra?'<span class="chip x">EXTRA</span>':''}</div>`;
  const who=r&&r.empName?`<div class="who">${avatar(r.empId,r.empName)}<span>${esc(r.empName)}</span></div>`:'';
  if(st==='en_curso'||st==='pausada'){
    const mine=S.me&&r.empId===S.me.id;
    return `<div class="card ${st==='en_curso'?'run':'pause'}"><h3>${esc(it.name)}</h3>${who}<div class="est">${st==='pausada'?'EN PAUSA':'EN CURSO'}</div>${mine?`<button class="btn" data-act="open" data-id="${esc(it.id)}">SEGUIR CON ESTA</button>`:`<div class="est">La está haciendo ${esc(r.empName||'otra persona')}.</div>`}</div>`;
  }
  if(st==='hecha'){
    const ms=elapsed(r);
    return `<div class="card done"><div class="who"><span class="ck">✓</span><h3>${esc(it.name)}</h3></div><div class="est">${esc(r.empName||'')}${(()=>{const q=it.unit?r.qty:r.qIn;return q?' · '+num(q)+' '+esc(UNITS[it.unit||r.inUnit]||''):''})()}${(r.edits||[]).length?' · corregida':''}</div>${r.qIn?`<button class="linkb" data-act="qedit" data-id="${esc(it.id)}">Corregir cantidad</button> `:''}<button class="linkb" data-act="tanda" data-id="${esc(baseId(it.id))}">Hacer otra tanda</button></div>`;
  }
  if(st==='anulada')return `<div class="card skip"><h3>${esc(it.name)}</h3><div class="est">Anulada por Ivan</div></div>`;
  if(st==='omitida'){
    return `<div class="card skip"><h3>${esc(it.name)}</h3><div class="est">Omitida · ${esc(r.skipReason||'')} · ${esc(r.empName||'')}</div></div>`;
  }
  return `<div class="card"><h3>${esc(it.name)}</h3>${meta}<button class="btn" data-act="start" data-id="${esc(it.id)}">ARRANCAR</button><button class="linkb" data-act="skip" data-id="${esc(it.id)}">No puedo hacerla</button></div>`;
}
const BURG=[['#C8841A','M12 118h136v12a14 14 0 0 1-14 14H26a14 14 0 0 1-14-14z'],['#5A2E1B','M10 98h140a8 8 0 0 1 0 16H10a8 8 0 0 1 0-16z'],['#F1BB00','M14 84h132l-16 18-18-9-18 9-18-9-18 9-18-9-16 9z'],['#4ADE80','M8 70q14-12 28 0t28 0 28 0 28 0 28 0v12H8z'],['#FFF6D6','M16 58h128v10H16z'],['#C8841A','M12 56C12 24 44 8 80 8s68 16 68 48z']];
const LOGO_S="M454 -1600Q611 -1571 676 -1518Q799 -1402 799 -1244V-1098Q787 -1039 740 -1039H594Q556 -1039 536 -1092Q542 -1174 542 -1232V-1238Q542 -1313 437 -1337Q355 -1318 355 -1261V-1162Q355 -1050 583 -899Q799 -738 799 -502V-368Q799 -99 512 -6L431 0Q202 0 110 -257Q98 -279 92 -327Q92 -337 98 -432L92 -502Q92 -566 273 -566Q355 -551 355 -502V-350Q355 -294 437 -263H466Q548 -263 548 -444Q548 -619 396 -712Q115 -919 115 -1045Q108 -1045 92 -1127Q98 -1167 98 -1191Q98 -1203 92 -1203L98 -1232V-1308Q138 -1462 261 -1547Q362 -1600 454 -1600ZM384 -1413H413Q407 -1423 407 -1436H402Q393 -1436 384 -1419ZM606 -1413V-1407L612 -1366H629Q641 -1366 641 -1378Q633 -1402 612 -1413ZM477 -1390V-1378H495Q495 -1390 483 -1390ZM226 -1378V-1366H232Q244 -1366 244 -1378ZM548 -1372V-1366Q548 -1357 571 -1343Q583 -1343 583 -1355V-1366ZM250 -1326V-1320H261V-1326ZM291 -1326 296 -1285H302L308 -1320L296 -1326ZM594 -1296V-1291H606V-1296ZM623 -1291Q632 -1267 641 -1267L653 -1285L635 -1296ZM203 -1261V-1244H215Q226 -1244 226 -1255ZM694 -1238H699Q711 -1238 711 -1250V-1261H705Q694 -1259 694 -1250ZM629 -1209V-1203H641V-1209ZM238 -1203V-1185H273V-1203ZM180 -1145V-1139H191V-1145ZM302 -1080V-1074H314V-1080ZM285 -1034H296Q296 -1045 285 -1045ZM261 -993V-987H273V-993ZM343 -940V-934H361V-940ZM326 -905V-917Q314 -915 314 -905ZM366 -888V-876H372V-888ZM419 -882V-870H437Q437 -882 425 -882ZM518 -794 548 -771H553V-788Q553 -798 524 -806ZM472 -782V-771H477Q489 -771 489 -782ZM629 -724V-689L641 -695L653 -689V-695Q641 -708 641 -724ZM530 -718V-707Q542 -707 542 -718ZM600 -625V-619H618V-625ZM618 -607V-601H635V-607ZM641 -607V-596H647V-607ZM635 -514V-508H653V-514ZM647 -420Q649 -409 658 -409H676Q676 -418 653 -432ZM273 -345V-327H279V-345ZM250 -292Q251 -280 261 -280V-292ZM215 -286V-269H220V-286ZM664 -274V-257L694 -263V-269ZM320 -263Q321 -251 331 -251H337V-263ZM238 -257V-251H256V-257ZM273 -239Q275 -228 285 -228Q308 -236 308 -245V-251H285Q273 -249 273 -239ZM583 -216Q618 -228 618 -239V-245Q609 -239 583 -239ZM250 -222V-193H256Q256 -210 273 -210V-216ZM320 -199V-193H331V-199ZM448 -164H460V-181Q448 -179 448 -169ZM314 -164V-158Q314 -149 349 -128V-134Q349 -164 320 -175ZM390 -175V-169H402V-175ZM583 -152V-146H594V-152Z ";
function burger(p){const h=Math.round(1600*Math.max(0,Math.min(1,p)));return `<svg class="burger" viewBox="85 -1605 720 1610" width="70" height="156" aria-hidden="true"><defs><clipPath id="sclip"><rect x="0" y="${-h}" width="900" height="${h+5}"/></clipPath></defs><path d="${LOGO_S}" fill="#2a2a2a"/><path d="${LOGO_S}" fill="#F1BB00" clip-path="url(#sclip)"/></svg>`}
function sidePanel(all){
  const tot=all.length,dn=all.filter(i=>stOf(i)==='hecha').length,om=all.filter(i=>stOf(i)==='omitida'||stOf(i)==='anulada').length;
  const pct=tot?dn/((tot-om)||1):0;
  const say=pct>=1?'Todo listo. Ahora a limpiar.':pct>0.66?'Ya casi.':pct>0.33?'Va tomando forma.':pct>0?'Arrancó.':'Todavía nada.';
  return `<div class="panel burgp"><h4>AVANCE DEL DÍA</h4><div class="ring">${burger(pct)}<div><div class="n">${dn}<span class="sl"> / </span>${tot-om}</div><small>tareas hechas${om?` · ${om} omitidas`:''}</small><small class="say">${say}</small></div></div></div>`;
}

/* ---------- pantalla: tarea en curso ---------- */
function viewTarea(r){
  const paused=r.status==='pausada',canFin=!paused;
  const lastP=(r.pLog||[]).slice(-1)[0];
  return `<div class="tarea">
    <div class="thead"><div><div class="lbl">${paused?'EN PAUSA':'EN CURSO'}${r.station?' · '+esc(r.station.toUpperCase()):''}</div><h1>${esc(r.name)}</h1>
      <div class="chips" style="margin-top:8px">${r.qIn?`<span class="chip">cargaste: ${num(r.qIn)} ${esc(UNITS[r.inUnit||r.unit]||'')}</span><button class="chip y" data-act="qedit" data-id="${esc(r.taskId)}" style="cursor:pointer">✎ CAMBIAR CANTIDAD</button>`:''}</div></div>
      <div style="text-align:right">${paused?`<div class="est">PAUSADA${lastP?' · '+esc(lastP.r):''}</div>`:''}</div></div>
    <div class="empty" style="margin:18px 0">${paused?'Tarea en pausa. Tocá SEGUIR para retomar el cronómetro.':'Cuando termines, tocá TERMINAR.'}</div>
    <div class="row" style="margin-top:6px">${paused?`<button class="btn big" data-act="resume" data-id="${esc(r.taskId)}">SEGUIR</button>`:`<button class="btn ghost" data-act="pause" data-id="${esc(r.taskId)}">PAUSAR</button>`}<button class="btn ghost" data-act="recfrom" data-id="${esc(r.taskId)}">LLEGÓ MERCADERÍA</button><button class="btn ok" data-act="finish" data-id="${esc(r.taskId)}" ${canFin?'':'disabled'}>TERMINAR</button></div>
    <button class="linkb" data-act="home" style="align-self:center">Ver el resto de las tareas</button>
  </div>`;
}

/* ---------- tick ---------- */
function tick(){
  const now=T(),c=$('#clock');
  if(c){c.textContent=hhmm(now)}
  document.querySelectorAll('[data-tm]').forEach(el=>{
    const r=S.runs[el.dataset.tm];if(!r)return;const ms=elapsed(r,now),est=(r.est||0)*60000;
    el.textContent=fmtClock(ms);el.classList.toggle('over',est>0&&ms>est&&ms<=est*1.5);el.classList.toggle('late',est>0&&ms>est*1.5);
  });
}
setInterval(tick,1000);

/* ---------- confetti ---------- */
function confetti(){
  const c=document.createElement('canvas');c.className='confetti';c.width=innerWidth;c.height=innerHeight;document.body.appendChild(c);
  const x=c.getContext('2d'),cols=['#F1BB00','#FFF6D6','#FFD54A','#4ADE80','#ffffff'];
  const P=Array.from({length:110},()=>({x:c.width/2+(Math.random()-.5)*160,y:c.height*0.55,vx:(Math.random()-.5)*16,vy:-Math.random()*17-5,s:6+Math.random()*9,r:Math.random()*6,vr:(Math.random()-.5)*.4,c:cols[(Math.random()*cols.length)|0]}));
  let f=0;(function loop(){x.clearRect(0,0,c.width,c.height);P.forEach(p=>{p.vy+=.55;p.x+=p.vx;p.y+=p.vy;p.r+=p.vr;x.save();x.translate(p.x,p.y);x.rotate(p.r);x.fillStyle=p.c;x.fillRect(-p.s/2,-p.s/4,p.s,p.s/2);x.restore()});if(++f<95)requestAnimationFrame(loop);else c.remove()})();
}
/* ---------- modales ---------- */
function openModal(m){S.modal=m;renderModal()}
function closeModal(){S.modal=null;renderModal()}
function padHtml(act,extraCancel){return `<div class="pad">${[1,2,3,4,5,6,7,8,9].map(n=>`<button data-act="${act}" data-v="${n}">${n}</button>`).join('')}<button data-act="mclose" style="font-size:18px">${extraCancel||'VOLVER'}</button><button data-act="${act}" data-v="0">0</button><button data-act="${act}" data-v="x">⌫</button></div>`}
const dotsHtml=(p,bad)=>`<div class="dots ${bad?'shake':''}">${[0,1,2,3].map(i=>`<i class="${i<p.length?'f':''}"></i>`).join('')}</div>`;
function renderModal(){
  const el=$('#modal');const m=S.modal;
  if(!m){el.className='';el.innerHTML='';return}
  el.className='on';setTimeout(hydratePh,0);
  const f={qedit:mQedit,chk:mChk,epin:mEpin,start:mStart,pausa:mPausa,finish:mFinish,result:mResult,skip:mSkip,extra:mExtra,rec:mRec,out:mOut,photo:mPhoto,pin:mPin,tdet:mTdet,tedit:mTedit,sedit:mSedit,pinset:mPinset,iedit:mIedit}[m.type];
  el.innerHTML=f(m);
  const a=el.querySelector('[autofocus]');if(a&&m.focus)a.focus();
}
function mEpin(m){
  const s=staffBy(m.empId)||{name:''};
  const title=m.then==='finish'?'CONFIRMÁ CON TU PIN':'PIN DE '+s.name.toUpperCase();
  return `<div class="sheet" style="width:min(420px,100%)"><h2 style="text-align:center">${esc(title)}</h2>${m.then==='finish'?`<p class="q" style="text-align:center">${esc(s.name)}, esto queda registrado a tu nombre.</p>`:''}${dotsHtml(m.pin,m.bad)}${padHtml('epin')}</div>`;
}
function mStart(m){
  const t=cfgTask(m.id)||{};
  return `<div class="sheet"><h2>${esc(t.name||'')}</h2><p class="q">${esc(t.inLabel||'¿Cuánto vas a procesar?')}</p>
  <div class="row" style="align-items:center"><button class="btn ghost" style="flex:none;width:72px;font-size:34px" data-act="qstep" data-d="-1">−</button><input id="qty" inputmode="decimal" placeholder="0" value="${esc(m.qty)}" style="text-align:center;font-size:30px;font-weight:700" autofocus><button class="btn ghost" style="flex:none;width:72px;font-size:34px" data-act="qstep" data-d="1">+</button></div>
  <p class="note" style="text-align:center">${esc(UNITS[t.inUnit||t.unit]||'')} · se registra con tu nombre y no se puede cambiar después.</p>
  <div class="row"><button class="btn ghost" data-act="mclose">CANCELAR</button><button class="btn" data-act="startok">ARRANCAR</button></div></div>`;
}
function mPausa(m){
  return `<div class="sheet"><h2>PAUSAR</h2><p class="q">¿Por qué?</p><div class="chipsb">${PAUSE_R.map(x=>`<button class="chipb t" data-act="pauseok" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div><button class="btn ghost sm" data-act="mclose">CANCELAR</button></div>`;
}
function photoBlock(m,need){
  return `<div><div class="lbl" style="margin-bottom:8px">${m.type==='rec'?'FOTO DEL REMITO O DE LA MERCADERÍA':'FOTO DEL RESULTADO'}${need?' (OBLIGATORIA)':''}</div>
  ${m.thumb?`<img class="thumb" src="${m.thumb}" alt="">`:''}
  ${m.photoBusy?'<p class="note">Subiendo foto…</p>':''}${m.photoErr?`<p class="note" style="color:var(--bad)">${esc(m.photoErr)}</p>`:''}
  <button class="btn ghost sm" style="margin-top:8px" data-act="cam">${m.photo?'SACAR OTRA':'SACAR FOTO'}</button></div>`;
}
function mFinish(m){
  const r=S.runs[m.id]||{},t=cfgTask(m.id)||{},unit=t.unit;
  return `<div class="sheet"><h2>${esc(r.name||'')}</h2>
  ${unit?`<div><div class="lbl" style="margin-bottom:8px">¿CUÁNTO SALIÓ? (${esc((UNITS[unit]||unit).toUpperCase())})</div><div class="row" style="align-items:center"><button class="btn ghost" style="flex:none;width:72px;font-size:34px" data-act="qstep" data-d="-1">−</button><input id="qty" inputmode="decimal" placeholder="0" value="${esc(m.qty)}" style="text-align:center;font-size:30px;font-weight:700"><button class="btn ghost" style="flex:none;width:72px;font-size:34px" data-act="qstep" data-d="1">+</button></div></div>`:''}
  <div class="row"><button class="btn ghost" data-act="mclose">VOLVER</button><button class="btn ok" data-act="finok">LISTO ✓</button></div></div>`;
}
function mChk(m){
  const t=cfgTask(m.pl.id)||{},qs=t.confirms||[];
  return `<div class="sheet"><h2>ANTES DE CERRAR</h2><p class="q">Confirmá cada punto. Queda registrado a tu nombre.</p>
  <div class="chkl">${qs.map((q,i)=>`<button class="chkb ${m.ok[i]?'on':''}" data-act="chkt" data-i="${i}"><span class="bx">${m.ok[i]?'✓':''}</span><span>${esc(q)}</span></button>`).join('')}</div>
  <div class="row"><button class="btn ghost" data-act="mclose">VOLVER</button><button class="btn ok" data-act="chkok" ${qs.every((_,i)=>m.ok[i])?'':'disabled'}>SÍ, LISTO</button></div></div>`;
}
function mQedit(m){
  const r=S.runs[m.id]||{},t=cfgTask(m.id)||{};
  return `<div class="sheet"><h2>CAMBIAR CANTIDAD</h2><p class="q">${esc(r.name||'')}</p>
  <p class="note">Antes: <b>${num(r.qIn||0)} ${esc(UNITS[r.inUnit||t.inUnit||t.unit]||'')}</b>. El cambio queda registrado con tu nombre y la hora, y Ivan lo ve.</p>
  <div class="row" style="align-items:center"><button class="btn ghost" style="flex:none;width:72px;font-size:34px" data-act="qstep" data-d="-1">−</button><input id="qty" inputmode="decimal" placeholder="0" value="${esc(m.qty)}" style="text-align:center;font-size:30px;font-weight:700"><button class="btn ghost" style="flex:none;width:72px;font-size:34px" data-act="qstep" data-d="1">+</button></div>
  <textarea id="qnote" rows="2" placeholder="¿Querés anotar algo? (opcional)" style="width:100%;font-size:18px">${esc(m.note||'')}</textarea>
  <div class="row"><button class="btn ghost" data-act="mclose">CANCELAR</button><button class="btn" data-act="qeditok">GUARDAR</button></div></div>`;
}
function mResult(m){
  const r=S.runs[m.id]||{},real=elapsed(r)/60000,perc=r.perceived;
  let pill='',cls='pill';
  if(perc!=null&&real>0){const d=(perc-real)/real;if(Math.abs(d)<=0.15){pill='Justo: tu cálculo fue muy cerca';cls+=' ok'}else if(d<0){pill=`Te pareció menos: tardaste ${fmtDur(real-perc)} más de lo que creías`;cls+=' warn'}else{pill=`Te pareció más: tardaste ${fmtDur(perc-real)} menos de lo que creías`;cls+=' ok'}}
  let vs='';if(r.est){const d=(real-r.est)/r.est;vs=`Estimado ${r.est} min · `+(Math.abs(d)<0.05?'clavado':Math.round(Math.abs(d)*100)+'% '+(d>0?'más lento':'más rápido'))}
  const nx=m.nextId?cfgTask(m.nextId):null;
  const pick=a=>a[(String(m.id).length+Math.round(real))%a.length];
  const quip=!r.est?'Anotado.':real<r.est*0.9?pick(['Más rápido que lo estimado. Sospechoso, pero lindo.','Volando. Que alguien le avise al reloj.']):real>r.est*1.1?pick(['Tardaste más. Pasa en las mejores familias.','Un poquito lenta. El tomate no se cortó solo.']):pick(['Clavado. Casi da miedo.','Justo en el estimado. Aburrido y perfecto.']);
  setTimeout(()=>confetti(),60);
  return `<div class="sheet"><div class="res"><div class="lbl">${esc(r.name||'')}</div><div class="big">${fmtDur(real)}</div><div class="quip">${esc(quip)}</div>${pill?`<div><span class="${cls}">${esc(pill)}</span></div>`:''}<p class="est">${esc(vs)}</p><p class="note">Registrado a nombre de ${esc(r.empName||'')}. No se puede deshacer.</p></div>
  <button class="btn" data-act="mclose">${nx?'LISTO · VER LA SIGUIENTE':'LISTO'}</button></div>`;
}
function mSkip(m){
  const r=S.runs[m.id],t=cfgTask(m.id);
  return `<div class="sheet"><h2>NO PUEDO HACERLA</h2><p class="q">${esc(t?t.name:'')}</p><p class="note">Queda registrado a tu nombre y Ivan lo revisa.</p><div class="chipsb">${SKIP_R.map(x=>`<button class="chipb t" data-act="skipok" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</div><button class="btn ghost sm" data-act="mclose">CANCELAR</button></div>`;
}
function mExtra(m){
  const wd=dObj(S.date).getDay();
  const others=(S.cfg.tasks||[]).filter(t=>t.active!==false&&!(t.days||[]).includes(wd)&&!S.runs[t.id]);
  const dl=t=>DORDER.filter(d=>(t.days||[]).includes(d)).map(d=>DL[d]).join(' ')||'—';
  return `<div class="sheet"><h2>OTRA TAREA</h2><p class="q">Una tarea que hoy no estaba programada (por ejemplo, de otro día). Queda registrada como extra.</p>
  ${others.length?`<div class="tiles" style="grid-template-columns:repeat(auto-fill,minmax(230px,1fr))">${others.map(t=>`<button class="tile" data-act="extrapick" data-id="${esc(t.id)}" style="min-height:90px;font-size:16px;text-align:center">${esc(t.name)}<small>${esc(((S.cfg.turnos||[]).find(x=>x.id===t.turno)||{}).nombre||'')} · se hace: ${dl(t)}</small></button>`).join('')}</div>`:'<p class="note">No hay otras tareas para sumar hoy.</p>'}
  <button class="btn ghost sm" data-act="mclose">CANCELAR</button></div>`;
}
/* Resumen con veredicto al irse: armado pero apagado hasta definir cómo debe funcionar. */
const SHOW_SUMMARY=false;
function turnoStats(){
  const me=S.me.id;
  const done=Object.values(S.runs).filter(r=>r.empId===me&&r.status==='hecha'&&r.rev!=='anulada');
  const omit=Object.values(S.runs).filter(r=>r.empId===me&&r.status==='omitida');
  const recs=Object.values(S.recs).filter(r=>r.empId===me&&r.rev!=='anulada');
  const real=done.reduce((s,r)=>s+elapsed(r)/60000,0),est=done.reduce((s,r)=>s+(r.est||0),0);
  const pend=dayItems().filter(i=>stOf(i)==='pendiente').length;
  return {done,omit,recs,real,est,pend};
}
function verdict(s){
  const pick=l=>l[(Math.round(s.real)+s.done.length)%l.length];
  const R=fmtDur(s.real),E=fmtDur(s.est);
  if(!s.done.length)return {c:'neu',t:'Hoy no cerraste ninguna tarea',x:'Quedó registrada tu presencia y nada más. Si hubo un motivo, que lo sepa Ivan.'};
  const k=s.est>0?s.real/s.est:1;
  if(s.est<=0)return {c:'neu',t:'Turno registrado',x:'Hiciste '+s.done.length+' tarea'+(s.done.length>1?'s':'')+'. Sin tiempos de referencia no hay veredicto.'};
  if(k<=0.9)return {c:'ok',t:'¡Muy bien!',x:pick(['Hiciste '+R+' de trabajo contra '+E+' estimados. Volaste. Si es real, tenés ascenso; si no, igual gracias.','Más rápido que lo estimado ('+R+' vs '+E+'). Ivan se acuerda de estas cosas.'])};
  if(k<=1.15)return {c:'ok',t:'Cumpliste',x:pick(['Justo en los tiempos ('+R+' vs '+E+'). Aburrido y perfecto. Mañana lo mismo.','Dentro de lo esperado ('+R+' vs '+E+'). Sin aplausos, pero sin reproches.'])};
  if(k<=1.4)return {c:'warn',t:'Estuviste un poco lento',x:pick(['Tardaste '+R+' para algo estimado en '+E+'. Pasa, pero se nota. Mañana más rápido.','Se te hizo largo: '+R+' contra '+E+'. El tomate no se corta con la mirada.'])};
  return {c:'bad',t:'Estuviste lento. Muy lento.',x:pick(['Tardaste '+R+' para un trabajo de '+E+'. Ivan va a mirar este número y no se va a reír.','Esto fue una tortuga con cuchillo: '+R+' contra '+E+'. Mañana sin excusas.'])};
}
function mOut(m){
  const st=m.step||'waste';
  if(st==='waste')return `<div class="sheet"><h2>ANTES DE IRTE</h2><p class="q">¿Tuviste que tirar algo hoy? ¿Algún desperdicio?</p><div class="row"><button class="btn ghost" data-act="outyes">SÍ, TIRÉ ALGO</button><button class="btn" data-act="outno">NO, NADA</button></div><button class="linkb" data-act="mclose">Todavía no me voy</button></div>`;
  if(st==='txt')return `<div class="sheet"><h2>¿QUÉ TIRASTE?</h2><p class="q">Escribí lo que quieras: qué fue, cuánto, por qué. Queda registrado a tu nombre.</p><textarea id="waste" rows="4" placeholder="Ej: 2 kg de tomate pasado, venía blando de la verdulería" style="width:100%;font-size:20px">${esc(m.txt||'')}</textarea>${m.err?`<p class="note" style="color:var(--bad)">${esc(m.err)}</p>`:''}<div class="row"><button class="btn ghost" data-act="outback">VOLVER</button><button class="btn" data-act="outtxt">GUARDAR Y SEGUIR</button></div></div>`;
  if(!SHOW_SUMMARY)return `<div class="sheet"><h2>TERMINÁS TU TURNO</h2><p class="q">Se marca tu egreso a las ${hhmm(T())}. Para volver a entrar tenés que poner tu PIN otra vez.</p><div class="row"><button class="btn ghost" data-act="mclose">TODAVÍA NO</button><button class="btn" data-act="outok">SÍ, ME VOY</button></div></div>`;
  const s=turnoStats(),v=verdict(s),a0=att0(S.me.id);
  const rows=s.done.map(r=>`<div class="sumrow"><span class="ck">✓</span><b>${esc(r.name)}</b><small>${fmtDur(elapsed(r)/60000)}${r.est?' · est. '+r.est+' min':''}</small></div>`).join('')
    +s.omit.map(r=>`<div class="sumrow no"><span class="ck">✗</span><b>${esc(r.name)}</b><small>omitida · ${esc(r.skipReason||'')}</small></div>`).join('')
    +(s.recs.length?`<div class="sumrow"><span class="ck">✓</span><b>Recepciones de mercadería</b><small>${s.recs.length}</small></div>`:'');
  return `<div class="sheet"><h2>TU TURNO, ${esc(S.me.name.toUpperCase())}</h2><p class="note">${a0?hhmm(a0.i)+' → '+hhmm(T())+' · ':''}${s.done.length} tarea${s.done.length===1?'':'s'} hecha${s.done.length===1?'':'s'}${s.pend?' · quedan '+s.pend+' sin hacer en el día':''}</p>
  <div class="sumlist">${rows||'<p class="note">Sin tareas registradas.</p>'}</div>
  <div class="verdict ${v.c}"><div class="vt">${esc(v.t)}</div><p>${esc(v.x)}</p></div>
  <p class="q" style="margin-top:6px">Se marca tu egreso a las ${hhmm(T())}. Para volver a entrar tenés que poner tu PIN otra vez.</p>
  <div class="row"><button class="btn ghost" data-act="mclose">TODAVÍA NO</button><button class="btn" data-act="outok">SÍ, ME VOY</button></div></div>`;
}
function mPhoto(m){return `<div class="sheet wide"><img data-ph="${esc(m.id)}" alt="" style="width:100%;border-radius:14px"><button class="btn" data-act="mclose">CERRAR</button></div>`}
function mPin(m){
  return `<div class="sheet" style="width:min(420px,100%)"><h2 style="text-align:center">PIN DE IVAN</h2>${dotsHtml(m.pin,m.bad)}${padHtml('pin')}</div>`;
}
function mPinset(m){
  const s=m.emp?staffBy(m.emp):null;
  return `<div class="sheet" style="width:min(420px,100%)"><h2 style="text-align:center">${s?'PIN DE '+esc(s.name.toUpperCase()):'NUEVO PIN DE IVAN'}</h2><p class="q" style="text-align:center">4 números</p>${dotsHtml(m.pin)}${padHtml('pinn')}</div>`;
}

/* ---------- recepción de mercadería ---------- */
function mRec(m){
  const items=S.cfg.items||[],provs=S.cfg.proveedores||[];
  const back=m.step!=='item'?`<button class="linkb" data-act="recback">‹ Volver un paso</button>`:'';
  let b='';
  if(m.step==='item'){
    b=`<p class="q">¿Qué llegó?</p><div class="tiles">${items.map(i=>`<button class="tile" data-act="recitem" data-id="${esc(i.id)}" style="min-height:96px">${esc(i.name)}<small>${esc(UNITS[i.unit]||i.unit)}</small></button>`).join('')}</div>`;
  }else if(m.step==='qty'){
    b=`<p class="q">${esc(m.item.name)}: ¿cuánto recibiste? (${esc(UNITS[m.item.unit]||m.item.unit)})</p>
    <div class="row" style="align-items:center"><button class="btn ghost" style="flex:none;width:72px;font-size:34px" data-act="qstep" data-d="-1">−</button><input id="qty" inputmode="decimal" placeholder="0" value="${esc(m.qty)}" style="text-align:center;font-size:30px;font-weight:700" autofocus><button class="btn ghost" style="flex:none;width:72px;font-size:34px" data-act="qstep" data-d="1">+</button></div>
    <button class="btn" data-act="recnext">SEGUIR</button>`;
  }else if(m.step==='prov'){
    b=`<p class="q">¿Quién lo trajo?</p><div class="chipsb">${provs.map(p=>`<button class="chipb t ${m.prov===p?'on':''}" data-act="recprov" data-v="${esc(p)}">${esc(p)}</button>`).join('')}</div>`;
  }else if(m.step==='foto'){
    b=photoBlock(m,!!S.as)+`<button class="btn" data-act="recnext" ${(S.as&&!m.photo)||m.photoBusy?'disabled':''}>SEGUIR</button>`;
  }else{
    b=`<div class="res"><div class="big" style="font-size:54px">${num(parseFloat(String(m.qty).replace(',','.')))} ${esc(UNITS[m.item.unit]||m.item.unit)}</div><div class="lbl">${esc(m.item.name.toUpperCase())} · ${esc((m.prov||'').toUpperCase())}</div>${m.thumb?`<img class="thumb" style="margin:0 auto" src="${m.thumb}" alt="">`:''}<p class="note">Se guarda a nombre de ${esc(S.me.name)}. No se puede modificar después.</p></div><button class="btn ok" data-act="recsave">GUARDAR RECEPCIÓN</button>`;
  }
  return `<div class="sheet"><h2>RECIBÍ MERCADERÍA</h2>${b}<div class="row">${back?'':''}<button class="btn ghost sm" data-act="mclose">CANCELAR</button></div>${back}</div>`;
}

/* ---------- fotos (evidencia) ---------- */
const phCache={};
function hydratePh(){document.querySelectorAll('img[data-ph]').forEach(async im=>{if(im.dataset.done)return;im.dataset.done='1';const id=im.dataset.ph;try{if(!phCache[id])phCache[id]=FB.photo(id);const d=await phCache[id];if(d)im.src=d;else im.alt='foto no encontrada'}catch(e){im.alt='sin permiso para ver la foto'}})}
function loadImg(file){return new Promise((res,rej)=>{const u=URL.createObjectURL(file);const im=new Image();im.onload=()=>{URL.revokeObjectURL(u);res(im)};im.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('img'))};im.src=u})}
async function shrink(file,max,q){
  const im=await loadImg(file);const k=Math.min(1,max/Math.max(im.width,im.height));
  const c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);
  const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',q));
  const tc=document.createElement('canvas');const tk=Math.min(1,240/Math.max(c.width,c.height));tc.width=Math.round(c.width*tk);tc.height=Math.round(c.height*tk);tc.getContext('2d').drawImage(c,0,0,tc.width,tc.height);
  return {blob,thumb:tc.toDataURL('image/jpeg',0.6)};
}
document.addEventListener('change',async ev=>{
  if(ev.target.id!=='cam')return;const inp=ev.target,file=inp.files&&inp.files[0];inp.value='';
  const m=S.modal;if(!file||!m)return;
  if(!S.as){m.photoErr='Las fotos no están disponibles en esta pantalla.';renderModal();return}
  const age=Date.now()-(file.lastModified||Date.now());
  if(file.lastModified&&(age>10*60e3||age<-2*60e3)){m.photoErr='Esa foto no es de recién. Sacá una nueva con la cámara.';m.photo='';m.thumb='';renderModal();return}
  m.photoBusy=true;m.photoErr='';renderModal();
  try{
    const {blob,thumb}=await shrink(file,900,0.55);
    const r=await S.as.upload(blob,{type:'image/jpeg'});
    if(S.modal===m){m.photo=r.id;m.thumb=thumb;m.photoBusy=false;renderModal()}
  }catch(e){if(S.modal===m){m.photoBusy=false;m.photoErr='No se pudo subir la foto ('+((e&&e.code)||'error')+'). Probá de nuevo.';renderModal()}}
});

/* ---------- acciones ---------- */
async function sha(t){
  const enc=new TextEncoder();
  const k=await crypto.subtle.importKey('raw',enc.encode('shivos:'+t),'PBKDF2',false,['deriveBits']);
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode('shivos-tareas-v1'),iterations:150000,hash:'SHA-256'},k,256);
  return [...new Uint8Array(bits)].map(x=>x.toString(16).padStart(2,'0')).join('');
}
let cfgChain=Promise.resolve();
function saveCfg(patch,msg){
  S.cfg=Object.assign({},S.cfg,patch);render();
  cfgChain=cfgChain.then(()=>S.db.doc('config/main').update(patch)).then(()=>{if(msg)toast(msg)}).catch(e=>toast('No se pudo guardar: '+(e&&e.code||'error')));
}
function putAtt(id,segs){put('att',id,{segs})}
function afterLogin(s){
  S.me={id:s.id,name:s.name};
  const a=S.att[s.id],segs=(a&&a.segs)?a.segs.map(x=>Object.assign({},x)):[];
  const last=segs[segs.length-1];
  if(!last||last.o){segs.push({i:T(),o:null});putAtt(s.id,segs);toast('Ingreso registrado a las '+hhmm(T()))}
  logEv('login');
  const mine=Object.values(S.runs).find(r=>r.empId===s.id&&isAct(r));S.cur=mine?mine.taskId:null;
  S.turno='all';armSess();render();
}
function doLogout(){
  const a=S.att[S.me.id],segs=(a&&a.segs)?a.segs.map(x=>Object.assign({},x)):[];
  const last=segs[segs.length-1];if(last&&!last.o){last.o=T();putAtt(S.me.id,segs)}
  logEv('logout');toast('Egreso registrado a las '+hhmm(T())+'. ¡Gracias, '+S.me.name+'!');S.me=null;S.cur=null;render();
}
function baseRun(id,t){
  return{taskId:id,name:id===t.id?t.name:t.name+' · tanda '+id.split('~')[1],turno:t.turno,est:t.est||0,unit:t.unit||'',inUnit:t.inUnit||t.unit||'',station:t.station||'',extra:false};
}
function startFlow(id){
  const t=cfgTask(id);if(!t)return;
  if(myActive()){toast('Primero terminá lo que tenés en curso.');S.cur=myActive().taskId;render();return}
  if(t.inLabel)openModal({type:'start',id,qty:'',focus:true});else startRun(id,null);
}
function startRun(id,qIn){
  const t=cfgTask(id);if(!t||!S.me)return;
  const now=T();
  const rec=Object.assign(baseRun(id,t),{extra:!(t.days||[]).includes(dObj(S.date).getDay()),status:'en_curso',empId:S.me.id,empName:S.me.name,startedAt:now,endedAt:null,pausedMs:0,pauseAt:null,pLog:[],steps:t.steps||[],stepAt:[],qIn:qIn||null,perceived:null,qty:null,tags:[],flags:[],photoOut:'',skipReason:'',rev:''},stamp());
  patchRun(id,rec);S.cur=id;logEv('start',{task:id,qIn:qIn||0});
}
function nextAfter(id){const a=dayItems().filter(i=>stOf(i)==='pendiente'&&i.id!==id&&!i.extra);return a[0]?a[0].id:null}
function computeFlags(r,t,qty,photo,endAt){
  const f=[];
  if(r.qIn>0&&qty>0&&t.yMax){const ratio=qty*(t.outKg||1)/r.qIn;if(ratio<(t.yMin||0))f.push('rend_bajo');if(ratio>t.yMax)f.push('rend_alto')}
  const qq=t.unit?qty:r.qIn;
  if(t.max&&qq>t.max)f.push('cant_alta');
  if(t.minQty&&qq>=0&&qq<t.minQty)f.push('cant_baja');
  if(t.est>0&&endAt&&r.startedAt){const el=(endAt-r.startedAt-(r.pausedMs||0))/60000;if(el<t.est/3)f.push('cierre_rapido')}
  let prev=r.startedAt;for(const x of (r.stepAt||[])){if(x-prev<6000){f.push('pasos_rapidos');break}prev=x}
  if(S.clk!=='srv')f.push('reloj_local');
  return f;
}
function endFlow(pl){
  const t=cfgTask(pl.id)||{};
  if((t.confirms||[]).length){openModal({type:'chk',pl,ok:[]});return}
  closeModal();doFinish(pl);
}
function doFinish(p){
  const r=S.runs[p.id];if(!r)return;const t=cfgTask(p.id)||{};
  const flags=[...new Set([...computeFlags(r,t,p.qty,p.photo,p.openedAt),...(r.flags||[]).filter(f=>f==='editada')])];
  patchRun(p.id,Object.assign({status:'hecha',endedAt:p.openedAt,pauseAt:null,perceived:p.perceived,qty:isNaN(p.qty)?null:p.qty,tags:p.tags,photoOut:p.photo||'',flags,fin:T()},p.checks&&p.checks.length?{checks:p.checks.map(q=>({q,at:T()}))}:{}));
  logEv('finish',{task:p.id,q:isNaN(p.qty)?0:p.qty});
  const nxt=nextAfter(p.id);S.cur=null;
  render();
}
function saveRec(m){
  const it=m.item,qty=parseFloat(String(m.qty).replace(',','.'));
  const flags=[];if(it.max&&qty>it.max)flags.push('cant_alta');if(S.as&&!m.photo)flags.push('sin_foto');if(S.clk!=='srv')flags.push('reloj_local');
  const id='r'+T().toString(36)+Math.random().toString(36).slice(2,5);
  put('recs',id,Object.assign({id,empId:S.me.id,empName:S.me.name,item:it.id,itemName:it.name,unit:it.unit,qty,prov:m.prov||'',photo:m.photo||'',at:T(),flags,rev:''},stamp()));
  logEv('recep',{item:it.id,q:qty});
  toast('Recepción guardada: '+num(qty)+' '+(UNITS[it.unit]||'')+' de '+it.name);
}

/* ---------- click handler ---------- */
document.addEventListener('click',async ev=>{
  const b=ev.target.closest('[data-act]');if(!b)return;if(!S.cfg&&!/^g(login|logout|create)$/.test(b.dataset.act))return;
  const a=b.dataset.act,d=b.dataset,m=S.modal;
  if(S.me)armSess();
  switch(a){
    case 'nav':{
      if(d.v==='hoy'){S.view='hoy';render();break}
      if(S.unlocked){S.view=d.v;if(d.v==='stats')loadStats();else if(d.v==='rev')loadRev();else render();break}
      break}
    case 'turno':S.turno=d.v;render();break;
    case 'who':{
      const s=staffBy(d.e);if(!s)break;
      if(!s.pinHash){toast('Todavía no tenés PIN. Pedíselo a Ivan.');break}
      openModal({type:'epin',empId:s.id,pin:'',then:'login'});break}
    case 'epin':{
      if(d.v==='x')m.pin=m.pin.slice(0,-1);else if(m.pin.length<4)m.pin+=d.v;m.bad=false;renderModal();
      if(m.pin.length===4){
        const s=staffBy(m.empId),f=S.fails[m.empId]||{n:0,until:0};
        if(T()<f.until){toast('Demasiados intentos. Esperá unos segundos.');m.pin='';renderModal();break}
        const h=await sha('emp:'+m.empId+':'+m.pin);
        if(s&&s.pinHash&&h===s.pinHash){
          S.fails[m.empId]={n:0,until:0};const then=m.then,pl=m.payload;closeModal();
          if(then==='login')afterLogin(s);else if(then==='finish')doFinish(pl);
        }else{f.n++;if(f.n>=3){f.until=T()+30000;f.n=0}S.fails[m.empId]=f;logEv('pin_fail',{who:m.empId});m.pin='';m.bad=true;renderModal()}
      }
      break}
    case 'swap':S.me=null;S.cur=null;render();break;
    case 'out':{if(myActive()){toast('Tenés una tarea en curso. Terminala antes de irte.');S.cur=myActive().taskId;render();break}openModal({type:'out',step:'waste'});break}
    case 'outyes':m.step='txt';renderModal();break;
    case 'outno':m.step='sum';renderModal();break;
    case 'outback':m.step='waste';renderModal();break;
    case 'outtxt':{const tx=($('#waste').value||'').trim();m.txt=tx;if(!tx){m.err='Escribí qué tiraste (o volvé y tocá NO).';renderModal();break}
      const id='m'+T().toString(36)+Math.random().toString(36).slice(2,5);
      put('mermas',id,Object.assign({id,empId:S.me.id,empName:S.me.name,txt:tx,at:T(),rev:''},stamp()));logEv('merma',{id});
      toast('Desperdicio registrado');m.step='sum';m.err='';renderModal();break}
    case 'outok':closeModal();doLogout();break;
    case 'home':S.cur=null;render();break;
    case 'open':S.cur=d.id;render();break;
    case 'start':startFlow(d.id);break;
    case 'startok':{
      const q=parseFloat(String(m.qty).replace(',','.'));if(!(q>0)){toast('Poné cuánto vas a procesar');break}
      const id=m.id;closeModal();startRun(id,q);break}
    case 'startnext':{const id=d.id;closeModal();startFlow(id);break}
    case 'tanda':{let n=2;while(S.runs[d.id+'~'+n])n++;startFlow(d.id+'~'+n);break}
    case 'step':{
      const r=S.runs[S.cur];if(!r||r.status!=='en_curso')break;const sa=r.stepAt||[];if(+d.i!==sa.length)break;
      patchRun(S.cur,{stepAt:[...sa,T()]});break}
    case 'pause':openModal({type:'pausa',id:d.id});break;
    case 'pauseok':{const id=m.id,r=S.runs[id];closeModal();doPause(id,d.v);break}
    case 'resume':{
      const r=S.runs[d.id];if(!r)break;const now=T();const pl=(r.pLog||[]).map(x=>Object.assign({},x));if(pl.length&&!pl[pl.length-1].b)pl[pl.length-1].b=now;
      patchRun(d.id,{status:'en_curso',pausedMs:(r.pausedMs||0)+(now-(r.pauseAt||now)),pauseAt:null,pLog:pl});break}
    case 'finish':{const r=S.runs[d.id];if(!r)break;const t=cfgTask(d.id)||{};
      const pl={id:d.id,openedAt:T(),perceived:null,qty:NaN,tags:[],photo:''};
      if(t.unit){openModal({type:'finish',id:d.id,openedAt:pl.openedAt,perceived:null,qty:'',tags:[],photo:'',thumb:'',photoBusy:false,photoErr:''});break}
      endFlow(pl);break}
    case 'pset':m.perceived=+d.v;renderModal();break;
    case 'pstep':{const cur=m.perceived==null?10:m.perceived;m.perceived=Math.max(1,cur+(+d.d));renderModal();break}
    case 'qstep':{
      let unit='';if(m.type==='rec')unit=m.item.unit;else{const t=cfgTask(m.id)||{};unit=(m.type==='start'||m.type==='qedit')?(t.inUnit||t.unit):t.unit}
      const st=STEP[unit]||1;const cur=parseFloat(String(m.qty).replace(',','.'))||0;m.qty=String(Math.max(0,Math.round((cur+(+d.d)*st)*100)/100));renderModal();break}
    case 'tag':{const i=m.tags.indexOf(d.v);i>=0?m.tags.splice(i,1):m.tags.push(d.v);renderModal();break}
    case 'cam':{S.camCtx=m.type;$('#cam').click();break}
    case 'finok':{
      const t=cfgTask(m.id)||{};const q=parseFloat(String(m.qty).replace(',','.'));
      if(t.unit&&!(q>0)){toast('Poné cuánto salió');break}
      if(t.photo==='out'&&S.as&&!m.photo){toast('Falta la foto del resultado');break}
      const pl={id:m.id,openedAt:m.openedAt,perceived:null,qty:q,tags:[],photo:''};
      endFlow(pl);break}
    case 'chkt':{const i=+d.i;m.ok[i]=!m.ok[i];renderModal();break}
    case 'chkok':{const t=cfgTask(m.pl.id)||{},qs=t.confirms||[];if(!qs.every((_,i)=>m.ok[i]))break;const pl=Object.assign({},m.pl,{checks:qs});closeModal();doFinish(pl);break}
    case 'qedit':{const r=S.runs[d.id];if(!r)break;openModal({type:'qedit',id:d.id,qty:String(r.qIn||''),note:''});break}
    case 'qeditok':{const r=S.runs[m.id];if(!r)break;const q=parseFloat(String($('#qty').value).replace(',','.'));if(!(q>0)){toast('Poné la cantidad');break}
      const cur=r.qIn||0;if(q===cur){closeModal();break}
      const note=($('#qnote').value||'').trim();const id=m.id;closeModal();
      const edits=[...(r.edits||[]),{at:T(),by:S.me.id,byName:S.me.name,from:cur,to:q,note}];
      const flags=[...new Set([...(r.flags||[]),'editada'])];
      patchRun(id,{qIn:q,qInOrig:r.qInOrig==null?cur:r.qInOrig,edits,flags,rev:r.rev||''});logEv('qedit',{task:id,from:cur,to:q});toast('Cantidad cambiada');break}
    case 'skip':openModal({type:'skip',id:d.id});break;
    case 'skipok':{const t=cfgTask(m.id);const id=m.id;closeModal();patchRun(id,Object.assign(baseRun(id,t),{status:'omitida',skipReason:d.v,empId:S.me.id,empName:S.me.name,flags:['omitida'],rev:''},stamp()));logEv('skip',{task:id,why:d.v});break}
    case 'extra':openModal({type:'extra'});break;
    case 'extrapick':{const id=d.id;closeModal();startFlow(id);break}
    case 'rec':openModal({type:'rec',step:'item',item:null,qty:'',prov:'',photo:'',thumb:'',photoBusy:false,photoErr:'',ctx:null});break;
    case 'recfrom':{const r=S.runs[d.id];if(r&&r.status==='en_curso')doPause(d.id,'Recepción de mercadería');openModal({type:'rec',step:'item',item:null,qty:'',prov:'',photo:'',thumb:'',photoBusy:false,photoErr:'',ctx:d.id});break}
    case 'recitem':{m.item=(S.cfg.items||[]).find(x=>x.id===d.id);m.step='qty';m.focus=true;renderModal();break}
    case 'recprov':m.prov=d.v;m.step='foto';if(!S.as)m.step='ok';renderModal();break;
    case 'recnext':{
      if(m.step==='qty'){const q=parseFloat(String(m.qty).replace(',','.'));if(!(q>0)){toast('Poné cuánto recibiste');break}m.step=(S.cfg.proveedores||[]).length?'prov':(S.as?'foto':'ok')}
      else if(m.step==='foto')m.step='ok';
      renderModal();break}
    case 'recback':{m.step={qty:'item',prov:'qty',foto:'prov',ok:S.as?'foto':'prov'}[m.step]||'item';renderModal();break}
    case 'recsave':{saveRec(m);closeModal();break}
    case 'ph':openModal({type:'photo',id:d.id});break;
    case 'mclose':closeModal();break;
    case 'pinn':{
      if(d.v==='x')m.pin=m.pin.slice(0,-1);else if(m.pin.length<4)m.pin+=d.v;renderModal();
      if(m.pin.length===4){
        if(m.emp){const h=await sha('emp:'+m.emp+':'+m.pin);const e=m.emp;closeModal();saveCfg({staff:S.cfg.staff.map(x=>x.id===e?Object.assign({},x,{pinHash:h}):x)},'PIN guardado')}
      }
      break}
    default:adminAct(a,d,b);
  }
});
function doPause(id,why){
  const r=S.runs[id];if(!r||r.status!=='en_curso')return;const now=T();
  patchRun(id,{status:'pausada',pauseAt:now,pLog:[...(r.pLog||[]),{a:now,r:why}]});
}
document.addEventListener('input',ev=>{
  const m=S.modal;if(!m)return;
  if(ev.target.id==='qty')m.qty=ev.target.value;
});

/* ---------- bloqueo de sesión ---------- */
let lockT=null,sessT=null;
function armLock(){}
function armSess(){clearTimeout(sessT);if(!S.me)return;const ms=myActive()?20*60e3:5*60e3;sessT=setTimeout(()=>{if(S.me){S.me=null;S.cur=null;if(S.modal&&S.modal.type!=='pin')S.modal=null;renderModal();render()}},ms)}
document.addEventListener('pointerdown',()=>{if(S.unlocked)armLock();if(S.me)armSess();wake()},{passive:true});

/* ---------- pantalla encendida ---------- */
let wl=null;
async function wake(){if(lsGet('sv_wake','1')!=='1'||wl||document.visibilityState!=='visible')return;try{if(navigator.wakeLock){wl=await navigator.wakeLock.request('screen');wl.addEventListener('release',()=>{wl=null})}}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){wake();calib();rollover()}});

/* ---------- estadísticas ---------- */
async function loadStats(){
  S.stats={loading:true};render();
  try{
    const from=S.range>=9999?'2000-01-01':addDays(opDate(),-S.range);
    const snap=await S.db.collection('days').where('date','>=',from).limit(1000).get();
    const runs=[],days=[],atts=[],recs=[];
    snap.docs.forEach(ds=>{const d=ds.data();if(!d||!d.date)return;days.push(d.date);
      for(const [id,r] of Object.entries(d.runs||{}))runs.push(Object.assign({},r,{date:d.date,taskId:r.taskId||id}));
      for(const [e,a] of Object.entries(d.att||{}))atts.push({date:d.date,emp:e,segs:(a&&a.segs)||[]});
      for(const [id,r] of Object.entries(d.recs||{}))recs.push(Object.assign({},r,{date:d.date,id:r.id||id}));
    });
    S.stats={runs,days,atts,recs};
  }catch(e){S.stats={err:e&&e.code||'error'}}
  render();
}
const rkey=r=>String(r.taskId).startsWith('x')?'n:'+r.name:baseId(r.taskId);
const rmin=r=>elapsed(r)/60000;
function yieldOf(r){const t=(S.cfg.tasks||[]).find(x=>x.id===baseId(r.taskId));if(!t||!t.yMax||!(r.qIn>0)||!(r.qty>0))return null;return r.qty*(t.outKg||1)/r.qIn}
const nameOf=id=>(staffBy(id)||{}).name||id;
function compute(){
  const st=S.stats,runs=st.runs;
  const done=runs.filter(r=>r.status==='hecha'&&r.endedAt&&rmin(r)>=0.2&&r.rev!=='anulada');
  const by={},emp={},wd=[0,1,2,3,4,5,6].map(()=>({days:new Set(),done:0,min:0,planned:0,schedDone:0}));
  for(const r of done){
    const k=rkey(r);const o=by[k]||(by[k]={key:k,name:r.name,runs:[],turno:r.turno});o.runs.push(r);
    const e=r.empName||'?';(emp[e]||(emp[e]={name:e,id:r.empId,runs:[]})).runs.push(r);
  }
  const tasks=Object.values(by).map(o=>{
    const m=o.runs.map(rmin),cfgT=(S.cfg.tasks||[]).find(t=>t.id===o.key);
    const est=cfgT?cfgT.est:(o.runs[o.runs.length-1].est||0);
    const withP=o.runs.filter(r=>r.perceived!=null);
    const withQ=o.runs.filter(r=>r.qty>0);
    const ys=o.runs.map(yieldOf).filter(x=>x!=null);
    const sorted=[...o.runs].sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:(a.startedAt-b.startedAt));
    return{key:o.key,name:o.name,n:m.length,avg:mean(m),med:median(m),best:Math.min(...m),worst:Math.max(...m),est,dev:est?median(m)/est-1:null,
      perc:withP.length?mean(withP.map(r=>r.perceived)):null,
      bias:withP.length?withP.reduce((a,r)=>a+r.perceived,0)/withP.reduce((a,r)=>a+rmin(r),0)-1:null,
      rate:withQ.length?withQ.reduce((a,r)=>a+rmin(r),0)/withQ.reduce((a,r)=>a+r.qty,0):null,unit:(o.runs[0].unit||''),
      yld:ys.length?mean(ys):null,
      spark:sorted.slice(-14).map(rmin),runs:sorted,cfg:!!cfgT}
  });
  const dayset=[...new Set(st.days)];
  for(const ds of dayset){const w=dObj(ds).getDay();const sched=(S.cfg.tasks||[]).filter(t=>t.active!==false&&(t.days||[]).includes(w));wd[w].days.add(ds);wd[w].planned+=sched.length;
    wd[w].schedDone+=sched.filter(t=>runs.some(r=>r.date===ds&&baseId(r.taskId)===t.id&&r.status==='hecha'&&r.rev!=='anulada')).length}
  for(const r of done){const w=dObj(r.date).getDay();wd[w].done++;wd[w].min+=rmin(r)}
  const planned=wd.reduce((a,x)=>a+x.planned,0),sd=wd.reduce((a,x)=>a+x.schedDone,0);
  const totMin=done.reduce((a,r)=>a+rmin(r),0);
  const withEst=done.filter(r=>r.est>0);
  const pace=withEst.length?withEst.reduce((a,r)=>a+rmin(r),0)/withEst.reduce((a,r)=>a+r.est,0)-1:null;
  const wp=done.filter(r=>r.perceived!=null);
  const bias=wp.length?wp.reduce((a,r)=>a+r.perceived,0)/wp.reduce((a,r)=>a+rmin(r),0)-1:null;
  const emps=Object.values(emp).map(o=>{const we=o.runs.filter(r=>r.est>0),wp2=o.runs.filter(r=>r.perceived!=null);
    return{name:o.name,id:o.id,n:o.runs.length,min:o.runs.reduce((a,r)=>a+rmin(r),0),pace:we.length?we.reduce((a,r)=>a+rmin(r),0)/we.reduce((a,r)=>a+r.est,0)-1:null,bias:wp2.length?wp2.reduce((a,r)=>a+r.perceived,0)/wp2.reduce((a,r)=>a+rmin(r),0)-1:null,
      tags:o.runs.reduce((a,r)=>a+(r.tags||[]).length,0),flags:o.runs.reduce((a,r)=>a+((r.flags||[]).length?1:0),0)}});
  const tagc={};runs.forEach(r=>(r.tags||[]).forEach(t=>{tagc[t]=(tagc[t]||0)+1}));
  const skipped={};runs.filter(r=>r.status==='omitida').forEach(r=>{const k=r.name+' · '+(r.skipReason||'');skipped[k]=(skipped[k]||0)+1});
  return{done,tasks,emps,wd,planned,sd,totMin,pace,bias,tagc,skipped,ndays:dayset.length};
}
function spark(v){if(v.length<2)return '';const w=88,h=26,mx=Math.max(...v),mn=Math.min(...v),p=v.map((x,i)=>[i*(w/(v.length-1)),h-3-(mx===mn?h/2:(x-mn)/(mx-mn)*(h-6))]);return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><polyline fill="none" stroke="#F1BB00" stroke-width="2.4" stroke-linejoin="round" points="${p.map(q=>q[0].toFixed(1)+','+q[1].toFixed(1)).join(' ')}"/></svg>`}
const STABS=[['tareas','TAREAS'],['equipo','EQUIPO'],['rend','RENDIMIENTO'],['recep','RECEPCIÓN'],['asist','ASISTENCIA'],['semana','SEMANA'],['incid','INCIDENCIAS']];
function viewStats(){
  const st=S.stats;
  const head=`<div class="toolbar">${[[7,'7 DÍAS'],[30,'30 DÍAS'],[90,'90 DÍAS'],[9999,'TODO']].map(([v,l])=>`<button class="mini ${S.range===v?'on':''}" data-act="range" data-v="${v}">${l}</button>`).join('')}<span class="sp"></span><button class="mini" data-act="csv">EXPORTAR CSV</button></div><div class="toolbar">${STABS.map(([v,l])=>`<button class="mini ${S.statsTab===v?'on':''}" data-act="stab" data-v="${v}">${l}</button>`).join('')}</div>`;
  if(!st||st.loading)return `<main style="padding-bottom:40px">${head}<div class="empty">Calculando…</div></main>`;
  if(st.err)return `<main>${head}<div class="empty">No pude leer los datos (${esc(st.err)}).</div></main>`;
  if(!st.runs.length&&!st.recs.length&&!st.atts.length)return `<main>${head}<div class="empty">Todavía no hay nada registrado en este período.<br>Apenas el equipo empiece a usar la tablet, acá aparece todo.</div></main>`;
  const c=compute(),pc=c.planned?c.sd/c.planned:null;
  const kp=`<div class="kpis"><div class="kpi"><b>${c.done.length}</b><small>tareas hechas en ${c.ndays} días</small></div><div class="kpi"><b>${pc==null?'–':Math.round(pc*100)+'%'}</b><small>cumplimiento de lo programado</small></div><div class="kpi"><b>${fmtDur(c.totMin)}</b><small>tiempo trabajado en tareas</small></div><div class="kpi"><b>${fmtPct(c.pace)}</b><small>vs. lo estimado (+ = más lento)</small></div><div class="kpi"><b>${fmtPct(c.bias)}</b><small>lo que creen vs. lo real (− = subestiman)</small></div></div>`;
  let body='';
  const tb=S.statsTab;
  if(tb==='tareas')body=tablaTareas(c);
  else if(tb==='equipo')body=tablaEquipo(c);
  else if(tb==='rend')body=vistaRend(c);
  else if(tb==='recep')body=vistaRecep();
  else if(tb==='asist')body=vistaAsist();
  else if(tb==='semana')body=vistaSemana(c);
  else body=vistaIncid(c);
  return `<main style="padding-bottom:50px">${head}${kp}${body}</main>`;
}
function th(k,l){return `<th data-act="sort" data-k="${k}">${l}${S.sort.k===k?(S.sort.d>0?' ▲':' ▼'):''}</th>`}
function tablaTareas(c){
  const {k,d}=S.sort;const rows=[...c.tasks].sort((a,b)=>{const x=a[k],y=b[k];if(typeof x==='string')return d*x.localeCompare(y);return d*((x==null?-1e9:x)-(y==null?-1e9:y))});
  const cl=v=>v==null?'':v>0.15?'neg':v<-0.15?'pos':'neu';
  return `<div class="tblw"><table><thead><tr>${th('name','TAREA')}${th('n','VECES')}${th('avg','PROM.')}${th('med','MEDIANA')}${th('best','MEJOR')}${th('worst','PEOR')}${th('est','ESTIMADO')}${th('dev','DESVÍO')}${th('rate','MIN POR UNIDAD')}${th('yld','REND.')}<th>TENDENCIA</th></tr></thead><tbody>${rows.map(t=>`<tr data-act="tdet" data-k="${esc(t.key)}"><td class="nm">${esc(t.name)}</td><td>${t.n}</td><td>${fmtDur(t.avg)}</td><td>${fmtDur(t.med)}</td><td>${fmtDur(t.best)}</td><td>${fmtDur(t.worst)}</td><td>${t.est?t.est+' min':'–'}</td><td class="${cl(t.dev)}">${fmtPct(t.dev)}</td><td>${t.rate==null?'–':num(t.rate)+' / '+esc(t.unit)}</td><td>${t.yld==null?'–':Math.round(t.yld*100)+'%'}</td><td>${spark(t.spark)}</td></tr>`).join('')}</tbody></table></div><p class="note" style="margin-top:10px">Tocá una tarea para ver el detalle. DESVÍO compara la mediana con el estimado. REND.: lo que salió sobre lo que entró. Las tareas anuladas en Revisión no cuentan.</p>`;
}
function tablaEquipo(c){
  const rows=[...c.emps].sort((a,b)=>b.n-a.n);
  return `<div class="tblw"><table><thead><tr><th>PERSONA</th><th>TAREAS</th><th>TIEMPO</th><th>RITMO VS ESTIMADO</th><th>INCIDENCIAS</th><th>CON ALERTAS</th></tr></thead><tbody>${rows.map(e=>`<tr><td class="nm"><span style="display:inline-flex;gap:10px;align-items:center">${avatar(e.id,e.name)}${esc(e.name)}</span></td><td>${e.n}</td><td>${fmtDur(e.min)}</td><td>${fmtPct(e.pace)}</td><td>${e.tags}</td><td class="${e.flags?'neu':''}">${e.flags}</td></tr>`).join('')}</tbody></table></div><p class="note" style="margin-top:10px">RITMO: tiempo real contra lo estimado en las mismas tareas (− = más rápido). CON ALERTAS: tareas con algún control marcado (rendimiento raro, sin foto, pasos muy rápidos).</p>`;
}
function vistaRend(c){
  const ts=c.tasks.filter(t=>t.yld!=null);
  if(!ts.length)return `<div class="empty">Todavía no hay tareas con cantidad de entrada y de salida.</div>`;
  const emps=[...new Set(c.done.map(r=>r.empName).filter(Boolean))];
  const rows=ts.map(t=>{const per=emps.map(e=>{const ys=t.runs.filter(r=>r.empName===e).map(yieldOf).filter(x=>x!=null);return ys.length?{v:mean(ys),n:ys.length}:null});return{t,per}});
  return `<div class="tblw"><table><thead><tr><th>TAREA</th><th>PROMEDIO</th>${emps.map(e=>`<th>${esc(e.toUpperCase())}</th>`).join('')}</tr></thead><tbody>${rows.map(({t,per})=>{const md=median(per.filter(Boolean).map(p=>p.v));return `<tr><td class="nm">${esc(t.name)}</td><td>${Math.round(t.yld*100)}%</td>${per.map(p=>p?`<td class="${md!=null&&per.filter(Boolean).length>=3&&Math.abs(p.v-md)>0.08?'neg':''}">${Math.round(p.v*100)}% <small style="color:var(--mut)">(${p.n})</small></td>`:'<td>–</td>').join('')}</tr>`}).join('')}</tbody></table></div><p class="note" style="margin-top:10px">Rendimiento = lo que salió ÷ lo que entró, por persona. En rojo, quien se aleja más de 8 puntos de la mediana del equipo en esa tarea (hace falta que haya al menos 3 personas): o trabaja distinto (merma mayor o menor) o los números no cierran. Se ve mejor con varias semanas de datos; entre paréntesis, cuántas veces.</p>`;
}
function vistaRecep(){
  const rc=[...S.stats.recs].sort((a,b)=>(b.at||0)-(a.at||0));
  if(!rc.length)return `<div class="empty">Todavía no hay recepciones registradas.</div>`;
  const tot={};rc.filter(r=>r.rev!=='anulada').forEach(r=>{const k=r.itemName+'|'+r.unit;const o=tot[k]||(tot[k]={n:r.itemName,u:r.unit,q:0,c:0});o.q+=r.qty||0;o.c++});
  return `<div class="tblw" style="margin-bottom:14px"><table><thead><tr><th>MERCADERÍA</th><th>TOTAL RECIBIDO</th><th>VECES</th></tr></thead><tbody>${Object.values(tot).sort((a,b)=>b.c-a.c).map(o=>`<tr><td class="nm">${esc(o.n)}</td><td>${num(o.q)} ${esc(UNITS[o.u]||o.u)}</td><td>${o.c}</td></tr>`).join('')}</tbody></table></div>
  <div class="tblw"><table><thead><tr><th>FECHA</th><th>HORA</th><th>PERSONA</th><th>MERCADERÍA</th><th>CANTIDAD</th><th>PROVEEDOR</th><th>ALERTAS</th></tr></thead><tbody>${rc.slice(0,80).map(r=>`<tr class="${r.rev==='anulada'?'dim':''}"><td>${esc(r.date)}</td><td>${r.at?hhmm(r.at):''}</td><td>${esc(r.empName||'')}</td><td class="nm">${esc(r.itemName)}</td><td>${num(r.qty||0)} ${esc(UNITS[r.unit]||r.unit)}</td><td>${esc(r.prov||'')}</td><td style="white-space:normal;text-align:left">${(r.flags||[]).map(f=>`<span class="flag">${esc(FLAGS[f]||f)}</span>`).join('')}${r.rev==='anulada'?'<span class="flag">Anulada</span>':''}</td></tr>`).join('')}</tbody></table></div><p class="note" style="margin-top:10px">Para cruzar con Fudo: compará estos totales con las cargas de stock del mismo período.</p>`;
}
function segMs(segs){return segs.reduce((a,s)=>a+(s.o?s.o-s.i:0),0)}
function vistaAsist(){
  const at=S.stats.atts.filter(a=>a.segs.length);
  if(!at.length)return `<div class="empty">Todavía no hay ingresos marcados.</div>`;
  const byE={};at.forEach(a=>{const o=byE[a.emp]||(byE[a.emp]={ms:0,days:0,open:0});o.ms+=segMs(a.segs);o.days++;o.open+=a.segs.filter(s=>!s.o).length});
  const emps=Object.keys(byE);
  const dates=[...new Set(at.map(a=>a.date))].sort().reverse().slice(0,40);
  const cell=(d,e)=>{const a=at.find(x=>x.date===d&&x.emp===e);if(!a)return '–';return a.segs.map(s=>hhmm(s.i)+'–'+(s.o?hhmm(s.o):'<span class="neg">sin egreso</span>')).join('<br>')+'<br><small style="color:var(--mut)">'+fmtDur(segMs(a.segs)/60000)+'</small>'};
  return `<div class="tblw" style="margin-bottom:14px"><table><thead><tr><th>PERSONA</th><th>DÍAS</th><th>HORAS TOTALES</th><th>PROMEDIO POR DÍA</th><th>SIN EGRESO</th></tr></thead><tbody>${emps.map(e=>`<tr><td class="nm">${esc(nameOf(e))}</td><td>${byE[e].days}</td><td>${fmtDur(byE[e].ms/60000)}</td><td>${fmtDur(byE[e].ms/60000/byE[e].days)}</td><td class="${byE[e].open?'neg':''}">${byE[e].open}</td></tr>`).join('')}</tbody></table></div>
  <div class="tblw"><table><thead><tr><th>DÍA</th>${emps.map(e=>`<th>${esc(nameOf(e).toUpperCase())}</th>`).join('')}</tr></thead><tbody>${dates.map(d=>`<tr><td>${esc(d)} · ${DIAS[dObj(d).getDay()].slice(0,3)}</td>${emps.map(e=>`<td style="white-space:normal">${cell(d,e)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="note" style="margin-top:10px">Ingreso: cuando la persona pone su PIN. Egreso: cuando toca "Terminé mi turno". Si alguien se va sin marcar, queda "sin egreso".</p>`;
}
function vistaSemana(c){
  const mx=Math.max(1,...c.wd.map(x=>x.done));
  return `<div class="panel"><h4>TAREAS HECHAS POR DÍA DE LA SEMANA</h4><div class="bars">${DORDER.map(i=>{const x=c.wd[i];const pc=x.planned?Math.round(x.schedDone/x.planned*100):null;return `<div class="bar"><span>${DIAS[i]}</span><div><i style="width:${x.done/mx*100}%"></i></div><span>${x.done} · ${fmtDur(x.min)}${pc==null?'':' · '+pc+'%'}</span></div>`}).join('')}</div><p class="note" style="margin-top:12px">El % es cumplimiento de lo programado ese día de la semana.</p></div>`;
}
function vistaIncid(c){
  const tg=Object.entries(c.tagc).sort((a,b)=>b[1]-a[1]),mx=Math.max(1,...tg.map(x=>x[1]));
  const sk=Object.entries(c.skipped).sort((a,b)=>b[1]-a[1]);
  const pz={};S.stats.runs.forEach(r=>(r.pLog||[]).forEach(p=>{pz[p.r]=(pz[p.r]||0)+1}));
  const pzl=Object.entries(pz).sort((a,b)=>b[1]-a[1]);
  const bars=(arr)=>{const m=Math.max(1,...arr.map(x=>x[1]));return `<div class="bars">${arr.map(([t,n])=>`<div class="bar"><span>${esc(t)}</span><div><i style="width:${n/m*100}%"></i></div><span>${n} veces</span></div>`).join('')}</div>`};
  return `<div class="panel"><h4>QUÉ PASÓ MÁS SEGUIDO</h4>${tg.length?bars(tg):'<p class="note">Sin incidencias marcadas.</p>'}</div>
  <div class="panel"><h4>MOTIVOS DE PAUSA</h4>${pzl.length?bars(pzl):'<p class="note">Sin pausas.</p>'}</div>
  <div class="panel"><h4>TAREAS OMITIDAS (Y POR QUÉ)</h4>${sk.length?bars(sk):'<p class="note">Ninguna omitida.</p>'}</div>`;
}
function mTdet(m){
  const c=compute(),t=c.tasks.find(x=>x.key===m.key);if(!t)return `<div class="sheet"><p>Sin datos.</p><button class="btn" data-act="mclose">CERRAR</button></div>`;
  const last=t.runs.slice(-20),mx=Math.max(...last.map(rmin),t.est||0)*1.1||1,W=640,H=130,bw=W/last.length;
  const bars=last.map((r,i)=>{const h=rmin(r)/mx*H;return `<rect x="${i*bw+3}" y="${H-h}" width="${bw-6}" height="${h}" rx="3" fill="#F1BB00"/>`}).join('');
  const el=t.est?`<line x1="0" x2="${W}" y1="${H-t.est/mx*H}" y2="${H-t.est/mx*H}" stroke="#fff" stroke-dasharray="6 5" stroke-width="2"/>`:'';
  const byE={};t.runs.forEach(r=>{(byE[r.empName||'?']||(byE[r.empName||'?']=[])).push(rmin(r))});
  return `<div class="sheet wide"><h2>${esc(t.name)}</h2>
  <div class="kpis" style="margin:0"><div class="kpi"><b>${t.n}</b><small>veces</small></div><div class="kpi"><b>${fmtDur(t.med)}</b><small>mediana</small></div><div class="kpi"><b>${fmtDur(t.best)}</b><small>mejor</small></div><div class="kpi"><b>${fmtDur(t.worst)}</b><small>peor</small></div><div class="kpi"><b>${t.est?t.est+' min':'–'}</b><small>estimado actual</small></div></div>
  <div><div class="lbl" style="margin-bottom:6px">ÚLTIMAS ${last.length} VECES (línea blanca = estimado)</div><svg viewBox="0 0 ${W} ${H}" width="100%" style="max-height:150px">${bars}${el}</svg></div>
  <div class="tblw"><table><thead><tr><th>PERSONA</th><th>VECES</th><th>PROMEDIO</th><th>MEJOR</th></tr></thead><tbody>${Object.entries(byE).map(([n,v])=>`<tr><td class="nm">${esc(n)}</td><td>${v.length}</td><td>${fmtDur(mean(v))}</td><td>${fmtDur(Math.min(...v))}</td></tr>`).join('')}</tbody></table></div>
  <div class="tblw"><table><thead><tr><th>FECHA</th><th>PERSONA</th><th>REAL</th><th>ENTRÓ</th><th>SALIÓ</th><th>REND.</th><th>PASOS</th></tr></thead><tbody>${[...t.runs].reverse().slice(0,15).map(r=>{const y=yieldOf(r);const sa=r.stepAt||[];return `<tr><td>${esc(r.date)}</td><td>${esc(r.empName||'')}</td><td>${fmtDur(rmin(r))}</td><td>${r.qIn?num(r.qIn):'–'}</td><td>${r.qty?num(r.qty):'–'}</td><td>${y==null?'–':Math.round(y*100)+'%'}</td><td style="white-space:normal;text-align:left;font-size:12.5px">${sa.map((x,i)=>fmtClock(x-(i?sa[i-1]:r.startedAt))).join(' · ')}</td></tr>`}).join('')}</tbody></table></div>
  <div class="row">${t.cfg?`<button class="btn ghost sm" data-act="useMed" data-k="${esc(t.key)}">USAR ${Math.round(t.med)} MIN COMO ESTIMADO</button>`:''}<button class="btn" data-act="mclose">CERRAR</button></div></div>`;
}
function q2(v){v=v==null?'':String(v);return /["\n;]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}
function csvOut(rows){return '﻿'+rows.map(r=>r.map(q2).join(';')).join('\n')}
const cm=v=>v==null||v===''?'':String(v).replace('.',',');
function csvText(){
  const rows=[['fecha','dia','turno','tarea','persona','estado','inicio','fin','min_reales','min_estimados','cant_entrada','cant_salida','unidad','rendimiento','min_por_unidad','pausas','incidencias','alertas','revision','foto']];
  const f=t=>t?hhmm(t):'';
  [...S.stats.runs].sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:(a.startedAt||0)-(b.startedAt||0)).forEach(r=>{
    const mi=r.status==='hecha'?rmin(r):'';const y=yieldOf(r);
    rows.push([r.date,DIAS[dObj(r.date).getDay()],r.turno,r.name,r.empName,r.status,f(r.startedAt),f(r.endedAt),mi===''?'':cm(mi.toFixed(2)),r.est||'',cm(r.qIn),cm(r.qty),r.unit,y==null?'':cm(y.toFixed(3)),(mi!==''&&r.qty>0)?cm((mi/r.qty).toFixed(2)):'',(r.pLog||[]).map(p=>p.r).join(' | '),(r.tags||[]).join(' | '),(r.flags||[]).join(' | '),r.rev||'',r.photoOut||'']);
  });
  return csvOut(rows);
}
function csvRecs(){
  const rows=[['fecha','hora','persona','mercaderia','cantidad','unidad','proveedor','alertas','revision','foto']];
  [...S.stats.recs].sort((a,b)=>(a.at||0)-(b.at||0)).forEach(r=>rows.push([r.date,r.at?hhmm(r.at):'',r.empName,r.itemName,cm(r.qty),r.unit,r.prov,(r.flags||[]).join(' | '),r.rev||'',r.photo||'']));
  return csvOut(rows);
}
function csvAtt(){
  const rows=[['fecha','persona','ingreso','egreso','horas']];
  S.stats.atts.slice().sort((a,b)=>a.date<b.date?-1:1).forEach(a=>a.segs.forEach(s=>rows.push([a.date,nameOf(a.emp),hhmm(s.i),s.o?hhmm(s.o):'',s.o?cm(((s.o-s.i)/3600e3).toFixed(2)):''])));
  return csvOut(rows);
}

/* ---------- revisión (Ivan) ---------- */
async function loadRev(silent){
  if(!silent){S.rev={loading:true,items:[]};render()}
  try{
    const from=addDays(opDate(),-14);
    const snap=await S.db.collection('days').where('date','>=',from).limit(100).get();
    const runs=[],recs=[],mermas=[];
    snap.docs.forEach(ds=>{const d=ds.data();if(!d||!d.date)return;
      for(const [id,r] of Object.entries(d.mermas||{}))mermas.push(Object.assign({},r,{date:d.date,id:r.id||id}));
      for(const [id,r] of Object.entries(d.runs||{}))runs.push(Object.assign({},r,{date:d.date,id,taskId:r.taskId||id}));
      for(const [id,r] of Object.entries(d.recs||{}))recs.push(Object.assign({},r,{date:d.date,id:r.id||id}));
    });
    const meds={};runs.filter(r=>r.status==='hecha'&&r.endedAt&&r.rev!=='anulada').forEach(r=>{(meds[rkey(r)]||(meds[rkey(r)]=[])).push(rmin(r))});
    const items=[];
    runs.forEach(r=>{
      if(r.rev)return;if(r.status!=='hecha'&&r.status!=='omitida')return;
      const fl=[...(r.flags||[])];
      if(r.status==='hecha'){const a=meds[rkey(r)];if(a&&a.length>=4){const md=median(a),x=rmin(r);if(x<md*0.4)fl.push('muy_rapida');else if(x>md*2.5)fl.push('muy_lenta')}}
      if(fl.length)items.push({grp:'runs',date:r.date,id:r.id,r,fl,at:r.endedAt||r.startedAt||0});
    });
    recs.forEach(r=>{if(r.rev)return;if((r.flags||[]).length)items.push({grp:'recs',date:r.date,id:r.id,r,fl:r.flags,at:r.at||0})});
    items.sort((a,b)=>b.at-a.at);
    const pool=runs.filter(r=>r.status==='hecha'&&!r.rev&&!(r.flags||[]).length);
    const random=pool.sort(()=>Math.random()-0.5).slice(0,4).map(r=>({grp:'runs',date:r.date,id:r.id,r,fl:[],at:r.endedAt||0}));
    mermas.sort((x,y)=>(y.at||0)-(x.at||0));S.rev={items,random,mermas};
  }catch(e){S.rev={err:e&&e.code||'error',items:[]}}
  render();
}
function revCard(it){
  const r=it.r,isRun=it.grp==='runs',y=isRun?yieldOf(r):null;
  const photos=[r.photoOut,r.photo].filter(Boolean).map(p=>`<img class="rvimg" data-ph="${esc(p)}" data-act="ph" data-id="${esc(p)}" alt="">`).join('');
  const detail=isRun?(r.status==='omitida'?`Omitida: ${esc(r.skipReason||'')}`:`${fmtDur(rmin(r))} (estimado ${r.est||'–'} min) · entró ${r.qIn?num(r.qIn):'–'} · salió ${r.qty?num(r.qty):'–'} ${esc(UNITS[r.unit]||'')}${y!=null?' · rendimiento '+Math.round(y*100)+'%':''}`):`${num(r.qty||0)} ${esc(UNITS[r.unit]||r.unit)} · ${esc(r.prov||'')}`;
  return `<div class="panel rv"><div class="rvh"><div><b>${esc(isRun?r.name:r.itemName)}</b><small>${esc(it.date)} · ${esc(r.empName||'')}${isRun?(r.startedAt?' · '+hhmm(r.startedAt):''):(r.at?' · '+hhmm(r.at):'')}</small></div><div class="rvb"><button class="mini" data-act="rv" data-v="ok" data-k="${it.grp}" data-d="${esc(it.date)}" data-id="${esc(it.id)}">APROBAR</button><button class="mini bad" data-act="rv" data-v="anulada" data-k="${it.grp}" data-d="${esc(it.date)}" data-id="${esc(it.id)}">ANULAR</button></div></div>
  <p class="note" style="margin:6px 0">${detail}${isRun?(r.edits||[]).map(e=>`<br>✎ ${esc(e.byName||'')} cambió ${num(e.from)} → ${num(e.to)} a las ${hhmm(e.at)}${e.note?': '+esc(e.note):''}`).join(''):''}</p>${it.fl.map(f=>`<span class="flag">${esc(FLAGS[f]||f)}</span>`).join('')}${photos?`<div class="rvimgs">${photos}</div>`:''}</div>`;
}
function viewRev(){
  const v=S.rev;
  if(!v||v.loading)return `<main><div class="empty">Cargando…</div></main>`;
  if(v.err)return `<main><div class="empty">No pude leer los datos (${esc(v.err)}).</div></main>`;
  const mm=(v.mermas||[]).length?`<div class="sec">DESPERDICIO REPORTADO · ÚLTIMOS 14 DÍAS</div>${v.mermas.map(x=>`<div class="panel rv"><b>${esc(x.empName||'')}</b> · ${esc(x.date)} ${x.at?hhmm(x.at):''}<p class="note" style="margin-top:6px;font-size:17px;color:var(--ink)">${esc(x.txt||'')}</p></div>`).join('')}`:'';
  return `<main style="padding-bottom:50px">${mm}<div class="sec">PARA REVISAR · ÚLTIMOS 14 DÍAS</div>${v.items.length?v.items.map(revCard).join(''):'<div class="empty">No hay nada marcado para revisar. Todo cerró bien.</div>'}
  ${v.random&&v.random.length?`<div class="sec">CONTROL AL AZAR</div><p class="note" style="margin-bottom:10px">Tareas que no dispararon ninguna alerta. Fijate si lo que cargaron (cantidades y tiempos) tiene sentido.</p>${v.random.map(revCard).join('')}`:''}</main>`;
}

/* ---------- ajustes ---------- */
function viewAjustes(){
  const tabs=`<div class="toolbar">${[['tareas','TAREAS'],['equipo','EQUIPO'],['recepcion','RECEPCIÓN'],['general','GENERAL']].map(([v,l])=>`<button class="mini ${S.adminTab===v?'on':''}" data-act="atab" data-v="${v}">${l}</button>`).join('')}</div>`;
  let b='';
  if(S.adminTab==='tareas'){
    const ts=[...(S.cfg.tasks||[])].sort((a,z)=>turnoIdx(a.turno)-turnoIdx(z.turno)||(a.order||0)-(z.order||0));
    b=`<div class="toolbar"><button class="mini on" data-act="tnew">+ NUEVA TAREA</button></div><div class="tblw">${ts.map(t=>`<div class="listrow"><div class="g"><b style="${t.active===false?'opacity:.4':''}">${esc(t.name)}</b><small>${esc(((S.cfg.turnos||[]).find(x=>x.id===t.turno)||{}).nombre||'')} · ${t.est||0} min${t.unit?' · sale en '+esc(UNITS[t.unit]||t.unit):''}${t.inLabel?' · pide cantidad al arrancar':''}${(t.steps||[]).length?' · '+t.steps.length+' pasos':''}${t.photo==='out'?' · foto':''} · ${DORDER.filter(d=>(t.days||[]).includes(d)).map(d=>DL[d]).join(' ')||'sin días'}</small></div><button class="tog ${t.active===false?'':'on'}" data-act="tact" data-id="${esc(t.id)}" aria-label="Activa"></button><button class="mini" data-act="tedit" data-id="${esc(t.id)}">EDITAR</button></div>`).join('')}</div>`;
  }else if(S.adminTab==='equipo'){
    b=`<div class="toolbar"><button class="mini on" data-act="snew">+ SUMAR PERSONA</button></div><div class="tblw">${(S.cfg.staff||[]).map(s=>`<div class="listrow"><span class="av" style="background:${esc(s.color)}">${esc(initials(s.name))}</span><div class="g"><b style="${s.active===false?'opacity:.4':''}">${esc(s.name)}</b><small>${s.pinHash?'PIN personal cargado':'<span class="neg">sin PIN: no puede entrar</span>'}</small></div><button class="mini" data-act="spin" data-id="${esc(s.id)}">${s.pinHash?'CAMBIAR PIN':'PONER PIN'}</button><button class="tog ${s.active===false?'':'on'}" data-act="sact" data-id="${esc(s.id)}" aria-label="Activo"></button><button class="mini" data-act="sedit" data-id="${esc(s.id)}">EDITAR</button></div>`).join('')}</div>`;
  }else if(S.adminTab==='recepcion'){
    b=`<div class="panel"><h4>MERCADERÍA QUE SE PUEDE RECIBIR</h4><div class="toolbar"><button class="mini on" data-act="inew">+ NUEVO ÍTEM</button></div><div class="tblw">${(S.cfg.items||[]).map(i=>`<div class="listrow"><div class="g"><b>${esc(i.name)}</b><small>${esc(UNITS[i.unit]||i.unit)}${i.max?' · alerta si pasa de '+num(i.max):''}</small></div><button class="mini" data-act="iedit" data-id="${esc(i.id)}">EDITAR</button></div>`).join('')}</div></div>
    <div class="panel"><h4>PROVEEDORES (UNO POR LÍNEA)</h4><textarea id="f_provs" rows="6" style="width:100%">${esc((S.cfg.proveedores||[]).join('\n'))}</textarea><div style="margin-top:12px;max-width:260px"><button class="btn sm" data-act="saveprovs">GUARDAR PROVEEDORES</button></div></div>`;
  }else{
    b=`<div class="panel"><h4>TURNOS</h4><div class="frm">${(S.cfg.turnos||[]).map((t,i)=>`<label>Nombre<input data-tn="${i}" value="${esc(t.nombre)}"></label><label>Horario (texto)<input data-th="${i}" value="${esc(t.hora||'')}"></label>`).join('')}</div><div style="margin-top:12px;max-width:260px"><button class="btn sm" data-act="saveturnos">GUARDAR TURNOS</button></div></div>
    <div class="panel"><h4>ESTA TABLET</h4><div class="listrow" style="padding-inline:0"><div class="g"><b>Pantalla siempre prendida</b><small>Para que no se apague mientras cocinan</small></div><button class="tog ${lsGet('sv_wake','1')==='1'?'on':''}" data-act="wake" aria-label="Pantalla prendida"></button></div><p class="note" style="margin-top:10px">Hora: ${S.clk==='srv'?'verificada con el servidor':'<b class="neg">NO verificada: se usa el reloj de la tablet</b>'}${Math.abs(skewS())>60?' · el reloj de la tablet está corrido '+skewS()+' s':''}.</p></div>
    <div class="panel"><h4>CUENTAS DE GOOGLE CON ACCESO</h4><p class="note" style="margin-bottom:10px">Las tablets entran con una de estas cuentas. Los empleados se identifican con su PIN personal; no necesitan cuenta propia.</p><div class="tblw">${((S.localDoc&&S.localDoc.staff)||[]).map(e=>`<div class="listrow"><div class="g"><b>${esc(e)}</b><small>${e===OWNER?'dueño (puede ver y cambiar todo)':'tablet / equipo'}</small></div>${e===OWNER?'':`<button class="mini bad" data-act="delacc" data-e="${esc(e)}">QUITAR</button>`}</div>`).join('')}</div><div class="row" style="margin-top:12px;max-width:520px"><input id="f_acc" type="email" placeholder="mail de la cuenta de la tablet" style="flex:2"><button class="mini on" data-act="addacc" style="flex:1">SUMAR</button></div><p class="note" style="margin-top:10px">Estás con: ${esc(S.email)} · <button class="linkb" data-act="glogout">cerrar sesión</button></p></div>`;
  }
  return `<main style="padding-bottom:50px">${tabs}${b}</main>`;
}
function mTedit(m){
  const t=m.t;
  const pc=v=>v?Math.round(v*100):'';
  return `<div class="sheet wide"><h2>${m.isNew?'NUEVA TAREA':'EDITAR TAREA'}</h2>
  <div class="frm"><label style="grid-column:1/-1">Nombre<input id="f_name" value="${esc(t.name)}"></label>
  <label>Turno<select id="f_turno">${(S.cfg.turnos||[]).map(x=>`<option value="${esc(x.id)}" ${x.id===t.turno?'selected':''}>${esc(x.nombre)}</option>`).join('')}</select></label>
  <label>Estación<input id="f_station" value="${esc(t.station||'')}" placeholder="Cocina, Línea, Salón…"></label>
  <label>Estimado (minutos)<input id="f_est" inputmode="numeric" value="${esc(t.est||'')}"></label>
  <label>Lo que sale se mide en…<select id="f_unit"><option value="">Nada</option>${Object.entries(UNITS).map(([k,v])=>`<option value="${k}" ${k===t.unit?'selected':''}>${v}</option>`).join('')}</select></label>
  <label>Orden<input id="f_order" inputmode="numeric" value="${esc(t.order||'')}"></label>
  <label style="grid-column:1/-1">Preguntas al terminar (una por línea; hay que confirmar cada una para cerrar la tarea)<textarea id="f_conf" rows="2" placeholder="Ej: ¿Rotulaste las mamaderas?">${esc((t.confirms||[]).join('\n'))}</textarea></label>
  <label style="grid-column:1/-1">Pregunta de cantidad al arrancar (vacío = no pregunta)<input id="f_inl" value="${esc(t.inLabel||'')}" placeholder="Ej: ¿Cuántos kg de tomate vas a cortar?"></label>
  <label>La cantidad de entrada está en…<select id="f_inu"><option value="">Igual que la salida</option>${Object.entries(UNITS).map(([k,v])=>`<option value="${k}" ${k===t.inUnit?'selected':''}>${v}</option>`).join('')}</select></label>
  <label>Rendimiento mínimo esperable (%)<input id="f_ymin" inputmode="numeric" value="${pc(t.yMin)}"></label>
  <label>Rendimiento máximo posible (%)<input id="f_ymax" inputmode="numeric" value="${pc(t.yMax)}"></label>
  <label>Kg que pesa cada unidad de salida<input id="f_outkg" inputmode="decimal" value="${esc(t.outKg||'')}" placeholder="Ej: 0,12 (medallón de 120 g)"></label>
  <label>Cantidad máxima razonable (alerta)<input id="f_max" inputmode="decimal" value="${esc(t.max||'')}"></label>
  <label>Cantidad mínima esperada (alerta)<input id="f_min" inputmode="decimal" value="${esc(t.minQty||'')}"></label>
</div>
  <div><div class="lbl" style="margin-bottom:8px">DÍAS EN QUE APARECE</div><div class="days">${DORDER.map(d=>`<button data-act="tday" data-d="${d}" class="${(t.days||[]).includes(d)?'on':''}">${DL[d]}</button>`).join('')}</div></div>
  <div class="row"><button class="btn ghost" data-act="mclose">CANCELAR</button><button class="btn" data-act="tsave">GUARDAR</button></div></div>`;
}
function mSedit(m){
  const s=m.s;
  return `<div class="sheet"><h2>${m.isNew?'SUMAR PERSONA':'EDITAR PERSONA'}</h2><label class="lbl">NOMBRE<input id="f_sname" value="${esc(s.name)}" style="width:100%;margin-top:8px"></label><div><div class="lbl" style="margin-bottom:8px">COLOR</div><div class="sw">${COLORS.map(c=>`<button data-act="scol" data-c="${c}" class="${s.color===c?'on':''}" style="background:${c}"></button>`).join('')}</div></div>${m.isNew?'<p class="note">Después de guardar, asignale un PIN desde la lista.</p>':''}<div class="row"><button class="btn ghost" data-act="mclose">CANCELAR</button><button class="btn" data-act="ssave">GUARDAR</button></div></div>`;
}
function mIedit(m){
  const i=m.i;
  return `<div class="sheet"><h2>${m.isNew?'NUEVO ÍTEM':'EDITAR ÍTEM'}</h2><div class="frm"><label style="grid-column:1/-1">Nombre<input id="f_iname" value="${esc(i.name)}"></label><label>Unidad<select id="f_iunit">${Object.entries(UNITS).map(([k,v])=>`<option value="${k}" ${k===i.unit?'selected':''}>${v}</option>`).join('')}</select></label><label>Alerta si recibe más de…<input id="f_imax" inputmode="decimal" value="${esc(i.max||'')}"></label></div><div class="row"><button class="btn ghost" data-act="mclose">CANCELAR</button><button class="btn" data-act="isave">GUARDAR</button></div></div>`;
}
const pnum=v=>{const x=parseFloat(String(v).replace(',','.'));return isNaN(x)?0:x};
function readTedit(){
  const t=S.modal.t;t.name=$('#f_name').value.trim();t.turno=$('#f_turno').value;t.station=$('#f_station').value.trim();t.est=parseInt($('#f_est').value)||0;t.unit=$('#f_unit').value;t.order=parseInt($('#f_order').value)||0;
  t.photo='';t.confirms=$('#f_conf').value.split('\n').map(x=>x.trim()).filter(Boolean);t.inLabel=$('#f_inl').value.trim();t.inUnit=$('#f_inu').value;
  t.yMin=pnum($('#f_ymin').value)/100;t.yMax=pnum($('#f_ymax').value)/100;t.outKg=pnum($('#f_outkg').value);t.max=pnum($('#f_max').value);t.minQty=pnum($('#f_min').value);
}
function adminAct(a,d,b){
  const m=S.modal;
  switch(a){
    case 'range':S.range=+d.v;loadStats();break;
    case 'stab':S.statsTab=d.v;render();break;
    case 'sort':S.sort={k:d.k,d:S.sort.k===d.k?-S.sort.d:-1};render();break;
    case 'tdet':openModal({type:'tdet',key:d.k});break;
    case 'useMed':{const c=compute(),t=c.tasks.find(x=>x.key===d.k);if(t){saveCfg({tasks:S.cfg.tasks.map(x=>x.id===t.key?Object.assign({},x,{est:Math.max(1,Math.round(t.med))}):x)},'Estimado actualizado');closeModal()}break}
    case 'csv':{
      const tb=S.statsTab;const txt=tb==='recep'?csvRecs():tb==='asist'?csvAtt():csvText();
      const name='shivos_'+(tb==='recep'?'recepciones':tb==='asist'?'asistencia':'tareas')+'_'+ymd(new Date())+'.csv';
      const blob=new Blob([txt],{type:'text/csv;charset=utf-8'});const a2=document.createElement('a');a2.href=URL.createObjectURL(blob);a2.download=name;document.body.appendChild(a2);a2.click();setTimeout(()=>{URL.revokeObjectURL(a2.href);a2.remove()},1500);toast('Archivo listo');break}
    case 'rv':{
      const date=d.d,grp=d.k,id=d.id;
      S.db.doc('days/'+date).update({[grp]:{[id]:{rev:d.v,revAt:T(),revBy:'ivan'}}}).then(()=>{
        if(S.rev){S.rev.items=(S.rev.items||[]).filter(x=>!(x.date===date&&x.id===id&&x.grp===grp));S.rev.random=(S.rev.random||[]).filter(x=>!(x.date===date&&x.id===id&&x.grp===grp))}
        toast(d.v==='ok'?'Aprobado':'Anulado: ya no cuenta en las estadísticas');render();
      }).catch(e=>toast('No se pudo guardar ('+(e&&e.code||'error')+')'));break}
    case 'atab':S.adminTab=d.v;render();break;
    case 'tact':saveCfg({tasks:S.cfg.tasks.map(x=>x.id===d.id?Object.assign({},x,{active:x.active===false}):x)});break;
    case 'sact':saveCfg({staff:S.cfg.staff.map(x=>x.id===d.id?Object.assign({},x,{active:x.active===false}):x)});break;
    case 'spin':openModal({type:'pinset',pin:'',emp:d.id});break;
    case 'tnew':openModal({type:'tedit',isNew:true,t:{id:'t'+Date.now().toString(36),name:'',turno:(S.cfg.turnos[0]||{}).id,station:'Cocina',est:15,unit:'',order:(S.cfg.tasks||[]).length*10+10,days:[2,3,4,5],active:true,steps:[],photo:'',inLabel:'',inUnit:'',yMin:0,yMax:0,outKg:0,max:0}});break;
    case 'tedit':{const t=S.cfg.tasks.find(x=>x.id===d.id);openModal({type:'tedit',t:JSON.parse(JSON.stringify(t))});break}
    case 'tday':{readTedit();const t=m.t,dd=+d.d;t.days=t.days||[];const i=t.days.indexOf(dd);i>=0?t.days.splice(i,1):t.days.push(dd);renderModal();break}
    case 'tsave':{readTedit();const t=m.t;if(!t.name){toast('Falta el nombre');break}
      const list=m.isNew?[...S.cfg.tasks,t]:S.cfg.tasks.map(x=>x.id===t.id?t:x);closeModal();saveCfg({tasks:list},'Guardado');break}
    case 'snew':openModal({type:'sedit',isNew:true,s:{id:'s'+Date.now().toString(36),name:'',color:COLORS[(S.cfg.staff||[]).length%COLORS.length],active:true}});break;
    case 'sedit':{const s=S.cfg.staff.find(x=>x.id===d.id);openModal({type:'sedit',s:JSON.parse(JSON.stringify(s))});break}
    case 'scol':{m.s.name=$('#f_sname').value;m.s.color=d.c;renderModal();break}
    case 'ssave':{m.s.name=$('#f_sname').value.trim();if(!m.s.name){toast('Falta el nombre');break}
      const s=m.s,list=m.isNew?[...S.cfg.staff,s]:S.cfg.staff.map(x=>x.id===s.id?s:x);closeModal();saveCfg({staff:list},'Guardado');break}
    case 'inew':openModal({type:'iedit',isNew:true,i:{id:'i'+Date.now().toString(36),name:'',unit:'kg',max:0}});break;
    case 'iedit':{const i=(S.cfg.items||[]).find(x=>x.id===d.id);openModal({type:'iedit',i:JSON.parse(JSON.stringify(i))});break}
    case 'isave':{const i=m.i;i.name=$('#f_iname').value.trim();i.unit=$('#f_iunit').value;i.max=pnum($('#f_imax').value);if(!i.name){toast('Falta el nombre');break}
      const list=m.isNew?[...(S.cfg.items||[]),i]:(S.cfg.items||[]).map(x=>x.id===i.id?i:x);closeModal();saveCfg({items:list},'Guardado');break}
    case 'saveprovs':saveCfg({proveedores:$('#f_provs').value.split('\n').map(x=>x.trim()).filter(Boolean)},'Proveedores guardados');break;
    case 'saveturnos':{const tn=[...document.querySelectorAll('[data-tn]')],th2=[...document.querySelectorAll('[data-th]')];
      saveCfg({turnos:S.cfg.turnos.map((t,i)=>Object.assign({},t,{nombre:tn[i].value.trim()||t.nombre,hora:th2[i].value.trim()}))},'Turnos guardados');break}
    case 'wake':{lsSet('sv_wake',lsGet('sv_wake','1')==='1'?'0':'1');if(lsGet('sv_wake')==='0'&&wl){wl.release();wl=null}else wake();render();break}
    case 'addacc':{const e=($('#f_acc').value||'').trim().toLowerCase();if(!/^\S+@\S+\.\S+$/.test(e)){toast('Poné un mail válido');break}const l=[...new Set([...((S.localDoc&&S.localDoc.staff)||[]),e])];FB.setStaff(l).then(()=>{S.localDoc=Object.assign({},S.localDoc,{staff:l});toast('Cuenta sumada');render()}).catch(er=>toast('No se pudo ('+(er&&er.code||'error')+')'));break}
    case 'delacc':{const l=((S.localDoc&&S.localDoc.staff)||[]).filter(x=>x!==d.e);FB.setStaff(l).then(()=>{S.localDoc=Object.assign({},S.localDoc,{staff:l});toast('Cuenta quitada');render()}).catch(er=>toast('No se pudo ('+(er&&er.code||'error')+')'));break}
    case 'glogin':FB.login();break;
    case 'glogout':FB.logout();break;
    case 'gcreate':FB.createLocal(OWNER,window.TAREAS_SEED).then(()=>location.reload()).catch(er=>toast('No se pudo crear ('+(er&&er.code||'error')+')'));break;
  }
}

/* ---------- arranque ---------- */
async function start(){
  if(S.started)return;S.started=true;
  S.db=FB.makeDb();
  S.as=null;
  await Promise.race([calib(),new Promise(r=>setTimeout(r,2500))]);
  S.date=opDate();subCfg();subDay();pump();
  setTimeout(()=>{if(!S.cfg&&S.gate==='ok'){S.cfgLoaded=true;render()}},10000);
  setInterval(rollover,60000);setInterval(calib,120000);
  window.addEventListener('online',()=>{calib();pump()});
}
async function boot(){
  try{const q=JSON.parse(lsGet('sv_q','[]'));if(Array.isArray(q))S.q=q}catch(e){}
  render();
  FB.onUser(async u=>{
    if(!u){S.gate='login';S.cfgLoaded=true;render();return}
    S.email=(u.email||'').toLowerCase();S.isOwner=S.email===OWNER;S.unlocked=S.isOwner;
    try{
      const ld=await FB.localDoc();S.localDoc=ld;
      if(!ld)S.gate=S.isOwner?'create':'denied';
      else if(!(ld.staff||[]).includes(S.email))S.gate='denied';
      else{S.gate='ok';S.cfgLoaded=false}
    }catch(e){S.gate='denied';S.gateErr=e&&e.code||'error'}
    if(S.gate==='ok')start();else S.cfgLoaded=true;
    render();
  });
}
boot();
