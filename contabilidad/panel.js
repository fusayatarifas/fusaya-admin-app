let session='',state;
const el=id=>document.getElementById(id);
const money=n=>new Intl.NumberFormat('es-CO',{style:'currency',currency:'COP',maximumFractionDigits:0}).format(n);
async function run(task){try{el('msg').textContent='Cargando…';await task();el('msg').textContent='';}catch(e){el('msg').textContent=e.message;}}
let sequence=0;
async function refresh(){
 const id=++sequence;
 const next=window.inicioAdministracion||await request('init',{},session);delete window.inicioAdministracion;
 if(id!==sequence)return;
 state=next;
 if(state.canjesPrevios)accesoTarjetas();
 const select=el('pilots'),prev=select.value;
 const visible=state.pilotos.slice();
 visible.sort((a,b)=>a.CODIGO.localeCompare(b.CODIGO,'es',{numeric:true}));
 select.replaceChildren(new Option(visible.length?'Selecciona un piloto':'Sin pilotos registrados',''),...visible.map(p=>new Option(p.CODIGO+' · '+statusLabel(p),p.CODIGO)));
 select.value=visible.some(p=>p.CODIGO===prev)?prev:'';
 if(el('totalPilotos'))renderRoster(visible);
 el('panel').hidden=false;render();mostrarCortes();if(el("weekBox"))weeklyView();
}
function operacionActiva(){return !!state&&(!state.inicioOperativo||state.hoy>=state.inicioOperativo)}
const statusNames={ACTIVO:'🟢 Activo',EN_MORA:'🟡 En mora',INACTIVO:'🔴 Inactivo',REINGRESO_PENDIENTE:'🟠 Reingreso pendiente',REACTIVADO:'🟢 Reactivado',ARCHIVADO:'⚪ Archivado'};
function statusKey(p){return p?.ESTADO_OPERATIVO||(p?.ESTADO==='ACTIVO'?'ACTIVO':'ARCHIVADO')}
function statusLabel(p){return statusNames[statusKey(p)]||'Sin estado'}
function canRide(p){return p?.PUEDE_RODAR===true||(!p?.ESTADO_OPERATIVO&&p?.ESTADO==='ACTIVO')}
function selectedPilot(){return state?.pilotos.find(p=>p.CODIGO===el('pilots').value)}
function canCharge(){const p=selectedPilot(),k=el('concept').value;return operacionActiva()&&!!p&&!!k&&(k==='REINGRESO'?p.PUEDE_REINGRESAR===true:canRide(p))}
function renderRoster(visible=state.pilotos.slice().sort((a,b)=>a.CODIGO.localeCompare(b.CODIGO,'es',{numeric:true}))){
 const counts=Object.fromEntries(Object.keys(statusNames).map(k=>[k,visible.filter(p=>statusKey(p)===k).length]));
 el('totalPilotos').textContent=visible.length+' registrados · '+visible.filter(canRide).length+' habilitados para rodar';
 const stats=el('pilotStats');if(stats)stats.replaceChildren(...Object.entries(statusNames).map(([k,label])=>{const b=document.createElement('button');b.type='button';b.className='status-filter';b.textContent=label+' · '+counts[k];b.onclick=()=>{el('pilotStatusFilter').value=k;el('pilotRoster').open=true;draw()};return b}));
 function draw(){const list=el('pilotRosterList'),filter=el('pilotStatusFilter').value,q=el('pilotSearch').value.toLocaleLowerCase('es').trim();const rows=visible.filter(p=>(!filter||statusKey(p)===filter)&&(!q||(p.CODIGO+' '+p.ALIAS).toLocaleLowerCase('es').includes(q)));list.replaceChildren();if(!rows.length)put(list,'p','No hay pilotos con ese filtro.');for(const p of rows){const row=put(list,'div','');row.className='roster-row';const main=put(row,'div','');put(main,'strong',p.CODIGO+' · '+p.ALIAS);put(main,'small',statusLabel(p)+(Number(p.DEUDA_RODAMIENTOS)>0?' · Saldo de rodamiento '+money(p.DEUDA_RODAMIENTOS):''));const open=put(row,'button','Ver ficha');open.type='button';open.onclick=()=>{el('pilots').value=p.CODIGO;toggleAmount(true);render();el('pilotState').scrollIntoView({block:'center'});};}}
 el('pilotStatusFilter').onchange=draw;el('pilotSearch').oninput=draw;draw();
}
function pilotStateUI(p){const box=el('pilotState');box.replaceChildren();if(!p){put(box,'p','Selecciona un piloto para consultar su estado.');return;}
 put(box,'strong',statusLabel(p));put(box,'p','Saldo pendiente de rodamiento: '+money(Number(p.DEUDA_RODAMIENTOS)||0));
 if(statusKey(p)==='EN_MORA')put(box,'p','El piloto está en mora, pero sigue habilitado hasta que un administrador lo suspenda.');
 if(['INACTIVO','REINGRESO_PENDIENTE'].includes(statusKey(p))){put(box,'small','Suspensión: '+p.MOTIVO_SUSPENSION+' · '+fechaCO(p.FECHA_SUSPENSION));put(box,'p',statusKey(p)==='INACTIVO'?'Crea un cobro de reingreso. El piloto seguirá inactivo hasta confirmar su pago.':'Reingreso creado. El piloto volverá a estar habilitado únicamente cuando confirmes su pago.');}
 if(statusKey(p)==='ARCHIVADO')put(box,'p','Ficha archivada en Pilotos y Documentos. No se puede generar un cobro.');
 if(p.ESTADO_OPERATIVO&&canRide(p)){const suspend=button('Suspender piloto',async()=>{const motivo=prompt('Motivo de suspensión de '+p.CODIGO+':','Rodamiento pendiente');if(motivo===null||!motivo.trim())return;if(!confirm('¿Suspender a '+p.CODIGO+'? No recibirá nuevos rodamientos y necesitará un reingreso confirmado para volver a estar habilitado. Los documentos y el historial se conservarán.'))return;await save26('suspender',{codigo:p.CODIGO,previous:p.ID_SUSPENSION||'',motivo:motivo.trim()})});suspend.className='minor';box.append(suspend);}
}
function enter(response){session=response.credential;run(refresh);}
function button(label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=()=>run(fn);return b;}
const labels={INSCRIPCION:'Inscripción',REINGRESO:'Reingreso',RODAMIENTO:'Rodamiento semanal',SANCION_LEVE:'Sanción leve',SANCION_GRAVE:'Sanción grave'};
function price(k){return Number(state.rates?.[k.startsWith('SANCION_')?k:'RODAMIENTO'])}
function fechaCO(valor){
 const s=String(valor||'').trim(),m=s.match(/^'?(\d{4}-\d\d-\d\d)(?:[ T](\d\d:\d\d(?::\d\d)?))?$/);
 if(!m)return s||'Sin fecha';
 const d=new Date(m[1]+'T12:00:00Z');
 if(isNaN(d)||d.toISOString().slice(0,10)!==m[1])return 'Revisar fecha';
 return d.toLocaleDateString('es-CO',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'America/Bogota'})+(m[2]?' · '+m[2]:'');
}
function lunesFidelidad(code){
 const d=new Date(state.week+'T12:00:00Z');
 if(state.hoy!==state.week||state.cargos.some(c=>c.CODIGO_PILOTO===code&&c.PERIODO_LUNES===state.hoy&&c.ESTADO!=='ANULADO'&&['RODAMIENTO','INSCRIPCION','REINGRESO'].includes(c.CONCEPTO)))d.setUTCDate(d.getUTCDate()+7);
 for(let i=0;i<60;i++){
  const l=d.toISOString().slice(0,10);
  if(l>=state.inicioOperativo&&!state.cortes.some(c=>c.LUNES_CIERRE>=l))return l;
  d.setUTCDate(d.getUTCDate()+7);
 }
 throw Error('Actualiza la fecha de corte.');
}
function reservas(code){return state.tarjetas.filter(t=>t.CODIGO_PILOTO===code&&t.ESTADO==='RESERVADO')}
function rebaja(code,lunes){return 5000*Math.min(Math.floor(price('RODAMIENTO')/5000),reservas(code).filter(t=>t.PERIODO_LUNES<=lunes).length)}
function accesoTarjetas(){
 let box=el('quickCards');
 if(!box){
  box=document.createElement('section');box.id='quickCards';
  box.innerHTML='<button type="button" id="openCards" aria-controls="quickForm" aria-expanded="false" style="background:#f3ce66;color:#102a4c;font-weight:700">Registrar descuento por fidelización</button><div id="quickForm" hidden><p>Un servicio validado por WhatsApp descuenta $5.000 del rodamiento.</p><label>Piloto del servicio <select id="quickPilot"></select></label><p id="quickInfo" aria-live="polite"></p><button type="button" id="quickSave" disabled>Confirmar descuento de $5.000</button></div><output role="status" id="quickResult"></output>';
  el('panel').prepend(box);
  el('openCards').onclick=()=>abrirTarjetas('',el('quickForm').hidden);
  el('quickPilot').onchange=()=>{el('quickResult').textContent='';resumenRapido()};
  el('quickSave').onclick=guardarRapido;
 }
 const select=el('quickPilot'),prev=select.value,eligible=state.pilotos.filter(canRide).sort((a,b)=>a.CODIGO.localeCompare(b.CODIGO,'es',{numeric:true}));
 select.replaceChildren(new Option('Selecciona el piloto',''),...eligible.map(p=>new Option(p.CODIGO+' · '+(p.ALIAS||'Piloto'),p.CODIGO)));
 select.value=eligible.some(p=>p.CODIGO===prev)?prev:'';
 resumenRapido();
}
function abrirTarjetas(code,open=true){
 if(el('quickPilot').disabled)return;
 el('quickForm').hidden=!open;
 el('openCards').setAttribute('aria-expanded',String(open));
 el('quickPilot').value=code;el('quickResult').textContent='';
 resumenRapido();
 if(open){el('quickCards').scrollIntoView({block:'start'});el('quickPilot').focus({preventScroll:true})}
}
function resumenRapido(){
 const code=el('quickPilot').value;
 el('quickSave').disabled=!code||el('quickPilot').disabled;
 el('quickInfo').textContent=code?'Para '+code+' a partir del '+fechaCO(lunesFidelidad(code))+' · Pagos pendientes de aplicar: '+reservas(code).length:'';
}
async function guardarRapido(){
 const select=el('quickPilot'),code=select.value,b=el('quickSave'),out=el('quickResult');
 if(!code||saving||b.disabled||select.disabled)return;
 const lunes=lunesFidelidad(code),previos=reservas(code).map(t=>t.ID_CREDITO);
 b.disabled=select.disabled=true;out.textContent='Guardando…';
 let registrado=false;
 try{
  await save26('reservarCanje',{codigo:code,id:'tc'+crypto.randomUUID(),lunes,verificado:true,previos},()=>{registrado=true});
  out.textContent=code+' · Pago registrado. Descuento de $5.000 a partir del '+fechaCO(lunes)+'.';
 }catch(e){out.textContent=(registrado?'Pago guardado. ':'')+'Actualiza y revisa la ficha antes de repetir.'}
 finally{select.disabled=false;select.value='';resumenRapido()}
}
function fichaCanjes(box,code){
 const lista=reservas(code);
 box.append(button('Registrar pago con tarjetas',()=>abrirTarjetas(code)));
 put(box,'p','Descuentos reservados: '+lista.length+' · '+money(lista.length*5000));
 for(const t of lista){
  const a=put(box,'article','Reservado para el '+fechaCO(t.PERIODO_LUNES)+' · '+detalleCanje(t));
  a.append(button('Anular canje pendiente',async()=>{if(confirm('¿Anular el descuento de '+code+' por '+money(t.VALOR)+'? '+t.REFERENCIA))await save26('reservarCanje',{id:'tc'+crypto.randomUUID(),codigo:code,anular:t.ID_CREDITO})}));
 }
}
function tarjetasCorte(lunes){
 return (state.tarjetas||[]).filter(t=>!['RESERVADO','ANULADO'].includes(t.ESTADO)&&t.PERIODO_LUNES&&t.PERIODO_LUNES<=lunes&&!state.cortes.some(c=>c.LUNES_CIERRE>=t.PERIODO_LUNES))
}
function detalleCanje(t){
 return (t.ESTADO==='REVERSO'?'Corrección':'Canje')+' · '+t.CODIGO_PILOTO+' · '+Math.abs(t.SERVICIOS)+' × '+money(t.UNITARIO)+' · '+money(t.VALOR)+' · '+fechaCO(t.FECHA_HORA)+' · '+t.REGISTRADO_POR+(t.REFERENCIA?' · '+t.REFERENCIA:'')
}
function elegible(c){
 return c.CONCEPTO==='RODAMIENTO'&&['ABIERTO','CUBIERTO_TARJETAS'].includes(c.ESTADO)&&!state.cortes.some(x=>x.LUNES_CIERRE>=c.PERIODO_LUNES)&&!state.pagos.some(x=>x.ID_CARGO===c.ID_CARGO&&['PENDIENTE','CONFIRMADO'].includes(x.ESTADO))
}
function canjesUI(records,code){
 const box=el('cards');if(!box)return;
 const prev=el('chooseWeek')?.value;box.replaceChildren();
 put(box,'h3','Tarjetas de fidelización');
 if(!code)return put(box,'p','Selecciona arriba al piloto que realizó el servicio.');
 if(state.canjesPrevios)fichaCanjes(box,code);
 const open=records.filter(elegible).sort((a,b)=>b.PERIODO_LUNES.localeCompare(a.PERIODO_LUNES));
 if(!open.length)return;
 const ajustes=put(box,'details','');
 put(ajustes,'summary','Corregir un descuento en un cobro abierto');
 const label=put(ajustes,'label','Rodamiento de '+code+' · lunes del periodo');
 const select=put(label,'select','');select.id='chooseWeek';
 for(const c of open)select.add(new Option(fechaCO(c.PERIODO_LUNES)+' · Saldo '+money(c.SALDO),c.ID_CARGO));
 if(open.some(c=>c.ID_CARGO===prev))select.value=prev;
 const area=put(ajustes,'div','');
 function draw(){
  area.replaceChildren();const c=open.find(x=>x.ID_CARGO===select.value),saldo=Number(c.SALDO);
  const events=state.tarjetas.filter(t=>t.APLICADO_A_CARGO===c.ID_CARGO),last=events.at(-1);
  const data={codigo:code,cargo:c.ID_CARGO,lunes:c.PERIODO_LUNES,saldo,previous:last?.ID_CREDITO||''};
  put(area,'p','Rodamiento '+money(c.VALOR)+' · Descuento acumulado '+money(c.CREDITO_TARJETA)+' · Saldo '+money(saldo));
  if(saldo>0){
   const f=put(area,'form','');
   f.innerHTML='<label>Servicios verificados (10 tarjetas por servicio)<input name="cantidad" type="number" inputmode="numeric" min="1" step="1" value="1" required></label><p><strong>Descuento fijo por servicio: $5.000 COP</strong></p><label>Referencia (opcional)<input name="referencia" maxlength="90" placeholder="Motivo de la corrección"></label><output aria-live="polite"></output><label><input type="checkbox" required name="verificado"> Validé la foto por WhatsApp y comprobé que no esté pendiente</label><button>Registrar descuento</button>';
   const btn=f.querySelector('button'),out=f.querySelector('output');
   const calc=()=>{
    const cantidad=Number(f.elements.cantidad.value),unitario=5000,total=cantidad*unitario;
    const valid=[cantidad,unitario,total].every(v=>Number.isSafeInteger(v)&&v>0);
    btn.disabled=!valid||total>saldo||!f.elements.verificado.checked;
    out.textContent=!valid?'Escribe una cantidad válida de servicios.':total>saldo?'El descuento supera el saldo. Revisa la cantidad de servicios.':cantidad*10+' tarjetas · Descuento '+money(total)+' · Saldo final '+money(saldo-total);
    return {cantidad,unitario,total}
   };
   f.oninput=calc;calc();
   f.onsubmit=e=>{
    e.preventDefault();const {cantidad,unitario,total}=calc();
    if(btn.disabled||saving||!confirm(code+' · Semana del '+fechaCO(data.lunes)+'\n¿Descontar '+money(total)+' por '+cantidad+' servicio(s)?\nSaldo a pagar '+money(saldo-total)))return;
    btn.disabled=true;
    run(()=>save26('tarjeta',{...data,id:'tc'+crypto.randomUUID(),cantidad,unitario,referencia:f.elements.referencia.value,verificado:true})).finally(()=>{if(btn.isConnected)calc()})
   };
  }else put(area,'strong','Rodamiento cubierto con tarjetas. No queda saldo por cobrar.');
  if(last?.ESTADO==='APLICADO'){
   const undo=button('Anular último descuento de '+money(last.VALOR),async()=>{
    if(confirm('¿Revertir el último descuento de '+code+' del '+fechaCO(data.lunes)+' por '+money(last.VALOR)+'?'))await save26('tarjeta',{...data,anular:true,id:'tc'+crypto.randomUUID()})
   });undo.className='minor';area.append(undo)
  }
 }
 select.onchange=draw;draw()
}
function render(){
 const p=selectedPilot(),last=el('concept').value,concepts=p?.PUEDE_REINGRESAR?['REINGRESO']:canRide(p)?['RODAMIENTO','INSCRIPCION','SANCION_LEVE','SANCION_GRAVE']:[];
 const abiertos=state.cargos.filter(c=>c.CODIGO_PILOTO===p?.CODIGO&&c.ESTADO==='ABIERTO');
 if((p?.EXENTO||abiertos.some(c=>c.CONCEPTO==='INSCRIPCION'))&&concepts.includes('INSCRIPCION'))concepts.splice(concepts.indexOf('INSCRIPCION'),1);
 if(abiertos.some(c=>c.CONCEPTO==='REINGRESO')&&concepts.includes('REINGRESO'))concepts.splice(concepts.indexOf('REINGRESO'),1);
 if(p?.LISTO_RODAR===false&&concepts.includes('RODAMIENTO'))concepts.splice(concepts.indexOf('RODAMIENTO'),1);
 el('concept').replaceChildren(...(concepts.length?concepts.map(k=>new Option(labels[k]+' · '+(variable(k)?'valor al cobrar':money(price(k))),k)):[new Option('Sin cobros disponibles','')]));
 if(concepts.includes(last))el('concept').value=last;
 pilotStateUI(p);
 toggleAmount(false);el('charge').disabled=!canCharge();

 const code=el('pilots').value;const records=state.cargos.filter(c=>c.CODIGO_PILOTO===code);
 if(p&&canRide(p))canjesUI(records,code);else{el('cards').replaceChildren();put(el('cards'),'p','Los descuentos de rodamiento están disponibles para pilotos habilitados.');}
 el('history').replaceChildren(...records.reverse().map(c=>{const a=document.createElement('article');a.textContent=fechaCO(c.FECHA_CARGO)+' · '+(labels[c.CONCEPTO]||c.CONCEPTO)+' · '+money(c.VALOR)+' · '+({'CUBIERTO_TARJETAS':'Cubierto con tarjetas','CUBIERTO_REINGRESO':'Cubierto por reingreso','ANULADO':'Anulado','PAGADO':'Pagado','ABIERTO':'Pendiente'}[c.ESTADO]||c.ESTADO);
 if(c.CONCEPTO==='RODAMIENTO'){
  put(a,'p','Periodo del '+fechaCO(c.PERIODO_LUNES)+' · Tarjetas '+money(c.CREDITO_TARJETA)+' · Saldo '+money(c.SALDO));
  for(const t of state.tarjetas.filter(t=>t.APLICADO_A_CARGO===c.ID_CARGO))put(a,'small',detalleCanje(t))
 }
 if(c.ESTADO==='ABIERTO'){
 if(state.pagos.some(p=>p.ID_CARGO===c.ID_CARGO&&p.ESTADO==='PENDIENTE')){a.append(' · En revisión');return a;}
 if(c.CONCEPTO==='RODAMIENTO'&&!canRide(p)){put(a,'small','Suspendido: el enlace de rodamiento no admite nuevos reportes.');}else addMessage(a,c,code);
 if(c.CONCEPTO==='REINGRESO'&&c.ID_SUSPENSION){const cancel=button('Anular reingreso sin pago',async()=>{if(confirm('¿Anular este cobro de reingreso? El piloto seguirá inactivo y podrás generar otro.'))await save26('anularReingreso',{id:c.ID_CARGO})});cancel.className='minor';a.append(cancel);}
 }return a;}));
 for(const p of state.pagos.filter(p=>p.CODIGO_PILOTO===code)){const a=document.createElement('p');a.textContent=fechaCO(p.FECHA_REPORTE)+' · '+p.MEDIO+' · '+money(p.VALOR)+' · '+p.ESTADO;if(p.DRIVE_FILE_ID)a.append(button('Ver comprobante',async()=>{if(a.querySelector('img')){a.querySelector('img').remove();return}const d=await request('receipt',{id:p.ID_PAGO},session);const pic=document.createElement('img');pic.alt='Comprobante de '+p.ID_PAGO;pic.src='data:'+d.mime+';base64,'+d.data;a.append(pic)}));el('history').append(a);}
 el('pending').replaceChildren(...state.pagos.filter(p=>p.ESTADO==='PENDIENTE').map(p=>{const a=document.createElement('article');a.textContent=p.CODIGO_PILOTO+' · '+money(p.VALOR)+' · '+p.MEDIO+' '+p.ADMIN_RECEPTOR;
 if(p.DRIVE_FILE_ID)a.append(button('Ver comprobante',async()=>{const d=await request('receipt',{id:p.ID_PAGO},session);const img=document.createElement('img');img.alt='Comprobante';img.src='data:'+d.mime+';base64,'+d.data;a.append(img);}));
 const cargo=state.cargos.find(c=>c.ID_CARGO===p.ID_CARGO);if(cargo?.CONCEPTO==='REINGRESO')put(a,'p','Reingreso: confirmar el pago habilita al piloto y cierra sus rodamientos pendientes sin registrarlos como ingreso.');
 for(const [label,aprobar] of [['Confirmar pago',true],['Rechazar',false]])a.append(button(label,async()=>{if(!confirm(label+' de '+p.CODIGO_PILOTO+'?'+(aprobar&&cargo?.CONCEPTO==='REINGRESO'?' Se reactivará al piloto y los rodamientos pendientes quedarán cubiertos por el reingreso.':'')))return;await request('review',{id:p.ID_PAGO,aprobar},session);await refresh();}));return a;}));}

if(el('pilot'))el('pilot').closest('section').hidden=true;
if(el('actualizar'))el('actualizar').onclick=()=>run(refresh);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&session&&state)run(refresh)});
el('charge').onclick=()=>{
 const codigo=el('pilots').value,concepto=el('concept').value;
 const manual=variable(concepto),amount=manual?Number(el('amount')?.value):price(concepto);
 if(manual&&(!state.valorManual||!el('amount')))return alert('Actualiza Contabilidad.');
 if(!Number.isSafeInteger(amount)||amount<1)return alert('Escribe un valor en pesos enteros sin puntos.');
 if(!canCharge()||!codigo||!confirm('¿Crear cobro para '+codigo+' por '+labels[concepto]+' de '+money(amount)+(concepto==='RODAMIENTO'?' · '+fechaCO(state.week)+' · Saldo estimado '+money(amount-rebaja(codigo,state.week)):'')+'?'))return;
 el('charge').disabled=true;
 run(async()=>{await request('charge',{codigo,concepto,amount,manual},session);toggleAmount(true);await refresh();el('pilots').value=codigo;render();el('history').scrollIntoView();}).finally(()=>el('charge').disabled=!canCharge());
};
function variable(k){return ['INSCRIPCION','REINGRESO'].includes(k)}
function toggleAmount(clear){
 if(!el('manualBox'))return;
 const k=el('concept').value;el('manualBox').hidden=!variable(k);const hint=el('chargeHint');if(hint)hint.textContent=({RODAMIENTO:'El rodamiento se genera automáticamente cada lunes. Usa el cobro individual solo si realmente falta y el sistema lo permite.',INSCRIPCION:'Solo para un piloto nuevo que aún no tenga inscripción registrada. Confirma el valor acordado.',REINGRESO:'Solo si el piloto cumple las condiciones de reingreso. Usa su expediente original.',SANCION_LEVE:'Selecciona este concepto únicamente si la sanción leve corresponde y debe cobrarse.',SANCION_GRAVE:'Selecciona este concepto únicamente si la sanción grave corresponde y debe cobrarse.'}[k]||'No hay nuevos cobros disponibles para este piloto.');el('charge').textContent=k?'Crear '+(labels[k]||'cobro').toLowerCase():'Sin cobro disponible';
 if(clear)el('amount').value='';
}
el('concept').onchange=()=>{toggleAmount(true);el('charge').disabled=!canCharge()};
el('pilots').onchange=()=>{toggleAmount(true);render()};
function put(parent,tag,s){const x=document.createElement(tag);x.textContent=s;parent.append(x);return x}
function pendientes(lunes){return (state.gastos||[]).filter(g=>!g.CORTE&&!g.ANULADO&&(!lunes||g.FECHA<=lunes))}
function suma(gs){return gs.reduce((s,g)=>s+Number(g.VALOR),0)}
function pagosParaCorte(){
 const usados=new Set(state.cortes.flatMap(c=>String(c.PAGOS_INCLUIDOS||'').split(',').map(x=>x.trim()).filter(Boolean)));
 return state.pagos.filter(p=>{const id=String(p.ID_PAGO||'').trim();if(p.ESTADO!=='CONFIRMADO'||!id||usados.has(id))return false;usados.add(id);return true;});
}
function totalizar(){
 const date=el('corte').elements.lunes.value;
 if(el('cardSum'))el('cardSum').textContent=date?'Descuentos por tarjetas: '+money(suma(tarjetasCorte(date)))+' · Ya reflejados en los saldos.':'';
 const lunes=el('corte').elements.lunes.value,gs=pendientes(state.hoy);
 const pagos=pagosParaCorte();
 el('sum').textContent=gs.length+' gastos sin corte hasta hoy · '+money(suma(gs));
 if(el('paymentSum'))el('paymentSum').textContent=pagos.length+' pagos confirmados sin corte · '+money(suma(pagos))+' (valor al actualizar; se incluirán los nuevos pagos confirmados al aprobar).';
}
function detalleGasto(box,g){
 put(box,'p',g.MOTIVO+' · '+money(g.VALOR));
 put(box,'small',fechaCO(g.FECHA)+' · '+g.REGISTRADO_POR);
}
let saving=false;
async function save26(action,p,done){
 if(saving)return;
 saving=true;
 try{await request(action,p,session);if(done)done();await refresh()}
 catch(e){alert(e.message+' Revisa el historial antes de repetir la operación.');throw e}
 finally{saving=false}
}
if(el('expense')){
 el('corte').elements.lunes.onchange=totalizar;
 const f=el('expense');
 f.oninput=()=>{delete f.dataset.key;el('expenseMsg').textContent=''};
 f.onsubmit=e=>{
  e.preventDefault();
  const motivo=f.elements.motivo.value.trim(),valor=Number(f.elements.valor.value),fecha=f.elements.fecha.value;
  if(!motivo||!Number.isSafeInteger(valor)||valor<1)return alert('Escribe un motivo y un valor válido.');
  if(pendientes().some(g=>g.FECHA===fecha&&g.MOTIVO===motivo&&Number(g.VALOR)===valor)&&!confirm('Ya existe un gasto igual. ¿Registrar otro?'))return;
  const id=f.dataset.key||('g'+crypto.randomUUID());f.dataset.key=id;
  run(()=>save26('gasto',{id,motivo,valor,fecha},()=>{f.reset();delete f.dataset.key;el('expenseMsg').textContent='Guardado · '+motivo+' · '+money(valor)}))
 };
}
function mostrarCortes(){
 if(!el('expense'))return;
 const fecha=el('expense').elements.fecha;fecha.max=state.hoy;if(!fecha.value)fecha.value=state.hoy;
 const form=el('corte'),lunes=form.elements.lunes;
 if(state.inicioOperativo)lunes.min=state.inicioOperativo;
 lunes.max=state.hoy;
 lunes.disabled=!operacionActiva();
 if(state.inicioOperativo)lunes.step='7';
 if(!lunes.value&&operacionActiva())lunes.value=state.week;
 form.querySelector('button[type=submit],button').disabled=!operacionActiva();
 if(el('inicioCorte'))el('inicioCorte').textContent=operacionActiva()?'El lunes identifica la semana. El corte incluye pagos confirmados y gastos registrados hasta el momento de aprobarlo, incluso si se realiza en otro día.':'Primer corte oficial a partir del '+fechaCO(state.inicioOperativo)+'.';
 totalizar();
 const exp=el('expenses'),gs=pendientes().reverse(),wasOpen=exp.querySelector('details[open]');
 exp.replaceChildren();
 const list=put(exp,'details','');list.open=!!wasOpen;
 put(list,'summary',gs.length+' gastos sin incluir en corte · '+money(suma(gs)));
 for(const g of gs){
  const row=put(list,'article','');detalleGasto(row,g);
  row.append(button('Anular gasto',async()=>{if(confirm('¿Anular '+g.MOTIVO+' por '+money(g.VALOR)+'?'))await save26('gasto',{anular:true,id:g.ID_GASTO})}));
 }
 const box=el('cortes'),opened=Array.from(box.querySelectorAll('details[open]'),d=>d.dataset.week);
 box.replaceChildren();
 if(!state.cortes.length)put(box,'p','Aquí aparecerá cada corte cuando lo apruebes.');
 for(const c of state.cortes.slice().reverse()){
  const lunes=c.LUNES_CIERRE,d=put(box,'details','');d.dataset.week=lunes;d.open=opened.includes(lunes);
  const head=put(d,'summary','');let total=0;
  put(d,'small','Aprobó '+c.APROBADO_POR+' · Cierre real: '+fechaCO(c.FECHA_HORA_CORTE||c.FECHA_APROBACION));
  put(d,'p','Ingresos '+money(c.INGRESOS_CONFIRMADOS)+' · Gastos '+money(c.OTROS_GASTOS)+' · Alejandra '+money(c.PAGO_ALEJANDRA)+' · Resultado '+money(c.UTILIDAD_REPARTIBLE));
  const ids=String(c.CREDITOS_INCLUIDOS||'').split(',');
  put(d,'p','Descuentos por tarjetas '+money(c.DESCUENTO_TARJETAS||0)+' · Ya aplicados al rodamiento');
  for(const t of state.tarjetas.filter(x=>ids.includes(x.ID_CREDITO)))put(d,'small',detalleCanje(t));
  for(const g of state.gastos.filter(g=>g.CORTE===lunes))detalleGasto(d,g);
  for(const [beneficiario,name] of Object.entries({DAVID:'David',CARLITOS:'Carlitos',COY:'Coy',DANIEL:'Daniel',PAGO_ALEJANDRA:'Alejandra'})){
   const events=state.entregas.filter(e=>e.LUNES_CIERRE===lunes&&e.BENEFICIARIO===beneficiario),last=events.at(-1);
   const due=Number(c[beneficiario]),paid=Number(last?.TOTAL_ENTREGADO||0),left=due-paid;
   total+=left;
   const row=put(d,'article','');
   if(!left)row.className='paid';
   put(row,'strong',name+' · '+(!due?'Sin pago asignado':!left?'Pagado':paid?'Parcial':'Pendiente'));
   put(row,'p','Asignado '+money(due)+' · Entregado '+money(paid)+' · Saldo '+money(left));
   for(const e of events)put(row,'small',fechaCO(e.FECHA_HORA)+' · '+(e.TIPO==='REVERSO'?'Corrección ':'Entrega ')+money(e.ABONO)+' · '+e.REGISTRADO_POR);
   const record=async(abono,reverso=false)=>{
    if(!Number.isSafeInteger(abono)||abono<=0||(!reverso&&abono>left))return alert('Ingresa pesos enteros sin superar el saldo.');
    if(confirm('Corte '+fechaCO(lunes)+' · '+name+'\n'+(reverso?'¿Anular el registro de la última entrega de ':'¿Confirmas que ya entregaste ')+money(abono)+'?\nSolo se actualiza el registro.'))await save26('entregaCorte',{lunes,beneficiario,abono,reverso,previous:last?.ID_MOVIMIENTO||''});
   };
   if(left>0)row.append(button('Marcar pagado',()=>record(left)),button('Abonar',()=>{const v=prompt('Valor entregado a '+name+' en pesos, sin puntos. Saldo '+money(left));if(v!==null)return record(Number(v))}));
   if(last?.ABONO>0){const undo=button('Corregir última entrega',()=>record(Number(last.ABONO),true));undo.className='minor';row.append(undo)}
  }
  head.textContent=fechaCO(lunes)+' · '+(total?'Por entregar '+money(total):'Sin saldo pendiente');
 }
}
el('corte').onsubmit = event => {
  event.preventDefault();
  const form = event.currentTarget;
  if(!operacionActiva())return alert('La operación oficial comienza el '+state.inicioOperativo+'.');
  const gastos=pendientes(state.hoy),p = {lunes:form.elements.lunes.value,pagoAlejandra:Number(form.elements.alejandra.value),
    idsTarjetas:tarjetasCorte(form.elements.lunes.value).map(t=>t.ID_CREDITO),otrosGastos:suma(gastos),idsGastos:gastos.map(g=>g.ID_GASTO)};
  if (!confirm('¿Aprobar el corte del ' + fechaCO(p.lunes) + ' con ' + money(p.pagoAlejandra) +
      ' para Alejandra y ' + money(p.otrosGastos) + ' en otros gastos?\nDescuentos ya aplicados por tarjetas: '+money(suma(tarjetasCorte(p.lunes)))+'\nSe incluirán todos los pagos confirmados sin corte hasta el momento de aprobar. Los pendientes quedarán para el siguiente cierre.')) return;
  run(async () => {
    const b=form.querySelector('button[type=submit],button');b.disabled=true;
    try{
     const result=await request('aprobarCorte',p,session);
     form.reset();
     if(el('cutStatus'))el('cutStatus').textContent=result?.fechaHora?'Corte aprobado el '+fechaCO(result.fechaHora)+' · '+result.cantidadPagos+' pagos · '+money(result.ingresos):'Corte aprobado.';
     await refresh();
    }finally{b.disabled=!operacionActiva()}
  });
};

function addMessage(a,c,code){
 if(state.portalActivo&&state.accesosPiloto?.includes(code)){put(a,'small','Disponible en Mi FUSAYA.');return}
 const pilot=state.pilotos.find(p=>p.CODIGO===code),number=String(pilot.WHATSAPP);
 const message=['*FUSAYA MOTOS*','Hola, '+pilot.ALIAS+' ('+code+').',labels[c.CONCEPTO]||c.CONCEPTO,...(c.CONCEPTO==='RODAMIENTO'?['Semana del '+fechaCO(c.PERIODO_LUNES)]:[]),...(Number(c.CREDITO_TARJETA)>0?['Rodamiento: '+money(c.VALOR),'Descuento por tarjetas: '+money(c.CREDITO_TARJETA)]:[]),'Total: *'+money(c.SALDO)+' COP*','Destino: '+state.bank,'Llave: '+state.key,'','*¿Cómo reportar el pago?*','🏦 *Transferencia:* Envía el total a la llave indicada. Abre tu enlace, elige TRANSFERENCIA, adjunta una foto o captura del comprobante (JPG/PNG) y pulsa Enviar reporte.','💵 *Efectivo:* Entrega el total a un administrador autorizado. Abre tu enlace, elige EFECTIVO, selecciona quién recibió el dinero y pulsa Enviar reporte.','','Tu pago quedará pendiente hasta que la administración lo confirme.',...(c.CONCEPTO==='REINGRESO'?['Tu estado seguirá inactivo hasta que un administrador confirme el reingreso.']:[]),'🔗 *Tu enlace personal de pago:*',enlacePagoOficial(c.ENLACE_PAGO),'No compartas este enlace con otras personas.'].join('\n');
 const link=document.createElement('a');link.textContent='Enviar por WhatsApp';link.target='_blank';link.rel='noopener noreferrer';link.href='https://wa.me/'+(number.length===10?'57':'')+number+'?text='+encodeURIComponent(message);
 a.append(document.createElement('br'),link,button('Copiar mensaje',async()=>{await navigator.clipboard.writeText(message);link.textContent='Copiado · Abrir WhatsApp';}));
}
const rateNames=['RODAMIENTO','SANCION_LEVE','SANCION_GRAVE'];
let dirtyRates=false,baseRates,working=false;
function weeklyPlan(){
 const active=state.pilotos.filter(p=>canRide(p)&&p.LISTO_RODAR!==false).map(p=>p.CODIGO).sort();
 const missing=[],ready=[];
 for(const code of active){
  const c=state.cargos.find(c=>c.CODIGO_PILOTO===code&&c.PERIODO_LUNES===state.week&&c.ESTADO!=='ANULADO'&&['RODAMIENTO','INSCRIPCION','REINGRESO'].includes(c.CONCEPTO));
  if(!c)missing.push(code);
  else if(c.ESTADO==='ABIERTO'&&Number(c.SALDO)>0&&!state.pagos.some(p=>p.ID_CARGO===c.ID_CARGO&&['PENDIENTE','CONFIRMADO'].includes(p.ESTADO)))ready.push(c);
 }
 return {active,missing,ready};
}
function weeklyView(){
 const gen=el('generate'),auto=!!(state.portalActivo&&state.automatico);gen.hidden=auto;
 const notice=el('weeklyMode');if(notice)notice.textContent=auto?'Rodamiento automático cada lunes: aparece en Mis cobros del piloto con los descuentos aplicables. No necesitas generar mensajes. WhatsApp es solo una alternativa para pilotos sin acceso activo.':'Automatización no confirmada. Usa el respaldo manual solo si administración lo autoriza; crea los cobros que falten, no confirma pagos.';
 const {active,missing,ready}=weeklyPlan();
 el('weekSummary').textContent=!operacionActiva()?'Inicio oficial: '+fechaCO(state.inicioOperativo)+' · '+active.length+' pilotos habilitados. La generación de cobros se habilitará ese día.':'Semana del '+fechaCO(state.week)+' · '+money(price('RODAMIENTO'))+' por piloto · '+active.length+' habilitados · '+missing.length+' pendientes de generación · '+ready.length+(ready.length===1?' cobro abierto':' cobros abiertos');
 el('generate').disabled=auto||working||!operacionActiva()||!active.length||!state.week;
 el('weeklyList').replaceChildren(...ready.map(c=>{
  const a=document.createElement('article');
  a.textContent=c.CODIGO_PILOTO+' · '+labels[c.CONCEPTO]+' · '+money(c.SALDO);
  addMessage(a,c,c.CODIGO_PILOTO);return a;
 }));
 if(!dirtyRates){
  baseRates=Object.fromEntries(rateNames.map(k=>[k,price(k)]));
  for(const k of rateNames)el('ratesForm').elements[k].value=baseRates[k];
 }
}
if(el('weekBox')){
 el('ratesForm').oninput=()=>{dirtyRates=true;el('savedRates').textContent='Cambios sin guardar.'};
 el('ratesForm').onsubmit=e=>{
  e.preventDefault();const f=e.currentTarget,b=f.querySelector('button');
  const rates=Object.fromEntries(rateNames.map(k=>[k,Number(f.elements[k].value)]));
  if(!confirm('¿Guardar estos valores para los próximos cobros?\n'+rateNames.map(k=>labels[k]+' · '+money(rates[k])).join('\n')))return;
  b.disabled=true;
  run(async()=>{
   try{await request('rates',{rates,previous:baseRates},session);}
   catch(err){dirtyRates=false;el('savedRates').textContent=err.message+' Pulsa Actualizar pilotos para recargar los valores.';throw err}
   dirtyRates=false;el('savedRates').textContent='Valores guardados.';await refresh();
  }).finally(()=>b.disabled=false);
 };
 el('generate').onclick=()=>{
  if(working||!operacionActiva())return;
  const {active,missing,ready}=weeklyPlan();
  const status=el('weeklyStatus');
  if(dirtyRates){status.textContent='Guarda los valores antes de crear cobros.';el('tarifas').open=true;return}
  if(!missing.length){status.textContent=ready.length?'Los cobros abiertos aparecen abajo. No se duplicaron cobros.':'No hay cobros pendientes de crear para esta semana.';return}
  const amount=price('RODAMIENTO'),week=state.week;
  const dto=missing.reduce((sum,code)=>sum+rebaja(code,week),0);
  if(!confirm('Semana del '+fechaCO(week)+'\n¿Crear '+missing.length+' cobros con base de '+money(amount)+'?\nDescuentos por tarjetas: '+money(dto)+'\nTotal estimado: '+money(amount*missing.length-dto)+'\nRevisa cada saldo en Mi FUSAYA.'))return;
  working=true;el('generate').disabled=true;status.textContent='Creando los cobros pendientes…';
  run(async()=>{
   try{
    const count=await request('weekly',{week,amount,codes:active},session);
    await refresh();status.textContent='Cobros nuevos: '+count+'. Revisa los saldos en cada cuenta.';
   }catch(err){status.textContent=err.message+' Actualiza la lista antes de volver a intentarlo.';throw err}
  }).finally(()=>{working=false;el('generate').disabled=!operacionActiva()||!weeklyPlan().active.length;});
 };
}

function enlacePagoOficial(value){
 try{const u=new URL(value);if(u.origin==='https://fusayatarifas.github.io'&&u.pathname==='/fusaya-admin-app/contabilidad/pagar.html')return 'https://pagos.fusaya.com.co/'+u.search+u.hash;}catch{}
 return value;
}
