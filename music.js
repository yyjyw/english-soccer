// 배경음악: 악보를 숫자로 적고 한 번 미리 구워서 이어 튼다. 파일 없음, 저작권 문제 없음.
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
const SONG = {
  menu: {
    bpm: 112,
    ch: [
      [57, 60, 64],
      [53, 57, 60],
      [48, 55, 64],
      [55, 59, 62],
      [57, 60, 64],
      [53, 57, 60],
      [50, 57, 65],
      [52, 56, 59],
    ],
    bass: [45, 41, 48, 43, 45, 41, 50, 40],
    mel: '69 . 72 . 76 . 74 72 | 69 . . 72 . 69 67 . | 67 . 72 . 76 . 79 76 | 74 . . . 71 . 74 . | 76 . 74 72 74 . 72 69 | 72 . 69 . 65 . 69 . | 74 . 77 . 76 74 72 74 | 71 . . 76 80 . 76 .',
    dr: 0.7,
  },
  match: {
    bpm: 132,
    ch: [
      [50, 57, 65],
      [50, 57, 65],
      [46, 53, 62],
      [48, 55, 64],
      [50, 57, 65],
      [53, 60, 69],
      [46, 53, 62],
      [45, 52, 61],
    ],
    bass: [38, 38, 34, 36, 38, 41, 34, 33],
    mel: '. . . . . . . . | 74 . 74 77 . 76 . 74 | 74 . . 70 . 72 74 . | 76 . . 72 . 67 . . | 74 . 74 77 . 81 . 79 | 77 . . 81 . . 84 . | 82 . 81 . 77 . 74 . | 76 . 73 . 76 . 81 .',
    dr: 1,
  },
};
async function bake(k) {
  const s = SONG[k],
    b = 60 / s.bpm,
    bars = s.ch.length,
    len = bars * 4 * b,
    O = self.OfflineAudioContext || self.webkitOfflineAudioContext,
    R = 32000,
    c = new O(2, Math.ceil((len + 1.6) * R), R),
    out = c.createGain();
  out.connect(c.destination);
  const nb = c.createBuffer(1, R, R),
    nd = nb.getChannelData(0);
  for (let i = 0; i < R; i++) nd[i] = Math.random() * 2 - 1;
  const osc = (f, t, d, v, ty = 'sawtooth', cut = 0, pan = 0, det = 0) => {
    const o = c.createOscillator(),
      g = c.createGain(),
      p = c.createStereoPanner();
    o.type = ty;
    o.frequency.value = f;
    o.detune.value = det;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + 0.008);
    g.gain.setValueAtTime(v, t + d * 0.55);
    g.gain.exponentialRampToValueAtTime(0.0004, t + d);
    p.pan.value = pan;
    let n = o;
    if (cut) {
      const l = c.createBiquadFilter();
      l.type = 'lowpass';
      l.Q.value = 2;
      l.frequency.setValueAtTime(cut * 2.2, t);
      l.frequency.exponentialRampToValueAtTime(cut, t + d * 0.6);
      o.connect(l);
      n = l;
    }
    n.connect(g).connect(p).connect(out);
    o.start(t);
    o.stop(t + d + 0.02);
  };
  const hit = (t, d, v, f, q, ty = 'highpass') => {
    const n = c.createBufferSource(),
      l = c.createBiquadFilter(),
      g = c.createGain();
    n.buffer = nb;
    l.type = ty;
    l.frequency.value = f;
    l.Q.value = q;
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + d);
    n.connect(l).connect(g).connect(out);
    n.start(t, Math.random() * 0.5, d + 0.02);
  };
  const kick = (t, v) => {
    const o = c.createOscillator(),
      g = c.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(46, t + 0.12);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.28);
  };
  const mel = s.mel.split('|').map((x) => x.trim().split(/\s+/));
  for (let i = 0; i < bars; i++) {
    const T = i * 4 * b;
    for (let q = 0; q < 8; q++) {
      const t = T + (q * b) / 2,
        r = s.bass[i] + (q === 3 || q === 6 ? 12 : 0);
      if (k === 'match' || q % 2 === 0 || q === 3) osc(hz(r), t, b * 0.46, 0.2, 'sawtooth', 360);
      if (q % 2)
        for (const [j, n] of s.ch[i].entries())
          osc(hz(n + (j ? 0 : 12)), t, b * 0.3, 0.045, 'square', 1500, (j - 1) * 0.5, j * 4);
      hit(t, 0.05, q % 2 ? 0.07 : 0.035, 8200, 0.6);
    }
    for (const n of s.ch[i]) osc(hz(n), T, b * 3.9, 0.03, 'sawtooth', 620, ((n % 3) - 1) * 0.6, 7);
    for (let q = 0; q < 4; q++) {
      if (k === 'match' || q % 2 === 0) kick(T + q * b, 0.62 * s.dr);
      if (q % 2) {
        hit(T + q * b, 0.16, 0.3 * s.dr, 1700, 0.7, 'bandpass');
        hit(T + q * b, 0.1, 0.14 * s.dr, 5200, 0.6);
      }
    }
    if (k === 'match' && i % 2) kick(T + 3.5 * b, 0.4);
    for (const [q, x] of (mel[i] || []).entries())
      if (x !== '.') {
        const L = mel[i].slice(q + 1).findIndex((y) => y !== '.') + 1 || 8 - q;
        osc(hz(+x), T + (q * b) / 2, Math.min(L, 4) * b * 0.5, 0.085, 'square', 2600, -0.15);
        osc(hz(+x), T + (q * b) / 2, Math.min(L, 4) * b * 0.5, 0.05, 'triangle', 0, 0.2, 6);
        if (k === 'match') osc(hz(+x), T + (q * b) / 2 + b * 0.75, b * 0.3, 0.02, 'square', 1800, 0.6);
      }
    if (i === bars - 1) for (let q = 0; q < 6; q++) hit(T + 3 * b + (q * b) / 6, 0.08, 0.1 + q * 0.05, 1900, 0.8, 'bandpass');
  }
  const buf = await c.startRendering();
  /* 꼬리를 앞머리에 겹쳐 이음매를 없앤다 */ const N = Math.round(len * R),
    o2 = new AudioBuffer({ numberOfChannels: 2, length: N, sampleRate: R });
  for (let ch = 0; ch < 2; ch++) {
    const a = buf.getChannelData(ch),
      d = o2.getChannelData(ch);
    d.set(a.subarray(0, N));
    for (let i = N; i < a.length; i++) d[i - N] += a[i];
  }
  return o2;
}
/* play('menu'|'match'|null), 문제를 읽을 때는 calm(true)로 작고 멀게 들리게 한다 */
export function createMusic(getCtx) {
  const cache = {};
  let cur = null,
    want = null,
    on = true,
    soft = false,
    rate = 1;
  const lv = () => (soft ? 0.13 : 0.3),
    cut = () => (soft ? 700 : 16000);
  const stop = () => {
    if (!cur) return;
    const { g, s } = cur,
      t = g.context.currentTime;
    g.gain.setTargetAtTime(0, t, 0.25);
    s.stop(t + 1.4);
    cur = null;
  };
  async function play(k) {
    want = k;
    if (cur?.k === k) return;
    stop();
    if (!k || !on) return;
    let c;
    try {
      c = getCtx();
    } catch {
      return;
    }
    try {
      const b = await (cache[k] ??= bake(k));
      if (want !== k || !on || cur) return;
      const s = c.createBufferSource(),
        f = c.createBiquadFilter(),
        g = c.createGain();
      s.buffer = b;
      s.loop = true;
      s.playbackRate.value = rate;
      f.type = 'lowpass';
      f.frequency.value = cut();
      g.gain.value = 0;
      s.connect(f).connect(g).connect(c.destination);
      s.start();
      g.gain.setTargetAtTime(lv(), c.currentTime, 0.5);
      cur = { k, s, f, g };
    } catch (e) {
      cache[k] = null;
    }
  }
  return {
    play,
    set(v) {
      on = v;
      if (!v) stop();
      else if (want) {
        const k = want;
        want = null;
        play(k);
      }
    },
    calm(v) {
      if (soft === v) return;
      soft = v;
      if (cur) {
        const t = cur.g.context.currentTime;
        cur.g.gain.setTargetAtTime(lv(), t, 0.2);
        cur.f.frequency.setTargetAtTime(cut(), t, 0.2);
      }
    },
    get now() {
      return cur?.k || null;
    },
    fast(v) {
      rate = v;
      if (cur) cur.s.playbackRate.setTargetAtTime(v, cur.g.context.currentTime, 0.4);
    },
    hush(v) {
      if (cur) cur.g.gain.setTargetAtTime(v ? 0 : lv(), cur.g.context.currentTime, 0.1);
    },
  };
}
