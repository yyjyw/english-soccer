# 1단계: 공통 뼈대·살갗·옷의 꼭짓점 얼개(topology)를 만들고 선수별 모양을 계산해 stage1.pkl 에 담는다
from kit1 import *;from scipy.spatial import cKDTree;from mathutils.bvhtree import BVHTree;from mathutils import Vector
import chars as CH
LIFT=.018;HIPY=.951
def norm2(P):
    f=P[:13380,1].min();P=P.copy();P[:,1]-=f;P*=HIPY/P[BM['joints']['upperleg01.L____head']].mean(0)[1];return P
JN=BM['joints'];jp=lambda P,n:P[JN[n]].mean(0);MB=[b['name'] for b in BM['bones']]
wo=B['wOff'].astype(int);W0=np.zeros((19158,163))
for i in range(19158):W0[i,B['wBone'][wo[i]:wo[i+1]]]=B['wVal'][wo[i]:wo[i+1]]
# 손가락을 자연스럽게 말아 쥔다
def rot(ax,a):
    x,y,z=ax;c,s=np.cos(a),np.sin(a);C=1-c
    return np.array([[c+x*x*C,x*y*C-z*s,x*z*C+y*s],[y*x*C+z*s,c+y*y*C,y*z*C-x*s],[z*x*C-y*s,z*y*C+x*s,c+z*z*C]])
CURL={1:(6,12,16),2:(20,26,20),3:(26,32,24),4:(32,36,26),5:(36,38,26)}
def curl(P,k=1.):
    Q=P.copy()
    for S in 'LR':
        w=jp(P,f'wrist.{S}____head');tip={f:jp(P,f'finger{f}-3.{S}____tail') for f in range(1,6)};b={f:jp(P,f'finger{f}-1.{S}____head') for f in range(1,6)}
        n=np.cross(b[2]-w,b[5]-w);n/=np.linalg.norm(n)
        th=tip[1]-(b[2]+b[3])/2
        if n@th<0:n=-n     # 엄지가 있는 쪽이 손바닥 쪽
        for f in range(1,6):
            M=np.eye(4);d=jp(P,f'finger{f}-3.{S}____head')-b[f];d/=np.linalg.norm(d)
            pn=n if f>1 else (b[4]-b[1])/np.linalg.norm(b[4]-b[1])
            ax=np.cross(d,pn);ax/=np.linalg.norm(ax);ms=[]
            for j in(1,2,3):
                h=jp(P,f'finger{f}-{j}.{S}____head');R=np.eye(4);R[:3,:3]=rot(ax,np.radians(CURL[f][j-1]*k));R[:3,3]=h-R[:3,:3]@h;M=M@R;ms.append((M.copy(),MB.index(f'finger{f}-{j}.{S}')))
            for m,bi in ms:
                wt=W0[:,bi];s=wt>0;Q[s]+=((P[s]@m[:3,:3].T+m[:3,3])-P[s])*wt[s,None]
    return Q
EXPR='expression/units/caucasian/'
def shape(sp,ex={}):
    P=human(**sp['h'],mods=sp.get('mods',{}))
    base={'mouth-corner-puller':.10,'eyebrows-left-up':.12,'eyebrows-right-up':.12,'eye-left-closure':.13,'eye-right-closure':.13};base.update(sp.get('ex',{}))
    if sp['h'].get('g')=='female':base.update({'eye-left-closure':.42,'eye-right-closure':.42,'eyebrows-left-inner-up':.35,'eyebrows-right-inner-up':.35})
    for k,w in base.items():add(P,EXPR+k,w)
    for k,w in ex.items():add(P,EXPR+k,w)
    f=human(**sp['h'],mods=sp.get('mods',{})) if ex else P
    fl=f[:13380,1].min();s=HIPY/(f[JN['upperleg01.L____head']].mean(0)[1]-fl);P=P.copy();P[:,1]-=fl;P*=s;P[:,1]+=LIFT
    return curl(P)
T=shape(dict(h=TPL['m'],mods=CH.BASE))
Tk=norm(human(**TPL['m']))       # 옷을 만든 몸
kit=pickle.load(open('kit_m.pkl','rb'))
# ── 뼈
BNS=['Hips','Spine','Spine1','Chest','Neck','Head','ClavL','ArmL','ForeL','HandL','ClavR','ArmR','ForeR','HandR','LegL','ShinL','FootL','ToeL','LegR','ShinR','FootR','ToeR','ShoH_L','ElbH_L','HipH_L','KneH_L','ShoH_R','ElbH_R','HipH_R','KneH_R']
PAR=[-1,0,1,2,3,4,3,6,7,8,3,10,11,12,0,14,15,16,0,18,19,20,6,7,0,14,10,11,0,18]
HEAD={'Hips':'root','Spine':'spine04','Spine1':'spine03','Chest':'spine02','Neck':'neck01','Head':'head'}
for s in 'LR':HEAD.update({f'Clav{s}':f'clavicle.{s}',f'Arm{s}':f'upperarm01.{s}',f'Fore{s}':f'lowerarm01.{s}',f'Hand{s}':f'wrist.{s}',f'Leg{s}':f'upperleg01.{s}',f'Shin{s}':f'lowerleg01.{s}',f'Foot{s}':f'foot.{s}',f'Toe{s}':f'toe1-1.{s}',f'ShoH_{s}':f'upperarm01.{s}',f'ElbH_{s}':f'lowerarm01.{s}',f'HipH_{s}':f'upperleg01.{s}',f'KneH_{s}':f'lowerleg01.{s}'})
def joints(P):return np.array([jp(P,HEAD[b]+'____head') for b in BNS])
def owner(n):
    s=n[-1] if n[-2:] in('.L','.R') else ''
    b=n.split('.')[0]
    if b in('root','spine05') or b.startswith('pelvis'):return 'Hips'
    if b=='spine04':return 'Spine'
    if b=='spine03':return 'Spine1'
    if b in('spine02','spine01','breast'):return 'Chest'
    if b.startswith('neck'):return 'Neck'
    if b in('clavicle','shoulder01'):return 'Clav'+s
    if b.startswith('upperarm'):return 'Arm'+s
    if b.startswith('lowerarm'):return 'Fore'+s
    if b.startswith(('wrist','metacarpal','finger')):return 'Hand'+s
    if b.startswith('upperleg'):return 'Leg'+s
    if b.startswith('lowerleg'):return 'Shin'+s
    if b=='foot':return 'Foot'+s
    if b.startswith('toe'):return 'Toe'+s
    return 'Head'
M=np.zeros((163,30))
for i,n in enumerate(MB):M[i,BNS.index(owner(n))]=1
W30=W0@M
def halves(W):   # 관절마다 절반만 도는 뼈에 무게를 나눠 살이 꺼지지 않게 한다
    W=W.copy()
    for s in 'LR':
        for h,a,b in((f'ShoH_{s}',f'Clav{s}',f'Arm{s}'),(f'ShoH_{s}','Chest',f'Arm{s}'),(f'ElbH_{s}',f'Arm{s}',f'Fore{s}'),(f'HipH_{s}','Hips',f'Leg{s}'),(f'KneH_{s}',f'Leg{s}',f'Shin{s}')):
            h,a,b=map(BNS.index,(h,a,b));t=np.minimum(W[:,a],W[:,b]);W[:,h]+=2*t;W[:,a]-=t;W[:,b]-=t
    return W
def top4(W):
    W=halves(W);j=np.argsort(-W,1)[:,:4];w=np.take_along_axis(W,j,1);w/=w.sum(1,keepdims=True)
    q=np.floor(w*255+.5).astype(int);q[:,0]+=255-q.sum(1);j[q==0]=0;return j.astype(np.uint8),q.astype(np.uint8)
# ── 조각들. 각 조각: V(P) 자세 함수, tri, uv, wt, 조각 번호
parts=[]
def split(F,U,uv):  # (꼭짓점,uv) 짝으로 나눈다
    mp={};vi=[];uu=[];T_=[]
    for f,u in zip(F,U):
        k=[]
        for a,b in zip(f,u):
            t=(int(a),round(float(uv[b][0]),5),round(float(uv[b][1]),5))
            if t not in mp:mp[t]=len(vi);vi.append(int(a));uu.append(uv[b])
            k.append(mp[t])
        for i in range(1,len(k)-1):T_.append((k[0],k[i],k[i+1]))
    return np.array(vi),np.array(T_),np.array(uu,float)
def vn(V,F):
    n=np.zeros_like(V)
    for q in(((0,1,2),),((0,2,3),)):
        for a,b,c in q:
            G=[f for f in F if len(f)>c]
            if not G:continue
            G=np.array([[f[a],f[b],f[c]] for f in G]);x=np.cross(V[G[:,1]]-V[G[:,0]],V[G[:,2]]-V[G[:,0]])
            for k in range(3):np.add.at(n,G[:,k],x)
    return n/np.maximum(np.linalg.norm(n,axis=1),1e-12)[:,None]
FL=[list(f) for f in FV]
# 살갗: 그림 자리(원본 uv 상자 → 새 자리[가로1024 세로1536 픽셀])
SKW,SKH=1024,1536
BOX=[ # 이름, u0,u1,v0,v1 , x,y,w,h, 거울축
 ('head',.638,.998,.145,.822,2,2,733,1382,None),('hand',.36,.5631,.19-.18,.205,741,2,281,270,.5631),
 ('neck',.16,.3813,.79,.98,741,278,281,214,.3813),('arm',0,.198,.72,.90,741,498,281,255,.3813),('leg',.10,.36,.13,.49,741,759,281,596,.3813)]
def place(uvq,part_hint):
    for n,u0,u1,v0,v1,x,y,w,h,mx in BOX:
        q=uvq.copy()
        if mx is not None and q[:,0].mean()>mx:q[:,0]=2*mx-q[:,0]
        e=.012 if mx is not None else 1e-6
        if (q[:,0]>=u0-e).all() and (q[:,0]<=u1+e).all() and (q[:,1]>=v0-1e-6).all() and (q[:,1]<=v1+1e-6).all():
            q[:,0]=np.clip(q[:,0],u0,u1)
            return n,np.stack([(x+(q[:,0]-u0)/(u1-u0)*w)/SKW,1-(y+(v1-q[:,1])/(v1-v0)*h)/SKH],1)
    return None,None
own=W30.argmax(1);HN=[BNS.index(x) for x in('Head','Neck')]
col=kit['shirt'][4][1][0];ycol=1.40
elb={s:jp(T,f'upperarm01.{s}____head') for s in 'LR'};elw={s:jp(T,f'lowerarm01.{s}____head') for s in 'LR'}
cav=[];selF=[];selU=[];uvn=[];miss=0;cnt=defaultdict(int)
kneeY=jp(T,'lowerleg01.L____head')[1]
for fi,f in enumerate(FV):
    c=T[f].mean(0);o=own[f[0]];nm=BNS[o];ok=False
    if nm=='Head':ok=True
    elif nm in('Neck','Chest','ClavL','ClavR','Spine1'):ok=c[1]>1.425 and np.hypot(c[0],c[2]-.03)<.125
    elif nm[:3] in('Arm','For','Han'):
        s=nm[-1];a,e=elb[s],elw[s];t=(c-a)@(e-a)/((e-a)@(e-a));ok=t>.36
    elif nm[:3] in('Leg','Shi'):ok=.385<c[1]<.69
    if not ok:continue
    n,q=place(UV[FU[fi]],nm)
    if n is None:
        miss+=1;cnt[nm]+=1
        if nm=='Head':cav.append(f)
        continue
    selF.append(f);selU.append([len(uvn)+i for i in range(4)]);uvn+=list(q)
print('skin faces',len(selF),'miss',miss,dict(cnt))
vi,tri,uu=split(selF,selU,uvn)
def add_part(name,pid,pos,tri,uv,W,nrm=None,flap=None,F=None):
    parts.append(dict(col=np.zeros(len(uv)),name=name,pid=pid,pos=pos,tri=np.asarray(tri),uv=np.asarray(uv,float),W=W,nrm=nrm,flap=flap if flap is not None else np.zeros(len(uv)),F=F))
_vn={}
def body_n(P):
    k=id(P)
    if k not in _vn:_vn.clear();_vn[k]=vn(P,FL)
    return _vn[k]
_h=T[vi]
def under():   # 옷 아래로 들어가는 살은 조금 안쪽으로 넣어 비쳐 나오지 않게 한다
    r=np.zeros(len(vi))
    for k,v in enumerate(vi):
        nm=BNS[own[v]]
        if nm[:3] in('Leg','Shi'):r[k]=np.clip((T[v,1]-.60)/.07,0,1)*.014+np.clip((.425-T[v,1])/.03,0,1)*.006
        elif nm[:3] in('Arm','For','Cla'):s=nm[-1];a,e=elb[s],elw[s];t=(T[v]-a)@(e-a)/((e-a)@(e-a));r[k]=np.clip((.56-t)/.14,0,1)*.007
        elif nm in('Chest','Spine1'):r[k]=.006
    return r
_u=under()
add_part('skin',0,lambda P:P[vi]-body_n(P)[vi]*_u[:,None],tri,uu,W30[vi],lambda P:body_n(P)[vi])
# 눈: 매끈한 반구. uv 는 눈동자 방향
EL=proxy('proxies/eyes_low-poly.pack');ec=EL['pos'](T)
eyeside=[np.where(ec[:,0]>0)[0],np.where(ec[:,0]<0)[0]]
def eyes(P):
    q=EL['pos'](P);r=[]
    for s in eyeside:
        a,b=q[s].min(0),q[s].max(0);c=(a+b)/2;R=(b-a)[1]/2*.985;c=c-[0,0,R*.05]
        d=E0.copy();k=np.exp(-((d[:,0]**2+d[:,1]**2)/.16))*.035;r.append(c+d*R*(1.0+k)[:,None])
    return np.concatenate(r)
E0=[];n1,n2=10,20
for i in range(n1+1):
    a=(i/n1)**.9*1.45
    for j in range(n2):t=j/n2*2*np.pi;E0.append((np.sin(a)*np.cos(t),np.sin(a)*np.sin(t),np.cos(a)))
E0=np.array(E0);et=[]
for s in(0,1):
    for i in range(n1):
        for j in range(n2):
            a=s*len(E0)+i*n2+j;b=s*len(E0)+i*n2+(j+1)%n2;et+=[(a,a+n2,b+n2)]+([(a,b+n2,b)] if i else [])
HW=np.zeros((1,30));HW[0,5]=1
add_part('eye',1,eyes,et,np.tile(E0[:,:2]*.5+.5,(2,1)),np.repeat(HW,2*len(E0),0),lambda P:np.tile(E0,(2,1)))
# 이
TE=proxy('proxies/teeth_teeth_base.pack');tv,tt,tu=split(TE['F'],TE['U'],np.zeros_like(TE['uv']))
def pn(X):return lambda P:vn(X['pos'](P),X['F'])
add_part('teeth',2,lambda P:TE['pos'](P)[tv],tt,tu,np.repeat(HW,len(tv),0),lambda P:pn(TE)(P)[tv])
ci=np.unique(np.array(cav));cm={v:k for k,v in enumerate(ci)};cq=[[cm[v] for v in f] for f in cav]
add_part('cavity',2,lambda P:P[ci],[(f[0],f[a],f[a+1]) for f in cq for a in(1,2)],np.full((len(ci),2),.9),np.repeat(HW,len(ci),0),lambda P:body_n(P)[ci])
# 옷: 틀이 된 몸과의 차이를 부드럽게 옮긴다
def nearw(V,sel,k=12):
    t=cKDTree(Tk[sel]);d,i=t.query(V,k);w=1/(d**2+.0004);w/=w.sum(1,keepdims=True);return sel[i],w
used=np.unique(FV);fing=np.array([owner(MB[b])[:4]=='Hand' for b in W0.argmax(1)])
base=used[(~fing[used])&(own[used]!=5)]
def lap(X,tri,n,lock=None):
    e=np.concatenate([tri[:,[0,1]],tri[:,[1,2]],tri[:,[2,0]]]);e=np.concatenate([e,e[:,::-1]]);
    dg=np.bincount(e[:,0],minlength=len(X)).astype(float)
    for _ in range(n):
        s=np.zeros_like(X);np.add.at(s,e[:,0],X[e[:,1]]);X=.5*X+.5*s/np.maximum(dg,1)[:,None]
    return X
def cloth(key,pid,sel,uvf,flapf,smooth=6):
    V,F,L,u=kit[key][4][1];i,w=nearw(V,sel);tq=np.array([(f[0],f[a],f[a+1]) for f in F for a in range(1,len(f)-1)])
    Wv=lap((W30[i]*w[:,:,None]).sum(1),tq,smooth);uv2=uvf(V,F,L,u);v2,t2,u2=split(F,L,uv2)
    pos=lambda P:V+(( (P-[0,LIFT,0])*KS-Tk)[i]*w[:,:,None]).sum(1)
    def p3(P):
        v=pos(P)
        if key=='shirt':k=np.exp(-((V[:,1]-1.17)/.085)**2)*.075;v=v.copy();v[:,0]*=1-k;v[:,2]=(v[:,2]-.02)*(1-k*.6)+.02
        return v/KS+[0,LIFT,0]
    add_part(key,pid,lambda P:p3(P)[v2],t2,u2,Wv[v2],lambda P:vn(p3(P),F)[v2],flapf(V)[v2])
    return v2
KS=(.963/HIPY)
REG=dict(front=(.0,.44,.44,1.),back=(.455,.985,.44,1.),sleeve=(.0,.455,.225,.425),shorts=(.48,.985,.03,.415),sock=(0.,.455,.02,.205))
def fit(p,r,src=None,flip=False):
    a,b=(p.min(0),p.max(0)) if src is None else src;q=(p-a)/(b-a)
    if flip:q[:,0]=1-q[:,0]
    return np.stack([r[0]+.004+q[:,0]*(r[1]-r[0]-.008),r[2]+.004+q[:,1]*(r[3]-r[2]-.008)],1)
info={}
def uv_shirt(V,F,L,u):
    out=np.zeros_like(u);C=np.array([u[l].mean(0) for l in L])
    isl=np.where(C[:,0]<.36,0,np.where(C[:,0]<.72,1,np.where(C[:,1]>.755,2,3)))
    for k in range(4):
        ls=np.concatenate([L[i] for i in np.where(isl==k)[0]]);vs=np.concatenate([F[i] for i in np.where(isl==k)[0]]);p=u[ls]
        if k<2:
            out[ls]=fit(p,REG['back' if k==0 else 'front']);info['back' if k==0 else 'front']=[*p.min(0),*p.max(0)]
        else:
            s='L' if V[vs,0].mean()>0 else 'R'   # 소매: 팔 둘레와 길이로 편다
            a=jp(Tk,f'upperarm01.{s}____head');e=jp(Tk,f'lowerarm01.{s}____head');ax=(e-a)/np.linalg.norm(e-a)
            # 호의 중심을 맞춘다
            A=np.c_[2*p,np.ones(len(p))];
            # 끝단(팔 쪽)의 점들로 원을 맞춘다
            t=(V[vs]-a)@ax;ed=t>np.percentile(t,88);A=np.c_[2*p[ed],np.ones(ed.sum())];x=np.linalg.lstsq(A,(p[ed]**2).sum(1),rcond=None)[0];c=x[:2]
            d=p-c;th=np.arctan2(d[:,0],d[:,1]);r=np.hypot(d[:,0],d[:,1]);r0=np.sqrt(x[2]+c@c)
            q=np.stack([th if s=='L' else -th,r],1);print('sleeve',s,th.min().round(2),th.max().round(2),r.min().round(3),r.max().round(3),'hem r',r0.round(3));out[ls]=fit(q,REG['sleeve'])
    return out
def uv_shorts(V,F,L,u):
    out=np.zeros_like(u);C=np.array([V[f].mean(0) for f in F]);Cu=np.array([u[l].mean(0) for l in L])
    for k in(0,1):
        q=np.where((Cu[:,0]<.4)==(k==0))[0];ls=np.concatenate([L[i] for i in q]);p=u[ls]
        out[ls]=fit(p,REG['shorts'],flip=(k==1))
    return out
torso=base[(Tk[base,1]>.75)&~np.isin(own[base],[BNS.index(x) for x in('ForeL','ForeR','HandL','HandR')])]
yc=kit['shirt'][4][1][0][:,1].max()
SHV=cloth('shirt',3,torso,uv_shirt,lambda V:np.maximum(np.clip((1.22-V[:,1])/.28,0,1),np.clip((abs(V[:,0])-.235)/.07,0,1)*.6*(V[:,1]>1.2)))
_p=next(p for p in parts if p['name']=='shirt');_v=kit['shirt'][4][1][0];_ec=defaultdict(int)
for f in kit['shirt'][4][1][1]:
    for k in range(4 if len(f)>3 else 3):_ec[tuple(sorted((f[k],f[(k+1)%len(f)])))]+=1
_b=[v for e,n in _ec.items() if n==1 for v in e];_b=np.array([v for v in _b if _v[v,1]>1.42 and abs(_v[v,0])<.12])
_p['col']=np.clip(1-cKDTree(_v[_b]).query(_v)[0]/.05,0,1)[SHV]
low=base[(Tk[base,1]<1.12)&(Tk[base,1]>.4)&np.isin(own[base],[BNS.index(x) for x in('Hips','LegL','LegR','Spine','ShinL','ShinR')])]
# 반바지는 가까운 같은 쪽 다리만 따른다
cloth('shorts',4,low,uv_shorts,lambda V:np.clip((.86-V[:,1])/.22,0,1),8)
# 양말: 다리를 고리로 훑어 새로 짠다
bv=BVHTree.FromPolygons([Vector(x) for x in Tk],[list(map(int,f)) for f in FV])
sv=[];su=[];sf=[];NS,NR=20,15
for si,s in enumerate('LR'):
    kn,ft=jp(Tk,f'lowerleg01.{s}____head'),jp(Tk,f'foot.{s}____head');g=1 if s=='L' else -1
    ys=np.r_[.392,.402,.404,.398,.375,np.linspace(.345,.075,NR-5)];b0=len(sv)
    for r,y in enumerate(ys):
        t=(y-ft[1])/(kn[1]-ft[1]);c=ft+(kn-ft)*t
        if y<.14:c=c+np.array([0,0,(.14-y)*.15])
        for j in range(NS+1):
            a=2*np.pi*j/NS+np.pi;d=np.array([np.sin(a)*g,0,np.cos(a)]);h=bv.ray_cast(Vector(c),Vector(d),.2)
            R=h[3] if h[0] is not None else .05
            off=.0035+[-.004,.0,.0025,.003,.001][r] if r<5 else .0035
            shin=max(0,np.cos(a))**3*np.clip((y-.13)/.05,0,1)*np.clip((.34-y)/.05,0,1)*.0065   # 정강이 보호대
            sv.append(c+d*(R+off+shin));su.append((REG['sock'][0]+.004+j/NS*(REG['sock'][1]-.008),REG['sock'][2]+.004+(ys[2]-y)/(ys[2]-ys[-1])*0+ (y-ys[-1])/(ys[2]-ys[-1])*(REG['sock'][3]-REG['sock'][2]-.008)))
    for r in range(len(ys)-1):
        for j in range(NS):
            a=b0+r*(NS+1)+j;q=[a,a+NS+1,a+NS+2,a+1];sf.append(q if s=='L' else q[::-1])
sv=np.array(sv);legs=base[(Tk[base,1]<.5)];i_,w_=nearw(sv,legs,8);Wk=(W30[i_]*w_[:,:,None]).sum(1);st=np.array([(f[0],f[a],f[a+1]) for f in sf for a in(1,2)])
def spos(P):return (sv+(((P-[0,LIFT,0])*KS-Tk)[i_]*w_[:,:,None]).sum(1))/KS+[0,LIFT,0]
def snor(P):
    n=vn(spos(P),sf)
    for s in range(2):
        for r in range(NR):a=s*NR*(NS+1)+r*(NS+1);m=n[a]+n[a+NS];m/=np.linalg.norm(m);n[a]=n[a+NS]=m
    return n
add_part('sock',5,spos,st,su,Wk,snor)
# 축구화: 운동화 틀을 낮고 날렵하게 고치고 스터드를 단다
SH=proxy('proxies/shoes_shoes05.pack')
ow=(W30[SH['r']]*SH['w'][:,:,None]).sum(1);ow=np.maximum(ow,0)
for s_ in 'LR':ow[:,BNS.index('Foot'+s_)]+=ow[:,BNS.index('Shin'+s_)];ow[:,BNS.index('Shin'+s_)]=0
_k=[i for i,u in enumerate(SH['U']) if not (SH['uv'][u][:,0].min()>.74 and SH['uv'][u][:,1].max()<.15)];SH['F']=[SH['F'][i] for i in _k];SH['U']=[SH['U'][i] for i in _k]   # 안감은 뺀다
ow/=ow.sum(1,keepdims=True)
def shoe(P):
    v=SH['pos'](P).copy()
    for s in 'LR':
        m=(v[:,0]>0)==(s=='L');an=jp(P,f'foot.{s}____head');q=v[m];y0=q[:,1].min()
        hi=np.clip((q[:,1]-(an[1]+.012))/.05,0,1);q[:,1]-=hi*np.clip(q[:,1]-(an[1]+.012),0,1)*.93   # 목을 낮춘다
        c=q.mean(0);q[:,0]+=(c[0]-q[:,0])*.05
        # 바닥 두께를 줄인다
        lo=np.clip((LIFT+.016-q[:,1])/.03,0,1);q[:,1]+=lo*(LIFT-.004-y0)*0+0
        v[m]=q
    return v
shv,sht,shu=split(SH['F'],SH['U'],SH['uv']);Tsh=shoe(T)
print('shoe y',Tsh[:,1].min(),Tsh[:,1].max(),'body foot',T[:13380,1].min())
add_part('shoe',6,lambda P:shoe(P)[shv],sht,shu,ow[shv],lambda P:vn(shoe(P),SH['F'])[shv])
# 스터드
SY=[(.18,.0),(.30,-.030),(.30,.030),(.62,-.034),(.62,.034),(.74,-.036),(.74,.036),(.86,-.022),(.86,.022),(.48,.0)][:9]
def studs(P,want='v'):
    o=[];S0=shoe(P)
    for s in 'LR':
        q=S0[(S0[:,0]>0)==(s=='L')];y0=q[:,1].min();z0,z1=q[:,2].min(),q[:,2].max();bot=q[q[:,1]<y0+.02]
        for t,x in SY:
            z=z0+(z1-z0)*t;nb=bot[np.argsort(abs(bot[:,2]-z))[:16]];cx=(nb[:,0].min()+nb[:,0].max())/2+x*.9;yy=y0+.006
            for r,y in((.0085,yy),(.0062,yy-.013),(.0,yy-.0135)):
                for j in range(6):a=j/6*2*np.pi;o.append((cx+np.cos(a)*r,y,z+np.sin(a)*r))
    return np.array(o)
nst=2*len(SY);stt=[]
for k in range(nst):
    for r in(0,1):
        for j in range(6):a=k*18+r*6+j;b=k*18+r*6+(j+1)%6;stt+=[(a,b,a+6)]+([(b,b+6,a+6)] if r==0 else [])
stW=np.zeros((nst*18,30))
for k in range(nst):s='L' if k<len(SY) else 'R';t=SY[k%len(SY)][0];stW[k*18:k*18+18,BNS.index(('Toe' if t>.68 else 'Foot')+s)]=1
def stn(P):
    n=np.zeros((nst*18,3))
    for k in range(nst*3):
        for j in range(6):a=j/6*2*np.pi;n[k*6+j]=(np.cos(a),-.3,np.sin(a)) if k%3==0 else (np.cos(a)*.5,-.85,np.sin(a)*.5) if k%3==1 else (0,-1,0)
    return n/np.linalg.norm(n,axis=1)[:,None]
add_part('stud',6,studs,stt,np.full((nst*18,2),.985),stW,stn)
# 장갑
gf=[f for f in FV if BNS[own[f[0]]][:4]=='Hand' or (BNS[own[f[0]]][:4]=='Fore' and np.linalg.norm(T[f].mean(0)-jp(T,f'wrist.{BNS[own[f[0]]][-1]}____head'))<.055)]
gi=np.unique(np.array(gf));gm={v:k for k,v in enumerate(gi)};gq=[[gm[v] for v in f] for f in gf];gt=np.array([(f[0],f[a],f[a+1]) for f in gq for a in(1,2)])
def gpos(P):return lap(P[gi],gt,2)+body_n(P)[gi]*.0065
gu=np.zeros((len(gi),2))
for k,v in enumerate(gi):
    s='L' if T[v,0]>0 else 'R';w=jp(T,f'wrist.{s}____head');m=jp(T,f'finger3-1.{s}____head');t=(T[v]-w)@(m-w)/((m-w)@(m-w));
    b2,b5=jp(T,f'finger2-1.{s}____head'),jp(T,f'finger5-1.{s}____head');n=np.cross(b2-w,b5-w);n/=np.linalg.norm(n);th=jp(T,f'finger1-3.{s}____tail')-(b2+b5)/2;n=n if n@th>0 else -n
    gu[k]=(np.clip(t*.4+.2,0,1),body_n(T)[v]@n*.5+.5)
add_part('glove',7,gpos,gt,gu,W30[gi],lambda P:vn(gpos(P),gq))
# 눈썹·속눈썹·머리카락 (8). uv 는 brow 그림의 칸을 실행할 때 고른다: aux 로 구분
def cards(f,name,pid,uvm,push=0):
    x=proxy(f);a,t,u=split(x['F'],x['U'],x['uv']);add_part(name,pid,(lambda P:(x['pos'](P)+vn(x['pos'](P),x['F'])*0)[a]+np.array([0,0,push])),t,uvm(u),np.repeat(HW,len(a),0),lambda P:pn(x)(P)[a])
cards('proxies/eyebrows_eyebrow001.pack','brow',9,lambda u:u,.0022)
cards('proxies/eyelashes_eyelashes01.pack','lash',10,lambda u:u)
NB=len(parts)
HS={'A':'short01','B':'short02','D':'short04','E':'culturalibre_hair_02','F':'afro01','P':'ponytail01','Q':'rehmanpolanski_hair_bun_brown','S':'toigo_blunt_bob_with_bangs'}
for k,h in HS.items():
    x=proxy(f'proxies/hair_{h}.pack');a,t,u=split(x['F'],x['U'],x['uv']);v0=x['pos'](T);hd=jp(T,'head____head')
    fl=np.clip((hd[1]+.10-v0[a][:,1])/.2,0,1)*np.clip((hd[2]-.03-v0[a][:,2])/.06,0,1) if k in'PS' else np.zeros(len(a))
    def hp(P,x=x,a=a,k=k):
        v=x['pos'](P)
        if k=='F':c=jp(P,'head____head')+[0,.1,.01];v=c+(v-c)*1.05
        if k in 'ABE':v=v+vn(v,x['F'])*.003
        return v[a]
    add_part('hair'+k,8,hp,t,u,np.repeat(HW,len(a),0),(lambda P,x=x,a=a:pn(x)(P)[a]),fl)
# ── AO: 틀 몸에서 광선을 쏜다
def ao(ps,ref):
    vs=[];fs=[];o=0
    for p in ref:
        v=p['pos'](T);vs+=[Vector(x) for x in v];fs+=[(int(a)+o,int(b)+o,int(c)+o) for a,b,c in p['tri']];o+=len(v)
    b=BVHTree.FromPolygons(vs,fs);rs=np.random.RandomState(3);D=rs.normal(size=(40,3));D/=np.linalg.norm(D,axis=1)[:,None]
    for p in ps:
        v=p['pos'](T);n=p['nrm'](T);r=np.zeros(len(v))
        for i in range(len(v)):
            hit=0;o=Vector(v[i]+n[i]*.004);dd=D+n[i]*1.02;dd/=np.linalg.norm(dd,axis=1)[:,None]
            for d in dd[:32]:
                h=b.ray_cast(o,Vector(d),.16)
                if h[0] is not None:hit+=1-h[3]/.16
            r[i]=1-hit/32
        p['ao']=lap(np.clip(r,0,1)[:,None],p['tri'],1)[:,0];print(p['name'],len(v),len(p['tri']),p['ao'].min().round(2),p['ao'].mean().round(2),flush=True)
nog=[p for p in parts[:NB] if p['name'] not in('glove','brow','lash')]
ao(nog,nog)
for p in parts:
    if 'ao' not in p:p['ao']=np.ones(len(p['uv']))
for p in parts[NB:]:ao([p],[parts[0],p])
# ── 표정
MOR={'blink':{'eye-left-closure':1,'eye-right-closure':1},
 'joy':{'mouth-corner-puller':.72,'mouth-part-later':.10,'mouth-upward-retraction':.42,'mouth-open':.03,'eye-left-slit':.35,'eye-right-slit':.35,'eyebrows-left-up':.4,'eyebrows-right-up':.4},
 'focus':{'eyebrows-left-down':.55,'eyebrows-right-down':.55,'eye-left-slit':.3,'eye-right-slit':.3,'mouth-compression':.4},
 'sad':{'eyebrows-left-inner-up':.9,'eyebrows-right-inner-up':.9,'mouth-depression':.55,'mouth-corner-puller':-.25,'eye-left-closure':.18,'eye-right-closure':.18}}
sp0=dict(h=TPL['m'],mods=CH.BASE);mor={}
import inspect
for k,e in MOR.items():
    Q=shape(sp0,e);mor[k]={p['name']:(p['pos'](Q)-p['pos'](T)) for p in parts[:NB] if p['name'] in('skin','brow','lash','teeth','cavity')};print(k,abs(mor[k]['skin']).max())
# ── 선수별
out=dict(BNS=BNS,PAR=PAR,REG=REG,info=info,parts=[],chars={},mor=mor,NB=NB,SK=(SKW,SKH),BOX=BOX)
for p in parts:
    j,w=top4(p['W']);out['parts'].append(dict(name=p['name'],pid=p['pid'],tri=p['tri'],uv=p['uv'],j=j,w=w,col=p['col'],ao=p['ao'],flap=p['flap'],pos=p['pos'](T),nrm=p['nrm'](T)))
out['joints']=joints(T);out['high']=dict(shirt=kit['shirt'][4][2],shorts=kit['shorts'][4][2])
vh={}
for k in('shirt','shorts'):  # 고해상도 옷의 새 uv (법선 그림용)
    V,F,L,u=kit[k][4][2];vh[k]=(V,F,L,(uv_shirt if k=='shirt' else uv_shorts)(V,F,L,u));V,F,L,u=kit[k][4][1];vh[k+'1']=(V,F,L,(uv_shirt if k=='shirt' else uv_shorts)(V,F,L,u))
out['vh']=vh
for n,c in CH.CHARS.items():
    P=shape(c);d={}
    for p in parts:
        if p['name'][:4]=='hair' and p['name'][4:]!=c['hair']:continue
        d[p['name']]=(p['pos'](P).astype(np.float32),p['nrm'](P).astype(np.float32))
    out['chars'][n]=dict(d=d,j=joints(P),c=c);print(n,P[:13380,1].max().round(3),end=' ',flush=True)
pickle.dump(out,open('stage1.pkl','wb'))
