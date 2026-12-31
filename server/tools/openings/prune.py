# takes away what leads to a position that is already bad with the best answer
import chess,json
from verify import key,name
D=json.load(open('verified.json')); epd=lambda b:' '.join(b.fen(en_passant='legal').split()[:4]); n=0
while True:
    bad={e for e,o in D.items() if max(x[3] for x in o)<-100}
    if not bad: break
    for e in list(D):
        if e in bad: continue
        b=chess.Board(e+' 0 1'); keep=[]
        for x in D[e]:
            b.push_uci(x[1]); hit=any((b.push(m),epd(b) in bad,b.pop())[1] for m in list(b.legal_moves)); b.pop()
            if hit: n+=1
            else: keep.append(x)
        if len(keep)<len(D[e]):
            if keep: D[e]=keep
            else: del D[e]
    for e in bad: D.pop(e,None)
L=[]
for e,o in D.items():
    t=sum(x[0] for x in o); L.append(name(key(chess.Board(e+' 0 1')))+' '+' '.join(f"{x[1]}:{max(1,round(100*x[0]/t))}" for x in o))
json.dump(D,open('pruned.json','w')); open('helio.book','w').write('\n'.join(sorted(L))+'\n'); print('positions',len(L),'moves',sum(len(o) for o in D.values()),'cut',n)
