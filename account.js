/* Google account + cloud sync. Same account = same lines, notes, profile and progress on every device. */
await window.BIG?.ready;/* the big lists, see BIG in index.html; the app starts first */
const FB='https://www.gstatic.com/firebasejs/13.5.1/';
const CFG={
  apiKey:'AIzaSyBslvwrCa_VXnIwN1ZDSViBIS3h8ltvFps',
  authDomain:'cheopennigs.firebaseapp.com',
  projectId:'cheopennigs',
  storageBucket:'cheopennigs.firebasestorage.app',
  messagingSenderId:'282436514220',
  appId:'1:282436514220:web:89629e28c0096ebd9cca09'
};
/* The test app uses the main app's account data, name and public profile (owner's choice: everything the same in both). Only notifications
   are apart, because each installed app has its own. The old apps/test data stays in the cloud, unused; 'test' is still looked up for others. */
const APP='main',PUSH_APP=/\/Chesslopennings-test(\/|$)/i.test(location.pathname)?'test':'main';
const SKIP=new Set(['ot.liGm','ot.engM','ot.lvEnd','ot.anPart','ot.anOp','ot.live','ot.botG','ot.ccGames','ot.noteTr','ot.noteTr2','ot.bsnap','ot.noteH','ot.liTok','ot.liCl','ot.liOff','ot.liFr','ot.liPkce','ot.liAfter','ot.liScope','ot.p2g','ot.onLive','ot.accUid','ot.accG','ot.accT','ot.frIn','ot.frOut','ot.gmRev','ot.clkH','ot.push','ot.pushFr','ot.pushAsk','ot.pushId']);
const PROFILE_KEYS=new Set(['ot.prof','ot.games','ot.rating','ot.pzR','ot.pzHist','ot.fid','ot.handle']);
const L=(en,es)=>{try{return localStorage.getItem('ot.lang')==='es'?es:en;}catch(e){return en;}};
const $=s=>document.querySelector(s);

let auth=null,db=null,user=null,fb=null,applying=false,pushT=0,unsub=null,ready=false;
let checking=true,signing=false,accountError='',syncError='',linking=false,keepLocalFriends=false;
let profileTimer=0,profileDue=0,profileWrite=null,publishedProfile='';
/* What the cloud has, so only what differs is written (Firestore's free plan: 20,000 writes and 50,000 reads a day).
   vals = key -> value, from the account's listener and from our own finished writes; known = the server has answered. */
let cloud={vals:new Map(),was:new Map(),bad:new Map(),tries:0,known:false,busy:false,again:false},pushFirst=0,retryT=0;

function norm(k){return String(k||'');}
function syncable(k){k=norm(k);return k.startsWith('ot.')&&!SKIP.has(k)&&k.length<80&&!k.includes('/')&&!window.BIG?.held(k);}
function stamps(){try{const o=JSON.parse(localStorage.getItem('ot.accT')||'{}');return o&&typeof o==='object'?o:{};}catch(e){return {};}}
function stamp(k,t){const o=stamps();o[k]=t;try{localStorage.setItem('ot.accT',JSON.stringify(o));}catch(e){}}
function localKeys(){const a=[];try{for(let i=0;i<localStorage.length;i++){const k=norm(localStorage.key(i));if(syncable(k))a.push(k);}}catch(e){}return [...new Set([...a,...(window.BIG?.keys()||[]).filter(syncable)])];}
/* Keys the app reads fresh each time: a change from another device just updates them, no reload. */
const LIVE=new Set(['ot.friends','ot.frPend']);
/* Never reload under the user's hands (another device changed something): reload when the app goes to the background,
   or now if the user taps Refresh. */
let reloadWanted=false;
function softReload(){
  if(document.visibilityState==='hidden'){location.reload();return;}
  if(reloadWanted)return;reloadWanted=true;
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')location.reload();});
  if(document.getElementById('updPill'))return;
  const t=document.createElement('div');t.id='updPill';
  const s=document.createElement('span');s.textContent=L('Updated on another device','Cambios de otro dispositivo');
  const b=document.createElement('button');b.textContent=L('Refresh','Actualizar');b.onclick=()=>location.reload();
  t.append(s,b);document.body.appendChild(t);
}
function parse(s){try{return JSON.parse(s);}catch(e){return null;}}

function mergeVal(k,a,b){
  if(a==null)return b;if(b==null)return a;if(a===b)return a;
  if(k==='ot.lines.v1'){
    const A=parse(a),B=parse(b);if(!Array.isArray(A))return b;if(!Array.isArray(B))return a;
    const out=[],ids=new Set(),sig=new Set();
    for(const l of A.concat(B)){if(!l||!l.id)continue;const s=(l.side||'')+'|'+(Array.isArray(l.moves)?l.moves.join(' '):'');if(ids.has(l.id)||sig.has(s))continue;ids.add(l.id);sig.add(s);out.push(l);}
    return JSON.stringify(out);
  }
  if(k==='ot.games'||k==='ot.pzHist'||k==='ot.friends'||k==='ot.frPend'||k==='ot.ratedG'||k==='ot.pzSeen'||k==='ot.myPz'||k==='ot.pzRuns'||k==='ot.drills'||k==='ot.drillSets'){
    const A=parse(a),B=parse(b);if(!Array.isArray(A))return b;if(!Array.isArray(B))return a;
    const out=[],seen=new Set();
    for(const x of A.concat(B)){const id=x&&typeof x==='object'?(x.id||x.gid||JSON.stringify(x)):String(x);if(seen.has(id)){/* a game analysed on one device only: keep the analysis */if(k==='ot.games'&&x?.rep?.v===2){const y=out.find(o=>o?.id===id);if(y&&(y.rep?.v!==2||x.rep.b&&!y.rep.b||x.rep.k&&!y.rep.k||x.rep.a!=null&&y.rep.a==null)){y.rep=x.rep;y.acc=x.acc;}}continue;}seen.add(id);out.push(x);}
    return JSON.stringify(out);
  }
  if(k==='ot.notes'||k==='ot.flags'||k==='ot.marks'||k==='ot.miss'||k==='ot.fam'||k==='ot.rating'||k==='ot.prof'||k==='ot.groups'){
    const A=parse(a),B=parse(b);
    if(A&&B&&typeof A==='object'&&typeof B==='object'&&!Array.isArray(A)&&!Array.isArray(B))return JSON.stringify({...B,...A});
    if(Array.isArray(A)&&Array.isArray(B))return JSON.stringify([...new Set([...A,...B])]);
  }
  if(k==='ot.merges'||k==='ot.studies'){
    const A=parse(a),B=parse(b);if(!Array.isArray(A))return b;if(!Array.isArray(B))return a;
    const out=[],seen=new Set();
    for(const m of A.concat(B)){if(!m||!m.id||seen.has(m.id))continue;seen.add(m.id);out.push(m);}
    return JSON.stringify(out);
  }
  return a;
}

/* Kept entry by entry: when this device and another one changed the same key, both changes stay. was = what the cloud had before the other's
   change; an entry changed here wins over the same entry changed there. null = cannot be compared. */
const BYKEY=new Set(['ot.notes','ot.flags','ot.marks','ot.miss']),BYID=new Set(['ot.lines.v1','ot.merges','ot.studies']);
function merge3(k,was,loc,rem){
  const list=BYID.has(k),read=s=>{const o=parse(s);return list?Array.isArray(o)?new Map(o.filter(x=>x&&x.id).map(x=>[x.id,x])):null:o&&typeof o==='object'&&!Array.isArray(o)?new Map(Object.entries(o)):null;};
  const W=read(was),A=read(loc),B=read(rem);if(!W||!A||!B)return null;
  const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);let n=0;
  for(const i of new Set([...W.keys(),...A.keys()])){if(same(A.get(i),W.get(i)))continue;n++;if(A.has(i))B.set(i,A.get(i));else B.delete(i);}
  if(!n)return rem;
  if(A.size===B.size&&[...B].every(([i,v])=>same(v,A.get(i))))return loc;
  return JSON.stringify(list?[...B.values()]:Object.fromEntries(B));
}

function googleOn(){return !!(user&&!user.isAnonymous);}
/* The Google account this device was in (ot.accG = its email), kept until Google itself says it is no longer in. While that is not known (starting,
   or no internet to load Google's code) the app says signed in, and never offers to sign in. */
function wasGoogle(){try{return localStorage.getItem('ot.accG')||'';}catch(e){return '';}}
function unsure(){return checking||(!auth&&!!wasGoogle());}
function ui(){
  const real=googleOn(),on=real||(unsure()&&!!wasGoogle()),mail=real?user.email||user.displayName||'':on?wasGoogle().trim():'';
  const setB=$('#bAcc'),t=$('#prAccT'),p=$('#prAccP'),status=$('#prAccStatus'),inB=$('#prAccB'),outB=$('#prAccOut');
  if(setB){
    setB.hidden=checking&&!on;
    setB.disabled=signing;
    setB.textContent=on?L('See','Ver'):L('Create account','Crear cuenta');
    setB.classList.toggle('pri',!on);
    const aT=$('#accT'),aS=$('#accS');
    aT.textContent=on?L('Signed in through Google','Sesión iniciada con Google'):checking?L('Account','Cuenta'):L('No account','Sin cuenta');
    aS.textContent=on?mail:checking?'':L('Your lines are only on this device','Tus líneas solo están en este dispositivo');
    aS.hidden=!aS.textContent;
  }
  t.textContent=on?L('Signed in through Google','Sesión iniciada con Google'):L('Account','Cuenta');
  p.textContent=mail;
  p.hidden=!mail;
  status.textContent=accountError||syncError||(checking&&!on?L('Checking Google session…','Comprobando sesión de Google…'):'');
  status.hidden=!status.textContent;
  inB.hidden=on||checking;
  inB.disabled=signing||!auth;
  inB.textContent=signing?L('Signing in…','Iniciando sesión…'):L('Sign in with Google','Entrar con Google');
  outB.hidden=!real;
  outB.textContent=L('Sign out','Cerrar sesión');
}

function note(k,v){
  if(!ready||applying||!user||!syncable(k))return;
  stamp(k,Date.now());
  /* changes that come together go together: 4 s after the last one, 30 s after the first at most, or when the app is hidden */
  const now=Date.now();if(!pushT)pushFirst=now;
  clearTimeout(pushT);pushT=setTimeout(pushDirty,Math.max(0,Math.min(4000,pushFirst+30000-now)));
  k=norm(k);if(PROFILE_KEYS.has(k))scheduleProfile(k==='ot.prof'||k==='ot.fid'||k==='ot.handle'?2000:60000);
}
function hook(){
  const S=Storage.prototype,s=S.setItem,r=S.removeItem;
  S.setItem=function(k,v){const same=this===localStorage&&this.getItem(k)===String(v);s.call(this,k,v);if(this===localStorage&&!same)note(k,v);};
  S.removeItem=function(k){r.call(this,k);if(this===localStorage)note(k);};
  const flush=()=>{if(pushT)void pushDirty();if(profileTimer)void publishProfile();};
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flush();});
  addEventListener('pagehide',flush);
  addEventListener('online',()=>{if(retryT)void pushDirty();});
}

function profileParts(app,uid){return fb.collection(db,'publicProfiles',app,'players',uid,'parts');}
function profileCode(app,fid){return fb.doc(db,'publicProfiles',app,'codes',fid);}
function publicRows(key,fields,filter){
  const rows=parse(localStorage.getItem(key));
  return Array.isArray(rows)?rows.filter(r=>r&&filter(r)).map(r=>Object.fromEntries(fields.map(k=>[k,r[k]]))):[];
}
function profileData(name){
  const p=parse(localStorage.getItem('ot.prof'))||{};
  const ratings=parse(localStorage.getItem('ot.rating'))||{};
  const rating=k=>Number.isFinite(ratings[k]?.r)?Math.round(ratings[k].r):1200;
  return {
    name,fid:myFid(),pic:p.pic,since:p.t,
    ratings:{bullet:rating('bullet'),blitz:rating('blitz'),rapid:rating('rapid'),puzzles:Math.round(+localStorage.getItem('ot.pzR')||1500)},
    games:publicRows('ot.games',['san','t','src','botPlayed','w','b','res','col','tc','cat','why','rd','clk','t0','inc','wPic','bPic'],r=>r.src!=='import'&&Array.isArray(r.san)),
    puzzles:publicRows('ot.pzHist',['id','fen','mv','t','r','th','op','res','elo'],r=>typeof r.mv==='string')
  };
}
function scheduleProfile(ms=5000){
  const at=Date.now()+ms;if(profileTimer&&profileDue<=at)return;
  clearTimeout(profileTimer);profileDue=at;
  profileTimer=setTimeout(()=>void publishProfile(),ms);
}
async function publishProfile(){
  clearTimeout(profileTimer);profileTimer=0;
  if(profileWrite){await profileWrite;return publishProfile();}
  const uid=user?.uid,name=savedHandle();
  const fid=myFid();
  if(!ready||!uid||!fid||!validName(name)||window.BIG?.hold)return;
  const data=JSON.stringify(profileData(name));
  if(data===publishedProfile)return;
  try{
    const parts=profileParts(APP,uid),first=fb.doc(parts,'0');
    const code=profileCode(APP,fid);
    const chunks=data.match(/[\s\S]{1,200000}/gu),count=chunks.length;
    profileWrite=fb.runTransaction(db,async tx=>{
      const prev=(await tx.get(first)).data()?.count||0;
      const owner=(await tx.get(code)).data()?.uid;
      /* only the parts that changed */
      const had=await Promise.all(chunks.map(async(c,i)=>i<prev?(await tx.get(fb.doc(parts,String(i)))).data():null));
      if(user?.uid!==uid)return;
      if(!owner)tx.set(code,{uid});
      for(let i=0;i<count;i++){
        if(had[i]?.data!==chunks[i]||had[i].count!==count)tx.set(fb.doc(parts,String(i)),{data:chunks[i],count});
      }
      for(let i=count;i<prev;i++)tx.delete(fb.doc(parts,String(i)));
    }).then(()=>{if(user?.uid===uid)publishedProfile=data;},e=>{
      if(user?.uid===uid)console.warn('Public profile sync failed',e?.code||'');
    }).finally(()=>{profileWrite=null;});
    await profileWrite;
  }catch(e){if(user?.uid===uid)console.warn('Public profile sync failed',e?.code||'');}
}
async function readProfile(app,uid){
  const docs=(await fb.getDocs(profileParts(app,uid))).docs;
  if(!docs.length)return null;
  return parse(docs.sort((a,b)=>Number(a.id)-Number(b.id)).map(doc=>doc.data().data).join(''));
}
async function lookupProfile(name,fid){
  if(!await waitDb())throw new Error('Public profiles unavailable');
  const other=APP==='main'?'test':'main';
  for(const app of [APP,other]){
    const code=fid&&/^[A-Z0-9]{6}$/.test(fid)?(await fb.getDoc(profileCode(app,fid))).data():null;
    const hit=!code&&validName(name)?readHit(await fb.getDoc(fb.doc(db,'handles',app,'u',handleKey(name)))):null;
    const owner=code?.uid||(hit&&(!fid||fid===hit.fid)?hit.uid:'');
    if(!owner)continue;
    const data=await readProfile(app,owner);
    if(data&&(!fid||data.fid===fid))return data;
  }
  return null;
}

function col(uid){return fb.collection(db,'users',uid,'apps',APP,'kv');}
/* The account's data comes through one listener, which then stays for the changes (reading it first and listening later cost it twice).
   Resolves with everything there is; without internet, with what there is after a moment. */
let last=null,onCloud=null;
function openCloud(uid){
  unsub?.();last=null;onCloud=null;
  const c=cloud={vals:new Map(),was:new Map(),bad:new Map(),tries:0,known:false,busy:false,again:false};
  return new Promise((ok,no)=>{
    let t=0;
    unsub=fb.onSnapshot(col(uid),{includeMetadataChanges:true},snap=>{
      if(cloud!==c)return;
      const known=!snap.metadata?.fromCache,news=known&&!c.known,ch=snap.docChanges();
      last=snap;c.was=new Map();
      if(known){
        const from=news?snap.docs.map(doc=>({type:'added',doc})):ch;
        for(const x of from){
          if(x.type==='removed')c.vals.delete(x.doc.id);
          else if(!x.doc.metadata?.hasPendingWrites){const k=x.doc.id;if(c.known)c.was.set(k,c.vals.get(k)??(BYID.has(k)?'[]':'{}'));c.vals.set(k,x.doc.data()?.v);}
        }
        c.known=true;clearTimeout(t);ok(snap);
      }else if(!t)t=setTimeout(()=>ok(last),3000);
      if(onCloud&&(news||ch.length))onCloud(snap,news);
    },e=>{clearTimeout(t);no(e);if(cloud===c&&user?.uid===uid)cloudError(e);});
  });
}
async function pull(uid){
  const snap=await openCloud(uid),remote={};
  snap.forEach(d=>{const x=d.data()||{};if(typeof x.v==='string')remote[d.id]={v:x.v,t:+x.t||0};});
  return remote;
}
async function pushOne(uid,k,v,t){
  if(!syncable(k)||v==null)return;
  const s=String(v);if(s.length>=900000)return;/* the rules say < 900000 */
  const ref=fb.doc(db,'users',uid,'apps',APP,'kv',k),c=cloud;
  if(!BYKEY.has(k)&&!BYID.has(k)){await fb.setDoc(ref,{v:s,t:t||Date.now()});c.vals.set(k,s);return;}
  /* entry by entry: read it first, another device may have changed it (a plain write kept for later without internet would erase that) */
  const had=c.vals.get(k)??(BYID.has(k)?'[]':'{}');
  const out=await fb.runTransaction(db,async tx=>{
    const rem=(await tx.get(ref)).data()?.v;
    const v=typeof rem==='string'&&rem!==had?merge3(k,had,s,rem)??s:s;
    if(v!==rem)tx.set(ref,{v,t:v===s?t||Date.now():Date.now()});
    return v;
  });
  if(out===s)c.vals.set(k,s);/* else the listener brings the two together here too */
}
async function pushDirty(){
  clearTimeout(pushT);pushT=0;clearTimeout(retryT);retryT=0;
  const c=cloud;
  if(!ready||!user||!db||!c.known)return false;
  /* one at a time: what changes meanwhile goes in another round */
  if(c.busy){c.again=true;return false;}
  c.busy=true;
  const uid=user.uid;
  const st=stamps();
  let err=null,later=false;
  try{
    for(const k of new Set(localKeys())){
      if(user?.uid!==uid||cloud!==c)return false;
      const v=localStorage.getItem(k);if(v==null||v===c.vals.get(k)||v.length>=900000)continue;
      if(c.bad.get(k)===v){err=err||{};continue;}
      /* one that fails does not hold back the others */
      try{await pushOne(uid,k,v,st[k]||Date.now());}catch(e){
        if(e?.code!=='unavailable')err=e||{};/* no internet: it just waits */
        if(e?.code==='invalid-argument'){c.bad.set(k,v);continue;}/* will never fit: not again until it changes */
        later=true;if(e?.code==='resource-exhausted'||e?.code==='unauthenticated')break;
      }
    }
    if(user?.uid!==uid||cloud!==c)return false;
    if(!later)c.tries=0;
    if(err)cloudError(err);
    if(err||later)return false;
    syncError='';ui();
    return true;
  }catch(e){
    if(user?.uid===uid)cloudError(e);
    return false;
  }finally{
    c.busy=false;if(c.again){c.again=false;if(cloud===c&&!pushT)pushT=setTimeout(pushDirty,4000);}
    /* try again by itself: after 30 s, then 1 min, 2 min… up to 10 min */
    if(later&&cloud===c){clearTimeout(retryT);retryT=setTimeout(pushDirty,Math.min(600000,30000*2**c.tries++));}
  }
}
function cloudError(e){
  syncError=e?.code==='permission-denied'
    ?L('Cloud sync blocked by Firestore rules.','Las reglas de Firestore bloquean la sincronización.')
    :L('Cloud sync failed.','Falló la sincronización.');
  ui();
}

async function applyRemote(remote,first){
  let changed=false;applying=true;
  try{
    const keys=new Set([...localKeys(),...Object.keys(remote)]);
    const st=stamps();
    for(const k of keys){
      if(!syncable(k))continue;
      const loc=localStorage.getItem(k),rem=remote[k];
      let next=loc;
      if(first||window.BIG?.joined.has(k))next=mergeVal(k,loc,rem&&rem.v);
      else if(rem&&(!st[k]||rem.t>(st[k]||0)))next=rem.v;
      else if(loc==null&&rem)next=rem.v;
      /* no premoves left here, and that is newer than the cloud's: do not bring them back */
      if(first&&k==='ot.cond'&&loc==='{}'&&rem)next=(st[k]||0)>=rem.t?loc:rem.v;
      if(first&&k==='ot.fid'&&/^[A-Z0-9]{6}$/.test(loc||''))next=loc;
      if(first&&(k==='ot.friends'||k==='ot.frPend'))next=mergeVal(k,loc,rem&&rem.v);
      if(next!=null&&next!==loc){localStorage.setItem(k,next);changed=true;}
      if(next!=null)stamp(k,next===rem?.v?rem.t:Math.max(st[k]||0,rem?.t||0,Date.now()));
    }
    localStorage.setItem('ot.accUid',user.uid);
  }finally{applying=false;}
  return changed;
}

async function syncNow(uid){
  try{
    const remote=await pull(uid);
    if(user?.uid!==uid)return;
    let keep=linking||keepLocalFriends||localStorage.getItem('ot.accUid')!==uid;
    try{if(sessionStorage.getItem('ot.accKeepFr')==='1')keep=true;}catch(e){}
    linking=false;
    if(keep){
      keepLocalFriends=true;
      try{sessionStorage.setItem('ot.accKeepFr','1');}catch(e){}
    }
    const changed=await applyRemote(remote,keep);
    if(user?.uid!==uid)return;
    const profile=parse(localStorage.getItem('ot.prof'))||{};
    if(user.displayName&&!profile.name){
      profile.name=suggestName(user.displayName);
      if(!profile.t)profile.t=Date.now();
      localStorage.setItem('ot.prof',JSON.stringify(profile));
      stamp('ot.prof',Date.now());
    }
    ready=true;
    /* writes wait for ever without internet or once the day's quota is gone: go on without them */
    await Promise.race([pushDirty(),new Promise(r=>setTimeout(r,5000))]);
    if(user?.uid!==uid)return;
    if(changed){
      const tag='acc:'+uid;
      if(sessionStorage.getItem('ot.accBoot')!==tag){
        if(keep)try{sessionStorage.setItem('ot.accKeepFr','1');}catch(e){}
        sessionStorage.setItem('ot.accBoot',tag);location.reload();return;
      }
    }
    await ensureHandle();
    if(user?.uid!==uid)return;
    scheduleProfile();
    listen(uid);
    window.dispatchEvent(new Event('ot-acc'));
  }catch(e){
    if(user?.uid===uid)cloudError(e);
  }
}
/* the game being played now, shared by your devices (see LV in index.html): one small document of its own */
let gameSeen=false;
async function liveSet(v){if(!ready||!db||!googleOn())return;try{await fb.setDoc(fb.doc(col(user.uid),'ot.live'),{v,t:Date.now()});}catch(e){}}
/* what the server has now; undefined when it cannot say */
async function liveGet(){
  if(!ready||!db||!googleOn())return;
  try{return await Promise.race([fb.getDocFromServer(fb.doc(col(user.uid),'ot.live')).then(s=>parse(s.data()?.v)),new Promise(r=>setTimeout(r,5000))]);}catch(e){}
}
/* the Lichess login, shared by your devices (liCloud in index.html): one owner-only document of its own, outside the ot.* keys so it never
   goes through the normal sync, the backup or the public profile */
let liSeen=false;
async function liPut(v){if(!ready||!db||!googleOn())return false;try{await fb.setDoc(fb.doc(col(user.uid),'li.tok'),{v:JSON.stringify(v),t:Date.now()});return true;}catch(e){return false;}}
function listen(uid){
  gameSeen=false;liSeen=false;
  onCloud=(snap,news)=>{
    if(!ready||applying||user?.uid!==uid)return;
    let changed=false,live=false,mine=false,game,li;const st=stamps();applying=true;
    if(!gameSeen&&!snap.metadata?.fromCache){gameSeen=true;game=null;}
    if(!liSeen&&!snap.metadata?.fromCache){liSeen=true;li=null;}
    try{
      (news?snap.docs.map(doc=>({type:'added',doc})):snap.docChanges()).forEach(ch=>{
        if(ch.type==='removed')return;
        const k=ch.doc.id,x=ch.doc.data()||{};
        if(k==='ot.live'){game=parse(x.v);return;}
        if(k==='li.tok'){li=parse(x.v);return;}
        if(!syncable(k)||typeof x.v!=='string')return;
        const loc=localStorage.getItem(k);
        if(keepLocalFriends&&(k==='ot.friends'||k==='ot.frPend'||k==='ot.fid')){
          let next=x.v;
          if(k==='ot.fid'&&/^[A-Z0-9]{6}$/.test(loc||''))next=loc;
          else next=mergeVal(k,loc,x.v);
          if(next!=null&&next!==loc){localStorage.setItem(k,next);if(LIVE.has(k))live=true;else changed=true;}
          if(next!=null)stamp(k,next===x.v?(+x.t||Date.now()):Math.max(st[k]||0,+x.t||0,Date.now()));
          return;
        }
        const was=cloud.was.get(k);
        if(was!==undefined&&loc!=null&&(BYKEY.has(k)||BYID.has(k))&&!ch.doc.metadata?.hasPendingWrites){
          const next=merge3(k,was,loc,x.v);
          if(next!=null){
            if(next!==loc){localStorage.setItem(k,next);changed=true;}
            if(next===x.v)stamp(k,+x.t||Date.now());else{stamp(k,Date.now());mine=true;}
            return;
          }
        }
        if((st[k]||0)>=(+x.t||0)&&loc===x.v)return;
        if((+x.t||0)>(st[k]||0)||loc==null){localStorage.setItem(k,x.v);stamp(k,+x.t||Date.now());if(LIVE.has(k))live=true;else changed=true;}
      });
    }finally{applying=false;}
    if(mine&&!pushT){pushFirst=Date.now();pushT=setTimeout(pushDirty,4000);}
    if(live)window.dispatchEvent(new Event('ot-live'));
    if(game!==undefined)window.dispatchEvent(new CustomEvent('ot-livegame',{detail:game}));
    if(li!==undefined&&googleOn())window.dispatchEvent(new CustomEvent('ot-licloud',{detail:li}));
    if(keepLocalFriends){
      keepLocalFriends=false;
      try{sessionStorage.removeItem('ot.accKeepFr');}catch(e){}
      void pushDirty().then(()=>{if(changed)softReload();});
      return;
    }
    if(changed)softReload();
    if(news)void pushDirty();/* what was changed without internet */
  };
  if(last)onCloud(last,true);
}

function updateUser(next){
  const startSync=next&&next.uid!==user?.uid;
  if(next?.uid!==user?.uid){
    clearTimeout(pushT);pushT=0;
    clearTimeout(profileTimer);profileTimer=0;
    clearTimeout(retryT);retryT=0;
    last=null;onCloud=null;cloud={vals:new Map(),was:new Map(),bad:new Map(),tries:0,known:false,busy:false,again:false};
    publishedProfile='';
    unsub?.();
    unsub=null;
    reqUnsub?.();
    reqUnsub=null;
    dlUnsub?.();
    dlUnsub=null;
    dlCb?.(null);
    ready=false;
    syncError='';
  }
  user=next;
  checking=false;
  try{if(googleOn())localStorage.setItem('ot.accG',user.email||user.displayName||' ');else localStorage.removeItem('ot.accG');}catch(e){}
  ui();
  window.dispatchEvent(new Event('ot-auth'));
  if(startSync)void syncNow(next.uid);
}
async function signIn(){
  if(!auth||checking||signing||googleOn())return;
  signing=true;
  accountError='';
  ui();
  const prov=new fb.GoogleAuthProvider();
  prov.setCustomParameters({prompt:'select_account'});
  try{
    linking=true;
    keepLocalFriends=true;
    try{sessionStorage.setItem('ot.accKeepFr','1');}catch(e){}
    if(user?.isAnonymous){
      try{
        const linked=await fb.linkWithPopup(user,prov);
        updateUser(linked.user);
        return;
      }catch(e){
        if(e?.code!=='auth/credential-already-in-use'&&e?.code!=='auth/email-already-in-use')throw e;
        const cred=fb.GoogleAuthProvider.credentialFromError(e);
        await retireGuest();
        const result=cred?await fb.signInWithCredential(auth,cred):await fb.signInWithPopup(auth,prov);
        updateUser(result.user);
        return;
      }
    }
    const result=await fb.signInWithPopup(auth,prov);
    updateUser(result.user);
  }catch(e){
    if(e?.code==='auth/popup-blocked'){
      accountError=L('Allow pop-ups to sign in with Google.','Permite las ventanas emergentes para entrar con Google.');
    }else if(e?.code!=='auth/popup-closed-by-user'){
      accountError=L('Could not sign in with Google.','No se pudo entrar con Google.')+(e?.code?' ('+e.code+')':'');
    }
  }finally{
    signing=false;
    ui();
  }
}
async function signOut(){
  try{
    accountError='';
    linking=false;
    keepLocalFriends=false;
    try{localStorage.removeItem('ot.accUid');sessionStorage.removeItem('ot.accKeepFr');}catch(e){}
    if(window.PUSH?.on())await pushDrop(window.PUSH.device()).catch(()=>{});
    await fb.signOut(auth);
    window.dispatchEvent(new Event('ot-liout'));
  }catch(e){
    accountError=L('Could not sign out.','No se pudo cerrar sesión.');
    ui();
  }
}

async function ensureGuest(){
  if(!auth||auth.currentUser)return auth?.currentUser||null;
  try{
    const result=await fb.signInAnonymously(auth);
    return result.user;
  }catch(e){
    return null;
  }
}
async function wipeUid(uid){
  if(!db||!uid)return;
  const drop=async ref=>{try{await fb.deleteDoc(ref);}catch(e){}};
  for(const app of ['main','test']){
    try{for(const row of (await fb.getDocs(pushCol(app,uid))).docs)await drop(row.ref);}catch(e){}
    try{
      const kv=await fb.getDocs(fb.collection(db,'users',uid,'apps',app,'kv'));
      for(const row of kv.docs){
        if(row.id.startsWith(outPrefix)){
          const toUid=row.id.slice(outPrefix.length);
          if(toUid)await drop(fb.doc(db,'freq',toUid,'in',uid));
        }
        await drop(row.ref);
      }
    }catch(e){}
    try{
      const parts=await fb.getDocs(fb.collection(db,'publicProfiles',app,'players',uid,'parts'));
      for(const row of parts.docs)await drop(row.ref);
    }catch(e){}
    try{
      const mine=await fb.getDoc(fb.doc(db,'handles',app,'byUid',uid));
      const name=mine.exists()?mine.data()?.user:'';
      const fid=mine.exists()?mine.data()?.fid:'';
      if(validName(name)){
        const live=await fb.getDoc(fb.doc(db,'handles',app,'u',handleKey(name)));
        if(live.exists()&&live.data()?.uid===uid)await drop(live.ref);
      }
      if(mine.exists())await drop(mine.ref);
      const codeFid=/^[A-Z0-9]{6}$/.test(fid||'')?fid:myFid();
      if(codeFid){
        const code=await fb.getDoc(fb.doc(db,'publicProfiles',app,'codes',codeFid));
        if(code.exists()&&code.data()?.uid===uid)await drop(code.ref);
      }
    }catch(e){}
  }
  try{
    const inbox=await fb.getDocs(fb.collection(db,'freq',uid,'in'));
    for(const row of inbox.docs)await drop(row.ref);
  }catch(e){}
}
async function retireGuest(){
  const guest=auth?.currentUser;
  if(!guest?.isAnonymous)return;
  const uid=guest.uid;
  try{await wipeUid(uid);}catch(e){}
  try{await fb.deleteUser(guest);}catch(e){
    try{await fb.signOut(auth);}catch(err){}
  }
}
function handleKey(s){return String(s||'').trim().toLowerCase();}
function validName(s){return /^[A-Za-z0-9_]{3,20}$/.test(String(s||'').trim());}
function suggestName(s){
  s=String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'');
  s=s.replace(/[^A-Za-z0-9_]+/g,'_').replace(/^_+|_+$/g,'');
  if(s.length<3)s=(s+'player').replace(/[^A-Za-z0-9_]/g,'');
  if(s.length<3)s='player';
  return s.slice(0,20);
}
function myFid(){try{const f=localStorage.getItem('ot.fid')||'';return /^[A-Z0-9]{6}$/.test(f)?f:'';}catch(e){return '';}}
function savedHandle(){try{return localStorage.getItem('ot.handle')||'';}catch(e){return '';}}
function saveHandle(name){
  try{localStorage.setItem('ot.handle',name);}catch(e){}
  const profile=parse(localStorage.getItem('ot.prof'))||{};
  if(profile.name!==name){profile.name=name;if(!profile.t)profile.t=Date.now();try{localStorage.setItem('ot.prof',JSON.stringify(profile));}catch(e){}}
  stamp('ot.handle',Date.now());stamp('ot.prof',Date.now());
  window.dispatchEvent(new Event('ot-handle'));
}
function nameRef(name){return fb.doc(db,'handles',APP,'u',handleKey(name));}
function uidRef(uid){return fb.doc(db,'handles',APP,'byUid',uid);}
async function waitDb(){
  for(let i=0;i<80&&!db;i++)await new Promise(r=>setTimeout(r,100));
  return db;
}
function readHit(snap){
  if(!snap.exists())return null;
  const d=snap.data()||{};
  if(typeof d.fid!=='string'||!/^[A-Z0-9]{6}$/.test(d.fid)||typeof d.user!=='string')return null;
  return {user:d.user,fid:d.fid,uid:d.uid||''};
}
async function lookupName(name){
  const key=handleKey(name);
  if(!validName(key)||!await waitDb())return null;
  const first=readHit(await fb.getDoc(nameRef(key)));
  if(first)return first;
  const other=APP==='main'?'test':'main';
  return readHit(await fb.getDoc(fb.doc(db,'handles',other,'u',key)));
}
async function claimName(name,auto){
  name=String(name||'').trim();
  if(!validName(name))return {ok:false,error:'invalid'};
  if(!user||!await waitDb())return {ok:false,error:'signin'};
  const fid=myFid();
  if(!fid)return {ok:false,error:'offline'};
  const uid=user.uid,key=handleKey(name),prev=handleKey(savedHandle());
  try{
    const next=nameRef(key),taken=await fb.getDoc(next);
    if(taken.exists()&&taken.data()?.uid!==uid)return {ok:false,error:'taken'};
    const t=Date.now();
    await fb.setDoc(next,{uid,user:name,fid,t});
    await fb.setDoc(uidRef(uid),{user:name,fid,t});
    if(prev&&prev!==key){
      const old=await fb.getDoc(nameRef(prev));
      if(old.exists()&&old.data()?.uid===uid)await fb.deleteDoc(nameRef(prev));
    }
    if(user?.uid!==uid)return {ok:false,error:'signin'};
    saveHandle(name);
    return {ok:true,user:name};
  }catch(e){
    if(e?.code==='taken'||e?.message==='taken')return {ok:false,error:'taken'};
    try{const hit=await lookupName(name);if(hit&&hit.uid&&hit.uid!==user?.uid)return {ok:false,error:'taken'};}catch(err){}
    return {ok:false,error:'fail'};
  }
}
async function ensureHandle(){
  if(!user||!db)return;
  const uid=user.uid,fid=myFid();
  if(!fid)return;
  try{
    const mine=await fb.getDoc(uidRef(uid));
    if(user?.uid!==uid)return;
    if(mine.exists()){
      const cur=mine.data()||{};
      if(validName(cur.user)){
        const live=await fb.getDoc(nameRef(cur.user));
        if(live.exists()&&live.data()?.uid===uid){
          if(live.data()?.fid!==fid||savedHandle()!==live.data()?.user){
            await fb.setDoc(nameRef(cur.user),{uid,user:live.data().user,fid,t:Date.now()});
            await fb.setDoc(uidRef(uid),{user:live.data().user,fid,t:Date.now()});
          }
          saveHandle(live.data().user);
          return;
        }
      }
    }
  }catch(e){}
  const profile=parse(localStorage.getItem('ot.prof'))||{};
  const base=validName(savedHandle())?savedHandle():suggestName(profile.name||user.displayName||'player');
  for(let i=0;i<40;i++){
    const suffix=i?String(i+1):'';
    const trial=(base.slice(0,20-suffix.length)+suffix);
    const r=await claimName(trial,true);
    if(r.ok||r.error!=='taken')return;
  }
}
function reqRef(toUid,fromUid){return fb.doc(db,'freq',toUid,'in',fromUid);}
function reqCol(uid){return fb.collection(db,'freq',uid,'in');}
function reqData(d){
  if(!d||typeof d!=='object')return null;
  if(typeof d.fromUid!=='string'||typeof d.toUid!=='string')return null;
  if(!/^[A-Z0-9]{6}$/.test(d.fromFid||'')||!/^[A-Z0-9]{6}$/.test(d.toFid||''))return null;
  if(!validName(d.fromUser)||!validName(d.toUser))return null;
  if(!['pending','accepted','declined'].includes(d.status))return null;
  return {fromUid:d.fromUid,fromFid:d.fromFid,fromUser:d.fromUser,toUid:d.toUid,toFid:d.toFid,toUser:d.toUser,status:d.status,t:+d.t||0};
}
const outPrefix='friend.out.';
function outRef(uid,toUid){return fb.doc(col(uid),outPrefix+toUid);}
function outEntry(row){return {v:JSON.stringify(row),t:Date.now()};}
async function friendCodeUid(fid){
  if(!/^[A-Z0-9]{6}$/.test(fid))return '';
  if(!await waitDb())throw new Error('offline');
  for(const app of [APP,APP==='main'?'test':'main']){
    const uid=(await fb.getDoc(profileCode(app,fid))).data()?.uid;
    if(uid)return uid;
  }
  return '';
}
async function lookupFriendCode(fid){
  if(!/^[A-Z0-9]{6}$/.test(fid)||!await waitDb())return null;
  for(const app of [APP,APP==='main'?'test':'main']){
    const uid=(await fb.getDoc(profileCode(app,fid))).data()?.uid;
    if(!uid)continue;
    const profile=await readProfile(app,uid);
    if(profile?.fid!==fid||!validName(profile.name))continue;
    const hit=readHit(await fb.getDoc(fb.doc(db,'handles',app,'u',handleKey(profile.name))));
    if(hit?.uid===uid&&hit.fid===fid)return hit;
  }
  return null;
}
async function sendReq(hit){
  if(!user||!await waitDb())return {ok:false,error:'signin'};
  if(!hit||!hit.uid||!hit.fid||!validName(hit.user))return {ok:false,error:'fail'};
  const uid=user.uid,fromUser=savedHandle(),fromFid=myFid();
  if(hit.uid===uid)return {ok:false,error:'self'};
  if(!validName(fromUser)||!fromFid)return {ok:false,error:'fail'};
  const payload={fromUid:uid,fromFid,fromUser,toUid:hit.uid,toFid:hit.fid,toUser:hit.user,status:'pending',t:Date.now()};
  try{
    const ref=reqRef(hit.uid,uid);
    const status=await fb.runTransaction(db,async tx=>{
      const cur=reqData((await tx.get(ref)).data());
      if(user?.uid!==uid||cur?.status==='declined')return null;
      if(!cur)tx.set(ref,payload);
      tx.set(outRef(uid,hit.uid),outEntry(hit));
      return cur?.status||'new';
    });
    return status?{ok:true,status:status==='new'?'pending':status,isNew:status==='new'}:{ok:false,error:'fail'};
  }catch(e){return {ok:false,error:'fail'};}
}
async function listInbox(){
  if(!user||!await waitDb())return [];
  const snap=await fb.getDocsFromServer(reqCol(user.uid)),out=[];
  snap.forEach(d=>{const x=reqData(d.data());if(x&&x.status!=='declined')out.push(x);});
  return out;
}
async function listOutbox(legacy){
  if(!user||!await waitDb())return [];
  const uid=user.uid;
  const query=fb.query(col(uid),fb.orderBy(fb.documentId()),fb.startAt(outPrefix),fb.endAt(outPrefix+''));
  const saved=await fb.getDocsFromServer(query),rows=new Map(),indexed=new Set();
  for(const row of legacy)if(row?.uid&&(!row.owner||row.owner===uid))rows.set(row.uid,row);
  saved.forEach(doc=>{
    const row=parse(doc.data()?.v);
    if(row?.uid&&doc.id===outPrefix+row.uid){rows.set(row.uid,row);indexed.add(row.uid);}
  });
  return Promise.all([...rows.values()].map(async row=>{
    try{
      const snap=await fb.getDocFromServer(reqRef(row.uid,uid));
      const x=reqData(snap.data());
      const status=x?.status||'gone';
      const entry={uid:row.uid,fid:x?.toFid||row.fid,user:x?.toUser||row.user,owner:uid};
      // Make requests sent before the cloud outbox available on the other devices too.
      if(x&&status!=='declined'&&!indexed.has(row.uid)&&user?.uid===uid){
        await fb.setDoc(outRef(uid,row.uid),outEntry(entry)).catch(()=>{});
      }
      return {...entry,status};
    }catch(e){return {...row,owner:uid,status:'pending'};}
  }));
}
async function setReqStatus(fromUid,status){
  if(!user||!await waitDb())return false;
  try{
    const ref=reqRef(user.uid,fromUid),snap=await fb.getDoc(ref);
    if(!snap.exists())return false;
    const d=reqData(snap.data());if(!d)return false;
    if(d.status===status)return true;
    if(d.status!=='pending')return false;
    await fb.setDoc(ref,{...d,status,t:Date.now()});
    return true;
  }catch(e){return false;}
}
async function cancelReq(toUid){
  if(!user||!await waitDb())return false;
  const uid=user.uid,ref=reqRef(toUid,uid);
  try{
    return await fb.runTransaction(db,async tx=>{
      const current=await tx.get(ref);
      if(user?.uid!==uid||current.data()?.status==='accepted')return false;
      tx.delete(ref);
      tx.delete(outRef(uid,toUid));
      return true;
    });
  }catch(e){return false;}
}
/* Push subscriptions (push.js): one document per device. Friends read them to send a game invite;
   someone who sent a friend request can read only the devices that want those (f, see firestore.rules). */
function pushCol(app,uid){return fb.collection(db,'push',app,'u',uid,'d');}
async function pushSave(id,sub){
  if(!user||!db)return false;
  await fb.setDoc(fb.doc(pushCol(PUSH_APP,user.uid),id),{...sub,t:Date.now()});
  return true;
}
async function pushDrop(id){if(user&&db)await fb.deleteDoc(fb.doc(pushCol(PUSH_APP,user.uid),id));}
async function pushDevices(uid,kind){
  if(!user||!await waitDb())return [];
  /* one app is enough: someone who uses both would get the invite twice */
  for(const app of [APP,APP==='main'?'test':'main']){
    const q=kind==='fr'?fb.query(pushCol(app,uid),fb.where('f','==',true)):pushCol(app,uid);
    const rows=(await fb.getDocs(q)).docs.map(d=>d.data()).filter(d=>(kind==='fr'||d.g!==false)&&typeof d.e==='string'&&typeof d.p==='string'&&typeof d.a==='string');
    if(rows.length)return rows.sort((a,b)=>(+b.t||0)-(+a.t||0)).slice(0,8);
  }
  return [];
}
/* is there a friend request between us, accepted or still to be answered? */
async function linked(uid){
  if(!user||!await waitDb())throw new Error('offline');
  const me=user.uid,rows=await Promise.all([fb.getDoc(reqRef(uid,me)),fb.getDoc(reqRef(me,uid))]);
  return rows.some(s=>s.exists());
}
let reqUnsub=null;
function watchInbox(cb){
  reqUnsub?.();reqUnsub=null;
  if(!user||!db||typeof cb!=='function')return;
  const uid=user.uid;
  reqUnsub=fb.onSnapshot(reqCol(uid),snap=>{
    if(user?.uid!==uid)return;
    const rows=[];
    snap.forEach(d=>{const x=reqData(d.data());if(x&&x.status!=='declined')rows.push(x);});
    cb(rows);
  },()=>{});
}
/* Daily games with friends: one document per game, daily/{id}, that only its two players can read (firestore.rules checks whose turn it is,
   the time limit and who may end it; whether a move is legal is checked by the apps). st: 'inv' invited, 'on' being played, else how it ended.
   m = moves (uci), t = when it was accepted or last moved, d = who offers a draw, a = who still has it in their list. */
let dlUnsub=null;
const dlRef=id=>fb.doc(db,'daily',id);
function dlRow(s){
  const x=s.data({serverTimestamps:'estimate'});
  if(!x||typeof x.w!=='string'||typeof x.b!=='string'||!Array.isArray(x.m)||!(x.days>0)||typeof x.st!=='string')return null;
  return {id:s.id,w:x.w,b:x.b,wf:String(x.wf||''),bf:String(x.bf||''),wn:String(x.wn||''),bn:String(x.bn||''),by:x.by,days:x.days,st:x.st,win:x.win||'',d:x.d||'',m:x.m.map(String),t:x.t?.toMillis?.()??Date.now()};
}
/* cb(list), again on every change; cb(null) when the account changes */
let dlCb=null;
function dailyWatch(cb){
  dlUnsub?.();dlUnsub=null;dlCb=cb;
  if(!user||!db)return;
  const uid=user.uid;
  dlUnsub=fb.onSnapshot(fb.query(fb.collection(db,'daily'),fb.where('a','array-contains',uid)),s=>{
    if(user?.uid===uid)cb(s.docs.map(dlRow).filter(Boolean));
  },e=>console.warn('Daily games',e?.code||''));
}
async function dailyNew(id,o){
  if(!googleOn()||!await waitDb())throw new Error('signin');
  /* transactions: nothing shows until the server says yes, and offline they fail instead of waiting */
  await fb.runTransaction(db,async tx=>{tx.set(dlRef(id),{...o,by:user.uid,a:[o.w,o.b],st:'inv',win:'',d:'',m:[],t:fb.serverTimestamp()});});
}
/* fn(game as it is now on the server) gives what changes, or null when it cannot be done any more */
async function dailyDo(id,fn){
  if(!user||!await waitDb())throw new Error('signin');
  return fb.runTransaction(db,async tx=>{
    const s=await tx.get(dlRef(id)),x=s.exists()?dlRow(s):null,c=x&&fn(x);
    if(!c)throw new Error('stale');
    tx.update(dlRef(id),c.t?{...c,t:fb.serverTimestamp()}:c);
    return {...x,...c};
  });
}
const dailyDel=async id=>{if(user&&await waitDb())await fb.runTransaction(db,async tx=>{tx.delete(dlRef(id));});};
/* a finished game was seen: out of my list; the second player to see it deletes it */
async function dailySeen(id){
  if(!user||!await waitDb())return;
  const uid=user.uid;
  await fb.runTransaction(db,async tx=>{
    const s=await tx.get(dlRef(id));if(!s.exists())return;
    const a=(s.data().a||[]).filter(u=>u!==uid);
    if(a.length)tx.update(dlRef(id),{a});else tx.delete(dlRef(id));
  });
}
window.ACC={
  checking:()=>checking,
  unsure,
  signIn:async()=>{await signIn();return accountError;},
  dailyWatch,dailyNew,dailyDo,dailyDel,dailySeen,
  signedIn:()=>!!user,
  uid:()=>user&&user.uid||'',
  app:APP,
  token:async()=>user?user.getIdToken():'',
  handle:savedHandle,
  validName,
  lookup:lookupName,
  lookupCode:lookupFriendCode,
  codeUid:friendCodeUid,
  friendAccountReady:async()=>{
    if(!await waitDb())return;
    await auth.authStateReady();
    if(!auth.currentUser)await ensureGuest();
    await auth.authStateReady();
    for(let i=0;i<40&&!user;i++)await new Promise(r=>setTimeout(r,50));
    for(let i=0;i<12&&user&&!savedHandle();i++){
      await ensureHandle();
      if(savedHandle())break;
      await new Promise(r=>setTimeout(r,150));
    }
  },
  google:googleOn,
  liveSet,
  liveGet,
  liPut,
  profile:lookupProfile,
  claim:claimName,
  sendReq,
  listInbox,
  listOutbox,
  acceptReq:fromUid=>setReqStatus(fromUid,'accepted'),
  declineReq:fromUid=>setReqStatus(fromUid,'declined'),
  cancelReq,
  watchInbox,
  linked,
  pushSave,
  pushDrop,
  pushDevices
};

function bind(){
  $('#bAcc').onclick=()=>{
    $('#gearMenu').hidden=true;
    $('#gear').setAttribute('aria-expanded','false');
    $('#bProf').click();
    if(!googleOn()&&!unsure())signIn();
  };
  if($('#prAccB'))$('#prAccB').onclick=()=>signIn();
  if($('#prAccOut'))$('#prAccOut').onclick=()=>signOut();
  document.querySelector('#appNav [data-tab=profile]')?.addEventListener('click',()=>setTimeout(ui,0));
  $('#gear')?.addEventListener('click',()=>setTimeout(ui,0));
}

let bootN=0,bootT=0,booting=false;
async function load(){
  if(auth||booting)return;
  booting=true;clearTimeout(bootT);
  try{
    const [appM,authM,fsM]=await Promise.all([
      import(FB+'firebase-app.js'),
      import(FB+'firebase-auth.js'),
      import(FB+'firebase-firestore.js')
    ]);
    fb={...authM,...fsM};
    const app=appM.initializeApp(CFG);
    auth=authM.getAuth(app);db=fsM.getFirestore(app);
    checking=true;accountError='';ui();
    /* no setPersistence here: getAuth already keeps the session (IndexedDB). Asking for localStorage moved it on every start, deleting it
       first and writing it after, so a reload at that moment, or a full localStorage, signed the user out. */
    authM.onAuthStateChanged(auth,updateUser);
  }catch(e){
    checking=false;
    accountError=L('No connection. Check your internet.','Sin conexión. Revisa tu internet.');
    ui();
    window.dispatchEvent(new Event('ot-auth'));
    /* Google's code did not arrive: again by itself, slower each time, and as soon as there is internet */
    if(!auth)bootT=setTimeout(load,Math.min(60000,3000*2**bootN++));
  }finally{booting=false;}
}
function boot(){hook();bind();ui();addEventListener('online',()=>void load());void load();}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
