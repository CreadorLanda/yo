import json,numpy as np
from feat import N
R=[r for r in json.load(open('choices.json')) if r['hit']>=0]; rng=np.random.default_rng(3)
def prep(rs): return [(np.column_stack([-np.array(r['cp'])/50,np.array(r['f'])]),r['hit']) for r in rs]
def fit(D,l2,it=900):
    w=np.zeros(len(N)+1); m=np.zeros_like(w); v=np.zeros_like(w)
    for t in range(1,it+1):
        g=-l2*w; 
        for X,h in D:
            z=X@w; p=np.exp(z-z.max()); p/=p.sum(); g+=X[h]-p@X
        m=.9*m+.1*g; v=.999*v+.001*g*g; w+=.02*(m/(1-.9**t))/(np.sqrt(v/(1-.999**t))+1e-8)
    return w
def score(D,w): 
    ll=[];a=[]
    for X,h in D:
        z=X@w; p=np.exp(z-z.max()); p/=p.sum(); ll.append(np.log(p[h])); a.append(z.argmax()==h)
    return np.mean(ll),np.mean(a)
D=prep(R); idx=rng.permutation(len(D)); 
for l2 in (1,4,12):
    s=[]; e=[]; u=[]
    for k in range(5):
        te=set(idx[k::5]); tr=[D[i] for i in range(len(D)) if i not in te]; t=[D[i] for i in te]; w=fit(tr,l2,350); s.append(score(t,w)); w0=np.zeros_like(w); w0[0]=fit([(X[:,:1]*1.0,h) for X,h in tr] and [(np.column_stack([X[:,0],np.zeros((len(X),len(N)))]),h) for X,h in tr],l2,350)[0]; e.append(score(t,w0)); u.append(np.mean([-np.log(len(X)) for X,h in t]))
    print(l2,'model',np.mean(s,0).round(3),'engine alone',np.mean(e,0).round(3),'by chance',round(np.mean(u),3))
w=fit(D,4); 
B=[fit([D[i] for i in rng.integers(0,len(D),len(D))],4,250) for _ in range(20)]; sd=np.std(B,0)
for n,a,s in sorted(zip(['cp']+N,w,sd),key=lambda x:-x[1]): print(f'{n:10s}{a:+.2f} ±{s:.2f}')
json.dump(dict(zip(['cp']+N,w.round(3).tolist())),open('style.json','w'))
