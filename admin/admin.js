let credential='',items=[],active='',connected=false,ingresoSeleccionado='',accessPhone='';
function clearAccess(){ $('secret').textContent='';$('copyAccess').hidden=$('sendAccess').hidden=true;accessPhone=''; }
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
document.querySelectorAll('[data-guide-go]').forEach(b=>b.onclick=()=>switchTo(b.dataset.guideGo));
document.querySelectorAll('[data-control-jump]').forEach(b=>b.onclick=()=>document.getElementById(b.dataset.controlJump).scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}));
function switchTo(name){
 if(!credential||!tabs.some(b=>b.dataset.tab===name))return;
 active=name;clearAccess();$('status').textContent='';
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
window.enfocarEscaner=(child,open)=>{const frame=frames.get('pilotos');if(!frame||frame.contentWindow!==child||child.location.origin!==location.origin)return;if(!open||active==='pilotos')frame.classList.toggle('scanner-fullscreen',!!open)};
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
 $('tools').hidden=true;clearAccess();$('sync').textContent='Consultando conexión…';
 try{
 const data=await api('panelConductor');if(!data?.pilotos)throw Error('El servidor aún no está activo.');
 connected=true;items=data.pilotos;$('tools').hidden=false;
 $('sync').textContent='Portal conectado · '+(data.auto?'Rodamiento semanal automático':'Rodamiento automático pendiente');
 $('notice').value=data.aviso||'';
 const prev=ingresoSeleccionado||$('code').value;ingresoSeleccionado='';
 $('code').replaceChildren(new Option('Elige una ficha',''),...items.map(p=>new Option((p.alias?p.alias+' · ':'')+p.codigo+' · '+p.estado+' · '+(p.reingreso?'Reingreso disponible':p.inscripcion?'Inscripción disponible':'Sin nuevo cobro de ingreso'),p.codigo)));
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
 clearAccess();const p=items.find(x=>x.codigo===$('code').value);
 $('issue').disabled=$('revoke').disabled=!p;$('issue').textContent=p?.credencial?'Restablecer contraseña':'Generar contraseña';$('fees').replaceChildren();
 $('info').textContent=p?'Ficha '+p.codigo+' · WhatsApp '+p.telefono+' · '+p.estado+' · '+(p.credencial?'Contraseña creada':p.acceso?'Acceso anterior activo':'Sin contraseña personal'):'Selecciona una ficha para continuar.';
 if(!p)return;
 if(p.inscripcion||p.reingreso){
 const tipo=p.reingreso?'REINGRESO':'INSCRIPCION',nombre=p.reingreso?'reingreso':'inscripción';
 tag($('fees'),'h3','Paso 1 · Crear cobro de '+nombre);
 tag($('fees'),'p',p.reingreso?'Usa la ficha original. El piloto no se reactiva hasta confirmar el reingreso.':'Crea este cobro una sola vez. Aparecerá en Mis cobros cuando el piloto active su cuenta.');
 const label=tag($('fees'),'label','Valor autorizado (COP)');const n=tag(label,'input','');n.type='number';n.min=1;n.step=1;n.inputMode='numeric';n.value=p.reingreso?'80000':'200000';
 tag($('fees'),'small','Valor sugerido. Confirma el valor acordado antes de crear el cobro.');
 btn($('fees'),'Crear cobro de '+nombre,async()=>{const amount=Number(n.value);if(!Number.isSafeInteger(amount)||amount<1)throw Error('Escribe un valor válido en pesos.');if(!confirm('¿Crear '+nombre+' para '+p.codigo+' por '+cop(amount)+'? No confirma el pago.'))return;await api('charge',{codigo:p.codigo,concepto:tipo,amount,manual:true});invalidate('contabilidad');await loadControl();return 'Cobro creado: revisa Mis cobros y confirma el pago en Contabilidad.';})
 }else {tag($('fees'),'h3','No hay un nuevo cobro de ingreso disponible');tag($('fees'),'p','Puedes gestionar la contraseña sin generar otro cobro. Consulta los pagos en Contabilidad.');}
}
$('copyAccess').onclick=()=>act($('copyAccess'),async()=>{const value=$('secret').textContent;if(!value||$('copyAccess').hidden)return;await navigator.clipboard.writeText(value);return 'Mensaje de acceso copiado. Envíalo por privado al piloto.'});
$('sendAccess').onclick=()=>{const value=$('secret').textContent;if(!value||!/^3\d{9}$/.test(accessPhone))return;window.open('https://wa.me/57'+accessPhone+'?text='+encodeURIComponent(value),'_blank','noopener,noreferrer');};
$('code').onchange=selectPilot;$('reload').onclick=()=>act($('reload'),loadControl);
for(const id of ['issue','revoke'])$(id).onclick=()=>act($(id),async()=>{
 const codigo=$('code').value,p=items.find(x=>x.codigo===codigo);if(!p)return;
 if(!confirm(id==='revoke'?'¿Revocar el acceso de '+codigo+'?':p.credencial||p.acceso?'¿Restablecer la contraseña de '+(p.alias||codigo)+'? Se cerrará el acceso anterior.':'¿Generar la contraseña de '+(p.alias||codigo)+'?'))return;
 $('code').disabled=true;clearAccess();
 try{
 const d=await api('accesoConductor',{codigo,revocar:id==='revoke'});
 p.credencial=!!d.clave;p.acceso=false;
 if(active!=='control'||$('code').value!==codigo)return;
 selectPilot();
 if(!d.clave){$('secret').textContent='Acceso revocado';return}
 accessPhone=String(d.telefono);
 $('secret').textContent='🏍️ *BIENVENIDO A MI FUSAYA*\nHola, '+(p.alias||codigo)+'. Tu cuenta personal ya está disponible.\n\n📲 *Ingresa aquí:* https://pilotos.fusaya.com.co/\n*Usuario (WhatsApp):* '+accessPhone+'\n*Contraseña:* '+d.clave+'\n\n*Primeros pasos*\n1. Acepta los términos e inicia sesión con tus datos. Instala la app si el navegador te lo permite.\n2. En Mi ficha completa tus datos personales, de la moto y los contactos de emergencia.\n3. En Documentos escanea o sube los PDF solicitados. Administración los revisará.\n4. En Mis cobros consulta tu inscripción o reingreso si corresponde, el rodamiento automático de los lunes, descuentos y sanciones. Reporta tus pagos y espera confirmación.\n5. Consulta tarifas, historial y el manual directamente desde la app.\n\nGuarda tu contraseña en privado. Es la misma si cambias de celular; el anterior quedará desconectado al iniciar sesión en otro. Si la olvidas, solicita su restablecimiento.\n*FUSAYA MOTOS · Administración*';
 $('copyAccess').hidden=$('sendAccess').hidden=false;
 const shown=$('secret').textContent;setTimeout(()=>{if($('secret').textContent===shown)clearAccess()},300000);
 return 'Contraseña lista. Pulsa Enviar por WhatsApp y confirma el mensaje en el chat.';
 }finally{$('code').disabled=false}
});
$('publish').onclick=()=>act($('publish'),async()=>{await api('avisoConductor',{texto:$('notice').value});return 'Comunicado actualizado.'});