// Network first (skipping the browser's HTTP cache) so updates show on a normal refresh.
// The cache is only used when offline.
const C='ot-t43';
const FILES=['./','index.html','account.js','manifest.webmanifest','icon-192-k.png','icon-512-k.png','icon-maskable-192-k.png','icon-maskable-512-k.png','favicon-32-k.png','apple-touch-icon-k.png','engine/stockfish-19-lite-single.js','engine/stockfish-19-lite-single.wasm'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).catch(()=>{}));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
  const q=e.request;
  if(q.method!=='GET'||new URL(q.url).origin!==location.origin)return;
  e.respondWith(fetch(q,{cache:'no-cache'}).then(r=>{if(r.ok){const cp=r.clone();caches.open(C).then(c=>c.put(q,cp));}return r;})
    .catch(()=>caches.match(q,{ignoreSearch:true}).then(r=>r||caches.match('./'))));
});
