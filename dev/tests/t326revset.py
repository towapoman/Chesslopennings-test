# Settings inside the puzzles (a "Mistake review", free practice, one from History): only what changes the puzzle board, the place in the session is kept, all as before outside.
# Usage: python t326revset.py <port> phone|pc|phoneH [es]   Expect FAILS 0.
from playwright.sync_api import sync_playwright
import gzip, json, os, sys

PORT, CASE = sys.argv[1], sys.argv[2]
ES = len(sys.argv) > 3 and sys.argv[3] == "es"
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "t326-out")
os.makedirs(OUT, exist_ok=True)
VIEW = {"phone": {"viewport": {"width": 393, "height": 851}, "is_mobile": True, "has_touch": True},
        "phoneH": {"viewport": {"width": 851, "height": 393}, "is_mobile": True, "has_touch": True},
        "pc": {"viewport": {"width": 1366, "height": 768}}}[CASE]
VW, VH = VIEW["viewport"]["width"], VIEW["viewport"]["height"]
fails = 0

def exp(ok, label, extra=""):
    global fails
    fails += not ok
    print("ok  " if ok else "FAIL", CASE, label, "" if ok else extra)

# three failed puzzles of at least two moves of yours, from the app's own files
raw = open(os.path.join(HERE, "../../puzzles/1000/0.gz"), "rb").read()
rows = [l.split("|") for l in (gzip.decompress(raw) if raw[:2] == b"\x1f\x8b" else raw).decode().split("\n") if l]
pz = [f for f in rows if len(f[2].split()) == 4 and all(len(m) == 4 for m in f[2].split())][:3]
HIST = json.dumps([{"id": f[0], "fen": f[1] + " 0 1", "mv": f[2], "r": int(f[3]), "th": [], "op": "", "res": "no", "t": 1000, "elo": 1500} for f in pz])

ROWS = ["coordOn", "legalOn", "sndOn", "animOn", "mateOn", "thm", "pcs"]
HIDDEN = ["gTabs", "gmAutoQ", "gmCfL", "gmCfD", "gmZen", "arrOpts", "grfOn", "popSeg", "bImport", "bBackup", "langSeg", "bAcc", "ntfOn"]
SNAP = """()=>{const w=document.querySelector('#gearW'),m=document.querySelector('#gearMenu');
  return JSON.stringify([w.className,w.parentNode.className,w.nextElementSibling&&w.nextElementSibling.id,[...m.querySelectorAll('.gP')].map(p=>[...p.querySelectorAll('[id]')].map(e=>e.id))])}"""
STATE = "()=>[...document.querySelectorAll('#pzBoard .sq')].map(q=>q.dataset.s+':'+((q.querySelector('.pc')||{}).className||'')).join()+'|'+document.querySelector('#pzMsg').textContent+'|'+document.querySelector('#pzR').textContent"

with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_context(**VIEW).new_page()
    err = []
    page.on("pageerror", lambda e: err.append(e.message))
    page.add_init_script("if(!localStorage.getItem('ot.pzHist')){localStorage.setItem('ot.pzHist',%s);localStorage.setItem('ot.lang','%s');}" % (json.dumps(HIST), "es" if ES else "en"))
    page.goto(f"http://localhost:{PORT}/")
    page.wait_for_selector("#landLinks button"); page.wait_for_timeout(900)
    vis = lambda i: page.evaluate("i=>{const e=document.getElementById(i),x=e&&(e.closest('label')||e);return !!x&&x.getClientRects().length>0}", i)
    shut = lambda: page.evaluate("document.querySelector('#gearMenu').hidden")
    inrev = lambda: page.evaluate("!document.querySelector('#pzOv').hidden&&!!document.querySelector('#pzOv .tbar #gearW')")
    state = lambda: page.evaluate(STATE)
    shot = lambda n: page.screenshot(path=os.path.join(OUT, f"{CASE}{'-es' if ES else ''}-{n}.png"))
    def play(u):
        for s in (u[:2], u[2:4]):
            page.click(f'#pzBoard [data-s="{s}"]'); page.wait_for_timeout(150)
        page.wait_for_timeout(900)
    def review():
        page.click("#learnContent [data-action=review]"); page.wait_for_timeout(1100)

    before = page.evaluate(SNAP)
    page.evaluate("[...document.querySelectorAll('#landLinks button')].find(b=>/learn|aprender/i.test(b.textContent)).click()")
    page.wait_for_selector("#learnContent [data-action=review]"); page.wait_for_timeout(700)
    exp(page.evaluate(SNAP) == before, "Learn itself: settings untouched")
    review()
    exp(inrev() and vis("gear"), "gear in the review's top bar")
    g = page.locator("#gear").bounding_box()
    exp(g["x"] >= 0 and g["x"] + g["width"] <= VW and g["y"] >= 0 and g["width"] >= 40, "gear on screen", str(g))

    # half way through the first puzzle
    mv = [f[2].split() for f in pz]
    play(mv[0][1])
    s0 = state()
    page.click("#gear"); page.wait_for_timeout(250)
    exp(not shut(), "opens")
    for i in ROWS: exp(vis(i), "shows " + i)
    for i in HIDDEN + ["ebarOn", "elnOn"]: exp(not vis(i), "hides " + i)
    m = page.locator("#gearMenu").bounding_box()
    exp(m["x"] >= 0 and m["x"] + m["width"] <= VW + 1 and m["y"] + m["height"] <= VH + 1, "menu on screen", str(m))
    top = page.evaluate("()=>{const r=document.querySelector('#gearMenu').getBoundingClientRect();let n=0;for(let y=r.top+6;y<r.bottom-4;y+=12)for(let x=r.left+6;x<r.right-4;x+=12)if(!document.elementFromPoint(x,y)?.closest('#gearMenu'))n++;return n}")
    exp(top == 0, "nothing covers the menu", str(top))
    shot("menu")

    # each option changes this board
    co = lambda: page.evaluate("()=>{const e=document.querySelector('#pzBoard .co');return !!e&&getComputedStyle(e).display!=='none'}")
    sq = lambda: page.evaluate("()=>getComputedStyle(document.querySelector('#pzBoard .sq.d:not(.last)')).backgroundColor")
    pcs = lambda: page.evaluate("()=>getComputedStyle(document.querySelector('#pzBoard .pc')).backgroundImage")
    a = co(); page.click("label:has(#coordOn)"); exp(co() != a, "coordinates"); page.click("label:has(#coordOn)")
    page.click("#gear"); page.click(f'#pzBoard [data-s="{mv[0][3][:2]}"]'); page.click("#gear")
    dots = lambda: page.locator("#pzBoard :is(.dot,.cap)").count()
    a = dots(); page.click("label:has(#legalOn)"); exp(a > 0 and dots() == 0, "legal moves off: no dots", str(a)); page.click("label:has(#legalOn)"); exp(dots() == a, "legal moves on: dots back")
    page.click("#gear"); page.click(f'#pzBoard [data-s="{mv[0][3][:2]}"]'); page.click("#gear")
    for i, k in (("sndOn", "ot.sound"), ("animOn", "ot.anim"), ("mateOn", "ot.mate")):
        page.click(f"label:has(#{i})"); exp(page.evaluate("k=>localStorage.getItem(k)", k) == "0", i + " saved"); page.click(f"label:has(#{i})")
    a = sq(); page.locator("#thm button:not(.on)").first.click(); page.wait_for_timeout(200); exp(sq() != a, "board colour")
    a = pcs(); page.locator("#pcs button:not(.on)").first.click(); page.wait_for_timeout(200); exp(pcs() != a, "pieces")
    exp(not shut(), "stays open while choosing")
    page.click("#gear"); exp(shut() and state() == s0, "gear closes, same place")
    page.click("#gear"); page.keyboard.press("Escape"); page.wait_for_timeout(200)
    exp(shut() and inrev() and state() == s0, "Esc closes only the settings")
    page.click("#gear"); page.go_back(); page.wait_for_timeout(400)
    exp(shut() and inrev() and state() == s0, "phone Back closes only the settings")
    page.click("#gear"); page.click("#pzMsg", force=True, position={"x": 3, "y": 3}) if CASE != "pc" else page.mouse.click(VW - 5, VH - 5)
    page.wait_for_timeout(200)
    exp(shut() and state() == s0, "a tap outside closes, same place")

    # the session goes on: finish this one, analyse, next one
    play(mv[0][3])
    exp(page.locator("#pzAn").is_visible(), "first puzzle solved")
    page.click("#pzAn"); page.wait_for_timeout(500)
    page.click("#gear"); page.wait_for_timeout(200)
    g2 = page.locator("#gear").bounding_box(); exp(abs(g2["x"] - g["x"]) < 2, "gear stays in its corner", f"{g} {g2}")
    exp(vis("ebarOn") and vis("elnOn"), "analysing: evaluation bar and engine lines too")
    eb = lambda: page.locator("#pzEng .ebar").is_visible()
    a = eb(); page.click("label:has(#ebarOn)"); exp(a and not eb(), "evaluation bar works"); page.click("label:has(#ebarOn)")
    shot("analysis")
    page.click("#gear"); page.click("#pzClose"); page.wait_for_timeout(300)
    page.click("#pzNext"); page.wait_for_timeout(1100)
    exp(inrev(), "still in the review")
    exp(page.evaluate("JSON.parse(localStorage.getItem('ot.pzHist')).map(h=>!!h.mastered)") == [True, False, False], "progress kept")
    play(mv[1][1]); play(mv[1][3])
    exp(page.evaluate("JSON.parse(localStorage.getItem('ot.pzHist')).map(h=>!!h.mastered)") == [True, True, False], "second one is the next of the list")

    # leaving puts everything back exactly
    page.click("#gear"); page.click("#pzClose"); page.wait_for_timeout(400)
    exp(shut() and page.evaluate(SNAP) == before, "settings back as before", page.evaluate(SNAP))
    exp(page.evaluate("()=>['b:thm','b:legalOn','e:ebarOn','a:sndOn','l:bExport'].every(x=>{const [t,i]=x.split(':'),m=document.querySelector('#gearMenu');m.tab(t);m.hidden=false;const o=document.getElementById(i),ok=(o.closest('label')||o).getClientRects().length>0||!!document.querySelector('#landing[open]');m.hidden=true;m.tab('b');return ok})"), "main settings keep their tabs")
    def same(what):
        a = state(); exp(inrev(), what + ": gear in the top bar")
        page.click("#gear"); page.wait_for_timeout(200)
        exp(all(vis(i) for i in ROWS) and not vis("gTabs") and not vis("ebarOn"), what + ": only the board's options")
        shot(what.split()[0]); page.keyboard.press("Escape"); page.wait_for_timeout(200)
        exp(shut() and inrev() and state() == a, what + ": same place after closing")
        page.click("#pzClose"); page.wait_for_timeout(400)
        exp(page.evaluate(SNAP) == before, what + ": settings back as before")
    # the other puzzles
    page.click("#learnContent [data-action=free]"); page.wait_for_timeout(900)
    page.click("#learnOptions > button.pri"); page.wait_for_timeout(1500)
    same("free practice")
    page.evaluate("document.querySelector('#pzHistB').click()"); page.wait_for_timeout(300)
    page.locator("#pzHistL button, #pzHistL [data-i]").first.click(); page.wait_for_timeout(1000)
    same("history puzzle")
    exp(not err, "no errors", str(err[:3]))
    b.close()
print("FAILS", fails)
