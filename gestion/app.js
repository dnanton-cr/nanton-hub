// Gestión familiar. Usa solo las funciones de js/store.js; no habla con Firebase directamente.
import { FIREBASE_ENABLED } from "../js/config.js";
import { gfWatch, gfSave, gfRemove, signIn, signOutUser, onUser, getMember } from "../js/store.js";
// Reuniones: módulo independiente de esta página (js/meetings/). Aquí solo se conecta con los datos de Gestión.
import { mountMeetings } from "../js/meetings/ui.js";
import { createStore, firestoreRepo } from "../js/meetings/repo.js";
import { sortMeetings, cardSummary, titleOf as meetingTitle } from "../js/meetings/model.js";

'use strict';

'use strict';
var TABS=[['tablero','Tablero'],['objetivos','Objetivos'],['contabilidad','Contabilidad'],['inversiones','Inversiones'],['activos','Activos'],['clientes','Clientes'],['proyectos','Proyectos'],['reuniones','Reuniones'],['tareas','Tareas']];
var ADMIN_TABS={objetivos:1,contabilidad:1,inversiones:1,clientes:1};
var ALIAS={resumen:'tablero',pendientes:'tareas'};
var ICONS={tablero:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',objetivos:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',contabilidad:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/>',inversiones:'<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',proyectos:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',tareas:'<path d="M9 11l3 3 8-8"/><path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"/>',reuniones:'<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4M16 3v4M4 10h16M8 14h5M8 17h8"/>',activos:'<path d="M4 21V9l8-5 8 5v12"/><path d="M9 21v-6h6v6"/>',clientes:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>'};
var TITLES={tablero:'Resultados de la familia',objetivos:'Objetivos',contabilidad:'Contabilidad',inversiones:'Inversiones',activos:'Activos',clientes:'Clientes y contactos',proyectos:'Proyectos',reuniones:'Reuniones',tareas:'Tareas y alertas'};
function tabLabel(t){return t[0]==='activos'&&isAdmin?'Activos y pasivos':t[1]}
function titleOf(t){return t==='activos'&&isAdmin?'Activos y pasivos':TITLES[t]}
var COLS={projects:[],assets:[],clients:[],tasks:[],goals:[],tx:[],invest:[],liab:[],budget:[]};
var ADMIN_COLS={clients:1,goals:1,tx:1,invest:1,liab:1,budget:1};
var S=COLS, canWrite=true, isAdmin=false, tab='tablero';
var PREFIX='gf_';
var F={taskProj:'',taskState:'open',taskWho:'',clientQ:'',clientType:'',assetCat:'',projState:'',month:''};
var openSet=new Set(), loaded={}, myName='';
try{myName=localStorage.getItem('gf_name')||''}catch(x){}
/* Reuniones: una sola suscripción para toda la página (colección gf_meetings) */
var meetStore=createStore(firestoreRepo({gfWatch:gfWatch,gfSave:gfSave,gfRemove:gfRemove},PREFIX+'meetings'));
var meet={api:null,root:null,pending:null};
function meetCount(pid){return meetStore.list().filter(function(m){return m.projectIds.indexOf(pid)>=0}).length}
var STATES=['Idea','Planeado','En ejecución','Pausado','Completado'];
var CATS=['Vehículo','Casa','Inmueble','Lote','Negocio','Efectivo y cuentas','Bicicleta','Electrodoméstico','Otro'];
var INCAT=['Salario','Negocio','Alquiler','Inversiones','Otros ingresos'];
var EXPCAT=['Vivienda','Alimentación','Servicios','Transporte','Educación','Salud','Ocio','Seguros','Deudas','Otros gastos'];
var INVTYPES=['Acciones','Bonos','Renta fija local','Inmobiliario','Liquidez','Otro'];
var CTYPES=['Cliente','Inquilino','Proveedor','Aliado'];
var CSTAGES=['Activa','Cotización enviada','En negociación','Garantía','Inactiva'];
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
function projR(p){var inv=+p.invest||0,inc=+p.income||0,val=+p.v1||0,res=inc+val-inv;return {inv:inv,inc:inc,val:val,res:res,roi:inv>0?res/inv:null,cur:p.currency||'CRC',has:!!(inv||inc||val)}}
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
    {k:'kind',label:'Tipo de proyecto',type:'select',opts:[['','Sin tipo'],'Inmueble','Negocio','Inversión','Ahorro de energía','Familiar','Otro']},
    {k:'invest',label:'Inversión inicial (opcional)',type:'number',pair:1},{k:'income',label:'Ingresos acumulados',type:'number',pair:1},
    {k:'v1',label:'Valor actual del bien o negocio (opcional)',type:'number',pair:1},{k:'currency',label:'Moneda de estas cifras',type:'select',opts:CURS,pair:1},
    {k:'objectives',label:'Objetivos esperados (uno por línea)',type:'textarea',ph:'Ej.: Alquilar el cuarto antes de febrero'},
    {k:'notes',label:'Notas',type:'textarea'}]},def:{status:'Planeado',progress:0,currency:'CRC'}},
  assets:{title:'activo',fields:function(){return [
    {k:'name',label:'Nombre',req:1,ph:'Ej.: Carro, Casa, Bicicleta de Ana'},
    {k:'category',label:'Categoría',type:'select',opts:CATS},
    {k:'details',label:'Datos (placa, modelo, año, ubicación…)'},
    {k:'cost',label:'Costo de compra (opcional)',type:'number',pair:1},{k:'value',label:'Valor de mercado actual',type:'number',pair:1},
    {k:'currency',label:'Moneda del costo y del valor',type:'select',opts:CURS},
    {k:'notes',label:'Notas',type:'textarea'}]},def:{category:'Vehículo',currency:'CRC'}},
  clients:{title:'cliente',fields:function(){return [
    {k:'name',label:'Nombre',req:1},{k:'company',label:'Empresa'},
    {k:'phone',label:'Teléfono',pair:1},{k:'email',label:'Correo',type:'email',pair:1},
    {k:'tipo',label:'Tipo de contacto',type:'select',opts:[['','Sin tipo']].concat(CTYPES),pair:1},{k:'stage',label:'Etapa',type:'select',opts:[['','Sin etapa']].concat(CSTAGES),pair:1},
    {k:'address',label:'Dirección'},{k:'birthday',label:'Cumpleaños',type:'date'},
    {k:'notes',label:'Notas',type:'textarea'}]}},
  tasks:{title:'tarea',fields:function(){return [
    {k:'title',label:'Qué hay que hacer',req:1},
    {k:'projectId',label:'Proyecto',type:'select',opts:projOpts(),pair:1},{k:'assignee',label:'Responsable',list:'who',pair:1},
    {k:'due',label:'Fecha límite',type:'date'},
    {k:'notes',label:'Notas',type:'textarea'}]},def:function(){return {assignee:myName}}},
  goals:{title:'objetivo',fields:function(){return [
    {k:'name',label:'Objetivo',req:1,ph:'Ej.: Fondo de emergencia de 6 meses de gastos'},
    {k:'horizon',label:'Plazo',type:'select',opts:['Corto plazo','Largo plazo'],pair:1},{k:'kind',label:'Cómo se mide',type:'select',opts:['Manual','Patrimonio neto','Ingreso pasivo mensual'],pair:1},
    {k:'target',label:'Meta (monto)',type:'number',req:1,pair:1},{k:'currency',label:'Moneda',type:'select',opts:CURS,pair:1},
    {k:'current',label:'Acumulado hasta hoy (solo «Manual»)',type:'number',pair:1},{k:'pace',label:'Aporte mensual actual',type:'number',pair:1},
    {k:'due',label:'Fecha meta',type:'date',pair:1},{k:'who',label:'Quién lo lleva',list:'who',pair:1}]},
    hint:'«Patrimonio neto» e «Ingreso pasivo mensual» se calculan solos con Activos, Inversiones y Contabilidad.',def:{horizon:'Corto plazo',kind:'Manual',currency:'CRC'}},
  tx:{title:'movimiento',fields:function(){return [
    {k:'date',label:'Fecha',type:'date',req:1,pair:1},{k:'type',label:'Tipo',type:'select',opts:[['out','Gasto'],['in','Ingreso']],pair:1},
    {k:'desc',label:'Descripción',req:1,ph:'Ej.: Supermercado'},
    {k:'amount',label:'Monto',type:'number',req:1,pair:1},{k:'currency',label:'Moneda',type:'select',opts:CURS,pair:1},
    {k:'cat',label:'Categoría',list:'cats',req:1,pair:1,ph:'Elige o escribe'},{k:'who',label:'Quién',list:'who',pair:1}]},
    def:function(){return {date:TODAY,type:'out',currency:'CRC',who:myName}}},
  budget:{title:'presupuesto mensual',fields:function(){return [
    {k:'cat',label:'Categoría de gasto',list:'cats',req:1,ph:'Ej.: Alimentación'},
    {k:'amount',label:'Presupuesto por mes',type:'number',req:1,pair:1},{k:'currency',label:'Moneda',type:'select',opts:CURS,pair:1}]},def:{currency:'CRC'}},
  invest:{title:'inversión',fields:function(){return [
    {k:'name',label:'Nombre',req:1,ph:'Ej.: ETF de acciones globales'},
    {k:'type',label:'Tipo',type:'select',opts:INVTYPES,pair:1},{k:'currency',label:'Moneda',type:'select',opts:CURS,pair:1},
    {k:'cost',label:'Lo aportado (costo)',type:'number',pair:1},{k:'value',label:'Valor actual',type:'number',pair:1},
    {k:'notes',label:'Notas',type:'textarea'}]},def:{type:'Acciones',currency:'CRC'}},
  liab:{title:'pasivo',fields:function(){return [
    {k:'name',label:'Deuda',req:1,ph:'Ej.: Hipoteca de la casa'},
    {k:'balance',label:'Saldo pendiente',type:'number',req:1,pair:1},{k:'currency',label:'Moneda',type:'select',opts:CURS,pair:1},
    {k:'payment',label:'Cuota mensual',type:'number',pair:1},{k:'payDay',label:'Día de pago (1 a 31)',type:'number',pair:1},
    {k:'end',label:'Termina',ph:'Ej.: 2036',},
    {k:'notes',label:'Notas',type:'textarea'}]},def:{currency:'CRC'}}
};
function openEntity(col,id,preset){
  var C=FORMS[col],cur=id?S[col].find(function(x){return x.id===id}):null;
  var def=typeof C.def==='function'?C.def():(C.def||{});
  openForm({title:(cur?'Editar ':'Nuevo ')+C.title,fields:C.fields(),hint:C.hint,values:cur||Object.assign({},def,preset||{}),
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
  function kpi(l,v,sub,cls){return kpiH(l,v,sub,cls)}
  function mlines(o){var k=Object.keys(o).filter(function(c){return o[c]!==0});if(!k.length)return '—';function f(c){return e((o[c]<0?'−':'')+money(Math.abs(o[c]),c))}return k.length===1?f(k[0]):k.map(function(c){return '<span class="ml">'+f(c)+'</span>'}).join('')}
  var resCls=Object.keys(res).length&&Object.keys(res).every(function(c){return res[c]>=0})?'good':(Object.keys(res).length?'warn':'');
  var k=[];
  if(isAdmin){
    var rows=txOf(curMonth),I=totalType(rows,'in'),E=totalType(rows,'out'),nw=netWorth(),has=totalA()||totalL();
    k.push(kpi('Patrimonio neto',e(fdc(nw)),has?'Activos '+fdc(totalA())+' − pasivos '+fdc(totalL()):'Registra activos y pasivos',has?(nw>=0?'good':'warn'):''));
    k.push(kpi('Resultado de '+monthName(curMonth).split(' ')[0],e(fdc(I-E)),'Ingresos '+fdc(I)+' · Gastos '+fdc(E),rows.length?(I-E>=0?'good':'warn'):''));
    k.push(kpi('Proyectos en ejecución',String(run.length),S.projects.length+' en total'));
    k.push(kpi('Tareas abiertas',String(openT.length),late.length?late.length+' vencida'+(late.length===1?'':'s'):'Ninguna vencida',late.length?'warn':''));
  }else{
    k.push(kpi('Proyectos en ejecución',String(run.length),S.projects.length+' en total'));
    k.push(kpi('Tareas abiertas',String(openT.length),late.length?late.length+' vencida'+(late.length===1?'':'s'):'Ninguna vencida',late.length?'warn':''));
    k.push(kpi('Resultado de proyectos',mlines(res),'Inversión, ingresos y valor actual',resCls));
    k.push(kpi('Gasto en activos',mlines(spent),'Mantenimiento y reparaciones'));
  }
  var kpis='<section class="kpis">'+k.join('')+'</section>';
  var fin='';
  if(isAdmin){
    var gs=S.goals.filter(function(g){return gStat(g)[0]!=='Cumplido'}).sort(function(a,b){return String(a.due||'9999').localeCompare(String(b.due||'9999'))}).slice(0,4);
    var goals='<div class="card"><h2>Objetivos en curso</h2>'+(gs.length?'<div class="list-r">'+gs.map(function(g){var t=gTarget(g),c=gCur(g),p=t>0?Math.min(1,c/t):0,st=gStat(g);return '<div class="lrow col"><div class="split"><span>'+e(g.name)+'</span><span class="chip '+st[1]+'">'+e(st[0])+'</span></div><div class="bar"><i style="width:'+(p*100).toFixed(1)+'%"></i></div><small>'+e(fd(c)+' de '+fd(t)+' · '+pct(p)+(g.due?' · Meta: '+fmtDate(g.due):''))+'</small></div>'}).join('')+'</div>':'<p class="note">Aún no hay objetivos. Créalos en la sección Objetivos.</p>')+'</div>';
    fin='<section class="grid two"><div class="card"><h2>Ingresos y gastos, últimos 6 meses</h2>'+bars6()+'</div>'+goals+'</section>';
  }
  var ag=alerts();
  S.tasks.forEach(function(t){if(!t.done&&t.due&&daysTo(t.due)<=21)ag.push({date:t.due,label:t.title,kind:'Tarea',sub:[projName(t.projectId),t.assignee].filter(Boolean).join(' · ')})});
  S.assets.forEach(function(a){var n=assetNext(a);if(n&&daysTo(n.nextDue)<=21)ag.push({date:n.nextDue,label:a.name+': '+(n.nextNote||'servicio'),kind:a.category||'Activo',sub:''})});
  S.clients.forEach(function(c){var n=clientNext(c);if(n&&daysTo(n.followUp)<=21)ag.push({date:n.followUp,label:'Contactar a '+c.name,kind:'Cliente',sub:n.summary||''})});
  ag.sort(function(a,b){return (a.date?0:-1)-(b.date?0:-1)||String(a.date||'').localeCompare(String(b.date||''))});
  var attn='<div class="card"><h2>Requiere atención</h2>'+(ag.length?'<div class="list-r">'+ag.slice(0,12).map(arowA).join('')+'</div>':'<p class="note">Nada vencido ni con fecha en los próximos 21 días.</p>')+'</div>';
  var runc='<div class="card"><h2>Proyectos en ejecución</h2>'+(run.length?'<div class="list-r">'+run.map(function(p){var n=openTasksOf(p.id).length;return '<div class="lrow col"><div class="split"><span>'+e(p.title)+'</span><span class="note">'+(+p.progress||0)+'%</span></div><div class="bar"><i style="width:'+(+p.progress||0)+'%"></i></div><small>'+e([p.owner||'Sin responsable',n+' tarea'+(n===1?'':'s')+' abierta'+(n===1?'':'s'),p.targetDate?'Meta: '+fmtDate(p.targetDate):''].filter(Boolean).join(' · '))+'</small></div>'}).join('')+'</div>':'<p class="note">Cambia el estado de un proyecto a «En ejecución» para verlo aquí.</p>')+'</div>';
  var pr=S.projects.filter(function(p){return projR(p).has}).sort(function(a,b){return projR(b).res-projR(a).res});
  var rent='<section class="sec"><h2>Rentabilidad de los proyectos</h2><div class="card">'+(pr.length?'<div class="list-r">'+pr.map(function(p){var r=projR(p);return '<div class="lrow"><div>'+e(p.title)+'<small>'+e(p.status||'')+' · Inversión '+e(money(r.inv,r.cur))+' · Ingresos '+e(money(r.inc,r.cur))+(r.val?' · Valor actual '+e(money(r.val,r.cur)):'')+'</small></div><span class="n '+(r.res>=0?'pos':'neg')+'">'+e(sgn(r.res,r.cur))+(r.roi==null?'':' <small class="inl">'+Math.round(r.roi*100)+'%</small>')+'</span></div>'}).join('')+'</div>':'<p class="note">Anota la inversión, los ingresos y el valor actual en cada proyecto (botón Editar) para ver su rentabilidad.</p>')+'<p class="note" style="margin-top:8px">Resultado = ingresos + valor actual − inversión.</p></div></section>';
  var ms=sortMeetings(meetStore.list()).slice(0,3);
  var recent='<section class="sec"><h2>Reuniones recientes</h2><div class="card">'+(ms.length?'<div class="list-r">'+ms.map(function(m){var s=cardSummary(m,110);return '<div class="lrow"><div><button type="button" class="linkish" data-act="meet-open" data-id="'+e(m.id)+'">'+e(meetingTitle(m))+'</button><small>'+e(fmtDate(m.date)+(s?' · '+s:''))+'</small></div></div>'}).join('')+'</div>':'<p class="note">Todavía no hay reuniones anotadas. Regístralas en la sección Reuniones, vinculadas a un proyecto.</p>')+'</div></section>';
  return kpis+fin+'<section class="grid two">'+attn+runc+'</section>'+recent+rent;
}

function vProyectos(){
  var rows=S.projects.filter(function(p){return !F.projState||p.status===F.projState});
  var ord={'En ejecución':0,'Planeado':1,'Idea':2,'Pausado':3,'Completado':4};
  rows.sort(function(a,b){return (ord[a.status]-ord[b.status])||String(a.title).localeCompare(b.title)});
  if(!rows.length)return empty('Aún no hay proyectos','Agrega el primero con sus objetivos esperados y una meta de fecha.');
  return '<div class="list">'+rows.map(function(p){
    var open=openTasksOf(p.id).length,r=projR(p);
    var cls=p.status==='En ejecución'?'':p.status==='Completado'?'ok':p.status==='Pausado'?'warn':'plain';
    return '<article class="item"><header><div><h3>'+e(p.title)+'</h3><div class="meta">'+(p.kind?'<span class="chip plain">'+e(p.kind)+'</span>':'')+(p.owner?'<span>Responsable: '+e(p.owner)+'</span>':'')+(p.startDate?'<span>Inicio: '+e(fmtDate(p.startDate))+'</span>':'')+(p.targetDate?'<span>Meta: '+e(fmtDate(p.targetDate))+'</span>':'')+'</div></div><div class="row"><span class="chip '+cls+'">'+e(p.status||'')+'</span><button class="mini" data-act="edit" data-col="projects" data-id="'+e(p.id)+'">Editar</button></div></header>'+
      (p.objectives?'<div class="meta" style="margin-top:8px">Objetivos esperados</div>'+nl2li(p.objectives):'')+
      (p.notes?'<p class="meta" style="margin:8px 0 0">'+e(p.notes)+'</p>':'')+
      '<div class="bar" title="Avance"><i style="width:'+(+p.progress||0)+'%"></i></div><div class="meta"><span>Avance '+(+p.progress||0)+'%</span></div>'+
      (r.has?'<div class="nums"><span>Inversión: <b>'+e(money(r.inv,r.cur))+'</b></span><span>Ingresos: <b>'+e(money(r.inc,r.cur))+'</b></span>'+(r.val?'<span>Valor actual: <b>'+e(money(r.val,r.cur))+'</b></span>':'')+'<span>Resultado: <b class="'+(r.res>=0?'pos':'neg')+'">'+e(sgn(r.res,r.cur))+'</b>'+(r.roi==null?'':' ('+Math.round(r.roi*100)+'%)')+'</span></div>':'')+
      '<div class="actions"><button class="mini" data-act="proj-tasks" data-id="'+e(p.id)+'">'+open+' tarea'+(open===1?'':'s')+' abierta'+(open===1?'':'s')+'</button><button class="mini" data-act="new" data-col="tasks" data-proj="'+e(p.id)+'">+ Tarea</button>'+
      '<button class="mini" data-act="proj-meetings" data-id="'+e(p.id)+'">'+meetCount(p.id)+(meetCount(p.id)===1?' reunión':' reuniones')+'</button><button class="mini" data-act="proj-new-meeting" data-id="'+e(p.id)+'">+ Reunión</button></div></article>'}).join('')+'</div>';
}

function taskRow(t){
  var proj=projName(t.projectId);
  return '<div class="task'+(t.done?' done':'')+'"><input type="checkbox" data-act="done" data-id="'+e(t.id)+'" aria-label="Marcar como hecho"'+(t.done?' checked':'')+'><div class="body"><div class="t"><b>'+e(t.title)+'</b></div><div class="meta">'+(proj?'<span>'+e(proj)+'</span>':'')+(t.assignee?'<span>'+e(t.assignee)+'</span>':'')+'</div>'+(t.notes?'<div class="meta">'+e(t.notes)+'</div>':'')+
    '<div class="actions">'+(t.due&&!t.done?dueChip(t.due):(t.due?'<span class="chip plain">'+e(fmtDate(t.due))+'</span>':''))+'<button class="mini" data-act="edit" data-col="tasks" data-id="'+e(t.id)+'">Editar</button></div></div></div>';
}
function tasksList(){
  var rows=S.tasks.filter(function(t){return (!F.taskProj||t.projectId===F.taskProj)&&(!F.taskWho||t.assignee===F.taskWho)&&(F.taskState==='all'||(F.taskState==='done'?t.done:!t.done))});
  if(!rows.length)return empty(F.taskState==='open'?'Sin tareas abiertas':'Nada que mostrar','Agrega una tarea, asígnala a alguien y ponle fecha límite.');
  var dated=rows.filter(function(t){return t.due}).sort(function(a,b){return a.due.localeCompare(b.due)});
  var undated=rows.filter(function(t){return !t.due});
  if(F.taskState==='done')return '<div class="list">'+rows.map(taskRow).join('')+'</div>';
  var late=dated.filter(function(t){return !t.done&&daysTo(t.due)<0}),rest=dated.filter(function(t){return t.done||daysTo(t.due)>=0});
  function g(title,a){return a.length?'<div class="group-title">'+title+' ('+a.length+')</div><div class="list">'+a.map(taskRow).join('')+'</div>':''}
  return g('Vencidos',late)+g('Con fecha',rest)+g('Sin fecha',undated);
}

function vActivosList(){
  var rows=S.assets.filter(function(a){return !F.assetCat||a.category===F.assetCat}).sort(function(a,b){return String(a.name).localeCompare(b.name)});
  if(!rows.length)return empty('Aún no hay activos','Registra el carro, la casa o las bicicletas, su valor de mercado y cada reparación con su costo.');
  return '<div class="list">'+rows.map(function(a){
    var logs=(a.logs||[]).map(function(l,i){return Object.assign({_i:i},l)}).sort(byDateDesc),nx=assetNext(a),tot=sums(a.logs||[],function(l){return l.cost});
    var inner='<ul class="sub-list">'+(logs.length?logs.map(function(l){return '<li><div><div class="date">'+e(fmtDate(l.date))+(l.provider?' · '+e(l.provider):'')+'</div><b>'+e(l.desc)+'</b>'+(l.nextDue?'<div class="meta">Próximo: '+e(l.nextNote||'servicio')+' · '+e(fmtDate(l.nextDue))+'</div>':'')+'</div><div class="row"><span>'+(l.cost?e(money(l.cost,l.currency)):'')+'</span><button class="mini" data-act="sub-edit" data-kind="logs" data-id="'+e(a.id)+'" data-i="'+l._i+'">Editar</button></div></li>'}).join(''):'<li class="meta">Sin registros todavía.</li>')+'</ul>';
    return '<article class="item"><header><div><h3>'+e(a.name)+'</h3><div class="meta"><span class="chip plain">'+e(a.category||'')+'</span>'+(a.details?'<span>'+e(a.details)+'</span>':'')+'</div></div><button class="mini" data-act="edit" data-col="assets" data-id="'+e(a.id)+'">Editar</button></header>'+
      (a.notes?'<p class="meta" style="margin:8px 0 0">'+e(a.notes)+'</p>':'')+
      (+a.value>0?'<div class="nums"><span>Valor de mercado: <b>'+e(money(a.value,a.currency))+'</b></span>'+(+a.cost>0?'<span>Costo: <b>'+e(money(a.cost,a.currency))+'</b></span>':'')+'</div>':'')+
      '<div class="nums"><span>Gastado: <b>'+e(moneyList(tot))+'</b></span><span>Registros: <b>'+logs.length+'</b></span>'+(logs[0]?'<span>Último: <b>'+e(fmtDate(logs[0].date))+'</b></span>':'')+'</div>'+
      (nx?'<div class="actions"><span>Próximo: <b>'+e(nx.nextNote||'servicio')+'</b></span>'+dueChip(nx.nextDue)+'</div>':'')+
      '<div class="actions"><button class="mini" data-act="sub-new" data-kind="logs" data-id="'+e(a.id)+'">+ Reparación o mantenimiento</button></div>'+
      detailsTag('as-'+a.id,'Historial ('+logs.length+')',inner)+'</article>'}).join('')+'</div>';
}

function vClientes(){
  var q=F.clientQ.toLowerCase();
  var rows=S.clients.filter(function(c){return (!q||[c.name,c.company,c.phone,c.email].join(' ').toLowerCase().indexOf(q)>=0)&&(!F.clientType||c.tipo===F.clientType)}).sort(function(a,b){return String(a.name).localeCompare(b.name)});
  if(!rows.length)return empty(S.clients.length?'Sin resultados':'Aún no hay clientes','Guarda sus datos, cada contacto que hagas y los negocios cerrados para ver la rentabilidad de la relación.');
  return '<div class="list">'+rows.map(function(c){
    var contacts=(c.contacts||[]).map(function(x,i){return Object.assign({_i:i},x)}).sort(byDateDesc),deals=(c.deals||[]).map(function(x,i){return Object.assign({_i:i},x)}).sort(byDateDesc);
    var rev=sums(deals,function(d){return d.revenue}),cost=sums(deals,function(d){return d.cost}),prof={};
    Object.keys(rev).concat(Object.keys(cost)).forEach(function(k){prof[k]=(rev[k]||0)-(cost[k]||0)});
    var margin=Object.keys(rev).length===1&&rev[Object.keys(rev)[0]]?Math.round(prof[Object.keys(rev)[0]]/rev[Object.keys(rev)[0]]*100)+'%':'';
    var last=contacts[0],nx=clientNext(c);
    var ci='<ul class="sub-list">'+(contacts.length?contacts.map(function(x){return '<li><div><div class="date">'+e(fmtDate(x.date))+' · '+e(x.type||'')+'</div>'+e(x.summary||'')+(x.followUp?'<div class="meta">Volver a contactar: '+e(fmtDate(x.followUp))+'</div>':'')+'</div><button class="mini" data-act="sub-edit" data-kind="contacts" data-id="'+e(c.id)+'" data-i="'+x._i+'">Editar</button></li>'}).join(''):'<li class="meta">Sin contactos registrados.</li>')+'</ul>';
    var di='<ul class="sub-list">'+(deals.length?deals.map(function(d){var p=(+d.revenue||0)-(+d.cost||0);return '<li><div><div class="date">'+e(fmtDate(d.date))+' · '+e(d.status||'')+'</div><b>'+e(d.desc)+'</b><div class="meta"><span>Ingreso '+e(d.revenue?money(d.revenue,d.currency):'—')+'</span><span>Costo '+e(d.cost?money(d.cost,d.currency):'—')+'</span><span>Utilidad '+e(money(p,d.currency))+'</span></div></div><button class="mini" data-act="sub-edit" data-kind="deals" data-id="'+e(c.id)+'" data-i="'+d._i+'">Editar</button></li>'}).join(''):'<li class="meta">Sin negocios registrados.</li>')+'</ul>';
    return '<article class="item"><header><div><h3>'+e(c.name)+'</h3><div class="meta">'+(c.tipo?'<span class="chip plain">'+e(c.tipo)+'</span>':'')+(c.stage?'<span class="chip '+(c.stage==='Activa'?'ok':c.stage==='Inactiva'?'plain':'warn')+'">'+e(c.stage)+'</span>':'')+(c.company?'<span>'+e(c.company)+'</span>':'')+(c.phone?'<span>'+e(c.phone)+'</span>':'')+(c.email?'<span>'+e(c.email)+'</span>':'')+(c.address?'<span>'+e(c.address)+'</span>':'')+(c.birthday?'<span>Cumpleaños: '+e(fmtDate(c.birthday))+'</span>':'')+'</div></div><button class="mini" data-act="edit" data-col="clients" data-id="'+e(c.id)+'">Editar</button></header>'+
      (c.notes?'<p class="meta" style="margin:8px 0 0">'+e(c.notes)+'</p>':'')+
      '<div class="nums"><span>Último contacto: <b>'+(last?e(fmtDate(last.date)):'nunca')+'</b></span><span>Negocios: <b>'+deals.length+'</b></span><span>Ingresos: <b>'+e(moneyList(rev))+'</b></span><span>Utilidad: <b>'+e(moneyList(prof))+'</b>'+(margin?' ('+margin+')':'')+'</span></div>'+
      (nx?'<div class="actions"><span>Seguimiento:</span>'+dueChip(nx.followUp)+'</div>':'')+
      '<div class="actions"><button class="mini" data-act="sub-new" data-kind="contacts" data-id="'+e(c.id)+'">+ Contacto</button><button class="mini" data-act="sub-new" data-kind="deals" data-id="'+e(c.id)+'">+ Negocio</button></div>'+
      detailsTag('cc-'+c.id,'Historial de contactos ('+contacts.length+')',ci)+detailsTag('cd-'+c.id,'Negocios y rentabilidad ('+deals.length+')',di)+'</article>'}).join('')+'</div>';
}

/* ---------- Finanzas de la familia (solo administradores) ---------- */
var RATE=510,DISP='CRC';
try{RATE=+localStorage.getItem('gf_rate')||510;DISP=localStorage.getItem('gf_disp')==='USD'?'USD':'CRC'}catch(x){}
var curMonth=TODAY.slice(0,7);
function conv(n,cur){n=+n||0;return cur==='USD'?n*RATE:n}
function fd(n){var v=Math.round(DISP==='USD'?n/RATE:n);return (v<0?'−':'')+(DISP==='USD'?'$':'₡')+Math.abs(v).toLocaleString(DISP==='USD'?'en-US':'es-CR')}
function fdc(n){var v=DISP==='USD'?n/RATE:n,a=Math.abs(v),s=(v<0?'−':'')+(DISP==='USD'?'$':'₡');if(a>=1e6)return s+(Math.round(a/1e5)/10).toLocaleString('es-CR')+' M';if(a>=1e3)return s+Math.round(a/1e3).toLocaleString('es-CR')+' mil';return s+Math.round(a).toLocaleString('es-CR')}
function pct(x,d){d=d||0;var k=Math.pow(10,d);return (Math.round(x*100*k)/k).toLocaleString('es-CR')+'%'}
function sumC(rows,f){return rows.reduce(function(s,r){return s+conv(f(r),r.currency)},0)}
function monthName(m){var p=m.split('-');return new Date(+p[0],+p[1]-1,1).toLocaleDateString('es-CR',{month:'long',year:'numeric'})}
function monthShort(m){var p=m.split('-');return new Date(+p[0],+p[1]-1,1).toLocaleDateString('es-CR',{month:'short'}).replace('.','')}
function monthsList(){var s={};s[curMonth]=1;S.tx.forEach(function(t){if(t.date)s[String(t.date).slice(0,7)]=1});return Object.keys(s).sort().reverse()}
function lastMonths(n){var out=[],d=new Date();for(var i=n-1;i>=0;i--){var x=new Date(d.getFullYear(),d.getMonth()-i,1);out.push(x.getFullYear()+'-'+pad(x.getMonth()+1))}return out}
function txOf(m){return S.tx.filter(function(t){return String(t.date||'').slice(0,7)===m})}
function totalType(rows,type){return sumC(rows.filter(function(t){return t.type===type}),function(t){return t.amount})}
function byCat(rows,type){var o={};rows.forEach(function(t){if(t.type===type){var k=t.cat||'Sin categoría';o[k]=(o[k]||0)+conv(t.amount,t.currency)}});return o}
function invVal(){return sumC(S.invest,function(i){return i.value})}
function invCost(){return sumC(S.invest,function(i){return i.cost})}
function assetsVal(){return sumC(S.assets,function(a){return a.value})}
function totalA(){return assetsVal()+invVal()}
function totalL(){return sumC(S.liab,function(l){return l.balance})}
function netWorth(){return totalA()-totalL()}
function passive(m){var c=byCat(txOf(m),'in');return (c['Alquiler']||0)+(c['Inversiones']||0)}
function niceTop(mx){var p=Math.pow(10,Math.floor(Math.log10(mx))),n=mx/p;return (n<=1?1:n<=2?2:n<=3?3:n<=6?6:10)*p}

/* Objetivos */
function gTarget(g){return conv(g.target,g.currency)}
function gCur(g){return g.kind==='Patrimonio neto'?netWorth():g.kind==='Ingreso pasivo mensual'?passive(curMonth):conv(g.current,g.currency)}
function monthsLeft(due){if(!due)return null;var d=parse(due),n=new Date();return Math.max(1,(d.getFullYear()-n.getFullYear())*12+d.getMonth()-n.getMonth())}
function gStat(g){
  var t=gTarget(g),c=gCur(g);
  if(t>0&&c>=t)return ['Cumplido','ok'];
  if(g.due&&daysTo(g.due)<0)return ['Vencido','bad'];
  if(g.kind&&g.kind!=='Manual')return ['En progreso',''];
  var ml=monthsLeft(g.due),pace=conv(g.pace,g.currency);
  if(ml&&pace>0)return pace>=(t-c)/ml?['En camino','ok']:['Atención','warn'];
  return ['Sin ritmo definido','plain'];
}
function goalCard(g){
  var t=gTarget(g),c=gCur(g),p=t>0?Math.min(1,c/t):0,st=gStat(g),ml=monthsLeft(g.due),auto=g.kind&&g.kind!=='Manual';
  var need=(!auto&&ml&&t>c)?(t-c)/ml:null;
  return '<article class="item"><header><div><h3>'+e(g.name)+'</h3><div class="meta">'+(g.who?'<span>'+e(g.who)+'</span>':'')+(g.due?'<span>Meta: '+e(fmtDate(g.due))+'</span>':'')+(auto?'<span>'+e(g.kind)+' (se calcula solo)</span>':'')+'</div></div><div class="row"><span class="chip '+st[1]+'">'+e(st[0])+'</span><button class="mini" data-act="edit" data-col="goals" data-id="'+e(g.id)+'">Editar</button></div></header>'+
    '<div class="bar"><i style="width:'+(p*100).toFixed(1)+'%"></i></div>'+
    '<div class="nums"><span><b>'+e(fd(c))+'</b> de '+e(fd(t))+'</span><span>'+pct(p)+'</span>'+(need!=null?'<span>Faltan <b>'+e(fd(need))+'</b> al mes</span>':'')+(+g.pace?'<span>Aportas <b>'+e(money(g.pace,g.currency))+'</b> al mes</span>':'')+'</div></article>';
}
function vObjetivos(){
  if(!S.goals.length)return empty('Aún no hay objetivos','Anota los de corto plazo (este año) y los de largo plazo: un fondo de emergencia, cancelar una deuda, el patrimonio que quieren alcanzar…');
  var ord=function(a,b){return String(a.due||'9999').localeCompare(String(b.due||'9999'))};
  function sec(h,t){var a=S.goals.filter(function(g){return (g.horizon||'Corto plazo')===h}).sort(ord);return a.length?'<section class="sec"><h2>'+t+'</h2><div class="list">'+a.map(goalCard).join('')+'</div></section>':''}
  return sec('Corto plazo','Corto plazo')+sec('Largo plazo','Largo plazo')+'<p class="note">El estado se calcula solo: si el aporte mensual no alcanza para llegar a la meta a tiempo, el objetivo pasa a «Atención». Los objetivos de patrimonio neto e ingreso pasivo se actualizan con los datos de Activos, Contabilidad e Inversiones.</p>';
}

/* Gráfico de barras: ingresos y gastos de 6 meses */
function bars6(){
  var ms=lastMonths(6),I=ms.map(function(m){return totalType(txOf(m),'in')}),E=ms.map(function(m){return totalType(txOf(m),'out')});
  var mx=Math.max.apply(null,I.concat(E));
  if(!(mx>0))return '<p class="note">Registra movimientos en Contabilidad para ver aquí los ingresos y gastos de los últimos 6 meses.</p>';
  var W=540,H=230,L=60,R=8,T=12,B=30,top=niceTop(mx),ph=H-T-B,gw=(W-L-R)/6,bw=Math.min(26,gw/2-5),s='';
  for(var k=0;k<=3;k++){var yy=T+ph*(1-k/3);s+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+yy+'" y2="'+yy+'" stroke="var(--line)"/><text class="tx" x="'+(L-8)+'" y="'+(yy+4)+'" text-anchor="end">'+e(fdc(top*k/3))+'</text>'}
  ms.forEach(function(m,i){var cx=L+gw*i+gw/2,hi=ph*I[i]/top,he=ph*E[i]/top,y0=H-B;s+='<rect x="'+(cx-bw-2)+'" y="'+(y0-hi)+'" width="'+bw+'" height="'+hi+'" rx="3" fill="var(--c1)"/><rect x="'+(cx+2)+'" y="'+(y0-he)+'" width="'+bw+'" height="'+he+'" rx="3" fill="var(--c2)"/><text class="tx" x="'+cx+'" y="'+(H-10)+'" text-anchor="middle">'+e(monthShort(m))+'</text>'});
  return '<svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Ingresos y gastos de los últimos seis meses">'+s+'</svg><div class="legend"><span><i style="background:var(--c1)"></i>Ingresos</span><span><i style="background:var(--c2)"></i>Gastos</span></div>';
}
function donut(groups){
  var tot=groups.reduce(function(s,g){return s+g.v},0);if(!(tot>0))return '';
  var R=54,C=2*Math.PI*R,off=0,s='';
  groups.forEach(function(g,i){var len=g.v/tot*C,dash=Math.max(0,len-2);s+='<circle r="'+R+'" cx="70" cy="70" fill="none" stroke="var(--c'+(i%5+1)+')" stroke-width="22" stroke-dasharray="'+dash.toFixed(2)+' '+(C-dash).toFixed(2)+'" stroke-dashoffset="'+(-off).toFixed(2)+'" transform="rotate(-90 70 70)"/>';off+=len});
  return '<svg class="donut" viewBox="0 0 140 140" role="img" aria-label="Distribución del portafolio por tipo">'+s+'<text class="dn" x="70" y="68" text-anchor="middle">'+e(fdc(tot))+'</text><text class="tx" x="70" y="84" text-anchor="middle">portafolio</text></svg>';
}
function kpiH(l,v,sub,cls){return '<div class="kpi'+(cls?' '+cls:'')+'"><div class="l">'+e(l)+'</div><div class="v">'+v+'</div><div class="s">'+e(sub)+'</div></div>'}

/* Contabilidad */
function vContabilidad(){
  var m=F.month||curMonth,rows=txOf(m),I=totalType(rows,'in'),E=totalType(rows,'out'),ci=byCat(rows,'in'),ce=byCat(rows,'out');
  function srows(c){var k=Object.keys(c).sort(function(a,b){return c[b]-c[a]});return k.length?k.map(function(x){return '<div class="srow"><span>'+e(x)+'</span><span class="n">'+e(fd(c[x]))+'</span></div>'}).join(''):'<p class="note">Sin movimientos.</p>'}
  var stmt='<div class="card stmt"><h2>Estado de resultados de '+e(monthName(m))+'</h2><h3>Ingresos</h3>'+srows(ci)+'<div class="srow tot"><span>Total de ingresos</span><span class="n">'+e(fd(I))+'</span></div><h3>Gastos</h3>'+srows(ce)+'<div class="srow tot"><span>Total de gastos</span><span class="n">'+e(fd(E))+'</span></div><div class="srow tot"><span>Resultado del mes</span><span class="n '+(I-E>=0?'pos':'neg')+'">'+e(fd(I-E))+'</span></div></div>';
  var buds=S.budget.slice().sort(function(a,b){return String(a.cat).localeCompare(String(b.cat))}).map(function(b){
    var cap=conv(b.amount,b.currency),sp=ce[b.cat]||0,p=cap>0?sp/cap:0;
    return '<div class="bud"><span>'+e(b.cat)+'</span><div class="bar'+(p>=1?' bad':p>=.9?' warn':'')+'"><i style="width:'+Math.min(100,p*100).toFixed(1)+'%"></i></div><span class="t">'+e(fdc(sp))+' / '+e(fdc(cap))+' <button class="mini" data-act="edit" data-col="budget" data-id="'+e(b.id)+'" aria-label="Editar presupuesto de '+e(b.cat)+'">Editar</button></span></div>'}).join('');
  var bud='<div class="card"><h2>Presupuesto contra gasto real</h2>'+(buds||'<p class="note">Fija un presupuesto mensual por categoría con el botón «+ Presupuesto» para ver cuánto llevan gastado.</p>')+(buds?'<p class="note" style="margin-top:8px">Amarillo desde el 90% del presupuesto; rojo si lo supera.</p>':'')+'</div>';
  var tx=rows.slice().sort(function(a,b){return String(b.date).localeCompare(String(a.date))||(b.createdAt||0)-(a.createdAt||0)});
  var trs=tx.map(function(t){return '<tr><td>'+e(fmtDate(t.date))+'</td><td>'+e(t.desc)+'<span class="note m-only">'+e([t.cat,t.who].filter(Boolean).join(' · '))+'</span></td><td class="hm"><span class="chip plain">'+e(t.cat||'')+'</span></td><td class="hm">'+e(t.who||'')+'</td><td class="n '+(t.type==='in'?'pos':'')+'">'+(t.type==='in'?'+':'−')+e(money(t.amount,t.currency))+'</td><td><button class="mini" data-act="edit" data-col="tx" data-id="'+e(t.id)+'" aria-label="Editar movimiento">Editar</button></td></tr>'}).join('');
  var table='<section class="card"><h2>Movimientos de '+e(monthName(m))+'</h2>'+(tx.length?'<div class="scroll"><table class="tbl"><thead><tr><th>Fecha</th><th>Descripción</th><th class="hm">Categoría</th><th class="hm">Quién</th><th class="n">Monto</th><th></th></tr></thead><tbody>'+trs+'</tbody></table></div>':'<p class="note">Aún no hay movimientos en este mes. Usa «+ Movimiento» para registrar un ingreso o un gasto.</p>')+'</section>';
  return '<section class="grid two">'+stmt+bud+'</section>'+table+'<p class="note">Los totales se muestran en '+(DISP==='USD'?'dólares':'colones')+' al tipo de cambio de '+RATE+' colones por dólar; cada movimiento conserva su moneda original.</p>';
}

/* Inversiones */
function vInversiones(){
  if(!S.invest.length)return empty('Aún no hay inversiones','Registra cada posición con lo que aportaron y su valor actual: ETFs, certificados, fondos, acciones…');
  var tot=invVal(),cost=invCost(),gain=tot-cost,divs=byCat(txOf(curMonth),'in')['Inversiones']||0;
  var kp='<section class="kpis">'+kpiH('Valor del portafolio',e(fdc(tot)),'Valor actual anotado')+kpiH('Aportado',e(fdc(cost)),'Costo de las posiciones')+kpiH('Ganancia',e(fdc(gain)),cost>0?(gain>=0?'+':'−')+pct(Math.abs(gain/cost),1)+' sobre lo aportado':'',gain>=0?'good':'warn')+kpiH('Ingreso por inversiones',e(fdc(divs)),'Este mes, desde Contabilidad')+'</section>';
  var g={};S.invest.forEach(function(i){var k=i.type||'Otro';g[k]=(g[k]||0)+conv(i.value,i.currency)});
  var groups=Object.keys(g).sort(function(a,b){return g[b]-g[a]}).map(function(k){return {k:k,v:g[k]}});
  var leg=groups.map(function(x,i){return '<div class="srow"><span><span class="legend" style="display:inline"><i style="background:var(--c'+(i%5+1)+')"></i></span>'+e(x.k)+'</span><span class="n">'+(tot>0?pct(x.v/tot):'')+'</span></div>'}).join('');
  var trs=S.invest.slice().sort(function(a,b){return conv(b.value,b.currency)-conv(a.value,a.currency)}).map(function(x){var c=conv(x.cost,x.currency),v=conv(x.value,x.currency),r=c>0?v/c-1:null;return '<tr><td>'+e(x.name)+'<br><span class="note">'+e(x.type||'')+'</span></td><td class="n">'+e(money(x.cost||0,x.currency))+'</td><td class="n">'+e(money(x.value||0,x.currency))+'</td><td class="n '+(r==null?'':r>=0?'pos':'neg')+'">'+(r==null?'—':(r>=0?'+':'−')+pct(Math.abs(r),1))+'</td><td class="n">'+(tot>0?pct(v/tot):'')+'</td><td><button class="mini" data-act="edit" data-col="invest" data-id="'+e(x.id)+'" aria-label="Editar inversión">Editar</button></td></tr>'}).join('');
  return kp+'<section class="card"><h2>Distribución por tipo</h2><div class="stack">'+donut(groups)+'<div class="list-r" style="flex:1;min-width:240px">'+leg+'</div></div></section>'+
    '<section class="card"><h2>Posiciones</h2><div class="scroll"><table class="tbl"><thead><tr><th>Inversión</th><th class="n">Costo</th><th class="n">Valor</th><th class="n">Rend.</th><th class="n">Peso</th><th></th></tr></thead><tbody>'+trs+'</tbody></table></div></section>'+
    '<p class="note">Gestión ordena y muestra la información de las inversiones de la familia; no recomienda qué comprar ni vender. Actualiza el valor de cada posición cuando quieras ver el rendimiento al día.</p>';
}

/* Activos y pasivos (el administrador ve además el balance de la familia) */
function vActivos(){
  var base=vActivosList();
  if(!isAdmin)return base;
  var ta=totalA(),tl=totalL(),n=ta-tl,cats={};
  S.assets.forEach(function(a){if(+a.value>0){var k=a.category||'Otro';cats[k]=(cats[k]||0)+conv(a.value,a.currency)}});
  if(invVal()>0)cats['Inversiones']=invVal();
  var keys=Object.keys(cats).sort(function(a,b){return cats[b]-cats[a]});
  var stack=ta>0?'<section class="card"><h2>De qué está hecho el patrimonio</h2><div class="stackbar">'+keys.map(function(k,i){return '<i title="'+e(k)+'" style="width:'+(cats[k]/ta*100).toFixed(2)+'%;background:var(--c'+(i%5+1)+')"></i>'}).join('')+'</div><div class="legend">'+keys.map(function(k,i){return '<span><i style="background:var(--c'+(i%5+1)+')"></i>'+e(k)+' '+pct(cats[k]/ta)+'</span>'}).join('')+'</div></section>':'';
  var kp='<section class="kpis">'+kpiH('Activos',e(fdc(ta)),'A valor de mercado, con inversiones')+kpiH('Pasivos',e(fdc(tl)),'Cuota mensual total: '+fdc(sumC(S.liab,function(l){return l.payment})))+kpiH('Patrimonio neto',e(fdc(n)),ta>0?'Deuda sobre activos: '+pct(tl/ta):'Anota el valor de sus activos',n>0?'good':n<0?'warn':'')+'</section>';
  var nov=S.assets.filter(function(a){return !(+a.value>0)}).length;
  var lrs=S.liab.slice().sort(function(a,b){return conv(b.balance,b.currency)-conv(a.balance,a.currency)}).map(function(l){return '<tr><td>'+e(l.name)+'</td><td class="n">'+e(money(l.balance||0,l.currency))+'</td><td class="n">'+(l.payment?e(money(l.payment,l.currency)):'—')+'</td><td>'+e([l.payDay?'día '+l.payDay:'',l.end?'termina '+l.end:''].filter(Boolean).join(' · '))+'</td><td><button class="mini" data-act="edit" data-col="liab" data-id="'+e(l.id)+'" aria-label="Editar pasivo">Editar</button></td></tr>'}).join('');
  var pas='<section class="card"><h2>Pasivos</h2>'+(S.liab.length?'<div class="scroll"><table class="tbl"><thead><tr><th>Deuda</th><th class="n">Saldo</th><th class="n">Cuota</th><th>Pago</th><th></th></tr></thead><tbody>'+lrs+'</tbody><tfoot><tr><td>Total</td><td class="n">'+e(fd(tl))+'</td><td class="n">'+e(fd(sumC(S.liab,function(l){return l.payment})))+'</td><td></td><td></td></tr></tfoot></table></div>':'<p class="note">Registra las deudas (hipoteca, préstamos, tarjetas) con su saldo y su cuota mensual con el botón «+ Pasivo».</p>')+'</section>';
  return kp+stack+pas+'<section class="sec"><h2>Activos y mantenimiento</h2>'+(nov?'<p class="note" style="margin-bottom:8px">'+nov+' activo'+(nov===1?'':'s')+' sin valor de mercado: no entran en el patrimonio. Edítalos para anotar su valor.</p>':'')+base+'</section>';
}

/* Alertas automáticas */
function alerts(){
  var out=[];if(!isAdmin)return out;
  var ce=byCat(txOf(curMonth),'out');
  S.budget.forEach(function(b){var cap=conv(b.amount,b.currency),sp=ce[b.cat]||0;if(cap>0&&sp/cap>=.9)out.push({label:'Presupuesto de '+b.cat,kind:'Presupuesto',sub:fd(sp)+' de '+fd(cap)+' este mes',chip:'<span class="chip '+(sp>=cap?'bad':'warn')+'">'+pct(sp/cap)+'</span>'})});
  S.liab.forEach(function(l){
    var pd=+l.payDay;if(!pd||!l.payment)return;
    var now=parse(TODAY),dt=new Date(now.getFullYear(),now.getMonth(),pd);if(dt<now)dt=new Date(now.getFullYear(),now.getMonth()+1,pd);
    var dd=Math.round((dt-now)/864e5);
    if(dd<=5)out.push({label:'Pago de '+l.name,kind:'Deuda',sub:money(l.payment,l.currency),chip:'<span class="chip '+(dd<=1?'warn':'plain')+'">'+(dd===0?'Hoy':dd===1?'Mañana':'En '+dd+' días')+'</span>'});
  });
  S.clients.forEach(function(c){
    if(c.stage!=='Cotización enviada')return;
    var last=(c.contacts||[]).slice().sort(byDateDesc)[0],ref=last?last.date:(c.createdAt?ymd(new Date(c.createdAt)):null);
    if(ref&&daysTo(ref)<=-7)out.push({label:'Dar seguimiento a '+c.name,kind:'Cliente',sub:'Cotización enviada, sin contacto desde '+fmtDate(ref),chip:'<span class="chip warn">'+Math.abs(daysTo(ref))+' días</span>'});
  });
  return out;
}
function arowA(x){return '<div class="lrow"><div>'+e(x.label)+'<small>'+e([x.kind,x.sub].filter(Boolean).join(' · '))+'</small></div><span class="n">'+(x.chip||dueChip(x.date))+'</span></div>'}
function vTareas(){
  var al=alerts(),card=isAdmin?'<div class="card"><h2>Alertas automáticas</h2>'+(al.length?'<div class="list-r">'+al.map(arowA).join('')+'</div>':'<p class="note">Todo en orden: ningún presupuesto cerca del límite, ningún pago de deuda en los próximos 5 días y ninguna cotización sin seguimiento.</p>')+'<p class="note" style="margin-top:8px">Se calculan solas al abrir Gestión (presupuestos desde el 90%, pagos de deudas a 5 días, cotizaciones sin contacto en 7 días). Aún no envían correos ni avisos al celular.</p></div>':'';
  return card+tasksList();
}

/* Proyecto Faminanzas: se carga con un botón, una sola vez */
var SEED_TASKS=[
  ['Definir el perfil de la familia ideal y los criterios para elegir a quién entrevistar','2026-12-23','Ej.: familias con negocio propio, inmuebles en alquiler o inversiones, y ganas de ordenar sus finanzas.'],
  ['Redactar el guion de entrevista','2026-12-30','Cómo manejan hoy el dinero, qué les cuesta más, qué herramientas usan y cuánto pagarían por resolverlo.'],
  ['Registrar los activos, pasivos e inversiones de nuestra familia en Gestión','2027-01-08','Poner en práctica los módulos con datos reales antes de las entrevistas.'],
  ['Armar la lista de 15 familias candidatas','2027-01-08',''],
  ['Agendar las entrevistas','2027-01-13','Reservar 45 minutos por familia.'],
  ['Definir los objetivos de corto y largo plazo de nuestra familia','2027-01-15',''],
  ['Entrevistas 1 a 5','2027-01-23',''],
  ['Registrar los ingresos y gastos de enero y fijar los presupuestos','2027-02-05','Cerrar enero en Contabilidad y revisar las alertas automáticas.'],
  ['Entrevistas 6 a 10','2027-02-06',''],
  ['Entrevistas 11 a 15 (si ya hay claridad, pueden ser menos)','2027-02-13',''],
  ['Resumir los hallazgos: problemas, módulos más pedidos y disposición a pagar','2027-02-20',''],
  ['Elegir el nombre comercial y revisar que el dominio esté libre','2027-02-27','Candidatos: FDF, Faminanzas, Faminodi, NFF, CFF, CEF.'],
  ['Definir los módulos del piloto y el precio','2027-03-06',''],
  ['Revisar con un abogado el manejo de datos personales y los términos de uso','2027-03-13','Considerar la Ley 8968 de protección de datos personales de Costa Rica.'],
  ['Invitar a 2 o 3 familias al piloto','2027-03-20',''],
  ['Iniciar el piloto','2027-03-31','']
];
async function seedFaminanzas(){
  if(!requireWrite())return;
  if(S.projects.some(function(p){return p.id==='faminanzas'}))return;
  if(!confirm('Se creará el proyecto Faminanzas con '+SEED_TASKS.length+' tareas y sus fechas, desde hoy hasta el 31 de marzo de 2027. ¿Continuar?'))return;
  var who=myName||'Daniel';
  var ok=await write('projects','faminanzas',{title:'Faminanzas: validar con familias y lanzar el piloto',status:'En ejecución',owner:who,startDate:TODAY,targetDate:'2027-03-31',progress:0,currency:'CRC',kind:'Negocio',
    objectives:'Entrevistar a 10 o 15 familias antes del 13 de febrero de 2027\nPoner en práctica los módulos con los datos de nuestra familia\nElegir el nombre comercial, los módulos y el precio del piloto\nIniciar el piloto con 2 o 3 familias antes del 31 de marzo de 2027',
    notes:'Producto: aplicación para que una familia lleve sus finanzas como una empresa (objetivos, contabilidad, inversiones, activos y pasivos, clientes, proyectos y tareas), con asesoría humana.'});
  if(!ok)return;
  for(var i=0;i<SEED_TASKS.length;i++){var t=SEED_TASKS[i];await write('tasks','faminanzas-'+pad(i+1),{title:t[0],projectId:'faminanzas',assignee:who,due:t[1],done:false,notes:t[2]})}
  toast('Proyecto Faminanzas creado con '+SEED_TASKS.length+' tareas');
}

/* Reuniones: el módulo dibuja todo su contenido; aquí solo se monta y se desmonta */
function meetCtx(){return {store:meetStore,
  projects:function(){return S.projects.map(function(p){return {id:p.id,title:p.title}})},
  people:whoList,me:function(){return myName},canWrite:function(){return canWrite},toast:toast}}
function unmountMeetings(){if(meet.api){meet.api.destroy();meet.api=null;meet.root=null}}
function paintMeetings(){
  var main=$('#main');
  if(meet.api&&meet.root&&main.contains(meet.root)){meet.api.refresh();return}
  unmountMeetings();
  main.innerHTML='<div id="mt-root"></div>';
  meet.root=$('#mt-root');meet.api=mountMeetings(meet.root,meetCtx());
  var p=meet.pending;meet.pending=null;
  if(p){if(p.open)meet.api.open(p.open);else if(p.create)meet.api.create(p.create);else if(p.filter)meet.api.filter(p.filter)}
}
meetStore.subscribe(function(){if((tab==='proyectos'||tab==='tablero')&&$('#modal').hidden&&started)paint(true)});

var VIEWS={
  reuniones:{tool:function(){return ''},list:function(){return ''}},
  tablero:{tool:function(){return ''},list:vTablero},
  objetivos:{tool:function(){return '<span class="sp"></span>'+newBtn('goals','Objetivo')},list:vObjetivos},
  contabilidad:{tool:function(){return '<select data-filter="month" aria-label="Mes">'+selOpts(monthsList().map(function(m){return [m,monthName(m)]}),F.month||curMonth)+'</select><span class="sp"></span><button class="btn" data-act="new" data-col="budget">+ Presupuesto</button>'+newBtn('tx','Movimiento')},list:vContabilidad},
  inversiones:{tool:function(){return '<span class="sp"></span>'+newBtn('invest','Inversión')},list:vInversiones},
  activos:{tool:function(){return '<select data-filter="assetCat" aria-label="Categoría">'+selOpts([['','Todas las categorías']].concat(CATS),F.assetCat)+'</select><span class="sp"></span>'+(isAdmin?'<button class="btn" data-act="new" data-col="liab">+ Pasivo</button>':'')+newBtn('assets','Activo')},list:vActivos},
  clientes:{tool:function(){return '<input type="search" id="cq" data-filter="clientQ" placeholder="Buscar cliente" value="'+e(F.clientQ)+'" aria-label="Buscar cliente"><select data-filter="clientType" aria-label="Tipo de contacto">'+selOpts([['','Todos los tipos']].concat(CTYPES),F.clientType)+'</select><span class="sp"></span>'+newBtn('clients','Cliente')},list:vClientes},
  proyectos:{tool:function(){return '<select id="fp" data-filter="projState" aria-label="Estado">'+selOpts([['','Todos los estados']].concat(STATES),F.projState)+'</select><span class="sp"></span>'+(S.projects.some(function(p){return p.id==='faminanzas'})?'':'<button class="btn" data-act="seed">Cargar proyecto Faminanzas</button>')+newBtn('projects','Proyecto')},list:vProyectos},
  tareas:{tool:function(){return '<select data-filter="taskState" aria-label="Mostrar">'+selOpts([['open','Abiertos'],['done','Hechos'],['all','Todos']],F.taskState)+'</select><select data-filter="taskProj" aria-label="Proyecto">'+selOpts(projOpts().map(function(o,i){return i?o:['','Todos los proyectos']}),F.taskProj)+'</select><select data-filter="taskWho" aria-label="Responsable">'+selOpts([['','Todos']].concat(whoList()),F.taskWho)+'</select><span class="sp"></span>'+newBtn('tasks','Tarea')},list:vTareas}
};

function catlist(){return '<datalist id="cats">'+EXPCAT.concat(INCAT).map(function(n){return '<option value="'+e(n)+'">'}).join('')+'</datalist>'}
function visibleTabs(){return TABS.filter(function(t){return isAdmin||!ADMIN_TABS[t[0]]})}
function paintNav(){
  var late=S.tasks.filter(function(t){return !t.done&&t.due&&daysTo(t.due)<0}).length;
  $('#nav').innerHTML=visibleTabs().map(function(t){return '<button class="nv" data-act="tab" data-tab="'+t[0]+'"'+(t[0]===tab?' aria-current="page"':'')+'><svg viewBox="0 0 24 24" aria-hidden="true">'+ICONS[t[0]]+'</svg><span>'+tabLabel(t)+'</span>'+(t[0]==='tareas'&&late?'<span class="badge" title="Vencidas">'+late+'</span>':'')+'</button>'}).join('');
  var fx=$('#fx');fx.hidden=!isAdmin;
  if(isAdmin)fx.innerHTML='<div class="seg" role="group" aria-label="Moneda de los totales"><button type="button" data-act="cur" data-v="CRC" aria-pressed="'+(DISP==='CRC')+'">₡ Colones</button><button type="button" data-act="cur" data-v="USD" aria-pressed="'+(DISP==='USD')+'">$ Dólares</button></div><button type="button" class="mini" data-act="rate">Tipo de cambio: ₡'+RATE+'</button>';
}
function paint(full){
  paintNav();$('#title').textContent=titleOf(tab)||'';document.title=(titleOf(tab)||'Gestión')+' · Gestión familiar';
  if(tab==='reuniones'){paintMeetings();return}
  unmountMeetings();
  var v=VIEWS[tab],main=$('#main');
  if(full||!$('#list')){main.innerHTML=(v.tool()?'<div class="toolbar">'+v.tool()+'</div>':'')+'<div id="list"></div>'+datalist()+catlist()}
  else{var dlst=$('#who');if(dlst)dlst.outerHTML=datalist()}
  $('#list').innerHTML=v.list();
}
function go(t){
  if(t==='reuniones'&&tab==='reuniones'&&meet.api){meet.api.home();return}   // pulsar de nuevo «Reuniones» vuelve a la lista
  tab=t;try{history.replaceState(null,'','#'+t)}catch(x){location.hash=t}paint(true);window.scrollTo(0,0)}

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
  else if(a==='seed')seedFaminanzas();
  else if(a==='cur'){DISP=d.v==='USD'?'USD':'CRC';try{localStorage.setItem('gf_disp',DISP)}catch(x){}paint(true)}
  else if(a==='rate'){var r=prompt('Tipo de cambio: colones por cada dólar',RATE),nr=parseFloat(String(r||'').replace(',','.'));if(nr>0){RATE=nr;try{localStorage.setItem('gf_rate',String(nr))}catch(x){}paint(true)}}
  else if(a==='proj-tasks'){F.taskProj=d.id;F.taskState='open';F.taskWho='';go('tareas')}
  else if(a==='proj-meetings'){meet.pending={filter:{proj:d.id}};go('reuniones')}
  else if(a==='proj-new-meeting'){if(!requireWrite())return;meet.pending={create:{projectIds:[d.id]}};go('reuniones')}
  else if(a==='meet-open'){meet.pending={open:d.id};go('reuniones')}
});
function requireWrite(){if(!canWrite){toast('Tu acceso es de solo lectura. Pide permiso de colaborador.');return false}return true}

/* ---------- Boot ---------- */
function colNames(){return Object.keys(COLS).filter(function(c){return isAdmin||!ADMIN_COLS[c]})}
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
function stopData(){unmountMeetings();meetStore.stop();unsubs.forEach(function(u){try{u()}catch(x){}});unsubs=[];started=false;Object.keys(COLS).forEach(function(c){S[c]=[]});loaded={};isAdmin=false}
function startData(user,member){
  if(started)return;started=true;isAdmin=member.admin===true;
  $('#login').hidden=true;
  $('#whoami').textContent=user.email||'';$('#signout').hidden=false;
  if(!isAdmin&&ADMIN_TABS[tab])tab='tablero';
  meetStore.start();
  paint(true);
  var timer=setTimeout(function(){if(Object.keys(loaded).length<colNames().length)$('#status').textContent='No se alcanzó la base de datos todavía. Los datos pueden estar desactualizados.'},10000);
  colNames().forEach(function(c){
    gfWatch(PREFIX+c,function(rows,fromCache){
      S[c]=rows;
      if(!fromCache){loaded[c]=1;clearTimeout(timer)}
      setStatus();paint(((c==='projects'&&(tab==='tareas'||tab==='proyectos'))||(c==='tx'&&tab==='contabilidad'))&&$('#modal').hidden);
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
window.addEventListener('hashchange',function(){var t=location.hash.slice(1);t=ALIAS[t]||t;if(VIEWS[t]&&t!==tab&&(isAdmin||!ADMIN_TABS[t])){tab=t;paint(true)}});
boot();
