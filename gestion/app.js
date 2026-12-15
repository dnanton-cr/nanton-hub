// Gestión familiar. Usa solo las funciones de js/store.js; no habla con Firebase directamente.
import { FIREBASE_ENABLED } from "../js/config.js";
import { gfWatch, gfSave, gfRemove, signIn, signOutUser, onUser, getMember } from "../js/store.js";

'use strict';

'use strict';
var TABS=[['resumen','Resumen'],['proyectos','Proyectos'],['pendientes','Pendientes'],['activos','Activos'],['clientes','Clientes'],['notas','Notas']];
var COLS={projects:[],assets:[],notes:[],clients:[],tasks:[]};
var S=COLS, dl=null, canWrite=true, isAdmin=false, tab='resumen';
var PREFIX='gf_';
var F={taskProj:'',taskState:'open',taskWho:'',noteProj:'',noteQ:'',clientQ:'',assetCat:'',projState:''};
var openSet=new Set(), calMap={}, loaded={}, myName='';
try{myName=localStorage.getItem('gf_name')||''}catch(x){}
var STATES=['Idea','Planeado','En ejecución','Pausado','Completado'];
var CATS=['Vehículo','Casa','Bicicleta','Electrodoméstico','Otro'];
var CONTACT_TYPES=['Llamada','WhatsApp','Correo','Reunión','Visita','Otro'];
var ALERTS=[['','Sin alerta'],['0','A la hora del evento'],['60','1 hora antes'],['1440','1 día antes'],['10080','1 semana antes']];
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

/* ---------- Calendar helpers ---------- */
function compact(d){return d.replace(/-/g,'')}
function addDay(s,n){var d=parse(s);d.setDate(d.getDate()+n);return ymd(d)}
function gcalUrl(it){
  var dates;
  if(it.time){var st=compact(it.date)+'T'+it.time.replace(':','')+'00';var h=parseInt(it.time,10);var en=compact(it.date)+'T'+pad(Math.min(h+1,23))+it.time.slice(3,5)+'00';dates=st+'/'+en}
  else dates=compact(it.date)+'/'+compact(addDay(it.date,1));
  return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text='+encodeURIComponent(it.title)+'&dates='+dates+'&ctz=America%2FCosta_Rica&details='+encodeURIComponent(it.details||'Creado desde Gestión Familiar');
}
function icsEsc(t){return String(t||'').replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\r?\n/g,'\\n')}
function buildIcs(items){
  var now=new Date(),stamp=now.getUTCFullYear()+pad(now.getUTCMonth()+1)+pad(now.getUTCDate())+'T'+pad(now.getUTCHours())+pad(now.getUTCMinutes())+pad(now.getUTCSeconds())+'Z';
  var L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Gestion Familiar//ES','CALSCALE:GREGORIAN'];
  items.forEach(function(it){
    L.push('BEGIN:VEVENT','UID:'+it.key+'@gestion-familiar','DTSTAMP:'+stamp);
    if(it.time){var h=parseInt(it.time,10);L.push('DTSTART:'+compact(it.date)+'T'+it.time.replace(':','')+'00','DTEND:'+compact(it.date)+'T'+pad(Math.min(h+1,23))+it.time.slice(3,5)+'00')}
    else L.push('DTSTART;VALUE=DATE:'+compact(it.date),'DTEND;VALUE=DATE:'+compact(addDay(it.date,1)));
    L.push('SUMMARY:'+icsEsc(it.title));
    if(it.details)L.push('DESCRIPTION:'+icsEsc(it.details));
    if(it.alert!==''&&it.alert!=null){
      var m=+it.alert, off=it.time?-m:(540-m);
      L.push('BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+icsEsc(it.title),'TRIGGER'+(off<0?':-PT'+(-off):':PT'+off)+'M','END:VALARM');
    }
    L.push('END:VEVENT');
  });
  L.push('END:VCALENDAR');
  return L.join('\r\n');
}
function calBtns(it){
  if(!it||!it.date)return '';
  calMap[it.key]=it;
  return '<a class="mini" target="_blank" rel="noopener" href="'+e(gcalUrl(it))+'">Google Calendar</a>'+(dl?' <button class="mini" data-act="ics" data-key="'+e(it.key)+'">Archivo .ics</button>':'');
}
function taskCal(t){return {key:'t-'+t.id,title:t.title,date:t.due,time:t.time||'',alert:t.alert==null?'':t.alert,details:[t.projectId?'Proyecto: '+projName(t.projectId):'',t.assignee?'Responsable: '+t.assignee:'',t.notes||''].filter(Boolean).join('\n')}}
function assetNext(a){var best=null;(a.logs||[]).forEach(function(l){if(l.nextDue&&(!best||String(l.date)>=String(best.date)))best=l});return best}
function assetCal(a){var n=assetNext(a);return n?{key:'a-'+a.id,title:a.name+': '+(n.nextNote||'servicio'),date:n.nextDue,time:'',alert:'1440',details:'Activo: '+a.name}:null}
function clientNext(c){var best=null;(c.contacts||[]).forEach(function(l){if(l.followUp&&(!best||String(l.date)>=String(best.date)))best=l});return best}
function clientCal(c){var n=clientNext(c);return n?{key:'c-'+c.id,title:'Contactar a '+c.name,date:n.followUp,time:'',alert:'0',details:n.summary||''}:null}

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
    {k:'objectives',label:'Objetivos esperados (uno por línea)',type:'textarea',ph:'Ej.: Alquilar el cuarto antes de febrero'},
    {k:'notes',label:'Notas',type:'textarea'}]},def:{status:'Planeado',progress:0}},
  assets:{title:'activo',fields:function(){return [
    {k:'name',label:'Nombre',req:1,ph:'Ej.: Carro, Casa, Bicicleta de Ana'},
    {k:'category',label:'Categoría',type:'select',opts:CATS},
    {k:'details',label:'Datos (placa, modelo, año, ubicación…)'},
    {k:'notes',label:'Notas',type:'textarea'}]},def:{category:'Vehículo'}},
  notes:{title:'nota de reunión',fields:function(){return [
    {k:'title',label:'Asunto de la reunión',req:1},
    {k:'date',label:'Fecha',type:'date',pair:1},{k:'projectId',label:'Proyecto',type:'select',opts:projOpts(),pair:1},
    {k:'attendees',label:'Asistentes'},
    {k:'body',label:'Notas',type:'textarea'},
    {k:'agreements',label:'Acuerdos y pendientes (uno por línea)',type:'textarea'}]},def:function(){return {date:TODAY}}},
  clients:{title:'cliente',fields:function(){return [
    {k:'name',label:'Nombre',req:1},{k:'company',label:'Empresa'},
    {k:'phone',label:'Teléfono',pair:1},{k:'email',label:'Correo',type:'email',pair:1},
    {k:'address',label:'Dirección'},{k:'birthday',label:'Cumpleaños',type:'date'},
    {k:'notes',label:'Notas',type:'textarea'}]}},
  tasks:{title:'pendiente',fields:function(){return [
    {k:'title',label:'Qué hay que hacer',req:1},
    {k:'projectId',label:'Proyecto',type:'select',opts:projOpts(),pair:1},{k:'assignee',label:'Responsable',list:'who',pair:1},
    {k:'due',label:'Fecha límite',type:'date',pair:1},{k:'time',label:'Hora (opcional)',type:'time',pair:1},
    {k:'alert',label:'Alerta de calendario',type:'select',opts:ALERTS},
    {k:'notes',label:'Notas',type:'textarea'}]},def:function(){return {assignee:myName,alert:'1440'}}}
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

function vResumen(){
  var ag=[];
  S.tasks.forEach(function(t){if(!t.done&&t.due)ag.push({date:t.due,time:t.time,label:t.title,kind:'Pendiente',sub:[projName(t.projectId),t.assignee].filter(Boolean).join(' · '),cal:taskCal(t)})});
  S.assets.forEach(function(a){var n=assetNext(a),c=assetCal(a);if(n)ag.push({date:n.nextDue,label:a.name+': '+(n.nextNote||'servicio'),kind:a.category||'Activo',sub:'',cal:c})});
  S.clients.forEach(function(c){var n=clientNext(c),k=clientCal(c);if(n)ag.push({date:n.followUp,label:'Contactar a '+c.name,kind:'Cliente',sub:n.summary||'',cal:k})});
  ag.sort(function(a,b){return a.date.localeCompare(b.date)});
  var late=ag.filter(function(x){return daysTo(x.date)<0}),soon=ag.filter(function(x){var d=daysTo(x.date);return d>=0&&d<=21});
  function row(x){return '<div class="row"><span class="when">'+e(fmtDate(x.date))+(x.time?' '+e(x.time):'')+'</span><span class="what"><b>'+e(x.label)+'</b>'+(x.sub?'<div class="meta">'+e(x.sub)+'</div>':'')+'</span><span class="chip plain">'+e(x.kind)+'</span>'+dueChip(x.date)+calBtns(x.cal)+'</div>'}
  var run=S.projects.filter(function(p){return p.status==='En ejecución'});
  var left='<h2>Agenda</h2>'+(late.length?'<div class="group-title">Vencido</div><div class="agenda">'+late.map(row).join('')+'</div>':'')+
    '<div class="group-title">Próximos 21 días</div>'+(soon.length?'<div class="agenda">'+soon.map(row).join('')+'</div>':empty('Nada pendiente en las próximas semanas','Los pendientes con fecha, los próximos servicios de activos y los seguimientos de clientes aparecen aquí.'));
  var right='<h2>Proyectos en ejecución</h2><div class="list" style="margin-top:10px">'+(run.length?run.map(function(p){var n=openTasksOf(p.id).length;return '<div class="item"><h3>'+e(p.title)+'</h3><div class="meta"><span>'+e(p.owner||'Sin responsable')+'</span><span>'+n+' pendiente'+(n===1?'':'s')+'</span>'+(p.targetDate?'<span>Meta: '+e(fmtDate(p.targetDate))+'</span>':'')+'</div><div class="bar"><i style="width:'+(+p.progress||0)+'%"></i></div></div>'}).join(''):empty('Ningún proyecto en ejecución','Cambia el estado de un proyecto a “En ejecución” para verlo aquí.'))+'</div>';
  return '<div class="cols"><div>'+left+'</div><div>'+right+'</div></div>';
}

function vProyectos(){
  var rows=S.projects.filter(function(p){return !F.projState||p.status===F.projState});
  var ord={'En ejecución':0,'Planeado':1,'Idea':2,'Pausado':3,'Completado':4};
  rows.sort(function(a,b){return (ord[a.status]-ord[b.status])||String(a.title).localeCompare(b.title)});
  if(!rows.length)return empty('Aún no hay proyectos','Agrega el primero con sus objetivos esperados y una meta de fecha.');
  return '<div class="list">'+rows.map(function(p){
    var open=openTasksOf(p.id).length,notes=S.notes.filter(function(n){return n.projectId===p.id}).length;
    var cls=p.status==='En ejecución'?'':p.status==='Completado'?'ok':p.status==='Pausado'?'warn':'plain';
    return '<article class="item"><header><div><h3>'+e(p.title)+'</h3><div class="meta">'+(p.owner?'<span>Responsable: '+e(p.owner)+'</span>':'')+(p.startDate?'<span>Inicio: '+e(fmtDate(p.startDate))+'</span>':'')+(p.targetDate?'<span>Meta: '+e(fmtDate(p.targetDate))+'</span>':'')+'</div></div><div class="row"><span class="chip '+cls+'">'+e(p.status||'')+'</span><button class="mini" data-act="edit" data-col="projects" data-id="'+e(p.id)+'">Editar</button></div></header>'+
      (p.objectives?'<div class="meta" style="margin-top:8px">Objetivos esperados</div>'+nl2li(p.objectives):'')+
      (p.notes?'<p class="meta" style="margin:8px 0 0">'+e(p.notes)+'</p>':'')+
      '<div class="bar" title="Avance"><i style="width:'+(+p.progress||0)+'%"></i></div><div class="meta"><span>Avance '+(+p.progress||0)+'%</span></div>'+
      '<div class="actions"><button class="mini" data-act="proj-tasks" data-id="'+e(p.id)+'">'+open+' pendiente'+(open===1?'':'s')+' abierto'+(open===1?'':'s')+'</button><button class="mini" data-act="new" data-col="tasks" data-proj="'+e(p.id)+'">+ Pendiente</button><button class="mini" data-act="proj-notes" data-id="'+e(p.id)+'">'+notes+' nota'+(notes===1?'':'s')+'</button></div></article>'}).join('')+'</div>';
}

function taskRow(t){
  var proj=projName(t.projectId);
  return '<div class="task'+(t.done?' done':'')+'"><input type="checkbox" data-act="done" data-id="'+e(t.id)+'" aria-label="Marcar como hecho"'+(t.done?' checked':'')+'><div class="body"><div class="t"><b>'+e(t.title)+'</b></div><div class="meta">'+(proj?'<span>'+e(proj)+'</span>':'')+(t.assignee?'<span>'+e(t.assignee)+'</span>':'')+(t.time?'<span>'+e(t.time)+'</span>':'')+'</div>'+(t.notes?'<div class="meta">'+e(t.notes)+'</div>':'')+
    '<div class="actions">'+(t.due&&!t.done?dueChip(t.due)+calBtns(taskCal(t)):(t.due?'<span class="chip plain">'+e(fmtDate(t.due))+'</span>':''))+'<button class="mini" data-act="edit" data-col="tasks" data-id="'+e(t.id)+'">Editar</button></div></div></div>';
}
function vPendientes(){
  var rows=S.tasks.filter(function(t){return (!F.taskProj||t.projectId===F.taskProj)&&(!F.taskWho||t.assignee===F.taskWho)&&(F.taskState==='all'||(F.taskState==='done'?t.done:!t.done))});
  if(!rows.length)return empty(F.taskState==='open'?'Sin pendientes':'Nada que mostrar','Agrega un pendiente, asígnalo a alguien y, si tiene fecha, créale una alerta de calendario.');
  var dated=rows.filter(function(t){return t.due}).sort(function(a,b){return (a.due+(a.time||'')).localeCompare(b.due+(b.time||''))});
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
    var logs=(a.logs||[]).map(function(l,i){return Object.assign({_i:i},l)}).sort(byDateDesc),nx=assetNext(a),cal=assetCal(a),tot=sums(a.logs||[],function(l){return l.cost});
    var inner='<ul class="sub-list">'+(logs.length?logs.map(function(l){return '<li><div><div class="date">'+e(fmtDate(l.date))+(l.provider?' · '+e(l.provider):'')+'</div><b>'+e(l.desc)+'</b>'+(l.nextDue?'<div class="meta">Próximo: '+e(l.nextNote||'servicio')+' · '+e(fmtDate(l.nextDue))+'</div>':'')+'</div><div class="row"><span>'+(l.cost?e(money(l.cost,l.currency)):'')+'</span><button class="mini" data-act="sub-edit" data-kind="logs" data-id="'+e(a.id)+'" data-i="'+l._i+'">Editar</button></div></li>'}).join(''):'<li class="meta">Sin registros todavía.</li>')+'</ul>';
    return '<article class="item"><header><div><h3>'+e(a.name)+'</h3><div class="meta"><span class="chip plain">'+e(a.category||'')+'</span>'+(a.details?'<span>'+e(a.details)+'</span>':'')+'</div></div><button class="mini" data-act="edit" data-col="assets" data-id="'+e(a.id)+'">Editar</button></header>'+
      (a.notes?'<p class="meta" style="margin:8px 0 0">'+e(a.notes)+'</p>':'')+
      '<div class="nums"><span>Gastado: <b>'+e(moneyList(tot))+'</b></span><span>Registros: <b>'+logs.length+'</b></span>'+(logs[0]?'<span>Último: <b>'+e(fmtDate(logs[0].date))+'</b></span>':'')+'</div>'+
      (nx?'<div class="actions"><span>Próximo: <b>'+e(nx.nextNote||'servicio')+'</b></span>'+dueChip(nx.nextDue)+calBtns(cal)+'</div>':'')+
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
    var last=contacts[0],nx=clientNext(c),cal=clientCal(c);
    var ci='<ul class="sub-list">'+(contacts.length?contacts.map(function(x){return '<li><div><div class="date">'+e(fmtDate(x.date))+' · '+e(x.type||'')+'</div>'+e(x.summary||'')+(x.followUp?'<div class="meta">Volver a contactar: '+e(fmtDate(x.followUp))+'</div>':'')+'</div><button class="mini" data-act="sub-edit" data-kind="contacts" data-id="'+e(c.id)+'" data-i="'+x._i+'">Editar</button></li>'}).join(''):'<li class="meta">Sin contactos registrados.</li>')+'</ul>';
    var di='<ul class="sub-list">'+(deals.length?deals.map(function(d){var p=(+d.revenue||0)-(+d.cost||0);return '<li><div><div class="date">'+e(fmtDate(d.date))+' · '+e(d.status||'')+'</div><b>'+e(d.desc)+'</b><div class="meta"><span>Ingreso '+e(d.revenue?money(d.revenue,d.currency):'—')+'</span><span>Costo '+e(d.cost?money(d.cost,d.currency):'—')+'</span><span>Utilidad '+e(money(p,d.currency))+'</span></div></div><button class="mini" data-act="sub-edit" data-kind="deals" data-id="'+e(c.id)+'" data-i="'+d._i+'">Editar</button></li>'}).join(''):'<li class="meta">Sin negocios registrados.</li>')+'</ul>';
    return '<article class="item"><header><div><h3>'+e(c.name)+'</h3><div class="meta">'+(c.company?'<span>'+e(c.company)+'</span>':'')+(c.phone?'<span>'+e(c.phone)+'</span>':'')+(c.email?'<span>'+e(c.email)+'</span>':'')+(c.address?'<span>'+e(c.address)+'</span>':'')+(c.birthday?'<span>Cumpleaños: '+e(fmtDate(c.birthday))+'</span>':'')+'</div></div><button class="mini" data-act="edit" data-col="clients" data-id="'+e(c.id)+'">Editar</button></header>'+
      (c.notes?'<p class="meta" style="margin:8px 0 0">'+e(c.notes)+'</p>':'')+
      '<div class="nums"><span>Último contacto: <b>'+(last?e(fmtDate(last.date)):'nunca')+'</b></span><span>Negocios: <b>'+deals.length+'</b></span><span>Ingresos: <b>'+e(moneyList(rev))+'</b></span><span>Utilidad: <b>'+e(moneyList(prof))+'</b>'+(margin?' ('+margin+')':'')+'</span></div>'+
      (nx?'<div class="actions"><span>Seguimiento:</span>'+dueChip(nx.followUp)+calBtns(cal)+'</div>':'')+
      '<div class="actions"><button class="mini" data-act="sub-new" data-kind="contacts" data-id="'+e(c.id)+'">+ Contacto</button><button class="mini" data-act="sub-new" data-kind="deals" data-id="'+e(c.id)+'">+ Negocio</button></div>'+
      detailsTag('cc-'+c.id,'Historial de contactos ('+contacts.length+')',ci)+detailsTag('cd-'+c.id,'Negocios y rentabilidad ('+deals.length+')',di)+'</article>'}).join('')+'</div>';
}

function vNotas(){
  var q=F.noteQ.toLowerCase();
  var rows=S.notes.filter(function(n){return (!F.noteProj||n.projectId===F.noteProj)&&(!q||[n.title,n.body,n.attendees,n.agreements].join(' ').toLowerCase().indexOf(q)>=0)}).sort(byDateDesc);
  if(!rows.length)return empty(S.notes.length?'Sin resultados':'Aún no hay notas','Registra cada reunión con asistentes, lo conversado y los acuerdos. Los acuerdos se pueden convertir en pendientes.');
  return '<div class="list">'+rows.map(function(n){
    var lines=String(n.agreements||'').split('\n').filter(function(x){return x.trim()}).length;
    return '<article class="item"><header><div><h3>'+e(n.title)+'</h3><div class="meta"><span>'+e(fmtDate(n.date))+'</span>'+(n.projectId?'<span>'+e(projName(n.projectId))+'</span>':'')+(n.attendees?'<span>Con: '+e(n.attendees)+'</span>':'')+'</div></div><button class="mini" data-act="edit" data-col="notes" data-id="'+e(n.id)+'">Editar</button></header>'+
      detailsTag('n-'+n.id,'Ver notas',(n.body?'<p style="white-space:pre-wrap;margin:8px 0 0">'+e(n.body)+'</p>':'<p class="meta">Sin texto.</p>'))+
      (lines?'<div class="meta" style="margin-top:10px">Acuerdos</div>'+nl2li(n.agreements)+'<div class="actions">'+(n.converted?'<span class="chip ok">Convertidos en pendientes</span>':'<button class="mini" data-act="agree" data-id="'+e(n.id)+'">Convertir en pendientes ('+lines+')</button>')+'</div>':'')+'</article>'}).join('')+'</div>';
}

var VIEWS={
  resumen:{tool:function(){return ''},list:vResumen},
  proyectos:{tool:function(){return '<select id="fp" data-filter="projState" aria-label="Estado">'+selOpts([['','Todos los estados']].concat(STATES),F.projState)+'</select><span class="sp"></span>'+newBtn('projects','Proyecto')},list:vProyectos},
  pendientes:{tool:function(){return '<select data-filter="taskState" aria-label="Mostrar">'+selOpts([['open','Abiertos'],['done','Hechos'],['all','Todos']],F.taskState)+'</select><select data-filter="taskProj" aria-label="Proyecto">'+selOpts(projOpts().map(function(o,i){return i?o:['','Todos los proyectos']}),F.taskProj)+'</select><select data-filter="taskWho" aria-label="Responsable">'+selOpts([['','Todos']].concat(whoList()),F.taskWho)+'</select><span class="sp"></span><button class="btn" data-act="ics-all" '+(dl?'':'hidden')+'>Exportar fechas (.ics)</button>'+newBtn('tasks','Pendiente')},list:vPendientes},
  activos:{tool:function(){return '<select data-filter="assetCat" aria-label="Categoría">'+selOpts([['','Todas las categorías']].concat(CATS),F.assetCat)+'</select><span class="sp"></span>'+newBtn('assets','Activo')},list:vActivos},
  clientes:{tool:function(){return '<input type="search" id="cq" data-filter="clientQ" placeholder="Buscar cliente" value="'+e(F.clientQ)+'" aria-label="Buscar cliente"><span class="sp"></span>'+newBtn('clients','Cliente')},list:vClientes},
  notas:{tool:function(){return '<input type="search" id="nq" data-filter="noteQ" placeholder="Buscar en notas" value="'+e(F.noteQ)+'" aria-label="Buscar en notas"><select data-filter="noteProj" aria-label="Proyecto">'+selOpts(projOpts().map(function(o,i){return i?o:['','Todos los proyectos']}),F.noteProj)+'</select><span class="sp"></span>'+newBtn('notes','Nota')},list:vNotas}
};

function visibleTabs(){return TABS.filter(function(t){return isAdmin||t[0]!=='clientes'})}
function paintNav(){
  var late=S.tasks.filter(function(t){return !t.done&&t.due&&daysTo(t.due)<0}).length;
  $('#nav').innerHTML=visibleTabs().map(function(t){return '<button data-act="tab" data-tab="'+t[0]+'"'+(t[0]===tab?' aria-current="page"':'')+'>'+t[1]+(t[0]==='pendientes'&&late?'<span class="badge" title="Vencidos">'+late+'</span>':'')+'</button>'}).join('');
}
function paint(full){
  paintNav();calMap={};
  var v=VIEWS[tab],main=$('#main');
  if(full||!$('#list')){main.innerHTML='<div class="toolbar">'+v.tool()+'</div><div id="list"></div>'+datalist()}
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
  else if(a==='proj-tasks'){F.taskProj=d.id;F.taskState='open';F.taskWho='';go('pendientes')}
  else if(a==='proj-notes'){F.noteProj=d.id;F.noteQ='';go('notas')}
  else if(a==='ics'){var it=calMap[d.key];if(it&&dl)saveIcs([it],'alerta.ics')}
  else if(a==='ics-all'){var items=S.tasks.filter(function(t){return !t.done&&t.due&&(!F.taskProj||t.projectId===F.taskProj)&&(!F.taskWho||t.assignee===F.taskWho)}).map(taskCal);if(!items.length){toast('No hay pendientes con fecha en esta vista');return}saveIcs(items,'pendientes.ics')}
  else if(a==='agree'){
    if(!requireWrite())return;var n=S.notes.find(function(x){return x.id===d.id});if(!n)return;
    var lines=String(n.agreements||'').split('\n').map(function(x){return x.trim()}).filter(Boolean),ok=true;
    for(var i=0;i<lines.length&&ok;i++)ok=await write('tasks',null,{title:lines[i],projectId:n.projectId||'',assignee:'',due:'',time:'',alert:'',notes:'De la reunión: '+n.title,done:false});
    if(ok){await write('notes',n.id,{converted:true});toast(lines.length+' pendientes creados')}
  }
});
async function saveIcs(items,name){
  try{await dl.save({filename:name,data:buildIcs(items)});toast('Archivo listo. Ábrelo para agregarlo a tu calendario')}
  catch(err){if(err&&err.code!=='declined')toast('No se pudo generar el archivo')}
}
function requireWrite(){if(!canWrite){toast('Tu acceso es de solo lectura. Pide permiso de colaborador.');return false}return true}

/* ---------- Boot ---------- */
function colNames(){return Object.keys(COLS).filter(function(c){return isAdmin||c!=='clients'})}
function setStatus(){
  $('#status').textContent=Object.keys(loaded).length<colNames().length?'Cargando datos…':'Compartido con la familia';
}
var unsubs=[],started=false;
function download(name,text){
  var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/calendar;charset=utf-8'}));a.download=name;
  document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},500);
}
dl={save:function(o){download(o.filename,o.data);return Promise.resolve({status:'saved'})}};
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
  if(!isAdmin&&tab==='clientes')tab='resumen';
  paint(true);
  var timer=setTimeout(function(){if(Object.keys(loaded).length<colNames().length)$('#status').textContent='No se alcanzó la base de datos todavía. Los datos pueden estar desactualizados.'},10000);
  colNames().forEach(function(c){
    gfWatch(PREFIX+c,function(rows,fromCache){
      S[c]=rows;
      if(!fromCache){loaded[c]=1;clearTimeout(timer)}
      setStatus();paint(c==='projects'&&(tab==='pendientes'||tab==='notas')&&$('#modal').hidden);
    },function(err){
      clearTimeout(timer);
      $('#status').textContent=err&&err.code==='permission-denied'?'Sin permiso para ver estos datos':'Error de conexión ('+(err&&err.code||'desconocido')+')';
    }).then(function(u){if(started)unsubs.push(u);else u()},function(){});
  });
}
async function boot(){
  var t=location.hash.slice(1);if(VIEWS[t])tab=t;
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
window.addEventListener('hashchange',function(){var t=location.hash.slice(1);if(VIEWS[t]&&t!==tab){tab=t;paint(true)}});
boot();
