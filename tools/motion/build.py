"""동작 묶음(motion.js) 만들기: python3 tools/motion/build.py <GLB 폴더> [미리보기 폴더]
원본: CMU 모션캡처(mocap.cs.cmu.edu)와 100STYLE(Ian Mason, CC BY 4.0)의 뼈대 파일, 나머지는 keys.py 의 키프레임."""
import sys, os, json, base64, glob
sys.path.insert(0, os.path.dirname(__file__))
from mo import *
SRC, PV = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None
def src(n, a=0, b=None, vm=1.):
    c = load(glob.glob(f'{SRC}/{n}*.glb')[0]); c = ground(c); c = flat_feet(c, contacts(c, vm)); c = ground(c); return c.cut(a, b or c.n)
def heading(c):
    d = c.h[-1]-c.h[0]; return np.arctan2(d[0], d[2])
def cycle(name, n, a, b, mir=False, sym=True, dirn=0, vm=1.2, amp=1., arm=1., lean=0., speed=None, M=32, off=None, stance=None):
    """a~b 프레임(같은 발이 닿는 순간끼리)을 한 바퀴로. dirn: 진행 방향(라디안, 몸 기준)"""
    c = src(n, vm=vm).smooth(.012).cut(a, b+1); 
    if mir: c = c.mirror()
    c = c.yaw(dirn-heading(c)); T = (c.n-1)/c.fps; D = np.linalg.norm((c.h[-1]-c.h[0])[[0, 2]]); u = np.linspace(0, 1, c.n)[:, None]
    # 몸이 바라보는 방향 평균은 앞(+z)
    h = c.h-(c.h[-1]-c.h[0])*u; m = h.mean(0); h[:, [0, 2]] -= m[[0, 2]]
    q = qcont(c.q); e = qlog(qmul(qinv(q[-1]), np.where(np.sum(q[0]*q[-1], -1, keepdims=True) < 0, -q[0], q[0]))); q = qmul(q, qexp(e[None]*(u[:, :, None]-.0))) if True else q
    c = Clip(q, h, c.fps).at(np.linspace(0, c.n-1, M+1)).cut(0, M)
    if sym:
        r = c.mirror(); k = M//2; r = Clip(np.roll(r.q, k, 0), np.roll(r.h, k, 0), c.fps); s = np.sum(r.q*c.q, -1, keepdims=True) < 0
        c = Clip(c.q+np.where(s, -r.q, r.q), (c.h+r.h)/2, c.fps)
    if amp != 1 or arm != 1 or lean:
        q = c.q.copy()
        for i, bn in enumerate(BONES):
            f = amp if bn[:3] in ('Leg', 'Shi', 'Foo') else arm if bn[:3] in ('Arm', 'For') else 1.1 if i in (0, 1, 2) else 1
            m = qnorm(q[:, i].mean(0) if True else 0); q[:, i] = qmul(m, qexp(qlog(qmul(qinv(m), q[:, i]))*f))
        q[:, 1] = qmul(qaa([1, 0, 0], np.radians(lean*.5)), q[:, 1]); q[:, 0] = qmul(qaa([1, 0, 0], np.radians(lean*.5)), q[:, 0]); q[:, 5] = qmul(q[:, 5], qaa([1, 0, 0], np.radians(-lean*.7)))
        c = Clip(q, c.h, c.fps)
    v = speed or D/T; T = T if not speed else off; D = v*T; c.fps = M/T; P = c.fk()[1]; dv = np.array([np.sin(dirn), 0, np.cos(dirn)])*D/M   # 한 칸에 몸이 나아가는 거리
    ct = []; W = c
    for k, s in enumerate('LR'):
        i, f = B['Toe'+s], B['Foot'+s]; t = P[:, i]; vz = (np.roll(t, -1, 0)-np.roll(t, 1, 0))/2+dv; low = t[:, 1] < J[i, 1]+.05; sl = np.linalg.norm(vz, axis=1)/(D/M) < (.42 if v > 2 else .55)
        K = low & sl
        if stance: K = np.zeros(M, bool); K[(np.arange(int(M*stance))+(M//2 if s == 'R' else 0)) % M] = 1
        # 가장 긴 한 구간만
        r = np.flatnonzero(~K); st = r[0] if len(r) else 0; sp = max(spans(np.roll(K, -st)), key=lambda x: x[1]-x[0]); a_, L = (sp[0]+st) % M, sp[1]-sp[0]
        idx = (np.arange(L)+a_) % M; mid = t[idx].mean(0)-0; tg = P[:, f].copy(); w = np.zeros(M); tm = np.arange(L)-(L-1)/2
        goal = mid-dv*tm[:, None]; goal[:, 1] = J[i, 1]; dl = np.zeros((M, 3)); dl[idx] = goal-t[idx]
        # 앞뒤로 부드럽게 풀기
        E = max(3, int(M*.16)); e0, e1 = dl[idx[0]], dl[idx[-1]]
        for j in range(1, E+1):
            z = 1-j/(E+1); z = z*z*(3-2*z); p, r_ = (a_-j) % M, (a_+L-1+j) % M
            if p not in idx: dl[p] += e0*z
            if r_ not in idx: dl[r_] += e1*z
        # 흔들리는 발이 바닥을 뚫지 않게
        for j in range(M):
            y = min(t[j, 1]+dl[j, 1]-J[i, 1], P[j, f, 1]+dl[j, 1]-J[f, 1]+.0)
            if j not in idx and y < .012: dl[j, 1] += .012-y
        W = leg_to(W, s, P[:, f]+dl); ct.append([round(a_/M, 3), round(L/M, 3)])
    print(f'{name:8s} v {v:.2f} m/s  T {T:.3f}s  D {D:.2f}m  디딤 {ct}'); W.meta = dict(loop=1, sp=round(v, 3), D=round(D, 3), ct=ct); return W
def act(n, a, b, hit=None, face=None, root=True, mir=False, vm=.8, sm=.01, fps=30, rate=1, ry=None):
    """한 번 하는 동작. a,b,hit 는 초. 골반의 큰 이동은 따로 떼어 r 에 둔다"""
    c = tame(src(n, vm=vm).smooth(sm), ['HandL', 'HandR', 'ToeL', 'ToeR', 'FootL', 'FootR'], .045).cut(int(a*60), int(b*60)+1); 
    if mir: c = c.mirror()
    k = int(((face if face is not None else hit or 0))*60); k = min(max(k, 0), c.n-1); f = qrot(c.q[k, 0], np.array([0, 0, 1.])); c = c.yaw(-np.arctan2(f[0], f[2]) if ry is None else ry)
    c.fps *= rate; return finish(c, hit/rate if hit is not None else None, root, fps, vm)
def finish(c, hit=None, root=True, fps=30, vm=.7, loop=0, ct=None):
    K = contacts(c, vm) if ct is None else ct; q = c.fps; ks = [[(round(a/q, 3), round(b/q, 3)) for a, b in spans(k) if (b-a)/q > .06] for k in K]
    dur = (c.n-1)/q; r = np.zeros((c.n, 3))
    if root:
        s = .1*q; R = int(s*3); w = np.exp(-.5*(np.arange(-R, R+1)/s)**2); w /= w.sum(); r = np.stack([np.convolve(np.pad(c.h[:, i], R, 'edge'), w, 'valid') for i in range(3)], -1); r[:, 1] = 0; r -= r[int((hit or 0)*q)]
    c.h[:, [0, 2]] -= c.h[int((hit or 0)*q)][[0, 2]] if root else 0; c.h -= r; d = Clip(c.q, r, q).resample(fps).h; c = c.resample(fps); c.r = d; c.meta = dict(loop=loop, dur=round(dur, 3), ct=ks)
    if hit is not None: c.meta['hit'] = round(hit, 3)
    return c
C = {}
C['walk'] = cycle('walk', '35_01', 10, 78, vm=.5)
C['jog'] = cycle('jog', '35_17', 17, 62, vm=1)
C['run'] = cycle('run', '102_05', 7, 46, mir=True, vm=1.3)
C['sprint'] = cycle('sprint', '102_05', 7, 46, mir=True, vm=1.3, amp=1.16, arm=1.25, lean=7, speed=7.7, off=.52, stance=.24)
C['back'] = cycle('back', 'Neutral_BW', 206, 287, dirn=np.pi, vm=.6)
C['backrun'] = cycle('backrun', 'Neutral_BR', 451, 493, dirn=np.pi, vm=.8)
C['side'] = cycle('side', 'Neutral_SR', 208, 252, dirn=np.pi/2, sym=False, vm=.8)
_s = C['side']; r = _s.mirror()
C['shoot'] = act('10_03', .55, 2.1, .6, vm=.7); C['shoot2'] = act('11_01', 3.05, 4.7, .37, vm=.7); C['pass'] = act('10_05', 2.15, 3.45, .4, vm=.7)
if __name__ == '__main__':
    import keys as KY
    KY.add(C, act, finish, src, cycle)
    buf = b''; MO = {}
    for k, c in C.items():
        r = getattr(c, 'r', np.zeros((c.n, 3))); q = qcont(c.q); MO[k] = dict(n=c.n, fps=round(c.fps, 3), o=len(buf), **c.meta)
        lim = lambda x: np.clip(np.round(x), -32767, 32767).astype('<i2').tobytes(); buf += lim(q*32767)+lim(c.h*8000)+lim(r[:, [0, 2]]*4000)
    js = "// 동작 자료. tools/motion/build.py 가 만든다(직접 고치지 않는다).\n// 걷기·달리기·킥·점프·일어나기: 카네기멜런대 모션캡처(mocap.cs.cmu.edu, NSF EIA-0196217). 뒤로·옆으로: 100STYLE(Ian Mason, CC BY 4.0). 나머지는 직접 짠 키프레임.\n"
    js += '// 한 프레임 = 회전 22x4(int16/32767), 골반 3(int16/8000 m), 몸 이동 2(int16/4000 m)\n'
    js += 'export const MO='+json.dumps(MO, separators=(',', ':'))+";\nexport const MOB='"+base64.b64encode(buf).decode()+"';\n"
    open(os.path.join(os.path.dirname(__file__), '../../motion.js'), 'w').write(js); print(len(C), '동작', len(js)//1024, 'KB', sum(c.n for c in C.values()), '프레임')
if PV:
    if len(sys.argv) > 4: sys.exit()
    os.makedirs(PV, exist_ok=True)
    only = sys.argv[3].split(',') if len(sys.argv) > 3 else C
    def full(c):
        r = getattr(c, 'r', 0); return Clip(c.q, c.h+r, c.fps)
    strip([(k, full(C[k])) for k in only], PV+'/strip.png', float(os.environ.get('STEP', .05)), view=(float(os.environ.get('YAW', 55)), 10), cols=18, s=60, W=100, H=150, follow=not os.environ.get('FIX'))
