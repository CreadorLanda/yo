import os
import chess,chess.pgn,chess.engine,json,io
from concurrent.futures import ProcessPoolExecutor
from feat import feats
F=os.environ['PGN']
def run(t):
    g=chess.pgn.read_game(io.StringIO(t)); w=g.headers['White']==os.environ['PLAYER']; b=g.board(); e=chess.engine.SimpleEngine.popen_uci('/usr/games/stockfish'); out=[]
    for m in g.mainline_moves():
        if b.turn==w and b.legal_moves.count()>1:
            I=e.analyse(b,chess.engine.Limit(nodes=220000),multipv=6); c=[(i['pv'][0],i['score'].pov(b.turn).score(mate_score=3000)) for i in I if i.get('pv')]; top=c[0][1]
            if abs(top)<700:
                S=[(x,s) for x,s in c if top-s<=80]
                if len(S)>1: out.append(dict(ply=b.ply(),v960='Variant' in g.headers,cp=[top-s for _,s in S],f=[feats(b,x) for x,_ in S],hit=next((i for i,(x,_) in enumerate(S) if x==m),-1),san=b.san(m),opts=[b.san(x) for x,_ in S]))
        b.push(m)
    e.quit(); return out
if __name__=='__main__':
    f=open(F); T=[]
    while (g:=chess.pgn.read_game(f)): T.append(str(g))
    with ProcessPoolExecutor(3) as p: R=[x for r in p.map(run,T) for x in r]
    json.dump(R,open('choices.json','w')); print(len(R),sum(x['hit']>=0 for x in R))
