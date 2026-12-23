// Puzzles from my games (Learn): which positions, no repeats, best move, another good move, the bad one, solved ones stay out, nothing else is touched, link to the game.
// node t327mypuzzles.js <port> pc|phone|land [es|en]   (SHOTS=folder for pictures)
const {chromium,devices}=require('playwright');const D=process.env.SHOTS;(async()=>{const [,,port='8811',m='phone',lang='es']=process.argv;const b=await chromium.launch();let F=0;const ok=(v,t)=>{console.log((v?'ok   ':'FAIL ')+t);if(!v)F++;};
const c=await b.newContext({...(m==='pc'?{viewport:{width:1366,height:768}}:m==='land'?devices['Pixel 5 landscape']:devices['Pixel 5']),serviceWorkers:'block'}),p=await c.newPage(),er=[];p.setDefaultTimeout(15000);p.on('pageerror',e=>/Access is denied/.test(e)||er.push(String(e)));
const w=n=>p.waitForTimeout(n),E=lang==='en',shot=n=>D&&p.screenshot({path:`${D}/my_${n}_${m}_${lang}.png`});
await c.addInitScript(l=>localStorage.setItem('ot.lang',l),lang);
const home=async()=>{await p.goto('about:blank');await p.goto(`http://localhost:${port}/`);await w(1200);await p.evaluate(()=>{const l=document.querySelector('#landing');if(l.open)l.close();});await w(300);};
await home();
/* a report by hand: j = kinds, best = {ply: move}, ev = {position: centipawns} */
await p.evaluate(()=>{
  const rep=(san,j,best,ev)=>{const c=x=>String.fromCharCode(48+'abcdefgh'.indexOf(x[0])+8*(x[1]-1));return {v:2,j,k:j.replace(/\./g,'g'),ph:[san.length,san.length],op:[80,80],mi:null,en:null,
    b:Array.from({length:san.length+1},(_,i)=>best[i]?c(best[i])+c(best[i].slice(2)):'  ').join(''),s:Array.from({length:san.length+1},(_,i)=>Math.round(((ev[i]??30)+1000)*1295/2000).toString(36).padStart(2,'0')).join('')};};
  const S=['e4','e5','Nf3','Nc6','Bc4','Nd4','Nxe5','Qg5','Nxf7','Qxg2'];
  const g=(id,t,o)=>({id,t,src:'direct',san:S,w:'Yo',b:'Rival <b>',res:'0-1',col:'w',acc:[50,90],...o});
  const a=[
    g('g1',5000,{rep:rep(S,'......b.b.',{6:'f3d4',8:'c4f7'},{6:60,7:-120,8:-120,9:-600,10:-700})}),
    g('g2',4000,{rep:rep(S,'......b...',{6:'f3d4'},{6:60,7:-120})}),                       /* the same position again */
    g('g3',3000,{san:['e4','e5','Qh5','Nf6','a3','d6'],rep:rep(['e4','e5','Qh5','Nf6','a3','d6'],'..i.b.',{2:'g1f3',4:'h5e5'},{2:30,4:80,5:-500})}), /* the inaccuracy does not count */
    g('g4',2000,{san:['d4','d5','c4','a6','Nc3','a5'],rep:rep(['d4','d5','c4','a6','Nc3','a5'],'...m.m',{3:'e7e6',5:'g8f6'},{3:20,4:140,5:900,6:1000}),col:'b',w:'Otro',b:'Yo'}), /* the second one: already lost */
    g('g5',1000,{san:['d4','d5'],acc:undefined}),
    {id:'g6',t:500,src:'import',san:S,w:'A',b:'B',rep:rep(S,'......b...',{6:'f3d4'},{})},      /* not mine */
    g('g7',400,{rep:{v:2,j:'mb'}}),g('g8',300,{rep:{v:2,j:'..b...',b:'zzzzzzzzzzzzzz',s:'zz'},san:['e4','xx']})];
  localStorage.setItem('ot.games',JSON.stringify(a));localStorage.setItem('ot.pzHist','[{"id":"abc","res":"no","fen":"x","mv":"y","r":1500,"t":1}]');localStorage.setItem('ot.pzR','1500');});
await home();
const snap=()=>p.evaluate(()=>JSON.stringify(Object.keys(localStorage).filter(k=>/^ot\.(pz|games)/.test(k)).sort().map(k=>[k,localStorage[k]])));const was=await snap();
const learn=async()=>{await p.evaluate(()=>document.querySelector('#appNav [data-tab=learn]').click());await w(500);},card=()=>p.innerText('[data-action=mine]');
await learn();let t=await card();ok(E?/Puzzles from my games[\s\S]*Mistakes you made in your games · 4 to solve/.test(t):/Puzles de mis partidas[\s\S]*Errores que cometiste en tus partidas · 4 por resolver/.test(t),'the card: '+t.replace(/\n/g,' | '));
await p.locator('[data-action=mine]').scrollIntoViewIfNeeded();await shot('card');
const sq=async s=>{const r=await p.evaluate(s=>{const e=document.querySelector(`#pzBoard [data-s=${s}]`).getBoundingClientRect();return [e.x+e.width/2,e.y+e.height/2];},s);await p.mouse.click(...r);await w(120);},mv=async u=>{await sq(u.slice(0,2));await sq(u.slice(2));},
  msg=()=>p.innerText('#pzMsg'),info=()=>p.innerText('#pzInfo'),done=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('ot.myPz')||'[]').length),next=async()=>{await p.click('#pzNext');await w(1000);},
  judged=()=>p.waitForFunction(()=>!/Checking|Comprobando/.test(document.querySelector('#pzMsg').textContent),null,{timeout:20000});
await p.click('[data-action=mine]');await w(1100);t=await info();ok(/Rival <b>/.test(t)&&/4/.test(t)&&!/Nxe5/.test(t),'who and which move, without the bad move: '+t);ok(/Unrated|Sin puntuación/.test(await p.innerText('#pzR')),'unrated');await shot('play');
/* 1: the bad move, then the best one */
await mv('f3e5');ok(/Not the move|No es/.test(await msg()),'the bad move again: no ('+await msg()+')');await w(700);await mv('f3d4');await w(500);ok(await done()===0,'solved after a miss: it will come back');t=await info();ok(/Nxe5\?\?/.test(t)&&/View game|Ver partida/.test(t),'afterwards: what you played and the link '+t.replace(/\n/g,' | '));
await p.click('#pzRetry');await w(1000);await mv('f3d4');await w(400);ok(await done()===0,'Retry does not count either');
/* 2: g1, move 5: clean */
await next();await mv('c4f7');await w(400);ok(await done()===1,'the best move: solved and saved ('+await msg()+')');
/* 3: Qxe5 is the best; d3 leaves nothing hanging but loses the pawn's gain; a real blunder is refused by the engine */
await next();await mv('h5g6');await judged();ok(/Not the move|No es/.test(await msg()),'a different bad move: the engine says no ('+await msg()+')');ok(await p.evaluate(()=>!!document.querySelector('#pzBoard [data-s=h5] .wQ')),'and the piece goes back');await w(700);
/* 4: ...e6 is the best; ...c6 is as good */
await next();ok(await p.evaluate(()=>document.querySelector('#pzBoard').firstElementChild.dataset.s==='h1'),'Black at the bottom');await mv('c7c6');await judged();t=await msg();ok(/(Good move! The best was|¡Buena jugada! La mejor era) e6/.test(t),'another good move counts: '+t);ok(await done()===2,'and is saved');await shot('good');
ok(await snap()===was,'rating, history, seen and games untouched');
await p.click('#pzMyGo');await w(900);ok(await p.evaluate(()=>document.body.classList.contains('grv')&&document.querySelector('#pzOv').hidden&&!!document.querySelector('#board>[data-s=a6] .bP')&&!document.querySelector('#board>[data-s=c3] .wN')),'View game: that game, at that move');await shot('game');
await learn();ok(/· 2 /.test(await card()),'two left: '+(await card()).replace(/\n/g,' | '));
/* closing while the engine is checking */
await p.click('[data-action=mine]');await w(1100);await mv('d2d3');await p.click('#pzClose');await w(400);await p.click('[data-action=mine]');await w(1100);ok(await p.evaluate(()=>!document.querySelector('#pzOv').hidden&&!!document.querySelector('#pzBoard [data-s=d2] .wP')),'closed while checking: it opens again');
await mv('f3d4');await w(400);ok(await done()===3,'and works');
/* damaged data */
await p.evaluate(()=>{localStorage.setItem('ot.myPz','{"a":1}');});await home();await learn();ok(/· 4 /.test(await card()),'damaged list: starts again');
await p.evaluate(()=>{localStorage.setItem('ot.games','[]');});await home();await learn();ok(/No puzzles from your games yet|Aún no hay puzles de tus partidas/.test(await card()),'without games');
/* many games: time */
await p.evaluate(()=>{const S='e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Nb8 d4 Nbd7 Nbd2 Bb7 Bc2 Re8 Nf1 Bf8 Ng3 g6 a4 c5 d5 c4 Bg5 h6 Be3 Nc5 Qd2 h5 Bg5 Be7 Bh6 Nh7 Rf1 Bf8 Bxf8 Rxf8'.split(' '),n=S.length;
  localStorage.setItem('ot.games',JSON.stringify(Array.from({length:300},(_,i)=>({id:'m'+i,t:9e5-i,src:'direct',san:S,w:'Yo',b:'R',col:'w',res:'*',acc:[1,1],rep:{v:2,j:'.'.repeat(n-2-i%9*2)+'b'+'.'.repeat(1+i%9*2),b:'67'.repeat(n+1),s:'i0'.repeat(n+1),k:'g'.repeat(n)}}))));});
await home();const T0=Date.now();await learn();await p.waitForFunction(()=>/\d|No puz|Aún/.test(document.querySelector('[data-action=mine] small').textContent),null,{timeout:60000});console.log('     300 games: '+(Date.now()-T0)+' ms');
await home();await learn();const T1=Date.now();await p.click('[data-action=mine]');await p.waitForFunction(()=>!document.querySelector('#pzOv').hidden);const T2=Date.now()-T1;ok(T2<2500,'the first one opens without waiting for them all: '+T2+' ms');await w(5000);ok(await p.evaluate(()=>/Siguiente|Next/.test(document.querySelector('#pzNext').textContent)),'and the rest join it');
ok(!er.length,'no errors '+er);console.log('FAILS',F);await b.close();process.exit(F?1:0);})().catch(e=>{console.log('CRASH',e.message.slice(0,500));process.exit(1);});
