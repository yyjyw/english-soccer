"""관중: 실제 경기장·박수 녹음(CC0)을 여러 겹으로 겹쳐 넓게 만들고, '오오~' 와 응원 노래는 목소리 합성으로 만든다."""
from dsp import *
from sfx import raw, claps, boom
def flat(x, w=.6, k=.7):
    """크기 들쭉날쭉함을 줄여 이어 틀 수 있게"""
    e = np.sqrt(np.maximum(lp(x ** 2, 1 / w, 1), 1e-9)); e = np.maximum(e, np.median(e) * .3); return x * (np.median(e) / e) ** k
def grain(x, d, L=1.8, layers=2, only=None):
    """녹음 조각을 무작위 자리에서 뽑아 서로 겹쳐 이어, 길고 넓고 반복이 들리지 않는 반복음(스테레오)으로 만든다"""
    n = int(d * R); out = np.zeros((2, n)); g = int(L * R); hop = g // 2; w = np.sin(np.linspace(0, np.pi, g))
    for ch in (0, 1):
        for l in range(layers):
            last = -1
            m = int(np.ceil(n / hop)); h = n / m
            for i in range(m):
                for _ in range(20):
                    a = rng.integers(0, max(1, len(x) - g))
                    if abs(a - last) > hop // 2: break
                last = a; idx = (int(i * h + l * h / layers) + np.arange(g)) % n; out[ch, idx] += x[a:a + g] * w
    return out
def lev(x, rms=-18): return x / np.sqrt((x ** 2).mean()) * db(rms)
def wetloop(x, wet=.25, d=1.8):
    """반복음에 울림을 입히되 꼬리를 앞으로 접는다"""
    return loopfold(verb(x, wet, d), x.shape[1])
def murmur():
    a = grain(flat(hp(raw('360702'), 120)), 13.7, 2.2, 3); b = grain(flat(hp(raw('399070', .5, 11), 120)), 13.7, 2.0, 3)
    return wetloop(lev(a) + lev(b) * .5, .25)
def buzz():
    a = grain(flat(hp(raw('130568', 3, 17), 130)), 12.1, 1.7, 3); b = grain(flat(hp(raw('340928'), 130)), 12.1, 1.6, 3)
    return wetloop(lev(a) + lev(b) * .55, .25)
def roar():
    a = grain(flat(hp(raw('397434', 1, 16.5), 130)), 11.3, 1.9, 3); b = grain(flat(hp(raw('113698', .1, 5.1), 130)), 11.3, 1.6, 3)
    return wetloop(lev(a) + lev(b) * .8, .25)
def applause():
    a = grain(flat(hp(raw('361551', .4, 8), 250)), 9.7, 1.5, 3); b = grain(flat(hp(raw('196091', 1, 10), 250)), 9.7, 1.5, 3)
    c = grain(flat(np.concatenate([raw(k, 1.2, 4) for k in ('432327', '432328', '432329', '432330', '432332', '432333', '432334')])), 9.7, 1.3, 3)
    return wetloop(lev(a) * .6 + lev(b) + lev(c), .2)
def drum(v=1, hi=False):
    t = T(.7); f = 118 if hi else 88
    return (np.sin(glide(f * (1 + .7 * np.exp(-t / .02)))) * env(.7, .001, .12) * .6 + np.sin(glide(f * 1.59 * np.ones(len(t)))) * env(.7, .001, .09) * .6 + np.sin(glide(f * 2.9 * np.ones(len(t)))) * env(.7, .001, .06) * .4 + bp(noise(.7), 250, 2500) * env(.7, .001, .02) * 1.4) * v
BEAT = 60 / 116
def chant(kind):
    """응원 박자(직접 지은 것). 0: 둥-둥-둥둥둥 박수, 1: '오- 오오 오-' 노래"""
    bars = 4; L = bars * 4 * BEAT; y = np.zeros((2, int((L + 2) * R)))
    if kind == 0:
        pat = [0, 1, 2, 2.5, 3]; 
        for b in range(bars):
            for q in pat if b % 2 == 0 else [0, 1, 1.5, 2, 3]:
                add(y, pan(drum(1), -.2), (b * 4 + q) * BEAT, .42); add(y, claps(70, .018, .16), (b * 4 + q) * BEAT, .5)
            add(y, people(BEAT * 1.0, 60, 175, 'e', .02, BEAT * .55, .4, glis=[2, 0, -4], a=.015, rel=.12), (b * 4 + 3) * BEAT, 5)
    else:
        tune = [(62, 0, 1.5), (62, 1.5, .5), (66, 2, 1), (69, 3, 1), (71, 4, 1.5), (69, 5.5, .5), (66, 6, 2), (67, 8, 1.5), (67, 9.5, .5), (71, 10, 1), (69, 11, 1), (66, 12, 1), (64, 13, 1), (62, 14, 2)]
        for n, q, l in tune: add(y, people(l * BEAT + .5, 90, hz(n) / 2, 'o', .05, l * BEAT + .12, .3, a=.05, rel=.14), q * BEAT, 5)
        for b in range(bars):
            for q in (0, 2): add(y, pan(drum(1), 0), (b * 4 + q) * BEAT, .42)
            for q in (1, 3): add(y, claps(60, .02, .16), (b * 4 + q) * BEAT, .22)
    y = verb(y, .5, 2.2); y = loopfold(y, int(L * R)); return lev(y, -18)
def swell(x, pts): return x * seg(x.shape[1] / R + .01, pts)[:x.shape[1]]
def cheer(i):
    """골 함성: 한꺼번에 '와아' 하고 터진 뒤 환호와 박수로 길게 이어진다"""
    d = [6.2, 5.6, 6.6][i]; src = grain(flat(hp(raw('397434', 1, 16.5), 130), k=.4), d, 1.5, 3); g = grain(flat(hp(raw('113698', .1, 5.1), 130)), d, 1.4, 2)
    y = lev(src, -16) * 1.0 + lev(g, -18)
    v = people(2.8, 110, [190, 205, 180][i], ('o', 'a'), .10, 2.2, .45, glis=[-2, 3, 4, 2, 0], a=.08, rel=.9); y[:, :v.shape[1]] += lev(v, -17) * .95
    y = swell(y, [(0, 0), (.10, .55), (.35, 1.15), (1.6, 1), (3.4, .62), (d, 0)]); a = applause()[:, :int(d * R)]
    y += swell(a, [(0, 0), (1.0, .12), (2.2, .5), (3.8, .5), (d, 0)])[:, :y.shape[1]]
    return norm(fade(limit(verb(y, .22, 2.4)[:, :int((d + .4) * R)] * 2.6, -1.5), .01, .8), -1)
def ooh(i):
    """아깝다: 놀람 뒤에 다 같이 내려오는 '오오오~' (야유가 아니다)"""
    d = 2.7; v = people(d, 170, [200, 185, 215][i], ['o', ('a', 'o'), 'o'][i], .09, [1.7, 1.9, 1.5][i], .4, glis=[[0, 2, 1, -2, -5], [2, 3, 0, -4, -6], [-1, 2, 2, 0, -4]][i], a=.09, rel=.7)
    y = lev(v, -15); b = grain(flat(hp(raw('130568', 3, 17), 130)), d, 1.2, 2); y += swell(lev(b, -21), [(0, 0), (.3, 1), (1.3, .7), (d, 0)])
    g = raw('333412'); g = norm(g)[:int(2 * R)]; add(y, np.stack([g, np.roll(g, 400)]), 0, .22)
    return norm(fade(limit(verb(y, .3, 2.4)[:, :int(3.4 * R)] * 1.6, -1.5), .005, .8), -1.5)
def clapburst(i):
    d = 3.4; a = applause()[:, i * 40000:][:, :int(d * R)]; b = grain(flat(hp(raw('397434', 1, 16.5), 130)), d, 1.3, 2)
    y = swell(a * 1.2 + b * .35, [(0, 0), (.25, .8), (1.2, 1), (d, 0)]); return norm(fade(limit(verb(y, .2)[:, :int(3.8 * R)] * 1.5, -2), .01, .8), -2)
def wow(i):
    """선방·개인기: 짧게 '와!' 하고 박수"""
    v = people(1.7, 120, [210, 230][i], ('o', 'a'), .06, .9, .45, glis=[0, 4, 3, 0], a=.05, rel=.4); a = applause()[:, 9000 + i * 30000:][:, :int(2.6 * R)]
    y = swell(a, [(0, 0), (.5, .3), (1, .7), (2.6, 0)]); y[:, :v.shape[1]] += lev(v, -15); return norm(fade(limit(verb(y, .28)[:, :int(3 * R)] * 1.4, -2), .005, .6), -2)
def build():
    seed(23)
    return {'murmur': murmur(), 'buzz': buzz(), 'roar': roar(), 'applause': applause(), 'chant0': chant(0), 'chant1': chant(1)}, \
        {'cheer': [cheer(i) for i in range(3)], 'ooh': [ooh(i) for i in range(3)], 'clap': [clapburst(i) for i in range(2)], 'save': [wow(i) for i in range(2)]}
