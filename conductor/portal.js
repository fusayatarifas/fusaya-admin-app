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
let account,tab='Mis cobros',device=demo?'demostracion':localStorage.getItem('fy.device')||'';
const fields={NOMBRES:'Nombres',APELLIDOS:'Apellidos',CEDULA:'Número de cédula',MOTO:'Marca y modelo',COLOR:'Color',PLACA:'Placa',EMERGENCIA_1_NOMBRE:'Nombre del primer contacto',EMERGENCIA_1_TELEFONO:'Teléfono del primer contacto',EMERGENCIA_2_NOMBRE:'Nombre del segundo contacto',EMERGENCIA_2_TELEFONO:'Teléfono del segundo contacto'};
const types={CEDULA:'Cédula',LICENCIA:'Licencia de conducción',TARJETA_PROPIEDAD:'Tarjeta de propiedad',ANTECEDENTES_JUDICIALES:'Antecedentes judiciales',SOAT:'SOAT',TECNOMECANICA:'Técnico-mecánica'};
const label=k=>({INSCRIPCION:'Inscripción',REINGRESO:'Reingreso',RODAMIENTO:'Rodamiento',SANCION_LEVE:'Sanción leve',SANCION_GRAVE:'Sanción grave'}[k]||k);
async function api(action,payload={}){
 if(demo){if(action==='miPanel')return muestra;if(action==='miCambio'){muestra.solicitudes.unshift({tipo:payload.tipo||'PERFIL',estado:'SIMULACIÓN',fecha:'Hoy'});return true}throw Error('Solo disponible con cuenta activa.')}
 const r=await fetch(window.FUSAYA_ENDPOINT,{method:'POST',credentials:'omit',cache:'no-store',body:JSON.stringify({action,payload,token:device})});
 const x=await r.json();if(!x.ok){if(x.error==='Acceso vencido.')reset();throw Error(x.error||'Sin acceso.')}return x.value
}
function reset(){device='';localStorage.removeItem('fy.device');account=null;$('private').hidden=$('logout').hidden=true;$('login').hidden=false;$('page').replaceChildren();$('activation').hidden=false;$('ready').textContent='Solicita una clave nueva a administración.'}
$('logout').onclick=async()=>{if(demo){location.reload();return}try{await api('miSalida')}finally{reset();location.reload()}};
$('activation').onsubmit=e=>{e.preventDefault();const f=e.target;act(f.querySelector('button'),async()=>{
 const data=await api('miActivacion',Object.fromEntries(new FormData(f)));device=data.dispositivo;localStorage.setItem('fy.device',device);f.reset();await refresh()
})};
$('reload').onclick=()=>act($('reload'),refresh);
const tabs={'Mis cobros':cobros,'Historial':historial,'Mi ficha':ficha,'Documentos':docs,'Manual y tarifas':manual};
for(const name of Object.keys(tabs))btn($('menu'),name,()=>{tab=name;draw()});
async function refresh(){
 const current=device;const next=await api('miPanel');if(current!==device)return;account=next;
 $('login').hidden=true;$('private').hidden=$('logout').hidden=false;
 $('who').textContent=account.codigo+' · '+account.estado;$('title').textContent='Hola, '+account.alias;
 $('due').textContent=cop(account.cargos.filter(c=>c.estado==='ABIERTO'&&!c.revision).reduce((s,c)=>s+c.saldo,0));
 $('review').textContent='En revisión: '+cop(account.cargos.filter(c=>c.revision).reduce((s,c)=>s+c.saldo,0));
 $('notice').textContent=[account.aviso,...account.alertas].filter(Boolean).join('\n');draw()
}
function draw(){for(const b of $('menu').children)b.setAttribute('aria-pressed',b.textContent===tab);$('page').replaceChildren();tabs[tab]($('page'))}
function cobros(page){
 const list=account.cargos.filter(c=>c.estado==='ABIERTO');
 if(!list.length)tag(page,'section','No tienes cobros abiertos.');
 for(const c of list){
 const box=tag(page,'section','');tag(box,'h2',label(c.concepto)+' · '+cop(c.saldo));tag(box,'p','Fecha de cobro · '+c.fecha);
 if(c.descuento)tag(box,'p','Base '+cop(c.base)+' · Descuento por tarjetas '+cop(c.descuento));
 if(c.revision){tag(box,'p','Recibimos tu reporte. Espera la confirmación de administración.');continue}
 if(c.concepto.startsWith('SANCION'))tag(box,'p','Puedes cumplir la suspensión o solicitar la habilitación mediante pago. Confirma con administración antes de volver a trabajar.');
 if(demo){pagoDemo(box,c);continue}
 if(c.link&&/^https:\/\/(script\.google\.com\/macros\/s\/|fusayatarifas\.github\.io\/)/.test(c.link)){
 tag(box,'p','En el portal elige efectivo e indica quién recibió el dinero, o transferencia y adjunta el comprobante.');
 const a=tag(box,'a','Pagar · efectivo o transferencia');a.href=c.link;a.rel='noreferrer';a.className='gold'
 }else tag(box,'p','Consulta con la oficina para gestionar este saldo.');
 }
 tag(page,'p','Descuentos por tarjetas pendientes de aplicar · '+cop(account.reserva));
}
function historial(page){
 const s=tag(page,'section','');tag(s,'h2','Pagos reportados');
 if(!account.pagos.length)tag(s,'p','Todavía no hay reportes.');
 for(const p of account.pagos){const row=tag(s,'article',label(p.concepto)+' · '+cop(p.valor));tag(row,'p',p.fecha+' · '+p.medio+' · '+p.estado);
 if(p.foto)btn(row,'Ver comprobante',async()=>{const data=await api('miComprobante',{id:p.id});const img=tag(row,'img','');img.alt='Comprobante';img.src='data:'+data.mime+';base64,'+data.data})}
 const h=tag(page,'section','');tag(h,'h2','Cobros y descuentos');
 for(const c of account.cargos)tag(h,'p',c.fecha+' · '+label(c.concepto)+' · '+cop(c.base)+' · Tarjetas '+cop(c.descuento)+' · '+c.estado);
}
function ficha(page){
 const s=tag(page,'section','');tag(s,'h2','Datos personales');tag(s,'p','WhatsApp de empresa · '+account.telefono+' · Solicita a la oficina los cambios de número.');
 const form=tag(s,'form','');for(const [key,name] of Object.entries(fields)){const l=tag(form,'label',name),i=tag(l,'input','');i.name=key;i.value=account.perfil[key]||'';i.maxLength=80;if(key.includes('TELEFONO'))i.type='tel'}
 const b=tag(form,'button','Enviar cambios a revisión');form.onsubmit=e=>{e.preventDefault();act(b,async()=>{await api('miCambio',{perfil:Object.fromEntries(new FormData(form))});await refresh();return 'Solicitud enviada a administración.'})};
 solicitud(s,'PERFIL');
 const p=account.perfil;btn(s,'Copiar presentación para WhatsApp',async()=>{await navigator.clipboard.writeText('🏍️ FUSAYA MOTOS\n¡Hola! Soy '+(p.NOMBRES||account.alias)+', tu piloto.\nMoto: '+(p.MOTO||'[Moto]')+' '+(p.COLOR||'[Color]')+' · Placa: '+(p.PLACA||'[Placa]')+'\nVerifica la placa antes de subir.\nEn domicilios mayores a $30.000 de compra acordamos un abono que se descuenta del total. Espera $1.000 por cada 10 minutos. Parqueadero a cargo del cliente si se requiere. Todo recargo requiere aprobación de administración y aviso previo.\nTarifas oficiales: https://fusayatarifas.github.io/tarifas/?v=2\nPágina web: https://fusaya.com.co/');return 'Plantilla copiada.'})
}
function solicitud(s,tipo){for(const x of account.solicitudes.filter(r=>r.tipo===tipo).slice(0,1))tag(s,'p','Última solicitud · '+x.estado+' · '+x.fecha)}
function docs(page){
 tag(page,'p','Para cédula, licencia y tarjeta de propiedad incluye ambas caras en un PDF por documento. La oficina revisará cada cambio.');
 for(const [key,name] of Object.entries(types)){
 const s=tag(page,'details',''),doc=account.docs.find(d=>d.tipo===key);tag(s,'summary',name+' · '+(doc?doc.vence||'Cargado':'Falta'));
 solicitud(s,key);
 if(doc&&!demo)btn(s,'Ver documento',async()=>{const file=await api('miDocumento',{id:doc.id});const a=tag(s,'a','Abrir PDF');a.href=URL.createObjectURL(new Blob([Uint8Array.from(atob(file),c=>c.charCodeAt(0))],{type:'application/pdf'}));a.target='_blank';a.rel='noopener';setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},180000)});
 const input=tag(s,'input','');input.type='file';input.accept='application/pdf';if(demo){input.hidden=true;if(doc)tag(s,'p','SOAT de ejemplo · Vigente. Puedes simular una renovación.');tag(s,'p','PDF de ejemplo. No necesitas subir archivos.');btn(s,'Simular envío a revisión',async()=>{await api('miCambio',{tipo:key});await refresh();return 'Simulación guardada solo en esta pantalla.'});continue}let date;
 if(['SOAT','TECNOMECANICA','LICENCIA'].includes(key)){date=tag(tag(s,'label','Vencimiento'),'input','');date.type='date'}
 btn(s,'Enviar PDF a revisión',async()=>{const f=input.files[0];if(!f||f.size>8*1024*1024||f.type!=='application/pdf')throw Error('Selecciona un PDF de hasta 8 MB.');
 if(date&&!date.value)throw Error('Indica la fecha de vencimiento.');
 const data=await new Promise((resolve,reject)=>{const r=new FileReader;r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=reject;r.readAsDataURL(f)});
 await api('miCambio',{tipo:key,vence:date?.value||'',data});await refresh();return 'Documento enviado a revisión.'})
 }
}
function manual(page){
 const s=tag(page,'section','');tag(s,'h2','Guía del piloto');
 for(const text of account.manual){const [head,...tail]=text.split('\n');const part=tag(s,'details','');tag(part,'summary',head);tag(part,'p',tail.join('\n'))}
 tag(s,'a','Consultar tarifas').href='/tarifas/';tag(s,'a','Contactar a la oficina').href='https://wa.me/573203900145'
}
(async()=>{try{if(demo){$('logout').textContent='Reiniciar';document.querySelector('header small').textContent='Piloto ficticio · DEMO';$('install').style.display='none';}if(device){await refresh();return}if((await api('estadoPortal'))?.listo!==true)throw Error();$('activation').hidden=false;$('ready').textContent='Activa tu acceso personal.'}catch(e){$('ready').textContent='Portal pendiente de activación o sin conexión. Conserva el enlace de pago enviado por la oficina.';if(device)$('status').textContent='Revisa tu conexión y vuelve a abrir la app.'}})();