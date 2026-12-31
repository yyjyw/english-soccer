"""모션 자료 다루기: GLB 뼈대 읽기, 우리 뼈대(22개)로 옮기기, 막대 인형 그리기. numpy 만 쓴다."""
import json, struct, numpy as np

# ── 사원수 (x,y,z,w) ──
def qmul(a, b):
    a, b = np.broadcast_arrays(a, b)
    ax, ay, az, aw = np.moveaxis(a, -1, 0); bx, by, bz, bw = np.moveaxis(b, -1, 0)
    return np.stack([aw*bx+ax*bw+ay*bz-az*by, aw*by-ax*bz+ay*bw+az*bx, aw*bz+ax*by-ay*bx+az*bw, aw*bw-ax*bx-ay*by-az*bz], -1)
def qinv(q): return q * np.array([-1, -1, -1, 1.])
def qrot(q, v):
    u = q[..., :3]; t = 2*np.cross(u, v); return v + q[..., 3:]*t + np.cross(u, t)
def qnorm(q): return q/np.linalg.norm(q, axis=-1, keepdims=True)
def qaa(axis, ang):
    axis = np.asarray(axis, float); axis = axis/np.linalg.norm(axis, axis=-1, keepdims=True); ang = np.asarray(ang, float)[..., None]
    return np.concatenate([axis*np.sin(ang/2), np.cos(ang/2)*np.ones_like(ang)], -1)
def qarc(a, b):
    a = a/np.linalg.norm(a, axis=-1, keepdims=True); b = b/np.linalg.norm(b, axis=-1, keepdims=True)
    return qnorm(np.concatenate([np.cross(a, b), 1+np.sum(a*b, -1, keepdims=True)], -1))
def qlog(q):
    q = np.where(q[..., 3:] < 0, -q, q); s = np.linalg.norm(q[..., :3], axis=-1, keepdims=True)
    return q[..., :3]/np.maximum(s, 1e-9)*2*np.arctan2(s, q[..., 3:])
def qexp(v):
    a = np.linalg.norm(v, axis=-1, keepdims=True); return np.concatenate([v/np.maximum(a, 1e-9)*np.sin(a/2), np.cos(a/2)], -1)
def qslerp(a, b, t): return qnorm(qmul(a, qexp(qlog(qmul(qinv(a), b))*np.asarray(t)[..., None] if np.ndim(t) else qlog(qmul(qinv(a), b))*t)))
def qcont(q):
    """시간 축으로 부호를 이어 준다"""
    q = q.copy()
    for i in range(1, len(q)):
        s = np.sum(q[i]*q[i-1], -1) < 0; q[i][s] *= -1
    return q
def euler(x=0, y=0, z=0, order='YXZ'):
    """도 단위. YXZ = 먼저 z, 다음 x, 마지막 y 회전(부모 기준)"""
    Q = {'X': qaa([1, 0, 0], np.radians(x)), 'Y': qaa([0, 1, 0], np.radians(y)), 'Z': qaa([0, 0, 1], np.radians(z))}
    return qmul(qmul(Q[order[0]], Q[order[1]]), Q[order[2]])

# ── 우리 뼈대 ──
BONES = "Hips Spine Spine1 Chest Neck Head ClavL ArmL ForeL HandL ClavR ArmR ForeR HandR LegL ShinL FootL ToeL LegR ShinR FootR ToeR".split()
B = {b: i for i, b in enumerate(BONES)}
PAR = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 3, 10, 11, 12, 0, 14, 15, 16, 0, 18, 19, 20]
J = np.array([[0, .968, -.061], [0, 1.061, -.0278], [0, 1.1221, -.0187], [0, 1.1824, -.0274], [0, 1.5324, .0125], [0, 1.6302, .0476],
  [.0231, 1.4569, .0242], [.2112, 1.4275, .0193], [.3803, 1.2342, .0173], [.5163, 1.1041, .211], [-.0231, 1.4569, .0242], [-.2112, 1.4275, .0193],
  [-.3803, 1.2342, .0173], [-.5163, 1.1041, .211], [.1098, .969, -.0063], [.1478, .5368, .0282], [.1997, .0901, .0155], [.1966, .0471, .1619],
  [-.1098, .969, -.0063], [-.1478, .5368, .0282], [-.1997, .0901, .0155], [-.1966, .0471, .1619]])
OFF = np.array([J[i]-(J[p] if p >= 0 else 0) for i, p in enumerate(PAR)])
MIR = [B[b[:-1]+('R' if b[-1] == 'L' else 'L')] if b[-1] in 'LR' and b not in ('Hips',) else B[b] for b in BONES]

def tame(c, joints, sec):
    """몇몇 관절만 더 부드럽게"""
    k = c.smooth(sec); q = qcont(c.q); i = [B[j] for j in joints]; q[:, i] = k.q[:, i]; return Clip(q, c.h, c.fps)
class Clip:
    """q: (n,22,4) 부모 기준 회전, h: (n,3) 골반이 기본 자리에서 움직인 거리(미터)"""
    def __init__(s, q, h, fps=60): s.q, s.h, s.fps = qnorm(np.asarray(q, float)), np.asarray(h, float).copy(), fps
    @property
    def n(s): return len(s.q)
    def fk(s):
        G = np.zeros_like(s.q); P = np.zeros((s.n, 22, 3))
        for i, p in enumerate(PAR):
            if p < 0: G[:, i] = s.q[:, i]; P[:, i] = J[0]+s.h
            else: G[:, i] = qmul(G[:, p], s.q[:, i]); P[:, i] = P[:, p]+qrot(G[:, p], OFF[i])
        return G, P
    def cut(s, a, b): return Clip(s.q[a:b], s.h[a:b], s.fps)
    def mirror(s):
        q = s.q[:, MIR]*np.array([1, -1, -1, 1]); return Clip(q, s.h*np.array([-1, 1, 1]), s.fps)
    def yaw(s, a, about=None):
        """전체를 a(라디안) 돌린다"""
        r = qaa([0, 1, 0], a); q = s.q.copy(); q[:, 0] = qmul(r, q[:, 0]); c = np.zeros(3) if about is None else about
        return Clip(q, qrot(r, s.h+J[0]-c)+c-J[0], s.fps)
    def at(s, t):
        """실수 프레임 번호 배열로 다시 뽑는다"""
        t = np.clip(np.asarray(t, float), 0, s.n-1); a = np.floor(t).astype(int); b = np.minimum(a+1, s.n-1); u = (t-a)
        q = qcont(s.q); return Clip(qslerp(q[a], q[b], np.repeat(u[:, None], 22, 1)), s.h[a]*(1-u[:, None])+s.h[b]*u[:, None], s.fps)
    def resample(s, fps):
        n = int(round((s.n-1)*fps/s.fps))+1; c = s.at(np.linspace(0, s.n-1, n)); c.fps = fps; return c
    def smooth(s, sec):
        """가우스로 부드럽게(잔떨림 제거)"""
        k = sec*s.fps
        if k < .3: return s
        r = int(np.ceil(k*3)); w = np.exp(-.5*(np.arange(-r, r+1)/k)**2); w /= w.sum()
        f = lambda x: np.apply_along_axis(lambda v: np.convolve(np.pad(v, r, 'edge'), w, 'valid'), 0, x)
        return Clip(f(qcont(s.q)), f(s.h), s.fps)
def from_global(G, h, fps):
    q = G.copy()
    for i, p in enumerate(PAR):
        if p >= 0: q[:, i] = qmul(qinv(G[:, p]), G[:, i])
    return Clip(q, h, fps)

# ── GLB ──
CMU = dict(Hips='root', Spine='lowerback', Spine1='upperback', Chest='thorax', Neck='lowerneck', Head='head', ClavL='lclavicle', ArmL='lhumerus', ForeL='lradius', HandL='lhand',
  ClavR='rclavicle', ArmR='rhumerus', ForeR='rradius', HandR='rhand', LegL='lfemur', ShinL='ltibia', FootL='lfoot', ToeL='ltoes', LegR='rfemur', ShinR='rtibia', FootR='rfoot', ToeR='rtoes')
STY = dict(Hips='Hips', Spine='Chest', Spine1='Chest2', Chest='Chest4', Neck='Neck', Head='Head', ClavL='LeftCollar', ArmL='LeftShoulder', ForeL='LeftElbow', HandL='LeftWrist',
  ClavR='RightCollar', ArmR='RightShoulder', ForeR='RightElbow', HandR='RightWrist', LegL='LeftHip', ShinL='LeftKnee', FootL='LeftAnkle', ToeL='LeftToe', LegR='RightHip', ShinR='RightKnee', FootR='RightAnkle', ToeR='RightToe')
def load(path, a=0, b=None):
    f = open(path, 'rb').read(); n = struct.unpack('<I', f[12:16])[0]; g = json.loads(f[20:20+n]); bn = f[28+n:]
    def acc(i):
        A = g['accessors'][i]; v = g['bufferViews'][A['bufferView']]; o = v.get('byteOffset', 0)+A.get('byteOffset', 0); c = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[A['type']]
        dt = {5126: '<f4', 5122: '<i2'}[A['componentType']]; x = np.frombuffer(bn, dt, A['count']*c, o).reshape(-1, c).astype(float)
        return x/32767 if dt == '<i2' else x
    N = g['nodes']; par = [-1]*len(N); an = g['animations'][0]; T = max((acc(s['input'])[:, 0] for s in an['samplers']), key=len); m = len(T); fps = (m-1)/(T[-1]-T[0])
    for i, x in enumerate(N):
        for c in x.get('children', []): par[c] = i
    R = np.tile([0, 0, 0, 1.], (m, len(N), 1)); pos = np.tile([x.get('translation', [0, 0, 0]) for x in N], (m, 1, 1)).astype(float); hip = None
    for c in an['channels']:
        s = an['samplers'][c['sampler']]; t = acc(s['input'])[:, 0]; v = acc(s['output']); i = c['target']['node']
        if c['target']['path'] == 'rotation':
            v = qcont(v[:, None])[:, 0]; R[:, i] = qnorm(np.stack([np.interp(T, t, v[:, k]) for k in range(4)], -1))
        elif c['target']['path'] == 'translation': pos[:, i] = np.stack([np.interp(T, t, v[:, k]) for k in range(3)], -1)
    b = b or m; R, pos = R[a:b], pos[a:b]; m = b-a; G = np.zeros_like(R); P = np.zeros((m, len(N), 3)); r0 = np.zeros((len(N), 3))
    for i in range(len(N)):
        p = par[i]; o = np.array(N[i].get('translation', [0, 0, 0]), float)
        if p < 0 or 'mesh' in N[i]: G[:, i] = R[:, i]; P[:, i] = pos[:, i]
        else: G[:, i] = qmul(G[:, p], R[:, i]); P[:, i] = P[:, p]+qrot(G[:, p], pos[:, i]); r0[i] = r0[p]+o
    ids = {x.get('name'): i for i, x in enumerate(N)}; M = CMU if 'lfemur' in ids else STY; S = [ids[M[b]] for b in BONES]
    # 기본 자세의 뼈 방향 차이를 맞춘다
    D = {'ArmL': 'ForeL', 'ForeL': 'HandL', 'ArmR': 'ForeR', 'ForeR': 'HandR', 'LegL': 'ShinL', 'ShinL': 'FootL', 'LegR': 'ShinR', 'ShinR': 'FootR'}
    Q = G[:, S].copy(); w = {'HandL': 'lwrist', 'HandR': 'rwrist'} if M is CMU else {}
    rs = lambda bn_: r0[ids[w[bn_]]] if bn_ in w else r0[ids[M[bn_]]]
    for x, y in D.items():
        A = qarc(J[B[y]]-J[B[x]], rs(y)-rs(x)); Q[:, B[x]] = qmul(Q[:, B[x]], A)
        if y in ('HandL', 'HandR'): Q[:, B[y]] = qmul(Q[:, B[y]], A)
    leg = lambda p: sum(np.linalg.norm(p[B[a_]]-p[B[b_]]) for a_, b_ in (('LegL', 'ShinL'), ('ShinL', 'FootL'), ('LegR', 'ShinR'), ('ShinR', 'FootR')))/2
    k = leg(J)/leg(r0[S]); hp = (P[:, S[B['LegL']]]+P[:, S[B['LegR']]])/2*k
    hj = (J[B['LegL']]+J[B['LegR']])/2-J[0]
    return from_global(Q, hp-qrot(Q[:, 0], hj)-J[0], fps)

def ground(c, q=.02):
    """발가락·발목 가장 낮은 높이를 기본 자세 높이에 맞춘다"""
    P = c.fk()[1]; lo = np.minimum(np.minimum(P[:, B['ToeL'], 1], P[:, B['ToeR'], 1])-J[B['ToeL'], 1], np.minimum(P[:, B['FootL'], 1], P[:, B['FootR'], 1])-J[B['FootL'], 1])
    c.h[:, 1] -= np.quantile(lo, q); return c
def contacts(c, vmax=.6, hmax=.045):
    """발마다 땅에 붙어 있는지: 발가락이 낮고 느릴 때"""
    P = c.fk()[1]; out = []
    for s in 'LR':
        t = P[:, B['Toe'+s]]; v = np.gradient(t, axis=0)*c.fps; out.append((np.linalg.norm(v, axis=1) < vmax) & (t[:, 1] < J[B['ToeL'], 1]+hmax))
    return np.array(out)
def strip(clips, path, step=.05, view=(35, 12), W=110, H=170, cols=16, s=70, follow=True, t0=0):
    """막대 인형 연속 그림"""
    from PIL import Image, ImageDraw
    F = []
    for name, c in clips:
        P = c.fk()[1]; n = int((c.n-1)/c.fps/step)+1
        for i in range(n): F.append((f'{name} {t0+i*step:.2f}', P[min(c.n-1, int(round(i*step*c.fps)))], c))
        while len(F) % cols: F.append(None)
    im = Image.new('RGB', (W*cols, H*((len(F)+cols-1)//cols)), '#eef'); d = ImageDraw.Draw(im); R = qmul(qaa([1, 0, 0], np.radians(view[1])), qaa([0, 1, 0], np.radians(view[0])))
    for k, f in enumerate(F):
        if not f: continue
        x0, y0 = W*(k % cols), H*(k//cols); n, P, c = f; o = P[0]*[1, 0, 1] if follow else c.fk()[1][0, 0]*[1, 0, 1]
        p = qrot(R, P-o); px = lambda v: (x0+W/2+v[0]*s, y0+H-22-v[1]*s)
        d.line([px(qrot(R, np.array([-.5, 0, 0]))), px(qrot(R, np.array([.5, 0, 0])))], '#aaa'); d.line([px(qrot(R, np.array([0, 0, -.5]))), px(qrot(R, np.array([0, 0, .5])))], '#8c8')
        for i, q in enumerate(PAR):
            if q >= 0: d.line([px(p[q]), px(p[i])], '#c22' if BONES[i][-1] == 'L' else '#22c' if BONES[i][-1] == 'R' else '#333', 4)
        hd = px(p[5]+(p[5]-p[4])*.7); d.ellipse([hd[0]-7, hd[1]-8, hd[0]+7, hd[1]+8], outline='#333', width=2); d.text((x0+2, y0+2), n, '#000')
    im.save(path)

# ── 팔다리 IK (전체 회전 기준) ──
def frame(d, pole):
    d = d/np.linalg.norm(d, axis=-1, keepdims=True); x = np.cross(d, pole); x = x/np.maximum(np.linalg.norm(x, axis=-1, keepdims=True), 1e-9)
    m = np.stack([x, d, np.cross(x, d)], -1); return m2q(m)
def framen(d, n):
    """뼈 방향 d 와 굽는 축 n 으로 만든 틀(어느 방향에서도 안 뒤집힌다)"""
    d = d/np.linalg.norm(d, axis=-1, keepdims=True); x = n-d*np.sum(n*d, -1, keepdims=True); x = x/np.maximum(np.linalg.norm(x, axis=-1, keepdims=True), 1e-9)
    return m2q(np.stack([x, d, np.cross(x, d)], -1))
def m2q(m):
    m = np.asarray(m); t = np.stack([m[..., 0, 0]-m[..., 1, 1]-m[..., 2, 2], m[..., 1, 1]-m[..., 0, 0]-m[..., 2, 2], m[..., 2, 2]-m[..., 0, 0]-m[..., 1, 1], m[..., 0, 0]+m[..., 1, 1]+m[..., 2, 2]], -1)
    k = np.argmax(t, -1); a, b, c = m[..., 2, 1], m[..., 0, 2], m[..., 1, 0]; d, e, f = m[..., 1, 2], m[..., 2, 0], m[..., 0, 1]
    o = np.stack([np.stack([1+t[..., 0], c+f, b+e, a-d], -1), np.stack([c+f, 1+t[..., 1], a+d, b-e], -1), np.stack([b+e, a+d, 1+t[..., 2], c-f], -1), np.stack([a-d, b-e, c-f, 1+t[..., 3]], -1)], -2)
    return qnorm(np.take_along_axis(o, k[..., None, None].repeat(4, -1), -2)[..., 0, :])
def steady(pole, d, a=.22):
    """팔꿈치·무릎 방향을 이어지게: 뼈 방향과 나란해져 정할 수 없는 순간에는 앞 프레임 쪽을 따른다"""
    out = np.zeros_like(pole); p = None
    for i in range(len(d)):
        q = pole[i]-d[i]*np.dot(pole[i], d[i])
        if p is None: v = q
        else: r = p-d[i]*np.dot(p, d[i]); r /= max(np.linalg.norm(r), 1e-6); v = r*(1-a)+q*a
        p = v/max(np.linalg.norm(v), 1e-6); out[i] = p
    return out
def solve(a, t, la, lb, pole, lim=.9985):
    """a 관절에서 t 까지 두 뼈. 가운데 관절 위치를 준다"""
    v = t-a; L = np.linalg.norm(v, axis=-1, keepdims=True); d = v/np.maximum(L, 1e-9); L = np.clip(L, abs(la-lb)*1.02+1e-4, (la+lb)*lim)
    p = pole-d*np.sum(pole*d, -1, keepdims=True); p = p/np.maximum(np.linalg.norm(p, axis=-1, keepdims=True), 1e-9)
    x = (la*la-lb*lb+L*L)/(2*L); y = np.sqrt(np.maximum(la*la-x*x, 0)); return a+d*x+p*y, a+d*L
def leg_to(c, s, tgt, w=None):
    """발목을 tgt (n,3) 로 옮긴다. 발의 방향은 그대로"""
    G, P = c.fk(); i, k, f = B['Leg'+s], B['Shin'+s], B['Foot'+s]; w = np.ones(c.n) if w is None else w; t = P[:, f]+(tgt-P[:, f])*w[:, None]
    la, lb = np.linalg.norm(OFF[k]), np.linalg.norm(OFF[f]); fw = qrot(G[:, i], np.array([0, 0, 1.])); pole = (P[:, k]-(P[:, i]+P[:, f])/2)+fw*.03
    b, e = solve(P[:, i], t, la, lb, pole); g1 = qmul(qarc(P[:, k]-P[:, i], b-P[:, i]), G[:, i]); mid = qmul(qarc(P[:, k]-P[:, i], b-P[:, i]), G[:, k])
    g2 = qmul(qarc(qrot(mid, OFF[f]), e-b), mid); G2 = G.copy(); G2[:, i], G2[:, k] = g1, g2; q = c.q.copy()
    q[:, i] = qmul(qinv(G2[:, 0]), g1); q[:, k] = qmul(qinv(g1), g2); q[:, f] = qmul(qinv(g2), G[:, f]); return Clip(q, c.h, c.fps)
def flat_feet(c, K):
    """디딘 순간 발바닥이 바닥과 나란하도록 발 회전에 일정한 보정을 준다"""
    up = np.array([0, 1., 0]); q = c.q.copy(); G, _ = c.fk()
    for k, s in enumerate('LR'):
        f = B['Foot'+s]; e = np.flatnonzero(np.diff(np.r_[0, K[k].astype(int), 0])); m = np.zeros(c.n, bool)
        for a, b in zip(e[::2], e[1::2]):
            if b-a >= 4: m[a+(b-a)//4:max(a+(b-a)//4+1, a+(b-a)*3//5)] = 1
        if not m.any(): continue
        u = qrot(qinv(G[m, f]), up).mean(0); u /= np.linalg.norm(u); q[:, f] = qmul(q[:, f], qarc(up, u)); t = B['Toe'+s]
        G2 = qmul(G[:, f], qarc(up, u)); gt = qmul(G2, q[:, t]); u = qrot(qinv(gt[m]), up).mean(0); u /= np.linalg.norm(u); q[:, t] = qmul(q[:, t], qarc(up, u))
    return Clip(q, c.h, c.fps)
def spans(k):
    e = np.flatnonzero(np.diff(np.r_[0, np.asarray(k).astype(int), 0])); return [(int(a), int(b)) for a, b in zip(e[::2], e[1::2])]

# ── 키프레임으로 짜기: 골반·척추·손·발 목표를 시간별로 적으면 IK 로 푼다 ──
STANCE = dict(hip=(0, -.06, 0), hr=(4, 0, 0), sp=(6, 0, 0), ch=(6, 0, 0), nk=(-6, 0, 0), hd=(-4, 0, 0),
  hl=(.34, .98, .16), hr_=(-.34, .98, .16), el=(.35, -.25, -1), er=(-.35, -.25, -1), wl=(0, 0, 0), wr=(0, 0, 0), cl=(0, 0, 0), cr=(0, 0, 0),
  fl=(.15, .09, .02), fr=(-.15, .09, .02), al=(0, 8, 0), ar=(0, -8, 0), kl=(.15, 0, 1), kr=(-.15, 0, 1), tl=0, tr=0)
def spline(T, V, t):
    """시간 간격이 달라도 안 출렁이는 3차 보간(양 끝 속도 0, 방향이 바뀌는 점에서 완만)"""
    T = np.asarray(T, float); V = np.asarray(V, float).reshape(len(T), -1); n = len(T); M = np.zeros_like(V)
    if n > 1:
        s = np.diff(V, axis=0)/np.diff(T)[:, None]; h = np.diff(T)
        for i in range(1, n-1):
            a, b = s[i-1], s[i]; m = (a*h[i]+b*h[i-1])/(h[i]+h[i-1]); lim = 3*np.minimum(abs(a), abs(b)); M[i] = np.where(a*b > 0, np.sign(m)*np.minimum(abs(m), lim), m*.25)
    i = np.clip(np.searchsorted(T, t, 'right')-1, 0, max(n-2, 0)); 
    if n == 1: return np.repeat(V, len(t), 0)
    h = np.diff(T)[i]; u = np.clip((t-T[i])/h, 0, 1)[:, None]; h = h[:, None]
    return V[i]*(1+2*u)*(1-u)**2+M[i]*h*u*(1-u)**2+V[i+1]*u*u*(3-2*u)+M[i+1]*h*u*u*(u-1)
def keys(K, fps=60, base=None, smooth=.02, local=('hl', 'hr_')):
    """K: [(초, {이름:값})]. 적지 않은 값은 그 앞뒤 열쇠 사이를 잇는다. 손은 'c' 접두 없이 쓰면 바닥 기준, 값이 ('c',x,y,z) 면 가슴 기준"""
    base = {**STANCE, **(base or {})}; t = np.arange(0, K[-1][0]+1e-6, 1/fps); n = len(t); C = {}
    for k, v in base.items():
        if k in local: continue
        T, V = [], []
        for x, d in K:
            if k in d or x == K[0][0]: T.append(x); V.append(d.get(k, v))
        if T[0] > 0: T.insert(0, 0); V.insert(0, V[0])
        C[k] = spline(T, V, t)
    G = np.zeros((n, 22, 4)); G[..., 3] = 1; P = np.zeros((n, 22, 3)); E = lambda a: qmul(qmul(qaa([0, 1, 0], np.radians(a[:, 1])), qaa([1, 0, 0], np.radians(a[:, 0]))), qaa([0, 0, 1], np.radians(a[:, 2])))
    def put(i, g): p = PAR[i]; G[:, i] = g; P[:, i] = P[:, p]+qrot(G[:, p], OFF[i])
    G[:, 0] = E(C['hr']); P[:, 0] = J[0]+C['hip']; s = E(C['sp']*.5)
    put(1, qmul(G[:, 0], s)); put(2, qmul(G[:, 1], s)); put(3, qmul(G[:, 2], E(C['ch']))); put(4, qmul(G[:, 3], E(C['nk']))); put(5, qmul(G[:, 4], E(C['hd'])))
    for s, sg in (('L', 1), ('R', -1)):
        l = s.lower(); hk = 'hl' if s == 'L' else 'hr_'; T, V = [], []
        for x, d in K:
            if hk in d or x == K[0][0]: T.append(x); V.append(d.get(hk, base[hk]))
        if T[0] > 0: T.insert(0, 0); V.insert(0, V[0])
        put(B['Clav'+s], qmul(G[:, 3], E(C['c'+l]))); a = B['Arm'+s]; P[:, a] = P[:, B['Clav'+s]]+qrot(G[:, B['Clav'+s]], OFF[a])
        W = []; cj = J[3]  # 가슴 기준은 가슴 관절 좌표
        for v in V: W.append((1, *v[1:]) if v[0] == 'c' else (0, *v))
        W = np.array(W, float); m = spline(T, W[:, 0], t); pw = spline(T, W[:, 1:]*(1-W[:, :1]), t); pc = spline(T, W[:, 1:]*W[:, :1], t)
        # 두 기준을 섞는다
        tg = pw/np.maximum(1-m, 1e-3)*(1-m)+(P[:, 3]*m+qrot(G[:, 3], pc)); f, h = B['Fore'+s], B['Hand'+s]; la, lb = np.linalg.norm(OFF[f]), np.linalg.norm(OFF[h])
        pole = qrot(G[:, 3], C['e'+l]/np.linalg.norm(C['e'+l], axis=1, keepdims=True)); b, e = solve(P[:, a], tg, la, lb, pole, .995)
        d0, d1 = OFF[f]/la, OFF[h]/lb; n0 = np.cross(OFF[f]+OFF[h], -(d1-d0*np.dot(d0, d1))); n0 /= np.linalg.norm(n0)
        P[:, f] = b; P[:, h] = e; nn = np.cross(tg-P[:, a], pole); G[:, a] = qmul(framen(b-P[:, a], nn), qinv(framen(d0, n0))); G[:, f] = qmul(framen(e-b, nn), qinv(framen(d1, n0))); G[:, h] = qmul(G[:, f], E(C['w'+l]))
        i, k, f, o = (B[x+s] for x in ('Leg', 'Shin', 'Foot', 'Toe')); P[:, i] = P[:, 0]+qrot(G[:, 0], OFF[i]); la, lb = np.linalg.norm(OFF[k]), np.linalg.norm(OFF[f]); dd = C['f'+l]-P[:, i]; pole = steady(C['k'+l]/np.linalg.norm(C['k'+l], axis=1, keepdims=True), dd/np.linalg.norm(dd, axis=1, keepdims=True))
        b, e = solve(P[:, i], C['f'+l], la, lb, pole); d0, d1 = OFF[k]/la, OFF[f]/lb; z = np.array([0, 0, 1.])
        P[:, k] = b; P[:, f] = e; nn = np.cross(dd, pole); n0 = np.cross(OFF[k]+OFF[f], z); G[:, i] = qmul(framen(b-P[:, i], nn), qinv(framen(d0, n0))); G[:, k] = qmul(framen(e-b, nn), qinv(framen(d1, n0))); G[:, f] = E(C['a'+l]); G[:, o] = qmul(G[:, f], qaa([1, 0, 0], np.radians(C['t'+l][:, 0])))
    c = from_global(G, C['hip'], fps); return c.smooth(max(smooth, .026)).smooth(.014)
