# The sign-in button never shows while signed in: slow start, no internet, Google's code late. Google's code is faked.
# python t349signin.py <port>     (serve the app's folder on that port). Expect FAILS 0.
import sys
from playwright.sync_api import sync_playwright
port=sys.argv[1];F=0
def ok(v,m):
    global F
    print('ok  ' if v else 'FAIL',m,flush=True)
    if not v:F+=1
AUTH="""const U=()=>window.__out?null:{uid:'u1',email:'ana@x.test',isAnonymous:false,getIdToken:async()=>''};let A,cb;
export const getAuth=()=>A={currentUser:null,authStateReady:async()=>{}};
export const onAuthStateChanged=(a,f)=>{cb=f;setTimeout(()=>{a.currentUser=U();f(a.currentUser);},window.__late||0);};
export const signOut=async a=>{a.currentUser=null;cb(null);};export const signInAnonymously=async()=>{throw 1};
export class GoogleAuthProvider{setCustomParameters(){}}"""
FS="const w=()=>new Promise(()=>{});export const getFirestore=()=>({}),doc=()=>({}),collection=()=>({}),onSnapshot=()=>()=>{},query=()=>({}),where=()=>({}),getDocs=w,getDoc=w,setDoc=w,getDocsFromServer=w,runTransaction=w;"
with sync_playwright() as pw:
    b=pw.chromium.launch()
    for phone in (True,False):
        def dev(mark=True,late=0,out=False,down=False):
            c=b.new_context(**({**pw.devices['Pixel 5']} if phone else {'viewport':{'width':1366,'height':768}}),service_workers='block');c.down=down
            def g(r):
                if c.down:return r.abort()
                r.fulfill(content_type='text/javascript',headers={'access-control-allow-origin':'*'},body=AUTH if 'auth' in r.request.url else FS if 'firestore' in r.request.url else 'export const initializeApp=()=>({})')
            c.route('https://www.gstatic.com/**',g)
            c.add_init_script("window.__late=%d;window.__out=%s;if(!localStorage['ot.lang']){localStorage['ot.lang']='en';%s}"%(late,str(out).lower(),"localStorage['ot.accG']='ana@x.test'" if mark else ''))
            p=c.new_page();p.er=[];p.on('pageerror',lambda e:p.er.append(str(e)));p.goto(f'http://localhost:{port}/');p.wait_for_timeout(1200)
            p.evaluate("()=>{const l=document.querySelector('#landing');if(l.open)l.close();}");return c,p
        st=lambda p:p.evaluate("()=>({btn:!document.querySelector('#prAccB').hidden,t:document.querySelector('#prAccT').textContent,p:document.querySelector('#prAccP').textContent,s:document.querySelector('#prAccStatus').textContent,b:document.querySelector('#bAcc').hidden?'':document.querySelector('#bAcc').textContent})")
        gate=lambda p:p.query_selector('#dlSign') is not None
        def daily(p):
            p.evaluate("document.querySelector('#bOnline').click()");p.wait_for_timeout(400);p.click('#p2B');p.click('#onTcB');p.click('.tc[data-k=d3]');p.wait_for_timeout(300)
        c,p=dev(late=6000);s=st(p);ok(not s['btn'] and s['b']=='See' and s['p']=='ana@x.test','slow start: signed in from the first moment '+str(s))
        daily(p);ok(not gate(p),'daily games: no sign-in while it is not known')
        p.click('#p2New');p.wait_for_timeout(300);ok(not gate(p),'nor when tapped')
        p.wait_for_function("()=>/choose a friend/.test(document.querySelector('#onSide').innerText)");ok(not gate(p),'it goes on by itself when known');ok(not p.er,'no errors '+str(p.er));c.close()
        c,p=dev(down=True);s=st(p);ok(not s['btn'] and s['b']=='See' and 'No connection' in s['s'],'no internet: still signed in '+str(s))
        daily(p);p.click('#p2New');p.wait_for_timeout(300);ok(not gate(p) and 'No connection' in p.inner_text('#onSide'),'and a daily game says no connection')
        c.down=False;p.evaluate("dispatchEvent(new Event('online'))");p.wait_for_timeout(1500);print(st(p));ok(p.evaluate('ACC.google()') and not st(p)['s'],'internet back: connects by itself')
        p.evaluate("document.querySelector('#prAccOut').onclick()");p.wait_for_timeout(500);ok(st(p)['btn'] and gate(p) and p.evaluate("!('ot.accG' in localStorage)"),'signed out: the button comes back');ok(not p.er,'no errors '+str(p.er));c.close()
        c,p=dev(out=True,late=1500);p.wait_for_timeout(1500);ok(st(p)['btn'],'Google says signed out: the button shows');c.close()
        c,p=dev(mark=False,out=True);daily(p);ok(st(p)['btn'] and gate(p),'never signed in: the button shows');ok(not p.er,'no errors '+str(p.er));c.close()
    b.close()
print('FAILS',F)
