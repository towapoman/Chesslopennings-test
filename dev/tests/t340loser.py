# Whoever loses sees the checkmate animation too: a (faked) Lichess game where the rival gives mate. Not on time, resigned, uncovered mates, or with the setting off.
# python t340loser.py <port> phone|pc [folder for shots]. Needs a graphics card.
import sys,json
from playwright.sync_api import sync_playwright
port,m=sys.argv[1],sys.argv[2];out=sys.argv[3] if len(sys.argv)>3 else None;F=0
def ok(v,t):
    global F;print(('ok   ' if v else 'FAIL ')+m+' '+t,flush=True);F+=not v
FAKE="""(()=>{const o=window.fetch;window.fetch=(u,opt={})=>{u=String(u&&u.url||u);if(!u.startsWith('https://lichess.org'))return o(u,opt);const p=u.slice(19),C=JSON.parse(sessionStorage.CASE||'{}');
const J=j=>Promise.resolve(new Response(JSON.stringify(j))),open=(first,name)=>{const st=new ReadableStream({start(c){const e=new TextEncoder();const w=x=>{try{c.enqueue(e.encode(JSON.stringify(x)+'\\n'))}catch(_){}};first.forEach(w);window[name]={w};opt.signal&&opt.signal.addEventListener('abort',()=>{try{c.error(new DOMException('x','AbortError'))}catch(_){}});}});return Promise.resolve(new Response(st));};
if(p==='/api/account')return J({id:'me',username:'me'});if(p.startsWith('/api/account/playing'))return J({nowPlaying:[]});if(p==='/api/stream/event')return open([],'EV');
if(p.startsWith('/api/board/game/stream/'))return open([{type:'gameFull',id:'chal0001',speed:'rapid',initialFen:C.fen||'startpos',clock:{initial:600000,increment:5000},white:{id:'zoe',name:'Zoe'},black:{id:'me',name:'me'},state:{type:'gameState',moves:C.mv||'',status:'started',wtime:600000,btime:600000,winc:5000,binc:5000}}],'GM');
return J([]);};})();"""
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chromium',args=['--enable-gpu','--use-angle=d3d11'])
    er=[]
    def game(fen,mv,off=False):
        for x in b.contexts:x.close()
        c=b.new_context(**({'viewport':{'width':1366,'height':768}} if m=='pc' else pw.devices['Pixel 5']),service_workers='block')
        c.add_init_script("sessionStorage.CASE=%s;localStorage.setItem('ot.lang','es');localStorage.setItem('ot.liTok','tok1');localStorage.setItem('ot.liScope','play');%s"%(json.dumps(json.dumps({'fen':fen,'mv':mv})),"localStorage.setItem('ot.mate','0');" if off else ''));c.add_init_script(FAKE)
        c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(f'http://localhost:{port}/') else r.abort())
        p=c.new_page();p.on('pageerror',lambda e:'Access is denied' in str(e) or er.append(str(e)));p.set_default_timeout(30000);p.goto(f'http://localhost:{port}/');p.wait_for_timeout(2000)
        if not off:p.wait_for_function('()=>window.MATE&&MATE.rook&&MATE.rook.info().snd',timeout=150000)
        p.evaluate("()=>{document.querySelector('#landing')?.close?.();document.querySelector('#bOnline').click()}");p.wait_for_timeout(500);p.click('#liB');p.wait_for_function('()=>window.EV')
        p.evaluate("()=>EV.w({type:'gameStart',game:{gameId:'chal0001',color:'black',speed:'rapid'}})");p.wait_for_function("()=>window.GM&&document.querySelectorAll('#onBoard .pc').length>3");p.wait_for_timeout(700);return p
    def st(p,mv,status,win='white'):p.evaluate("a=>GM.w({type:'gameState',moves:a[0],status:a[1],winner:a[2],wtime:500000,btime:500000,winc:5000,binc:5000})",[mv,status,win])
    busy=lambda p:p.evaluate('()=>!!window.MATE&&MATE.busy()')
    R='6k1/5ppp/8/8/8/8/5PPP/R5K1 b - - 0 1'
    def none(p,t):
        z=False
        for _ in range(12):p.wait_for_timeout(100);z=z or busy(p)
        ok(not z,t)
    p=game(R,'g8h8');st(p,'g8h8 a1a8','mate');p.wait_for_timeout(500);ok(p.evaluate('()=>MATE.rook.busy()'),'the rival mates with the rook: its film');ok(p.locator('.epic').count()==0,'the result waits')
    if out:p.wait_for_timeout(600);p.screenshot(path=f'{out}/loser_{m}.png')
    p.wait_for_function('()=>!MATE.busy()',timeout=20000);print('     ',p.evaluate('()=>window.__mateStat'));p.wait_for_timeout(900);ok(p.locator('.epic').count()==1 and p.locator('#onBoard>[data-s=a8] .wR').count()==1,'then the result, on the real board')
    p=game(R,'g8h8');st(p,'g8h8 a1a8','started',None);p.wait_for_timeout(120);st(p,'g8h8 a1a8','mate');p.wait_for_timeout(500);ok(busy(p) and p.locator('.epic').count()==0,'the end told a moment after the move: the same');p.keyboard.press('Escape');p.wait_for_timeout(800);ok(not busy(p) and p.locator('.epic').count()==1,'a key skips it')
    p=game('startpos','e2e4 e7e5 f1c4 b8c6 d1h5 g8f6');st(p,'e2e4 e7e5 f1c4 b8c6 d1h5 g8f6 h5f7','mate');p.wait_for_timeout(400);ok(busy(p),'with the queen')
    p=game(R,'g8h8');st(p,'g8h8','outoftime');none(p,'lost on time: nothing')
    p=game(R,'g8h8');st(p,'g8h8 a1a7','resign');none(p,'resigned: nothing')
    p=game('R2B2k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1','g8h8');st(p,'g8h8 d8a5','mate');none(p,'uncovered: nothing')
    p=game(R,'g8h8',True);st(p,'g8h8 a1a8','mate');none(p,'setting off: nothing');ok(p.locator('.epic').count()==1,'and the result comes')
    ok(not er,'no errors '+str(er[:3]));b.close()
print('FAILS',F);sys.exit(F>0)
