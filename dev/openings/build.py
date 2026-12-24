# raw trees + Wikibooks notes -> openings/index.json and openings/<id>.json, what the app reads.  python build.py <work folder> [--report]
import sys,os,json,re,glob,collections
import chess
from openings import O
from notes import pages
W=sys.argv[1];HERE=os.path.dirname(os.path.abspath(__file__));OUT=HERE+'/../../openings';os.makedirs(OUT,exist_ok=True)
html=open(HERE+'/../../index.html',encoding='utf8').read()
a=html.index('window.NAMES=')+13;NAMES=json.JSONDecoder().raw_decode(html[a:])[0]
WIKI=pages(json.load(open(W+'/wiki.json',encoding='utf8')))
OFF=set(json.load(open(HERE+'/notes-out.json',encoding='utf8')));WIKI={k:w for k,w in WIKI.items() if w['t'] not in OFF}# pages that are wrong at the source
ES=json.load(open(HERE+'/notes-es.json',encoding='utf8')) if os.path.exists(HERE+'/notes-es.json') else {}
key=lambda b:' '.join(b.fen(en_passant='legal').split(' ')[:4]);keyx=lambda b:' '.join(b.fen().split(' ')[:3])+' -'# the app's own key
nm=lambda b:(NAMES.get(keyx(b)) or [None,None])[1]
num=lambda ply,m:f"{ply//2+1}{'.' if ply%2==0 else '...'}{m}"
used={};rep=[]
def join(op):
    '''a line that reaches a position of another line stops there in the tree: it goes on here with that line's main moves, so every line is whole'''
    at={};T=[]
    def go(c,b):
        for x in c:
            b.push_san(x['m'])
            if x['c']:at.setdefault(key(b),x);go(x['c'],b)
            elif x.get('tr'):T.append((x,key(b),b.copy(stack=False),len(b.move_stack)))
            b.pop()
    for t in op['trees']:
        b=chess.Board()
        for m in t['root']:b.push_san(m)
        go(t['c'],b)
    for x,k,b,n in T:
        x['on']=[];was=set()
        while k in at and k not in was and n+len(x['on'])<36:
            was.add(k);y=at[k]
            while y['c']:y=y['c'][0];x['on'].append(y);b.push_san(y['m'])
            k=key(b)
            if not y.get('tr'):break
def walk(op):
    '''every line: moves, the nodes it goes through, how often it comes up, whether it needs one of your other options'''
    own=op['op']['side']=='w';L=[]
    for t in op['trees']:
        def go(c,mv,path,p,alt):
            for i,x in enumerate(c):
                me=(len(mv)%2==0)==own;p2=p if me else p*((x['p']+x['a'])/2 if x.get('a') else x['p']);al=alt or (me and i>0);x['i']=i;m2=mv+[x['m']];pa=path+[x]
                if x['c']:go(x['c'],m2,pa,p2,al)
                else:
                    on=x.get('on') or [];L.append(dict(m=m2+[y['m'] for y in on],path=pa+on,p=p2,alt=al,root=len(t['root']),leaf=on[-1] if on else x,tr=x.get('tr',0)))
        go(t['c'],list(t['root']),[],1/len(op['trees']),False)
    return L
def groups(L,side):
    '''the variations: a set of lines is split where they part, while it is big or where you have several options'''
    own=0 if side=='w' else 1;G=[]
    def lcp(S):
        n=min(len(l['m']) for l in S)
        for i in range(n):
            if len({l['m'][i] for l in S})>1:return i
        return n
    def split(S,at,mv):
        k=lcp(S)
        if len(S)==1 or k>=min(len(l['m']) for l in S):G.append((S,at,mv,0));return
        kids=collections.OrderedDict()
        for l in S:kids.setdefault(l['m'][k],[]).append(l)
        mine=k%2==own
        if not mine and len(S)<=max(7,len(L)//25):G.append((S,at,mv,0));return
        small=[c for c in kids.values() if len(c)==1] if not mine else [];rest=[c for c in kids.values() if not(len(c)==1 and len(small)>1)]
        for c in rest:split(c,k,c[0]['m'][:k+1])
        if len(small)>1:G.append(([c[0] for c in small],k,c[0]['m'][:k] if 0 else small[0][0]['m'][:k],1))
    split(L,L[0]['root'],None);return G
def pos(mv):
    b=chess.Board();P=[]
    for m in mv:b.push_san(m);P.append(b.copy(stack=False))
    return P
index=[]
for op in O:
    f=f"{W}/raw/{op['id']}.json"
    if not os.path.exists(f):continue
    R=json.load(open(f));join(R);L=walk(R)
    if not L:print('NO LINES',op['id']);continue
    seen=set();L=[l for l in L if not(' '.join(l['m']) in seen or seen.add(' '.join(l['m'])))]
    notes={};facts={};out=[];gm={};GR=[];multi=len(R['trees'])>1
    sets=[[l for l in L if l['m'][:len(t['root'])]==t['root']] for t in R['trees']]
    gs=[(g,S) for S in sets if S for g in groups(S,op['side'])]
    for S,at,mv,oth in [g for g,_ in gs]:
        mv=mv or S[0]['m'][:at];P=pos(mv);name=next((nm(b) for b in reversed(P) if nm(b)),None);k0=len(GR)
        
        GR.append(dict(n=name,k=len(mv),o=oth,alt=int(all(l['alt'] for l in S)),p=round(sum(l['p'] for l in S if not l['alt'] or all(x['alt'] for x in S)),4)))
        for l in S:
            P=pos(l['m']);name=next((nm(b) for b in reversed(P) if nm(b)),op['en']);x=l['leaf'];g=(x.get('tg') or [None])[0]
            if g and g[0] not in gm:gm[g[0]]=[g[1],g[2],g[3],g[4],g[5],{'white':1,'black':-1}.get(g[6],0)]
            out.append([' '.join(l['m']),k0,name,int(l['alt']),round(l['p'],4),x.get('ev'),g[0] if g else 0,l['tr']])
            for i,b in enumerate(P):
                if i<l['root']-1:continue
                k=keyx(b);w=WIKI.get(key(b))
                if w and k not in notes:notes[k]=w
                if i>=l['root']:
                    n=l['path'][i-l['root']]
                    if n.get('bad') and k not in facts and n['c']:facts[k]=[n['m'],n['bad'],round(n.get('a') or n['p'],2),n['c'][0]['m']]
    rb=pos(R['trees'][0]['root']);src=sorted({(w['t'],w['rev']) for w in notes.values()});ti={t:i for i,(t,_) in enumerate(src)}
    N={k:[w['x'],ES[w["t"]][1] if w["t"] in ES and ES[w["t"]][0]==w["rev"] else "",ti[w['t']],int(w['cut'])] for k,w in notes.items()}
    for w in notes.values():used[w['t']]=w
    n0=sum(x['n'] for t in R['trees'] for x in t['c'] if not x.get('tr')) or 0
    d=dict(id=op['id'],lines=out,groups=GR,notes=N,src=[[t,r] for t,r in src],facts=facts,games=gm)
    json.dump(d,open(f"{OUT}/{op['id']}.json",'w',encoding='utf8',newline='\n'),ensure_ascii=False,separators=(',',':'))
    index.append(dict(id=op['id'],s=op['side'],c=op['cat'],en=op['en'],es=op['es'],r=[' '.join(t['root']) for t in R['trees']],n=len(out),g=len(GR),t=len(N)))
    rep.append((op['id'],len(out),len(GR),len(N),min((l['leaf'].get('ev') or 0) for l in L),max(len(l['m']) for l in L)))
json.dump(index,open(OUT+'/index.json','w',encoding='utf8',newline='\n'),ensure_ascii=False,separators=(',',':'))
json.dump({t:[w['rev'],w['x']] for t,w in used.items()},open(W+'/used.json','w',encoding='utf8'),ensure_ascii=False)
print(len(index),'openings',sum(r[1] for r in rep),'lines',len(used),'notes',sum(len(w['x']) for w in used.values()),'chars',sum(os.path.getsize(f) for f in glob.glob(OUT+'/*.json'))//1024,'KB')
if '--report' in sys.argv:
    for r in rep:print('%-20s lines %3d groups %2d notes %3d worst %5d plies %d'%r)
