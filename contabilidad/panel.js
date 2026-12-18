let session='',state;
const el=id=>document.getElementById(id);
const money=n=>new Intl.NumberFormat('es-CO',{style:'currency',currency:'COP',maximumFractionDigits:0}).format(n);
async function run(task){try{el('msg').textContent='Cargando…';await task();el('msg').textContent='';}catch(e){el('msg').textContent=e.message;}}
let sequence=0;
async function refresh(){
 const id=++sequence;
 const next=await request('init',{},session);
 if(id!==sequence)return;
 state=next;
 const select=el('pilots'),prev=select.value;
 const visible=state.pilotos.filter(p=>p.ESTADO==='ACTIVO'||state.cargos.some(c=>c.CODIGO_PILOTO===p.CODIGO)||state.pagos.some(c=>c.CODIGO_PILOTO===p.CODIGO));
 visible.sort((a,b)=>a.CODIGO.localeCompare(b.CODIGO,'es',{numeric:true}));
 select.replaceChildren(new Option(visible.length?'Selecciona un piloto':'Sin pilotos registrados',''),...visible.map(p=>new Option(p.CODIGO+(p.ESTADO==='ACTIVO'?'':' · Archivado'),p.CODIGO)));
 select.value=visible.some(p=>p.CODIGO===prev)?prev:'';
 if(el('totalPilotos'))el('totalPilotos').textContent='Pilotos activos en el registro: '+visible.filter(p=>p.ESTADO==='ACTIVO').length;
 el('panel').hidden=false;render();mostrarCortes();
}
function canCharge(){return !!state?.pilotos.some(p=>p.CODIGO===el('pilots').value&&p.ESTADO==='ACTIVO')}
function enter(response){session=response.credential;run(refresh);}
function button(label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=()=>run(fn);return b;}
const labels={INSCRIPCION:'Inscripción · rodamiento',REINGRESO:'Reingreso · rodamiento',RODAMIENTO:'Rodamiento semanal',SANCION_LEVE:'Sanción leve',SANCION_GRAVE:'Sanción grave'};
function price(k){return Number(state.rates?.[k.startsWith('SANCION_')?k:'RODAMIENTO'])}
function render(){
 const last=el('concept').value;el('concept').replaceChildren(...['RODAMIENTO','INSCRIPCION','REINGRESO','SANCION_LEVE','SANCION_GRAVE'].map(k=>new Option(labels[k]+' · '+money(price(k)),k)));if(labels[last])el('concept').value=last;
 el('charge').disabled=!canCharge();

 const code=el('pilots').value;const records=state.cargos.filter(c=>c.CODIGO_PILOTO===code);
 el('history').replaceChildren(...records.reverse().map(c=>{const a=document.createElement('article');a.textContent=c.FECHA_CARGO+' · '+(labels[c.CONCEPTO]||c.CONCEPTO)+' · '+money(c.VALOR)+' · '+c.ESTADO;
 if(c.ESTADO==='ABIERTO'){
 if(state.pagos.some(p=>p.ID_CARGO===c.ID_CARGO&&p.ESTADO==='PENDIENTE')){a.append(' · En revisión');return a;}
 const pilot=state.pilotos.find(p=>p.CODIGO===code),number=String(pilot.WHATSAPP);
 const message=['*FUSAYA MOTOS*','Hola, '+pilot.ALIAS+' ('+code+').',labels[c.CONCEPTO]||c.CONCEPTO,'Total: *'+money(c.SALDO)+' COP*','Destino: '+state.bank,'Llave: '+state.key,'Adjunta tu comprobante o indica a quién entregaste el efectivo en tu enlace personal. No lo compartas.',c.ENLACE_PAGO].join('\n');
 const link=document.createElement('a');link.textContent='Enviar por WhatsApp';link.target='_blank';link.rel='noopener noreferrer';link.href='https://wa.me/'+(number.length===10?'57':'')+number+'?text='+encodeURIComponent(message);
 a.append(document.createElement('br'),link,button('Copiar mensaje',async()=>{await navigator.clipboard.writeText(message);link.textContent='Copiado · Abrir WhatsApp';}));
 }return a;}));
 for(const p of state.pagos.filter(p=>p.CODIGO_PILOTO===code)){const a=document.createElement('p');a.textContent=p.FECHA_REPORTE+' · '+p.MEDIO+' · '+money(p.VALOR)+' · '+p.ESTADO;el('history').append(a);}
 el('pending').replaceChildren(...state.pagos.filter(p=>p.ESTADO==='PENDIENTE').map(p=>{const a=document.createElement('article');a.textContent=p.CODIGO_PILOTO+' · '+money(p.VALOR)+' · '+p.MEDIO+' '+p.ADMIN_RECEPTOR;
 if(p.DRIVE_FILE_ID)a.append(button('Ver comprobante',async()=>{const d=await request('receipt',{id:p.ID_PAGO},session);const img=document.createElement('img');img.alt='Comprobante';img.src='data:'+d.mime+';base64,'+d.data;a.append(img);}));
 for(const [label,aprobar] of [['Confirmar pago',true],['Rechazar',false]])a.append(button(label,async()=>{if(!confirm(label+' de '+p.CODIGO_PILOTO+'?'))return;await request('review',{id:p.ID_PAGO,aprobar},session);await refresh();}));return a;}));}
el('pilots').onchange=render;
if(el('pilot'))el('pilot').closest('section').hidden=true;
if(el('actualizar'))el('actualizar').onclick=()=>run(refresh);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&session&&state)run(refresh)});
el('charge').onclick=()=>{
 const codigo=el('pilots').value,concepto=el('concept').value;
 if(!canCharge()||!codigo||!price(concepto)||!confirm('¿Crear cobro para '+codigo+' por '+labels[concepto]+' de '+money(price(concepto))+'?'))return;
 el('charge').disabled=true;
 run(async()=>{await request('charge',{codigo,concepto},session);await refresh();el('pilots').value=codigo;render();el('history').scrollIntoView();}).finally(()=>el('charge').disabled=!canCharge());
};
function mostrarCortes() {
  const filas = (state.cortes || []).slice().reverse().map(c => {
    const item = document.createElement('p');
    item.textContent = c.LUNES_CIERRE + ' · Pago de Alejandra: ' + money(c.PAGO_ALEJANDRA) +
      ' · Resultado: ' + money(c.UTILIDAD_REPARTIBLE) + ' · Por socio: ' + money(c.DAVID);
    return item;
  });
  el('cortes').replaceChildren(...filas);
}
el('corte').onsubmit = event => {
  event.preventDefault();
  const form = event.currentTarget;
  const p = {lunes:form.elements.lunes.value, pagoAlejandra:Number(form.elements.alejandra.value),
    otrosGastos:Number(form.elements.gastos.value)};
  if (!confirm('¿Aprobar el corte del ' + p.lunes + ' con ' + money(p.pagoAlejandra) +
      ' para Alejandra y ' + money(p.otrosGastos) + ' en otros gastos?')) return;
  run(async () => {
    await request('aprobarCorte',p,session);
    form.reset();
    await refresh();
  });
};
