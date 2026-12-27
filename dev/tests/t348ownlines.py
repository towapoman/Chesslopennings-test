"""Tree: Remove ready-made lines leaves only yours. python t348ownlines.py <port> pc|phone|land es|en [folder for screenshots]   Expect FAILS 0."""
import sys,json
from playwright.sync_api import sync_playwright
port,m,lang=sys.argv[1:4];OUT=sys.argv[4] if len(sys.argv)>4 else None;ES=lang=='es';F=0
def ok(v,t):
    global F
    print(('ok   ' if v else 'FAIL ')+t,flush=True);F+=not v
def X(p,f):return p.evaluate('s=>window.__x(s)','('+f+')()')
def door(r):
    q=r.fetch();r.fulfill(response=q,body=q.text().replace("let line=[],ply=0,orient=","window.__x=s=>eval(s);let line=[],ply=0,orient="))
D=json.load(open(__file__.rsplit('/dev/',1)[0]+'/openings/italian.json'))['lines'];TOP=[l[0].split() for l in D]
# mine: one that is also a ready-made line, a short one that begins several of them, one of my own; and the Alapin, another opening
MINE=[dict(id='same',name='Igual',side='w',moves=TOP[0],created=1),dict(id='short',name='Corta',side='w',moves=TOP[0][:7],created=2),
      dict(id='own',name='Mía',side='w',moves='e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4'.split(),created=3),dict(id='alapin',name='Alapin',side='w',moves='e4 c5 c3 Nf6 e5 Nd5'.split(),created=4)]
with sync_playwright() as pw:
    b=pw.chromium.launch();er=[];kw=dict(pw.devices['Pixel 5']) if m!='pc' else dict(viewport=dict(width=1366,height=768))
    if m=='land':kw['viewport']=dict(width=851,height=393)
    c=b.new_context(**kw,service_workers='block');c.route(f'http://127.0.0.1:{port}/',door);c.route('https://**',lambda r:r.abort())
    c.add_init_script('if(!localStorage.getItem("ot.lang")){localStorage.setItem("ot.lang",%s);localStorage.setItem("ot.lines.v1",%s)}'%(json.dumps(lang),json.dumps(json.dumps(MINE))))
    p=c.new_page();p.set_default_timeout(30000);p.on('pageerror',lambda e:er.append(str(e)))
    def start():
        p.wait_for_function("window.APP_OK&&!document.querySelector('#boot')",timeout=90000);p.wait_for_timeout(1200);X(p,"()=>{const l=document.querySelector('#landing');if(l&&l.open)l.close()}")
    shot=lambda n:OUT and p.screenshot(path=f'{OUT}/own_{m}_{lang}_{n}.png')
    G="'w|'+family(lines.find(l=>l.id==='own'))"
    kept=lambda:X(p,"()=>JSON.stringify(JSON.parse(localStorage.getItem('ot.lines.v1')).map(l=>[l.id,l.moves,l.lb||0]).sort((a,b)=>a[0]<b[0]?-1:1))")
    p.goto(f'http://127.0.0.1:{port}/',wait_until='commit');start();was=kept()
    add=lambda:X(p,"async()=>{await lbLoad('italian');lbAdd('italian',lbPick(LB.d.get('italian')))}")
    B=p.locator('#trLbB');X(p,f"()=>openTree({G})");ok(not B.is_visible(),'only my lines: no button');X(p,"()=>closeTree()")
    add();N=X(p,"()=>lines.filter(l=>l.lb).length");ok(N in(29,30) and not X(p,"()=>lines.find(l=>l.id==='same').lb||0"),f'{N} lines added, the one I had is still mine')
    p.reload(wait_until='commit');start();X(p,f"()=>openTree({G})");p.wait_for_timeout(1000)
    ok(B.is_visible() and f'({N})' in B.inner_text(),'after opening the app again the button says how many: '+B.inner_text());shot('before')
    R=p.evaluate("()=>['#trLbB','#trMoreB','#trGapB','.tzoom'].map(q=>document.querySelector(q)).filter(e=>e&&!e.hidden).map(e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]})");V=p.locator('#trView').bounding_box()
    ok(all(x[0]>=V['x'] and x[1]>=V['y'] and x[2]<=V['x']+V['width']+1 and x[3]<=V['y']+V['height']+1 for x in R) and not any(a[0]<c[2] and c[0]<a[2] and a[1]<c[3] and c[1]<a[3] for i,a in enumerate(R) for c in R[i+1:]),'the buttons fit and do not touch: '+str(len(R)))
    B.click();p.wait_for_timeout(200);ok(X(p,"()=>lines.length")==N+4 and str(N) in B.inner_text() and '?' in B.inner_text(),'first tap asks: '+B.inner_text());shot('ask')
    ok(X(p,"()=>{const own=TR.all.filter(n=>n.ids.some(i=>['own','same'].includes(i))),red=[...document.querySelectorAll('#trG .tn.cut')].map(e=>+e.dataset.n);return red.length>0&&!own.some(n=>red.includes(n.id))}"),'in red only what goes')
    p.click('#trClr');p.wait_for_timeout(200);ok(X(p,"()=>lines.length")==N+4 and '?' not in B.inner_text() and p.locator('#trG .tn.cut').count()==0,'Cancel: nothing goes')
    B.click();B.click();p.wait_for_timeout(500);ok(kept()==was,'back to exactly my lines, as they were');ok(not B.is_visible() and not p.locator('#trMoreB').is_visible() and p.is_visible('#treeOv'),'no button and no dotted boxes left');shot('after')
    X(p,"()=>closeTree()");p.reload(wait_until='commit');start();ok(kept()==was,'the same after opening the app again')
    # cut short in the tree together with one of mine: it stays, as mine
    add();X(p,"()=>{const L=lines.filter(l=>l.lb)[3];L.moves=L.moves.slice(0,8);saveCache();window.__c=L.id}");X(p,f"()=>openTree({G})");p.wait_for_timeout(300);ok(f'({N-1})' in B.inner_text(),'a line cut short is not counted');B.click();B.click();p.wait_for_timeout(300)
    ok(X(p,"()=>lines.length===5&&!lines.find(l=>l.id===window.__c).lb"),'and stays as mine')
    # the whole tree, and a tree with nothing of mine
    X(p,"()=>closeTree()");add();X(p,"()=>openTree('w')");p.wait_for_timeout(300);B.click();B.click();p.wait_for_timeout(300);ok(X(p,"()=>lines.length")==5,'the full tree does it for every opening')
    X(p,"()=>{closeTree();lines=[];saveCache()}");add();X(p,"()=>openTree('w|'+family(lines[0]))");p.wait_for_timeout(300);B.click();B.click();p.wait_for_timeout(400);ok(not p.is_visible('#treeOv'),'nothing of mine: the tree closes')
    ok(not er,'no errors in the page: '+str(er[:3]));b.close()
print('FAILS',F)
