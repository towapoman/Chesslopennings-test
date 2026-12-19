/* Google account + cloud sync. Same account = same lines, notes, profile and progress on every device. */
const FB='https://www.gstatic.com/firebasejs/13.5.1/';
const CFG={
  apiKey:'AIzaSyBslvwrCa_VXnIwN1ZDSViBIS3h8ltvFps',
  authDomain:'cheopennigs.firebaseapp.com',
  projectId:'cheopennigs',
  storageBucket:'cheopennigs.firebasestorage.app',
  messagingSenderId:'282436514220',
  appId:'1:282436514220:web:89629e28c0096ebd9cca09'
};
const APP=/\/Chesslopennings-test(\/|$)/i.test(location.pathname)?'test':'main';
const SKIP=new Set(['ot.bsnap','ot.liTok','ot.liPkce','ot.liAfter','ot.liScope','ot.p2g','ot.onLive','ot.accUid','ot.accT']);
const L=(en,es)=>{try{return localStorage.getItem('ot.lang')==='es'?es:en;}catch(e){return en;}};
const $=s=>document.querySelector(s);

let auth=null,db=null,user=null,fb=null,applying=false,pushT=0,unsub=null,ready=false;

function norm(k){k=String(k||'');return k.startsWith('tst.')?k.slice(4):k;}
function syncable(k){k=norm(k);return k.startsWith('ot.')&&!SKIP.has(k)&&k.length<80&&!k.includes('/');}
function stamps(){try{const o=JSON.parse(localStorage.getItem('ot.accT')||'{}');return o&&typeof o==='object'?o:{};}catch(e){return {};}}
function stamp(k,t){const o=stamps();o[k]=t;try{localStorage.setItem('ot.accT',JSON.stringify(o));}catch(e){}}
function localKeys(){const a=[];try{for(let i=0;i<localStorage.length;i++){const k=norm(localStorage.key(i));if(syncable(k))a.push(k);}}catch(e){}return a;}
function parse(s){try{return JSON.parse(s);}catch(e){return null;}}

function mergeVal(k,a,b){
  if(a==null)return b;if(b==null)return a;if(a===b)return a;
  if(k==='ot.lines.v1'){
    const A=parse(a),B=parse(b);if(!Array.isArray(A))return b;if(!Array.isArray(B))return a;
    const out=[],ids=new Set(),sig=new Set();
    for(const l of A.concat(B)){if(!l||!l.id)continue;const s=(l.side||'')+'|'+(Array.isArray(l.moves)?l.moves.join(' '):'');if(ids.has(l.id)||sig.has(s))continue;ids.add(l.id);sig.add(s);out.push(l);}
    return JSON.stringify(out);
  }
  if(k==='ot.games'||k==='ot.pzHist'||k==='ot.friends'||k==='ot.frPend'||k==='ot.ratedG'||k==='ot.pzSeen'||k==='ot.pzRuns'){
    const A=parse(a),B=parse(b);if(!Array.isArray(A))return b;if(!Array.isArray(B))return a;
    const out=[],seen=new Set();
    for(const x of A.concat(B)){const id=x&&typeof x==='object'?(x.id||x.gid||JSON.stringify(x)):String(x);if(seen.has(id))continue;seen.add(id);out.push(x);}
    return JSON.stringify(out);
  }
  if(k==='ot.notes'||k==='ot.flags'||k==='ot.marks'||k==='ot.miss'||k==='ot.fam'||k==='ot.rating'||k==='ot.prof'||k==='ot.groups'){
    const A=parse(a),B=parse(b);
    if(A&&B&&typeof A==='object'&&typeof B==='object'&&!Array.isArray(A)&&!Array.isArray(B))return JSON.stringify({...B,...A});
    if(Array.isArray(A)&&Array.isArray(B))return JSON.stringify([...new Set([...A,...B])]);
  }
  if(k==='ot.merges'){
    const A=parse(a),B=parse(b);if(!Array.isArray(A))return b;if(!Array.isArray(B))return a;
    const out=[],seen=new Set();
    for(const m of A.concat(B)){if(!m||!m.id||seen.has(m.id))continue;seen.add(m.id);out.push(m);}
    return JSON.stringify(out);
  }
  return a;
}

function ui(){
  if(!user&&auth&&auth.currentUser)user=auth.currentUser;
  const on=!!user,mail=user&&(user.email||user.displayName)||'';
  const setB=$('#bAcc'),box=$('#prAcc'),t=$('#prAccT'),p=$('#prAccP'),inB=$('#prAccB'),outB=$('#prAccOut');
  if(setB){
    setB.hidden=false;
    setB.textContent=on?(mail||L('Account','Cuenta')):L('Create account','Crear cuenta');
  }
  if(t)t.textContent=L('Account','Cuenta');
  if(p&&!p.dataset.hold)p.textContent=on?L('Signed in as ','Conectado como ')+mail+L('. Your lines and progress save to this Google account.',' . Tus líneas y progreso se guardan en esta cuenta de Google.'):L('Sign in with Google to keep the same lines on your phone and PC.','Entra con Google para tener las mismas líneas en el móvil y el PC.');
  if(inB){inB.hidden=on;inB.style.display=on?'none':'';inB.textContent=L('Sign in with Google','Entrar con Google');}
  if(outB){outB.hidden=!on;outB.style.display=on?'':'none';outB.textContent=L('Sign out','Cerrar sesión');}
  if(box)box.hidden=false;
}

function note(k,v){
  if(!ready||applying||!user||!syncable(k))return;
  stamp(k,Date.now());
  clearTimeout(pushT);pushT=setTimeout(pushDirty,700);
}
function hook(){
  const S=Storage.prototype,g=S.getItem,s=S.setItem,r=S.removeItem;
  S.setItem=function(k,v){s.call(this,k,v);if(this===localStorage)note(k,v);};
  S.removeItem=function(k){r.call(this,k);if(this===localStorage&&syncable(k)&&ready&&!applying&&user){stamp(norm(k),Date.now());clearTimeout(pushT);pushT=setTimeout(pushDirty,700);}};
}

async function col(){return fb.collection(db,'users',user.uid,'apps',APP,'kv');}
async function pull(){
  const snap=await fb.getDocs(await col()),remote={};
  snap.forEach(d=>{const x=d.data()||{};if(typeof x.v==='string')remote[d.id]={v:x.v,t:+x.t||0};});
  return remote;
}
async function pushOne(k,v,t){
  if(!syncable(k)||v==null)return;
  const s=String(v);if(s.length>900000)return;
  await fb.setDoc(fb.doc(db,'users',user.uid,'apps',APP,'kv',k),{v:s,t:t||Date.now()});
}
async function pushDirty(){
  if(!user||!db)return;
  const st=stamps();
  try{
    for(const k of localKeys()){
      const v=localStorage.getItem(k);if(v==null)continue;
      await pushOne(k,v,st[k]||Date.now());
    }
    return true;
  }catch(e){msg(e&&e.code==='permission-denied'?L('Signed in, but the cloud save is blocked. Publish the Firestore rules.','Conectado, pero la nube no deja guardar. Publica las reglas de Firestore.'):L('Could not save the account.','No se pudo guardar la cuenta.'));return false;}
}
function msg(t){const p=$('#prAccP');if(!p)return;p.dataset.hold='1';p.textContent=t;clearTimeout(msg.t);msg.t=setTimeout(()=>{delete p.dataset.hold;ui();},3500);}

async function applyRemote(remote,first){
  let changed=false;applying=true;
  try{
    const keys=new Set([...localKeys(),...Object.keys(remote)]);
    const st=stamps();
    for(const k of keys){
      if(!syncable(k))continue;
      const loc=localStorage.getItem(k),rem=remote[k];
      let next=loc;
      if(first)next=mergeVal(k,loc,rem&&rem.v);
      else if(rem&&(!st[k]||rem.t>(st[k]||0)))next=rem.v;
      else if(loc==null&&rem)next=rem.v;
      if(next!=null&&next!==loc){localStorage.setItem(k,next);changed=true;}
      if(next!=null)stamp(k,Math.max(st[k]||0,rem&&rem.t||0,Date.now()));
    }
    localStorage.setItem('ot.accUid',user.uid);
  }finally{applying=false;}
  return changed;
}

async function syncNow(first){
  if(!user||!db)return;
  try{
    const remote=await pull();
    const changed=await applyRemote(remote,first||localStorage.getItem('ot.accUid')!==user.uid);
    await pushDirty();
    if(changed){
      const tag='acc:'+user.uid;
      if(sessionStorage.getItem('ot.accBoot')!==tag){sessionStorage.setItem('ot.accBoot',tag);location.reload();return;}
    }
    listen();
  }catch(e){msg(e&&e.code==='permission-denied'?L('Signed in. Cloud sync needs the database rules.','Conectado. Falta activar las reglas de la base de datos.'):L('Could not load the account.','No se pudo cargar la cuenta.'));}
}
function listen(){
  if(unsub)try{unsub();}catch(e){}
  unsub=fb.onSnapshot(fb.collection(db,'users',user.uid,'apps',APP,'kv'),snap=>{
    if(!ready||applying)return;
    let changed=false;const st=stamps();applying=true;
    try{
      snap.docChanges().forEach(ch=>{
        if(ch.type==='removed')return;
        const k=ch.doc.id,x=ch.doc.data()||{};
        if(!syncable(k)||typeof x.v!=='string')return;
        if((st[k]||0)>=(+x.t||0)&&localStorage.getItem(k)===x.v)return;
        if((+x.t||0)>(st[k]||0)||localStorage.getItem(k)==null){localStorage.setItem(k,x.v);stamp(k,+x.t||Date.now());changed=true;}
      });
    }finally{applying=false;}
    if(changed)location.reload();
  },()=>{});
}

async function signIn(){
  if(!auth)return;
  const prov=new fb.GoogleAuthProvider();
  prov.setCustomParameters({prompt:'select_account'});
  try{
    await fb.signInWithRedirect(auth,prov);
  }catch(e){
    msg(L('Could not sign in with Google.','No se pudo entrar con Google.')+(e&&e.code?' ('+e.code+')':''));
  }
}
async function signOut(){if(auth)await fb.signOut(auth);user=null;ui();}

function bind(){
  const go=e=>{e&&e.preventDefault();if(user)signOut();else signIn();};
  if($('#bAcc'))$('#bAcc').onclick=()=>{const m=$('#gearMenu');if(m)m.hidden=true;const g=$('#gear');if(g)g.setAttribute('aria-expanded','false');if(user){$('#bProf')?.click();}else signIn();};
  if($('#prAccB'))$('#prAccB').onclick=()=>signIn();
  if($('#prAccOut'))$('#prAccOut').onclick=()=>signOut();
  document.querySelector('#appNav [data-tab=profile]')?.addEventListener('click',()=>setTimeout(ui,0));
  $('#gear')?.addEventListener('click',()=>setTimeout(ui,0));
}

async function boot(){
  hook();bind();ui();
  try{
    const [appM,authM,fsM]=await Promise.all([
      import(FB+'firebase-app.js'),
      import(FB+'firebase-auth.js'),
      import(FB+'firebase-firestore.js')
    ]);
    fb={...authM,...fsM,collection:fsM.collection,doc:fsM.doc,getDocs:fsM.getDocs,setDoc:fsM.setDoc,onSnapshot:fsM.onSnapshot};
    const app=appM.initializeApp(CFG);
    auth=authM.getAuth(app);db=fsM.getFirestore(app);
    try{await authM.setPersistence(auth,authM.browserLocalPersistence);}catch(e){}
    try{const red=await authM.getRedirectResult(auth);if(red&&red.user){user=red.user;ui();}}catch(e){msg(L('Could not sign in with Google.','No se pudo entrar con Google.')+(e&&e.code?' ('+e.code+')':''));}
    authM.onAuthStateChanged(auth,async u=>{
      user=u;ui();
      if(!u){ready=true;if(unsub)try{unsub();}catch(e){}unsub=null;return;}
      if(u.displayName){
        try{const o=JSON.parse(localStorage.getItem('ot.prof')||'{}')||{};if(!o.name){o.name=String(u.displayName).slice(0,30);if(!o.t)o.t=Date.now();applying=true;localStorage.setItem('ot.prof',JSON.stringify(o));applying=false;}}catch(e){applying=false;}
      }
      ready=true;
      await syncNow(localStorage.getItem('ot.accUid')!==u.uid);
      if(user&&await pushDirty())msg(L('Saved to your Google account.','Guardado en tu cuenta de Google.'));
      ui();
    });
  }catch(e){ready=true;msg(L('Account is unavailable right now.','La cuenta no está disponible ahora.'));}
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
