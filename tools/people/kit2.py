from kit1 import *;import time,rn
g=sys.argv[1];bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
P=norm(human(**TPL[g]));V=SU['pos'](P);c=comps(SU['F'],SU['n']);kid={x:i for i,x in enumerate(sorted(set(c)))}
yb=[min(V[i,1] for i in range(SU['n']) if c[i]==x) for x in kid];sh=list(kid)[int(np.argmax(yb))]
J=lambda n:P[BM['joints'][n+'____head']].mean(0)
def part(sel):
    ids=[i for i in range(SU['n']) if sel(i)];mp={v:k for k,v in enumerate(ids)}
    fi=[k for k,f in enumerate(SU['F']) if f[0] in mp];return ids,[[mp[v] for v in SU['F'][k]] for k in fi],[SU['U'][k] for k in fi]
def collide(P,off):
    keep=[f for f in FV if P[f,1].min()>.35];o=tomesh(P,keep);o.modifiers.new('c','COLLISION');o.collision.thickness_outer=off;o.collision.cloth_friction=8;return o
def sim(V,F,U,uv,pin,frames,grow,lvl=2,mass=.25,bend=.6,quality=8):
    o=tomesh(V,F,U,uv);vg=o.vertex_groups.new(name='pin')
    for i,w in enumerate(pin):
        if w>0:vg.add([i],float(w),'REPLACE')
    s=o.modifiers.new('s','SUBSURF');s.levels=s.render_levels=lvl;s.uv_smooth='NONE';s.boundary_smooth='PRESERVE_CORNERS'
    c=o.modifiers.new('c','CLOTH');q=c.settings;q.quality=quality;q.mass=mass;q.tension_stiffness=q.compression_stiffness=12;q.shear_stiffness=6;q.bending_stiffness=bend
    q.vertex_group_mass='pin';q.shrink_min=-grow;q.shrink_max=-grow;c.collision_settings.distance_min=.004;c.collision_settings.collision_quality=3
    c.collision_settings.use_self_collision=False;c.point_cache.frame_end=frames
    t=time.time()
    for f in range(1,frames+1):S.frame_set(f)
    r=get(o);c.show_viewport=False;s.levels=1;r1=get(o);s.levels=2;r2=get(o);print('sim',len(r[0]),time.time()-t,abs(r[0]-r2[0]).max(0));bpy.data.objects.remove(o);return r2,r1,r
co=collide(P,.004);out={}
# 반바지: 무릎 위에서 자른다
ids2,F,U=part(lambda i:c[i]!=sh);X=V[ids2].copy()
kn=J('lowerleg01.L');hp=J('upperleg01.L');cut=kn[1]+.135
o=tomesh(X,F,U,SU['uv']);bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,0,cut),plane_no=(0,0,1),clear_inner=True)
bm.to_mesh(o.data);bm.free();X,F,L,u=get(o,0);bpy.data.objects.remove(o)
wy=X[:,1].max()
for i,p in enumerate(X):
    s=1 if p[0]>0 else -1;t=np.clip((hp[1]-p[1])/(hp[1]-cut),0,1);k=np.clip((hp[1]+.03-p[1])/.1,0,1)
    a=hp+(kn-hp)*np.clip((hp[1]-p[1])/(hp[1]-kn[1]),0,1);a=a*[s,1,1];d=(p-a)*[1,0,1]
    r=np.linalg.norm(d);inner=(d[0]*s<0)
    X[i]+=d/max(r,1e-6)*k*(.012+.034*t)*(.55 if inner else 1)
    if p[1]>hp[1]: X[i]+=d/max(r,1e-6)*[1,0,1]*.002
pin=np.clip((X[:,1]-(wy-.05))/.03,0,1)
out['shorts']=(None,X,F,L,sim(X,F,L,u,pin,34,.03,bend=.5));out['su']=u
v,f,L_,u_=out['shorts'][4][2];o=tomesh(v,f);o.modifiers.new('c','COLLISION');o.collision.thickness_outer=.005;o.collision.cloth_friction=4
# 셔츠
ids,F,U=part(lambda i:c[i]==sh);X=V[ids].copy()
nm=np.zeros_like(X)
for f in F:
    a=np.cross(X[f[1]]-X[f[0]],X[f[2]]-X[f[0]]);nm[f]+=a
nm/=np.linalg.norm(nm,axis=1)[:,None]
ar=J('upperarm01.L');el=J('lowerarm01.L')
ax=(el-ar)/np.linalg.norm(el-ar)
for i,p in enumerate(X):
    s=1 if p[0]>0 else -1;q=p*[s,1,1];t=((q-ar)@ax);
    d=q-ar-ax*t;dn=np.linalg.norm(d)
    tor=np.clip((ar[1]+.02-p[1])/.25,0,1)*(abs(p[0])<ar[0]+.02)
    X[i]+=nm[i]*(.004+.014*tor+(.012 if g=='m' else .03)*np.clip((1.15-p[1])/.12,0,1))
    if t>.02 and abs(p[0])>ar[0]*1.02: X[i]+=d*[s,1,1]*np.clip((t-.02)/.12,0,1)*.32+ax*[s,1,1]*np.clip((t-.02)/.1,0,1)*.045   # 소매통을 넓히고 길게
yc=X[:,1].max()
ec=defaultdict(int)
for f in F:
    for k in range(len(f)):e=tuple(sorted((f[k],f[(k+1)%len(f)])));ec[e]+=1
low=sorted({v for e,n in ec.items() if n==1 for v in e if X[v,1]<1.15});az=lambda q:np.arctan2(q[...,0],q[...,2]*1.6)
la=az(X[low]);
for i in np.where(X[:,1]<1.25)[0]:
    dd=np.abs((la-az(X[i])+np.pi)%(2*np.pi)-np.pi);j=np.argsort(dd)[:3];hy=(X[low][j,1]/(dd[j]+.02)).sum()/(1/(dd[j]+.02)).sum()
    X[i,1]=1.25-(1.25-X[i,1])*(1.25-.945)/(1.25-hy)
pin=np.clip((X[:,1]-(yc-.045))/.02,0,1)*(abs(X[:,0])<.12)
out['shirt']=(ids,X,F,U,sim(X,F,U,SU['uv'],pin,38,.05,bend=.3))
pickle.dump(out,open(f'kit_{g}.pkl','wb'))
for k,cc in(('shirt',(.7,.03,.05)),('shorts',(.8,.8,.8))):
    v,f,L,u=out[k][4][2];O.append((v,f,None,None,cc))
