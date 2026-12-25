/* Fix my opening mistakes (#ogOv): one mistake at a time, played on its board. Made-up games.
   node t343fixmistakes.js <port> pc|phone|land|small es|en [folder for screenshots]   Expect FAILS 0. */
const {chromium,devices}=require('playwright');
const [port,m,lang,OUT]=process.argv.slice(2),ES=lang==='es',T=(e,x)=>ES?x:e;let F=0;
const ok=(v,t)=>{console.log((v?'ok   ':'FAIL ')+t);if(!v)F++;};
const now=Date.now(),DAY=864e5,G=(id,mv,col,res,d,k={})=>({id,t:now-d*DAY,src:'direct',w:'Ana',b:'Eva',col,res,san:mv.split(' '),clk:[],...k});
const LN=[['mine1','Italiana','w','e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O'],['mine2','Alapin','w','e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 Nf3 Nc6'],['mine3','Francesa','b','e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6']].map(([id,name,side,mv],i)=>({id,name,side,moves:mv.split(' '),created:i+1}));
const GM=[G('g1','e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 exd4','w','0-1',3),G('g2','e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 Nc3 d6','w','1-0',5),
  G('g3','e4 e5 Nf3 Nc6 Bc4 h6 O-O Nf6 d3 Bc5','w','1-0',2),G('g4','e4 e5 Nf3 Nc6 Bc4 h6 d4 exd4 Nxd4 Nf6','w','1/2-1/2',1),
  G('g5','e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6','w','0-1',9),G('g6','e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 Nf3 e6','w','1-0',1),
  G('g7','e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Bd7 Be2 Nge7','b','0-1',4),G('g9','e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bb6 a4 a6','w','0-1',6,{src:'bot',lv:3})];
(async()=>{const b=await chromium.launch(),er=[];
  const kw=m==='pc'?{viewport:{width:1366,height:768}}:{...devices['Pixel 5'],...(m==='land'?{viewport:{width:851,height:393}}:m==='small'?{viewport:{width:320,height:568}}:{})};
  const page=async(L,Gm)=>{const c=await b.newContext({...kw,serviceWorkers:'block'});
    await c.route(`http://127.0.0.1:${port}/`,async r=>{const q=await r.fetch();r.fulfill({response:q,body:(await q.text()).replace('let line=[],ply=0,orient=','window.__x=s=>eval(s);let line=[],ply=0,orient=')});});
    await c.route(u=>u.hostname!=='127.0.0.1',r=>r.abort());
    await c.addInitScript(o=>{if(!localStorage.getItem('ot.lang'))for(const [k,v] of Object.entries(o))localStorage.setItem(k,v);},{'ot.lang':lang,'ot.lines.v1':JSON.stringify(L),'ot.games':JSON.stringify(Gm)});
    const p=await c.newPage();p.setDefaultTimeout(30000);p.on('pageerror',e=>er.push(String(e)));await p.goto(`http://127.0.0.1:${port}/`,{waitUntil:'commit'});await p.waitForFunction("window.APP_OK&&!document.querySelector('#boot')");await p.waitForTimeout(800);
    await p.evaluate(()=>{const l=document.querySelector('#landing');if(l&&l.open)l.close();});return p;};
  const X=(p,s)=>p.evaluate(s=>window.__x(s),s),shot=(p,n)=>OUT&&p.screenshot({path:`${OUT}/${m}_${lang}_${n}.png`}),txt=p=>p.innerText('#ogBody');
  const open=async p=>{await p.evaluate(()=>document.querySelector('#appNav [data-tab=tree]').click());await p.click('#tpGames');await p.waitForSelector('#ogB,.ogEnd');await p.waitForTimeout(300);};
  const sq=async(p,q)=>{const r=await p.locator(`#ogB [data-q=${q}]`).boundingBox();return [r.x+r.width/2,r.y+r.height/2];};
  const tap=async(p,...qs)=>{for(const q of qs){await p.locator('#ogB').scrollIntoViewIfNeeded();await p.mouse.click(...await sq(p,q));}await p.waitForTimeout(80);};
  let p=await page(LN,GM);await open(p);let t=await txt(p);await shot(p,'1ask');
  ok(await p.locator('#ogB').count()===1,'one board only');ok(t.includes(T('0 of 2 fixed','0 de 2 corregidos')),'both colours together, 2 mistakes; learned and computer games out');
  ok(t.includes(T('Pawn to b4','Peón a b4'))&&!t.includes('4.b4'),'the move in words');ok(!t.includes(T('Pawn to c3','Peón a c3')),'the answer is not given away');
  ok(await p.evaluate(()=>{const e=document.querySelector('#ogBody');return e.scrollWidth<=e.clientWidth;}),'nothing sticks out');
  ok(await p.evaluate(()=>{const e=document.querySelector('#ogB').getBoundingClientRect();return Math.abs(e.width-e.height)<2&&e.width>=200;}),'the board is square and big enough');
  ok(await p.evaluate(()=>{const n=document.querySelector('#appNav').getBoundingClientRect(),z=document.querySelector('.ogZ button').getBoundingClientRect();return innerHeight<600||z.bottom<=(n.width>n.height?n.top:innerHeight);}),'text, board and buttons on one screen');
  await tap(p,'b2');await shot(p,'2pick');ok(await p.locator('#ogB .dot').count()===2,'a picked piece shows where it can go');
  await tap(p,'b4');ok((await txt(p)).includes(T('what you played in the game','la que jugaste en la partida')),'the same mistake again: says so');await shot(p,'3wrong');
  await tap(p,'d2','d3');ok((await txt(p)).includes(T('Not that one','Esa no es')),'another wrong move');
  await tap(p,'d2','h8');ok((await txt(p)).includes(T('0 of 2','0 de 2')),'an impossible move does nothing');
  await p.click('[data-o=show]');ok((await txt(p)).includes(T('Pawn to c3','Peón a c3')),'Show me: the saved move');await shot(p,'4show');
  await tap(p,'c2','c3');t=await txt(p);ok(t.includes(T('0 of 2','0 de 2'))&&t.includes(T('again, without help','otra vez, sin ayuda')),'with help it does not count yet');await p.click('[data-o=next]');
  t=await txt(p);ok(t.includes(T('You are Black','Llevas negras'))&&t.includes(T('Bishop to d7','Alfil a d7')),'next: the one with Black');
  {const a=await sq(p,'d8'),z=await sq(p,'b6');await p.mouse.move(...a);await p.mouse.down();await p.mouse.move((a[0]+z[0])/2,(a[1]+z[1])/2,{steps:3});await shot(p,'5drag');await p.mouse.move(...z,{steps:3});await p.mouse.up();}
  await p.waitForTimeout(400);t=await txt(p);ok(t.includes(T('1 of 2','1 de 2'))&&t.includes(T('Queen to b6','Dama a b6')),'dragged: right, one fixed');await shot(p,'6right');
  await p.click('[data-o=next]');ok((await txt(p)).includes(T('Pawn to b4','Peón a b4')),'the one that needed help is back');
  await p.click('[data-o=see]');await p.waitForTimeout(900);ok(await X(p,"ply===7&&line[6]==='b4'"),'See that game: opens at the move');await p.keyboard.press('Escape');await p.waitForTimeout(600);
  ok(await p.isVisible('#ogOv')&&(await txt(p)).includes(T('1 of 2','1 de 2')),'back from the game: the round goes on');
  await tap(p,'c2','c3');await p.click('[data-o=next]');t=await txt(p);ok(t.includes(T('2 mistakes fixed','2 errores corregidos')),'the end');await shot(p,'7end');
  await p.click('[data-k=gap]');await p.click('[data-k=res]');await p.waitForTimeout(300);await p.locator('[data-k=gap]').scrollIntoViewIfNeeded();ok(await p.locator('.ogC').count()>=1&&await p.locator('.ogF').count()>=2,'the two other lists unfold');await p.evaluate(()=>{document.querySelector('#ogBody').scrollTop=250;});await shot(p,'8more');
  await p.locator('.ogC [data-o=board]').first().click();await p.waitForTimeout(400);ok(await X(p,"ply===6&&line[5]==='h6'")&&!await p.isVisible('#ogOv'),'Choose my answer: on the board');await shot(p,'9answer');
  await open(p);ok((await txt(p)).includes(T('No mistakes to fix','No hay errores que corregir')),'fixed ones stay fixed');
  await X(p,"(()=>{const a=JSON.parse(localStorage.getItem('ot.games'));a.unshift({...a[0],id:'new',t:Date.now()+1000,san:'e4 e5 Nf3 Nc6 Bc4 Bc5 d4 exd4'.split(' ')});localStorage.setItem('ot.games',JSON.stringify(a));})()");
  await p.keyboard.press('Escape');await open(p);ok((await txt(p)).includes(T('0 of 1','0 de 1')),'wrong again in a later game: it comes back');
  await tap(p,'c2','c3');await p.click('[data-o=line]');await p.waitForTimeout(1200);ok(await X(p,"!!drill&&round.total===1&&drill.target.id==='mine1'"),'Practice the whole line: that one line');await p.context().close();
  p=await page([],[]);await open(p);ok((await txt(p)).includes(T('First, save some moves','Primero, guarda jugadas')),'nothing saved: says what to do');await shot(p,'0empty');await p.click('[data-o=libs]');await p.waitForSelector('#lbCs .tpC');await p.context().close();
  p=await page(LN,[]);await open(p);ok((await txt(p)).includes(T('No games yet','Aún no hay partidas')),'no games: says so');await p.context().close();
  ok(!er.length,'no errors '+er.slice(0,3));console.log('FAILS',F);await b.close();process.exit(F?1:0);})();
