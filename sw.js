const V='taller-pdf-v1.8',SHELL=['./','index.html','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','js/office.js','js/scan.js','js/ui.js','js/features.js','js/pages.js','js/ocr.js','css/app.css'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>clients.claim()))});
// Red primero (así siempre ves la última versión); sin conexión usa la copia guardada.
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);
  if(!(u.origin===location.origin||/cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|tessdata\.projectnaptha\.com|fonts\.(googleapis|gstatic)\.com/.test(u.host)))return;
  e.respondWith(fetch(r).then(res=>{const cp=res.clone();caches.open(V).then(c=>c.put(r,cp));return res}).catch(()=>caches.match(r)));
});
