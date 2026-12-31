# 유니폼 만들기: 셔츠와 반바지를 몸 위에서 천 시뮬레이션해 주름을 만든다
from mh import *;import bpy,bmesh,sys,pickle
from collections import defaultdict
def comps(F,n):
    p=list(range(n))
    def f(x):
        while p[x]!=x:p[x]=p[p[x]];x=p[x]
        return x
    for q in F:
        for v in q[1:]:p[f(v)]=f(q[0])
    return [f(i) for i in range(n)]
SU=proxy('proxies/outfit_male_casualsuit04.pack')
TPL={'m':dict(g='male',race={'caucasian':1},child=0.05,muscle=.68,weight=.42,height=.5,prop=.75),
     'f':dict(g='female',race={'caucasian':1},child=0.05,muscle=.62,weight=.42,height=.5,prop=.75)}
SC={}
def norm(P):  # 바닥을 0으로, 골반 높이를 원래 뼈대에 맞춘다
    f=P[:13380,1].min();P=P.copy();P[:,1]-=f
    return P*(0.963/P[BM['joints']['upperleg01.L____head']].mean(0)[1])
def tomesh(V,F,U=None,uv=None):
    me=bpy.data.meshes.new('m');me.from_pydata([(x,-z,y) for x,y,z in V],[],[list(map(int,f)) for f in F])
    if U is not None:
        u=me.uv_layers.new(name='uv');u.data.foreach_set('uv',np.concatenate([uv[f] for f in U]).ravel().astype(np.float32))
    o=bpy.data.objects.new('o',me);bpy.context.scene.collection.objects.link(o);return o
def get(o,dep=True):
    if dep: d=bpy.context.evaluated_depsgraph_get();me=o.evaluated_get(d).to_mesh()
    else: me=o.data
    V=np.zeros(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',V);V=V.reshape(-1,3);V=np.stack([V[:,0],V[:,2],-V[:,1]],1)
    F=[list(p.vertices) for p in me.polygons];L=[list(p.loop_indices) for p in me.polygons]
    u=np.zeros(len(me.loops)*2,np.float32);me.uv_layers[0].data.foreach_get('uv',u);return V.astype(float),F,L,u.reshape(-1,2)
if __name__=='__main__':
    g=sys.argv[1];P=norm(human(**TPL[g]))
    V=SU['pos'](P*10)*.1 if 0 else SU['pos'](P)
    c=comps(SU['F'],SU['n']);d=defaultdict(list)
    for i,x in enumerate(c):d[x].append(i)
    for k,v in d.items(): print('comp',len(v),V[v].min(0).round(2),V[v].max(0).round(2))
