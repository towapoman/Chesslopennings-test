# The checkmate of the knight (mate-knight.js): normal and manga, tapped and dragged, the setting, skipping, the king stays down, nothing left behind.
# python t331knight.py <port> phone|pc [folder for shots] [times slower CPU]. Needs a graphics card.
import sys
from playwright.sync_api import sync_playwright
port,m=sys.argv[1],sys.argv[2];out=sys.argv[3] if len(sys.argv)>3 else None;slow=float(sys.argv[4]) if len(sys.argv)>4 else 1;F=0
def ok(v,t):
    global F;print(('ok   ' if v else 'FAIL ')+m+' '+t,flush=True);F+=not v
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chromium',args=['--enable-gpu','--use-angle=d3d11']);c=b.new_context(**({'viewport':{'width':1366,'height':768}} if m=='pc' else pw.devices['Pixel 5']),service_workers='block')
    c.add_init_script("localStorage.getItem('ot.lang')||localStorage.setItem('ot.lang','es')")
    p=c.new_page();p.set_default_timeout(120000);er=[];p.on('pageerror',lambda e:'Access is denied' in str(e) or er.append(str(e)));p.on('console',lambda x:x.type in('error','warning') and 'mate' in x.text and er.append(x.text))
    knight=lambda:p.evaluate('()=>MATE.knight.busy()')
    def ready(mode):p.wait_for_function('m=>{const k=window.MATE?.knight;return k&&k.info().snd===m&&(k.ok||k.info().slowPC)}',arg=mode)
    def at(q,el='#board'):
        r=p.locator(f'{el}>[data-s={q}]').bounding_box();return r['x']+r['width']/2,r['y']+r['height']/2
    def mv(u,el='#board',drag=False):
        a,z=at(u[:2],el),at(u[2:],el)
        if drag:p.mouse.move(*a);p.mouse.down();p.mouse.move((a[0]+z[0])/2,(a[1]+z[1])/2,steps=4);p.mouse.move(*z,steps=4);p.mouse.up()
        else:p.mouse.click(*a);p.wait_for_timeout(120);p.mouse.click(*z)
    def shot(k):out and p.screenshot(path=f'{out}/kn_{m}_{k}.png')
    def smooth(t):
        p.wait_for_function('()=>!MATE.busy()');s=p.evaluate('()=>window.__mateStat');ok(s and s.get('knight'),t+': it was the knight: '+str({k:s[k] for k in('cnt','slow','worst','js','Q','cut')} if s else s));return s
    p.goto(f'http://localhost:{port}/');p.wait_for_timeout(1500);p.evaluate("()=>{const l=document.querySelector('#landing');if(l.open)l.close()}");ready(0);print('     ',p.evaluate('()=>JSON.stringify(MATE.knight.info())'))
    if slow>1:c.new_cdp_session(p).send('Emulation.setCPUThrottlingRate',{'rate':slow})
    for u in['e2e4','c7c6','d2d4','d7d5','b1c3','d5e4','c3e4','b8d7','d1e2','g8f6']:mv(u);p.wait_for_timeout(260)
    ok(not knight(),'nothing without mate');mv('e4d6');p.wait_for_timeout(150);ok(knight(),'normal: starts');ok(p.evaluate("()=>getComputedStyle(document.querySelector('#board')).visibility")=='hidden','the real board waits');p.wait_for_timeout(1500);shot('normal');smooth('normal');p.wait_for_timeout(350);shot('end')
    ok(p.evaluate("()=>getComputedStyle(document.querySelector('#board')).visibility==='visible'&&document.querySelector('#mateKn').style.display==='none'&&document.querySelector('#mateKn').width===1&&!!document.querySelector('#board>[data-s=d6] .wN')&&document.querySelector('#board').classList.contains('km')"),'ends as the real board, the king down')
    p.keyboard.press('ArrowLeft');p.wait_for_timeout(350);mv('e4d6',drag=True);p.wait_for_timeout(150);ok(knight(),'dragged: starts');p.wait_for_timeout(300);shot('drag');p.mouse.click(20,200);p.wait_for_timeout(80);ok(not p.evaluate('()=>MATE.busy()'),'a tap skips it');p.keyboard.press('ArrowLeft');p.wait_for_timeout(300)
    # the setting
    p.click('#gear');p.click('#gTabs [data-g=b]');x=p.locator('#mateNF');x.scroll_into_view_if_needed();ok('Mate de caballo' in x.inner_text(),'setting: there');p.click('#mateN [data-v=manga]');shot('set');ok(p.evaluate("()=>localStorage.getItem('ot.mateN')")=='manga','manga is saved')
    p.locator('label:has(#mateOn)').click();ok(not x.is_visible(),'hidden with the animation off');p.locator('label:has(#mateOn)').click();ok(x.is_visible(),'and back');p.keyboard.press('Escape');ready(1)
    mv('e4d6');p.wait_for_timeout(150);ok(knight(),'manga: starts');p.wait_for_function("()=>[...document.querySelectorAll('body>div[aria-hidden]')].some(e=>e.textContent==='Se acabó…'&&e.style.display==='block')",timeout=8000);ok(True,'subtitle');shot('manga');s=smooth('manga');ok(s['mode']==1,'it was the manga one')
    ok(p.evaluate("()=>![...document.querySelectorAll('body>div[aria-hidden]')].some(e=>/Se acabó|JAQUE MATE!/.test(e.textContent)&&e.style.display!=='none')"),'no subtitle left');p.keyboard.press('ArrowLeft');p.wait_for_timeout(300)
    mv('e4d6');p.wait_for_timeout(500);p.keyboard.press('Escape');p.wait_for_timeout(80);ok(not p.evaluate('()=>MATE.busy()'),'a key skips it')
    # another piece set: made ready again
    p.evaluate("()=>localStorage.setItem('ot.mateN','normal')")
    # a game with the computer: VICTORY waits
    p.evaluate("()=>localStorage.setItem('ot.botG',JSON.stringify({k:'bot',id:'k1',lv:2,side:'w',san:['e4','c6','d4','d5','Nc3','dxe4','Nxe4','Nd7','Qe2','Ngf6'],t:Date.now()}))");p.goto('about:blank');p.goto(f'http://localhost:{port}/');p.wait_for_timeout(1500);p.evaluate("()=>{const l=document.querySelector('#landing');if(l.open)l.close()}");ready(0);p.wait_for_timeout(400)
    mv('e4d6','#onBoard');p.wait_for_timeout(800);ok(knight(),'computer: starts');ok(p.locator('.epic').count()==0,'VICTORY waits');smooth('computer');p.wait_for_timeout(700);ok(p.locator('.epic').count()==1,'then VICTORY')
    ok(not er,'no errors '+str(er));b.close()
print('FAILS',F);sys.exit(F>0)
