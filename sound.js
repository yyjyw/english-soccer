// 경기장 소리: 효과음(위치·거리·울림), 층층이 쌓은 관중, 음악 묶음. 소리 파일은 assets/audio.
//   const snd = createSound(); 첫 터치 때 snd.unlock(); snd.play('kick', { x: -0.4, d: 0.2 }); snd.crowd(0.5); snd.music('match')
import { F, N, dir } from './sim.js';
import { SPRITE, LOOPS } from './assets/audio/sprite.js';
import { createMusic, loadAudio } from './music.js';
const PAD = 0.3;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ALIAS = { goal: 'cheer', ok: 'right', no: 'wrong', tap: 'ui', wow: 'save', applause: 'clap', boost: 'power' };
/* 되풀이가 티 나지 않게 높이를 조금씩 바꾸는 소리(가락이 있는 소리는 빼고) */
const LIVE = { kick: 0.05, pass: 0.07, kickHard: 0.04, step: 0.12, bounce: 0.08, net: 0.06, tackle: 0.06, slide: 0.08, swish: 0.08, catch: 0.06, post: 0.02, whistle: 0.012, cheer: 0.03, ooh: 0.04, save: 0.04, clap: 0.03, confetti: 0.05 };
/* 가까이 붙어 두 번 울리면 거슬리는 소리의 최소 간격(초) */
const GAP = { step: 0.05, cheer: 2.5, ooh: 1.4, clap: 1.2, save: 1.2, whistle: 0.35, whistle2: 0.6, whistleLong: 2, tick: 0.08, bounce: 0.1, net: 0.4, right: 0.15, wrong: 0.3 };
/* 경기장 울림이 섞이는 양 */
const WET = { step: 0.05, kick: 0.16, pass: 0.12, kickHard: 0.28, bounce: 0.12, post: 0.4, net: 0.2, whistle: 0.42, whistle2: 0.42, whistleLong: 0.45, tackle: 0.16, slide: 0.12, catch: 0.12, swish: 0.08, var: 0.12, confetti: 0.2 };
/* 말소리·문제 창이 떠도 줄이지 않는 소리 */
const DRY = { right: 1, wrong: 1, ui: 1, tick: 1, var: 1, charge: 1, badge: 1, combo1: 1, combo2: 1, combo3: 1 };

function impulse(c, sec) {
  const R = c.sampleRate,
    n = (sec * R) | 0,
    b = c.createBuffer(2, n, R);
  let e = 0;
  for (let ch = 0; ch < 2; ch++) {
    const x = b.getChannelData(ch);
    let l = 0,
      h = 0;
    for (let i = 0; i < n; i++) {
      const t = i / R,
        w = Math.random() * 2 - 1;
      l += (w - l) * 0.16; /* 저음 꼬리는 길게, 고음은 빨리 사라진다 */
      h += (w - h) * 0.55;
      x[i] = (l * 1.6 * Math.exp((-6.9 * t) / sec) + (h - l) * Math.exp((-6.9 * t) / (sec * 0.45))) * (1 - Math.exp(-t / 0.04)) * 0.4;
    }
    for (let k = 0; k < 14; k++) {
      /* 맞은편 관중석에서 돌아오는 이른 메아리 */
      const d = 0.024 + Math.random() ** 1.3 * 0.19,
        o = (d * R) | 0,
        g = Math.exp(-d * 9) * (Math.random() < 0.5 ? -1 : 1);
      for (let i = 0; i < 60 && o + i < n; i++) x[o + i] += Math.sin((Math.PI * i) / 60) * g * 0.35;
    }
    for (let i = 0; i < n; i++) e += x[i] * x[i];
  }
  const g = 1 / Math.sqrt(e / 2);
  for (let ch = 0; ch < 2; ch++) {
    const x = b.getChannelData(ch);
    for (let i = 0; i < n; i++) x[i] *= g;
  }
  return b;
}

/* ctx: 시험용으로 다른 AudioContext 를 넣을 때. low: 낮은 사양(울림 짧게) */
export function createSound({ ctx = null, low = false, base = new URL('./assets/audio/', import.meta.url).href } = {}) {
  let c = ctx,
    B = null,
    level = 0,
    lift = 0,
    dip = 0,
    ducked = false,
    panel = false,
    speaking = false,
    muted = false,
    rowdy = 0,
    chantT = 14,
    song = 0,
    ticker = 0,
    last = 0;
  const on = { snd: true, mus: true, crowd: true },
    buf = {},
    wait = {},
    live = new Set(),
    seen = {},
    pickd = {};
  const now = () => c.currentTime;
  /* ---- 배선 ---- */
  function wire() {
    if (B) return B;
    c ??= new (self.AudioContext || self.webkitAudioContext)({ latencyHint: 'interactive' });
    const g = (v, to) => {
      const n = c.createGain();
      n.gain.value = v;
      if (to) n.connect(to);
      return n;
    };
    /* 끝단: 압축기로 큰 소리를 눌러 휴대폰에서도 작은 소리가 들리게 하고, 마지막에 부드러운 천장을 둔다 */
    const top = c.createWaveShaper(),
      N_ = 2049,
      cv = new Float32Array(N_);
    for (let i = 0; i < N_; i++) {
      const x = (i / (N_ - 1)) * 2 - 1,
        a = Math.abs(x);
      cv[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.24 * Math.tanh((a - 0.7) / 0.24));
    }
    top.curve = cv;
    top.connect(c.destination);
    const post = g(0.74, top),
      comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 10;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.2;
    comp.connect(post);
    const master = g(1, comp),
      fxl = c.createBiquadFilter(),
      fx = g(1, fxl),
      ui = g(1, master),
      crowl = c.createBiquadFilter(),
      crow = g(1, crowl),
      mus = g(1, master);
    for (const f of [fxl, crowl]) ((f.type = 'lowpass'), (f.frequency.value = 20000), f.connect(master));
    const cv2 = c.createConvolver();
    cv2.normalize = false;
    cv2.buffer = impulse(c, low ? 0.7 : 1.9);
    const wet = g(0.9, fxl),
      send = g(1, cv2);
    cv2.connect(wet);
    B = { master, fx, fxl, ui, crow, crowl, mus, send, layer: {} };
    if (ducked) mixSpeech();
    return B;
  }
  const mus = createMusic(() => (wire(), c), { out: () => (wire(), B.mus), base });
  /* ---- 파일 ---- */
  const load = (k, rate, ch) =>
    (wait[k] ??= loadAudio(`${base}${k}.mp3`, rate, ch)
      .then((b) => (buf[k] = b))
      .catch(() => (setTimeout(() => delete wait[k], 4000), null)));
  /* 압축 파일마다 앞에 붙는 빈 시간이 기기마다 달라, 실제 소리가 시작되는 곳을 찾아 바로 울리게 한다 */
  const start = {};
  const onset = (k, i, b, at, len) => {
    const id = k + i;
    if (start[id] != null) return start[id];
    const R = b.sampleRate,
      x = b.getChannelData(0),
      a = Math.max(0, ((at - 0.02) * R) | 0),
      z = Math.min(x.length, ((at + Math.min(len, 0.2)) * R) | 0);
    let m = 0;
    for (let j = a; j < z; j++) m = Math.max(m, Math.abs(x[j]));
    let j = a;
    while (j < z && Math.abs(x[j]) < m * 0.03) j++;
    return (start[id] = Math.max(0, j / R - 0.001));
  };
  /* ---- 한 번 울리는 소리 ---- x: 화면 좌우 -1~1, d: 거리 0(바로 앞)~1(경기장 끝), vol, rate, delay(초), i(몇 번째 소리) */
  function play(name, { x = 0, d = 0, vol = 1, rate = 1, delay = 0, i = -1 } = {}) {
    name = ALIAS[name] || name;
    const s = SPRITE[name];
    if (!on.snd || muted || !s) return null;
    try {
      wire();
    } catch {
      return null;
    }
    const b = buf[s.f];
    if (!b) return (load(s.f, 44100, s.f === 'big' ? 2 : 1), null);
    const t = now() + delay;
    if (t - (seen[name] ?? -9) < (GAP[name] || 0.02)) return null;
    seen[name] = t;
    if (live.size > (low ? 16 : 28)) {
      if (name === 'step') return null;
      live.values().next().value?.stop(0.02);
    }
    if (i < 0) {
      const n = s.v.length;
      i = (Math.random() * n) | 0;
      if (n > 1 && i === pickd[name]) i = (i + 1 + ((Math.random() * (n - 1)) | 0)) % n;
      pickd[name] = i;
    }
    const [at, len, gain] = s.v[i % s.v.length],
      j = LIVE[name] || 0,
      far = clamp(d, 0, 1),
      src = c.createBufferSource(),
      g = c.createGain();
    src.buffer = b;
    src.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * j);
    g.gain.value = gain * vol * (j ? 0.9 + Math.random() * 0.2 : 1) * (1 - 0.6 * far);
    let n = src;
    if (far > 0.05) {
      const l = c.createBiquadFilter();
      l.type = 'lowpass';
      l.frequency.value = 18000 * (1 - far) ** 1.6 + 2200;
      n = n.connect(l);
    }
    n = n.connect(g);
    if (x && c.createStereoPanner) {
      const p = c.createStereoPanner();
      p.pan.value = clamp(x, -1, 1) * 0.8;
      n = n.connect(p);
    }
    n.connect(DRY[name] ? B.ui : s.f === 'big' && name !== 'power' && name !== 'legend' ? B.crow : B.fx);
    const wet = WET[name] || 0;
    if (wet) {
      const w = c.createGain();
      w.gain.value = wet * (1 + far * 1.6);
      n.connect(w).connect(B.send);
    }
    const o = onset(name, i % s.v.length, b, at, len);
    src.start(t, o, len + at - o + 0.03);
    const h = {
      stop(f = 0.08) {
        live.delete(h);
        const e = now();
        g.gain.setTargetAtTime(0, e, f / 3);
        src.stop(e + f * 2);
      },
    };
    live.add(h);
    src.onended = () => (live.delete(h), g.disconnect());
    /* 함성·탄식은 뒤에 깔린 관중도 함께 움직인다 */
    if (name === 'cheer') lift = Math.max(lift, 0.95 * vol);
    if (name === 'save') lift = Math.max(lift, 0.35 * vol);
    if (name === 'ooh') lift = Math.max(lift, 0.28 * vol);
    if (name === 'legend') lift = Math.max(lift, 0.5);
    return h;
  }
  /* ---- 관중 ---- 웅성거림 → 들뜬 소리 → 함성, 그 위에 박수와 응원. 겹마다 길이가 달라 되풀이가 드러나지 않는다 */
  function layer(k) {
    const b = buf['crowd-' + k];
    if (!b || B.layer[k]) return B.layer[k];
    const s = c.createBufferSource(),
      g = c.createGain();
    s.buffer = b;
    s.loop = true;
    s.loopStart = PAD;
    s.loopEnd = PAD + LOOPS[k];
    s.playbackRate.value = /chant/.test(k) ? 1 : 0.97 + Math.random() * 0.06;
    g.gain.value = 0;
    s.connect(g).connect(B.crow);
    s.start(now(), PAD + (/chant/.test(k) ? 0 : Math.random() * LOOPS[k] * 0.9));
    return (B.layer[k] = { s, g, v: 0 });
  }
  const to = (k, v, tc) => {
    if (v <= 0.001 && !B.layer[k]) return;
    const l = layer(k);
    if (!l || Math.abs(l.v - v) < 0.004) return;
    l.v = v;
    l.g.gain.setTargetAtTime(v, now(), tc);
  };
  const hill = (x, a, b, p, q) => clamp((x - a) / (b - a), 0, 1) * clamp((q - x) / (q - p), 0, 1);
  function tick(dt) {
    if (!B) return;
    const act = on.snd && on.crowd && !muted ? 1 : 0;
    if (act && level > 0) for (const k of Object.keys(LOOPS)) load('crowd-' + k, 32000);
    lift *= Math.exp(-dt / 2.6);
    dip *= Math.exp(-dt / 1.5);
    rowdy += (Math.random() * 2 - 1) * Math.sqrt(dt) * 0.12 - rowdy * dt * 0.25; /* 가만히 있어도 물결처럼 오르내린다 */
    const e = level > 0 ? clamp(level + lift * 0.75 + rowdy * 0.35 * Math.min(1, level * 3), 0.03, 1) : 0,
      up = lift > 0.3 ? 0.25 : 0.7,
      A = act * (1 - dip * 0.5);
    to('murmur', A * 0.55 * Math.min(1, e * 4) * (1 - e * 0.55), 0.8);
    to('buzz', A * 0.62 * clamp((e - 0.12) * 1.7, 0, 1) * (1 - Math.max(0, e - 0.75)), up);
    to('roar', A * 1.0 * clamp((e - 0.45) * 1.8, 0, 1) ** 1.3, up);
    to('applause', A * 0.4 * clamp(lift * 1.4 - 0.1, 0, 1), 0.6);
    /* 응원: 경기가 잔잔하게 달아올랐을 때 가끔 두세 바퀴 부르고 스르르 잦아든다 */
    if (level > 0.18) chantT -= dt;
    if (chantT < 0) {
      if (song) ((song = 0), (chantT = 22 + Math.random() * 22));
      else ((song = 1 + ((Math.random() * 2) | 0)), (chantT = LOOPS['chant' + (song - 1)] * (Math.random() < 0.5 ? 2 : 3)));
    }
    for (const j of [0, 1]) {
      const k = 'chant' + j,
        v = song === j + 1 ? A * 0.5 * hill(e, 0.12, 0.3, 0.75, 1) : 0,
        l = B.layer[k];
      if (l && !v && l.v < 0.005 && (l.off = (l.off || 0) + dt) > 4) {
        l.s.stop();
        delete B.layer[k];
        continue;
      }
      if (v) l && (l.off = 0);
      to(k, v, v ? 1.1 : 1.6);
    }
  }
  const beat = () => {
    const t = performance.now() / 1000,
      dt = Math.min(1, t - last);
    last = t;
    if (c?.state === 'running') tick(dt);
  };
  const crowd = (v) => {
    level = clamp(+v || 0, 0, 1);
    if (!ticker && level > 0 && !ctx) ((last = performance.now() / 1000), (ticker = setInterval(beat, 250)));
  };
  /* 문제·말소리가 나올 때: 관중과 경기 소리가 벽 너머로 물러난 듯 작고 둔해진다. 정답 소리와 단추 소리는 그대로 */
  // 문제 창과 영어가 각각 끝날 수 있다. 먼저 닫힌 쪽 때문에 음성이 묻히지 않게 한다.
  function mixSpeech() {
    ducked = panel || speaking;
    mus.calm(ducked);
    if (!B) return;
    const t = now(), fade = speaking ? 0.038 : 0.24;
    B.crow.gain.setTargetAtTime(speaking ? 0.16 : panel ? 0.36 : 1, t, fade);
    B.crowl.frequency.setTargetAtTime(ducked ? 1100 : 20000, t, fade);
    B.fx.gain.setTargetAtTime(speaking ? 0.35 : panel ? 0.65 : 1, t, fade);
    B.ui.gain.setTargetAtTime(speaking ? 0.58 : 1, t, fade);
    B.mus.gain.setTargetAtTime(speaking ? 0.44 : 1, t, fade);
  }
  const duck = (v) => {
    if (panel === !!v) return;
    panel = !!v;
    mixSpeech();
  };
  const speech = (v) => {
    if (speaking === !!v) return;
    speaking = !!v;
    mixSpeech();
  };
  const unlock = () => {
    try {
      wire();
      if (!ctx && c.state !== 'running') c.resume();
    } catch {}
    return preload();
  };
  const preload = () => Promise.all([load('sfx', 44100, 1), load('big', 44100, 2)]);
  if (!ctx) {
    load('sfx', 44100, 1);
    document.addEventListener('visibilitychange', () => c && (document.hidden ? c.suspend() : c.resume()));
  }
  /* ---- 경기 이어 붙이기 ---- */
  /* 경기장 좌표(m) → {x, d}. 카메라(three.js)를 주면 화면에 보이는 좌우를 따른다 */
  function place(wx, wz, cam) {
    if (!cam) return { x: clamp(wx / F.L, -1, 1) * 0.8, d: clamp((F.W - wz) / (F.W * 2), 0, 1) * 0.5 };
    const m = cam.matrixWorldInverse.elements,
      vx = m[0] * wx + m[8] * wz + m[12],
      vy = m[1] * wx + m[9] * wz + m[13],
      vz = m[2] * wx + m[10] * wz + m[14],
      z = Math.max(1, -vz);
    return { x: clamp((vx * cam.projectionMatrix.elements[0]) / z, -1, 1), d: clamp((Math.hypot(vx, vy, vz) - 14) / 80, 0, 1) };
  }
  const at = (S, k, cam) => {
    const p = k != null ? S.P[k] : S.ball;
    return p ? place(p.x, p.z, cam) : {};
  };
  /* sim 의 이벤트 하나 → 소리. home(t): 응원받는 팀인가(기본: 사람 팀) */
  function event(e, S, { cam = null, home = (t) => S.level[t] === 'human' } = {}) {
    const p = at(S, e.k, cam),
      q = at(S, null, cam),
      mine = e.t == null || home(e.t);
    switch (e.e) {
      case 'kickoff':
        return (play('whistle', p), play('clap', { vol: 0.7, delay: 0.2 }));
      case 'pass':
      case 'cross':
        return play(e.e === 'cross' ? 'kick' : 'pass', p);
      case 'shot':
        if (e.kind === 'legend') return (play('legend', { x: p.x * 0.4 }), play('kickHard', p));
        if (e.kind === 'power' || e.kind === 'super' || e.kind === 'ace') return play('power', { x: p.x * 0.5 });
        return play(e.kind === 'weak' ? 'pass' : 'kickHard', p);
      case 'volley':
        return play('kickHard', p);
      case 'tackle':
      case 'stolen':
        if (e.sl && mine) lift = Math.max(lift, 0.25);
        return play('tackle', { ...p, vol: e.sl ? 1 : 0.7 });
      case 'slide':
        return play('slide', p);
      case 'skill':
        if (e.n && mine) play('save', { vol: 0.6 });
        return play('swish', p);
      case 'fever':
        return (play('combo3'), (lift = Math.max(lift, mine ? 0.7 : 0.3)));
      case 'post':
        return (play('post', q), play('ooh', { delay: 0.12 }));
      case 'save':
        return (play('catch', p), play('save', { delay: 0.1, vol: mine ? 1 : 0.8 }), !mine && play('ooh', { delay: 0.05, vol: 0.6 }));
      case 'catch':
        return play('catch', { ...p, vol: 0.7 });
      case 'wide':
        return play('ooh', { vol: mine ? 1 : 0.6 });
      case 'corner':
        return (play('whistle', p), play('clap', { delay: 0.3 }));
      case 'throw':
      case 'goalkick':
        return play('whistle', { ...p, vol: 0.8 });
      case 'foul':
      case 'var':
        play('whistle2', p);
        if (e.e === 'var') play('var', { delay: 0.7 });
        return play('ooh', { vol: 0.5, delay: 0.15 });
      case 'varOk':
        return (play('combo2'), play('save', { delay: 0.15 }));
      case 'penalty':
        return play('whistle', p);
      case 'goal':
        play('net', { ...q, delay: 0.02 });
        if (mine && !e.own) (play('cheer', { delay: 0.06 }), play('confetti', { delay: 0.5 }), setTimeout(() => mus.jingle('goal'), 700));
        else ((dip = 1), play('ooh', { delay: 0.1, vol: 0.8 }), play('clap', { delay: 0.9, vol: 0.5 })); /* 먹혀도 혼내는 소리 없이 다독이는 박수 */
        return;
      case 'half':
        return (play('whistle2'), play('clap', { delay: 0.6 }));
      case 'end':
        return (play('whistleLong'), play('clap', { delay: 1.6 }));
    }
  }
  /* 매 프레임: 공 튀는 소리, 발소리, 경기 흐름에 따른 관중 */
  let pv = 0,
    ex = 0;
  const foot = {};
  function follow(S, dt, { cam = null } = {}) {
    if (!B || !S?.ball) return;
    const b = S.ball;
    if (pv < -1.6 && b.vy > 0.4 && b.y < 1 && b.owner == null) play('bounce', { ...at(S, null, cam), vol: clamp(-pv / 7, 0.25, 1) });
    pv = b.vy || 0;
    if (S.phase === 'play' || S.phase === 'kick') {
      const near = S.P.filter((p) => !p.off && (p.k === S.ctrl[p.t] + p.t * N || Math.hypot(p.x - b.x, p.z - b.z) < 7)).slice(0, 5);
      for (const p of near) {
        const v = Math.hypot(p.vx, p.vz);
        if (v < 1.2 || p.slide > 0) continue;
        foot[p.k] = (foot[p.k] ?? Math.random()) + (v * dt) / (0.75 + v * 0.13);
        if (foot[p.k] > 1) ((foot[p.k] %= 1), play('step', { ...at(S, p.k, cam), vol: 0.45 + Math.min(1, v / 8) * 0.55 }));
      }
    }
    /* 골문에 가까울수록, 공을 몰고 갈수록, 슛이 날아갈 때 달아오른다 */
    const t = b.owner != null ? (b.owner / N) | 0 : (b.last ?? 0),
      gap = Math.hypot(F.L * dir(S, t) - b.x, b.z),
      hot = clamp(1 - gap / (F.L * 0.75), 0, 1),
      want = S.phase === 'play' ? 0.26 + hot * 0.34 + (b.shot ? 0.22 : 0) + (S.late ? 0.1 : 0) : 0.3;
    ex += (want - ex) * (1 - Math.exp(-dt / (want > ex ? 0.7 : 2.2)));
    crowd(ex);
  }
  /* 예전 game.js 의 SFX 와 같은 이름. 그대로 바꿔 끼울 수 있다 */
  const SFX = {
    kick: (p = 1) => play(p < 0.8 ? 'kickHard' : p > 1.1 ? 'pass' : 'kick'),
    whistle: (n = 1) => play(n > 2 ? 'whistleLong' : n > 1 ? 'whistle2' : 'whistle'),
    roar: () => play('cheer'),
    ooh: () => play('ooh'),
    ok: () => play('right'),
    no: () => play('wrong'),
    tackle: () => play('tackle'),
    boost: () => play('power'),
    tick: () => play('tick'),
    swish: () => play('swish'),
    slide: () => play('slide'),
    tap: () => play('ui'),
    post: () => play('post'),
    clap: () => play('clap'),
    badge: () => play('badge'),
  };
  return {
    get ctx() {
      return c;
    },
    unlock,
    preload,
    play,
    crowd,
    duck,
    speech,
    event,
    follow,
    place,
    tick,
    SFX,
    /* kind: 'snd'(전체 효과음) | 'mus' | 'crowd' */
    set(kind, v) {
      kind = { sfx: 'snd', sound: 'snd', music: 'mus' }[kind] || kind;
      on[kind] = !!v;
      if (kind === 'mus') mus.set(!!v);
      if (kind === 'snd' && !v) for (const h of [...live]) h.stop();
      if (B) tick(0);
    },
    music: (k) => mus.play(k),
    bgm: mus,
    /* 일시정지: 관중과 음악을 잠시 멈춘다 */
    pause(v) {
      muted = !!v;
      mus.hush(muted);
      if (B) tick(0);
    },
  };
}
