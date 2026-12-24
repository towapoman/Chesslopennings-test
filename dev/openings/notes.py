# Wikibooks page (wikitext) -> a short note: the page's own first paragraphs, word for word, without its marks. Nothing is written or changed here.
import re,html,json,chess
NOT={'++-':'+−','+-':'+−','-+':'−+','--++':'−+','+/-':'±','+/−':'±','-/+':'∓','+=':'⩲','=+':'⩱','=':'=','+':'±','-':'∓','++':'+−','--':'−+','∞':'∞','unclear':'∞'}
def templates(t):
    # innermost first; only the ones that stand for a sign or a word are kept
    def one(m):
        p=[x.strip() for x in m.group(1).split('|')];n=p[0].lower().replace('_',' ')
        if n in('chess/not','chesspunc','chess/punc'):return NOT.get(p[1],p[1]) if len(p)>1 else ''
        if n in('w','wikipedia-inline'):return p[-1]
        if n in('quote',):return p[1] if len(p)>1 else ''
        return ''
    for _ in range(12):
        n=re.sub(r'\{\{([^{}]*)\}\}',one,t)
        if n==t:break
        t=n
    return t
STOP=re.compile(r'^(theory table|theory|references?|see also|external links?|further reading|notes?|footnotes?|statistics|move table|table|bibliography|sources?|history|all possible|other possible)',re.I)
def clean(t):
    t=re.sub(r'<!--.*?-->','',t,flags=re.S);t=re.sub(r'<ref[^>/]*/>','',t);t=re.sub(r'<ref.*?</ref>','',t,flags=re.S|re.I)
    t=re.sub(r'<(table|gallery|math|div)\b.*?</\1>','',t,flags=re.S|re.I)
    t=templates(t);t=re.sub(r'\{\|.*?\|\}','',t,flags=re.S)
    t=re.sub(r'\[\[(?:File|Image|Category|Datei)[^\[\]]*(?:\[\[[^\]]*\]\][^\[\]]*)*\]\]','',t,flags=re.I)
    t=re.sub(r'\[\[[^\]|]*\|([^\]]*)\]\]',r'\1',t);t=re.sub(r'\[\[([^\]]*)\]\]',lambda m:m.group(1).rstrip('/').split('/')[-1],t)
    t=re.sub(r'\[https?://\S+ ([^\]]*)\]',r'\1',t);t=re.sub(r'\[?https?://\S+\]?','',t)
    t=re.sub(r"'{2,}",'',t);t=re.sub(r'<br\s*/?>','\n',t,flags=re.I);t=re.sub(r'</?[a-z][^>]*>','',t,flags=re.I);t=re.sub(r'__[A-Z]+__','',t)
    t=re.sub(r' ?\(see [^)]*(?:section|table|diagram)[^)]*\)','',t,flags=re.I)
    return html.unescape(t).replace('\u00a0',' ').replace('\u200b','').replace('О-О','O-O')
SANW=re.compile(r'\d+\.+|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#!?]*|O-O(?:-O)?[+#!?]*')
def good(x,e):
    '''can the text end here? Not after an abbreviation, a move with ! or ?, or inside brackets'''
    y=x[:e].rstrip();return not re.search(r'\b(e\.g|i\.e|etc|vs|v|cf|\d+)\.$',y) and not re.search(r'(?:[a-h][1-8]|O-O|=[QRBN])[+#]?[!?]+$',y) and y.count('(')<=y.count(')')
def paras(src):
    t=clean(src);out=[];skip=False;run=False
    for ln in t.split('\n'):
        ln=ln.strip();join=run;run=False;h=re.match(r'^(=+)\s*(.*?)\s*=+$',ln)
        if h:
            if STOP.match(re.sub(r'^[\d.]+\s*','',h.group(2)).strip()):skip=True
            elif len(h.group(1))<=2 or skip:skip=bool(STOP.match(h.group(2)))
            if not skip and len(h.group(1))>2:out.append(('h',h.group(2)))
            continue
        if skip or not ln or JUNK.search(ln):continue
        plain=ln[0] not in '*#:;|!{}'
        ln=re.sub(r'^[*#:;]+\s*','• ' if ln[0] in '*#' else '',ln);ln=re.sub(r'\s+',' ',ln).strip()
        if len(ln)<3 or ln[0] in '|!}{' :continue
        if not re.search(r'[a-z]{2}',SANW.sub('',re.sub(r'^(• )?moves?( so far)?:','',ln,flags=re.I))):continue# only a list of moves
        if re.fullmatch(r'(• )?\d+\.+ ?\S+: [^.]{0,60}\S* ?\d+\.\S+',ln):continue# a link to another page
        if join and plain and out and out[-1][0]=='p':out[-1]=('p',out[-1][1]+' '+ln)
        else:out.append(('p',ln))
        run=plain
    # what introduced a diagram that is not here: 'followed by', 'with …'
    R=[]
    for i,(k,x) in enumerate(out):
        if k=='p' and not x.startswith('• ') and not(i+1<len(out) and out[i+1][1].startswith('• ')):
            x=re.sub(r'[:,]? (?:with|by|by playing)$','.',x)
            if x[0].islower() and not re.match(r'[a-h]\d|[a-h]x',x):continue
            if not re.search(r'[.!?:)\]"”’»±∓−⩲⩱∞=…]$',x) and not OKEND.search(x) or len(x)<60 and re.search(r'[a-z]{4}$',x):
                e=[m.end() for m in END.finditer(x) if good(x,m.end())]
                if not e:continue
                x=x[:e[-1]].strip()
        R.append((k,x))
    return R
JUNK=re.compile(r'^When contributing to this Wikibook',re.I)
OKEND=re.compile(r'(?:[a-h][1-8]|O-O|[a-z]{4,})[+#!?]*$')
END=re.compile(r'(?<=[a-z)\]"”’0-9+#!?=∞±∓−])[.!?]["”)]?\s+(?=[A-Z"“•])')
def short(src,limit=620):
    '''paragraphs from the start, up to the limit; the last one is cut at the end of a sentence'''
    P=paras(src);out=[];n=0;cut=False
    for i,(k,x) in enumerate(P):
        if k=='h':
            if n:# a new section: only if there is little so far
                if n>260:cut=True;break
            continue
        if n+len(x)<=limit:out.append(x);n+=len(x)+1;continue
        room=limit-n;ends=[m.end() for m in END.finditer(x) if m.end()<=room and good(x,m.end())]
        if ends and (ends[-1]>80 or not out):out.append(x[:ends[-1]].strip())
        elif not out:
            e=[m.end() for m in END.finditer(x) if good(x,m.end())]
            out.append(x[:e[0]].strip() if e and e[0]<limit*1.6 else '')
        cut=True;break
    while out and (out[-1].endswith(':') or not out[-1]):out.pop();cut=True
    return '\n'.join(out),cut
ROOTS=set()
def roots():
    from openings import O
    for o in O:
        for r in o['roots']:
            b=chess.Board()
            for m in r:b.push_san(m)
            ROOTS.add(' '.join(b.fen(en_passant='legal').split(' ')[:4]))
def pages(P):
    '''position -> (title, page) for every page whose moves can be played; the longest text wins'''
    M={};roots()
    for t,p in P.items():
        if p['redir'] or not t.startswith('Chess Opening Theory/1.'):continue
        b=chess.Board();ok=True
        for s in t.split('/')[1:]:
            for m in re.sub(r'\d+\.+','',s).split():
                try:b.push_san(m.strip('!?'))
                except ValueError:ok=False;break
            if not ok:break
        if not ok:continue
        k=' '.join(b.fen(en_passant='legal').split(' ')[:4]);x,c=short(p['t'],620 if k in ROOTS else 480)# the text of an opening's own page can be longer
        if len(x)<40:continue
        if k not in M or len(x)>len(M[k]['x']):M[k]=dict(t=t,rev=p['rev'],x=x,cut=c)
    return M
if __name__=='__main__':
    import sys
    P=json.load(open(sys.argv[1]+'/wiki.json',encoding='utf8'));M=pages(P);print(len(M),'positions with a note',sum(len(v['x']) for v in M.values()))
    json.dump(M,open(sys.argv[1]+'/pages.json','w',encoding='utf8'),ensure_ascii=False)
    import random;random.seed(int(sys.argv[2]) if len(sys.argv)>2 else 1)
    for k in random.sample(sorted(M),14):print('\n#',M[k]['t'][21:],'(cut)' if M[k]['cut'] else '');print(M[k]['x'])
