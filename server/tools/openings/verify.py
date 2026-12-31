# deeper look at every move that is not the engine's own first, then the file for the server
import chess,chess.engine,json,hashlib,base64,os
from multiprocessing import Pool
E=None
def init(): global E; E=chess.engine.SimpleEngine.popen_uci('/usr/games/stockfish'); E.configure({'Hash':64})
def deep(a):
    epd,ms=a; b=chess.Board(epd+' 0 1'); best=E.analyse(b,chess.engine.Limit(nodes=700000)); top=best['score'].pov(b.turn).score(mate_score=5000); out=[]
    for p,u,loss,s,k in ms:
        m=chess.Move.from_uci(u)
        v=top if m==best['pv'][0] else E.analyse(b,chess.engine.Limit(nodes=700000),root_moves=[m])['score'].pov(b.turn).score(mate_score=5000)
        if top-v<=(55 if k else 45): out.append((p,u,top-v,v,k))
    if not out: out=[(1.,best['pv'][0].uci(),0,top,0)]
    return epd,out
def key(b):
    s=''.join((b.piece_at(chess.square(f,r)).symbol() if b.piece_at(chess.square(f,r)) else '.') for r in range(7,-1,-1) for f in range(8)); s+='w' if b.turn else 'b'
    s+=''.join(c for c,x in (('K',b.has_kingside_castling_rights(True)),('Q',b.has_queenside_castling_rights(True)),('k',b.has_kingside_castling_rights(False)),('q',b.has_queenside_castling_rights(False))) if x)
    e=b.ep_square if b.has_legal_en_passant() else None; return s+(str((7-chess.square_rank(e))*8+chess.square_file(e)) if e is not None else '-')
name=lambda k:base64.urlsafe_b64encode(hashlib.sha256(k.encode()).digest()[:9]).decode().rstrip('=')
if __name__=='__main__':
    D=json.load(open('verified.json')) if os.path.exists('verified.json') else {}; B={**json.load(open('tree-w.json')),**json.load(open('tree-b.json'))}
    todo=[(e,m) for e,m in B.items() if e not in D]
    with Pool(int(os.environ.get('PROCS','3')),init) as P:
        for i,(e,o) in enumerate(P.imap_unordered(deep,todo,chunksize=2)):
            D[e]=o
            if i%200==0: json.dump(D,open('verified.json','w'))
    json.dump(D,open('verified.json','w')); L=[]; cut=sum(len(B[e])-len(D[e]) for e in B)
    for e in B:
        t=sum(x[0] for x in D[e]); L.append(name(key(chess.Board(e+' 0 1')))+' '+' '.join(f"{x[1]}:{max(1,round(100*x[0]/t))}" for x in D[e]))
    open('helio.book','w').write('\n'.join(sorted(L))+'\n'); print('positions',len(L),'moves',sum(len(D[e]) for e in B),'cut',cut,'worst loss',max(x[2] for e in B for x in D[e]))
