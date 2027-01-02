const C='abasha-v4';
self.addEventListener('install',e=>{self.skipWaiting();});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
  const r=e.request;
  if(r.method!=='GET'||!r.url.startsWith(self.location.origin))return; // Supabase y fuentes pasan directo
  e.respondWith(fetch(r).then(res=>{const cp=res.clone();caches.open(C).then(c=>c.put(r,cp));return res;}).catch(()=>caches.match(r,{ignoreSearch:true})));
});
// avisos al teléfono de Joan
self.addEventListener('push',e=>{
  let d={};try{d=e.data.json();}catch(x){}
  e.waitUntil(self.registration.showNotification(d.t||'Abasha',{body:d.b||'',icon:'admin-192.png',badge:'aviso-96.png',tag:d.k||'abasha',renotify:true,vibrate:[120,60,120],data:{u:d.u||''}}));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();const u=(e.notification.data&&e.notification.data.u)||'';
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(L=>{
    const c=L.find(x=>/admin\.html/.test(x.url));
    if(c){c.postMessage({ruta:u});return c.focus();}
    return self.clients.openWindow('admin.html'+u);
  }));
});
