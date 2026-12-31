"""소리 만들기 공통 도구 (numpy/scipy). 모든 소리는 44.1kHz, -1..1 실수."""
import numpy as np
from scipy import signal as sg
R = 44100
rng = np.random.default_rng(7)
def seed(n):
    global rng; rng = np.random.default_rng(n)
def T(d): return np.arange(int(d * R)) / R
def noise(d): return rng.standard_normal(int(d * R)) * .35
def db(x): return 10 ** (x / 20)
def hz(n): return 440 * 2 ** ((n - 69) / 12)
def filt(x, kind, f, order=2):
    f = np.asarray(f, float) / (R / 2)
    return sg.sosfilt(sg.butter(order, np.clip(f, 1e-5, .99), kind, output='sos'), x, axis=-1)
def bp(x, a, b, o=2): return filt(x, 'band', [a, b], o)
def lp(x, f, o=2): return filt(x, 'low', f, o)
def hp(x, f, o=2): return filt(x, 'high', f, o)
def res(x, f, q):
    b, a = sg.iirpeak(min(f, R * .45), q, fs=R); return sg.lfilter(b, a, x, axis=-1)
def peq(x, f, g, q=1.):
    A = 10 ** (g / 40); w = 2 * np.pi * f / R; al = np.sin(w) / 2 / q; c = np.cos(w)
    return sg.lfilter([1 + al * A, -2 * c, 1 - al * A], [1 + al / A, -2 * c, 1 - al / A], x, axis=-1)
def env(d, a, dec, curve=1.):
    """빠른 시작 + 지수 감쇠"""
    t = T(d); return np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.maximum(0, t - a) / dec) ** curve
def seg(d, pts):
    """꺾은선 [(초, 값), ...]"""
    t = T(d); return np.interp(t, [p[0] for p in pts], [p[1] for p in pts])
def glide(f, d=None):
    """주파수(배열) -> 위상"""
    return 2 * np.pi * np.cumsum(f) / R
def sat(x, g=1.): return np.tanh(x * g) / np.tanh(g)
def add(y, x, at=0., g=1.):
    """y 에 x 를 at 초부터 더한다(넘치면 자른다)"""
    i = int(at * R); n = min(x.shape[-1], y.shape[-1] - i)
    if n > 0: y[..., i:i + n] += x[..., :n] * g
    return y
def pan(x, p):
    a = (p + 1) * np.pi / 4; return np.stack([x * np.cos(a), x * np.sin(a)]) * 1.0
def fade(x, a=.002, b=.02):
    x = x.copy(); n = int(a * R); m = int(b * R)
    if n: x[..., :n] *= np.linspace(0, 1, n)
    if m: x[..., -m:] *= np.cos(np.linspace(0, np.pi / 2, m))
    return x
def norm(x, peak=-1.): return x / (abs(x).max() + 1e-9) * db(peak)
def stadium(d=2.4, sd=3, width=1., bright=5200):
    """경기장 울림: 관중석에서 돌아오는 이른 메아리 + 점점 어두워지는 꼬리"""
    r = np.random.default_rng(sd); n = int(d * R); t = np.arange(n) / R; out = np.zeros((2, n))
    for ch in (0, 1):
        x = r.standard_normal(n); lo = lp(x, 900); hi = hp(lp(x, bright), 900)
        tail = lo * np.exp(-t * 6.9 / d) + hi * np.exp(-t * 6.9 / (d * .55))
        out[ch] = tail * (1 - np.exp(-t / .05)) * .09
        for k in range(26):
            dt = .021 + r.random() ** 1.3 * .22; i = int(dt * R)
            w = lp(r.standard_normal(90) * np.hanning(90), 5000)
            out[ch, i:i + 90] += w[: max(0, min(90, n - i))] * .55 * np.exp(-dt * 9)
    m = out.mean(0); out = m + (out - m) * width
    return out / np.sqrt((out ** 2).sum(-1).mean())
IR = {}
def verb(x, wet=.2, d=2.4, sd=3, tail=True, width=1.):
    """x: (n,) 또는 (2,n) -> (2,n+꼬리)"""
    ir = IR.setdefault((d, sd, width), stadium(d, sd, width))
    if x.ndim == 1: x = np.stack([x, x]) * .7071
    y = np.stack([sg.fftconvolve(x[c], ir[c]) for c in (0, 1)]) * wet
    y[:, :x.shape[1]] += x
    return y if tail else y[:, :x.shape[1]]
def loopfold(x, n):
    """꼬리를 앞에 겹쳐 이음매 없는 반복을 만든다"""
    y = x[..., :n].copy(); i = n
    while i < x.shape[-1]:
        s = x[..., i:i + n]; y[..., :s.shape[-1]] += s; i += n
    return y
def limit(x, ceil=-1., rel=.08, look=.004):
    """앞을 내다보는 리미터: 클리핑 없이 소리 크기를 올린다"""
    c = db(ceil); p = abs(x) if x.ndim == 1 else abs(x).max(0)
    n = int(look * R) * 2 + 1
    from scipy.ndimage import maximum_filter1d, uniform_filter1d
    need = np.minimum(1, c / np.maximum(maximum_filter1d(p, n), 1e-9))
    a = np.exp(-1 / (rel * R)); g = np.empty_like(need); s = 1.; # 풀림은 천천히
    red = 1 - need; o = 0.
    for i in range(len(red)):
        v = red[i]; o = v if v > o else o * a + v * (1 - a); g[i] = 1 - o
    return x * uniform_filter1d(g, n)
VOW = {'o': [(430, 1, 70), (820, .55, 90), (2500, .10, 160), (3400, .06, 200)], 'u': [(340, 1, 70), (720, .35, 90), (2300, .05, 160)],
       'a': [(780, 1, 100), (1220, .7, 110), (2650, .22, 170), (3600, .12, 220)], 'e': [(520, 1, 80), (1850, .45, 120), (2600, .3, 170), (3500, .12, 220)]}
def voice(f0, vow, breath=.05):
    """성대 펄스 + 모음 공명. f0: 배열(Hz), vow: 'o' 또는 ('a','o') 처럼 옮겨 가는 모음"""
    n = len(f0); ph = np.cumsum(f0) / R; j = rng.random()
    src = 2 * ((ph + j) % 1) - 1; src = lp(np.diff(src, prepend=0) * -1 + noise(n / R + .01)[:n] * breath, 3800, 1)
    def body(v): return sum(g * res(src, f * (1 + rng.normal(0, .05)), f / bw) for f, g, bw in VOW[v])
    if isinstance(vow, str): return body(vow)
    w = np.linspace(0, 1, n) ** 1.2; return body(vow[0]) * (1 - w) + body(vow[1]) * w
def people(d, count, f, vow, spread=.12, dur=None, kid=.35, glis=None, vib=.012, a=.07, rel=.25):
    """여러 사람이 함께 내는 목소리(스테레오). f: 기준 높이 Hz. 어른·아이가 섞이고 시작이 조금씩 다르다"""
    out = np.zeros((2, int(d * R))); dur = dur or d - .3
    for _ in range(count):
        L = dur * rng.uniform(.75, 1.08); at = max(0, rng.exponential(spread)); t = T(min(L, d - .05))
        if len(t) < 2000: continue
        base = f * (2 if rng.random() < kid else 1) * 2 ** (rng.normal(0, .5) / 12)
        g = np.interp(t / t[-1], np.linspace(0, 1, len(glis)), glis) if glis is not None else 0
        ff = base * 2 ** (g / 12) * (1 + vib * np.sin(2 * np.pi * rng.uniform(4, 6.5) * t + rng.random() * 6) + .012 * lp(noise(len(t) / R + .01)[:len(t)], 8) * 20)
        v = voice(ff, vow, .12) * np.minimum(1, t / (a * rng.uniform(.6, 1.6))) * np.minimum(1, (t[-1] - t) / rel)
        far = rng.uniform(.3, 1); v = lp(v, 1800 + 3200 * far, 1)
        add(out, pan(v * far, rng.uniform(-.9, .9)), at)
    return out / np.sqrt(count)
