/* Game-invite and friend-request notifications, also while the app is closed (Web Push).
   Each device saves its push subscription in Firestore, where only friends can read it, and people who sent a request
   if this device wants those (firestore.rules, push/…). The sender encrypts the message for each device right here, and the relay (relay/worker.js) signs it and passes it on to the
   browser's push service. The service worker (sw.js) shows it.
   Two kinds, 'inv' and 'fr'. ot.push (invites) and ot.pushFr (requests): '1' = this device gets them, '0' = turned off here.
   While ot.pushFr is not set it follows ot.push. */
(()=>{
  const RELAY='https://openings-push.towapoman.workers.dev';
  const VAPID='BG26K0gJUv2pPKFiv_Dy_SOwoBbwCHguuc2OL-fWPMGELAM97D5yRX9h9kwF6Xr4OCuKp5nBr-BKi0j75qjRu5k';
  const OK='serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window&&!!window.crypto?.subtle;
  const get=k=>{try{return localStorage.getItem(k);}catch(e){return null;}},set=(k,v)=>{try{localStorage.setItem(k,v);}catch(e){}};
  const bytes=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)),enc=s=>new TextEncoder().encode(s);
  const join=(...a)=>{const out=new Uint8Array(a.reduce((n,x)=>n+x.length,0));let i=0;for(const x of a){out.set(x,i);i+=x.length;}return out;};
  const wants=k=>(k==='fr'?get('ot.pushFr')??get('ot.push'):get('ot.push'))==='1';
  const on=k=>OK&&Notification.permission==='granted'&&(k?wants(k):wants('inv')||wants('fr'));
  const device=()=>{let d=get('ot.pushId');if(!/^[0-9a-f]{16}$/.test(d||'')){d=Array.from(crypto.getRandomValues(new Uint8Array(8)),x=>x.toString(16).padStart(2,'0')).join('');set('ot.pushId',d);}return d;};
  async function subscription(){
    const pm=(await navigator.serviceWorker.ready).pushManager,o={userVisibleOnly:true,applicationServerKey:bytes(VAPID)};
    try{return await pm.subscribe(o);}
    catch(e){const old=await pm.getSubscription();if(!old)throw e;await old.unsubscribe();return pm.subscribe(o);}
  }
  /* the service worker cannot read localStorage: leave it the language and the removed friends */
  async function tell(){
    if(!on())return;
    let mute=[];try{mute=JSON.parse(get('ot.frIgnored')||'[]');}catch(e){}
    await (await caches.open('ot-push')).put(new Request('./__push'),new Response(JSON.stringify({mute,es:get('ot.lang')==='es'})));
  }
  let run=Promise.resolve();
  const inLine=f=>{const p=run.then(f);run=p.catch(()=>{});return p;};
  /* at every start, because browsers renew subscriptions */
  const sync=()=>inLine(async()=>{
    if(!on())return false;
    const s=(await subscription()).toJSON();
    await tell();
    return !!await window.ACC?.pushSave?.(device(),{e:s.endpoint,p:s.keys.p256dh,a:s.keys.auth,g:wants('inv'),f:wants('fr')});
  });
  /* one kind, or both without k; auto = by default, not chosen in Settings. Call from a tap: the browser asks for permission. Returns '' or why it could not be turned on */
  async function enable(k,auto){
    if(!OK)return 'unsupported';
    let p=Notification.permission;
    if(p!=='granted')p=await Notification.requestPermission();
    if(p!=='granted')return p==='denied'?'blocked':'dismissed';
    const was=[wants('inv'),wants('fr')],put=(g,f)=>{set('ot.push',g?'1':'0');set('ot.pushFr',f?'1':'0');};
    put(was[0]||k!=='fr',was[1]||k!=='inv');
    try{await window.ACC?.friendAccountReady?.();if(await sync())return '';}catch(e){console.warn('Notifications',e);}
    /* turned on by default: not decided yet, the next start tries again */
    if(auto)for(const x of ['ot.push','ot.pushFr'])localStorage.removeItem(x);else put(...was);
    return 'failed';
  }
  const disable=k=>{const fr=wants('fr')&&k==='inv';if(k!=='fr')set('ot.push','0');set('ot.pushFr',fr?'1':'0');if(on())return sync();return inLine(async()=>{
    if(!OK)return;
    await Promise.allSettled([window.ACC?.pushDrop?.(device()),navigator.serviceWorker.ready.then(r=>r.pushManager.getSubscription()).then(s=>s?.unsubscribe())]);
  });};
  /* encryption for one device: RFC 8291 (aes128gcm) */
  async function seal(d,text){
    const ec={name:'ECDH',namedCurve:'P-256'},to=bytes(d.p),mine=await crypto.subtle.generateKey(ec,true,['deriveBits']);
    const pub=new Uint8Array(await crypto.subtle.exportKey('raw',mine.publicKey)),salt=crypto.getRandomValues(new Uint8Array(16));
    const both=await crypto.subtle.deriveBits({name:'ECDH',public:await crypto.subtle.importKey('raw',to,ec,false,[])},mine.privateKey,256);
    const hkdf=async(s,ikm,info,n)=>crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt:s,info},await crypto.subtle.importKey('raw',ikm,'HKDF',false,['deriveBits']),n*8);
    const ikm=await hkdf(bytes(d.a),both,join(enc('WebPush: info\0'),to,pub),32);
    const key=await crypto.subtle.importKey('raw',await hkdf(salt,ikm,enc('Content-Encoding: aes128gcm\0'),16),'AES-GCM',false,['encrypt']);
    const iv=await hkdf(salt,ikm,enc('Content-Encoding: nonce\0'),12);
    return join(salt,Uint8Array.of(0,0,16,0,pub.length),pub,new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,join(enc(text),Uint8Array.of(2)))));
  }
  /* to all of a friend's devices; true if at least one was reached */
  async function send(devices,msg){
    const text=JSON.stringify(msg),headers=d=>msg.t==='fr'||msg.t==='dly'?/* these can wait 7 days */{'x-endpoint':d.e,'x-ttl':'604800'}:{'x-endpoint':d.e};
    const r=await Promise.allSettled(devices.map(async d=>(await fetch(window.__PUSH_RELAY||RELAY,{method:'POST',headers:headers(d),body:await seal(d,text)})).ok));
    return r.some(x=>x.value===true);
  }
  /* close the shown ones: the invite, the friend requests ('fr') or the daily games ('dly') */
  const clear=async k=>{if(OK)try{for(const n of await (await navigator.serviceWorker.ready).getNotifications())if(n.tag.startsWith(k==='fr'?'ot-fr-':k==='dly'?'ot-dly-':'ot-inv'))n.close();}catch(e){}};
  window.PUSH={ok:OK,on,enable,disable,send,clear,device,tell:()=>tell().catch(()=>{})};
  addEventListener('ot-acc',()=>sync().catch(e=>console.warn('Notifications',e)));
})();
