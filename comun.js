const $=id=>document.getElementById(id);
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{});
let promptInstall;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptInstall=e;$('install').hidden=false});
$('install').onclick=async()=>{if(!promptInstall)return;await promptInstall.prompt();promptInstall=null;$('install').hidden=true};
function tag(parent,type,text){const e=document.createElement(type);e.textContent=text;parent.append(e);return e}
function btn(parent,label,fn){const b=tag(parent,'button',label);b.type='button';b.onclick=()=>act(b,fn);return b}
async function act(b,fn){if(b.disabled)return;b.disabled=true;$('status').textContent='Procesando…';try{const msg=await fn();$('status').textContent=typeof msg==='string'?msg:''}catch(e){$('status').textContent=e.message}finally{b.disabled=false}}
const formatoCOP=new Intl.NumberFormat('es-CO',{style:'currency',currency:'COP',maximumFractionDigits:0});
const cop=n=>formatoCOP.format(Number(n));