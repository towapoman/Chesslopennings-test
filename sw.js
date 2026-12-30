// Network first (skipping the browser's HTTP cache) so updates show on a normal refresh.
// The cache is only used when offline.
const C='ot-t246';
const FILES=['./','index.html','account.js','push.js','mate.js','mate-rook.js','mate-knight.js','mate-pawn.js','mate-bishop.js','mate-queen.js','lib/peerjs.min.js','snd/womp.wav','img/blunder.png','manifest.webmanifest','manifest-test.webmanifest','icon-192-k.png','icon-512-k.png','icon-maskable-192-k.png','icon-maskable-512-k.png','favicon-32-k.png','apple-touch-icon-k.png','engine/stockfish-19-lite-single.js','engine/stockfish-19-lite-single.wasm'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).catch(()=>{}));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C&&k!=='ot-push'&&k!=='ot-tr1').map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
  const q=e.request;
  if(q.method!=='GET'||new URL(q.url).origin!==location.origin)return;
  /* the notes' translator: big and never changes, so it is downloaded once */
  if(new URL(q.url).pathname.includes('/tr/')){e.respondWith(caches.open('ot-tr1').then(async c=>{const h=await c.match(q.url);if(h)return h;const r=await fetch(q);if(r.ok)await c.put(q.url,r.clone()).catch(()=>{});return r;}));return;}
  e.respondWith(fetch(q,{cache:'no-cache'}).then(r=>{if(r.ok){const cp=r.clone();caches.open(C).then(c=>c.put(q,cp));}return r;})
    .catch(()=>caches.match(q,{ignoreSearch:true}).then(r=>r||caches.match('./'))));
});
/* Game invites and friend requests (see push.js): show the notification, and open the game or the Friends page when it is tapped. */
const INV_MS=15*60000;
async function onPush(e){
  let v=null,me={};
  try{v=e.data.json();}catch(err){}
  try{me=await (await (await caches.open('ot-push')).match('./__push')).json();}catch(err){}
  const fr=v?.t==='fr',dly=v?.t==='dly';
  if(!v||!/^[A-Z0-9]{6}$/.test(fr||dly?v.id:v.code)||(dly&&!/^[A-Za-z0-9]{16}$/.test(v.gid||''))||(me.mute||[]).includes(v.id))return;
  const wins=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  /* the app is in front: it shows it itself */
  if(wins.some(w=>w.focused&&w.visibilityState==='visible'&&w.url.startsWith(self.registration.scope)))return;
  const name=String(v.name||'').slice(0,30)||(fr?(me.es?'Alguien':'Someone'):me.es?'Un amigo':'A friend'),tc=String(v.tc||'').slice(0,32);
  if(fr)return self.registration.showNotification(name+(me.es?' quiere ser tu amigo':' wants to be your friend'),
    {body:me.es?'Toca para responder':'Tap to answer',icon:'icon-192-k.png',tag:'ot-fr-'+v.id,data:{fr:true}});
  /* daily games with friends */
  if(dly){const n=Math.min(14,Math.max(1,+v.days||1)),T={inv:[name+(me.es?' te desafía a una partida diaria':' challenges you to a daily game'),n+(me.es?(n>1?' días':' día')+' por jugada · Toca para responder':(n>1?' days':' day')+' per move · Tap to answer')],
      ok:[name+(me.es?' ha aceptado la partida diaria':' accepted the daily game'),me.es?'Toca para abrirla':'Tap to open it'],draw:[name+(me.es?' ofrece tablas':' offers a draw'),me.es?'Partida diaria':'Daily game'],
      end:[me.es?'Partida diaria terminada':'Daily game finished',(me.es?'Contra ':'Against ')+name],mv:[name+(me.es?' ha movido':' moved'),me.es?'Te toca en la partida diaria':'Your turn in the daily game']},t=T[v.k]||T.mv;
    return self.registration.showNotification(t[0],{body:t[1],icon:'icon-192-k.png',tag:'ot-dly-'+v.gid,renotify:true,data:{gid:v.gid}});}
  return self.registration.showNotification(name+(me.es?' te desafía a jugar':' challenges you to play'),
    {body:(tc?tc+' · ':'')+(v.un===true?(me.es?'Sin puntuación · ':'Unrated · '):'')+(me.es?'Toca para entrar':'Tap to join'),icon:'icon-192-k.png',tag:'ot-inv',renotify:true,requireInteraction:true,vibrate:[200,100,200],
    /* same as tapping the notification; iPhone shows no buttons */
    actions:[{action:'join',title:me.es?'Aceptar':'Accept'}],data:{code:v.code,at:Date.now()}});
}
self.addEventListener('push',e=>e.waitUntil(onPush(e)));
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  const d=e.notification.data||{},code=d.code&&Date.now()-d.at<INV_MS?d.code:'';
  e.waitUntil((async()=>{
    const wins=await self.clients.matchAll({type:'window',includeUncontrolled:true}),w=wins.find(x=>x.url.startsWith(self.registration.scope));
    if(w)try{await w.focus();if(code)w.postMessage({t:'ot-join',code});else if(d.fr)w.postMessage({t:'ot-fr'});else if(d.gid)w.postMessage({t:'ot-dly',gid:d.gid});return;}catch(err){}
    return self.clients.openWindow(self.registration.scope+(code?'?p='+code:d.fr?'?fr=1':d.gid?'?dly='+d.gid:''));
  })());
});
