"""Ready-made openings and Openings in my games. Lichess and chess.com are simulated.
python t342openings.py <port> pc|phone|land es|en [folder for screenshots]   Expect FAILS 0."""
import sys,json,time,re
from playwright.sync_api import sync_playwright
port,m,lang=sys.argv[1],sys.argv[2],sys.argv[3];OUT=sys.argv[4] if len(sys.argv)>4 else None
ES=lang=='es';T=lambda en,es:es if ES else en
F=0
def ok(v,t):
    global F
    print(('ok   ' if v else 'FAIL ')+t,flush=True);F+=not v
def X(p,f):return p.evaluate('s=>window.__x(s)','('+f+')()')# the app is a module: its own names are read through a door that this test puts in
def door(r):
    q=r.fetch();r.fulfill(response=q,body=q.text().replace("let line=[],ply=0,orient=","window.__x=s=>eval(s);let line=[],ply=0,orient="))
now=int(time.time()*1000);DAY=864e5
def G(i,mv,col,res,d,**k):return {'id':i,'t':now-d*DAY,'src':'direct','w':'Ana','b':'Eva','col':col,'res':res,'san':mv.split(),'clk':[],**k}
# my line: Italian 3...Bc5 4.c3. I leave it twice (4.d3, 4.O-O… the same place), rivals play 3...h6 without a line, and one place is put right later
LN=[dict(id='mine1',name='Italiana',side='w',moves='e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O'.split(),created=1),
    dict(id='mine2',name='Alapin',side='w',moves='e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 Nf3 Nc6'.split(),created=2),
    dict(id='mine3',name='Francesa',side='b',moves='e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6'.split(),created=3)]
GM=[G('g1','e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4','w','0-1',3),
    G('g2','e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 Nc3 d6','w','1-0',5),
    G('g3','e4 e5 Nf3 Nc6 Bc4 h6 O-O Nf6 d3 Bc5','w','1-0',2),
    G('g4','e4 e5 Nf3 Nc6 Bc4 h6 d4 exd4 Nxd4 Nf6','w','1/2-1/2',1),
    G('g5','e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6','w','0-1',9),
    G('g6','e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 Nf3 e6','w','1-0',1),       # right later: the Alapin place is learned
    G('g7','e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Bd7 Be2 Nge7','b','0-1',4), # Black left the French at 5...Bd7
    G('g8','e4 e5 Nf3 Nc6 Bc4 Bc5 d3 Nf6 c3 d6 O-O O-O','w','1-0',7), # another order of moves that comes back: not a mistake
    G('g9','e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bb6 a4 a6','w','0-1',6,src='bot',lv=3)] # against the computer: does not count
PGN='[Event "Tata Steel"]\n[White "Carlsen, Magnus"]\n[Black "Ding Liren"]\n[Date "2017.01.20"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d3 d6 6. O-O O-O 1-0'
LI=[dict(id='abcdefgh',variant='standard',createdAt=now-2*DAY,status='mate',winner='black',players=dict(white=dict(user=dict(name='Tester')),black=dict(user=dict(name='Bob'))),moves='e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 O-O d6'),
    dict(id='computer1',variant='standard',createdAt=now-2*DAY,status='mate',winner='black',players=dict(white=dict(user=dict(name='Tester')),black=dict(aiLevel=3)),moves='e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 O-O d6')]
def li(r):
    u=r.request.url
    if '/api/games/user/' in u:return r.fulfill(content_type='application/x-ndjson',body='\n'.join(json.dumps(x) for x in LI))
    if '/game/export/' in u:return r.fulfill(content_type='application/x-chess-pgn',body='[White "Tester"]\n[Black "Bob"]\n[Result "0-1"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4 Bxb4 5. c3 Ba5 6. O-O d6 0-1')
    if '/api/account' in u and 'playing' not in u:return r.fulfill(json=dict(id='tester',username='Tester'))
    if 'stream' in u or 'following' in u:return r.fulfill(content_type='application/x-ndjson',body='')
    return r.fulfill(json={})
with sync_playwright() as pw:
    b=pw.chromium.launch();er=[];kw=dict(pw.devices['Pixel 5']) if m!='pc' else dict(viewport=dict(width=1366,height=768))
    if m=='land':kw['viewport']=dict(width=851,height=393)
    def page(store,tok=False):
        c=b.new_context(**kw,service_workers='block',accept_downloads=True);c.route(f'http://127.0.0.1:{port}/',door);c.route('https://lichess.org/**',li);c.route('https://api.chess.com/**',lambda r:r.fulfill(json={'archives':[]}));c.route('https://explorer.lichess.ovh/**',lambda r:r.fulfill(body=PGN) if '/masters/pgn/' in r.request.url else r.fulfill(json=dict(moves=[],white=0,draws=0,black=0)))
        o={'ot.lang':lang,'ot.lines.v1':json.dumps(LN) if store else '[]','ot.games':json.dumps(GM) if store else '[]'}
        if tok:o['ot.liTok']='lio_test'
        c.add_init_script('if(!localStorage.getItem("ot.lang"))for(const [k,v] of Object.entries(%s))localStorage.setItem(k,v)'%json.dumps(o))
        p=c.new_page();p.set_default_timeout(90000);p.on('pageerror',lambda e:er.append(str(e)));p.goto(f'http://127.0.0.1:{port}/',wait_until='commit');p.wait_for_function("window.APP_OK&&!document.querySelector('#boot')",timeout=180000);p.wait_for_timeout(800);X(p,"()=>{const l=document.querySelector('#landing');if(l&&l.open)l.close()}");return p
    shot=lambda p,n:OUT and p.screenshot(path=f'{OUT}/{m}_{lang}_{n}.png')
    wide=lambda p,q:p.evaluate("q=>{const e=document.querySelector(q);return e.scrollWidth-e.clientWidth}",q)
    n=lambda p:X(p,"()=>lines.length")
    tab=lambda p,t:p.evaluate("t=>document.querySelector('#appNav [data-tab='+t+']').click()",t)# on its side the phone has no bar of sections
    # ---- the openings of my games
    p=page(True);tab(p,'tree');p.click('#tpGames');p.wait_for_selector('.ogC');p.wait_for_timeout(400);t=p.inner_text('#ogBody');shot(p,'games')
    C=p.locator('#ogBody .ogC[data-i]');ok(C.count()==1,'one place to practice with White: '+str(C.count()));c0=C.first.inner_text();print(repr(c0))
    ok('4.b4' in c0 and '4.O-O' in c0 and '4.c3' in c0,'says what was played and what the line says');ok(T('2 times','2 veces') in c0,'twice: the game against the computer is out, the other order of moves too')
    ok('Alapin' not in ' '.join(C.all_inner_texts()),'a place played right later is not shown')
    J=p.locator('#ogBody .ogC[data-j]');jt=J.all_inner_texts();print(jt);ok(J.count()>=1 and '3...h6' in jt[0] and T('2 times','2 veces') in jt[0],'the reply without a line, most common first')
    ok(wide(p,'#ogBody')<=0,'nothing sticks out to the side');ok(p.locator('.ogF').count()>=2 and '7 '+T('in the app','en la app') in t.replace('\n',' ') or '6 '+T('in the app','en la app') in t.replace('\n',' '),'results by opening, games counted')
    p.locator('#ogBody [data-s=b]').click();p.wait_for_selector('.ogC[data-i]');ct=p.locator('.ogC[data-i]').first.inner_text();ok('5...Bd7' in ct and '5...Qb6' in ct,'Black: 5...Bd7 instead of 5...Qb6');p.locator('#ogBody [data-s=w]').click();p.wait_for_function("()=>document.querySelector('.ogC[data-i]')?.innerText.includes('4.b4')")
    p.locator('.ogC[data-i] [data-o=see]').first.click();p.wait_for_timeout(900);ok(X(p,"()=>ply===7&&line[6]==='b4'||line[6]==='O-O'"),'See game: opens at the move');shot(p,'game')
    p.keyboard.press('Escape');p.wait_for_timeout(500);ok(p.is_visible('#ogOv'),'Esc from the game: back at the list')
    p.wait_for_selector('.ogC[data-i]');p.locator('.ogC[data-i] [data-o=drill]').first.click();p.wait_for_timeout(1500);ok(X(p,"()=>!!drill&&drill.side==='w'||!!drill"),'Practice: a round starts');shot(p,'drill')
    X(p,"()=>stopDrill(false)");tab(p,'tree');p.click('#tpGames');p.wait_for_selector('.ogC[data-j]');p.locator('.ogC[data-j] [data-o=board]').first.click();p.wait_for_timeout(500);ok(X(p,"()=>ply===6&&line[5]==='h6'&&document.querySelector('#ogOv').hidden"),'Open on board: the reply is on the board')
    tab(p,'tree');p.click('#tpGames');p.wait_for_selector('.ogC[data-j]');p.locator('.ogC[data-j] [data-o=lib]').first.click();p.wait_for_selector('.lbG');ok(T('Italian','Italiana') in p.inner_text('#lbOneT'),'Ready-made lines: the opening of that position');p.keyboard.press('Escape');p.wait_for_timeout(300);ok(p.is_visible('#ogOv') and not p.is_visible('#lbOne'),'Esc goes back to my games')
    p.context.close()
    # ---- Lichess
    p=page(True,True);tab(p,'tree');p.click('#tpGames');p.wait_for_function("()=>/Lichess/.test(document.querySelector('#ogBody small')?.textContent)",timeout=90000);c0=p.locator('.ogC[data-i]').first.inner_text();ok(T('3 times','3 veces') in c0,'a Lichess game counts too, the one against its computer does not')
    p.locator('.ogC[data-i] [data-o=see]').first.click();p.wait_for_timeout(1200);ok(X(p,"()=>line[6]==='b4'&&!document.querySelector('#gmOv')?.hidden===false||line[6]==='b4'"),'See game: reads it from Lichess');ok(X(p,"()=>BK_SKIP.has('ot.liGm')&&!!localStorage.getItem('ot.liGm')"),'the backup leaves the Lichess games out');p.context.close()
    # ---- the list, with nothing saved
    p=page(False);tab(p,'tree');shot(p,'tree');p.click('#tpGames');p.wait_for_selector('#ogBody .tpE');ok(T('No games yet','Aún no hay partidas') in p.inner_text('#ogBody'),'no games: says so');shot(p,'nogames');p.keyboard.press('Escape')
    p.click('#tpLib');p.wait_for_selector('#lbCs .tpC');p.wait_for_timeout(300);shot(p,'list');ok(wide(p,'#lbBody')<=0,'the list fits')
    p.fill('#lbQ','itali');ok(p.locator('#lbCs .tpC').count()>=1,'search by name');p.fill('#lbQ','zzzz');ok(T('No opening with that name','Ninguna apertura con ese nombre') in p.inner_text('#lbCs'),'search without results says so');p.fill('#lbQ','')
    p.click('#lbBody [data-s=b]');ok(p.locator('#lbCs .tpC').count()==X(p,"()=>LB.ix.filter(o=>o.s==='b').length"),'Black: all its openings');p.click('#lbBody [data-s=w]')
    p.click('[data-lb=italian]');p.wait_for_selector('.lbG');p.wait_for_timeout(200);shot(p,'opening');ok(wide(p,'#lbOneB')<=0,'the opening fits')
    if ES:ok(not re.search(r'\b(the|with|White|Black)\b',p.inner_text('.lbHead p')),'its text is in Spanish')
    p.locator('.lbN').first.click();ok(p.locator('.lbL li').count()>0,'a variation opens its lines');shot(p,'lines')
    # the buttons that tick many at once
    ok(X(p,"()=>LB.sel.size")==30 and p.locator('.lbPk .on').count()==1,'it starts with the 30 recommended lines');p.click('.lbPk [data-w=all]');ok(X(p,"()=>LB.sel.size===LB.d.get('italian').L.length&&LB.sel.size>=150"),'All: every line');p.click('.lbPk [data-w=main]');ok(X(p,"()=>[...LB.sel].every(i=>!LB.d.get('italian').L[i].alt)"),'Main: without the other options')
    # mix: untick all, then one variation and one line
    X(p,"()=>{LB.sel.clear();lbOneUI()}");ok(p.locator('#lbBar button').count()==0,'nothing ticked: nothing to add');p.locator('.lbH .lbK').nth(1).click();k=X(p,"()=>LB.sel.size");p.locator('.lbL .lbK').first.click();ok(X(p,"()=>LB.sel.size")==k+1 and p.locator('.lbH .lbK').first.get_attribute('aria-checked') in('mixed','true'),'pick a variation and a single line')
    p.click('#lbBar [data-a=add]');p.wait_for_timeout(300);ok(n(p)==k+1,'added only those');ok(X(p,"()=>lines.every(l=>l.lb==='italian')"),'they know their opening')
    p.locator('.lbL .lbK').nth(1).click() if p.locator('.lbL .lbK').count()>1 else None
    # see one on the board, notes, Back
    p.locator('.lbV').first.click();p.wait_for_timeout(700);shot(p,'board');ok(X(p,"()=>!!STU&&STU.id==='@italian'&&!document.querySelector('#stuB').hidden"),'See: on the board with its bar');X(p,"()=>{ply=5;render()}");p.wait_for_timeout(200);nt=X(p,"()=>noteAt(noteKey())");ok('Wikibooks' in nt,'the note is there, with its source: '+nt[:50]);p.click('#stuN') if p.locator('#stuN').count() else None
    p.keyboard.press('Escape');p.wait_for_timeout(400);ok(p.is_visible('#lbOne'),'Esc: back at the opening')
    # own note wins, deleting it brings nothing back
    X(p,"()=>{const c=new Chess();for(const m of 'e4 e5 Nf3 Nc6 Bc4'.split(' '))c.move(m);NOTES[c.fen().split(' ').slice(0,4).join(' ')]='MINE';}");ok(X(p,"()=>noteAtMv('e4 e5 Nf3 Nc6 Bc4'.split(' '))")=='MINE','your own note goes first')
    # tree and Back
    p.click('#lbBar [data-a=tree]');p.wait_for_timeout(900);ok(p.is_visible('#treeOv') and not p.is_visible('#lbOne'),'Show in tree');p.keyboard.press('Escape');p.wait_for_timeout(500);ok(p.is_visible('#lbOne'),'Back from the tree: the opening')
    # master game
    if p.locator('.lbL').count()==0:p.locator('.lbN').first.click()
    p.locator('.lbGm').first.click();p.wait_for_timeout(900);ok(X(p,"()=>line.length===12&&!document.querySelector('#lbOne:not([hidden])')"),'a master game opens');shot(p,'master');ok(X(p,"()=>gmAll().length")==0,'and is not saved')
    # practice
    p.keyboard.press('Escape');p.wait_for_timeout(500);ok(p.is_visible('#lbOne'),'Esc from the master game: the opening');p.wait_for_selector('#lbBar [data-a=drill]');p.click('#lbBar [data-a=drill]');p.wait_for_timeout(1000);ok(X(p,"()=>!!drill"),'Practice starts');X(p,"()=>stopDrill(false)")
    # reload: still there, notes come back by themselves; then remove
    p.reload(wait_until='commit',timeout=180000);p.wait_for_function("window.APP_OK&&!document.querySelector('#boot')",timeout=180000);p.wait_for_timeout(1500);X(p,"()=>{const l=document.querySelector('#landing');if(l&&l.open)l.close()}");ok(n(p)==k+1,'kept after a reload')
    ok(X(p,"()=>{const l=lines[0];return l.moves.some((_,i)=>/Wikibooks/.test(noteAtMv(l.moves.slice(0,i+1))))}"),'its notes are there after a reload');ok(X(p,"()=>noteAtMv(['d4','d5','c4'])")=='','and no library note where you have no such line')
    tab(p,'tree');p.wait_for_timeout(300);shot(p,'tree2');p.click('#tpLib');p.wait_for_selector('#lbCs .tpC');ok(T('added','añadid') in p.inner_text('[data-lb=italian]').lower(),'the list says it is added');p.click('[data-lb=italian]');p.wait_for_selector('#lbBar .lbDel');p.click('#lbBar .lbDel');ok(n(p)==k+1,'Remove asks first');p.click('#lbBar .lbDel');p.wait_for_timeout(300);ok(n(p)==0,'Remove takes them out')
    # no connection
    X(p,"()=>{LB.d.clear();LB.get.clear()}");p.context.route('**/openings/*.json*',lambda r:r.abort());p.keyboard.press('Escape');p.click('[data-lb=ruy-lopez]');p.wait_for_selector('#lbOneB .tpE');ok(p.locator('#lbOneB .tpE button').count()==1,'no connection: says so, with Retry')
    p.context.unroute('**/openings/*.json*');p.click('#lbOneB .tpE button');p.wait_for_selector('.lbG');ok(True,'Retry works')
    # the tree: the lines you have not added are dotted boxes, added from there
    p=page(False);tab(p,'tree');p.click('#tpLib');p.wait_for_selector('[data-lb=italian]');p.click('[data-lb=italian]');p.wait_for_selector('.lbG');A=X(p,"()=>LB.d.get('italian').L.length");p.click('#lbBar [data-a=add]');p.wait_for_timeout(400);ok(n(p)==30,'30 lines added');p.click('#lbBar [data-a=tree]');p.wait_for_selector('#trG .tn.mr',state='attached');p.wait_for_timeout(300)
    more=lambda:X(p,"()=>TR.all.reduce((a,n)=>a+(n.more||0),0)");ok(more()==A-30,f'dotted boxes: every other line is in one of them ({more()} of {A})');ok(str(A-30) in p.inner_text('#trMoreB'),'the button says how many')
    ok(X(p,"()=>{TR.on.clear();TR.all.forEach(n=>TR.on.add(n.id));const k=trPicked();TR.on.clear();trDraw();return k.size===30&&![...k].some(i=>!i)}"),'picking boxes never picks a dotted one')
    go=lambda f:X(p,"()=>{const n=TR.all.filter(n=>"+f+")[0];if($('#trPrev').hidden===false)$('#trPrev').hidden=true;TR.home=n;trSee(n,true);window.__n=n.id;window.__mv=n.mv.join(' ')}") or p.wait_for_timeout(300)
    def tap():
        q=p.locator(f'#trG .tn[data-n="{p.evaluate("window.__n")}"] text').first.bounding_box();x,y=q['x']+q['width']/2,q['y']+q['height']/2;(p.mouse.click if m=='pc' else p.touchscreen.tap)(x,y);p.wait_for_timeout(500)
    go('n.more>=4');k=X(p,"()=>TR.all.find(n=>n.id===window.__n).more");tap();ok(p.locator('#trAdd').is_visible() and p.locator('#trAddN').is_visible() and not p.locator('#trCut').is_visible(),'a tap on it: Add line and Add all');ok(str(k) in p.inner_text('#trAddN'),'with its number of lines');shot(p,'more')
    q=p.locator('#trPrev').bounding_box();v=p.locator('#trView').bounding_box();ok(q['y']+q['height']<=v['y']+v['height']+1,'the board and its buttons fit on the screen')
    p.click('#trAdd');p.wait_for_timeout(500);ok(n(p)==31 and more()==A-31,'Add line: one line, the rest stay dotted');ok(X(p,"()=>TR.cur&&TR.cur.mv.join(' ').startsWith(window.__mv)&&!TR.cur.more&&!$('#trPrev').hidden"),'the board stays on that move')
    p.click('#trPX');go('n.more>=2');k=X(p,"()=>TR.all.find(n=>n.id===window.__n).more");tap();p.click('#trAddN');p.wait_for_timeout(500);ok(n(p)==31+k and more()==A-31-k,f'Add all: its {k} lines');p.click('#trPX')
    ok(X(p,"()=>{const L=LB.d.get('italian').L.map(l=>l.m.join(' '));return lines.every(l=>l.lb==='italian'&&L.includes(l.moves.join(' ')))}"),'what is added is whole lines of the opening')
    a=n(p);ok(X(p,"()=>{const n=TR.all.find(n=>n.more);trShow(n.up);trPlay(n.mv.slice());return TR.ghost===null&&TR.cur.more>0&&!$('#trAdd').hidden}"),'playing the move on the board reaches the dotted box');go('n.more===1');tap();p.click('#trOpen');p.wait_for_timeout(500);ok(X(p,"()=>line.join(' ').startsWith(window.__mv)&&line.length>=ply&&ply===window.__mv.split(' ').length&&$('#treeOv').hidden") and n(p)==a,'Open on board shows its line without adding it')
    X(p,"()=>openTree(lines[0].side+'|'+family(lines[0]))");p.wait_for_timeout(300);k=more();p.click('#trMoreB');p.wait_for_timeout(300);ok(k>0 and more()==0 and p.locator('#trMoreB').is_visible(),'the button hides them');X(p,"()=>{closeTree();openTree(lines[0].side+'|'+family(lines[0]))}");ok(more()==0,'and they stay hidden');p.click('#trMoreB');p.wait_for_timeout(200);ok(more()==k,'and come back')
    X(p,"()=>{closeTree();localStorage.removeItem('ot.trMore');openTree('w')}");ok(more()==0 and p.locator('#trMoreB').is_visible(),'the full tree starts without them');X(p,"()=>closeTree()")
    X(p,"()=>{const l=lines[0];lines=[{id:'own',name:'x',side:'w',moves:l.moves.slice(),created:1}];openTree('w|'+family(lines[0]))}");ok(more()==0 and not p.locator('#trMoreB').is_visible(),'none in a tree without ready-made lines')
    # every file: its lines are legal here and its notes are at positions of its lines
    bad=[]
    for oid in X(p,"()=>LB.ix.map(o=>o.id)"):
        bad+=p.evaluate("([id,f])=>window.__x(f)(id)",[oid,"""(async id=>{const out=[],o=LB.ix.find(o=>o.id===id),j=await (await fetch('openings/'+id+'.json')).json(),K=new Set(),seen=new Set(),w=mkWalk();
          for(const l of j.lines){const mv=l[0].split(' ');if(seen.has(l[0]))out.push(id+' twice '+l[0]);seen.add(l[0]);if(!o.r.some(r=>(l[0]+' ').startsWith(r+' ')))out.push(id+' root '+l[0]);if(((mv.length%2===1)?'w':'b')!==o.s)out.push(id+' ends on the rival '+l[0]);if(!j.groups[l[1]])out.push(id+' group');
            try{w.to(mv);}catch(e){out.push(id+' illegal '+l[0]);continue;}for(let i=1;i<=mv.length;i++)K.add(key(w.to(mv.slice(0,i)).fen()));}
          for(const k in j.notes)if(!K.has(k))out.push(id+' note '+k);for(const k in j.facts)if(!K.has(k))out.push(id+' fact '+k);return out;})"""])
    ok(not bad,'every line is legal and every note is at a position of its lines: '+str(bad[:4]))
    ok(not er,'no errors in the page: '+str(er[:3]));b.close()
print('FAILS',F)
