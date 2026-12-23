"""What lies on top closes alone, with Esc and with the phone's Back: settings, promotion, Drill menu, Games, analysis of a drill.
python t334topback.py <port> pc|phone   (both do Esc and Back)   Expect FAILS 0."""
import sys,json
from playwright.sync_api import sync_playwright
port=sys.argv[1];m=sys.argv[2] if len(sys.argv)>2 else 'phone'
PR='h4 g5 hxg5 h6 gxh6 Nc6 h7 a6'.split();UCI='h2h4 g7g5 h4g5 h7h6 g5h6 b8c6 h6h7 a7a6'
LN=[dict(id='a',name='Scandi',side='w',moves='e4 d5 exd5 Qxd5 Nc3 Qa5 d4'.split(),t=1)]
F=0
def ok(v,t):
    global F
    print(('ok   ' if v else 'FAIL ')+t,flush=True);F+=not v
def lichess(r):
    u=r.request.url
    if '/account/playing' in u:return r.fulfill(json={'nowPlaying':[dict(gameId='dly1',color='white',speed='correspondence',isMyTurn=True,fen='x',opponent=dict(username='Bob',rating=1480))]})
    if '/api/account' in u:return r.fulfill(json=dict(id='tester',username='tester'))
    if '/game/stream/' in u:return r.fulfill(content_type='application/x-ndjson',body=json.dumps(dict(type='gameFull',id='dly1',rated=False,variant=dict(key='standard'),speed='correspondence',clock=None,daysPerTurn=3,white=dict(id='tester',name='tester',rating=1500),black=dict(id='bob',name='Bob',rating=1480),state=dict(type='gameState',moves=UCI,wtime=259200000,btime=259200000,winc=0,binc=0,status='started')))+'\n')
    if 'stream' in u or 'following' in u:return r.fulfill(content_type='application/x-ndjson',body='')
    return r.fulfill(json=[])
with sync_playwright() as pw:
    b=pw.chromium.launch();er=[]
    for how in ['Esc','Back']:
        def page(ls):
            c=b.new_context(**(dict(viewport=dict(width=1366,height=768)) if m=='pc' else pw.devices['Pixel 5']),service_workers='block')
            c.route('https://lichess.org/**',lichess);c.route('https://openings-premove.towapoman.workers.dev/**',lambda r:r.fulfill(json={'ok':True}));c.route('https://explorer.lichess.ovh/**',lambda r:r.fulfill(json=dict(moves=[],white=0,black=0,draws=0)))
            c.add_init_script('if(!localStorage.getItem("ot.lang"))for(const [k,v] of Object.entries(%s))localStorage.setItem(k,v)'%json.dumps({'ot.lang':'en',**ls}))
            p=c.new_page();p.set_default_timeout(7000);p.on('pageerror',lambda e:er.append(str(e)));p.goto(f'http://localhost:{port}/');p.wait_for_timeout(1500);p.click('#landBoard');p.wait_for_timeout(1000);return p
        vis=lambda q:p.evaluate('q=>[...document.querySelectorAll(q)].some(e=>e.getClientRects().length>0)',q)
        menu=lambda:p.evaluate("document.querySelector('#landing').open")
        def go():
            if how=='Esc':p.keyboard.press('Escape')
            else:p.evaluate('history.back()')
            p.wait_for_timeout(600)
        p=page({'ot.lines.v1':json.dumps(LN),'ot.pos.v1':json.dumps(dict(line=PR,ply=8,orient='w'))})
        p.click('#gear');p.wait_for_timeout(200);a=vis('#gearMenu');go();ok(a and not vis('#gearMenu') and not menu(),how+': settings on the board')
        for q in ['h7','g8']:p.click(f'#board [data-s="{q}"]');p.wait_for_timeout(200)
        a=vis('#promo');go();ok(a and not vis('#promo') and not menu() and vis('#board [data-s=h7] .pc'),how+': promotion on the board, the pawn stays')
        for q in ['h7','g8']:p.click(f'#board [data-s="{q}"]');p.wait_for_timeout(200)
        ok(vis('#promo'),how+': and it can be moved again');go()
        p.evaluate("document.querySelector('#gmOv').hidden=false");go();ok(not vis('#gmOv') and not menu(),how+': Games')
        p.click('#bReset');p.wait_for_timeout(300);p.click('#bDrill');p.wait_for_timeout(200);a=vis('#drillPop');go();ok(a and not vis('#drillPop') and not menu(),how+': Drill menu')
        p.click('#bDrill');p.click('#dAll');p.wait_for_timeout(700);p.click('#dAna');p.wait_for_timeout(300);a=vis('#anaBar');go();ok(a and not menu() and p.evaluate("document.body.classList.contains('drilling')"),how+': analysis of a drill, back in the drill')
        go();ok(vis('#dxOv'),how+': the drill asks');go();ok(not vis('#dxOv') and not menu(),how+': the question, No');go();p.click('#dxYes');p.wait_for_timeout(300)
        if how=='Back':go();p.wait_for_timeout(800);ok(menu(),'Back: with nothing open, the menu')
        p.context.close();p=page({'ot.liTok':'t','ot.liScope':'play'});p.evaluate("document.querySelector('#bOnline').click()");p.click('#onSide [data-dly]');p.wait_for_timeout(900);game=lambda:vis('#onOv.inGame')
        p.click('#gear');p.wait_for_timeout(200);a=vis('#gearMenu');go();ok(a and not vis('#gearMenu') and game(),how+': settings in a daily game')
        for q in ['h7','g8']:p.click(f'#onBoard [data-s="{q}"]');p.wait_for_timeout(200)
        a=vis('.pPick');go();ok(a and not vis('.pPick') and game() and not vis('#onCfY'),how+': promotion in a daily game, nothing played')
        go();ok(vis('#onOv') and not game(),how+': then the game goes to Play');p.context.close()
    ok(not er,f'no errors {er}');print('FAILS',F);b.close()
