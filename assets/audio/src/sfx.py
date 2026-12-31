"""효과음 합성. 모노(sfx) 는 게임 안에서 위치·울림을 입히고, 스테레오(big) 는 울림까지 구워 둔다."""
from dsp import *
import os
from scipy.io import wavfile
RAW = os.environ.get('FSD', '')
def raw(k, a=0, b=None):
    r, x = wavfile.read(f'{RAW}/{k}.wav'); assert r == R
    x = x.astype(float) / 32768; return x[int(a * R): None if b is None else int(b * R)]
def u(a, b): return rng.uniform(a, b)
def kick(p):
    """p 0..1 세기. 가죽 공: 짧은 저음 '퉁' + 200~600Hz 몸통 + 발등에 닿는 '탁'"""
    d = .34; t = T(d); f1 = u(72, 84) + 26 * p; y = np.zeros(len(t))
    y += np.sin(glide(f1 * (1 + 1.6 * np.exp(-t / .012)))) * env(d, .001, .030 + .02 * p) * (.42 + .22 * p)
    for f, g, q in ((u(205, 235), .72, .030), (u(330, 380), .66, .024), (u(520, 610), .46, .017), (u(840, 980), .28, .011)):
        y += np.sin(2 * np.pi * f * (1 + .10 * np.exp(-t / .01)) * t + u(0, 6)) * env(d, .0008, q * (1 + .5 * p)) * g
    y += bp(noise(d), 900, 2600 + 2600 * p) * env(d, .0006, .007 + .005 * p) * (1.9 + 2.0 * p)
    y += bp(noise(d), 3000, 8000) * env(d, .0004, .0035) * (.5 + 1.1 * p)
    y += lp(noise(d), 500) * env(d, .003, .05) * .25
    return norm(fade(sat(y, 1.3 + 1.6 * p), .0003, .06), -1)
def step():
    """잔디 발소리: 실제 풀숲 달리기 녹음(CC0)에서 잘라 온 결 + 부드러운 눌림"""
    d = .16; t = T(d)
    y = np.sin(glide(u(95, 125) * (1 + .7 * np.exp(-t / .01)))) * env(d, .004, .016) * .3
    y += bp(noise(d), 350, 1300) * env(d, .006, .022) * .8
    k = np.zeros(len(t))
    for _ in range(rng.integers(5, 10)): # 풀잎이 스치는 잔 소리
        a = abs(rng.normal(.018, .022)); add(k, bp(noise(.03), u(1500, 3500), u(4500, 9500)) * env(.03, .001, u(.003, .009)), a, u(.2, .8))
    return norm(fade(y + k * .9, .001, .04), -3)
def cut_steps(k, n, lo=700):
    x = hp(raw(k), 150); e = lp(abs(hp(x, lo)), 25); pk, _ = sg.find_peaks(e, distance=int(.16 * R), prominence=e.std())
    pk = sorted(pk, key=lambda i: -e[i])[3: 3 + n * 2]; out = []
    for i in pk:
        s = x[max(0, i - int(.05 * R)): i + int(.13 * R)]
        if len(s) == int(.05 * R) + int(.13 * R) and abs(s).max() < .97: out.append(norm(fade(s, .02, .07), -3))
    return out[:n]
def bounce(p):
    d = .22; t = T(d); y = np.sin(glide(u(125, 150) * (1 + .5 * np.exp(-t / .015)))) * env(d, .002, .025) * .5
    y += np.sin(2 * np.pi * u(260, 310) * t) * env(d, .001, .022) * .7 + np.sin(2 * np.pi * u(430, 520) * t) * env(d, .001, .014) * .4 + bp(noise(d), 700, 3500) * env(d, .001, .009) * 1.2
    return norm(fade(y, .001, .05), -2)
def post(i):
    """골대: 속이 빈 금속 기둥의 고유 진동비(1, 2.76, 5.40, 8.93) + 실제 금속관 녹음(CC0)"""
    d = 1.3; t = T(d); f = [318, 342, 301][i]; y = np.zeros(len(t))
    for r, g, q in ((1, .9, .30), (2.757, 1, .22), (5.404, .55, .12), (8.933, .25, .06), (13.34, .12, .03)):
        for dt in (0, u(1.5, 4)): y += np.sin(2 * np.pi * (f * r + dt) * t + u(0, 6)) * env(d, .0006, q) * g * .5
    y += np.sin(glide(150 * (1 + np.exp(-t / .01)))) * env(d, .001, .04) * 1.1 + bp(noise(d), 1200, 6000) * env(d, .0005, .008) * 1.2
    if RAW: add(y, norm(raw(['369094', '369086', '369099'][i])), 0, .55)
    return norm(fade(sat(y, 1.2), .0004, .3), -1)
def net(i):
    """골망: 공이 그물을 밀며 '촤아' 하고 끈이 떨린다"""
    d = .95; t = T(d); y = np.zeros(len(t)); n = noise(d)
    y += bp(n, 1800, 6500) * seg(d, [(0, 0), (.02, 1), (.10, .7), (.3, .2), (d, 0)]) * (.75 + .25 * np.sin(2 * np.pi * u(26, 34) * t * (1 - .3 * t)))
    y += bp(noise(d), 500, 1500) * seg(d, [(0, 0), (.025, .8), (.12, .3), (.4, .05), (d, 0)]) * .9
    for _ in range(46): add(y, bp(noise(.02), u(2500, 5000), u(6000, 10000)) * env(.02, .0006, u(.002, .006)), min(.8, rng.exponential(.16)), u(.3, 1.1))
    y += np.sin(glide(95 * np.ones(len(t)))) * env(d, .004, .05) * .35
    return norm(fade(y, .002, .2), -2)
def whistle(durs, gap=.1, f=2870):
    """구슬 호루라기: 두 음이 맞울리고 구슬이 굴러 떨린다. 아이 귀에 아프지 않게 고음을 깎는다"""
    y = np.zeros(int((sum(durs) + gap * len(durs) + .15) * R)); at = 0
    for L in durs:
        t = T(L); sw = np.minimum(1, t / .035); pea = 33 + 3 * np.sin(2 * np.pi * 2.3 * t)
        am = 1 - .42 * sw * (.5 + .5 * np.sin(glide(pea))); wob = 1 + .011 * np.sin(glide(pea) + .8) - .06 * np.exp(-t / .012)
        s = np.sin(glide(f * wob)) + .6 * np.sin(glide(f * 1.065 * wob) + 1) + .16 * np.sin(glide(2 * f * wob))
        s = s * am + bp(noise(L + .01)[:len(t)], 2200, 5200) * .55
        s *= np.minimum(1, t / .012) * np.minimum(1, (t[-1] - t) / .03) * (.85 + .15 * np.minimum(1, t / .08)); add(y, s, at); at += L + gap
    return norm(lp(y, 7000), -2)
def tackle(i):
    d = .42; t = T(d); y = np.zeros(len(t))
    y += np.sin(glide(78 * (1 + np.exp(-t / .014)))) * env(d, .002, .04) * .5 + bp(noise(d), 220, 1100) * env(d, .002, .05) * 2.6
    y += bp(noise(d), 1200, 5000) * env(d, .004, .03) * 1.4
    for _ in range(14): add(y, bp(noise(.03), 1500, 7000) * env(.03, .001, .006), abs(rng.normal(.06, .07)), u(.2, .7))
    if RAW:
        b = raw(['346692', '346694', '346695'][i]); k = max(0, int(np.argmax(abs(b))) - 500); add(y, fade(norm(peq(hp(b[k:k + int(.4 * R)], 90), 420, 8, .7)), .001, .1), 0, .6)
    return norm(fade(sat(y, 1.8), .001, .1), -1)
def slide(i):
    d = .75 + .1 * i; n = noise(d); t = T(d); e = seg(d, [(0, 0), (.05, 1), (.3, .75), (.55, .25), (d, 0)])
    gr = 1 + .8 * lp(noise(d), 60) * 6; y = bp(n, 500, 2400) * e * gr + bp(noise(d), 2600, 8000) * e ** 1.4 * .6 * gr + lp(noise(d), 260) * e * .9
    return norm(fade(sat(y, 1.2), .004, .15), -3)
def swish(i):
    d = .3; t = T(d); y = np.zeros(len(t)); n = noise(d); c = [1500, 1900, 2300][i]
    for k in range(6): y += bp(n, c * (.45 + .22 * k), c * (.65 + .26 * k)) * np.exp(-((t - .05 - .028 * k) / .035) ** 2)
    return norm(fade(y, .004, .06), -4)
def bell(f, d=.9, g=1., bright=1.):
    t = T(d); y = np.zeros(len(t))
    for r, a, q in ((1, 1, .32), (2, .35, .22), (3.0, .16 * bright, .12), (4.2, .10 * bright, .07), (6.8, .05 * bright, .03)): y += np.sin(2 * np.pi * f * r * t) * env(d, .002, q) * a
    return fade(y, 0, min(.15, d * .4)) * g
def notes(ns, step=.09, d=1.2, bright=1.):
    y = np.zeros(int((step * len(ns) + d) * R))
    for i, n in enumerate(ns): add(y, bell(hz(n), d, 1, bright), i * step, .8)
    return norm(fade(y, .001, .2), -3)
def chirp(a, b, d, dec=.05):
    t = T(d); return np.sin(glide(a * (b / a) ** (t / d))) * env(d, .002, dec)
def right(i):
    ns = [(74, 78, 81, 86), (76, 80, 83, 88), (78, 81, 86, 90)][i]; y = notes(ns, .065, 1.0, 1.2)
    add(y, hp(noise(.5), 6000) * seg(.5, [(0, 0), (.05, .25), (.5, 0)]), .16, .25); return norm(y, -3)
def wrong():
    """혼내지 않는 소리: 낮고 둥근 두 음(마림바)"""
    y = np.zeros(int(.8 * R)); add(y, bell(hz(65), .5, .9, .2), 0); add(y, bell(hz(62), .6, .8, .2), .15); return norm(lp(fade(y, .003, .2), 2500), -6)
def ui(i): return norm(fade(chirp([620, 700, 560][i], [880, 960, 800][i], .09, .028) + .3 * chirp(1800, 2400, .09, .01), .001, .03), -6)
def tick(i): return norm(fade(bell([1175, 1319][i], .14, 1, 2) * env(.14, .001, .03) + bp(noise(.14), 3000, 7000) * env(.14, .0004, .003) * .5, .0005, .04), -6)
def var():
    """영어 찬스: 전광판이 켜지는 밝은 신호음"""
    d = 1.6; y = np.zeros(int(d * R)); add(y, bp(noise(.5), 800, 5000) * seg(.5, [(0, 0), (.4, .5), (.5, 0)]) * .7, 0)
    for i, n in enumerate((69, 76, 81, 76, 81)): add(y, bell(hz(n), .8, .8, 1.5) + .25 * sg.square(2 * np.pi * hz(n) * T(.8)) * env(.8, .004, .06), .32 + [0, .12, .24, .48, .60][i])
    return norm(fade(y, .002, .3), -3)
def charge(d=2.4):
    """힘 모으기: 올라가는 화음 + 점점 빨라지는 맥박"""
    t = T(d); k = t / d; f = 110 * 2 ** (1.0 * k); y = np.zeros(len(t))
    for r, g in ((1, 1), (1.5, .7), (2, .8), (3, .5), (4, .4)):
        for dt in (.996, 1.004): y += (2 * ((np.cumsum(f * r * dt) / R) % 1) - 1) * g * .2
    lo, hi = lp(y, 500), lp(y, 5200); y = lo * (1 - k) + hi * k
    y *= .6 + .4 * np.sin(glide(5 + 13 * k ** 1.5)); y += bp(noise(d), 1500, 6500) * k ** 2 * 1.1
    y += np.sin(glide(110 * 2 ** k)) * .3; return norm(fade(sat(y * (.25 + .75 * k), 1.4), .05, .05), -3)
def claps(n, spread, d):
    y = np.zeros((2, int(d * R)))
    for _ in range(n):
        c = u(900, 1900); s = (res(noise(.05), c, 2.2) + res(noise(.05), c * 1.8, 3) * .6 + bp(noise(.05), 1200, 6000) * .35) * env(.05, .0008, u(.006, .012))
        add(y, pan(s, u(-.8, .8)), abs(rng.normal(0, spread)) + .002, u(.3, 1))
    return y
def boom(d=1.8, f=48):
    t = T(d); lo = sat(np.sin(glide(f * (1 + 2.2 * np.exp(-t / .035)))) * env(d, .002, .34), 1.6) * .75 + lp(noise(d), 380) * env(d, .002, .12)
    ov = sum(np.sin(glide(f * m * (1 + 1.2 * np.exp(-t / .03)))) * env(d, .002, .26 / m ** .4) * g for m, g in ((3, .5), (4.1, .42), (6.2, .3), (9.3, .16))) # 작은 스피커에서 들리는 배음
    return fade(sat(lo + ov + bp(noise(d), 180, 1400) * env(d, .002, .2) * 1.7, 1.6), 0, .5)
def whoosh(d, pk, a=300, b=6000):
    n = noise(d); t = T(d); y = np.zeros(len(t)); k = np.exp(-((t - pk) / (d * .22)) ** 2)
    for i in range(9): c = a * (b / a) ** (i / 8); y += bp(n, c * .8, c * 1.25) * np.exp(-((t - pk * (.4 + .6 * (i / 8))) / (d * (.10 + .02 * i))) ** 2) * (1.1 - .07 * i)
    return y + bp(noise(d), 200, 900) * k * .4
def power(i):
    """파워 슛: 터지는 발차기 + 공기를 가르는 소리 + 밝은 화음 꼬리"""
    d = 2.2; y = np.zeros((2, int(d * R))); add(y, pan(kick(1.), 0), .0, 1.15); add(y, pan(boom(1.4, 56), 0), 0, .62)
    w = whoosh(1.3, .22); add(y, np.stack([w * np.linspace(1, .35, len(w)), w * np.linspace(.35, 1, len(w))]), .03, .85)
    for j, n in enumerate(((62, 69, 74, 78), (64, 71, 76, 80))[i]): add(y, pan(bell(hz(n + 12), 1.6, .25, .8), (j - 1.5) * .4), .05)
    return norm(fade(limit(verb(y, .22, 1.9)[:, :int(2.9 * R)], -2), .0005, .8), -1)
def legend():
    """전설 슛: 큰 울림 → 합창과 금관이 어울린 장엄한 화음(D 장조라 무섭지 않다)"""
    d = 5.2; y = np.zeros((2, int(d * R))); H = .0
    add(y, pan(kick(1.), 0), H, 1.2); add(y, pan(boom(2.6, 43), 0), H, 1.0); add(y, pan(boom(1.2, 62), 0), H + .16, .4)
    w = whoosh(1.9, .35); add(y, np.stack([w * np.linspace(1, .2, len(w)), w * np.linspace(.2, 1, len(w))]), H + .02, .9)
    for at, ch, L in ((H + .1, (50, 57, 62, 66, 69, 74), 1.5), (H + 1.45, (55, 59, 62, 67, 71, 74), 1.0), (H + 2.35, (50, 57, 62, 66, 69, 78), 2.0)):
        t = T(L + .35); e = np.minimum(1, t / .06) * np.minimum(1, (t[-1] - t) / .4)
        for j, n in enumerate(ch):
            s = np.zeros(len(t))
            for dt in (.997, 1, 1.0035): s += 2 * ((hz(n) * dt * t + rng.random()) % 1) - 1
            add(y, pan(lp(s, 900 + 1600 * np.exp(-0 / 1) , 2) * e, (j - 2.5) * .28), at, .085)
        add(y, people(L + .4, 12, hz(ch[2]), 'a', .02, L + .1, .5), at, .55); add(y, people(L + .4, 8, hz(ch[4]) / 2, 'a', .02, L + .1, .5), at, .4)
    for k in range(26): add(y, pan(bell(hz(rng.choice([86, 90, 93, 98, 102])), .5, .1, .4), u(-.9, .9)), H + .3 + k * .11 + u(0, .05))
    return norm(fade(limit(sat(verb(y, .30, 2.8)[:, :int(6 * R)] * .7, 1.1), -2), .002, 1.4), -1)
def badge(): return notes((79, 83, 86, 91), .075, 1.0)
def combo(n): return norm(notes([(81, 86), (81, 86, 90), (81, 86, 90, 93, 98)][n], .06, 1.1, 1.4), -3)
def catch():
    d = .25; y = bp(noise(d), 250, 1600) * env(d, .003, .025) * 1.4 + np.sin(glide(240 * np.ones(int(d * R)))) * env(d, .002, .025) * .6 + bp(noise(d), 2000, 6000) * env(d, .002, .012) * .6
    return norm(fade(y, .001, .06), -2)
def confetti():
    y = np.zeros(int(.9 * R)); add(y, bp(noise(.2), 300, 5000) * env(.2, .001, .03) * 1.6); add(y, whoosh(.6, .12, 900, 7000), .02, .5)
    for _ in range(40): add(y, bp(noise(.02), 3000, 9000) * env(.02, .001, .004), .1 + rng.exponential(.18), .35)
    return norm(fade(y[:int(.9 * R)], .001, .2), -3)
def build():
    seed(11); M = {}
    M['kick'] = [kick(u(.35, .5)) for _ in range(5)]; M['pass'] = [kick(u(.08, .2)) for _ in range(5)]; M['kickHard'] = [kick(u(.85, 1)) for _ in range(4)]
    st = [step() for _ in range(4)]
    if RAW: st += [s for k in ('395562', '395564', '48248') for s in cut_steps(k, 3)]
    M['step'] = st; M['bounce'] = [bounce(0) for _ in range(4)]; M['post'] = [post(i) for i in range(3)]; M['net'] = [net(i) for i in range(3)]
    M['whistle'] = [whistle([u(.30, .36)], f=u(2830, 2900)) for _ in range(3)]; M['whistle2'] = [whistle([.16, .42], .07)]; M['whistleLong'] = [whistle([.38, .38, 1.15], .14)]
    M['tackle'] = [tackle(i) for i in range(3)]; M['slide'] = [slide(i) for i in range(2)]; M['swish'] = [swish(i) for i in range(3)]; M['catch'] = [catch() for _ in range(2)]
    M['right'] = [right(i) for i in range(3)]; M['wrong'] = [wrong()]; M['ui'] = [ui(i) for i in range(3)]; M['tick'] = [tick(0), tick(1)]; M['var'] = [var()]; M['charge'] = [charge()]
    M['badge'] = [badge()]; M['combo1'] = [combo(0)]; M['combo2'] = [combo(1)]; M['combo3'] = [combo(2)]; M['confetti'] = [confetti()]
    return M, {'power': [power(0), power(1)], 'legend': [legend()]}
