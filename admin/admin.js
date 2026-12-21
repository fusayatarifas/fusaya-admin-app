let credential='',items=[],active='',connected=false,ingresoSeleccionado='';
const frames=new Map();
function login(){google.accounts.id.initialize({client_id:'1045173864788-s2lplb0rucbood2t5tuef9344k8e3jqe.apps.googleusercontent.com',callback:start});google.accounts.id.renderButton($('google'),{size:'large'})}
async function api(action,payload={},url=window.FUSAYA_ENDPOINT){
 const res=await fetch(url,{method:'POST',credentials:'omit',cache:'no-store',body:JSON.stringify({action,payload,token:credential})});
 const data=await res.json();if(!data.ok)throw Error(data.error||'Sin autorización.');return data.value
}
let initial=null;
async function start(resp){
 if(credential)return;
 credential=resp.credential;$('status').textContent='Verificando tu cuenta y preparando los saldos…';
 try{initial=await api('init');if(!Array.isArray(initial?.pilotos))throw Error('Vuelve a entrar con una cuenta autorizada.')}
 catch(e){credential='';$('status').textContent=e.message;return}
 $('status').textContent='';$('welcome').hidden=true;$('tabs').hidden=$('logout').hidden=false;switchTo('contabilidad');
 setTimeout(()=>location.reload(),55*60000)
}
$('logout').onclick=()=>location.reload();
const tabs=[...document.querySelectorAll('[data-tab]')];
const moduleIcons={contabilidad:'▤',pilotos:'▣','consulta-tarifas':'⌕','tarifas-admin':'✎',control:'◉',guia:'☷'};
tabs.forEach(b=>{b.dataset.icon=moduleIcons[b.dataset.tab];b.onclick=()=>switchTo(b.dataset.tab)});
document.querySelectorAll('[data-control-jump]').forEach(b=>b.onclick=()=>document.getElementById(b.dataset.controlJump).scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}));
function switchTo(name){
 if(!credential||!tabs.some(b=>b.dataset.tab===name))return;
 active=name;$('secret').textContent='';$('status').textContent='';
 for(const b of tabs)b.setAttribute('aria-pressed',b.dataset.tab===name);
 for(const [id,frame] of frames){if(id==='pilotos'&&id!==name){try{frame.contentWindow.detenerEscaneo?.()}catch{}}frame.hidden=id!==name;}
 $('control').hidden=name!=='control';
 $('guia').hidden=name!=='guia';$('consulta-tarifas').hidden=name!=='consulta-tarifas';if(name==='consulta-tarifas'){window.consultaTarifas($('consulta-tarifas'));return}if(name==='guia')return;
 if(name==='control'){act($('reload'),loadControl);return}
 if(frames.has(name))return;
 const frame=document.createElement('iframe');frame.title=tabs.find(b=>b.dataset.tab===name)?.textContent||name;
 if(name==='pilotos')frame.allow='web-share; camera';
 frame.src='../'+name+'/?integrado=1';frames.set(name,frame);$('status').textContent='Abriendo '+frame.title+'…';
 frame.onload=()=>{if(active===name)$('status').textContent=''};document.body.append(frame);
}
window.recibirModulo=(child,name,callback)=>{
 const frame=frames.get(name);
 if(!credential||!frame||frame.contentWindow!==child||child.location.origin!==location.origin||child.location.pathname!==new URL(frame.src).pathname)return;
 if(name==='contabilidad'&&initial){child.inicioAdministracion=initial;initial=null}
 callback({credential});
};
// Consulta de solo lectura: el expediente recibe únicamente registros del piloto solicitado.
function seleccionarHistorialExpediente(data,codigo){
 if(!Array.isArray(data?.cargos)||!Array.isArray(data?.pagos))throw Error('El historial de contabilidad no está disponible.');
 const pick=(rows,keys)=>rows.filter(r=>String(r.CODIGO_PILOTO)===codigo).map(r=>Object.fromEntries(keys.map(k=>[k,r[k]??''])));
 return {codigo,cargos:pick(data.cargos,['ID_CARGO','CONCEPTO','PERIODO_LUNES','FECHA_CARGO','VALOR','TOTAL_PAGADO','CREDITO_TARJETA','SALDO','ESTADO']),
 pagos:pick(data.pagos,['ID_PAGO','ID_CARGO','FECHA_REPORTE','FECHA_CONFIRMACION','VALOR','MEDIO','ESTADO']),
 tarjetas:Array.isArray(data.tarjetas)?pick(data.tarjetas,['ID_CREDITO','APLICADO_A_CARGO','PERIODO_LUNES','FECHA_HORA','SERVICIOS','VALOR','UNITARIO','ESTADO','REFERENCIA']):null};
}
window.historialExpediente=async(child,codigo)=>{
 const frame=frames.get('pilotos'),code=String(codigo??'').trim();
 if(!credential||active!=='pilotos'||!frame||frame.contentWindow!==child||child.location.origin!==location.origin||child.location.pathname!==new URL(frame.src).pathname||!code)throw Error('Abre el expediente desde Administración.');
 return seleccionarHistorialExpediente(await api('init'),code);
};
window.cambiarModulo=switchTo;
window.abrirIngresoPiloto=(child,codigo)=>{
 const frame=frames.get('pilotos');
 if(!credential||!frame||frame.contentWindow!==child||child.location.origin!==location.origin||child.location.pathname!==new URL(frame.src).pathname||!codigo)return;
 ingresoSeleccionado=String(codigo);switchTo('control');
};
async function loadControl(){
 $('tools').hidden=true;$('secret').textContent='';$('sync').textContent='Consultando conexión…';
 try{
 const data=await api('panelConductor');if(!data?.pilotos)throw Error('El servidor aún no está activo.');
 connected=true;items=data.pilotos;$('tools').hidden=false;
 $('sync').textContent='Portal conectado · '+(data.auto?'Rodamiento semanal automático':'Rodamiento automático pendiente');
 $('notice').value=data.aviso||'';
 const prev=ingresoSeleccionado||$('code').value;ingresoSeleccionado='';
 $('code').replaceChildren(new Option('Elige una ficha',''),...items.map(p=>new Option(p.codigo+' · '+p.estado+' · '+(p.reingreso?'Reingreso disponible':p.inscripcion?'Inscripción disponible':'Sin nuevo cobro de ingreso'),p.codigo)));
 $('code').value=items.some(x=>x.codigo===prev)?prev:'';selectPilot();
 const box=$('pending');box.replaceChildren();
 if(!data.solicitudes.length)tag(box,'p','Sin solicitudes pendientes.');
 for(const x of data.solicitudes){
 const row=tag(box,'article','');tag(row,'strong',x.codigo+' · '+x.tipo);
 tag(row,'p',x.detalle);
 if(x.pdf)btn(row,'Ver PDF',async()=>{const file=await api('revisionPDF',{id:x.id});const url=URL.createObjectURL(new Blob([Uint8Array.from(atob(file),c=>c.charCodeAt(0))],{type:'application/pdf'}));const link=tag(row,'a','Abrir archivo');link.href=url;link.target='_blank';link.rel='noopener';setTimeout(()=>{URL.revokeObjectURL(url);link.remove()},180000)});
 for(const aprobar of [true,false])btn(row,aprobar?'Aprobar':'Rechazar',async()=>{if(!confirm((aprobar?'Aprobar':'Rechazar')+' solicitud de '+x.codigo+' · '+x.tipo+'?'))return;await api('resolverFicha',{id:x.id,aprobar});invalidate('pilotos');await loadControl()});
 }
 }catch(e){$('sync').textContent='Accesos del piloto pendientes de conexión. Los otros módulos siguen disponibles.';return}
}
function invalidate(id){frames.get(id)?.remove();frames.delete(id)}
function selectPilot(){
 $('secret').textContent='';const p=items.find(x=>x.codigo===$('code').value);
 $('issue').disabled=$('revoke').disabled=!p;$('fees').replaceChildren();
 $('info').textContent=p?'Ficha '+p.codigo+' · WhatsApp '+p.telefono+' · '+p.estado+' · '+(p.acceso?'Acceso activo':'Sin activar'):'Selecciona una ficha para continuar.';
 if(!p)return;
 if(p.inscripcion||p.reingreso){
 const tipo=p.reingreso?'REINGRESO':'INSCRIPCION',nombre=p.reingreso?'reingreso':'inscripción';
 tag($('fees'),'h3','Paso 1 · Crear cobro de '+nombre);
 tag($('fees'),'p',p.reingreso?'Usa la ficha original. El piloto no se reactiva hasta confirmar el reingreso.':'Crea este cobro una sola vez. Aparecerá en Mis cobros cuando el piloto active su cuenta.');
 const label=tag($('fees'),'label','Valor autorizado (COP)');const n=tag(label,'input','');n.type='number';n.min=1;n.step=1;n.inputMode='numeric';n.value=p.reingreso?'80000':'200000';
 tag($('fees'),'small','Valor sugerido. Confirma el valor acordado antes de crear el cobro.');
 btn($('fees'),'Crear cobro de '+nombre,async()=>{const amount=Number(n.value);if(!Number.isSafeInteger(amount)||amount<1)throw Error('Escribe un valor válido en pesos.');if(!confirm('¿Crear '+nombre+' para '+p.codigo+' por '+cop(amount)+'? No confirma el pago.'))return;await api('charge',{codigo:p.codigo,concepto:tipo,amount,manual:true});invalidate('contabilidad');await loadControl();return 'Cobro creado: revisa Mis cobros y confirma el pago en Contabilidad.';})
 }else {tag($('fees'),'h3','No se requiere crear un nuevo cobro de ingreso');tag($('fees'),'p',/INACTIVO|REINGRESO/.test(String(p.estado))?'Revisa el estado y el historial: el reingreso solo se ofrece cuando el sistema lo habilita y no hay otro pendiente.':'Los pilotos antiguos ya regularizados están exentos de una nueva inscripción. Si este piloto es nuevo, puede tener una inscripción ya creada o confirmada. Comprueba el historial en Contabilidad antes de continuar.');}
}
$('code').onchange=selectPilot;$('reload').onclick=()=>act($('reload'),loadControl);
for(const id of ['issue','revoke'])$(id).onclick=()=>act($(id),async()=>{
 const codigo=$('code').value;if(!codigo||!confirm('Se cerrará el acceso anterior de '+codigo+'. ¿Continuar?'))return;
 const d=await api('accesoConductor',{codigo,revocar:id==='revoke'});
 $('secret').textContent=d.clave?'Solo para '+codigo+' · Vence en 30 minutos. Enviar por privado a '+d.telefono+'\n'+'https://pilotos.fusaya.com.co/'+'\nClave de un uso: '+d.clave:'Acceso revocado';
 setTimeout(()=>$('secret').textContent='',120000);
});
$('publish').onclick=()=>act($('publish'),async()=>{await api('avisoConductor',{texto:$('notice').value});return 'Comunicado actualizado.'});