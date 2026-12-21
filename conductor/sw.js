// Solo recursos públicos con versión. Nunca se guardan páginas, API, cobros ni documentos.
const CACHE='fusaya-static-v7';
const PUBLICOS=new Set(['/fusaya-admin-app/estilo.css','/fusaya-admin-app/comun.js','/fusaya-admin-app/icon-192.png','/fusaya-admin-app/icon-512.png','/fusaya-admin-app/admin/admin.js','/fusaya-admin-app/conductor/portal.js','/fusaya-admin-app/contabilidad/panel.js']);
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{await Promise.all((await caches.keys()).filter(k=>k.startsWith('fusaya-static-')&&k!==CACHE).map(k=>caches.delete(k)));await self.clients.claim()})()));
self.addEventListener('fetch',e=>{
 const r=e.request;
 if(r.method!=='GET')return;
 if(r.mode==='navigate'){e.respondWith(fetch(r,{cache:"no-store"}).catch(()=>new Response('Conéctate a internet para consultar FUSAYA.',{headers:{'Content-Type':'text/plain;charset=utf-8','Cache-Control':'no-store'}})));return;}
 const u=new URL(r.url);
 if(u.origin!==self.location.origin||!PUBLICOS.has(u.pathname)||!/^\?v=\d+$/.test(u.search))return;
 e.respondWith((async()=>{let cache;try{cache=await caches.open(CACHE);const hit=await cache.match(r);if(hit)return hit;}catch{}const res=await fetch(r);const type=res.headers.get('content-type')||'';if(cache&&res.ok&&/^(?:image\/png|text\/css|(?:text|application)\/javascript)(?:;|$)/i.test(type)){try{await cache.put(r,res.clone())}catch{}}return res;})());
});