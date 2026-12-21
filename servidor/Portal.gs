// Adjuntar al proyecto FUSAYA · Contabilidad. Ver guía de conexión antes de activar.
const fyCampos_=['NOMBRES','APELLIDOS','CEDULA','MOTO','COLOR','PLACA','EMERGENCIA_1_NOMBRE','EMERGENCIA_1_TELEFONO','EMERGENCIA_2_NOMBRE','EMERGENCIA_2_TELEFONO'];
const fyTipos_=['CEDULA','LICENCIA','TARJETA_PROPIEDAD','ANTECEDENTES_JUDICIALES','SOAT','TECNOMECANICA'];
function fyCheck_(ok,msg){if(!ok)throw Error(msg||'Acceso denegado.')}
function fyLibro_(){const id=properties.getProperty('FY_DOCUMENTOS_ID');fyCheck_(id&&id!==properties.getProperty('SPREADSHEET_ID'),'Revisa FY_DOCUMENTOS_ID.');return SpreadsheetApp.openById(id)}
function fyHoja_(name,headers){
 const sh=fyLibro_().getSheetByName(name);fyCheck_(sh,'Falta '+name);
 const [h,...values]=sh.getDataRange().getDisplayValues();fyCheck_(headers.every(k=>h.includes(k)),'Verifica encabezados de '+name);
 return {sh,h,rows:values.map((r,i)=>Object.assign({_fila:i+2},Object.fromEntries(h.map((k,j)=>[k,r[j]]))))}
}
function fyTel_(s){return String(s||'').replace(/\D/g,'').replace(/^57(?=3\d{9}$)/,'')}
function fyFichas_(){return fyHoja_('Pilotos',['CODIGO','WHATSAPP','ALIAS','CARPETA_DRIVE_ID','ESTADO'])}
function fyArchivo_(){return fyHoja_('Documentos',['ID_DOCUMENTO','CODIGO_PILOTO','TIPO_DOCUMENTO','VIGENTE','DRIVE_FILE_ID','FECHA_VENCIMIENTO'])}
function fyTexto_(v){const s=String(v||'').trim();fyCheck_(s.length<=80&&!/^[=+@-]/.test(s),'Verifica los datos ingresados.');return s}
function fyFecha_(d){if(!d)return '';const v=String(d).replace(/^'/,'');const m=v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);return m?m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0'):v.slice(0,10)}
function fyToken_(){return (Utilities.getUuid()+Utilities.getUuid()).replace(/-/g,'')}
function fyVinculo_(c){return 'fyAuth_'+hash_(c)}
function fyRegistro_(c){return JSON.parse(properties.getProperty(fyVinculo_(c))||'{}')}
function fyBase_(){return new Set(JSON.parse(properties.getProperty('fyExentos')||'[]'))}
function fyInscrito_(code,rows){return fyBase_().has(code)||rows.some(c=>c.CODIGO_PILOTO===code&&['INSCRIPCION','REINGRESO'].includes(c.CONCEPTO)&&c.ESTADO==='PAGADO')}
function fyPuede_(c,rows){return fyInscrito_(c,rows)&&!rows.some(r=>r.CODIGO_PILOTO===c&&['INSCRIPCION','REINGRESO'].includes(r.CONCEPTO)&&r.ESTADO==='ABIERTO')}
function fyVigente_(p){return p&&p.CODIGO&&p.ESTADO==='ACTIVO'}
function fySesion_(token){
 fyCheck_(/^[a-f0-9]{64}$/.test(String(token||'')),'Acceso vencido.');
 const digest=hash_(token),code=properties.getProperty('fySession_'+digest);
 fyCheck_(code,'Acceso vencido.');
 const p=fyFichas_().rows.find(x=>x.CODIGO===code),a=fyRegistro_(code);
 fyCheck_(fyVigente_(p)&&a.tel===fyTel_(p.WHATSAPP)&&a.session===digest&&a.until>Date.now(),'Acceso vencido.');if(a.passwordHash&&a.until-Date.now()<25*86400000){a.until=Date.now()+30*86400000;properties.setProperty(fyVinculo_(code),JSON.stringify(a))}return p
}
function fyClavePermanente_(){
 const abc='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let s='';
 for(let j=0;j<2;j++){let n=parseInt(Utilities.getUuid().replace(/-/g,'').slice(0,7),16)%33554432,part='';for(let i=0;i<5;i++){part=abc[n%32]+part;n=Math.floor(n/32)}s+=part}return s;
}
function fyControl_(p){
 const ficha=fyFichas_().rows.find(x=>x.CODIGO===p.codigo);fyCheck_(ficha,'Ficha no encontrada.');
 const key=fyVinculo_(p.codigo),a=fyRegistro_(p.codigo);
 if(p.revocar){if(a.session)properties.deleteProperty('fySession_'+a.session);properties.deleteProperty(key);return {}}
 const tel=fyTel_(ficha.WHATSAPP);fyCheck_(fyVigente_(ficha)&&/^3\d{9}$/.test(tel),'Revisa teléfono y estado de la ficha.');
 const clave=fyClavePermanente_(),salt=fyToken_();if(a.session)properties.deleteProperty('fySession_'+a.session);
 properties.setProperty(key,JSON.stringify({tel,passwordHash:hash_(salt+'|'+clave),salt,intentos:0,bloqueadoHasta:0}));return {clave,telefono:tel,permanente:true}
}
function fyCerrarSesion_(f){const c=f.CODIGO,a=fyRegistro_(c);if(a.session)properties.deleteProperty('fySession_'+a.session);if(a.passwordHash){delete a.session;delete a.until;properties.setProperty(fyVinculo_(c),JSON.stringify(a))}else properties.deleteProperty(fyVinculo_(c));return true}
function fyActivacion_(p){
 const tel=fyTel_(p.telefono),raw=String(p.clave||'').trim().replace(/[\s-]/g,''),key=raw.length===24?raw.toLowerCase():raw.toUpperCase(),msg='Verifica tu WhatsApp y contraseña. Si hiciste varios intentos incorrectos, espera 15 minutos.';
 fyCheck_(/^3\d{9}$/.test(tel)&&(/^[A-HJ-NP-Z2-9]{8,10}$/.test(key)||/^[a-f0-9]{24}$/.test(key)),msg);
 const now=Date.now(),f=fyFichas_().rows.filter(x=>fyVigente_(x)&&fyTel_(x.WHATSAPP)===tel).map(x=>({c:x.CODIGO,a:fyRegistro_(x.CODIGO)})).filter(x=>x.a.tel===tel&&(x.a.passwordHash?Number(x.a.bloqueadoHasta||0)<=now:x.a.clave&&x.a.until>now&&Number(x.a.intentos||0)<5));
 const match=f.filter(x=>x.a.passwordHash?x.a.passwordHash===hash_(x.a.salt+'|'+key):x.a.clave===hash_(key));
 if(match.length!==1){for(const x of f){x.a.intentos=Number(x.a.intentos||0)+1;if(x.a.passwordHash&&x.a.intentos>=5){x.a.bloqueadoHasta=now+900000;x.a.intentos=0}properties.setProperty(fyVinculo_(x.c),JSON.stringify(x.a));}throw Error(msg)}
 const {c,a}=match[0],dispositivo=fyToken_(),session=hash_(dispositivo);if(a.session)properties.deleteProperty('fySession_'+a.session);
 const next={tel,session,until:now+30*86400000};if(a.passwordHash)Object.assign(next,{passwordHash:a.passwordHash,salt:a.salt,intentos:0,bloqueadoHasta:0});
 properties.setProperties({[fyVinculo_(c)]:JSON.stringify(next),['fySession_'+session]:c});return {dispositivo}
}
function fyPet_(code){return table_('SolicitudesPiloto').rows.filter(r=>r.ID&&(!code||r.CODIGO===code)).reverse()}
function fyAdmin_(){
 const cargos=table_('Cargos').rows,dir=directorioOperativo_(cargos),pilotos=[];
 for(const f of fyFichas_().rows.filter(fyVigente_)){
 const p=dir.find(r=>r.CODIGO===f.CODIGO);if(!p)continue;const a=fyRegistro_(f.CODIGO);
 pilotos.push({codigo:f.CODIGO,alias:f.ALIAS,credencial:!!a.passwordHash,estado:p.ESTADO_OPERATIVO,telefono:f.WHATSAPP,acceso:!!a.session&&a.tel===fyTel_(f.WHATSAPP)&&a.until>Date.now(),inscripcion:!fyInscrito_(f.CODIGO,cargos)&&!cargos.some(c=>c.CODIGO_PILOTO===f.CODIGO&&c.CONCEPTO==='INSCRIPCION'&&c.ESTADO==='ABIERTO'),reingreso:p.PUEDE_REINGRESAR})
 }
 return {pilotos,auto:properties.getProperty('fyAuto')==='1',aviso:properties.getProperty('fyAviso'),solicitudes:fyPet_().filter(x=>x.ESTADO==='PENDIENTE').map(x=>({codigo:x.CODIGO,id:x.ID,tipo:x.TIPO,detalle:x.TIPO==='PERFIL'?Object.entries(JSON.parse(x.DETALLE)).map(([k,v])=>k+' · '+v).join(' / '):x.VENCE,pdf:!!x.ARCHIVO}))}
}
function fyPanel_(p){
 const code=p.CODIGO,cargos=table_('Cargos').rows,propios=cargos.filter(r=>r.CODIGO_PILOTO===code),oper=directorioOperativo_(cargos).find(x=>x.CODIGO===code);
 fyCheck_(oper,'Consulta tu estado con administración.');
 const payments=table_('Pagos').rows.filter(x=>x.CODIGO_PILOTO===code),hoy=day_();
 const docs=fyArchivo_().rows.filter(x=>x.CODIGO_PILOTO===code&&x.VIGENTE==='SI').map(x=>({tipo:x.TIPO_DOCUMENTO,vence:fyFecha_(x.FECHA_VENCIMIENTO),id:x.ID_DOCUMENTO}));
 const alertas=[];for(const d of docs.filter(d=>d.vence)){const dias=Math.round((Date.parse(d.vence)-Date.parse(hoy))/86400000);if(dias<=30)alertas.push(d.tipo+(dias<0?' vencido':dias===0?' vence hoy':' vence en '+dias+' días'))}
 const pagos=payments.map(r=>({id:r.ID_PAGO,concepto:propios.find(c=>c.ID_CARGO===r.ID_CARGO)?.CONCEPTO,estado:r.ESTADO,medio:r.MEDIO,fecha:r.FECHA_REPORTE,valor:Number(r.VALOR),foto:!!r.DRIVE_FILE_ID})).reverse();
 return {codigo:code,alias:p.ALIAS,telefono:p.WHATSAPP,estado:oper.ESTADO_OPERATIVO,perfil:Object.fromEntries(fyCampos_.map(k=>[k,p[k]||''])),docs,alertas,pagos,
 cargos:propios.map(c=>({concepto:c.CONCEPTO,estado:c.ESTADO,fecha:c.FECHA_CARGO,base:Number(c.VALOR),saldo:Number(c.SALDO),descuento:Number(c.CREDITO_TARJETA),revision:payments.some(r=>r.ID_CARGO===c.ID_CARGO&&r.ESTADO==='PENDIENTE'),link:c.ESTADO==='ABIERTO'&&(c.CONCEPTO!=='RODAMIENTO'||oper.PUEDE_RODAR)?c.ENLACE_PAGO:''})).reverse(),
 reserva:canjesVista_(cargos).filter(t=>t.CODIGO_PILOTO===code&&t.ESTADO==='RESERVADO').length*5000,
 solicitudes:fyPet_(code).map(x=>({tipo:x.TIPO,estado:x.ESTADO,fecha:x.FECHA})),aviso:properties.getProperty('fyAviso'),manual:fyManual_()}
}
function fyManual_(){return JSON.parse(properties.getProperty('FY_MANUAL')||'[]')}
function fyPDF_(id){
 const b=DriveApp.getFileById(id).getBlob();fyCheck_(b.getContentType()==='application/pdf','El archivo no es PDF.');return Utilities.base64Encode(b.getBytes())
}
function fyCambio_(f,p){
 const tipo=String(p.tipo||'PERFIL'),c=f.CODIGO;
 fyCheck_(tipo==='PERFIL'||fyTipos_.includes(tipo),'Documento no permitido.');
 fyCheck_(!fyPet_(c).some(x=>x.ESTADO==='PENDIENTE'&&x.TIPO===tipo),'Ya tienes una solicitud en revisión.');
 const r={ID:Utilities.getUuid(),CODIGO:c,TIPO:tipo,FECHA:horaCorte_(),ESTADO:'PENDIENTE'};
 if(tipo==='PERFIL'){
 const vals={};for(const k of fyCampos_)if(k in p.perfil&&String(f[k]||'')!==fyTexto_(p.perfil[k]))vals[k]=fyTexto_(p.perfil[k]);
 fyCheck_(Object.keys(vals).length,'No hay cambios.');r.DETALLE=JSON.stringify(vals);r.ANTES=JSON.stringify(Object.fromEntries(Object.keys(vals).map(k=>[k,String(f[k]||'')])));
 }else{
 if(['SOAT','TECNOMECANICA','LICENCIA'].includes(tipo)){
 fyCheck_(/^\d{4}-\d\d-\d\d$/.test(p.vence)&&new Date(p.vence+'T12:00:00Z').toISOString().slice(0,10)===p.vence,'Fecha inválida.');r.VENCE="'"+p.vence}
 fyCheck_(typeof p.data==='string'&&p.data.length<11200000&&p.data.startsWith('JVBERi0'),'Usa un PDF de hasta 8 MB.');
 const bytes=Utilities.base64Decode(p.data);fyCheck_(bytes.length<=8388608,'Archivo grande.');
 const folder=DriveApp.getFolderById(f.CARPETA_DRIVE_ID);
 r.ARCHIVO=folder.createFile(Utilities.newBlob(bytes,'application/pdf',tipo+'-'+r.ID+'.pdf')).getId();
 }
 append_('SolicitudesPiloto',r);return true
}
function fyResolver_(p,email){
 const r=fyPet_().find(x=>x.ID===p.id&&x.ESTADO==='PENDIENTE');fyCheck_(r&&typeof p.aprobar==='boolean','Solicitud ya atendida.');
 if(p.aprobar){
 const personas=fyFichas_(),f=personas.rows.find(x=>x.CODIGO===r.CODIGO);fyCheck_(fyVigente_(f),'Revisa la ficha.');
 if(r.TIPO==='PERFIL'){
 const vals=JSON.parse(r.DETALLE),antes=JSON.parse(r.ANTES);
 for(const k of Object.keys(vals))fyCheck_(fyCampos_.includes(k)&&personas.h.includes(k)&&[antes[k],vals[k]].includes(String(f[k]||'')),'La ficha cambió. Revisa y solicita de nuevo.');
 for(const [k,v] of Object.entries(vals))personas.sh.getRange(f._fila,personas.h.indexOf(k)+1).setNumberFormat('@').setValue(fyTexto_(v))
 }else{
 const d=fyArchivo_(),obj={ID_DOCUMENTO:r.ID,CODIGO_PILOTO:r.CODIGO,TIPO_DOCUMENTO:r.TIPO,NOMBRE_ARCHIVO:r.TIPO+'-'+r.ID+'.pdf',DRIVE_FILE_ID:r.ARCHIVO,MIME_TYPE:'application/pdf',FECHA_CARGA:horaCorte_(),FECHA_VENCIMIENTO:r.VENCE?"'"+fyFecha_(r.VENCE):'',VIGENTE:'SI',SUBIDO_POR:email,OBSERVACIONES:'Revisión en Mi FUSAYA'};
 if(!d.rows.some(x=>x.ID_DOCUMENTO===r.ID))d.sh.appendRow(d.h.map(k=>obj[k]??''));
 for(const x of d.rows)if(x.CODIGO_PILOTO===r.CODIGO&&x.TIPO_DOCUMENTO===r.TIPO&&x.VIGENTE==='SI'&&x.ID_DOCUMENTO!==r.ID)d.sh.getRange(x._fila,d.h.indexOf('VIGENTE')+1).setValue('NO')
 }}
 edit_('SolicitudesPiloto',r.row,{REVISOR:email,REVISION:horaCorte_(),ESTADO:p.aprobar?'APROBADO':'RECHAZADO'});return true
}
function fyLote_(){
 verificarInicio_();
 const cfg=config_(),period=week_(),amount=Number(cfg.RODAMIENTO),charges=table_('Cargos'),tokens=table_('Tokens');
 fyCheck_(Number.isSafeInteger(amount)&&amount>0,'Revisa rodamiento.');
 fyCheck_(!historial26_('Cortes').some(x=>x.LUNES_CIERRE>=period),'Corte cerrado.');
 const covered=new Set(charges.rows.filter(c=>c.PERIODO_LUNES===period&&c.ESTADO!=='ANULADO'&&['RODAMIENTO','INSCRIPCION','REINGRESO'].includes(c.CONCEPTO)).map(c=>c.CODIGO_PILOTO));
 const codes=new Set(directorioOperativo_(charges.rows).filter(x=>x.PUEDE_RODAR&&fyPuede_(x.CODIGO,charges.rows)&&!covered.has(x.CODIGO)).map(x=>x.CODIGO));
 const pairs=[...codes].map(c=>prepararCargo_(c,'RODAMIENTO','Automático',cfg,period,amount));if(!pairs.length)return 0;
 aplicarPrevios_(charges,pairs,period);
 for(const [t,k] of [[tokens,'token'],[charges,'cargo']])t.sheet.getRange(t.sheet.getLastRow()+1,1,pairs.length,t.headers.length).setValues(pairs.map(x=>t.headers.map(h=>x[k][h]??'')));
 return pairs.length
}
function relojFusaya(){
 if(properties.getProperty('fyAuto')!=='1'||day_()<INICIO_OPERATIVO||day_()!==week_()||properties.getProperty('fyGenerado')===week_())return;
 const lock=LockService.getScriptLock();if(!lock.tryLock(20000))return;
 try{const l=week_();if(properties.getProperty('fyGenerado')!==l){fyLote_();SpreadsheetApp.flush();properties.setProperty('fyGenerado',l)}}finally{lock.releaseLock()}
}
function configurarPortalFusaya(){
 fyCheck_(Session.getEffectiveUser().getEmail().toLowerCase()===properties.getProperty('FY_OWNER'),'Solo la cuenta propietaria.');
 const lock=LockService.getScriptLock();lock.waitLock(30000);
 try{
 const f=fyFichas_();fyArchivo_();const codes=f.rows.map(x=>x.CODIGO).filter(Boolean);
 fyCheck_(codes.length&&new Set(codes).size===codes.length,'Verifica códigos de piloto.');
 const activos=directorioCobros_().map(x=>x.CODIGO);fyCheck_(activos.length&&activos.every(c=>codes.includes(c)),'Las bases no coinciden.');
 const lib=SpreadsheetApp.openById(properties.getProperty('SPREADSHEET_ID'));
 const s=lib.getSheetByName('SolicitudesPiloto')||lib.insertSheet('SolicitudesPiloto');
 const headers=['ID','CODIGO','TIPO','FECHA','ESTADO','DETALLE','ANTES','ARCHIVO','VENCE','REVISOR','REVISION'];
 if(!s.getLastRow())s.appendRow(headers);
 fyCheck_(s.getRange(1,1,1,headers.length).getValues()[0].join()===headers.join(),'Revisa SolicitudesPiloto.');
 asegurarColumnas_(f.sh,fyCampos_);
 if(!properties.getProperty('fyExentos'))properties.setProperty('fyExentos',JSON.stringify(codes));
 properties.setProperty('fyActivo','1');
 Logger.log('Exentos iniciales: '+fyBase_().size);
 }finally{SpreadsheetApp.flush();lock.releaseLock()}
}
function activarRelojFusaya(){
 fyCheck_(Session.getEffectiveUser().getEmail().toLowerCase()===properties.getProperty('FY_OWNER')&&properties.getProperty('fyActivo')==='1','Configura primero el portal.');
 const triggers=ScriptApp.getProjectTriggers();
 fyCheck_(!triggers.some(t=>t.getHandlerFunction()==='generarLunes_'),'Revisa el activador anterior.');
 if(!triggers.some(t=>t.getHandlerFunction()==='relojFusaya'))ScriptApp.newTrigger('relojFusaya').timeBased().everyMinutes(5).create();
 properties.setProperty('fyAuto','1')
}
function operar_(action,p,token){
 const listo=properties.getProperty('fyActivo')==='1';
 if(action==='estadoPortal')return {listo};
 if(!listo)return operarAnterior_(action,p,token);
 if(action==='miActivacion')return fyActivacion_(p);
 if(/^mi/.test(action)){
 const f=fySesion_(token),c=f.CODIGO;
 if(action==='miPanel')return fyPanel_(f);
 if(action==='miSalida')return fyCerrarSesion_(f);
 if(action==='miCambio')return fyCambio_(f,p);
 if(action==='miDocumento'){
 const d=fyArchivo_().rows.find(x=>x.CODIGO_PILOTO===c&&x.ID_DOCUMENTO===p.id&&x.VIGENTE==='SI');fyCheck_(d);return fyPDF_(d.DRIVE_FILE_ID)}
 if(action==='miComprobante'){
 const pago=table_('Pagos').rows.find(x=>x.ID_PAGO===p.id&&x.CODIGO_PILOTO===c);fyCheck_(pago?.DRIVE_FILE_ID);const b=DriveApp.getFileById(pago.DRIVE_FILE_ID).getBlob();fyCheck_(['image/png','image/jpeg'].includes(b.getContentType()));return {mime:b.getContentType(),data:Utilities.base64Encode(b.getBytes())}}
 throw Error('Acción no disponible.')
 }
 if(['panelConductor','accesoConductor','resolverFicha','revisionPDF','avisoConductor','weekly','charge'].includes(action)){
 const email=verify_(token);
 if(action==='panelConductor')return fyAdmin_();
 if(action==='accesoConductor')return fyControl_(p);
 if(action==='resolverFicha')return fyResolver_(p,email);
 if(action==='revisionPDF'){const x=fyPet_().find(x=>x.ID===p.id&&x.ESTADO==='PENDIENTE'&&x.ARCHIVO);fyCheck_(x);return fyPDF_(x.ARCHIVO)}
 if(action==='avisoConductor'){properties.setProperty('fyAviso',String(p.texto||'').slice(0,800));return true}
 if(action==='weekly'){fyCheck_(p.week===week_()&&p.amount===Number(config_().RODAMIENTO),'Actualiza la semana y la tarifa.');return fyLote_()}
 if(action==='charge'){
 const rows=table_('Cargos').rows;
 if(p.concepto==='INSCRIPCION')fyCheck_(!fyInscrito_(p.codigo,rows)&&!rows.some(c=>c.CODIGO_PILOTO===p.codigo&&c.CONCEPTO==='INSCRIPCION'&&c.ESTADO==='ABIERTO'),'Piloto exento, inscrito o con cobro abierto.');
 if(p.concepto==='RODAMIENTO')fyCheck_(fyPuede_(p.codigo,rows),'Verifica la inscripción.')
 }}
 const result=operarAnterior_(action,p,token);
 if(action==='init'){
 result.portalActivo=true;result.automatico=properties.getProperty('fyAuto')==='1';
 result.accesosPiloto=result.pilotos.filter(p=>{const a=fyRegistro_(p.CODIGO);return a.session&&a.tel===fyTel_(p.WHATSAPP)&&a.until>Date.now()}).map(p=>p.CODIGO);
 for(const p of result.pilotos){p.EXENTO=fyInscrito_(p.CODIGO,result.cargos);p.LISTO_RODAR=fyPuede_(p.CODIGO,result.cargos)}
 }
 return result
}
