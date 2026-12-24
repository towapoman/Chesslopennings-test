# Builds the tree of lines of each opening. python crawl.py <work folder> <stockfish.exe> [id id…]
# Moves: master games since 2010 (Lichess's masters explorer). Checked with the engine: Lichess's saved evaluations, or Stockfish here when there is none.
# Replies that amateurs play a lot (the app's own book, book/*.json) are added even if masters do not play them, with the best answer.
import sys,os,json,time,asyncio,sqlite3,threading,http.client,urllib.parse,subprocess
from concurrent.futures import ThreadPoolExecutor
import chess,chess.engine
from openings import O
W,SF,ONLY=sys.argv[1],sys.argv[2],set(sys.argv[3:]);HERE=os.path.dirname(os.path.abspath(__file__));os.makedirs(W+'/raw',exist_ok=True)
UA={'User-Agent':'chess-openings-builder/1.0'};SINCE=2010
DB=sqlite3.connect(W+'/cache.db',check_same_thread=False,timeout=60);DB.execute('pragma journal_mode=wal');DB.execute('pragma synchronous=off');DB.execute('create table if not exists c(k text primary key,v text)');DL=threading.Lock()
def cget(k):
    with DL:r=DB.execute('select v from c where k=?',(k,)).fetchone()
    return json.loads(r[0]) if r else None
def cput(k,v):
    with DL:DB.execute('insert or replace into c values(?,?)',(k,json.dumps(v)));DB.commit()
class Net:
    """one site: one request at a time, as Lichess asks, on a connection that stays open"""
    def __init__(s,host,gap):s.l=threading.Lock();s.host=host;s.gap=gap;s.n=0;s.c=None;s.t=0
    def get(s,u):
        with s.l:
            for i in range(30):
                t=time.time()
                try:
                    if s.c is None:s.c=http.client.HTTPSConnection(s.host,timeout=40)
                    s.c.request('GET',u,headers=UA);r=s.c.getresponse();d=r.read()
                    if r.status in (200,404):s.n+=1;s.t+=time.time()-t;time.sleep(s.gap);return json.loads(d) if r.status==200 else None
                    print('  http',r.status,s.host,flush=True);time.sleep(65 if r.status==429 else 5*(i+1))
                except Exception as e:s.c=None;print('  net',repr(e),flush=True);time.sleep(1+4*i)
        raise RuntimeError('no answer '+u)
EXP,CLD=Net('explorer.lichess.ovh',.03),Net('lichess.org',.05)
key=lambda b:' '.join(b.fen(en_passant='legal').split(' ')[:4])
def masters(b):
    k='m|'+key(b);v=cget(k)
    if v is None:
        j=EXP.get(f'/masters?since={SINCE}&moves=14&topGames=3&fen='+urllib.parse.quote(b.fen()))
        v={'mv':[[m['san'],m['white'],m['draws'],m['black']] for m in j['moves']],'tg':[[g['id'],g['white']['name'],g['white']['rating'],g['black']['name'],g['black']['rating'],g['year'],g['winner']] for g in j.get('topGames',[])]};cput(k,v)
    return v
ENG=None;EL=threading.Lock();NE=[0]
def ask(e,b,nodes):
    '''the engine's answer, or TimeoutError: if its process dies in the middle, the library can wait for ever'''
    o=[];t=threading.Thread(target=lambda:o.append(e.analyse(b,chess.engine.Limit(nodes=nodes),multipv=4)),daemon=True);t.start();t.join(120)
    if not o:raise TimeoutError('engine')
    return o[0]
def local(b,nodes):
    global ENG
    with EL:
        for i in range(8):# a busy computer can take long to start it
            try:
                if ENG is None:ENG=chess.engine.SimpleEngine.popen_uci(SF,creationflags=subprocess.BELOW_NORMAL_PRIORITY_CLASS|subprocess.CREATE_NO_WINDOW,timeout=240);ENG.configure({'Threads':2,'Hash':64})
                r=ask(ENG,b,nodes);NE[0]+=1;break
            except (TimeoutError,chess.engine.EngineError,asyncio.CancelledError) as e:print('  engine',repr(e),flush=True);ENG=None;time.sleep(5)
    return [[b.san(x['pv'][0]),x['score'].white().score(mate_score=10000)] for x in r if x.get('pv')]
def evals(b,deep=False):
    '''[[move, centipawns for White]…], best first'''
    if not any(b.legal_moves):return []
    k='e|'+key(b);v=cget(k)
    if deep and v and v[-1][0]=='':v=None# only looked at quickly before
    if v is None:
        j=CLD.get('/api/cloud-eval?multiPv=5&fen='+urllib.parse.quote(b.fen()));v=[]
        for p in (j or {}).get('pvs',[]):
            try:m=b.parse_uci(p['moves'].split(' ')[0]);v.append([b.san(m),p['cp'] if 'cp' in p else (10000 if p['mate']>0 else -10000)])
            except ValueError:pass
        if not v or j.get('depth',0)<18:v=local(b,1200000 if deep else 200000);v+=[] if deep else [['',0]]
        cput(k,v)
    return [x for x in v if x[0]]
def val(b):# value for White
    if b.is_checkmate():return -10000 if b.turn else 10000
    v=evals(b);return v[0][1] if v else 0
def loss(b,san):
    s=1 if b.turn else -1;v=evals(b);d=dict(v);best=v[0][1]*s
    if san in d:return best-d[san]*s
    b.push_san(san);x=val(b)*s;b.pop();return max(0,best-x)
SH={};SL=threading.Lock()
def book(b):
    k=' '.join(b.fen().split(' ')[:3])+' -';h=0x811c9dc5
    for c in k:h=((h^ord(c))*0x01000193)&0xffffffff
    i=h%128
    with SL:
        if i not in SH:SH[i]=json.load(open(f'{HERE}/../../book/{i:03d}.json',encoding='utf8'))
    return SH[i].get(k) or []
TH,FEW=.0025,3# a reply is in if it comes up at least once every 400 games of the opening; how many answers after a mistake
class Tree:
    def __init__(s,op,th):s.op,s.th,s.own,s.seen,s.n=op,th,op['side']=='w',{},0;s.tol=70 if op.get('gambit') else 35
    def node(s,san,b,**kw):return dict(m=san,**kw,c=[])
    def mine(s,b,reach,dec,few=0):
        M=masters(b);tot=sum(sum(x[1:]) for x in M['mv']);C=[(x,sum(x[1:])) for x in M['mv']];out=[]
        need=max(15,tot*.08)
        good=[(x,n) for x,n in C if n>=need and loss(b,x[0])<=s.tol] if not few else []
        if good:
            best=good[0];pick=[best];k=3 if dec<3 else 2 if dec<5 else 1
            for x,n in good[1:]:
                if len(pick)<k and n>=100 and n/tot>=(.15 if dec<3 else .25) and reach>=.05:pick.append((x,n))
            for i,(x,n) in enumerate(pick):out.append((x[0],dict(n=n,p=round(n/tot,3),r=x[1:],src='m')))
        else:
            v=evals(b,True)
            if not v:return []
            sv=1 if b.turn else -1;near=[m for m,c in v if (v[0][1]-c)*sv<=15];cnt={x[0]:n for x,n in C}
            m=max(near,key=lambda q:cnt.get(q,0));n=cnt.get(m,0);out.append((m,dict(n=n,p=round(n/tot,3) if tot else 0,src='e')))
        return out
    def go(s,b,ply,reach,dec,few=0):
        '''children of the position on the board'''
        if b.is_game_over():return []
        out=[]
        if b.turn==s.own:
            for i,(san,kw) in enumerate(s.mine(b,reach,dec,few)):
                nd=s.node(san,b,**kw);b.push_san(san);k=key(b)
                if k in s.seen:nd['tr']=1;s.n+=1
                else:s.seen[k]=1;nd['c']=s.go(b,ply+1,reach*(1 if i==0 else .6),dec+1,few and few+1)
                if not nd['c']:
                    nd['ev']=val(b)*(1 if s.own else -1);nd['tg']=masters(b)['tg'][:2]
                    if not nd.get('tr'):s.n+=1
                b.pop();out.append(nd)
            return out
        if few>FEW or ply>=s.max:return []
        M=masters(b);C=[(x,sum(x[1:])) for x in M['mv']];tot=sum(n for _,n in C)
        A=book(b);at=sum(x[1] for x in A);am={x[0]:x[1]/at for x in A} if at>=300 else {}
        if few or tot<40 and not am:return s.on(b,ply,reach,dec,few,C,tot,A,at)
        P={}
        for x,n in C:
            p=n/tot
            if tot>=40 and n>=15 and (p>=.05 or n>=40 and p>=.03) and reach*p>=s.th:P[x[0]]=(x,n,p)
        if tot>=40 and not P and C[0][1]>=15:P[C[0][0][0]]=(C[0][0],C[0][1],C[0][1]/tot)
        for m,q in am.items():
            if m not in P and ply<16 and q>=.08 and reach*q>=s.th*1.6:
                x=next((c for c in C if c[0][0]==m),([m,0,0,0],0));P[m]=(x[0],x[1],x[1]/tot if tot else 0)
        for m,(x,n,p) in sorted(P.items(),key=lambda t:-t[1][1]):
            nd=s.node(m,b,n=n,p=round(p,3),r=x[1:],a=round(am.get(m,0),3));ls=loss(b,m)
            if ls>=80:nd['bad']=min(ls,999)
            nd['ls']=min(ls,999);b.push_san(m);nd['c']=s.go(b,ply+1,reach*max(p,am.get(m,0)*.6),dec,int(n<60 and p<.05));b.pop()
            if nd['c']:out.append(nd)
        return out or s.on(b,ply,reach,dec,few,C,tot,A,at)
    def on(s,b,ply,reach,dec,few,C,tot,A,at):
        '''few games from here, or a mistake to punish: only the most played reply, so that the line does not stop halfway'''
        if ply>=s.max-(0 if few else 6) or val(b)*(1 if s.own else -1)>=400:return []
        if tot>=10 and C[0][1]>=5:m,n,r=C[0][0][0],C[0][1],C[0][0][1:]
        elif at>=30:m,n,r=max(A,key=lambda x:x[1])[0],0,[0,0,0]
        else:return []
        am=next((x[1]/at for x in A if x[0]==m),0) if at>=30 else 0
        nd=s.node(m,b,n=n,p=round(n/tot,3) if tot else 0,r=r,a=round(am,3));ls=loss(b,m);nd['ls']=min(ls,999)
        if ls>=80:nd['bad']=min(ls,999)
        b.push_san(m);nd['c']=s.go(b,ply+1,reach*max(n/tot if tot else 0,am),dec,few);b.pop();return [nd] if nd['c'] else []
    def run(s):
        R=[]
        for rt in s.op['roots']:
            b=chess.Board()
            for m in rt:b.push_san(m)
            s.max=min(34,max(28,len(rt)+14));R.append(dict(root=rt,c=s.go(b,len(rt),1,0)))
        return R
def leaves(c):return sum(leaves(x['c']) if x['c'] else 1 for x in c)
def do(op):
    f=f"{W}/raw/{op['id']}.json"
    if os.path.exists(f):return
    t=time.time();th=op.get('th') or TH;T=Tree(op,th);R=T.run();n=sum(leaves(r['c']) for r in R)# no limit on how many
    json.dump(dict(op=op,th=th,n=n,trees=R),open(f,'w'),separators=(',',':'))
    print(f"{op['id']:22} {n:4} lines th {th:.4f} {time.time()-t:5.0f}s  explorer {EXP.n} {EXP.t/max(1,EXP.n):.2f}s cloud {CLD.n} {CLD.t/max(1,CLD.n):.2f}s engine {NE[0]}",flush=True)
if __name__=='__main__':
    L=[x for x in O if not ONLY or x['id'] in ONLY]
    with ThreadPoolExecutor(4) as ex:
        for f in [ex.submit(do,x) for x in L]:
            try:f.result()
            except Exception as e:
                import traceback;traceback.print_exc()
    print('DONE',flush=True);os._exit(0)# not waiting for an engine that hangs
