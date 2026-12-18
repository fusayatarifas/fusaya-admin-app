let session='',state;
const el=id=>document.getElementById(id);
const money=n=>new Intl.NumberFormat('es-CO',{style:'currency',currency:'COP',maximumFractionDigits:0}).format(n);
async function run(task){try{el('msg').textContent='Cargando…';await task();el('msg').textContent='';}catch(e){el('msg').textContent=e.message;}}
async function refresh(){state=await request('init',{},session);const prev=el('pilots').value;el('pilots').replaceChildren(...state.pilotos.map(p=>new Option(p.CODIGO,p.CODIGO)));if(state.pilotos.some(p=>p.CODIGO===prev))el('pilots').value=prev;el('panel').hidden=false;render();mostrarCortes();}
function enter(response){session=response.credential;run(refresh);}
function button(label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=()=>run(fn);return b;}
const labels={INSCRIPCION:'Inscripción · rodamiento',REINGRESO:'Reingreso · rodamiento',RODAMIENTO:'Rodamiento semanal',SANCION_LEVE:'Sanción leve',SANCION_GRAVE:'Sanción grave'};
function price(k){return Number(state.rates?.[k.startsWith('SANCION_')?k:'RODAMIENTO'])}
function render(){
 const last=el('concept').value;el('concept').replaceChildren(...['RODAMIENTO','INSCRIPCION','REINGRESO','SANCION_LEVE','SANCION_GRAVE'].map(k=>new Option(labels[k]+' · '+money(price(k)),k)));if(labels[last])el('concept').value=last;
 el('charge').disabled=!el('pilots').value;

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
el('pilots').onchange=render;el('pilot').onsubmit=e=>{
 e.preventDefault();const data=Object.fromEntries(new FormData(e.target));
 data.codigo=data.codigo.trim();data.telefono=data.telefono.replace(/[ +()-]/g,'');
 const b=e.target.querySelector('button');b.disabled=true;
 run(async()=>{await request('pilot',data,session);el('pilot').reset();await refresh();el('pilots').value=data.codigo;el('concept').value='INSCRIPCION';render();el('pilots').focus();}).finally(()=>b.disabled=false);
};
el('charge').onclick=()=>{
 const codigo=el('pilots').value,concepto=el('concept').value;
 if(!codigo||!price(concepto)||!confirm('¿Crear cobro para '+codigo+' por '+labels[concepto]+' de '+money(price(concepto))+'?'))return;
 el('charge').disabled=true;
 run(async()=>{await request('charge',{codigo,concepto},session);await refresh();el('pilots').value=codigo;render();el('history').scrollIntoView();}).finally(()=>el('charge').disabled=false);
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
