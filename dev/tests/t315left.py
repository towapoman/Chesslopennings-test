# Friend games: the friend closes the app and does not come back. Before their first move the game is aborted, after it they lose by resignation.
# Back within the countdown: the game goes on. Back after it: they see the result. Two browsers, a fake Peer between them.
# python t315left.py <port> abort|resign|back [phone|pc] [folder for screenshots]   Expect FAILS 0.
import sys,re
from playwright.sync_api import sync_playwright
port=sys.argv[1];mode=sys.argv[2] if len(sys.argv)>2 else 'resign';dev=sys.argv[3] if len(sys.argv)>3 else 'phone';shots=sys.argv[4] if len(sys.argv)>4 else ''
F=0;errs=[]
def ok(v,m):
    global F
    print('ok  ' if v else 'FAIL',m,flush=True)
    if not v:F+=1
FAKE=r"""(()=>{const net={},P={};window.__in=m=>{if(m.k==='conn'){const p=P[m.to];if(!p)return;const c=mk(m.cid,m.from);p.f.connection&&p.f.connection.forEach(f=>f(c));setTimeout(()=>{c.open=true;c.e('open');__net({k:'ok',cid:m.cid});},10);}else{const c=net[m.cid];if(!c)return;if(m.k==='ok'){c.open=true;c.e('open');}else if(m.k==='d')c.e('data',JSON.parse(m.d));else if(m.k==='x'){c.open=false;c.e('close');}}};
const mk=(cid,peer)=>net[cid]={peer,open:false,f:{},on(n,f){(this.f[n]=this.f[n]||[]).push(f);},e(n,a){(this.f[n]||[]).forEach(f=>f(a));},send(d){__net({k:'d',cid,d:JSON.stringify(d)});},close(){if(this.open){this.open=false;__net({k:'x',cid});this.e('close');}}};
window.Peer=class{constructor(id){this.id=typeof id==='string'?id:'g'+Math.random();this.f={};P[this.id]=this;setTimeout(()=>(this.f.open||[]).forEach(f=>f(this.id)),20);}on(n,f){(this.f[n]=this.f[n]||[]).push(f);}connect(to){const cid=Math.random()+'';const c=mk(cid,to);__net({k:'conn',to,cid,from:this.id});return c;}destroy(){this.destroyed=true;delete P[this.id];}reconnect(){}};})();"""
GONE=12000 if mode=='back' else 3000
with sync_playwright() as pw:
    b=pw.chromium.launch();pages=[None,None];ctx=[];queue=[]
    def opn(i):
        p=ctx[i].new_page();p.set_default_timeout(10000);p.on('pageerror',lambda e:errs.append(str(i)+' '+str(e)));pages[i]=p;return p
    def pump():
        while queue:
            i,m=queue.pop(0);q=pages[1-i]
            if q and not q.is_closed():
                try:q.evaluate('m=>window.__in(m)',m)
                except Exception:pass
    for i,(name,o) in enumerate([('Ana',pw.devices['Pixel 5'] if dev=='phone' else {'viewport':{'width':1366,'height':768}}),('Beto',{'viewport':{'width':1366,'height':768}})]):
        c=b.new_context(**o,service_workers='block');c.route('**/lib/peerjs.min.js',lambda r:r.fulfill(content_type='text/javascript',body='window.Peer||0'))
        c.route('https://lichess.org/**',lambda r:r.fulfill(json={}));c.route('https://explorer.lichess.ovh/**',lambda r:r.fulfill(json={'moves':[]}))
        c.add_init_script("window.__P2GONE=%d;if(!localStorage.getItem('ot.prof')){localStorage.setItem('ot.lang','es');localStorage.setItem('ot.prof',JSON.stringify({name:'%s',t:1}));localStorage.setItem('ot.onCol','white');localStorage.setItem('ot.cfmL','0');}"%(GONE,name))
        c.expose_binding('__net',lambda src,m,i=i:queue.append((i,m)) if src['page']==pages[i] else None);c.add_init_script(FAKE);ctx.append(c);opn(i)
    def wait(ms):
        end=ms
        while end>0:
            pump();
            for p in pages:
                if p and not p.is_closed():p.wait_for_timeout(25);break
            end-=40
    def till(p,js,ms=12000):
        n=0
        while n<ms:
            pump()
            try:
                if p.evaluate(js):return True
            except Exception:pass
            p.wait_for_timeout(60);n+=80
        return False
    A,B=pages
    A.goto(f'http://localhost:{port}/');wait(1500)
    A.evaluate("()=>{const l=document.querySelector('#landing');if(l&&l.open)document.querySelector('#landBoard').click();}")
    A.evaluate("()=>[...document.querySelectorAll('#appNav button')].find(x=>/Jugar/.test(x.textContent)).click()");wait(500)
    A.click('#p2B');A.click('#p2New');till(A,"()=>/^[A-Z0-9]{6}$/.test((document.querySelector('.p2Code')||{}).textContent||'')")
    code=A.text_content('.p2Code');B.goto(f'http://localhost:{port}/?p={code}')
    ok(till(B,"()=>!!document.querySelector('#onAbort')",15000) and till(A,"()=>!!document.querySelector('#onAbort')"),'game started '+code)
    def mv(p,f,t,fl):
        for s in (f,t):
            x,y=p.evaluate("([s,fl])=>{const e=document.querySelector('#onBoard').getBoundingClientRect(),w=e.width/8;let c='abcdefgh'.indexOf(s[0]),r=8-+s[1];if(fl){c=7-c;r=7-r;}return [e.x+(c+.5)*w,e.y+(r+.5)*w];}",[s,fl]);p.mouse.click(x,y);wait(150)
        wait(500)
    msg=lambda p:p.evaluate("()=>(document.querySelector('#onMsg')||{}).textContent||''")
    st=lambda p:p.evaluate("()=>{const g=JSON.parse(localStorage.getItem('ot.p2g')||'null');return g?g.S.status+':'+g.S.moves.length:'none';}")
    mv(A,'e2','e4',False)
    if mode!='abort':mv(B,'e7','e5',True)
    ok(st(A)==('started:1' if mode=='abort' else 'started:2'),'moves played '+st(A))
    B.close();pages[1]=None   # the friend's app is closed
    ok(till(A,"()=>/Si no vuelve en \\d+ s/.test((document.querySelector('#onMsg')||{}).textContent||'')",12000),'countdown shown: '+msg(A))
    if shots:A.screenshot(path=f'{shots}/left_count_{mode}_{dev}.png')
    if mode=='back':
        B=opn(1);B.goto(f'http://localhost:{port}/');ok(till(B,"()=>!!document.querySelector('#onRes2')",15000),'friend back in the game');wait(3000)
        ok(not re.search('Si no vuelve',msg(A)),'countdown gone: "'+msg(A)+'"');wait(GONE)
        ok(A.evaluate("()=>!!document.querySelector('#onRes2')"),'game still running on A');mv(A,'g1','f3',False);wait(800)
        ok(st(B)=='started:3','moves still go through '+st(B))
    else:
        till(A,"()=>!!document.querySelector('#onLobby')",GONE+9000);m=msg(A);body=A.evaluate('()=>document.body.innerText')
        if mode=='abort':ok(re.search('partida anulada',m,re.I),'aborted message: '+m);ok('Partida anulada' in body,'result line says aborted')
        else:ok('abandonó' in m,'resigned message: '+m);ok('Has ganado' in body,'A won')
        if shots:A.screenshot(path=f'{shots}/left_end_{mode}_{dev}.png')
        g=A.evaluate("()=>JSON.parse(localStorage.getItem('ot.games')||'[]')[0]")
        ok(g and (g['res']=='*' if mode=='abort' else g['res']=='1-0'),'saved '+str(g and (g['res'],g.get('why'))))
        B=opn(1);B.goto(f'http://localhost:{port}/')   # the friend opens the app again
        till(B,"()=>/Has perdido|Partida anulada/.test(document.body.innerText)",15000);rb=B.evaluate('()=>document.body.innerText')
        ok(('Partida anulada' in rb) if mode=='abort' else ('Has perdido' in rb),'friend sees the result when back')
        ok(not B.query_selector('#onRes2'),'friend: game over')
        if shots:B.screenshot(path=f'{shots}/left_back_{mode}.png')
    ok(not errs,'no errors '+str(errs))
    print('FAILS',F);b.close()
