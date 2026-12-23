"""The piece to promote to: a column on the promotion square (as chess.com), on the board and in the tree. python t335promo.py <port> [dir for pictures]   Expect FAILS 0."""
import json,sys
from playwright.sync_api import sync_playwright
port=sys.argv[1];D=sys.argv[2] if len(sys.argv)>2 else None;F=0
def ok(v,t):
    global F
    print(('ok   ' if v else 'FAIL ')+t,flush=True);F+=not v
PR='h4 g5 hxg5 h6 gxh6 Nc6 h7 a6'.split();BL='a4 b5 h3 bxa4 h4 a3 h5 axb2 h6'.split()
# every piece shows (the one under the mouse too), the first is on the square, all inside the board
JS="""([box,bd,q])=>{const B=[...document.querySelectorAll(box+' button')],R=e=>e.getBoundingClientRect(),a=R(B[0]),s=R(document.querySelector(`${bd} [data-s=${q}]`)),b=R(document.querySelector(bd));
return {n:B.map(e=>e.dataset.p||'x').join(''),img:B.slice(0,4).every(e=>getComputedStyle(e.firstElementChild).backgroundImage!=='none'),on:Math.abs(a.x-s.x)<1.5&&Math.abs(a.y-s.y)<1.5,w:a.width,sw:s.width,inn:B.every(e=>{const r=R(e);return r.x>=b.x-1&&r.right<=b.right+1&&r.y>=b.y-1&&r.bottom<=b.bottom+1;})}}"""
with sync_playwright() as pw:
    b=pw.chromium.launch();er=[]
    for m,k in [('pc',dict(viewport=dict(width=1366,height=768))),('phone',pw.devices['Pixel 5'])]:
        for n,l,o,mv in [('white',PR,'w','h7 g8'),('black',BL,'b','b2 a1'),('turned',PR,'b','h7 g8')]:
            c=b.new_context(**k,service_workers='block')
            c.add_init_script('if(!localStorage.getItem("ot.lang"))for(const [k,v] of Object.entries(%s))localStorage.setItem(k,v)'%json.dumps({'ot.lang':'es','ot.lines.v1':json.dumps([dict(id='a',name='X',side='w',moves=PR,t=1)]),'ot.pos.v1':json.dumps(dict(line=l,ply=len(l),orient=o))}))
            p=c.new_page();p.set_default_timeout(8000);p.on('pageerror',lambda e:er.append(str(e)));p.goto(f'http://localhost:{port}/',timeout=40000);p.wait_for_timeout(1500);p.click('#landBoard');p.wait_for_timeout(900)
            last=lambda:p.evaluate("JSON.parse(localStorage.getItem('ot.pos.v1')).line.at(-1)");a,z=mv.split()
            def move():
                for q in (a,z):p.click(f'#board [data-s={q}]');p.wait_for_timeout(200)
            move();r=p.evaluate(JS,['#promo','#board',z]);ok(r['n']=='qnrbx' and r['img'] and r['on'] and r['inn'],f'{m} {n}: column {r}')
            if D:p.screenshot(path=f'{D}/promo_{m}_{n}.png')
            p.click('#promo .no');ok(not p.is_visible('#promo') and last()==l[-1],'X cancels')
            move();p.mouse.click(*[p.locator('#board [data-s=d4]').bounding_box()[x]+9 for x in 'xy']);ok(not p.is_visible('#promo') and last()==l[-1],'a tap outside cancels')
            move();p.click('#promo [data-p=n]');p.wait_for_timeout(400);ok(last().endswith('=N'),'knight: '+last())
            if n=='white':
                p.evaluate("()=>{tpOpen();document.querySelector('#tpOv .tpC').click()}");p.wait_for_timeout(900);x=p.locator('#trG .tn rect').first.bounding_box();p.mouse.click(x['x']+x['width']/2,x['y']+x['height']*.85);p.wait_for_timeout(600)
                for q in (a,z):
                    x=p.locator(f'#trBoard [data-s={q}]').bounding_box();p.mouse.click(x['x']+x['width']/2,x['y']+x['height']/2);p.wait_for_timeout(300)
                r=p.evaluate(JS,['#trBoard .pPick','#trBoard',z]);ok(r['n']=='qnrbx' and r['img'] and r['inn'] and r['w']>=33,f'{m} tree: {r}')
                if D:p.screenshot(path=f'{D}/promo_{m}_tree.png')
                p.keyboard.press('Escape');ok(p.locator('.pPick').count()==0 and p.is_visible('#treeOv'),'tree: Esc closes only it')
            c.close()
    ok(not er,f'no errors {er}');print('FAILS',F);b.close()
