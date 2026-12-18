// Gestión familiar. Usa solo las funciones de js/store.js; no habla con Firebase directamente.
import { FIREBASE_ENABLED } from "../js/config.js";
import { gfWatch, gfSave, gfRemove, signIn, signOutUser, onUser, getMember } from "../js/store.js";

'use strict';

'use strict';
var TABS=[['tablero','Tablero'],['proyectos','Proyectos'],['tareas','Tareas'],['activos','Activos'],['clientes','Clientes']];
var ALIAS={resumen:'tablero',pendientes:'tareas'};
var ICONS={tablero:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',proyectos:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',tareas:'<path d="M9 11l3 3 8-8"/><path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"/>',activos:'<path d="M4 21V5l8-3 8 3v16M9 21v-5h6v5M8 9h2M14 9h2"/>',clientes:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>'};
var TITLES={tablero:'Tablero',proyectos:'Proyectos',tareas:'Tareas',activos:'Activos',clientes:'Clientes'};
var COLS={projects:[],assets:[],clients:[],tasks:[]};
var S=COLS, canWrite=true, isAdmin=false, tab='tablero';
var PREFIX='gf_';
var F={taskProj:'',taskState:'open',taskWho:'',clientQ:'',assetCat:'',projState:''};
var openSet=new Set(), loaded={}, myName='';
try{myName=localStorage.getItem('gf_name')||''}catch(x){}
var STATES=['Idea','Planeado','En ejecución','Pausado','Completado'];
var CATS=['Vehículo','Casa','Bicicleta','Electrodoméstico','Otro'];
var CONTACT_TYPES=['Llamada','WhatsApp','Correo','Reunión','Visita','Otro'];
var CURS=[['CRC','₡ Colones'],['USD','$ Dólares']];

var $=function(s,r){return (r||document).querySelector(s)};
function e(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function pad(n){return String(n).padStart(2,'0')}
function ymd(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function parse(s){var p=String(s).split('-');return new Date(+p[0],+p[1]-1,+p[2])}
var TODAY=ymd(new Date());
function daysTo(s){return Math.round((parse(s)-parse(TODAY))/864e5)}
function fmtDate(s){return s?parse(s).toLocaleDateString('es-CR',{day:'numeric',month:'short',year:'numeric'}):''}
function money(n,cur){n=Math.round(n*100)/100;return cur==='USD'?'$'+n.toLocaleString('en-US'):'₡'+n.toLocaleString('es-CR')}
function sgn(n,cur){return (n<0?'−':'+')+money(Math.abs(n),cur)}
function projR(p){var inv=+p.invest||0,inc=+p.income||0;return {inv:inv,inc:inc,res:inc-inv,roi:inv>0?(inc-inv)/inv:null,cur:p.currency||'CRC',has:!!(inv||inc)}}
function sums(rows,f){var o={};rows.forEach(function(r){var v=+f(r)||0;if(!v)return;var c=r.currency||'CRC';o[c]=(o[c]||0)+v});return o}
function moneyList(o){var k=Object.keys(o);return k.length?k.map(function(c){return money(o[c],c)}).join(' + '):'—'}
function toast(t){var el=$('#toast');el.textContent=t;el.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(function(){el.hidden=true},3200)}
function byDateDesc(a,b){return String(b.date||'').localeCompare(String(a.date||''))}
function nl2li(t){var l=String(t||'').split('\n').map(function(x){return x.trim()}).filter(Boolean);return l.length?'<ul class="obj">'+l.map(function(x){return '<li>'+e(x)+'</li>'}).join('')+'</ul>':''}
function projName(id){var p=S.projects.find(function(x){return x.id===id});return p?p.title:''}

function dueChip(date){
  if(!date)return '';
  var d=daysTo(date),cls='plain',txt=fmtDate(date);
  if(d<0){cls='bad';txt='Vencido · '+fmtDate(date)}
  else if(d===0){cls='warn';txt='Hoy'}
  else if(d===1){cls='warn';txt='Mañana'}
  else if(d<=7){cls='warn';txt='En '+d+' días · '+fmtDate(date)}
  return '<span class="chip '+cls+'">'+e(txt)+'</span>';
}

function assetNext(a){var best=null;(a.logs||[]).forEach(function(l){if(l.nextDue&&(!best||String(l.date)>=String(best.date)))best=l});return best}
function clientNext(c){var best=null;(c.contacts||[]).forEach(function(l){if(l.followUp&&(!best||String(l.date)>=String(best.date)))best=l});return best}

/* ---------- Data writes ---------- */
async function write(col,id,patch){
  try{
    var cur=id?S[col].find(function(x){return x.id===id}):null;
    var body=Object.assign({},cur||{},patch,{updatedAt:Date.now()});delete body.id;
    if(!cur)body.createdAt=Date.now();
    await gfSave(PREFIX+col,id,body);return true;
  }catch(err){toast('No se pudo guardar'+(err&&err.code==='permission-denied'?': tu cuenta no tiene permiso':''));return false}
}
async function remove(col,id){try{await gfRemove(PREFIX+col,id);return true}catch(err){toast('No se pudo eliminar');return false}}

/* ---------- Forms ---------- */
function fld(f,v){
  var id='f_'+f.k,val=v==null?'':v,lab='<label for="'+id+'">'+e(f.label);
  if(f.type==='textarea')return lab+'<textarea id="'+id+'" name="'+f.k+'" placeholder="'+e(f.ph||'')+'">'+e(val)+'</textarea></label>';
  if(f.type==='select'){return lab+'<select id="'+id+'" name="'+f.k+'">'+f.opts.map(function(o){var ov=Array.isArray(o)?o[0]:o,ol=Array.isArray(o)?o[1]:o;return '<option value="'+e(ov)+'"'+(String(val)===String(ov)?' selected':'')+'>'+e(ol)+'</option>'}).join('')+'</select></label>'}
  return lab+'<input id="'+id+'" name="'+f.k+'" type="'+(f.type||'text')+'" value="'+e(val)+'"'+(f.req?' required':'')+(f.type==='number'?' step="any" inputmode="decimal"':'')+(f.list?' list="'+f.list+'"':'')+' placeholder="'+e(f.ph||'')+'"></label>';
}
function openForm(o){
  var m=$('#modal'),v=o.values||{},html='',i=0;
  while(i<o.fields.length){var f=o.fields[i];if(f.pair&&o.fields[i+1]&&o.fields[i+1].pair){html+='<div class="pair">'+fld(f,v[f.k])+fld(o.fields[i+1],v[o.fields[i+1].k])+'</div>';i+=2}else{html+=fld(f,v[f.k]);i++}}
  m.innerHTML='<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="ftitle"><form id="f"><h2 id="ftitle">'+e(o.title)+'</h2>'+html+(o.hint?'<p class="meta">'+e(o.hint)+'</p>':'')+'<p id="ferr" hidden></p><div class="row end">'+(o.onDelete?'<button type="button" class="btn danger" id="fdel">Eliminar</button>':'')+'<span class="sp"></span><button type="button" class="btn" id="fcancel">Cancelar</button><button class="btn primary">Guardar</button></div></form></div>';
  m.hidden=false;document.body.style.overflow='hidden';
  var first=m.querySelector('input,textarea,select');if(first&&!v[o.fields[0].k])first.focus();
  var form=$('#f');
  $('#fcancel').onclick=closeForm;
  if(o.onDelete){var del=$('#fdel');del.onclick=async function(){if(!del.classList.contains('armed')){del.classList.add('armed');del.textContent='¿Seguro? Eliminar';return}await o.onDelete();closeForm()}}
  form.onsubmit=async function(ev){
    ev.preventDefault();var out={};
    o.fields.forEach(function(f){var el=form.elements[f.k];var x=el.value.trim();out[f.k]=f.type==='number'?(x===''?'':+x):x});
    var ok=await o.onSave(out);if(ok!==false)closeForm();
  };
}
function closeForm(){var m=$('#modal');m.hidden=true;m.innerHTML='';document.body.style.overflow=''}
document.addEventListener('keydown',function(ev){if(ev.key==='Escape'&&!$('#modal').hidden)closeForm()});
$('#modal').addEventListener('mousedown',function(ev){if(ev.target.id==='modal')closeForm()});

function projOpts(){return [['','Sin proyecto']].concat(S.projects.map(function(p){return [p.id,p.title]}))}
function whoList(){var s={};S.tasks.forEach(function(t){if(t.assignee)s[t.assignee]=1});S.projects.forEach(function(p){if(p.owner)s[p.owner]=1});if(myName)s[myName]=1;return Object.keys(s)}
function datalist(){return '<datalist id="who">'+whoList().map(function(n){return '<option value="'+e(n)+'">'}).join('')+'</datalist>'}

var FORMS={
  projects:{title:'proyecto',fields:function(){return [
    {k:'title',label:'Nombre del proyecto',req:1},
    {k:'status',label:'Estado',type:'select',opts:STATES,pair:1},{k:'owner',label:'Responsable',list:'who',pair:1},
    {k:'startDate',label:'Inicio',type:'date',pair:1},{k:'targetDate',label:'Meta de fecha',type:'date',pair:1},
    {k:'progress',label:'Avance (%)',type:'number'},
    {k:'invest',label:'Inversión (opcional)',type:'number',pair:1},{k:'income',label:'Ingresos o facturación',type:'number',pair:1},
    {k:'currency',label:'Moneda de la inversión e ingresos',type:'select',opts:CURS},
    {k:'objectives',label:'Objetivos esperados (uno por línea)',type:'textarea',ph:'Ej.: Alquilar el cuarto antes de febrero'},
    {k:'notes',label:'Notas',type:'textarea'}]},def:{status:'Planeado',progress:0,currency:'CRC'}},
  assets:{title:'activo',fields:function(){return [
    {k:'name',label:'Nombre',req:1,ph:'Ej.: Carro, Casa, Bicicleta de Ana'},
    {k:'category',label:'Categoría',type:'select',opts:CATS},
    {k:'details',label:'Datos (placa, modelo, año, ubicación…)'},
    {k:'notes',label:'Notas',type:'textarea'}]},def:{category:'Vehículo'}},
  clients:{title:'cliente',fields:function(){return [
    {k:'name',label:'Nombre',req:1},{k:'company',label:'Empresa'},
    {k:'phone',label:'Teléfono',pair:1},{k:'email',label:'Correo',type:'email',pair:1},
    {k:'address',label:'Dirección'},{k:'birthday',label:'Cumpleaños',type:'date'},
    {k:'notes',label:'Notas',type:'textarea'}]}},
  tasks:{title:'tarea',fields:function(){return [
    {k:'title',label:'Qué hay que hacer',req:1},
    {k:'projectId',label:'Proyecto',type:'select',opts:projOpts(),pair:1},{k:'assignee',label:'Responsable',list:'who',pair:1},
    {k:'due',label:'Fecha límite',type:'date'},
    {k:'notes',label:'Notas',type:'textarea'}]},def:function(){return {assignee:myName}}}
};
function openEntity(col,id,preset){
  var C=FORMS[col],cur=id?S[col].find(function(x){return x.id===id}):null;
  var def=typeof C.def==='function'?C.def():(C.def||{});
  openForm({title:(cur?'Editar ':'Nuevo ')+C.title,fields:C.fields(),values:cur||Object.assign({},def,preset||{}),
    onSave:function(v){if(col==='tasks'&&v.assignee){myName=v.assignee;try{localStorage.setItem('gf_name',myName)}catch(x){}}return write(col,id,v)},
    onDelete:cur?function(){return remove(col,id)}:null});
}
var SUBS={
  logs:{col:'assets',label:'registro de mantenimiento',fields:function(){return [
    {k:'date',label:'Fecha',type:'date',req:1},{k:'desc',label:'Qué se hizo',req:1,ph:'Cambio de aceite, reparación del techo…'},
    {k:'provider',label:'Taller o proveedor'},
    {k:'cost',label:'Costo',type:'number',pair:1},{k:'currency',label:'Moneda',type:'select',opts:CURS,pair:1},
    {k:'nextDue',label:'Próximo servicio (fecha)',type:'date',pair:1},{k:'nextNote',label:'Qué toca',pair:1,ph:'Ej.: Revisión'}]},def:function(){return {date:TODAY,currency:'CRC'}}},
  contacts:{col:'clients',label:'contacto',fields:function(){return [
    {k:'date',label:'Fecha',type:'date',req:1,pair:1},{k:'type',label:'Medio',type:'select',opts:CONTACT_TYPES,pair:1},
    {k:'summary',label:'Qué se habló',type:'textarea'},
    {k:'followUp',label:'Volver a contactar el',type:'date'}]},def:function(){return {date:TODAY,type:'Llamada'}}},
  deals:{col:'clients',label:'negocio',fields:function(){return [
    {k:'date',label:'Fecha',type:'date',req:1,pair:1},{k:'desc',label:'Negocio o servicio',req:1,pair:1},
    {k:'revenue',label:'Ingreso',type:'number',pair:1},{k:'cost',label:'Costo asociado',type:'number',pair:1},
    {k:'currency',label:'Moneda',type:'select',opts:CURS,pair:1},{k:'status',label:'Estado',type:'select',opts:['En curso','Cerrado','Perdido'],pair:1}]},def:function(){return {date:TODAY,currency:'CRC',status:'Cerrado'}}}
};
function openSub(kind,parentId,idx){
  var C=SUBS[kind],parent=S[C.col].find(function(x){return x.id===parentId});if(!parent)return;
  var arr=(parent[kind]||[]).slice(),cur=idx!=null?arr[idx]:null;
  openForm({title:(cur?'Editar ':'Nuevo ')+C.label,fields:C.fields(),values:cur||C.def(),
    onSave:function(v){if(cur)arr[idx]=v;else arr.push(v);var p={};p[kind]=arr;return write(C.col,parentId,p)},
    onDelete:cur?function(){arr.splice(idx,1);var p={};p[kind]=arr;return write(C.col,parentId,p)}:null});
}

/* ---------- Views ---------- */
function empty(t,s){return '<div class="empty"><strong>'+e(t)+'</strong>'+e(s)+'</div>'}
function newBtn(col,label){return '<button class="btn primary" data-act="new" data-col="'+col+'">+ '+e(label)+'</button>'}
function selOpts(opts,cur){return opts.map(function(o){var v=Array.isArray(o)?o[0]:o,l=Array.isArray(o)?o[1]:o;return '<option value="'+e(v)+'"'+(String(cur)===String(v)?' selected':'')+'>'+e(l)+'</option>'}).join('')}
function openTasksOf(pid){return S.tasks.filter(function(t){return t.projectId===pid&&!t.done})}
function detailsTag(id,sum,inner){return '<details data-oid="'+e(id)+'"'+(openSet.has(id)?' open':'')+'><summary>'+sum+'</summary>'+inner+'</details>'}

function vTablero(){
  var openT=S.tasks.filter(function(t){return !t.done}),late=openT.filter(function(t){return t.due&&daysTo(t.due)<0});
  var run=S.projects.filter(function(p){return p.status==='En ejecución'});
  var logs=[];S.assets.forEach(function(a){(a.logs||[]).forEach(function(l){logs.push(l)})});
  var spent=sums(logs,function(l){return l.cost});
  var res={};S.projects.forEach(function(p){var r=projR(p);if(r.res){res[r.cur]=(res[r.cur]||0)+r.res}});
  function kpi(l,v,sub,cls){return '<div class="kpi'+(cls?' '+cls:'')+'"><div class="l">'+e(l)+'</div><div class="v">'+v+'</div><div class="s">'+e(sub)+'</div></div>'}
  function mlines(o){var k=Object.keys(o).filter(function(c){return o[c]!==0});if(!k.length)return '—';function f(c){return e((o[c]<0?'−':'')+money(Math.abs(o[c]),c))}return k.length===1?f(k[0]):k.map(function(c){return '<span class="ml">'+f(c)+'</span>'}).join('')}
  var resCls=Object.keys(res).length&&Object.keys(res).every(function(c){return res[c]>=0})?'good':(Object.keys(res).length?'warn':'');
  var kpis='<section class="kpis">'+kpi('Proyectos en ejecución',String(run.length),S.projects.length+' en total')+
    kpi('Tareas abiertas',String(openT.length),late.length?late.length+' vencida'+(late.length===1?'':'s'):'Ninguna vencida',late.length?'warn':'')+
    kpi('Resultado de proyectos',mlines(res),'Ingresos menos inversión',resCls)+
    kpi('Gasto en activos',mlines(spent),'Mantenimiento y reparaciones')+'</section>';
  var ag=[];
  S.tasks.forEach(function(t){if(!t.done&&t.due)ag.push({date:t.due,label:t.title,kind:'Tarea',sub:[projName(t.projectId),t.assignee].filter(Boolean).join(' · ')})});
  S.assets.forEach(function(a){var n=assetNext(a);if(n)ag.push({date:n.nextDue,label:a.name+': '+(n.nextNote||'servicio'),kind:a.category||'Activo',sub:''})});
  S.clients.forEach(function(c){var n=clientNext(c);if(n)ag.push({date:n.followUp,label:'Contactar a '+c.name,kind:'Cliente',sub:n.summary||''})});
  ag=ag.filter(function(x){return daysTo(x.date)<=21}).sort(function(a,b){return a.date.localeCompare(b.date)});
  function arow(x){return '<div class="lrow"><div>'+e(x.label)+'<small>'+e([x.kind,x.sub].filter(Boolean).join(' · '))+'</small></div><span class="n">'+dueChip(x.date)+'</span></div>'}
  var attn='<div class="card"><h2>Requiere atención</h2>'+(ag.length?'<div class="list-r">'+ag.map(arow).join('')+'</div>':'<p class="note">Nada vencido ni con fecha en los próximos 21 días.</p>')+'</div>';
  var runc='<div class="card"><h2>Proyectos en ejecución</h2>'+(run.length?'<div class="list-r">'+run.map(function(p){var n=openTasksOf(p.id).length;return '<div class="lrow col"><div class="split"><span>'+e(p.title)+'</span><span class="note">'+(+p.progress||0)+'%</span></div><div class="bar"><i style="width:'+(+p.progress||0)+'%"></i></div><small>'+e([p.owner||'Sin responsable',n+' tarea'+(n===1?'':'s')+' abierta'+(n===1?'':'s'),p.targetDate?'Meta: '+fmtDate(p.targetDate):''].filter(Boolean).join(' · '))+'</small></div>'}).join('')+'</div>':'<p class="note">Cambia el estado de un proyecto a “En ejecución” para verlo aquí.</p>')+'</div>';
  var pr=S.projects.filter(function(p){return projR(p).has}).sort(function(a,b){return projR(b).res-projR(a).res});
  var rent='<section class="sec"><h2>Rentabilidad de los proyectos</h2><div class="card">'+(pr.length?'<div class="list-r">'+pr.map(function(p){var r=projR(p);return '<div class="lrow"><div>'+e(p.title)+'<small>'+e(p.status||'')+' · Inversión '+e(money(r.inv,r.cur))+' · Ingresos '+e(money(r.inc,r.cur))+'</small></div><span class="n '+(r.res>=0?'pos':'neg')+'">'+e(sgn(r.res,r.cur))+(r.roi==null?'':' <small class="inl">'+Math.round(r.roi*100)+'%</small>')+'</span></div>'}).join('')+'</div>':'<p class="note">Anota la inversión y los ingresos en cada proyecto (botón Editar) para ver su rentabilidad.</p>')+'</div></section>';
  return kpis+'<section class="grid two">'+attn+runc+'</section>'+rent;
}

function vProyectos(){
  var rows=S.projects.filter(function(p){return !F.projState||p.status===F.projState});
  var ord={'En ejecución':0,'Planeado':1,'Idea':2,'Pausado':3,'Completado':4};
  rows.sort(function(a,b){return (ord[a.status]-ord[b.status])||String(a.title).localeCompare(b.title)});
  if(!rows.length)return empty('Aún no hay proyectos','Agrega el primero con sus objetivos esperados y una meta de fecha.');
  return '<div class="list">'+rows.map(function(p){
    var open=openTasksOf(p.id).length,r=projR(p);
    var cls=p.status==='En ejecución'?'':p.status==='Completado'?'ok':p.status==='Pausado'?'warn':'plain';
    return '<article class="item"><header><div><h3>'+e(p.title)+'</h3><div class="meta">'+(p.owner?'<span>Responsable: '+e(p.owner)+'</span>':'')+(p.startDate?'<span>Inicio: '+e(fmtDate(p.startDate))+'</span>':'')+(p.targetDate?'<span>Meta: '+e(fmtDate(p.targetDate))+'</span>':'')+'</div></div><div class="row"><span class="chip '+cls+'">'+e(p.status||'')+'</span><button class="mini" data-act="edit" data-col="projects" data-id="'+e(p.id)+'">Editar</button></div></header>'+
      (p.objectives?'<div class="meta" style="margin-top:8px">Objetivos esperados</div>'+nl2li(p.objectives):'')+
      (p.notes?'<p class="meta" style="margin:8px 0 0">'+e(p.notes)+'</p>':'')+
      '<div class="bar" title="Avance"><i style="width:'+(+p.progress||0)+'%"></i></div><div class="meta"><span>Avance '+(+p.progress||0)+'%</span></div>'+
      (r.has?'<div class="nums"><span>Inversión: <b>'+e(money(r.inv,r.cur))+'</b></span><span>Ingresos: <b>'+e(money(r.inc,r.cur))+'</b></span><span>Resultado: <b class="'+(r.res>=0?'pos':'neg')+'">'+e(sgn(r.res,r.cur))+'</b>'+(r.roi==null?'':' ('+Math.round(r.roi*100)+'%)')+'</span></div>':'')+
      '<div class="actions"><button class="mini" data-act="proj-tasks" data-id="'+e(p.id)+'">'+open+' tarea'+(open===1?'':'s')+' abierta'+(open===1?'':'s')+'</button><button class="mini" data-act="new" data-col="tasks" data-proj="'+e(p.id)+'">+ Tarea</button></div></article>'}).join('')+'</div>';
}

function taskRow(t){
  var proj=projName(t.projectId);
  return '<div class="task'+(t.done?' done':'')+'"><input type="checkbox" data-act="done" data-id="'+e(t.id)+'" aria-label="Marcar como hecho"'+(t.done?' checked':'')+'><div class="body"><div class="t"><b>'+e(t.title)+'</b></div><div class="meta">'+(proj?'<span>'+e(proj)+'</span>':'')+(t.assignee?'<span>'+e(t.assignee)+'</span>':'')+'</div>'+(t.notes?'<div class="meta">'+e(t.notes)+'</div>':'')+
    '<div class="actions">'+(t.due&&!t.done?dueChip(t.due):(t.due?'<span class="chip plain">'+e(fmtDate(t.due))+'</span>':''))+'<button class="mini" data-act="edit" data-col="tasks" data-id="'+e(t.id)+'">Editar</button></div></div></div>';
}
function vTareas(){
  var rows=S.tasks.filter(function(t){return (!F.taskProj||t.projectId===F.taskProj)&&(!F.taskWho||t.assignee===F.taskWho)&&(F.taskState==='all'||(F.taskState==='done'?t.done:!t.done))});
  if(!rows.length)return empty(F.taskState==='open'?'Sin tareas abiertas':'Nada que mostrar','Agrega una tarea, asígnala a alguien y ponle fecha límite.');
  var dated=rows.filter(function(t){return t.due}).sort(function(a,b){return a.due.localeCompare(b.due)});
  var undated=rows.filter(function(t){return !t.due});
  if(F.taskState==='done')return '<div class="list">'+rows.map(taskRow).join('')+'</div>';
  var late=dated.filter(function(t){return !t.done&&daysTo(t.due)<0}),rest=dated.filter(function(t){return t.done||daysTo(t.due)>=0});
  function g(title,a){return a.length?'<div class="group-title">'+title+' ('+a.length+')</div><div class="list">'+a.map(taskRow).join('')+'</div>':''}
  return g('Vencidos',late)+g('Con fecha',rest)+g('Sin fecha',undated);
}

function vActivos(){
  var rows=S.assets.filter(function(a){return !F.assetCat||a.category===F.assetCat}).sort(function(a,b){return String(a.name).localeCompare(b.name)});
  if(!rows.length)return empty('Aún no hay activos','Registra el carro, la casa o las bicicletas y anota cada reparación con su costo.');
  return '<div class="list">'+rows.map(function(a){
    var logs=(a.logs||[]).map(function(l,i){return Object.assign({_i:i},l)}).sort(byDateDesc),nx=assetNext(a),tot=sums(a.logs||[],function(l){return l.cost});
    var inner='<ul class="sub-list">'+(logs.length?logs.map(function(l){return '<li><div><div class="date">'+e(fmtDate(l.date))+(l.provider?' · '+e(l.provider):'')+'</div><b>'+e(l.desc)+'</b>'+(l.nextDue?'<div class="meta">Próximo: '+e(l.nextNote||'servicio')+' · '+e(fmtDate(l.nextDue))+'</div>':'')+'</div><div class="row"><span>'+(l.cost?e(money(l.cost,l.currency)):'')+'</span><button class="mini" data-act="sub-edit" data-kind="logs" data-id="'+e(a.id)+'" data-i="'+l._i+'">Editar</button></div></li>'}).join(''):'<li class="meta">Sin registros todavía.</li>')+'</ul>';
    return '<article class="item"><header><div><h3>'+e(a.name)+'</h3><div class="meta"><span class="chip plain">'+e(a.category||'')+'</span>'+(a.details?'<span>'+e(a.details)+'</span>':'')+'</div></div><button class="mini" data-act="edit" data-col="assets" data-id="'+e(a.id)+'">Editar</button></header>'+
      (a.notes?'<p class="meta" style="margin:8px 0 0">'+e(a.notes)+'</p>':'')+
      '<div class="nums"><span>Gastado: <b>'+e(moneyList(tot))+'</b></span><span>Registros: <b>'+logs.length+'</b></span>'+(logs[0]?'<span>Último: <b>'+e(fmtDate(logs[0].date))+'</b></span>':'')+'</div>'+
      (nx?'<div class="actions"><span>Próximo: <b>'+e(nx.nextNote||'servicio')+'</b></span>'+dueChip(nx.nextDue)+'</div>':'')+
      '<div class="actions"><button class="mini" data-act="sub-new" data-kind="logs" data-id="'+e(a.id)+'">+ Reparación o mantenimiento</button></div>'+
      detailsTag('as-'+a.id,'Historial ('+logs.length+')',inner)+'</article>'}).join('')+'</div>';
}

function vClientes(){
  var q=F.clientQ.toLowerCase();
  var rows=S.clients.filter(function(c){return !q||[c.name,c.company,c.phone,c.email].join(' ').toLowerCase().indexOf(q)>=0}).sort(function(a,b){return String(a.name).localeCompare(b.name)});
  if(!rows.length)return empty(S.clients.length?'Sin resultados':'Aún no hay clientes','Guarda sus datos, cada contacto que hagas y los negocios cerrados para ver la rentabilidad de la relación.');
  return '<div class="list">'+rows.map(function(c){
    var contacts=(c.contacts||[]).map(function(x,i){return Object.assign({_i:i},x)}).sort(byDateDesc),deals=(c.deals||[]).map(function(x,i){return Object.assign({_i:i},x)}).sort(byDateDesc);
    var rev=sums(deals,function(d){return d.revenue}),cost=sums(deals,function(d){return d.cost}),prof={};
    Object.keys(rev).concat(Object.keys(cost)).forEach(function(k){prof[k]=(rev[k]||0)-(cost[k]||0)});
    var margin=Object.keys(rev).length===1&&rev[Object.keys(rev)[0]]?Math.round(prof[Object.keys(rev)[0]]/rev[Object.keys(rev)[0]]*100)+'%':'';
    var last=contacts[0],nx=clientNext(c);
    var ci='<ul class="sub-list">'+(contacts.length?contacts.map(function(x){return '<li><div><div class="date">'+e(fmtDate(x.date))+' · '+e(x.type||'')+'</div>'+e(x.summary||'')+(x.followUp?'<div class="meta">Volver a contactar: '+e(fmtDate(x.followUp))+'</div>':'')+'</div><button class="mini" data-act="sub-edit" data-kind="contacts" data-id="'+e(c.id)+'" data-i="'+x._i+'">Editar</button></li>'}).join(''):'<li class="meta">Sin contactos registrados.</li>')+'</ul>';
    var di='<ul class="sub-list">'+(deals.length?deals.map(function(d){var p=(+d.revenue||0)-(+d.cost||0);return '<li><div><div class="date">'+e(fmtDate(d.date))+' · '+e(d.status||'')+'</div><b>'+e(d.desc)+'</b><div class="meta"><span>Ingreso '+e(d.revenue?money(d.revenue,d.currency):'—')+'</span><span>Costo '+e(d.cost?money(d.cost,d.currency):'—')+'</span><span>Utilidad '+e(money(p,d.currency))+'</span></div></div><button class="mini" data-act="sub-edit" data-kind="deals" data-id="'+e(c.id)+'" data-i="'+d._i+'">Editar</button></li>'}).join(''):'<li class="meta">Sin negocios registrados.</li>')+'</ul>';
    return '<article class="item"><header><div><h3>'+e(c.name)+'</h3><div class="meta">'+(c.company?'<span>'+e(c.company)+'</span>':'')+(c.phone?'<span>'+e(c.phone)+'</span>':'')+(c.email?'<span>'+e(c.email)+'</span>':'')+(c.address?'<span>'+e(c.address)+'</span>':'')+(c.birthday?'<span>Cumpleaños: '+e(fmtDate(c.birthday))+'</span>':'')+'</div></div><button class="mini" data-act="edit" data-col="clients" data-id="'+e(c.id)+'">Editar</button></header>'+
      (c.notes?'<p class="meta" style="margin:8px 0 0">'+e(c.notes)+'</p>':'')+
      '<div class="nums"><span>Último contacto: <b>'+(last?e(fmtDate(last.date)):'nunca')+'</b></span><span>Negocios: <b>'+deals.length+'</b></span><span>Ingresos: <b>'+e(moneyList(rev))+'</b></span><span>Utilidad: <b>'+e(moneyList(prof))+'</b>'+(margin?' ('+margin+')':'')+'</span></div>'+
      (nx?'<div class="actions"><span>Seguimiento:</span>'+dueChip(nx.followUp)+'</div>':'')+
      '<div class="actions"><button class="mini" data-act="sub-new" data-kind="contacts" data-id="'+e(c.id)+'">+ Contacto</button><button class="mini" data-act="sub-new" data-kind="deals" data-id="'+e(c.id)+'">+ Negocio</button></div>'+
      detailsTag('cc-'+c.id,'Historial de contactos ('+contacts.length+')',ci)+detailsTag('cd-'+c.id,'Negocios y rentabilidad ('+deals.length+')',di)+'</article>'}).join('')+'</div>';
}

var VIEWS={
  tablero:{tool:function(){return ''},list:vTablero},
  proyectos:{tool:function(){return '<select id="fp" data-filter="projState" aria-label="Estado">'+selOpts([['','Todos los estados']].concat(STATES),F.projState)+'</select><span class="sp"></span>'+newBtn('projects','Proyecto')},list:vProyectos},
  tareas:{tool:function(){return '<select data-filter="taskState" aria-label="Mostrar">'+selOpts([['open','Abiertos'],['done','Hechos'],['all','Todos']],F.taskState)+'</select><select data-filter="taskProj" aria-label="Proyecto">'+selOpts(projOpts().map(function(o,i){return i?o:['','Todos los proyectos']}),F.taskProj)+'</select><select data-filter="taskWho" aria-label="Responsable">'+selOpts([['','Todos']].concat(whoList()),F.taskWho)+'</select><span class="sp"></span>'+newBtn('tasks','Tarea')},list:vTareas},
  activos:{tool:function(){return '<select data-filter="assetCat" aria-label="Categoría">'+selOpts([['','Todas las categorías']].concat(CATS),F.assetCat)+'</select><span class="sp"></span>'+newBtn('assets','Activo')},list:vActivos},
  clientes:{tool:function(){return '<input type="search" id="cq" data-filter="clientQ" placeholder="Buscar cliente" value="'+e(F.clientQ)+'" aria-label="Buscar cliente"><span class="sp"></span>'+newBtn('clients','Cliente')},list:vClientes}
};

function visibleTabs(){return TABS.filter(function(t){return isAdmin||t[0]!=='clientes'})}
function paintNav(){
  var late=S.tasks.filter(function(t){return !t.done&&t.due&&daysTo(t.due)<0}).length;
  $('#nav').innerHTML=visibleTabs().map(function(t){return '<button class="nv" data-act="tab" data-tab="'+t[0]+'"'+(t[0]===tab?' aria-current="page"':'')+'><svg viewBox="0 0 24 24" aria-hidden="true">'+ICONS[t[0]]+'</svg><span>'+t[1]+'</span>'+(t[0]==='tareas'&&late?'<span class="badge" title="Vencidas">'+late+'</span>':'')+'</button>'}).join('');
}
function paint(full){
  paintNav();$('#title').textContent=TITLES[tab]||'';document.title=(TITLES[tab]||'Gestión')+' · Gestión familiar';
  var v=VIEWS[tab],main=$('#main');
  if(full||!$('#list')){main.innerHTML=(v.tool()?'<div class="toolbar">'+v.tool()+'</div>':'')+'<div id="list"></div>'+datalist()}
  else{var dlst=$('#who');if(dlst)dlst.outerHTML=datalist()}
  $('#list').innerHTML=v.list();
}
function go(t){tab=t;try{history.replaceState(null,'','#'+t)}catch(x){location.hash=t}paint(true);window.scrollTo(0,0)}

/* ---------- Events ---------- */
document.addEventListener('toggle',function(ev){var d=ev.target;if(d.tagName==='DETAILS'&&d.dataset.oid){d.open?openSet.add(d.dataset.oid):openSet.delete(d.dataset.oid)}},true);
document.addEventListener('input',function(ev){var k=ev.target.dataset&&ev.target.dataset.filter;if(k&&ev.target.type==='search'){F[k]=ev.target.value;paint(false)}});
document.addEventListener('change',async function(ev){
  var t=ev.target,k=t.dataset&&t.dataset.filter;
  if(k&&t.type!=='search'){F[k]=t.value;paint(true);return}
  if(t.dataset&&t.dataset.act==='done'){var ok=await write('tasks',t.dataset.id,{done:t.checked,doneAt:t.checked?Date.now():null});if(!ok)t.checked=!t.checked}
});
document.addEventListener('click',async function(ev){
  var b=ev.target.closest('[data-act]');if(!b||b.tagName==='INPUT')return;
  var a=b.dataset.act,d=b.dataset;
  if(a==='tab')go(d.tab);
  else if(a==='new'){if(!requireWrite())return;openEntity(d.col,null,d.proj?{projectId:d.proj}:null)}
  else if(a==='edit'){if(!requireWrite())return;openEntity(d.col,d.id)}
  else if(a==='sub-new'){if(!requireWrite())return;openSub(d.kind,d.id)}
  else if(a==='sub-edit'){if(!requireWrite())return;openSub(d.kind,d.id,+d.i)}
  else if(a==='proj-tasks'){F.taskProj=d.id;F.taskState='open';F.taskWho='';go('tareas')}
});
function requireWrite(){if(!canWrite){toast('Tu acceso es de solo lectura. Pide permiso de colaborador.');return false}return true}

/* ---------- Boot ---------- */
function colNames(){return Object.keys(COLS).filter(function(c){return isAdmin||c!=='clients'})}
function setStatus(){
  $('#status').textContent=Object.keys(loaded).length<colNames().length?'Cargando datos…':'Compartido con la familia';
}
var unsubs=[],started=false;
function showLogin(msg,err,showBtn,showOut){
  $('#login').hidden=false;
  $('#lmsg').textContent=msg;
  var le=$('#lerr');le.hidden=!err;le.textContent=err||'';
  $('#gbtn').hidden=!showBtn;$('#lout').hidden=!showOut;
}
function stopData(){unsubs.forEach(function(u){try{u()}catch(x){}});unsubs=[];started=false;Object.keys(COLS).forEach(function(c){S[c]=[]});loaded={};isAdmin=false}
function startData(user,member){
  if(started)return;started=true;isAdmin=member.admin===true;
  $('#login').hidden=true;
  $('#whoami').textContent=user.email||'';$('#signout').hidden=false;
  if(!isAdmin&&tab==='clientes')tab='tablero';
  paint(true);
  var timer=setTimeout(function(){if(Object.keys(loaded).length<colNames().length)$('#status').textContent='No se alcanzó la base de datos todavía. Los datos pueden estar desactualizados.'},10000);
  colNames().forEach(function(c){
    gfWatch(PREFIX+c,function(rows,fromCache){
      S[c]=rows;
      if(!fromCache){loaded[c]=1;clearTimeout(timer)}
      setStatus();paint(c==='projects'&&tab==='tareas'&&$('#modal').hidden);
    },function(err){
      clearTimeout(timer);
      $('#status').textContent=err&&err.code==='permission-denied'?'Sin permiso para ver estos datos':'Error de conexión ('+(err&&err.code||'desconocido')+')';
    }).then(function(u){if(started)unsubs.push(u);else u()},function(){});
  });
}
async function boot(){
  var t=location.hash.slice(1);t=ALIAS[t]||t;if(VIEWS[t])tab=t;
  paint(true);
  $('#gbtn').onclick=function(){$('#lerr').hidden=true;signIn().catch(function(err){if(err&&err.code!=='auth/popup-closed-by-user'&&err.code!=='auth/cancelled-popup-request')showLogin('Entra con tu cuenta de Google.','No se pudo iniciar sesión ('+(err&&err.code||'error')+').',true,false)})};
  $('#signout').onclick=function(){stopData();signOutUser()};
  $('#lout').onclick=function(){stopData();signOutUser()};
  if(!FIREBASE_ENABLED){showLogin('Firebase no está configurado. Revisa js/config.js.',null,false,false);return}
  await onUser(async function(user){
    if(!user){stopData();$('#whoami').textContent='';$('#signout').hidden=true;$('#status').textContent='';paint(true);showLogin('Entra con tu cuenta de Google para ver y editar los datos de la familia.',null,true,false);return}
    var member=null;
    try{member=await getMember(user.email)}catch(err){showLogin('No se pudo verificar el acceso. Intenta de nuevo.',err&&err.message,false,true);return}
    if(!member){stopData();showLogin('La cuenta '+user.email+' no está autorizada. Pide a Daniel que la agregue como miembro.',null,false,true);return}
    startData(user,member);
  });
}
window.addEventListener('hashchange',function(){var t=location.hash.slice(1);t=ALIAS[t]||t;if(VIEWS[t]&&t!==tab){tab=t;paint(true)}});
boot();
