const demo=new URLSearchParams(location.search).get('demo')==='1';
const muestra=demo?{codigo:'00_DEMO',alias:'David Demo',telefono:'320 390 0145',estado:'Activo · Ejemplo',aviso:'Vista de ejemplo · Ningún cambio afecta la contabilidad.',alertas:['SOAT · vence en 15 días'],docs:[{tipo:'SOAT',vence:'Vence en 15 días'}],perfil:{NOMBRES:'David Demo',MOTO:'NKD',COLOR:'Blanca',PLACA:'DEMO'},solicitudes:[],cargos:[{concepto:'RODAMIENTO',fecha:'lunes 21 de diciembre de 2026',base:40000,descuento:10000,saldo:30000,estado:'ABIERTO'},{concepto:'SANCION_LEVE',fecha:'martes 22 de diciembre de 2026',base:10000,descuento:0,saldo:10000,estado:'ABIERTO'}],pagos:[{concepto:'RODAMIENTO',valor:40000,medio:'EFECTIVO',fecha:'14 dic 2026',estado:'CONFIRMADO'}],reserva:0,manual:['Recorre la app con datos simulados. El manual completo se mostrará solo con una cuenta autorizada.','Mis cobros\nEl rodamiento y las sanciones se pagan por separado. Las tarjetas las registra administración.','Documentos\nTus cambios requieren revisión. Usa solo datos ficticios en esta demostración.']}:null;
function pagoDemo(box,c){
 const panel=tag(box,'div','');btn(panel,'Simular pago',()=>{
 panel.replaceChildren();tag(panel,'p','Elige un medio. No envíes dinero ni subas comprobantes reales.');
 for(const medio of ['Efectivo','Transferencia'])btn(panel,medio,()=>{
 panel.replaceChildren();tag(panel,'h3',medio+' · '+cop(c.saldo));if(medio==='Efectivo'){
 const s=tag(tag(panel,'label','¿Quién recibió el dinero?'),'select','');s.add(new Option('Administrador de ejemplo','demo'));
 }else tag(panel,'p','Comprobante ficticio adjunto · captura.png');
 btn(panel,'Simular envío',async()=>{c.revision=true;muestra.pagos.unshift({concepto:c.concepto,fecha:'Simulación',medio,valor:c.saldo,estado:'PENDIENTE'});await refresh();return 'Simulación en revisión. Recarga para reiniciar.'})
 })
 })
}
let account,tab='Mis cobros',historyFilter='rod',device=demo?'demostracion':localStorage.getItem('fy.device')||'';
const TERMS_VERSION='2026-12-21.1', TERMS_KEY=demo?'fy.terms.demo':'fy.terms.session';
let termsAccepted=null,reviewingTerms=false,starting=false;
try{termsAccepted=JSON.parse(localStorage.getItem(TERMS_KEY)||sessionStorage.getItem(TERMS_KEY)||'null')}catch{}
function termsValid(){return termsAccepted?.version===TERMS_VERSION&&typeof termsAccepted.acceptedAt==='string'}
function showTerms(review=false){
 window.PilotScan?.disposeAll();
 reviewingTerms=review;
 $('private').hidden=$('login').hidden=true;$('pilotTerms').hidden=false;
 $('termsForm').hidden=review;$('termsBack').hidden=!review;
 $('logout').hidden=!review;
 if(!review){$('termsCheck').checked=false;$('termsAccept').disabled=true}
 $('termsTitle').focus();window.scrollTo(0,0)
}
function clearTerms(){termsAccepted=null;try{sessionStorage.removeItem(TERMS_KEY);localStorage.removeItem(TERMS_KEY)}catch{}}
$('termsCheck').onchange=()=>{$('termsAccept').disabled=!$('termsCheck').checked};
$('termsForm').onsubmit=e=>{e.preventDefault();if(!$('termsCheck').checked||starting)return;
 termsAccepted={version:TERMS_VERSION,acceptedAt:new Date().toISOString()};
 try{sessionStorage.setItem(TERMS_KEY,JSON.stringify(termsAccepted));localStorage.setItem(TERMS_KEY,JSON.stringify(termsAccepted))}catch{}
 $('pilotTerms').hidden=true;startPortal()
};
$('viewTerms').onclick=()=>showTerms(true);
$('termsBack').onclick=()=>{reviewingTerms=false;$('pilotTerms').hidden=true;$('private').hidden=false;if(account)draw();window.scrollTo(0,0)};
const fields={NOMBRES:'Nombres',APELLIDOS:'Apellidos',CEDULA:'Número de cédula',MOTO:'Marca y modelo',COLOR:'Color',PLACA:'Placa',EMERGENCIA_1_NOMBRE:'Nombre del primer contacto',EMERGENCIA_1_TELEFONO:'Teléfono del primer contacto',EMERGENCIA_2_NOMBRE:'Nombre del segundo contacto',EMERGENCIA_2_TELEFONO:'Teléfono del segundo contacto'};
const types={CEDULA:'Cédula',LICENCIA:'Licencia de conducción',TARJETA_PROPIEDAD:'Tarjeta de propiedad',ANTECEDENTES_JUDICIALES:'Antecedentes judiciales',SOAT:'SOAT',TECNOMECANICA:'Técnico-mecánica'};
const label=k=>({INSCRIPCION:'Inscripción',REINGRESO:'Reingreso',RODAMIENTO:'Rodamiento',SANCION_LEVE:'Sanción leve',SANCION_GRAVE:'Sanción grave'}[k]||k);
async function api(action,payload={}){
 if(demo){if(action==='miPanel')return muestra;if(action==='miCambio'){muestra.solicitudes.unshift({tipo:payload.tipo||'PERFIL',estado:'SIMULACIÓN',fecha:'Hoy'});return true}throw Error('Solo disponible con cuenta activa.')}
 const r=await fetch(window.FUSAYA_ENDPOINT,{method:'POST',credentials:'omit',cache:'no-store',body:JSON.stringify({action,payload,token:device})});
 const x=await r.json();if(!x.ok){if(x.error==='Acceso vencido.')reset();throw Error(x.error||'Sin acceso.')}return x.value
}
function reset(){window.PilotScan?.disposeAll();clearTerms();device='';localStorage.removeItem('fy.device');account=null;$('private').hidden=$('logout').hidden=true;$('login').hidden=false;$('page').replaceChildren();$('activation').hidden=false;$('ready').textContent='Ingresa con tu WhatsApp y contraseña; si la olvidaste, contacta a administración.';showTerms()}
$('logout').onclick=async()=>{window.PilotScan?.disposeAll();if(demo){clearTerms();location.reload();return}try{await api('miSalida')}finally{reset();location.reload()}};
if($('togglePassword'))$('togglePassword').onclick=()=>{const input=$('pilotPassword');const show=input.type==='password';input.type=show?'text':'password';$('togglePassword').textContent=show?'Ocultar contraseña':'Mostrar contraseña'};
$('activation').onsubmit=e=>{e.preventDefault();const f=e.target;act(f.querySelector('button'),async()=>{
 if(!termsValid()){showTerms();return}const data=await api('miActivacion',Object.fromEntries(new FormData(f)));device=data.dispositivo;localStorage.setItem('fy.device',device);f.reset();await refresh()
})};
$('reload').onclick=()=>act($('reload'),refresh);
$('copyPresentation').onclick=()=>act($('copyPresentation'),copyPresentation);
const tabs={'Mis cobros':cobros,'Historial':historial,'Mi ficha':ficha,'Documentos':docs,'Consultar tarifas':page=>window.consultaTarifas(page),'Manual':manual};
const pilotIcons={'Mis cobros':'▤','Historial':'◷','Mi ficha':'▣','Documentos':'▧','Consultar tarifas':'⌕','Manual':'☷'};
for(const name of Object.keys(tabs)){const b=btn($('menu'),name,()=>{tab=name;draw();$('menu').scrollIntoView({block:'nearest'})});b.dataset.icon=pilotIcons[name];}
async function refresh(){
 if(!termsValid()){showTerms();return}
 const current=device;const next=await api('miPanel');if(current!==device)return;account=next;
 $('login').hidden=true;if(!reviewingTerms)$('private').hidden=false;$('logout').hidden=false;
 $('who').textContent=account.codigo+' · '+account.estado;$('title').textContent='Hola, '+account.alias;
 $('due').textContent=cop(account.cargos.filter(c=>c.estado==='ABIERTO'&&!c.revision).reduce((s,c)=>s+c.saldo,0));
 $('review').textContent='En revisión: '+cop(account.cargos.filter(c=>c.revision).reduce((s,c)=>s+c.saldo,0));
 $('notice').textContent=[account.aviso,...account.alertas].filter(Boolean).join('\n');renderWallet();draw()
}
function draw(){window.PilotScan?.disposeAll();for(const b of $('menu').children)b.setAttribute('aria-pressed',b.textContent===tab);$('page').replaceChildren();$('page').classList.remove('pilot-enter');void $('page').offsetWidth;$('page').classList.add('pilot-enter');tabs[tab]($('page'))}
function enlacePagoOficial(value){
 try{const u=new URL(value);if(u.origin==='https://fusayatarifas.github.io'&&u.pathname==='/fusaya-admin-app/contabilidad/pagar.html')return 'https://pagos.fusaya.com.co/'+u.search+u.hash;}catch{}
 return value;
}
function cobros(page){
 const intro=tag(page,'details','');intro.className='account-guide';tag(intro,'summary','¿Cómo funcionan mis cobros?');tag(intro,'p','Cada lunes se genera tu rodamiento automáticamente si estás habilitado. Paga únicamente el saldo que muestra la app: los descuentos por tarjetas ya están incluidos. Si el pago aparece En revisión, no lo repitas. Inscripción y reingreso los crea Administración cuando corresponda.');
 const list=account.cargos.filter(c=>c.estado==='ABIERTO');
 if(!list.length)tag(page,'section','No tienes cobros abiertos. Revisa Historial para ver los pagos y descuentos ya aplicados.');
 for(const c of list){
 const box=tag(page,'section','');box.className='charge-card';const state=tag(box,'span',c.revision?'En revisión':'Pendiente de pago');state.className=c.revision?'charge-state reviewing':'charge-state';tag(box,'h2',label(c.concepto)+' · '+cop(c.saldo));tag(box,'p','Fecha de cobro · '+c.fecha);
 if(c.descuento)tag(box,'p','Valor base '+cop(c.base)+' · Descuento aplicado '+cop(c.descuento)+' · Saldo a pagar '+cop(c.saldo));
 if(c.concepto==='INSCRIPCION')tag(box,'p','Ingreso nuevo: reporta el pago y espera la confirmación de administración.');
 if(c.concepto==='REINGRESO')tag(box,'p','Regreso: tu estado no se reactiva por enviar el reporte. Administración debe confirmar el pago.');
 if(c.revision){tag(box,'p','Recibimos tu reporte. Espera la confirmación de administración.');continue}
 if(c.concepto.startsWith('SANCION'))tag(box,'p','Puedes cumplir la suspensión o solicitar la habilitación mediante pago. Confirma con administración antes de volver a trabajar.');
 if(demo){pagoDemo(box,c);continue}
 const enlace=enlacePagoOficial(c.link);
 if(enlace&&/^https:\/\/(script\.google\.com\/macros\/s\/|fusayatarifas\.github\.io\/|pagos\.fusaya\.com\.co\/)/.test(enlace)){
 tag(box,'p','En el portal elige efectivo e indica quién recibió el dinero, o transferencia y adjunta el comprobante.');
 const a=tag(box,'a','Pagar · efectivo o transferencia');a.href=enlace;a.rel='noreferrer';a.className='gold'
 }else tag(box,'p','Consulta con la oficina para gestionar este saldo.');
 }
 tag(page,'p','Descuentos por tarjetas reservados para aplicar a un rodamiento · '+cop(account.reserva)+'. Los descuentos ya aplicados aparecen en cada cobro y en Historial.');
}
const statusLabel={PAGADO:'Pagado',ABIERTO:'Pendiente',CUBIERTO_TARJETAS:'Cubierto con tarjetas',CUBIERTO_REINGRESO:'Cubierto por reingreso',ANULADO:'Anulado',PENDIENTE:'En revisión',CONFIRMADO:'Confirmado',RECHAZADO:'Rechazado'};
const amount=v=>Number.isFinite(Number(v))?Number(v):0;
function pilotSummary(a){const rod=a.cargos.filter(c=>c.concepto==='RODAMIENTO'),san=a.cargos.filter(c=>String(c.concepto).startsWith('SANCION')),valid=rod.filter(c=>c.estado!=='ANULADO');return {rod,san,paid:valid.filter(c=>c.estado==='PAGADO').length,discount:valid.reduce((n,c)=>n+amount(c.descuento),0),reserved:a.reserva==null?null:amount(a.reserva),confirmed:a.pagos.filter(p=>p.estado==='CONFIRMADO').reduce((n,p)=>n+amount(p.valor),0),others:a.cargos.filter(c=>!rod.includes(c)&&!san.includes(c))}}
function pilotMetric(parent,title,value,hint){const box=tag(parent,'div','');box.className='pilot-metric';tag(box,'small',title);tag(box,'strong',value);if(hint)tag(box,'span',hint);return box}
function renderWallet(){const m=$('pilotWallet'),t=pilotSummary(account);m.replaceChildren();pilotMetric(m,'Rodamientos pagados',String(t.paid),'Historial');pilotMetric(m,'Descuentos aplicados',cop(t.discount),'En rodamientos');pilotMetric(m,'Reservados',t.reserved===null?'Sin dato':cop(t.reserved),'Para otro rodamiento')}
function pilotBadge(parent,status){const b=tag(parent,'span',statusLabel[status]||status||'Sin estado');b.className='pilot-badge '+(['PAGADO','CONFIRMADO','CUBIERTO_TARJETAS','CUBIERTO_REINGRESO'].includes(status)?'ok':['ABIERTO','PENDIENTE'].includes(status)?'wait':'neutral');return b}
function pilotField(parent,title,value){const f=tag(parent,'div','');tag(f,'small',title);tag(f,'strong',value)}
function pilotHistoryRow(parent,c,kind){const r=tag(parent,'article','');r.className='pilot-history-row';const top=tag(r,'div','');top.className='pilot-row-head';const title=tag(top,'div','');tag(title,'h3',kind==='tar'?'Descuento aplicado':label(c.concepto)||'Movimiento');tag(title,'small',(kind==='pagos'?'Reporte: ':'Cargo: ')+(c.fecha||'Sin fecha'));pilotBadge(top,kind!=='pagos'&&c.revision&&c.estado==='ABIERTO'?'PENDIENTE':c.estado);const grid=tag(r,'div','');grid.className='pilot-row-fields';if(kind==='pagos'){pilotField(grid,'Valor reportado',cop(amount(c.valor)));pilotField(grid,'Medio',c.medio||'No indicado');if(c.foto)btn(r,'Ver comprobante',async()=>{const old=r.querySelector('.pilot-proof');if(old){old.remove();return}const d=await api('miComprobante',{id:c.id});const img=tag(r,'img','');img.className='pilot-proof';img.alt='Comprobante de pago';img.src='data:'+d.mime+';base64,'+d.data})}else{pilotField(grid,'Valor base',cop(amount(c.base)));pilotField(grid,'Descuento aplicado',cop(amount(c.descuento)));pilotField(grid,'Saldo registrado',cop(amount(c.saldo)))}return r}
function historial(page){const s=tag(page,'section','');s.className='pilot-history';const head=tag(s,'div','');head.className='pilot-section-head';const info=tag(head,'div','');tag(info,'h2','Mi historial financiero');tag(info,'p','Consulta tus movimientos y verifica sus estados.');const refreshButton=btn(head,'Actualizar',refresh);refreshButton.className='pilot-silver';const t=pilotSummary(account),metrics=tag(s,'div','');metrics.className='pilot-history-metrics';pilotMetric(metrics,'Pagos confirmados',cop(t.confirmed),'Todos los conceptos');pilotMetric(metrics,'Rodamientos pagados',String(t.paid));pilotMetric(metrics,'Descuentos aplicados',cop(t.discount));pilotMetric(metrics,'Descuentos reservados',t.reserved===null?'Sin dato':cop(t.reserved));const cats=tag(s,'div','');cats.className='pilot-history-tabs';cats.setAttribute('aria-label','Filtrar movimientos');const list=tag(s,'div','');list.className='pilot-history-list';const filtered={rod:t.rod,san:t.san,tar:t.rod.filter(c=>amount(c.descuento)>0&&c.estado!=='ANULADO'),pagos:account.pagos,otros:t.others};function render(){for(const b of cats.children)b.setAttribute('aria-pressed',String(b.dataset.filter===historyFilter));list.replaceChildren();if(historyFilter==='tar'){const msg=tag(list,'div','');msg.className='pilot-reserve';tag(msg,'strong','Reservados: '+(t.reserved===null?'No disponible':cop(t.reserved)));tag(msg,'p','Los descuentos aplicados se muestran por cargo. Los reservados se reflejarán cuando la oficina los aplique.')}if(!filtered[historyFilter].length)tag(list,'p','No hay movimientos registrados en esta categoría.').className='pilot-empty';for(const c of filtered[historyFilter])pilotHistoryRow(list,c,historyFilter)}for(const [key,title] of [['rod','Rodamientos'],['san','Sanciones'],['tar','Tarjetas'],['pagos','Pagos'],['otros','Ingreso y otros']]){const b=tag(cats,'button',title);b.type='button';b.dataset.filter=key;b.onclick=()=>{historyFilter=key;render()}}render()}
function ficha(page){
 const s=tag(page,'section','');s.className='profile-card';tag(s,'h2','Mi ficha personal');tag(s,'p','WhatsApp de empresa · '+account.telefono+' · Solicita a la oficina los cambios de número.');
 const form=tag(s,'form','');const groups=[['Identificación',['NOMBRES','APELLIDOS','CEDULA']],['Datos de tu moto',['MOTO','COLOR','PLACA']],['Contactos de emergencia',['EMERGENCIA_1_NOMBRE','EMERGENCIA_1_TELEFONO','EMERGENCIA_2_NOMBRE','EMERGENCIA_2_TELEFONO']]];for(const [title,keys] of groups){const group=tag(form,'fieldset','');group.className='profile-group';tag(group,'legend',title);const grid=tag(group,'div','');grid.className='profile-grid';for(const key of keys){const l=tag(grid,'label',fields[key]),i=tag(l,'input','');i.name=key;i.value=account.perfil[key]||'';i.maxLength=80;if(key.includes('TELEFONO'))i.type='tel';if(key==='CEDULA')i.inputMode='numeric'}}
 tag(form,'p','Revisa los datos antes de enviarlos. Los cambios quedan pendientes hasta que administración los apruebe.').className='context-note';const b=tag(form,'button','Enviar cambios a revisión');b.className='gold';form.onsubmit=e=>{e.preventDefault();act(b,async()=>{await api('miCambio',{perfil:Object.fromEntries(new FormData(form))});await refresh();return 'Solicitud enviada a administración.'})};
 solicitud(s,'PERFIL');
 btn(s,'Copiar presentación para WhatsApp',copyPresentation);
}
async function copyPresentation(){if(!account||!termsValid())return;const p=account.perfil;const mensaje=[
  '🏍️ *FUSAYA MOTOS* 💙❤️',
  '¡Hola! Soy '+(p.NOMBRES||account.alias)+', tu piloto asignado.',
  '',
  '🛵 *Moto:* '+(p.MOTO||'[Moto]')+' '+(p.COLOR||'[Color]'),
  '🔎 *Placa:* '+(p.PLACA||'[Placa]'),
  'Por tu seguridad, verifica mi nombre y placa antes de abordar.',
  '',
  '📋 *Información del servicio*',
  '• Para domicilios con compras mayores a $30.000, acordamos un abono que se descuenta del total.',
  '• Espera: $1.000 por cada 10 minutos.',
  '• Parqueadero: a cargo del cliente cuando se requiera.',
  '• Todo recargo requiere aprobación de administración y aviso previo.',
  '',
  '🌐 *Todo sobre FUSAYA:*',
  'https://fusaya.com.co/',
  'Consulta tarifas, grupo oficial, fidelización, redes y términos de uso en un solo lugar.',
  'FUSAYA facilita el contacto y la coordinación con conductores independientes registrados y sujetos a verificación documental. Los servicios deben cumplir la normativa aplicable.',
  'Recuerda reclamar tu tarjeta al finalizar el servicio.',
  '',
  'Gracias por confiar en FUSAYA MOTOS. 💙',
  '_Transporte y domicilios 24/7._'
 ].join('\n');await navigator.clipboard.writeText(mensaje);return 'Plantilla copiada.'}
function solicitud(s,tipo){for(const x of account.solicitudes.filter(r=>r.tipo===tipo).slice(0,1))tag(s,'p','Última solicitud · '+x.estado+' · '+x.fecha)}
function docs(page){
 const intro=tag(page,'section','');intro.className='pilot-doc-overview';tag(intro,'h2','Mis documentos');const complete=Object.keys(types).filter(k=>account.docs.some(d=>d.tipo===k)).length;const progress=tag(intro,'div','');progress.className='pilot-doc-progress';const fill=tag(progress,'span','');fill.style.width=(100*complete/Object.keys(types).length)+'%';progress.setAttribute('role','progressbar');progress.setAttribute('aria-valuemin','0');progress.setAttribute('aria-valuemax',String(Object.keys(types).length));progress.setAttribute('aria-valuenow',String(complete));tag(intro,'strong',complete+' de '+Object.keys(types).length+' documentos cargados');tag(intro,'p','Abre el documento que falta o debe renovarse. Elige Escanear documento o Subir PDF existente. La oficina revisará cada envío.');
 for(const [key,name] of Object.entries(types)){
 const s=tag(page,'details',''),doc=account.docs.find(d=>d.tipo===key);s.className='document-card';s.dataset.state=doc?'loaded':'missing';tag(s,'summary',name+' · '+(doc?doc.vence||'Cargado':'Falta'));
 solicitud(s,key);
 if(doc&&!demo)btn(s,'Ver documento',async()=>{const file=await api('miDocumento',{id:doc.id});const a=tag(s,'a','Abrir PDF');a.href=URL.createObjectURL(new Blob([Uint8Array.from(atob(file),c=>c.charCodeAt(0))],{type:'application/pdf'}));a.target='_blank';a.rel='noopener';setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},180000)});
 const host=tag(s,'div','');host.className='pilot-scan-host';let scanner=null;const code=account.codigo,session=device;
 const mount=()=>{if(scanner||!s.open)return;if(!window.PilotScan){host.textContent='No se pudo abrir el escáner. Actualiza la aplicación e inténtalo de nuevo.';return}host.replaceChildren();scanner=window.PilotScan.mount(host,{tipo:key,demo,requiresDate:['SOAT','TECNOMECANICA','LICENCIA'].includes(key),async onSubmit(payload){if(!termsValid()||!account||account.codigo!==code||session!==device||tab!=='Documentos')throw Error('Vuelve a abrir el documento desde tu cuenta.');await api('miCambio',payload);try{await refresh();$('status').textContent=demo?'Simulación guardada solo en esta pantalla.':'Documento enviado a revisión. Espera la aprobación de administración.'}catch{$('status').textContent='Solicitud enviada. Actualiza la app para consultar su estado.'}}})};
 s.addEventListener('toggle',()=>{if(s.open)mount();else if(scanner){scanner.dispose();scanner=null;host.replaceChildren()}});

 }
}
const guiaPiloto=[["1. Iniciar sesión",["Si eres nuevo, administración crea tu ficha y tu inscripción. No te registres de nuevo si ya tienes código; si vuelves, la oficina usa tu ficha original.","La oficina te envía el enlace de Mi FUSAYA y tu contraseña personal por WhatsApp.","Abre la app → escribe tu WhatsApp registrado y contraseña → pulsa Iniciar sesión. La sesión se mantiene abierta; si cambias de celular o cierras sesión, usa la misma contraseña. Si la olvidas, pide a la oficina restablecerla.","Usa Instalar si aparece el botón. También puedes añadir la página a la pantalla de inicio desde el navegador. No compartas tu clave ni uses la cuenta de otro piloto."]],["2. Revisar y pagar tus cobros",["En Mis cobros ves tus saldos individuales. No necesitas esperar un mensaje de WhatsApp cada lunes. Pulsa Actualizar para consultar la información más reciente.","Abre el cobro correcto y pulsa Pagar · efectivo o transferencia. Verifica tu identidad, el concepto y el valor antes de continuar. No sumes cobros distintos ni reportes dos veces el mismo pago.","En efectivo: entrega el dinero únicamente a personal autorizado y selecciona quién lo recibió en el portal. En transferencia: consulta los datos de pago oficiales que muestra el portal, realiza la transferencia y adjunta una imagen JPG o PNG legible del comprobante. No uses PDF para comprobantes de pago.","Envía el reporte y espera la confirmación de administración. Mientras aparezca En revisión, no repitas el envío. Si no hay enlace, pregunta a la oficina."]],["3. Rodamiento de los lunes y descuentos por tarjetas",["Si estás habilitado y tienes tu ingreso regularizado, el rodamiento se genera automáticamente cada lunes en Mis cobros. La base vigente es $40.000 COP; paga el saldo que muestre tu cuenta.","Por cada servicio de fidelización que la administración verifique (10 tarjetas), se reserva un descuento de $5.000. Ejemplo: dos servicios verificados descuentan $10.000 de $40.000, por lo que quedan $30.000 cuando ambos se aplican.","Consulta el descuento aplicado dentro del cobro y los descuentos reservados al final de Mis cobros. Si el rodamiento ya estaba generado, puede quedar reservado para otra semana. No reportes tarjetas por tu cuenta ni restes valores manualmente.","Si estás en mora, revisa el saldo real y habla con administración. Una sanción se maneja por separado. Si estás suspendido, espera confirmación antes de volver a prestar servicios."]],["4. Inscripción y reingreso",["Si eres nuevo, administración crea tu inscripción con el valor acordado (referencia $200.000 COP). Verás el cobro en Mis cobros al activar tu cuenta. Selecciónalo y reporta el pago.","Si regresas después de una suspensión y cumples las condiciones de reingreso, la oficina crea el cobro en tu ficha original (referencia $80.000 COP). No crees otra cuenta ni pagues un rodamiento por separado sin revisar el período cubierto.","En ambos casos el cobro se crea manualmente por administración, no el piloto. El reporte no significa que esté pagado: espera que administración confirme. Un reingreso confirmado reactiva el estado y cierra las deudas anteriores cubiertas por reingreso."]],["5. Confirmar tus pagos en Historial",["Pulsa Historial. Busca el concepto y la fecha, comprueba el valor y estado de tu reporte. PENDIENTE significa que administración todavía debe revisarlo; CONFIRMADO significa que ya fue aprobado.","Usa los filtros Rodamientos, Sanciones, Tarjetas, Pagos e Ingreso y otros. Si aparece Rechazado u otro estado que no entiendes, comunícate con la oficina antes de enviar un nuevo reporte. Si aparece Ver comprobante, puedes consultar la imagen que enviaste."]],["6. Completar o actualizar Mi ficha",["En Mi ficha escribe tus nombres y apellidos completos, número de cédula, marca y modelo de tu moto, color y placa tal como aparecen en tus documentos.","Completa los nombres y teléfonos de tus dos contactos de emergencia. Revisa cada campo y pulsa Enviar cambios a revisión. La oficina debe aprobarlos antes de que queden actualizados.","Si cambias de moto o algún dato, actualiza tu ficha original; para cambiar el WhatsApp de empresa, informa a administración. No solicites otra ficha ni otro código."]],["7. Subir documentos y renovaciones",["Abre Documentos y revisa Cédula, Licencia de conducción, Tarjeta de propiedad, Antecedentes judiciales, SOAT y Técnico-mecánica. Las secciones indican si falta un documento o si ya está cargado.","Abre el documento y selecciona Escanear. Pulsa Escanear documento y luego Escanear frente o reverso. Cuando aparezcan los bordes, captura el documento, confirma el recorte y revisa el PDF. Para cédula, licencia y tarjeta de propiedad captura ambas caras. También puedes subir un PDF ya escaneado (máximo 8 MB).","Escribe la fecha exacta de vencimiento cuando se solicite (SOAT, técnico-mecánica o licencia). Pulsa Enviar PDF a revisión y espera la aprobación. No envíes otra solicitud del mismo documento mientras esté pendiente.","Revisa la última solicitud. Si la oficina la rechaza, pregunta qué corregir y vuelve a enviar el archivo correcto. Renueva a tiempo y revisa las alertas de vencimiento."]],["8. Atender correctamente al cliente",["Toma los servicios por los grupos oficiales: responde al mensaje con tu sticker de piloto y espera la asignación. Si no te corresponde, retira tu sticker. No aceptes un servicio por fuera del procedimiento de FUSAYA.","En Mi ficha pulsa Copiar presentación para WhatsApp y pega la plantilla en el chat del cliente. Confirma que tu nombre, moto y placa sean correctos; el cliente debe poder verificarlos antes de abordar.","Abre Consultar tarifas en el menú principal de Mi FUSAYA. Busca el destino, selecciona el precio y cópialo si lo necesitas. Informa al cliente el valor y los recargos antes de prestar el servicio; consulta con administración si el destino no aparece o hay una situación especial.","Al finalizar o cancelar, reporta el estado en el grupo respondiendo al mensaje del servicio y realiza el registro que indique administración. No publiques documentos o información privada de los clientes."]],["9. Si necesitas ayuda",["Usa Actualizar si la ficha o el pago no aparecen. Verifica tu conexión y espera si el reporte está pendiente. Si no se resuelve, contacta a la oficina desde el botón de este manual, indica tu código y describe el problema.","Si Mi FUSAYA no está conectada todavía, usa el enlace de pago enviado por la oficina. No transfieras a cuentas que no hayas confirmado con FUSAYA."]]];
function manual(page){
 const s=tag(page,'section','');tag(s,'h2','Manual paso a paso del piloto');
 if(demo)tag(s,'p','Demostración: practica solo con datos ficticios. No envíes dinero ni documentos reales.');
 tag(s,'p','Abre cualquier sección para seguir las instrucciones de la app.');
 for(const [head,steps] of guiaPiloto){const part=tag(s,'details','');tag(part,'summary',head);const list=tag(part,'ol','');for(const step of steps){const li=tag(list,'li',step);li.style.margin='.65rem 0'}}
 if(!demo&&Array.isArray(account.manual)&&account.manual.length){const extras=tag(s,'details','');tag(extras,'summary','Indicaciones adicionales de administración');for(const text of account.manual){if(typeof text!=='string')continue;const [head,...tail]=text.split('\n');tag(extras,'h3',head);if(tail.length)tag(extras,'p',tail.join('\n'))}}
 btn(s,'Consultar tarifas oficiales',()=>{tab='Consultar tarifas';draw()});tag(s,'a','Página web de FUSAYA').href='https://fusaya.com.co/';btn(s,'Términos y condiciones del piloto',()=>showTerms(true));tag(s,'a','Términos y condiciones para usuarios').href='https://fusaya.com.co/#terminos';tag(s,'a','Contactar a la oficina').href='https://wa.me/573203900145'
}
async function startPortal(){if(starting)return;starting=true;$('login').hidden=false;try{if(demo){$('logout').textContent='Reiniciar';document.querySelector('header small').textContent='Piloto ficticio · DEMO';$('install').style.display='none';}if(device){await refresh();return}if((await api('estadoPortal'))?.listo!==true)throw Error();$('activation').hidden=false;$('ready').textContent='Inicia sesión con tu WhatsApp y contraseña.'}catch(e){$('ready').textContent='Portal pendiente de activación o sin conexión. Conserva el enlace de pago enviado por la oficina.';if(device)$('status').textContent='Revisa tu conexión y vuelve a abrir la app.'}finally{starting=false}}
if(termsValid())startPortal();else showTerms();
