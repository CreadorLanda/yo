import chess
# What is looked at in a move. A person is described by how much each of these weighs when two moves are as good.
N=['cap','check','castle','castleQ','dev','center','queen','qtrade','kingnear','pawnstorm','retreat','sac','threat','open']
VAL={1:1,2:3,3:3,4:5,5:9,6:0}
def ring(b,c):
    k=b.king(c); return chess.SquareSet(chess.BB_KING_ATTACKS[k])|chess.SquareSet.from_square(k)
def feats(b,m):
    us=b.turn; p=b.piece_at(m.from_square).piece_type; cap=b.is_capture(m); f=dict.fromkeys(N,0.0); K=b.king(not us); fr,to=m.from_square,m.to_square
    f['cap']=float(cap); f['check']=float(b.gives_check(m)); cs=b.is_castling(m); f['castle']=float(cs); f['castleQ']=float(cs and chess.square_file(to)<4 if not b.chess960 else b.is_queenside_castling(m))
    home=0 if us else 7; f['dev']=float(p in(2,3) and chess.square_rank(fr)==home)
    f['center']=float(p==1 and chess.square_file(to) in(3,4) and chess.square_rank(to) in(3,4)); f['queen']=float(p==5)
    v=b.piece_at(to); f['qtrade']=float(p==5 and v is not None and v.piece_type==5)
    r=ring(b,not us); before=sum(len(b.attacks(s)&r) for s in chess.SquareSet(b.occupied_co[us])); b.push(m); after=sum(len(b.attacks(s)&r) for s in chess.SquareSet(b.occupied_co[us]))
    f['kingnear']=(after-before)/3; att=b.attackers(not us,to); 
    if att and not cs:
        low=min(VAL[b.piece_at(a).piece_type] or 99 for a in att); defd=bool(b.attackers(us,to)); gain=VAL[v.piece_type] if v else 0; mine=VAL[b.piece_at(to).piece_type]
        f['sac']=float(mine-gain>=2 and (low<mine or not defd))
    f['threat']=float(any(VAL[b.piece_at(s).piece_type]>VAL[p] for s in b.attacks(to)&chess.SquareSet(b.occupied_co[not us]) if b.piece_at(s).piece_type!=6)); b.pop()
    fwd=(chess.square_rank(to)-chess.square_rank(fr))*(1 if us else -1); f['pawnstorm']=float(p==1 and abs(chess.square_file(to)-chess.square_file(K))<=1 and (chess.square_rank(to) if us else 7-chess.square_rank(to))>=3); f['retreat']=float(p!=1 and p!=6 and fwd<0)
    return [f[n] for n in N]
