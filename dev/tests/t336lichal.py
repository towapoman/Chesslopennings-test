# Play through Lichess: friends (people you follow there) shown, chosen and challenged from the app. Lichess is faked.
# python t336lichal.py <port> phone|pc|pcS|land [en|es] [shots dir]
from playwright.sync_api import sync_playwright
from urllib.parse import parse_qs
import json, sys
PORT = sys.argv[1]; MODE = sys.argv[2] if len(sys.argv) > 2 else "phone"; LANG = sys.argv[3] if len(sys.argv) > 3 else "en"; OUT = sys.argv[4] if len(sys.argv) > 4 else ""
B = f"http://127.0.0.1:{PORT}/"
VP = {"phone": (393, 800), "pc": (1366, 768), "pcS": (1366, 650), "land": (860, 412)}[MODE]
T = lambda e, s: s if LANG == "es" else e
PEOPLE = ["Zoe", "Anna", "bob_the_long_name_123", "Carl", "Dora", "Eve", "Finn"]
ONLINE = {"zoe", "bob_the_long_name_123"}
fails = 0; errs = []; S = {}
def exp(ok, label, extra=""):
    global fails
    fails += not ok
    print("ok  " if ok else "FAIL", MODE, LANG, label, "" if ok else extra)

# Lichess's answers live in the page, so that a stream can stay open like the real one
FAKE = """(()=>{const o=window.fetch;window.LQ=[];window.LS=Object.assign({people:%s,on:%s,follow:'ok',status:'created',chal:'ok'},JSON.parse(sessionStorage.LS||'{}'));
window.fetch=(u,opt={})=>{u=String(u&&u.url||u);if(!u.startsWith('https://lichess.org'))return o(u,opt);const p=u.slice(19),b=String(opt.body||'');LQ.push([opt.method||'GET',p,b]);
const J=(j,s=200)=>Promise.resolve(new Response(JSON.stringify(j),{status:s})),ND=a=>Promise.resolve(new Response(a.map(x=>JSON.stringify(x)+'\\n').join('')));
const open=(first,name)=>{const st=new ReadableStream({start(c){const e=new TextEncoder();const w=x=>{try{c.enqueue(e.encode(JSON.stringify(x)+'\\n'))}catch(_){}};first.forEach(w);window[name]={w,end:()=>{try{c.close()}catch(_){}}};
  opt.signal&&opt.signal.addEventListener('abort',()=>{window[name].aborted=true;try{c.error(new DOMException('x','AbortError'))}catch(_){}});}});return Promise.resolve(new Response(st));};
if(p==='/api/account')return J({id:'me',username:'me'});
if(p.startsWith('/api/account/playing'))return J({nowPlaying:[]});
if(p==='/api/rel/following')return LS.follow==='ok'?ND(LS.people.map(n=>({id:n.toLowerCase(),username:n}))):J({error:LS.follow},LS.follow==='down'?500:403);
if(p.startsWith('/api/users/status'))return J(decodeURIComponent(p.split('=')[1]).split(',').filter(i=>LS.on.includes(i)).map(id=>({id,name:id,online:true,playing:id==='zoe'})));
if(p==='/api/stream/event')return open([],'EV');
if(p.endsWith('/show'))return J({id:'chal0001',status:LS.status,color:'white'});
if(p.endsWith('/cancel'))return J({ok:true});
if(p.startsWith('/api/challenge/')){if(LS.chal!=='ok')return J({error:LS.chal},400);return /keepAliveStream=true/.test(b)?open([{id:'chal0001',status:'created'}],'CH'):J({id:'chal0002',status:'created'});}
if(p.startsWith('/api/board/game/stream/'))return open([{type:'gameFull',id:'chal0001',speed:'rapid',clock:{initial:600000,increment:5000},white:{id:'me',name:'me'},black:{id:'zoe',name:'Zoe'},state:{type:'gameState',moves:'',status:'started',wtime:600000,btime:600000,winc:5000,binc:5000}}],'GM');
return J([]);};})();""" % (json.dumps(PEOPLE), json.dumps(sorted(ONLINE)))

with sync_playwright() as pw:
    b = pw.chromium.launch()
    def new(ls=None, li=True):
        for x in b.contexts: x.close()
        c = b.new_context(viewport={"width": VP[0], "height": VP[1]}, service_workers="block")
        c.add_init_script("sessionStorage.LS=%s;localStorage.setItem('ot.lang','%s');localStorage.setItem('ot.liTok','tok1');localStorage.setItem('ot.liScope','play');" % (json.dumps(json.dumps(ls or {})), LANG)); c.add_init_script(FAKE)
        c.route("**/*", lambda r: r.continue_() if r.request.url.startswith(B) else r.abort())
        p = c.new_page(); p.on("pageerror", lambda e: errs.append(str(e))); p.goto(B, wait_until="domcontentloaded"); p.wait_for_timeout(2000)
        p.evaluate("()=>{document.querySelector('#landing')?.close?.();document.querySelector('#bOnline').click()}"); p.wait_for_timeout(500)
        if li: p.click("#liB"); p.wait_for_timeout(700)
        return p
    names = lambda p: p.eval_on_selector_all("[data-lf]", "a=>a.map(x=>x.dataset.lf)")
    text = lambda p: p.inner_text("#onSide")
    chal = lambda p: [(q[1], {k: v[0] for k, v in parse_qs(q[2]).items()}) for q in p.evaluate("()=>LQ") if q[0] == "POST" and q[1].startswith("/api/challenge/") and not q[1].endswith("/cancel")]
    cancels = lambda p: [q[1] for q in p.evaluate("()=>LQ") if q[1].endswith("/cancel")]
    def shot(p, n):
        if OUT: p.screenshot(path=f"{OUT}/{MODE}-{LANG}-{n}.png")

    p = new(); n = names(p)
    exp(n == ["bob_the_long_name_123", "Zoe", "Anna", "Carl"], "4 friends, connected first", n)
    exp(p.locator(".liFr .pAv.on").count() == 2 and T("playing", "jugando") in text(p), "who is connected and who is playing")
    exp(not p.locator("[data-col]").count() and T("Start game", "Empezar partida") in text(p), "nobody chosen: as always"); shot(p, "list")
    print("     room below:", p.evaluate("()=>Math.round(innerHeight-document.querySelector('#onRated').getBoundingClientRect().bottom)"))
    if MODE.startswith('pc'): exp(p.evaluate("()=>innerHeight-document.querySelector('#onRated').getBoundingClientRect().bottom") >= 0, 'all fits without scrolling')
    p.click("#liFrAll"); exp(len(names(p)) == 7, "all of them", names(p)); shot(p, "all")
    p.click("[data-lf=Finn]"); exp("Finn" in names(p) and len(names(p)) == 4 and p.get_attribute("[data-lf=Finn]", "aria-pressed") == "true", "one from further down stays in sight", names(p))
    p.click("[data-lf=Zoe]"); exp(p.inner_text("#onSeek") == T("Challenge Zoe", "Desafiar a Zoe"), "button names the friend", p.inner_text("#onSeek"))
    p.click("[data-col=white]"); shot(p, "chosen")
    p.click("[data-lf=Zoe]"); exp(p.inner_text("#onSeek") == T("Start game", "Empezar partida"), "second tap lets go"); p.click("[data-lf=Zoe]")
    p.click("#onSeek"); p.wait_for_timeout(400); q = chal(p)
    exp(len(q) == 1 and q[0][0] == "/api/challenge/Zoe" and q[0][1] == {"rated": "false", "color": "white", "clock.limit": "600", "clock.increment": "5", "keepAliveStream": "true"}, "challenge sent to Lichess", q)
    exp("Zoe" in p.inner_text("#onChX") and not any("/seek" in x[1] for x in p.evaluate("()=>LQ")), "waiting, no public search"); shot(p, "waiting")
    exp(p.evaluate("()=>{const e=document.querySelector('#onChX');return e.scrollWidth<=e.clientWidth+1}"), "button text fits")
    p.evaluate("()=>{LS.status='accepted';CH.w({done:'accepted'});CH.end();EV.w({type:'gameStart',game:{gameId:'chal0001',color:'white',speed:'rapid'}})}"); p.wait_for_timeout(2600)
    exp(p.evaluate("()=>document.querySelector('#onOv').classList.contains('inGame')") and "Zoe" in p.inner_text("#onOv"), "accepted: the game opens"); exp(not cancels(p), "nothing cancelled", cancels(p)); shot(p, "game")
    p = new(); p.click("[data-lf=Zoe]"); p.click("#onSeek"); p.wait_for_timeout(300); p.evaluate("()=>{LS.status='accepted'}"); p.wait_for_timeout(2600)
    exp(p.evaluate("()=>document.querySelector('#onOv').classList.contains('inGame')"), "accepted while the event stream was cut: opens too")
    p = new(); p.click("[data-lf=Zoe]"); p.click("#onSeek"); p.wait_for_timeout(300); p.evaluate("()=>{CH.w({done:'declined'});CH.end()}"); p.wait_for_timeout(300)
    exp(T("Challenge declined", "Desafío rechazado") in text(p) and p.locator("#onSeek").count() == 1, "declined", text(p)); shot(p, "declined")
    p.click("#onSeek"); p.wait_for_timeout(300); p.click("#onChX"); p.wait_for_timeout(300)
    exp(cancels(p) == ["/api/challenge/chal0001/cancel"] and p.evaluate("()=>CH.aborted") and p.locator("#onSeek").count() == 1, "cancel", cancels(p))
    p.click("#onSeek"); p.wait_for_timeout(300); p.evaluate("()=>{LS.status='offline'}"); p.wait_for_timeout(2600); exp(T("did not answer", "no ha respondido") in text(p), "no answer", text(p))
    p.evaluate("()=>{LS.status='created'}"); p.click("#onSeek"); p.wait_for_timeout(300); p.keyboard.press("Escape"); p.wait_for_timeout(300)
    exp(len(cancels(p)) == 2 and p.locator("#liB").count() == 1, "leaving the screen cancels", cancels(p))
    p.click("#liB"); p.wait_for_timeout(300); exp(p.inner_text("#onSeek") == T("Start game", "Empezar partida"), "back in: nobody chosen")
    p.click(".tcRw[data-g=daily]"); p.click(".tc[data-k=d3]"); p.click("[data-lf=Anna]"); p.click("#onSeek"); p.wait_for_timeout(400); q = chal(p)[-1]
    exp(q[0] == "/api/challenge/Anna" and q[1].get("days") == "3" and "keepAliveStream" not in q[1] and T("Challenge sent to Anna.", "Desafío enviado a Anna.") in text(p) and p.locator("#onSeek").count() == 1, "days per move: sent, nothing to wait for", (q, text(p)))
    p = new({"chal": "Zoe does not accept challenges"}); p.click("[data-lf=Zoe]"); p.click("#onSeek"); p.wait_for_timeout(300); exp("Zoe does not accept challenges" in text(p) and p.locator("#onSeek").count() == 1, "refused by Lichess: says why", text(p))
    p = new({"people": []}); exp(T("The people you follow on Lichess appear here.", "Aquí aparecen las personas que sigues en Lichess.") in text(p), "follows nobody", text(p)); shot(p, "nobody")
    p = new({"follow": "Missing scope: follow:read"}); exp(T("Reconnect Lichess", "Reconectar Lichess") in text(p), "old login: reconnect", text(p))
    p = new({"follow": "down"}); exp(p.locator("#liFrGo").count() == 1, "Lichess down: try again"); shot(p, "down"); p.evaluate("()=>{LS.follow='ok'}"); p.click("#liFrGo"); p.wait_for_timeout(500); exp(len(names(p)) == 4, "tried again: here they are")
    p = new({"people": ["x%d" % i for i in range(250)], "on": ["x249"]}); exp(names(p)[0] == "x249", "250 friends: all are asked about", names(p)); p.click("#liFrAll"); exp(p.evaluate("()=>document.querySelector('.liFr').clientHeight") < 300, "long list scrolls in its box")
    b.close()
exp(not errs, "no page errors", errs[:3])
print("FAILS", fails); sys.exit(1 if fails else 0)
