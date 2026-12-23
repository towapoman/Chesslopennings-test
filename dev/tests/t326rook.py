# The rook's checkmate film (mate-rook.js): starts in the real app, ends as the real board, can be skipped, leaves the other mates to the leap, and runs smooth.
# python t326rook.py <port> phone|pc [folder for shots] [times slower CPU]. Needs a graphics card.
import sys
from playwright.sync_api import sync_playwright
port,m=sys.argv[1],sys.argv[2];out=sys.argv[3] if len(sys.argv)>3 and sys.argv[3]!='-' else None;slow=float(sys.argv[4]) if len(sys.argv)>4 else 1;F=0
def ok(v,t):
    global F;print(('ok   ' if v else 'FAIL ')+m+' '+t,flush=True);F+=not v
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chromium',args=['--enable-gpu','--use-angle=d3d11','--autoplay-policy=no-user-gesture-required']);c=b.new_context(**({'viewport':{'width':1366,'height':768},'device_scale_factor':2} if m=='pc' else pw.devices['Pixel 5']),service_workers='block')
    c.add_init_script("if(!localStorage.getItem('ot.lang'))localStorage.setItem('ot.lang','es');window.__lt=[];new PerformanceObserver(l=>l.getEntries().forEach(e=>__lt.push(Math.round(e.duration)))).observe({entryTypes:['longtask']});")
    p=c.new_page();er=[];p.on('pageerror',lambda e:'Access is denied' in str(e) or er.append(str(e)));p.on('console',lambda x:x.type in('error','warning') and ('mate' in x.text or 'WebGL' in x.text) and er.append(x.text[:300]));p.set_default_timeout(30000)
    if slow>1:c.new_cdp_session(p).send('Emulation.setCPUThrottlingRate',{'rate':slow})
    busy=lambda:p.evaluate('()=>MATE.busy()');rook=lambda:p.evaluate('()=>MATE.rook.busy()')
    def shot(k):out and p.screenshot(path=f'{out}/{m}_{k}.png')
    def puz(fen,mv):
        c.unroute('**/puzzles/*/*.gz');c.route('**/puzzles/*/*.gz',lambda r:r.fulfill(body='\n'.join(f'{chr(65+i%26)}{i}{len(fen)}|{fen}|{mv}|{400+i*20}||' for i in range(140))))
        p.goto('about:blank');p.goto(f'http://localhost:{port}/');p.wait_for_timeout(1500);p.evaluate("()=>{const l=document.querySelector('#landing');if(l.open)l.close()}")
        p.wait_for_function('()=>window.MATE&&MATE.rook&&MATE.rook.info().snd',timeout=150000)
        p.evaluate("()=>[...document.querySelectorAll('#appNav button')].find(x=>/Aprender/.test(x.textContent)).click()");p.wait_for_timeout(400);p.get_by_text('Práctica libre').locator('visible=true').first.click();p.wait_for_timeout(500);p.get_by_text('Empezar práctica').click()
        u=mv.split()[0];p.wait_for_function("q=>document.querySelector('#pzBoard>[data-s='+q+'] .pc')",arg=u[2:]);p.wait_for_timeout(900)
    def at(q):r=p.locator(f'#pzBoard>[data-s={q}]').bounding_box();return r['x']+r['width']/2,r['y']+r['height']/2
    def go(u,drag=False):
        a,z=at(u[:2]),at(u[2:])
        if drag:p.mouse.move(*a);p.mouse.down();p.mouse.move((a[0]+z[0])/2,(a[1]+z[1])/2,steps=4);p.mouse.move(*z,steps=4);p.mouse.up()
        else:p.mouse.click(*a);p.wait_for_timeout(120);p.mouse.click(*z)
    def film(k):
        for i in range(9):p.wait_for_timeout(480);shot(f'{k}{i}')
    def done(t):
        p.wait_for_function('()=>!MATE.busy()',timeout=20000);s=p.evaluate('()=>window.__mateStat');print('     ',t,s);p.wait_for_timeout(400);return s
    B='6k1/5ppp/8/8/8/8/5PPP/R5K1 b - -';mid='r4rk1/1b2q1pp/p1n1p3/1p2P3/3P4/1P3N2/1P3PPP/2R3K1 b - -'
    puz(B,'g8h8 a1a8');print('     ',p.evaluate('()=>JSON.stringify(MATE.rook.info())'),'blocked for',p.evaluate('()=>JSON.stringify(__lt.filter(x=>x>90))'))
    p.evaluate('()=>{window.__mateStat=null}');go('a1a8');p.wait_for_timeout(450);ok(rook(),'starts');s=done('clicked') # nothing photographed: the true speed
    ok(s and s.get('rook') and s['slow']<=s['cnt']*(.03 if slow==1 else .15),'smooth')
    ok(p.evaluate("()=>getComputedStyle(document.querySelector('#pzBoard')).visibility==='visible'&&getComputedStyle(document.querySelector('#mateRk')).display==='none'&&!!document.querySelector('#pzBoard>[data-s=a8] .wR')&&document.querySelector('#mateRk').width===1"),'ends as the real board, memory given back');ok('\u2713' in p.inner_text('#pzMsg'),'puzzle solved');shot('end')
    puz(B,'g8h8 a1a8');go('a1a8',True);p.wait_for_timeout(300);ok(rook(),'dragged: starts');film('drag');done('dragged')
    puz(B,'g8h8 a1a8');go('a1a8');p.wait_for_timeout(1500);p.mouse.click(30,300);p.wait_for_timeout(80);ok(not busy(),'a tap skips it');ok(p.evaluate("()=>getComputedStyle(document.querySelector('#pzBoard')).visibility")=='visible','the board is back')
    puz(B,'g8h8 a1a8');go('a1a8');p.wait_for_timeout(700);p.keyboard.press('Escape');p.wait_for_timeout(80);ok(not busy() and p.locator('#pzOv').is_visible(),'Esc skips it, still in the puzzle')
    # takes a piece, black to mate (board turned round)
    puz('r5k1/5ppp/8/8/8/8/q4PPP/R2R2K1 w - -','g1h1 a2a1');ok(p.locator('#pzBoard>div').first.get_attribute('data-s')=='h1','black: board turned')
    puz('3r2k1/5ppp/8/8/8/8/5PPP/3N2K1 w - -','g1h1 d8d1');go('d8d1');p.wait_for_timeout(300);ok(rook(),'black takes: starts');film('take');done('black takes')
    # up the board, and the mates that are not its own
    puz('6k1/R5pp/8/8/8/8/8/K5R1 b - -','g8h8 a7a8');go('a7a8');p.wait_for_timeout(300);ok(rook(),'short move: starts');film('short');done('short')
    puz('6k1/P4ppp/8/8/8/8/5PPP/6K1 b - -','g8h8 a7a8r');go('a7a8');p.locator('.pPick .wR').click();p.wait_for_timeout(500);ok(busy() and not rook(),'a pawn that becomes a rook: the leap');p.keyboard.press('Escape')
    puz('R2B2k1/5ppp/8/8/8/8/5PPP/6K1 b - -','g8h8 d8a5');go('d8a5')
    for i in range(8):p.wait_for_timeout(100);i==7 or not busy() or ok(False,'uncovered mate: an animation started')
    ok('\u2713' in p.inner_text('#pzMsg') and not busy(),'the piece that moves only uncovers the check: the usual mate')
    ok(not er,'no errors '+str(er[:3]));b.close()
print('FAILS',F);sys.exit(F>0)
