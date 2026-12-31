# 2단계: 단계별 삼각형(LOD), 그림(살갗·머리·축구화·옷 주름), 묶음 파일
import pickle,json,subprocess,struct,os,sys;import numpy as np;from PIL import Image,ImageFilter
from scipy import ndimage as ndi
S=pickle.load(open('stage1.pkl','rb'));O=os.environ.get('OUT','out/');A='work/ara3d-data/package/assets/textures/';os.makedirs(O,exist_ok=True)
LOD=dict(skin=(9000,1150,420),eye=(760,80,24),teeth=(700,0,0),cavity=(500,0,0),shirt=(5200,820,260),shorts=(2700,360,120),sock=(1120,200,72),shoe=(3064,330,110),stud=(324,0,0),glove=(1500,220,60),brow=(192,16,0),lash=(368,0,0))
HL=(4200,620,190)
def lod():
    J=[]
    for p in S['parts']:
        L=HL if p['name'][:4]=='hair' else LOD[p['name']]
        a=np.concatenate([p['nrm']*1,p['uv']],1);w=[.25,.25,.25,.6,.6] if p['pid'] in(0,3,4,5,6) else [.2,.2,.2,.3,.3]
        J.append(dict(name=p['name'],v=p['pos'].ravel().tolist(),a=a.ravel().tolist(),i=np.asarray(p['tri']).ravel().tolist(),lod=[l for l in L if l],w=w))
    json.dump(J,open('lod_in.json','w'));print(subprocess.run(['node','lod.mjs'],capture_output=True,text=True))
def pack():
    L=json.load(open('lod_out.json'));B=bytearray();
    def put(a):
        while len(B)%4:B.append(0)
        o=len(B);B.extend(np.ascontiguousarray(a).tobytes());return [o,a.size]
    meta=dict(bones=S['BNS'],par=S['PAR'],reg=S['REG'],parts=[],hair={},chars={},mor=list(S['mor']))
    q=lambda v:np.round(v*16000).astype(np.int16);qn=lambda n:np.round(np.clip(n,-1,1)*127).astype(np.int8);qu=lambda u:np.round((u+.25)*32767).astype(np.uint16)
    U={}
    for p in S['parts']:   # 안 쓰는 꼭짓점을 버린다
        nm=p['name'];u=np.unique(np.concatenate([np.array(x,int) for x in L[nm]]));mp=np.zeros(len(p['uv']),int);mp[u]=np.arange(len(u));U[nm]=u;L[nm]=[mp[np.array(x,int)] for x in L[nm]]
        for k in('uv','j','w','flap','ao','col'):p[k]=p[k][u]
        for m in S['mor']:
            if nm in S['mor'][m]:S['mor'][m][nm]=S['mor'][m][nm][u]
    for p in S['parts']:
        nm=p['name'];l=[put(np.array(x,np.uint16)) for x in L[nm]]
        fl=p['flap'];ao=p['ao']
        e=dict(name=nm,pid=p['pid'],n=len(p['uv']),lod=l,uv=put(qu(np.clip(p['uv'],-.24,1.7))),j=put(p['j']),w=put(p['w']),x=put(np.stack([np.round(np.clip(fl,0,1)*255),np.round(np.clip(ao,0,1)*255),np.round(p['col']*255)],1).astype(np.uint8)))
        if nm[:4]=='hair':meta['hair'][nm[4:]]=e
        else:meta['parts'].append(e)
        if nm in S['mor']['joy']:e['mor']=[put(q(S['mor'][m][nm])) for m in S['mor']]
    for n,c in S['chars'].items():
        d=c['d'];cc=c['c'];ks=[p['name'] for p in S['parts'] if p['name'] in d]
        P=np.concatenate([d[k][0][U[k]] for k in ks]);N=np.concatenate([d[k][1][U[k]] for k in ks]);H=max(d['skin'][0][:,1])
        meta['chars'][n]=dict(p=put(q(P)),nr=put(qn(N)),J=np.round(c['j'],4).tolist(),H=round(float(H),3),fem=cc['h']['g']=='female',**{k:cc[k] for k in('hair','skin','tint','hc','iris','brow','hgt','beard','bt')})
    open(O+'people.bin','wb').write(B)
    open(O+'players.js','w').write("// 선수 모양 목차. 실제 자료는 assets/people/people.bin (tools/people 의 스크립트가 만든다). 몸·머리카락 원본은 MakeHuman CC0 자료.\nexport const PEOPLE="+json.dumps(meta,separators=(',',':'),ensure_ascii=False)+";\n// 동작 섞기에서 쓰는 뼈 이름표(앞 22개)\nconst q={bones:PEOPLE.bones.slice(0,22),par:PEOPLE.par.slice(0,22),joints:"+json.dumps(np.round(S['joints'],4).tolist()[:22])+",kit:{}};\nexport const PL={q:{m:q,f:q}};\n")
    print('bin',len(B)/1e6,'MB',{k:len(v) for k,v in meta.items() if hasattr(v,'__len__')})
SKW,SKH=S['SK']
def rast(uv,tri,vals,W,H):   # 삼각형을 uv 자리에 칠한다(보간)
    out=np.zeros((H,W,vals.shape[1]),np.float32);m=np.zeros((H,W),bool);p=np.stack([uv[:,0]*W-.5,(1-uv[:,1])*H-.5],1)
    for t in tri:
        a,b,c=p[t];x0,y0=np.floor(np.minimum(np.minimum(a,b),c)).astype(int);x1,y1=np.ceil(np.maximum(np.maximum(a,b),c)).astype(int)
        x0,y0=max(x0,0),max(y0,0);x1,y1=min(x1,W-1),min(y1,H-1)
        if x1<x0 or y1<y0:continue
        X,Y=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1));d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
        if abs(d)<1e-9:continue
        u=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/d;v=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/d;w=1-u-v;k=(u>-.02)&(v>-.02)&(w>-.02)
        out[Y[k],X[k]]=u[k][:,None]*vals[t[0]]+v[k][:,None]*vals[t[1]]+w[k][:,None]*vals[t[2]];m[Y[k],X[k]]=1
    return out,m
def dilate(a,m,n=12):
    i=ndi.distance_transform_edt(~m,return_distances=False,return_indices=True);return a[tuple(i)]
def crop(im):   # 원본 살갗 그림을 새 자리로 옮긴다
    W,H=im.size;out=Image.new(im.mode,(SKW,SKH))
    for n,u0,u1,v0,v1,x,y,w,h,mx in S['BOX']:out.paste(im.resize((w,h),Image.LANCZOS,box=(u0*W,(1-v1)*H,u1*W,(1-v0)*H)),(x,y))
    return out
def skins():
    lf=lambda n:np.asarray(crop(Image.open(A+n).convert('RGB')),np.float32)/255
    P=next(p for p in S['parts'] if p['name']=='skin');uv=P['uv']
    pos,m=rast(uv,P['tri'],np.concatenate([P['pos'],P['nrm']],1),SKW//2,SKH//2);pos=dilate(pos,m);pos=ndi.zoom(pos,(2,2,1),order=1)
    im_=ndi.binary_erosion(ndi.zoom(m.astype(np.uint8),(2,2),order=0)>0,iterations=2);ni=ndi.distance_transform_edt(~im_,return_distances=False,return_indices=True)
    big=dict(ma=('young_asian_male',),mc=('young_caucasian_male',),mc2=('young_caucasian_male2',),mn=('young_african_male',),fa=('young_asian_female',),fc=('young_caucasian_female2',),fn=('young_african_female',))
    masks={};T={}
    for k,(n,) in big.items():
        b=lf(f'skin_{n}_bare.jpg');h=lf(f'skin_{n}.jpg');b=b[tuple(ni)];h=h[tuple(ni)];d=np.abs(b-h).max(2);sc=ndi.gaussian_filter(np.clip((d-.03)/.12,0,1),2.5);masks.setdefault(k[0],[]).append(sc)
        # 두피 경계의 어두운 선을 지운다: 경계 근처를 흐린 살색으로 채운다
        ed=np.clip(ndi.gaussian_filter((ndi.maximum_filter(sc,15)-ndi.minimum_filter(sc,15)),4)*1.3,0,1)[...,None]*(pos[...,1:2]>1.60)*(pos[...,2:3]<.10)
        bl=np.stack([ndi.median_filter(b[::4,::4,c],15) for c in range(3)],2);bl=ndi.zoom(bl,(4,4,1),order=1);b=b*(1-ed)+bl*ed;T[k]=b
    x,y,z=pos[...,0],pos[...,1],pos[...,2];hy=S['joints'][5][1];ax=np.abs(x);eyeY=np.mean([p['pos'][:,1].mean() for p in S['parts'] if p['name']=='eye']);
    print('eyeY',eyeY,'head joint',hy)
    head=np.zeros((SKH,SKW));head[:1390,:740]=1
    g=lambda cx,cy,sx,sy:np.exp(-((ax-cx)**2/sx**2+(y-cy)**2/sy**2))*(z>.05)*head
    cheek=g(.044,eyeY-.043,.020,.018);nose=g(0,eyeY-.037,.012,.012)*.8;ear=np.exp(-((ax-.080)/.009)**2-((y-(eyeY-.018))/.028)**2-((z-.02)/.03)**2)*head
    for k,b in T.items():
        dark=k in('mn','fn');lum=b.mean(2,keepdims=True)
        # 고른 살색으로 살짝 당기고 볼·코·귀에 붉은 기를 더한다
        r=(cheek*.55+nose*.35+ear*.4)[...,None]*(.5 if dark else 1);b=b*(1-r)+b*np.array([1.06,.80,.78])*r
        if k in('fc','fn'):b=b*np.array([.965,.93,.90] if k=='fc' else [.95,.92,.90])
        # 눈 밑을 밝게, 점 제거 없이 자연스럽게
        ub=g(.030,eyeY-.018,.016,.007)[...,None]*.18;b=b*(1-ub)+np.minimum(b*1.12,1)*ub
        T[k]=np.clip(b,0,1)
    T['mb']=T['mc']**1*.42+T['mn']*.58;T['fb']=T['fc']*.45+T['fn']*.55;T['mb']*=np.array([1.04,.99,.95])
    for k,b in T.items():
        Image.fromarray((b*255).astype(np.uint8)).save(O+f's_{k}.webp',quality=88,method=6)
    # 가림 그림: R 두피 머리카락, G 수염, B 윤기(이마·코·입술), A 없음
    jaw=np.clip((eyeY-.052-y)/.02,0,1)*np.clip((y-(eyeY-.125))/.03,0,1)*np.clip((z-.0)/.03,0,1)*head
    lipc=np.exp(-((ax/.026)**2+((y-(eyeY-.0745))/.0095)**2))*(z>.07);jaw*=1-np.clip(lipc*1.6,0,1);jaw*=1-.75*np.clip(1-abs(ax-.030)/.014,0,1)*np.clip((y-(eyeY-.075))/.01,0,1)
    gl=g(0,eyeY+.045,.045,.03)*.7+g(0,eyeY-.02,.010,.035)*.9+g(.045,eyeY-.028,.018,.010)*.7+lipc*.9*head
    for s in 'mf':
        sc=np.max(masks[s],0)*(1-np.clip((z-.115)/.01,0,1)*(y<eyeY+.055));sc=np.clip(sc,0,1)*head
        # 짧은 머리 결
        rn=np.random.RandomState(1).rand(SKH,SKW);nz=ndi.gaussian_filter(rn,(1.6,.6));nz=(nz-nz.mean())/nz.std();
        a=np.stack([np.clip(sc*(1+.22*nz),0,1),np.clip(jaw*(.8+.25*nz),0,1),np.clip(gl,0,1)],2);Image.fromarray((a*255).astype(np.uint8)).save(O+f'mask_{s}.webp',quality=86,method=6)
def hair():
    for k,h in dict(A='short01',B='short02',D='short04',E='culturalibre_hair_02',F='afro01',P='ponytail01',Q='rehmanpolanski_hair_bun_brown',S='toigo_blunt_bob_with_bangs').items():
        im=Image.open(A+f'hair_{h}_dye.png').convert('RGBA').resize((1024,1024),Image.LANCZOS);a=np.asarray(im,np.float32)/255;l=a[...,:3].mean(2);al=a[...,3]
        mk=al>.3;l=dilate(l[...,None],mk)[...,0] if (~mk).any() else l
        lo=ndi.gaussian_filter(l,10);hi=l-lo;mu,sd=l[mk].mean(),l[mk].std()
        L=np.clip(.56+(lo-mu)*.55+hi*(1.15 if k!='F' else .7),.05 if k!='F' else .34,1)
        if k=='F':sol=ndi.binary_opening(ndi.binary_closing(al>.25,iterations=8),iterations=14);al=np.where(sol,1,al)
        gx,gy=ndi.sobel(l,1),ndi.sobel(l,0);s=5;Jxx,Jyy,Jxy=[ndi.gaussian_filter(v,s) for v in(gx*gx,gy*gy,gx*gy)]
        th=.5*np.arctan2(2*Jxy,Jxx-Jyy)+np.pi/2     # 결 방향(그림 좌표, y 아래)
        c2,s2=np.cos(2*th),np.sin(2*th);c2,s2=ndi.gaussian_filter(c2,9),ndi.gaussian_filter(s2,9)
        o=np.stack([L,c2*.5+.5,-s2*.5+.5,al],2);Image.fromarray((np.clip(o,0,1)*255).astype(np.uint8)).save(O+f'h_{k}.webp',quality=80,method=6,alpha_quality=80,exact=True)
    W=Image.new('L',(1024,512))
    for i,n in enumerate(['eyebrows_eyebrow001','eyebrows_eyebrow002','eyebrows_eyebrow004','eyebrows_eyebrow005','eyebrows_eyebrow008','eyebrows_eyebrow010','eyelashes_eyelashes01','eyelashes_eyelashes04']):
        a=np.asarray(Image.open(A+n+'.png').convert('RGBA').split()[3]).copy()
        if i<6:   # 눈썹마다 그린 자리가 달라 첫째 것의 자리에 맞춘다
            lb,nl=ndi.label(ndi.binary_dilation(a>70,iterations=5));sz=ndi.sum((a>70)*1.,lb,np.arange(1,nl+1));ks=np.argsort(-sz)[:2]+1;bb=sorted([ndi.find_objects((lb==k).astype(int))[0] for k in ks],key=lambda q:q[0].start)
            if i==0:ref=bb;b2=a
            else:
                b2=np.zeros_like(a)
                for r,q in zip(ref,bb):b2[r]=np.maximum(b2[r],np.asarray(Image.fromarray(np.where(ndi.binary_dilation(lb[q]>0),a[q],0).astype(np.uint8)).resize((r[1].stop-r[1].start,r[0].stop-r[0].start),Image.LANCZOS)))
            a=b2
        W.paste(Image.fromarray(a).resize((256,256),Image.LANCZOS),(i%4*256,i//4*256))
    W.save(O+'brow.webp',quality=90,method=6)
def kitn():
    N=1024;res=np.zeros((N,N,3),np.float32);res[...,0]=res[...,1]=.5;res[...,2]=1;MM=np.zeros((N,N),bool);H=np.zeros((N,N,3),np.float32)
    from kit1 import np as _;
    def vnorm(V,F):
        t=np.array([(f[0],f[a],f[a+1]) for f in F for a in range(1,len(f)-1)]);n=np.zeros_like(V);x=np.cross(V[t[:,1]]-V[t[:,0]],V[t[:,2]]-V[t[:,0]])
        for k in range(3):np.add.at(n,t[:,k],x)
        return n/np.maximum(np.linalg.norm(n,axis=1),1e-12)[:,None]
    for k in('shirt','shorts'):
        L=[]
        for q in(k,k+'1'):
            V,F,Lp,u=S['vh'][q];n=vnorm(V,F);
            if q==k:  # 잔주름을 조금 더 살린다
                pass
            tr=[];vi=[]
            for f,l in zip(F,Lp):
                for a in range(1,len(f)-1):tr.append((l[0],l[a],l[a+1]))
            vv=np.zeros(len(u),int)
            for f,l in zip(F,Lp):
                for a,b in zip(f,l):vv[b]=a
            if k=='shorts' or 1:
                # 거울로 겹친 자리(오른소매·오른다리)는 왼쪽 것만 쓴다
                keep=[t for t in tr if not((k=='shorts' and V[vv[list(t)],0].mean()<0) or (u[t[0]][0]<.455 and u[t[0]][1]<.43 and V[vv[list(t)],0].mean()<0))];tr=keep
            r,m=rast(u,np.array(tr),np.concatenate([n[vv],V[vv]],1),N,N);L.append((r,m))
        (h,m1),(l,m2)=L;m=m1&m2;lp=ndi.gaussian_filter
        P=dilate(l[...,3:],m2);du=np.gradient(P,axis=1);dv=-np.gradient(P,axis=0);n=dilate(l[...,:3],m2);n/=np.linalg.norm(n,axis=2,keepdims=True)+1e-9;hh=dilate(h[...,:3],m1);hh/=np.linalg.norm(hh,axis=2,keepdims=True)+1e-9
        t=du-n*(du*n).sum(2,keepdims=True);t/=np.linalg.norm(t,axis=2,keepdims=True)+1e-9;b=dv-n*(dv*n).sum(2,keepdims=True)-t*(dv*t).sum(2,keepdims=True);b/=np.linalg.norm(b,axis=2,keepdims=True)+1e-9
        d=np.stack([(hh*t).sum(2),(hh*b).sum(2)],2);d=np.clip(d*1.5,-.9,.9)
        # 주름 골 그늘: 고해상도 위치를 저해상도에서 뺀 높이
        ht=((dilate(h[...,3:],m1)-P)*n).sum(2);ht=ht-lp(ht,24)
        mm=ndi.binary_dilation(m,iterations=6);res[mm,:2]=d[mm]*.5+.5;res[mm,2]=np.clip(.78+ht[mm]*70,.35,1)
    Image.fromarray((np.clip(res,0,1)*255).astype(np.uint8)).save(O+'kitn.webp',quality=92,method=6)
def shoe():
    p=next(p for p in S['parts'] if p['name']=='shoe');N=1024;v=p['pos'].copy();s=v[:,0]>0;tri=np.array([t for t in p['tri'] if s[t].all()])
    c=v[s];z0,z1=c[:,2].min(),c[:,2].max();y0,y1=c[:,1].min(),c[:,1].max();xc=lambda z:np.interp(z,np.linspace(z0,z1,20),[ (lambda q:(q[:,0].min()+q[:,0].max())/2 if len(q) else np.nan)(c[abs(c[:,2]-zz)<.012]) for zz in np.linspace(z0,z1,20)])
    r,m=rast(p['uv'],tri,np.concatenate([v,p['nrm']],1),N,N);r=dilate(r,m);x,y,z=r[...,0],r[...,1],r[...,2];nx,ny,nz=r[...,3],r[...,4],r[...,5]
    t=(z-z0)/(z1-z0);cx=xc(np.clip(z,z0,z1));sx=(x-cx)/.05;out=np.sign(sx);h=(y-y0)/(y1-y0)
    sm=lambda a,b,q:np.clip((q-a)/(b-a),0,1);print('shoe',z0,z1,y0,y1)
    sole=1-sm(.026,.030,y-y0);bottom=(ny<-.6)*1.
    acc=np.zeros((N,N));  # 옆면 번개 무늬(직접 지은 것): 비스듬한 두 줄
    for k,w in((.47,.030),(.57,.017)):acc=np.maximum(acc,1-sm(w*.8,w,abs(t-k+ (h-.35)*.35)))
    acc*=sm(.35,.5,abs(sx))*sm(.10,.16,h)*(ny<.75);acc=np.maximum(acc,(t>.90)*sm(.18,.2,h)*0);heel=(1-sm(.10,.115,t))*(h>.2);acc=np.maximum(acc,heel*.9)
    # 끈과 혀: 발등
    lace=(ny>.35)*(1-sm(.30,.36,abs(sx)))*sm(.42,.44,t)*(1-sm(.66,.68,t));bars=(np.sin((t*1.0+abs(sx)*.06)*2*np.pi*19)*.5+.5);ln=np.clip(bars*1.6-.3,0,1)*lace
    stitch=lambda d,w=.0022:np.clip(1-abs(d)/w,0,1);st=stitch(abs(sx)-.44,.03)*sm(.38,.42,t)*(1-sm(.68,.72,t))*(ny>.1);toe=stitch(t-.80-(abs(sx)*.05),.006)*(h>.18)
    mesh=(np.sin(x*2600)*np.sin(z*2600))*sm(.6,.7,t)*(h>.2)*.5
    ht=ln*1.0+acc*.45+lace*-.2-st*.5-toe*.6+sole*.8+mesh*.18;ht=ndi.gaussian_filter(ht,1.2);px=.00028
    gx,gy=np.gradient(ht,axis=1),-np.gradient(ht,axis=0);k=2.6;nmx,nmy=-gx*k,-gy*k;ln_=np.sqrt(nmx**2+nmy**2+1);nmx/=ln_;nmy/=ln_
    shade=np.clip(1-.35*lace*(1-ln)-.3*st-.25*toe-.12*sm(.0,.1,.12-h),0,1)
    R=np.clip(acc+ln*.0,0,1);G=np.clip(sole+bottom,0,1)
    a=np.stack([R,G,shade*(1-.0*ln)],2);Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)).resize((512,512),Image.LANCZOS).save(O+'shoe.webp',quality=90,method=6)
    a=np.stack([nmx*.5+.5,nmy*.5+.5,np.clip(ln,0,1)],2);Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)).resize((512,512),Image.LANCZOS).save(O+'shoen.webp',quality=90,method=6)
def detail():
    # RG 땀구멍 법선, B 천 짜임 높이, 되풀이 무늬 256
    N=256;rs=np.random.RandomState(5);f=np.zeros((N,N))
    pts=rs.rand(1500,2)*N;im=np.zeros((N,N));im[pts[:,0].astype(int),pts[:,1].astype(int)]=1;pore=-ndi.gaussian_filter(im,1.5,mode='wrap');pore/=abs(pore).max();ns=ndi.gaussian_filter(rs.rand(N,N),2.2,mode='wrap');ns=(ns-ns.mean())/ns.std()*.16
    h=pore+ns;gx=(np.roll(h,-1,1)-np.roll(h,1,1));gy=(np.roll(h,-1,0)-np.roll(h,1,0));k=2.2
    Y,X=np.mgrid[0:N,0:N];w=np.maximum(np.sin(X/N*2*np.pi*32)*np.cos(Y/N*2*np.pi*16),np.sin(X/N*2*np.pi*32+np.pi)*np.cos(Y/N*2*np.pi*16+np.pi));hole=((((X//8+(Y//8)%2*0)%2==0)&((Y//8)%2==0)))*1.
    w=np.clip(.62+.38*(np.sin(X/N*2*np.pi*32)*np.sin(Y/N*2*np.pi*32)),0,1)
    a=np.stack([-gx*k*.5+.5,gy*k*.5+.5,w],2);Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)).save(O+'detail.webp',lossless=True)
for f in sys.argv[1:]:globals()[f]()
