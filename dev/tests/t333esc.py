"""Esc = one step back, on every screen. python t333esc.py <port> [en|es]   Expect FAILS 0."""
import sys,json,time,base64
from playwright.sync_api import sync_playwright
port=sys.argv[1];lang=sys.argv[2] if len(sys.argv)>2 else 'en'
S='e4 e5 Nf3 Nc6 Bc4 Nd4 Nxe5 Qg5 Nxf7 Qxg2 Rf1 Qxe4+ Be2 Nf3#'.split()
G=dict(id='d:1',t=int(time.time()*1000),src='direct',w='Ana',b='Beto',col='w',res='0-1',why='Mate',tc='10+0',san=S,clk=[[600000-i*9000,600000-i*7000] for i in range(14)],t0=[600000,600000],inc=[0,0])
LN=[dict(id='a',name='Scandi',side='w',moves='e4 d5 exd5 Qxd5 Nc3 Qa5 d4'.split(),t=1)]
F=0
def ok(v,t):
    global F
    print(('ok   ' if v else 'FAIL ')+t,flush=True);F+=not v
gid='dly1'
def lichess(r):
    u=r.request.url
    if r.request.method=='POST':posts.append(u)
    if '/account/playing' in u:return r.fulfill(json={'nowPlaying':[dict(gameId=gid,color='white',speed='correspondence',isMyTurn=mine[0],fen='x',opponent=dict(username='Bob',rating=1480))]})
    if '/api/account' in u:return r.fulfill(json=dict(id='tester',username='tester'))
    if '/game/stream/' in u:return r.fulfill(content_type='application/x-ndjson',body=json.dumps(dict(type='gameFull',id=gid,rated=False,variant=dict(key='standard'),speed='correspondence',clock=None,daysPerTurn=3,white=dict(id='tester',name='tester',rating=1500),black=dict(id='bob',name='Bob',rating=1480),state=dict(type='gameState',moves='e2e4 e7e5' if mine[0] else 'e2e4',wtime=259200000,btime=259200000,winc=0,binc=0,status='started')))+'\n')
    if 'stream' in u or 'following' in u:return r.fulfill(content_type='application/x-ndjson',body='')
    return r.fulfill(json={'ok':True} if '/move/' in u else [])
posts=[];mine=[False]
with sync_playwright() as pw:
    b=pw.chromium.launch();er=[]
    def page(ls):
        c=b.new_context(viewport=dict(width=1366,height=768),service_workers='block')
        c.route('https://lichess.org/**',lichess);c.route('https://openings-premove.towapoman.workers.dev/**',lambda r:r.fulfill(json={'ok':True},headers={'Access-Control-Allow-Origin':'*'}))
        c.route('https://explorer.lichess.ovh/**',lambda r:r.fulfill(json=dict(moves=[],white=0,black=0,draws=0)))
        c.add_init_script('if(!localStorage.getItem("ot.lang"))for(const [k,v] of Object.entries(%s))localStorage.setItem(k,v)'%json.dumps({'ot.lang':lang,**ls}))
        p=c.new_page();p.set_default_timeout(7000);p.on('pageerror',lambda e:er.append(str(e)));p.goto(f'http://localhost:{port}/');p.wait_for_timeout(1500);return p
    vis=lambda p,q:p.evaluate('q=>[...document.querySelectorAll(q)].some(e=>e.getClientRects().length>0)',q)
    def esc(p,n=300):p.keyboard.press('Escape');p.wait_for_timeout(n)
    def sq(p,B,*a):
        for q in a:p.click(f'{B} [data-s="{q}"]');p.wait_for_timeout(200)
    # ---- daily game
    LI={'ot.liTok':'t','ot.liScope':'play'}
    def daily():
        p=page(LI);p.evaluate("document.querySelector('#bOnline').click()");p.click('#onSide [data-dly]');p.wait_for_timeout(900);return p
    p=daily();game=lambda:vis(p,'#onOv.inGame')
    p.click('#onAnS');sq(p,'#onBoard','e7','e5');ok(vis(p,'#onAnB'),'daily: analysing');esc(p);ok(game() and not vis(p,'#onAnB'),'analysis: Esc goes to the game')
    p.click('#onCdP');sq(p,'#onBoard','e7','e5','g1','f3');p.click('#onCdS');p.wait_for_timeout(300);p.click('#onAnB .cdR');p.wait_for_timeout(200);ok(vis(p,'#onCdB'),'a saved premove open');esc(p);ok(vis(p,'#onAnB .cdR') and not vis(p,'#onAnL'),'premove: Esc goes to the list');esc(p);ok(game() and not vis(p,'#onAnB'),'list: Esc goes to the game')
    p.click('#gear');p.wait_for_timeout(200);ok(vis(p,'#gearMenu'),'settings open');esc(p);ok(game() and not vis(p,'#gearMenu'),'settings: Esc closes only them')
    esc(p);ok(vis(p,'#onOv') and not game() and vis(p,'[data-dly]'),'game: Esc goes to Play');esc(p);ok(not vis(p,'#onOv'),'Play: Esc closes it')
    p.context.close();mine[0]=True;p=daily();sq(p,'#onBoard','g1','f3');ok(vis(p,'#onCfY'),'a move to confirm');esc(p);ok(game() and not vis(p,'#onCfY') and vis(p,'#onBoard [data-s=g1] .pc') and not any('/move/' in x for x in posts),'Esc cancels it, nothing sent')
    # inside Play
    esc(p);lob=p.inner_text('#onSide')
    for id in ['liB','botB','p2B']:
        p.click(f'#onSide #{id}, #onSide .{id}');p.wait_for_timeout(500);ch=p.inner_text('#onSide')!=lob;esc(p,500);ok(ch and vis(p,'#onOv') and vis(p,'[data-dly]') and vis(p,'#onSide #botB, #onSide .botB'),f'inside Play, {id}: Esc goes to Play')
    p.context.close()
    # ---- review
    p=page({'ot.games':json.dumps([G]),'ot.lines.v1':json.dumps(LN),'ot.pos.v1':json.dumps(dict(line=LN[0]['moves'],ply=4,orient='w'))})
    grv=lambda:p.evaluate("document.body.classList.contains('grv')")
    p.locator('#landing button',has_text='Perfil' if lang=='es' else 'Profile').click();p.wait_for_timeout(700)
    # photo
    p.set_input_files('#prFile',{'name':'a.png','mimeType':'image/png','buffer':open(__file__.rsplit('dev',1)[0]+'icon-192-k.png','rb').read()});p.wait_for_selector('#cropOv:not([hidden])');esc(p);ok(not vis(p,'#cropOv') and vis(p,'#prOv'),'photo: Esc closes only it')
    p.locator('#prOv [data-gi]').first.click();p.wait_for_timeout(500);ok(grv(),'review');p.wait_for_selector('#grvE:not([disabled])',timeout=90000)
    p.click('#grvE');p.wait_for_timeout(500);ok(p.evaluate("document.body.classList.contains('repOn')"),'going through the mistakes');esc(p);ok(grv() and not p.evaluate("document.body.classList.contains('repOn')"),'mistakes: Esc goes to the review')
    p.click('#grvO');p.wait_for_timeout(400);ok(not grv(),'open on board');esc(p);ok(grv(),'board: Esc goes to the review')
    p.click('#gear');p.wait_for_timeout(200);esc(p);ok(grv() and not vis(p,'#gearMenu'),'settings in the review: only they close')
    esc(p,600);ok(not grv() and vis(p,'#prOv'),'review: Esc goes to the profile');esc(p,500);ok(not vis(p,'#prOv'),'profile: closed')
    p.reload();p.wait_for_timeout(1500)
    # ---- drill
    p.click('#landBoard') if vis(p,'#landBoard') else None;p.wait_for_timeout(900);p.click('#bReset');p.wait_for_timeout(300)
    dr=lambda:p.evaluate("document.body.classList.contains('drilling')")
    p.click('#bDrill');p.wait_for_timeout(200);esc(p);ok(not vis(p,'#drillPop'),'drill list: Esc closes it')
    p.click('#bDrill');p.click('#dAll');p.wait_for_timeout(800);ok(dr(),'drilling');sq(p,'#board','e2','e4');p.wait_for_timeout(1000)
    p.click('#dAna');p.wait_for_timeout(300);ok(not dr() and vis(p,'#anaBar'),'Analyse');esc(p,600);ok(dr() and not vis(p,'#anaBar'),'analysis: Esc goes back to the drill')
    esc(p);ok(vis(p,'#dxOv') and dr(),'drill: Esc asks: '+p.inner_text('#dxT'));esc(p);ok(not vis(p,'#dxOv') and dr(),'question: Esc is No');esc(p);p.click('#dxYes');p.wait_for_timeout(300);ok(not dr(),'Yes stops')
    # ---- board vision
    p.evaluate("document.querySelector('#bPuzzles').click();document.querySelector('#learn').dispatchEvent(new Event('vision'))");p.wait_for_timeout(300);p.click('#viGo');sec=lambda:p.inner_text('#viSec')
    p.wait_for_timeout(300);esc(p);ok(vis(p,'#dxOv'),'vision, 3-2-1: Esc asks: '+p.inner_text('.dxCard').replace('\n',' '));p.wait_for_timeout(3500);ok(sec()=='0:30','waits');p.screenshot(path=sys.argv[3]) if len(sys.argv)>3 else None
    esc(p,4500);a=sec();ok(not vis(p,'#dxOv') and a<'0:30','No: goes on '+a);p.click('#viClose');p.wait_for_timeout(200);a=sec();ok(vis(p,'#dxOv'),'the arrow asks too');p.wait_for_timeout(2500);p.click('#dxNo');p.wait_for_timeout(100);z=sec();ok(int(a[2:])-int(z[2:])<=1,f'clock stopped meanwhile {a} {z}')
    p.go_back();p.wait_for_timeout(300);ok(vis(p,'#dxOv') and vis(p,'#viOv'),'browser Back asks too');p.click('#dxYes');p.wait_for_timeout(300);ok(vis(p,'#viOv') and vis(p,'#viGo'),'Yes: round stopped, still in Board vision');esc(p);ok(not vis(p,'#viOv') and vis(p,'#learn'),'no round: Esc goes to Learn')
    esc(p);ok(not vis(p,'#learn'),'Learn: Esc closes it')
    ok(not er,f'no errors {er}');print('FAILS',F);b.close()
