# (run with the system's animations off: only the app's setting counts)
# With the "Blind" set a piece is seen while it slides, then it is gone; not with animations off. python t323blindslide.py <port> phone|pc
import sys
from playwright.sync_api import sync_playwright
port,m=sys.argv[1],sys.argv[2];out=sys.argv[3] if len(sys.argv)>3 else None;F=0
def ok(v,t):
    global F;print(('ok   ' if v else 'FAIL ')+m+' '+t);F+=not v
with sync_playwright() as pw:
    b=pw.chromium.launch();c=b.new_context(**({'viewport':{'width':1366,'height':768}} if m=='pc' else pw.devices['Pixel 5']),service_workers='block',reduced_motion='reduce')
    c.add_init_script("if(!localStorage.getItem('ot.pieces'))localStorage.setItem('ot.pieces','blind')")
    # every slide: which piece, for how long it lasts, and if it is seen; slowed down so a picture can be taken
    c.add_init_script("""window.SL=[];const A=Element.prototype.animate;Element.prototype.animate=function(k,o){const a=A.call(this,k,o);if(!window.RAW&&this.classList.contains('pc')){const e=this;
      setTimeout(()=>SL.push([e.className.match(/[wb][PNBRQK]/)[0],o.duration,getComputedStyle(e).backgroundImage!=='none']));if(window.SLOW)a.playbackRate=SLOW;}return a}""")
    p=c.new_page();er=[];p.on('pageerror',lambda e:er.append(str(e)));p.set_default_timeout(30000)
    p.goto(f'http://localhost:{port}/');p.wait_for_timeout(1500);p.evaluate("()=>{const l=document.querySelector('#landing');if(l.open)l.close()}");p.wait_for_timeout(400)
    vis=lambda:p.evaluate("()=>[...document.querySelectorAll('#board .pc')].filter(e=>getComputedStyle(e).backgroundImage!=='none').length")
    def xy(q):r=p.locator(f'#board [data-s={q}]').bounding_box();return r['x']+r['width']/2,r['y']+r['height']/2
    def tap(a,z):p.evaluate('SL.length=0');p.mouse.click(*xy(a));p.wait_for_timeout(200);p.mouse.click(*xy(z))
    def drag(a,z):p.evaluate('SL.length=0');p.mouse.move(*xy(a));p.mouse.down();p.mouse.move(*xy(z),steps=5);p.mouse.up()
    got=lambda:(p.wait_for_timeout(700),p.evaluate('SL'))[1]
    ok(vis()==0,'none seen at first')
    p.evaluate('window.SLOW=.1');tap('e2','e4');p.wait_for_timeout(250);ok(vis()==1,'only the moving piece is seen on its way')
    if out:p.screenshot(path=f'{out}/{m}_slide.png')
    p.wait_for_timeout(3000);p.evaluate('window.SLOW=0');ok(vis()==0 and p.evaluate('SL')==[['wP',260,True]],'and gone when it arrives '+str(p.evaluate('SL')))
    # drawn again halfway (a tap on a piece draws the board): the piece goes on, it does not vanish
    p.keyboard.press('ArrowLeft');got()
    x=p.evaluate("""async()=>{window.RAW=1;const el=document.querySelector('#board'),pc=()=>el.querySelector('[data-s=e4] .pc'),seen=()=>!!pc()&&getComputedStyle(pc()).backgroundImage!=='none';
      document.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));await new Promise(r=>setTimeout(r,60));const e0=pc(),a=seen(),q=el.querySelector('[data-s=g8]'),z=q.getBoundingClientRect(),o={bubbles:true,button:0,pointerId:1,isPrimary:true,clientX:z.x+z.width/2,clientY:z.y+z.height/2};
      q.dispatchEvent(new PointerEvent('pointerdown',o));const b=seen(),fresh=pc()!==e0;el.dispatchEvent(new PointerEvent('pointerup',o));await new Promise(r=>setTimeout(r,500));window.RAW=0;return [a,fresh,b,seen()]}""")
    ok(x==[True,True,True,False],'drawn again halfway: it goes on '+str(x));p.mouse.click(*xy('g8'));p.wait_for_timeout(300)
    drag('e7','e5');ok(got()==[['bP',260,True]] and vis()==0,'a dragged move too')
    tap('g1','f3');got();tap('b8','c6');got();tap('f1','c4');got();tap('g8','f6');got()
    tap('e1','g1');g=got();ok(sorted(x[0] for x in g)==['wK','wR'] and all(x[2] for x in g) and vis()==0,'castling: king and rook '+str(g))
    p.evaluate('SL.length=0');p.keyboard.press('ArrowLeft');ok(len(got())==2 and vis()==0,'going back slides too')
    p.evaluate('SL.length=0');p.keyboard.press('ArrowRight');g=got();ok(len(g)==2 and all(x[2] for x in g) and vis()==0,'going forward again too '+str(g))
    for k,w in (('ArrowLeft',2),('ArrowLeft',1),('ArrowLeft',1),('ArrowRight',1),('ArrowRight',1)):p.evaluate('SL.length=0');p.keyboard.press(k);g=got();ok(len(g)==w and all(x[2] for x in g) and vis()==0,k+' '+str(g))
    p.evaluate("()=>document.querySelector('#animOn').click()");p.evaluate('SL.length=0');p.keyboard.press('ArrowRight');ok(got()==[] and vis()==0,'animations off: nothing seen')
    p.evaluate("()=>{document.querySelector('#animOn').click();document.querySelector('#pcs [data-p=cburnett]').click()}");n=p.locator('#board .pc').count()
    tap('f8','c5');ok(got()==[['bB',170,True]] and vis()==n,'Classic: as before');drag('d2','d3');ok(got()==[],'Classic: a dragged move does not slide')
    # a promotion, forwards and backwards
    p.evaluate("()=>document.querySelector('#pcs [data-p=blind]').click()");p.keyboard.press('Home');p.wait_for_timeout(700)
    for a,z in [x.split() for x in ('h2 h4','g7 g5','h4 g5','h7 h6','g5 h6','g8 f6','h6 h7','h8 g8','h7 g8')]:tap(a,z);p.wait_for_timeout(500)
    p.click('#promo button >> nth=0');p.wait_for_timeout(700)
    def key(k):p.evaluate('SL.length=0');p.keyboard.press(k);return got()
    bk=[key('ArrowLeft') for _ in range(8)];fw=[key('ArrowRight') for _ in range(8)]
    ok(all(len(x)==1 and x[0][2] for x in fw) and fw[7][0][0]=='wQ','a line with captures forwards, the promotion too '+str(fw));ok(all(len(x)==1 and x[0][2] for x in bk) and bk[0][0][0]=='wP','and backwards '+str(bk));ok(vis()==0,'nothing seen after')
    # the small board of the tree
    p.keyboard.press('End');p.wait_for_timeout(500);p.evaluate("()=>document.querySelector('#bFind').click()");p.wait_for_timeout(2000)
    tv=lambda:p.evaluate("()=>[...document.querySelectorAll('#trBoard .pc')].filter(e=>getComputedStyle(e).backgroundImage!=='none').length")
    def tb(q):p.evaluate('SL.length=0');p.click(q);return got()
    one=lambda g:len(g)==1 and g[0][2] and tv()==0
    ok(tv()==0 and p.locator('#trBoard .pc').count()>20,'tree: none seen');g=tb('#trPrv');ok(one(g),'tree: back '+str(g))
    if p.locator('#trNxt').is_enabled():g=tb('#trNxt');ok(one(g),'tree: forward '+str(g))
    else:ok(False,'tree: forward is off')
    tb('#trPrv');p.evaluate('window.SLOW=.1');p.click('#trNxt');p.wait_for_timeout(300);ok(tv()==1,'tree: seen on its way')
    if out:p.screenshot(path=f'{out}/{m}_tree.png')
    p.wait_for_timeout(3000);p.evaluate('window.SLOW=0')
    p.click('#trBoard [data-s=a7]');p.wait_for_timeout(500);g=tb('#trBoard [data-s=a6]');ok(one(g) and g[0][0]=='bP','tree: a move played there '+str(g))
    ok(p.locator('.mvg').count()==0,'nothing left marked');ok(not er,'no errors '+str(er));b.close()
print('FAILS',F);sys.exit(F>0)
