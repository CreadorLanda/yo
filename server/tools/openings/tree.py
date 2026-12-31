import chess,chess.pgn,chess.engine,json,math,heapq,sys,os,time,glob
from multiprocessing import Pool
from feat import feats,N
W=json.load(open('style.json')); F=os.environ['PGN']
E=None
def init(): global E; E=chess.engine.SimpleEngine.popen_uci('/usr/games/stockfish'); E.configure({'Hash':48})
def look(a):
    fen,k,nodes=a; b=chess.Board(fen); I=E.analyse(b,chess.engine.Limit(nodes=nodes),multipv=min(k,b.legal_moves.count())); return fen,[(i['pv'][0].uci(),i['score'].pov(b.turn).score(mate_score=5000)) for i in I if i.get('pv')]
epd=lambda b:' '.join(b.fen(en_passant='legal').split()[:4])
eco={}; 
for f in 'abcde':
    for l in open(f+'.tsv').read().split('\n')[1:]:
        if not l: continue
        b=chess.Board(); 
        for t in l.split('\t')[2].split():
            if t.endswith('.'): continue
            m=b.parse_san(t); eco.setdefault(epd(b),{}).setdefault(m.uci(),0); eco[epd(b)][m.uci()]+=1; b.push(m)
mine={};opp={}
f=open(F)
while (g:=chess.pgn.read_game(f)):
    if 'Variant' in g.headers: continue
    w=g.headers['White']==os.environ['PLAYER']; b=g.board()
    for m in list(g.mainline_moves())[:24]:
        d=(mine if b.turn==w else opp).setdefault(epd(b),{}); d[m.uci()]=d.get(m.uci(),0)+1; b.push(m)
C=json.load(open('cache.json')) if os.path.exists('cache.json') else {}
def choose(b,I):
    top=I[0][1]; own=mine.get(epd(b),{}); nm=eco.get(epd(b),{}); out=[]
    for u,s in I:
        loss=top-s; k=own.get(u,0)
        if loss>(45 if k else 32) or (loss>12 and s<(-60 if b.turn==chess.BLACK else -15)): continue
        m=chess.Move.from_uci(u); z=-W['cp']*loss/50+sum(W[n]*v for n,v in zip(N,feats(b,m)))+(1.1+.5*k if k else 0)+(.35 if u in nm else 0)
        out.append((z,u,loss,s,k))
    M=max(o[0] for o in out); p=[(math.exp(1.3*(o[0]-M)),)+o[1:] for o in out]; t=sum(x[0] for x in p); p=sorted(((x[0]/t,)+x[1:] for x in p),reverse=True); p=[x for x in p[:3] if x[0]>=.15]; t=sum(x[0] for x in p)
    return [(x[0]/t,)+x[1:] for x in p]
def main(side,limit,tmax):
    t0=time.time(); book={}; heap=[(-1.,0,chess.STARTING_FEN)]; seen={}; n=1
    with Pool(int(os.environ.get('PROCS','3')),init) as P:
        while heap and len(book)<limit and time.time()-t0<tmax:
            batch=[]
            while heap and len(batch)<45:
                pr,_,fen=heapq.heappop(heap); 
                if fen in seen: continue
                seen[fen]=1; batch.append((-pr,fen))
            need=[(fen,(7 if chess.Board(fen).turn==side else 4),(240000 if chess.Board(fen).turn==side else 90000)) for _,fen in batch if fen not in C]
            for fen,I in P.imap_unordered(look,need,chunksize=1): C[fen]=I
            for pr,fen in batch:
                b=chess.Board(fen); I=C[fen]
                if not I: continue
                if b.turn==side:
                    if abs(I[0][1])>350: continue
                    ch=choose(b,I); book[epd(b)]=ch; nx=[(u,p) for p,u,*_ in ch]
                else:
                    e=epd(b); w={}
                    for u,c in eco.get(e,{}).items(): w[u]=w.get(u,0)+math.sqrt(c)
                    for i,(u,s) in enumerate(I[:4]):
                        if I[0][1]-s<=150: w[u]=w.get(u,0)+(2,1.2,.8,.5)[i]
                    for u,c in opp.get(e,{}).items(): w[u]=w.get(u,0)+1.5*c
                    t=sum(w.values()); nx=[(u,c/t) for u,c in w.items()]
                for u,p in nx:
                    b.push_uci(u); q=pr*p
                    if b.ply()<=22 and q>3e-5 and not b.is_game_over(): b2=b.copy(stack=False); b2.halfmove_clock=0; b2.fullmove_number=1; ff=b2.fen(en_passant='legal'); heapq.heappush(heap,(-q,n,ff)); n+=1
                    b.pop()
    json.dump(C,open('cache.json','w')); json.dump(book,open('tree-%s.json'%('w' if side else 'b'),'w')); print('side','white' if side else 'black','positions',len(book),'waiting',len(heap),'s',round(time.time()-t0))
if __name__=='__main__':
    main(sys.argv[1]=='w',int(sys.argv[2]),float(sys.argv[3]))
