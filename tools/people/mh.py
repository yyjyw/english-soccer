from pk import *
BM,B=pack('base.pack');TM,Tg=pack('targets.pack')
P0=B['positions'].reshape(-1,3).astype(np.float64)
_c={}
def tgt(n):
    if n in _c: return _c[n]
    o,c,s=TM['targets'][n];i=np.cumsum(Tg['idx'][o:o+c].astype(np.int64))
    v=lambda a:(Tg[a+'lo'][o:o+c].astype(np.uint16)|(Tg[a+'hi'][o:o+c].astype(np.uint16)<<8))
    c16=lambda a:np.cumsum(v(a),dtype=np.uint16).view(np.int16)*s
    _c[n]=(i,np.stack([c16('x'),c16('y'),c16('z')],1).astype(np.float64));return _c[n]
def add(P,n,w):
    if abs(w)<1e-5: return
    i,d=tgt(n);np.add.at(P,i,d*w)
def lv(v,a='min',b='average',c='max'):
    return {b:1-abs(v-.5)*2,(a if v<.5 else c):abs(v-.5)*2}
def human(g='male',race={'caucasian':1},child=0.,muscle=.6,weight=.45,height=.5,prop=.6,mods={}):
    P=P0.copy();G={'male':g,'female':1-g} if not isinstance(g,str) else {g:1.}
    A={'young':1-child,'child':child}
    M={k+'muscle':v for k,v in lv(muscle).items()};W={k+'weight':v for k,v in lv(weight).items()}
    for gg,w1 in G.items():
        for a,w2 in A.items():
            for r,w3 in race.items(): add(P,f'macrodetails/{r}-{gg}-{a}',w1*w2*w3)
            for m,w4 in M.items():
                for w_,w5 in W.items():
                    w=w1*w2*w4*w5
                    if w<1e-5: continue
                    add(P,f'macrodetails/universal-{gg}-{a}-{m}-{w_}',w)
                    h=(height-.5)*2;add(P,f'macrodetails/height/{gg}-{a}-{m}-{w_}-{"max" if h>0 else "min"}height',w*abs(h))
                    p=(prop-.5)*2;add(P,f'macrodetails/proportions/{gg}-{a}-{m}-{w_}-{"ideal" if p>0 else "uncommon"}proportions',w*abs(p))
    fw=G.get('female',0)
    if fw:  # 어린 운동선수 체형
        for m,w4 in M.items():
            for w_,w5 in W.items():
                k=f'breast/female-young-{m}-{w_}-mincup-averagefirmness'
                if k in TM['targets']: add(P,k,fw*w4*w5*(1-child))
    for n,w in mods.items():
        if not w: continue
        # 'nose/nose-hump':+-w  →  쌍 이름을 찾는다
        d,b=n.split('/');neg,pos=PAIR[n];t=pos if w>0 else neg
        for s in ('','l-','r-'):
            k=f'{d}/{s}{b}-{t}'
            if k in TM['targets']: add(P,k,abs(w))
    return P
PAIR={}
_n=[('decr','incr'),('down','up'),('in','out'),('backward','forward'),('concave','convex'),('pointed','triangle')]
for t in TM['targets']:
    d,b=t.split('/',1)
    if '/' in b: continue
    if b[:2] in('l-','r-'): b=b[2:]
    for x,y in _n:
        for z in (x,y):
            if b.endswith('-'+z): PAIR.setdefault(d+'/'+b[:-len(z)-1],(x,y))
def proxy(f):
    m,a=pack(f);n=m['vertexCount'];r=a['refs'].reshape(n,3);w=a['weights'].reshape(n,3);o=a['offsets'].reshape(n,3)
    def pos(P):
        s=np.array([abs(P[i,k]-P[j,k])/d for k,(i,j,d) in enumerate(m['scale'])])
        return (P[r]*w[:,:,None]).sum(1)+o*s
    fs=a['faceSizes'];off=np.concatenate([[0],np.cumsum(fs)]).astype(int)
    F=[a['faceVerts'][off[i]:off[i+1]] for i in range(len(fs))];U=[a['faceUVs'][off[i]:off[i+1]] for i in range(len(fs))]
    return dict(m=m,n=n,r=r,w=w,pos=pos,F=F,U=U,uv=a['uvs'].reshape(-1,2),dele=a['deleteVerts'])
FV=B['faceVerts'].reshape(-1,4);FU=B['faceUVs'].reshape(-1,4);UV=B['uvs'].reshape(-1,2)
