"""배경음악: 모두 이 게임을 위해 직접 지은 곡. 스타디움 록 + 일렉트로닉."""
from dsp import *
from crowd import drum
def loop_t(n, d): return np.arange(int(d * R)) / R
def fill(L): return np.zeros((2, int(L * R)))
def bdrum(v=1.):
    d = .4; t = T(d); return fade(sat((np.sin(glide(50 * (1 + 3.4 * np.exp(-t / .018)))) * env(d, .001, .11) * 1.2 + bp(noise(d), 1500, 5000) * env(d, .0005, .006) * 1.3 + np.sin(glide(180 * (1 + np.exp(-t / .01)))) * env(d, .001, .03) * .5), 1.8), 0, .1) * v
def snare(v=1.):
    d = .4; t = T(d); y = np.sin(glide(190 * (1 + .5 * np.exp(-t / .01)))) * env(d, .001, .06) + np.sin(glide(330 * np.ones(len(t)))) * env(d, .001, .04) * .5
    return fade(sat(y + bp(noise(d), 1200, 9000) * env(d, .001, .085) * 2.2, 1.5), 0, .1) * v
def clp(v=1.):
    y = np.zeros(int(.3 * R))
    for a in (0, .011, .023, .031): add(y, bp(noise(.25), 900, 4500) * env(.25, .001, .012 if a < .03 else .07), a, 1.6)
    return y * v
def hat(v=1., op=False): d = .3 if op else .08; return hp(noise(d), 7000, 3) * env(d, .0005, .09 if op else .018) * v * 1.6
def crash(v=1.):
    d = 2.2; y = hp(noise(d), 3500) * env(d, .002, .55) + sum(np.sin(2 * np.pi * f * T(d)) * env(d, .002, .4) * .03 for f in (3217, 4391, 5533, 6917, 8123)); return y * v * 1.1
def tom(n, v=1.): d = .5; t = T(d); return fade(np.sin(glide(hz(n) * (1 + .6 * np.exp(-t / .03)))) * env(d, .001, .13) + bp(noise(d), 300, 3000) * env(d, .001, .012), 0, .1) * v
def saw(f, t, ph=0.): return 2 * ((f * t + ph) % 1) - 1
CAB = sg.firwin2(513, [0, 70, 110, 400, 1200, 2600, 4200, 5600, 8000, R / 2], [0, .1, .8, 1, .8, 1.35, 1, .22, .02, 0], fs=R)
def guitar(chords, L, side, mute=False):
    """전기기타 파워 코드: 줄 튕김(카플러스-스트롱) -> 진공관처럼 일그러뜨림 -> 스피커 통 울림"""
    n = int(L * R); y = np.zeros(n)
    for at, notes_, d, m in chords:
        k = int(min(d, L - at) * R)
        if k < 300: continue
        for nt in notes_:
            f = hz(nt) * (1 + rng.normal(0, .0012)); p = R / f; N = int(p); ex = lp(rng.uniform(-1, 1, N), 5200, 1); ex = ex - ex.mean(); x = np.zeros(k); x[:min(N, k)] = ex[:k]
            fr = p - N; damp = .90 if m else .9965; b = damp * np.array([.5 * (1 - fr) , .5, .5 * fr]) if False else damp * np.array([(1 - fr) * .5, .5, fr * .5]); a = np.zeros(N + 3); a[0] = 1; a[N:N + 3] -= b
            s = sg.lfilter([1], a, x); r = min(int(.012 * R), k); s[-r:] *= np.linspace(1, 0, r); i = int(at * R); y[i:i + k] += s[:n - i]
    y = hp(y, 90); y = np.tanh(y * 5.5 + .15) - np.tanh(.15); y = sg.fftconvolve(y, CAB)[256:256 + n]; y = hp(np.tanh(y * 1.5), 85)
    return pan(y, side)
def supers(ch, d, cut, a=.01, r=.08, det=.006, n=5):
    t = T(d); out = np.zeros((2, len(t)))
    for nt in ch:
        for k in range(n):
            w = (k - (n - 1) / 2) / ((n - 1) / 2); out += pan(saw(hz(nt) * (1 + det * w), t, rng.random()), w * .8) / n
    out = lp(out, cut); return out * np.minimum(1, t / a) * np.minimum(1, (t[-1] - t) / r)
def lead(nt, d, bright=1., bend=None):
    """밝은 주선율: 톱니+네모 겹침, 늦게 걸리는 떨림"""
    t = T(d + .06); v = 1 + .006 * np.sin(2 * np.pi * 5.6 * t) * np.clip((t - .18) / .2, 0, 1); f = hz(nt) * v
    if bend: f = f * 2 ** (bend * np.exp(-t / .035) / 12)
    ph = np.cumsum(f) / R; y = (2 * (ph % 1) - 1) * .5 + (2 * ((ph * 1.004) % 1) - 1) * .4 + np.sign(np.sin(2 * np.pi * ph)) * .28
    e = np.minimum(1, t / .006) * (.72 + .28 * np.exp(-t / .12)) * np.minimum(1, (t[-1] - t) / .05); return lp(y, 2600 + 2200 * bright) * e
def bassn(nt, d, drive=1.):
    t = T(d); f = hz(nt); y = saw(f, t) * .6 + np.sign(np.sin(2 * np.pi * f * 1.002 * t)) * .3; y = lp(y, 480) + np.tanh(bp(y, 500, 2400) * 3) * .35 * drive + np.sin(2 * np.pi * f * t) * .6
    return y * np.minimum(1, t / .004) * np.exp(-t / .5) * np.minimum(1, (t[-1] - t) / .015)
def pluck(nt, d=.3, c=3200): t = T(d); return lp(saw(hz(nt), t) + saw(hz(nt) * 1.006, t, .3), c, 1) * env(d, .002, .07) * np.minimum(1, (t[-1] - t) / .03)
def riser(d): t = T(d); return bp(noise(d), 900, 9000) * (t / d) ** 2.2 + np.sin(glide(300 * 4 ** (t / d))) * (t / d) ** 2 * .15
def delay(x, s, fb=.35, k=3, w=.3):
    y = np.zeros((2, x.shape[1] + int(s * k * R)));
    for i in range(1, k + 1): z = x if i % 2 else x[::-1]; add(y, hp(lp(z, 4000, 1), 350, 1), s * i, w * fb ** (i - 1))
    return y
def parse(m):
    """'74:2 76 . 78:3' : 음[:8분음표 수], '.' 쉼"""
    q = 0; o = []
    for tok in m.replace('|', ' ').split():
        n, _, l = tok.partition(':'); l = float(l or 1)
        if n != '.': o.append((int(n), q, l))
        q += l
    return o, q
class Song:
    def __init__(s, bpm, bars): s.b = 60 / bpm; s.bars = bars; s.len = bars * 4 * s.b; s.bus = {}
    def put(s, bus, x, beat, g=1., p=0.):
        y = s.bus.setdefault(bus, fill(s.len + 4)); add(y, pan(x, p) if x.ndim == 1 else x, beat * s.b + 1e-6, g)
    def mix(s, lv, pump=(), target=-18.5):
        n = int(round(s.len * R)); out = fill(s.len + 6); m = out.shape[1]; kicks = np.zeros(m)
        for q in s.kicks: i = int(q * s.b * R); k = int(.3 * R); kicks[i:i + k] = np.maximum(kicks[i:i + k], np.exp(-np.arange(k) / R / .10)[:max(0, m - i)])
        send = fill(s.len + 6)
        for k, (g, rv) in lv.items():
            if k not in s.bus: continue
            x = s.bus[k]; x = x / (np.sqrt((x ** 2).mean()) + 1e-9) * db(g)
            if k in pump: x = x * (1 - .55 * kicks[:x.shape[1]])
            add(out, x); add(send, x, 0, rv)
        out += verb(hp(send, 250), .55, 1.7)[:, :m]; y = loopfold(out, n); y = np.concatenate([y[:, -R:], y, y[:, :R]], 1)
        y = hp(y, 38); y = peq(peq(y, 2800, 1.8, .8), 300, -1.5, .8); y = y / np.sqrt((y ** 2).mean()) * db(target + 1.5); y = limit(sat(y * .8, .9) , -1.6, .12); return y[:, R:R + n]
def drums(s, bar, kick, sn, hats=8, ov=1., oph=(), cl=False):
    for q in kick: s.put('kick', bdrum(ov * rng.uniform(.94, 1)), bar * 4 + q); s.kicks.append(bar * 4 + q)
    for q in sn: s.put('snare', snare(rng.uniform(.9, 1)), bar * 4 + q); cl and s.put('snare', clp(.6), bar * 4 + q)
    for i in range(hats): q = i * 4 / hats; s.put('hat', hat((1 if i % 2 == 0 else .55) * rng.uniform(.8, 1.1), q in oph), bar * 4 + q, 1, .3)
def tfill(s, bar, kind=0):
    pat = [(2, 50), (2.25, 50), (2.5, 47), (2.75, 47), (3, 43), (3.25, 43), (3.5, 40), (3.75, 40)] if kind == 0 else [(3, 50), (3.25, 47), (3.5, 43), (3.75, 40)]
    for q, n in pat: s.put('tom', tom(n, .9), bar * 4 + q, 1, (n - 45) / 12)
def hey(s, bar, qs, f=185):
    for q in qs: s.put('hey', people(.5, 26, f, 'e', .012, .3, .5, glis=[2, 0, -3], a=.012, rel=.12), bar * 4 + q)
def pw(r): return (r, r + 7, r + 12)
def melody(s, bus, m, bar0, oct_=0, bright=1., harm=None, g=1.):
    for n, q, l in parse(m)[0]:
        x = lead(n + oct_, l * s.b / 2 * .94, bright, -1 if l >= 2 else None); s.put(bus, x, bar0 * 4 + q / 2, g, -.12)
        if harm: s.put(bus, lead(harm(n) + oct_, l * s.b / 2 * .94, bright * .7), bar0 * 4 + q / 2, g * .5, .35)
def dia(key, steps, scale=(0, 2, 4, 5, 7, 9, 11)):
    sc = sorted(key % 12 + o * 12 + k for o in range(-1, 11) for k in scale)
    return lambda n: sc[min(range(len(sc)), key=lambda i: abs(sc[i] - n)) + steps]
def menu():
    """'별이 뜨는 경기장' 라장조 116: 잔잔한 시작 -> 박수 -> 큰 후렴"""
    s = Song(116, 32); s.kicks = []; A = [50, 45, 47, 43]; cho = {50: (62, 66, 69), 45: (61, 64, 69), 47: (62, 66, 71), 43: (62, 67, 71), 52: (64, 67, 71)}
    prog = A * 2 + [43, 45, 47, 50, 43, 45, 50, 45] + A * 2 + [43, 45, 47, 50, 52, 43, 45, 45]
    verse = '66:2 69 . 74:3 73 | 73:2 69 . 69:2 71 73 | 71:2 74 . 78:3 76 | 74:4 . . 71 73 | 74:2 69 . 74:3 76 | 76:2 73 . 69:2 73 76 | 78:3 76:2 74 . 73 | 71:4 . . 69 71'
    chor = '74:3 74:3 78:2 | 76:3 73:3 69:2 | 78:3 78:3 81:2 | 78:2 76 74:3 . 74 | 79:3 78:3 74:2 | 76:3 78:3 73:2 | 74:4 78:2 81:2 | 81:2 79 78 76:2 73:2'
    ch2 = '74:3 74:3 78:2 | 76:3 73:3 69:2 | 78:3 78:3 81:2 | 86:2 83 81:3 . 78 | 79:3 78:3 76:2 | 74:3 79:3 83:2 | 81:4 85:2 88:2 | 88:3 85:3 81:2'
    for i, r in enumerate(prog):
        part = i // 8; c = cho[r]; B = i * 4; s.put('pad', supers([x for x in c], 4 * s.b, 900 + 500 * (part % 2), .15, .2), B)
        for q in range(8): n = [c[0], c[2], c[1] + 12, c[2], c[0] + 12, c[2], c[1] + 12, c[2]][q]; s.put('arp', pluck(n + 12, .35, 2400 + 1400 * (part % 2)), B + q / 2, .8 + .2 * (q % 2 == 0), .5 if q % 2 else -.5)
        if part % 2 == 0:
            for q in (0, 1.5, 2, 3.5): s.put('bass', bassn(r - 12, .45 * s.b if q % 1 else .9 * s.b, .5), B + q)
            drums(s, i, (0, 2.5) if part == 0 else (0, 1.5, 2.5), (1, 3), 8, .8, cl=True)
        else:
            for q in range(8): s.put('bass', bassn(r - 12 + (12 if q in (3, 6) else 0), .46 * s.b), B + q / 2)
            drums(s, i, (0, 1, 2, 3), (1, 3), 16, 1, (.5, 1.5, 2.5, 3.5), cl=True); hey(s, i, (3.5,) if i % 2 else ())
            for sd in (-.85, .85): s.put('gtr', guitar([(0, pw(r - 12), 1.5 * s.b, 0), (1.5 * s.b, pw(r - 12), 1.5 * s.b, 0), (3 * s.b, pw(r - 12), s.b, 0)], 4 * s.b, sd), B)
        if i % 8 == 7: tfill(s, i, i % 16 == 7); s.put('fx', riser(2 * s.b), B + 2)
        if i % 8 == 0: s.put('crash', crash(), B)
    melody(s, 'mel', verse, 0, 0, .35); melody(s, 'mel', chor, 8, 0, 1, dia(62, -2)); melody(s, 'mel', verse, 16, 0, .5, dia(62, 2)); melody(s, 'mel', ch2, 24, 0, 1, dia(62, -2))
    s.bus['mel'] = add(np.pad(s.bus['mel'], ((0, 0), (0, R * 2))), delay(s.bus['mel'], s.b * .75))
    return s.mix({'kick': (-20, .03), 'snare': (-23, .3), 'hat': (-33, .1), 'tom': (-29, .3), 'crash': (-30, .3), 'bass': (-20, 0), 'pad': (-25, .4), 'arp': (-27, .4), 'gtr': (-24, .15), 'mel': (-20.5, .3), 'hey': (-32, .6), 'fx': (-36, .3)}, ('pad', 'bass', 'gtr', 'arp'), -18.5)
def match():
    """'달려라 잔디 위로' 마단조/사장조 138: 경기 아래 깔리므로 말소리 대역의 주선율은 가끔만 나온다"""
    s = Song(138, 40); s.kicks = []; em, g, d, c, a, b = 40, 43, 38, 36, 45, 47
    prog = [em, em, c, d] * 2 + [em, g, c, d] * 2 + [c, d, em, g, c, d, em, em] + [em, em, c, d] * 2 + [g, d, em, c, g, d, c, d]; hook = '71:2 74 76:3 . 74 | 76 78 79:3 78:2 74 | 72:2 76 79:3 . 76 | 78:4 . 74 76 78'
    cho = '79:3 78:3 74:2 | 74:3 76:3 78:2 | 79:3 83:3 79:2 | 79:2 76 74:3 . 74 | 83:3 81:3 79:2 | 81:3 78:3 74:2 | 76:3 79:3 84:2 | 86:4 83:2 78:2'
    for i, r in enumerate(prog):
        part = i // 8; B = i * 4; mj = r in (g, d, c); tri = [r + 24, r + 24 + (4 if mj else 3), r + 31]
        run = [0, 0, 12, 0, 0, 10 if not mj else 12, 7, 12]
        for q in range(8): s.put('bass', bassn(r - (0 if r < 43 else 12) + (run[q] if part != 2 else 0), .45 * s.b), B + q / 2, 1 if q % 2 == 0 else .85)
        seqn = [tri[0], tri[2], tri[1], tri[2]]
        for q in range(16): s.put('arp', pluck(seqn[q % 4] + (12 if q % 8 > 3 else 0), .18, 1500 + 1500 * (q / 16 if part == 2 else .5 + .5 * np.sin(i * .7 + q * .2))), B + q / 4, .9 if q % 4 == 0 else .6, .6 * np.sin(q * 1.3))
        if part in (0, 3):
            drums(s, i, (0, .75, 2, 2.75) if i % 2 else (0, 1.5, 2), (1, 3), 8, 1)
            ch = [(q * s.b, pw(r + (0 if r > 40 else 0)), .22 * s.b if m else .9 * s.b, m) for q, m in ((0, 0), (1, 1), (1.5, 1), (2, 0), (3, 1), (3.5, 1))]
        elif part == 1 or part == 4:
            drums(s, i, (0, 1, 2, 3), (1, 3), 8, 1, (.5, 1.5, 2.5, 3.5), cl=True); ch = [(0, pw(r), 1.5 * s.b, 0), (1.5 * s.b, pw(r), 1 * s.b, 0), (2.5 * s.b, pw(r), 1.5 * s.b, 0)]
        else:
            drums(s, i, (0,), (2,), 16 if i % 8 > 3 else 8, 1); ch = [(0, pw(r), 4 * s.b, 0)]
            if i % 8 > 3: [s.put('snare', snare(.35 + .5 * (i % 8 - 4 + q / 8) / 4), B + q / 2) for q in range(8)]
        for sd in (-.9, .9): s.put('gtr', guitar(ch, 4 * s.b, sd), B)
        if part in (1, 2, 4): s.put('pad', supers([x for x in tri] + [tri[0] + 12], 4 * s.b, 1500 if part != 2 else 700 + 300 * (i % 8), .05, .1), B)
        if part in (3,): hey(s, i, (1, 3) if i % 2 else (3,), 175)
        if i % 8 == 7: tfill(s, i, 0 if part == 2 else 1); s.put('fx', riser(4 * s.b), B)
        if i % 8 == 0: s.put('crash', crash(), B)
    melody(s, 'mel', hook, 12, 0, .7); melody(s, 'mel', cho, 32, 0, 1, dia(67, -2))
    s.bus['mel'] = add(np.pad(s.bus['mel'], ((0, 0), (0, R * 2))), delay(s.bus['mel'], s.b * .75))
    return s.mix({'kick': (-19.5, .02), 'snare': (-22.5, .25), 'hat': (-33, .1), 'tom': (-29, .3), 'crash': (-31, .3), 'bass': (-20, 0), 'pad': (-27, .4), 'arp': (-27, .35), 'gtr': (-21.5, .12), 'mel': (-23, .35), 'hey': (-32, .7), 'fx': (-37, .3)}, ('pad', 'bass', 'arp'), -18.5)
def final():
    """'마지막 한 골' 사단조·내림나장조 150: 결승·승부차기·연장용. 긴장되지만 밝다"""
    s = Song(150, 32); s.kicks = []; gm, bb, f, eb, cm, dd = 43, 46, 41, 39, 36, 38
    prog = [gm, gm, eb, f] * 2 + [eb, f, gm, bb, eb, f, dd, dd] + [gm, eb, bb, f] * 2 + [gm, eb, bb, f, bb, gm, eb, f]; hook = '74 74 . 77 . 74 79:2 | 79 77 . 74 . 72 74:2 | 75 75 . 79 . 75 82:2 | 81:2 79 77:3 72:2'
    cho = '82:3 81:3 79:2 | 79:3 75:3 79:2 | 77:3 82:3 86:2 | 84:3 81:3 77:2 | 82:3 86:3 87:2 | 86:3 82:3 79:2 | 77:2 79 82:3 84:2 | 84:3 81:3 77:2'
    for i, r in enumerate(prog):
        part = i // 8; B = i * 4; mj = r not in (gm, cm); tri = [r + 24, r + 24 + (4 if mj else 3), r + 31]
        for q in range(16): s.put('bass', bassn(r - (12 if r > 40 else 0) + (12 if q % 4 == 2 else 0), .23 * s.b), B + q / 4, 1 if q % 4 == 0 else .75)
        if part != 1: drums(s, i, (0, 1, 2, 3), (1, 3), 16, 1, (.5, 1.5, 2.5, 3.5), cl=part == 2); [s.put('stab', supers([x + 12 for x in tri], .3, 3600, .004, .1), B + q, 1) for q in ((0, .75, 1.5, 2.5, 3.25) if part != 2 else (.5, 1.5, 2.5, 3.5))]
        else:
            [s.put('tom', drum(1, q % 2 == 1), B + q / 2) for q in (0, 1, 3, 4, 6, 7)]; s.kicks.append(B); s.put('pad', supers(tri + [tri[0] + 12], 4 * s.b, 600 + 350 * (i % 8), .1, .1), B); hey(s, i, (3,), 190)
        for sd in (-.9, .9): s.put('gtr', guitar([(q * s.b / 2, pw(r), (.22 if m else .5) * s.b, m) for q, m in ((0, 0), (1, 1), (2, 1), (3, 0), (4, 1), (5, 1), (6, 0), (7, 1))] if part in (0, 1) else [(0, pw(r), 2 * s.b, 0), (2 * s.b, pw(r), 2 * s.b, 0)], 4 * s.b, sd), B)
        if part in (2, 3): s.put('pad', supers(tri + [tri[0] + 12], 4 * s.b, 2000, .02, .1), B)
        if i % 8 == 7: tfill(s, i); s.put('fx', riser(4 * s.b), B)
        if i % 8 == 0: s.put('crash', crash(), B)
    melody(s, 'mel', hook, 0, 0, .8); melody(s, 'mel', hook, 4, 0, .8, dia(70, 2)); melody(s, 'mel', cho, 16, 0, 1, dia(70, -2)); melody(s, 'mel', cho.replace('77:2 | 82', '89:2 | 82', 1), 24, 0, 1, dia(70, 2))
    s.bus['mel'] = add(np.pad(s.bus['mel'], ((0, 0), (0, R * 2))), delay(s.bus['mel'], s.b * .75))
    return s.mix({'kick': (-19.5, .02), 'snare': (-22.5, .25), 'hat': (-34, .1), 'tom': (-25, .3), 'crash': (-31, .3), 'bass': (-20.5, 0), 'pad': (-26, .4), 'stab': (-27, .4), 'gtr': (-22, .12), 'mel': (-21.5, .3), 'hey': (-31, .7), 'fx': (-37, .3)}, ('pad', 'bass'), -18.5)
def jingle(kind):
    """goal: 골 뒤 짧은 축하, win: 이겼을 때, end: 졌거나 비겼을 때(따뜻하게 다독이는 마무리)"""
    if kind == 'goal': bpm, m, ch, L = 138, '74:1 74 74 78:2 81:3 | 83:2 81 79 78:2 81:2 | 86:6', [(0, 50), (2, 47), (4, 43), (6, 45), (8, 50)], 12
    elif kind == 'win': bpm, m, ch, L = 126, '69 74 78 81:3 78 81 | 83:3 81:3 79:2 | 78:2 79 81:3 85:2 | 86:3 81 86 88 90:2 | 90:8', [(0, 50), (4, 43), (8, 47), (10, 45), (12, 50), (14, 45), (16, 50)], 20
    else: bpm, m, ch, L = 92, '66:2 69:2 74:3 73 | 71:2 69 66:3 69:2 | 67:2 71:2 74:2 76:2 | 74:8', [(0, 50), (4, 47), (8, 43), (10, 45), (12, 50)], 16
    s = Song(bpm, L // 4 + 1); s.kicks = []; maj = {50: (62, 66, 69), 47: (62, 66, 71), 43: (62, 67, 71), 45: (61, 64, 69)}; ends = [q for q, _ in ch[1:]] + [L]
    for (q, r), e in zip(ch, ends):
        d = (e - q) * s.b; s.put('pad', supers(maj[r] + (maj[r][0] + 12,), d, 2400 if kind != 'end' else 1100, .02 if kind != 'end' else .12, .25), q)
        for k in range(int((e - q) * 2)): s.put('arp', pluck(maj[r][k % 3] + 12, .35), q + k / 2, 1, .5 * (-1) ** k)
        s.put('bass', bassn(r - 12, min(d, 1.4)), q)
        if kind != 'end': [s.put('gtr', guitar([(0, pw(r - 12), d, 0)], d, sd), q) for sd in (-.85, .85)]
    if kind != 'end':
        for q in range(L - 4): s.put('kick', bdrum(), q); s.kicks.append(q); q % 2 and s.put('snare', snare(), q)
        s.put('kick', bdrum(), L - 4); s.put('crash', crash(), 0); s.put('crash', crash(1.2), L - 4)
    melody(s, 'mel', m, 0, 0, 1 if kind != 'end' else .3, dia(62, -2))
    s.bars += 0; n = {'kick': (-20, .02), 'snare': (-22, .3), 'crash': (-29, .3), 'bass': (-21, 0), 'pad': (-24, .4), 'arp': (-28, .4), 'gtr': (-24, .1), 'mel': (-19, .35)}
    y = s.mix(n, ('pad',), -18.5 if kind != 'end' else -21); return fade(y, .002, 1.6)
