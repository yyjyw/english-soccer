// 경기 규칙과 물리. 화면과 분리되어 있어 테스트가 직접 수백 경기를 돌릴 수 있다.
// 풋살처럼 한 팀 5명(골키퍼 1명 + 필드 4명), 오프사이드 없음. 0팀은 전반에 +x 골대를 공격하고 후반에는 진영을 바꾼다.
export const F = { L: 21, W: 12.5, GW: 3.9, GH: 3.3 },
  N = 5,
  SPOT = 7,
  BOX = [6.5, 7.4];
const { hypot: hyp, sin, cos, PI, abs, sign, min, max } = Math,
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/* 난이도. u: 첫 상대와 마지막 상대의 힘(0 약함, 1 아주 강함), easy: 크게 이기거나 질 때 상대가 맞춰 주는 정도, time: 문제 시간 배수 */
export const HARD = [
  { ko: '보통', en: 'Normal', u: [0.48, 0.8], easy: 1.2, push: 0.08, time: 1.6 },
  { ko: '어려움', en: 'Hard', u: [0.74, 0.95], easy: 0.8, push: 0.15, time: 1 },
  { ko: '최강', en: 'Extreme', u: [0.92, 1.15], easy: 0, push: 0.15, time: 0.72 },
];
export const strength = (lv, h = 1) => {
  const [a, b] = HARD[h].u;
  return a + ((b - a) * (lv - 1)) / 5;
};
export const skillOf = (u) => {
  const m = (a, b) => a + (b - a) * u;
  return {
    u,
    sp: min(1.02, m(0.74, 0.95)),
    shoot: min(1, m(0.3, 0.9)),
    tackle: m(0.2, 0.68),
    know: min(0.94, m(0.42, 0.9)),
    think: max(0.18, m(1, 0.3)),
    clean: min(0.97, m(0.85, 0.96)),
    gap: max(14, m(38, 21)),
    trick: min(0.85, max(0, m(-0.05, 0.75))),
    press: u > 0.5,
    react: m(0.04, -0.06),
    dive: m(1, 1.35),
    sway: max(0.5, m(2.2, 1)),
  };
};
const MATE = { u: 0.6, shoot: 0, tackle: 0.5, think: 0.3, clean: 0.97, react: 0, dive: 1.1, trick: 0, sway: 1.6 };
export const CHAOS = {
  ice: { t: 'The pitch is frozen! Players slide, so turn early.', k: '바닥이 얼어 미끄러져요. 일찍 방향을 바꾸세요.' },
  gold: { t: 'Golden goal! The next goal is worth two points.', k: '다음 골은 2점이에요.' },
  moon: { t: 'Moon gravity! The ball floats, so shots stay high.', k: '공이 둥실 떠다녀요.' },
  giant: { t: 'Giant ball! It is slower but much harder to save.', k: '공이 커져서 느리지만 막기 어려워요.' },
  wind: { t: 'Strong wind! The ball drifts to one side.', k: '공이 화면 위쪽으로 밀려요.' },
  sleepy: { t: 'The goalkeepers are sleepy. They react late.', k: '골키퍼가 늦게 움직여요.' },
  rush: { t: 'Rush hour! Everyone runs faster than usual.', k: '모두 평소보다 빨리 달려요.' },
  bighead: { t: 'Big heads! They change nothing, but they look great.', k: '머리만 커져요. 경기에는 영향이 없어요.' },
};
/* 포메이션: 필드 선수 네 명의 [시작 x, 맡은 줄 z, 공격할 때 공보다 얼마나 앞에 서는가] */
export const FORM = {
  diamond: {
    n: '1-2-1',
    ko: '균형',
    s: [
      [-11.5, 0, -7],
      [-6, -6.8, 3],
      [-6, 6.8, 3],
      [-2.4, 0, 8],
    ],
  },
  box: {
    n: '2-2',
    ko: '수비가 단단함',
    s: [
      [-11, -4.4, -6.5],
      [-11, 4.4, -6.5],
      [-3.2, -5.2, 6],
      [-3.2, 5.2, 6],
    ],
  },
  attack: {
    n: '1-1-2',
    ko: '공격적',
    s: [
      [-12, 0, -7],
      [-6.5, 0, -1],
      [-2.6, -5.8, 7.5],
      [-2.6, 5.8, 7.5],
    ],
  },
};
const AB = { sp: 3, sh: 3, ps: 3, df: 3 };
/* len: 한 반의 길이(초), 0 이면 시계 없이 goals 골을 먼저 넣는 쪽이 이긴다 */
export function newMatch({
  goals = 99,
  len = 0,
  level = ['human', 'human'],
  form = ['diamond', 'diamond'],
  ab = [[], []],
  seed = 1,
  ev = null,
  hard = 1,
} = {}) {
  const S = {
    goals,
    len,
    hard,
    skills: true,
    fire: [0, 0],
    hot: [0, 0],
    run: [0, 0],
    reb: 0,
    rebT: 0,
    L: level.map((l) => (l === 'human' ? MATE : skillOf(strength(+l.slice(1), hard)))),
    half: 1,
    flip: 1,
    level,
    form,
    score: [0, 0],
    phase: 'kick',
    t: 0,
    clock: 0,
    ev,
    events: [],
    ctrl: [4, 4],
    hold: [0, 0],
    P: [],
    ball: null,
    ask: null,
    sp: null,
    seed,
    goalLog: [],
    foul: [0, 0],
    stat: {
      shots: [0, 0],
      on: [0, 0],
      saves: [0, 0],
      tackles: [0, 0],
      passes: [0, 0],
      corner: [0, 0],
      fouls: [0, 0],
      yellow: [0, 0],
      throws: [0, 0],
      poss: [0, 0],
    },
  };
  for (const t of [0, 1])
    for (let i = 0; i < N; i++)
      S.P.push({
        t,
        i,
        k: t * N + i,
        x: 0,
        z: 0,
        vx: 0,
        vz: 0,
        face: 0,
        cool: 0,
        stun: 0,
        lunge: 0,
        slide: 0,
        sk: 0,
        dash: 0,
        no: 0,
        think: 0,
        act: null,
        hold: 0,
        boost: 0,
        safe: 0,
        fix: 0,
        sta: 1,
        yel: 0,
        off: 0,
        ab: { ...AB, ...(ab[t]?.[i] || {}) },
        n: { goal: 0, assist: 0, save: 0, tackle: 0, shot: 0, skill: 0 },
      });
  S.T = 0;
  S.next = [5, 5];
  S.first = seed & 1;
  kickoff(S, S.first);
  return S;
}
const rnd = (S) => {
  S.seed = (S.seed * 1664525 + 1013904223) >>> 0;
  return S.seed / 4294967296;
};
export const dir = (S, t) => (t ? -1 : 1) * S.flip;
const emit = (S, e) => S.events.push(e),
  slot = (S, p) => (p.i ? FORM[S.form[p.t]].s[p.i - 1] : [-19.2, 0, 0]),
  grav = (S) => (S.ev === 'moon' ? 9 : 24);
export const minute = (S) =>
  S.len ? Math.floor((S.half - 1) * 45 + min(45, (S.clock / S.len) * 45)) : Math.floor(S.clock / 6) + 1;
const clean = (S) => {
  for (const p of S.P) {
    p.vx = p.vz = 0;
    p.cool = p.stun = p.lunge = p.slide = p.sk = p.dash = p.hold = p.boost = p.safe = p.fix = 0;
    p.no = 0.3;
    p.act = null;
    p.dive = null;
  }
  const b = S.ball;
  Object.assign(b, { vx: 0, vy: 0, vz: 0, shot: null, to: null, cross: false, free: 0, y: 0.35, curve: 0, owner: null });
  S.loft = null;
  S.sp = null;
  S.t = 0;
  S.reb = 0;
  S.run = [0, 0];
  S.hold = [0, 0];
};
const give = (S, p) => {
  const b = S.ball;
  b.owner = p.k;
  b.last = p.t;
  b.x = p.x;
  b.z = p.z;
  if (p.i) S.ctrl[p.t] = p.i;
};
export function kickoff(S, t) {
  S.ball ??= {};
  clean(S);
  for (const p of S.P) {
    const [hx, hz] = slot(S, p),
      s = dir(S, p.t);
    p.x = hx * s;
    p.z = hz;
    p.face = (s * PI) / 2;
    p.sta = 1;
  }
  const A = S.P.filter((p) => p.t === t && p.i && !p.off),
    q = A[A.length - 1],
    m = A[A.length - 2];
  q.x = -0.9 * dir(S, t);
  q.z = 0;
  if (m) {
    m.x = -3.4 * dir(S, t);
    m.z = m.z || 3;
  }
  give(S, q);
  S.ctrl = [S.ctrl[0] || 4, S.ctrl[1] || 4];
  S.ctrl[t] = q.i;
  S.phase = 'kick';
  S.fresh = true;
  S.kick = t;
  S.pass = null;
  emit(S, { e: 'kickoff', t });
}
export function secondHalf(S) {
  S.half = 2;
  S.clock = 0;
  S.flip = -S.flip;
  S.foul = [0, 0];
  for (const p of S.P) p.off = 0;
  kickoff(S, 1 - S.first);
}
const owner = (S) => (S.ball.owner == null ? null : S.P[S.ball.owner]);
const topSpeed = (S, p) => {
  const l = S.level[p.t],
    b = l === 'human' ? 1 : S.L[p.t].sp;
  return (
    8.8 *
    (p.human ? 1 : b * (l === 'human' ? 0.92 : 1)) *
    (S.hot[p.t] > 0 ? 1.13 : 1) *
    (1 + (p.ab.sp - 3) * 0.03) *
    (S.ev === 'rush' ? 1.3 : 1) *
    (S.ball.owner === p.k ? 0.9 : 1) *
    (p.run ? 1.27 : 1)
  );
};
const release = (S, p, vx, vy, vz) => {
  const b = S.ball;
  b.owner = null;
  b.last = p.t;
  b.from = p.k;
  b.vx = vx;
  b.vy = vy;
  b.vz = vz;
  b.free = 0;
  b.curve = 0;
  b.cross = false;
  p.no = 0.4;
  p.hold = p.fix = p.safe = 0;
  S.sp = null;
};
/* 불꽃 게이지: 태클, 개인기, 패스, 정답으로 쌓이고 가득 차면 8초 동안 온 팀이 빨라지고 보통 슛도 불꽃 슛이 된다 */
export const heat = (S, t, v) => {
  if (S.hot[t] > 0 || !S.skills) return;
  S.fire[t] = clamp(S.fire[t] + v * (S.level[t] === 'human' ? 1 : 0.35 + S.L[t].u * 0.5) * (S.late ? 1.5 : 1), 0, 1);
  if (S.fire[t] >= 1) {
    S.fire[t] = 0;
    S.hot[t] = 8;
    for (const p of S.P) if (p.t === t) p.sta = 1;
    emit(S, { e: 'fever', t });
  }
};
/* 개인기: 짧게 치고 나가며 앞을 막은 수비를 벗겨 낸다 */
const trick = (S, p, ix = 0, iz = 0) => {
  if (p.sk || p.fix || p.sta < 0.3 || !p.i) return false;
  const s = dir(S, p.t);
  let o = null,
    od = 3.4;
  for (const q of S.P)
    if (q.t !== p.t && q.i && !q.off) {
      const d = hyp(q.x - p.x, q.z - p.z);
      if (d < od) ((od = d), (o = q));
    }
  let x = ix,
    z = iz;
  if (hyp(x, z) < 0.35) {
    x = s * 0.7;
    z = o ? -sign(o.z - p.z || 1) : -sign(p.z || 1);
  }
  if (abs(p.z + z * 3) > F.W - 0.6) z = -z;
  const l = hyp(x, z);
  p.dx = x / l;
  p.dz = z / l;
  p.sta -= 0.42;
  p.sk = 1.4;
  p.safe = 0.55;
  p.dash = 0.27;
  p.act = { n: 'spin', t: 0, s: o && (o.z - p.z) * p.dx - (o.x - p.x) * p.dz > 0 ? -1 : 1 };
  let n = 0;
  for (const q of S.P)
    if (
      q.t !== p.t &&
      q.i &&
      !q.off &&
      !q.stun &&
      hyp(q.x - p.x, q.z - p.z) < (q.lunge > 0 ? 3 : 2.5) &&
      (q.lunge > 0 || rnd(S) < (p.human ? 0.7 : 0.55))
    ) {
      q.stun = 0.7;
      q.lunge = 0;
      q.cool = 1;
      q.act = { n: 'wrong', t: 0 };
      n++;
    }
  if (n) {
    p.boost = 1.1;
    p.n.skill++;
    heat(S, p.t, 0.1 * n);
  }
  emit(S, { e: 'skill', t: p.t, k: p.k, n });
  return true;
};
/* 슬라이딩: 멀리까지 닿지만 빗나가면 한동안 못 일어난다 */
const slide = (S, p) => {
  if (p.cool || p.slide) return;
  const o = owner(S),
    b = S.ball,
    q = o && o.t !== p.t ? o : b;
  if (hyp(q.x - p.x, q.z - p.z) < 7) p.face = Math.atan2(q.x + (q.vx || 0) * 0.18 - p.x, q.z + (q.vz || 0) * 0.18 - p.z);
  p.lunge = p.slide = 0.44;
  p.cool = 1.6;
  p.act = { n: 'slide', t: 0 };
  emit(S, { e: 'slide', t: p.t, k: p.k });
};
/* 리바운드: 튕겨 나온 공은 문제 없이 바로 때린다 */
const quick = (S, p, iz) => {
  const g = S.P[(1 - p.t) * N];
  S.ask = { t: p.t, k: p.k, how: 'reb', aim: abs(iz) > 0.3 ? sign(iz) : g.z > 0 ? -1 : 1 };
  S.reb = 0;
  emit(S, { e: 'rebound', t: p.t, k: p.k });
  resolveAsk(S, 'good');
};
const inBox = (S, t, x, z, e = 0) => x * dir(S, t) > F.L - BOX[0] - e && abs(z) < BOX[1] + e;
/* 패스. cross 면 골문 앞 동료의 머리로 띄운다 */
function pass(S, p, ix, iz, cross) {
  const s = dir(S, p.t);
  let best = null,
    bs = -99;
  for (const q of S.P)
    if (q.t === p.t && q !== p && q.i && !q.off && !q.stun) {
      const dx = q.x - p.x,
        dz = q.z - p.z,
        d = hyp(dx, dz) || 1,
        l = hyp(ix, iz),
        fx = l > 0.2 ? ix / l : sin(p.face),
        fz = l > 0.2 ? iz / l : cos(p.face);
      let open = 9;
      for (const o of S.P)
        if (o.t !== p.t && !o.off) {
          const u = clamp(((o.x - p.x) * dx + (o.z - p.z) * dz) / (d * d), 0, 1);
          open = min(open, hyp(p.x + dx * u - o.x, p.z + dz * u - o.z));
        }
      const sc = cross
        ? (inBox(S, p.t, q.x, q.z, 1) ? 6 : 0) + q.x * s * 0.1 - abs(q.z) * 0.05
        : ((dx * fx + dz * fz) / d) * 2.4 + min(open, 3) * 0.5 - abs(d - 9) * 0.05 + (p.i ? 0 : 0.08 * dx * s);
      if (sc > bs) ((bs = sc), (best = q));
    }
  if (!best) return;
  const d = hyp(best.x - p.x, best.z - p.z),
    wing = p.i && abs(p.z) > 6.2 && p.x * s > 7 && inBox(S, p.t, best.x, best.z, 0.5);
  S.stat.passes[p.t]++;
  const b = S.ball,
    thr = S.sp?.type === 'throw' || !p.i;
  p.act = { n: thr ? 'throw' : 'pass', t: 0 };
  if (cross || wing) {
    const T = clamp(0.55 + d * 0.035, 0.75, 1.25),
      tx = best.x + best.vx * T * 0.5,
      tz = best.z + best.vz * T * 0.5,
      y0 = S.sp?.type === 'throw' ? 2.2 : 0.35;
    p.face = Math.atan2(tx - p.x, tz - p.z);
    b.y = y0;
    release(S, p, (tx - b.x) / T, (2.05 - y0) / T + 0.5 * grav(S) * T, (tz - b.z) / T);
    b.cross = true;
    emit(S, { e: 'cross', t: p.t, k: p.k, to: best.k });
  } else {
    const v = clamp(11.5 + d * 0.85, 14.5, 29) * (1 + (p.ab.ps - 3) * 0.02),
      T = d / v,
      tx = best.x + best.vx * T * 0.85,
      tz = best.z + best.vz * T * 0.85,
      a = Math.atan2(tx - p.x, tz - p.z);
    p.face = a;
    if (thr) b.y = 2;
    release(S, p, sin(a) * v, d > 13 ? 3.4 : thr ? 1.5 : 1, cos(a) * v);
    emit(S, { e: 'pass', t: p.t, k: p.k, to: best.k });
  }
  b.to = best.k;
  if (best.i) S.ctrl[p.t] = best.i;
  S.pass = { from: p.k, to: best.k };
}
/* 슛을 누르면 경기가 멈추고 문제가 나온다 */
function wantShot(S, p, iz, how = 'shot') {
  const g = S.P[(1 - p.t) * N];
  S.ask = { t: p.t, k: p.k, how, aim: abs(iz) > 0.3 ? sign(iz) : g.z > p.z * 0.3 ? -1 : 1 };
  S.phase = 'ask';
  emit(S, { e: 'ask', t: p.t, how });
}
/* kind: ace(오버헤드) super(불꽃) good(보통) weak(오답) stolen(역습). o: 직접 고른 방향과 결과 {z,y,gz,gy,res:'goal'|'save'} */
export function resolveAsk(S, kind, o = {}) {
  const { t, k, aim, how } = S.ask,
    p = S.P[k],
    g = S.P[(1 - t) * N],
    s = dir(S, t),
    gx = F.L * s,
    b = S.ball;
  S.ask = null;
  S.phase = 'play';
  S.t = 1;
  if (kind === 'stolen') {
    release(S, p, 0, 0, 0);
    p.stun = 1.3;
    p.act = { n: 'hit', t: 0 };
    let q = null,
      bd = 1e9;
    for (const o of S.P)
      if (o.t !== t && o.i && !o.off) {
        const d = hyp(o.x - p.x, o.z - p.z);
        if (d < bd) ((bd = d), (q = o));
      }
    b.owner = q.k;
    b.last = q.t;
    S.ctrl[q.t] = q.i;
    q.boost = 2.2;
    S.pass = null;
    emit(S, { e: 'stolen', t: q.t, k: q.k });
    return;
  }
  S.stat.shots[t]++;
  p.n.shot++;
  if (kind === 'good' && S.hot[t] > 0) kind = 'super';
  const set = how === 'fk' || how === 'pen',
    head = how === 'head' && kind !== 'ace',
    slow = S.ev === 'giant' ? 0.8 : 1,
    pw = 1 + (p.ab.sh - 3) * 0.025;
  const v = { ace: 29, super: 31, good: 23.5, weak: 13 }[kind] * slow * pw * (head ? 0.82 : 1),
    z =
      o.z ??
      (kind === 'weak'
        ? g.z + (rnd(S) - 0.5)
        : aim * (kind === 'ace' ? 3.3 : kind === 'super' ? 3.25 : 2.75) * (0.86 + rnd(S) * 0.16)),
    y =
      o.y ??
      (kind === 'weak' ? 0.8 : kind === 'ace' ? 2.3 + rnd(S) * 0.45 : kind === 'super' ? 2.1 + rnd(S) * 0.6 : 0.7 + rnd(S) * 1.5);
  if (kind === 'ace') {
    b.x = clamp(p.x, -F.L + 1, F.L - 1);
    b.z = p.z;
    b.y = 2.9;
  } else if (head) {
    b.x = p.x;
    b.z = p.z;
    b.y = 2.25;
  }
  const tx = kind === 'weak' && o.z == null ? g.x : gx,
    dx = abs(tx - b.x) < 1 ? s : tx - b.x,
    dz = z - b.z,
    T = max(0.16, hyp(dx, dz) / v),
    G = grav(S),
    cv = how === 'fk' && kind !== 'weak' ? -sign(z || 1) * 9 : 0;
  p.face = Math.atan2(dx, dz);
  const V = [dx / T, (y - b.y) / T + 0.5 * G * T, dz / T - 0.5 * cv * T];
  p.act = { n: kind === 'ace' ? 'over' : head ? 'head' : kind === 'super' ? 'super' : 'kick', t: 0 };
  release(S, p, ...V);
  b.curve = cv;
  if (kind === 'ace') {
    p.face += PI;
    S.loft = { t: 0, T: 0.5, x: b.x, z: b.z, v: V };
    b.y = 0.35;
    b.vx = b.vy = b.vz = 0;
    p.vx = p.vz = 0;
  }
  b.shot = { kind, t, z, y, T, k, res: o.res || null, how };
  const a = S.pass && S.pass.to === k && S.pass.from !== k && !set ? S.pass.from : null;
  b.assist = a;
  // 골키퍼의 판단: 반응 시간과 몸을 날리는 거리가 정해져 있어서 가까이서 찰수록 유리하다
  const react = o.res
    ? 0.05
    : (kind === 'ace' ? 0.6 : how === 'far' ? 0.12 : 0.2) + (S.ev === 'sleepy' ? 0.25 : 0) + rnd(S) * 0.16 + S.L[1 - t].react;
  g.dive = {
    z: o.gz ?? z + (rnd(S) - 0.5) * (kind === 'ace' ? 2.6 : kind === 'super' ? 1.1 : 0.7),
    y: o.gy ?? y,
    react,
    T,
    fast: !!o.res,
  };
  emit(S, { e: 'shot', t, kind, k, how });
}
/* 한 걸음 */
export function step(S, dt, I = [{}, {}]) {
  S.t += dt;
  const b = S.ball;
  if (S.phase === 'ask' || S.phase === 'end' || S.phase === 'half') return;
  if (S.phase === 'goal') {
    fly(S, dt);
    for (const p of S.P) if (p.act && (p.act.t += dt) > 1) p.act = null;
    if (S.t > (S.goalWait || 4.2) && !S.wait) {
      if (S.score.some((s) => s >= S.goals)) {
        S.phase = 'end';
        emit(S, { e: 'end' });
      } else kickoff(S, 1 - S.scorer);
    }
    return;
  }
  if (S.phase === 'kick') {
    if (S.t < (S.pre || 0.9)) return;
    S.pre = 0;
    S.phase = 'play';
    if (S.sp?.type === 'pen') return wantShot(S, S.P[S.sp.k], 0, 'pen');
  }
  if (S.loft) {
    const l = S.loft;
    l.t += dt;
    const u = min(1, l.t / l.T);
    b.x = l.x;
    b.z = l.z;
    b.y = 0.35 + 2.55 * sin(u * PI * 0.5);
    for (const p of S.P) if (p.act && (p.act.t += dt) > 1.1) p.act = null;
    if (u >= 1) {
      [b.vx, b.vy, b.vz] = l.v;
      b.y = 2.9;
      S.loft = null;
      emit(S, { e: 'volley', t: b.last });
    }
    return;
  }
  S.clock += dt;
  S.T += dt;
  S.reb = max(0, S.reb - dt);
  for (const t of [0, 1]) {
    S.hot[t] = max(0, S.hot[t] - dt);
    S.run[t] = max(0, S.run[t] - dt);
    S.fire[t] = max(0, S.fire[t] - dt * 0.008);
  }
  // 상대는 지고 있으면 더 거세게, 크게 이기고 있으면 조금 느슨하게 뛴다. 막판에는 모두 몰아친다
  S.late = S.len > 0 && S.half === 2 && S.clock > S.len * 0.7;
  if ((S.lt = (S.lt || 0) - dt) <= 0) {
    S.lt = 1;
    for (const t of [0, 1])
      if (S.level[t] !== 'human') {
        const d = S.score[t] - S.score[1 - t],
          e = HARD[S.hard].easy,
          w = HARD[S.hard].push;
        S.L[t] = skillOf(
          strength(+S.level[t].slice(1), S.hard) +
            (d < 0 ? min(w * 3, -d * w) + (S.late ? 0.08 : 0) : d > 1 ? -min(0.34, (d - 1) * 0.15) * e : 0),
        );
      }
  }
  const o = owner(S);
  if (o && S.had !== o.t) {
    if (S.had != null && o.i) S.run[o.t] = 2.4;
    S.had = o.t;
  }
  S.stat.poss[b.last] += dt;
  if (S.len && S.clock >= S.len && !b.shot) {
    const s = dir(S, b.last),
      hot = ((o || b.to != null) && b.x * s > F.L - 13) || S.sp;
    if (!hot || S.clock > S.len * 1.12 + 5) {
      S.phase = S.half === 1 ? 'half' : 'end';
      S.t = 0;
      emit(S, { e: S.phase });
      return;
    }
  }
  for (const t of [0, 1]) {
    const hum = S.level[t] === 'human';
    if (o && o.t === t && o.i) S.ctrl[t] = o.i;
    else if (!(b.to != null && S.P[b.to].t === t && S.P[b.to].i && b.owner == null)) {
      let c = S.P[t * N + S.ctrl[t]],
        cd = c.stun || c.off ? 1e9 : hyp(c.x - b.x, c.z - b.z);
      for (const p of S.P)
        if (p.t === t && p.i && p !== c && !p.stun && !p.off) {
          const d = hyp(p.x - b.x, p.z - b.z);
          if (d < cd - (cd < 1e8 && S.hold[t] > 0 ? 99 : 2.6)) {
            S.ctrl[t] = p.i;
            c = p;
            cd = d;
          }
        }
    }
    S.hold[t] = max(0, S.hold[t] - dt);
    for (const p of S.P) if (p.t === t) p.human = hum && p.i === S.ctrl[t];
  }
  if (S.sp) {
    const k = S.P[S.sp.k];
    for (const p of S.P)
      if (p.t !== k.t && p.i && !p.off) {
        const dx = p.x - k.x,
          dz = p.z - k.z,
          d = hyp(dx, dz) || 1;
        if (d < 3.4) {
          p.x += (dx / d) * dt * 7;
          p.z += (dz / d) * dt * 7;
        }
      }
  }
  for (const p of S.P) {
    for (const c of ['cool', 'no', 'stun', 'boost', 'safe', 'sk']) p[c] = max(0, p[c] - dt);
    if (p.act && (p.act.t += dt) > 1) p.act = null;
    if (p.off) {
      p.off = max(0, p.off - dt);
      p.vx = p.vz = 0;
      if (!p.off) {
        p.z = sign(p.z) * (F.W - 1);
        emit(S, { e: 'back', t: p.t, k: p.k });
      }
      continue;
    }
    let wx = 0,
      wz = 0;
    const has = b.owner === p.k,
      inp = I[p.t] || {};
    p.run = p.want = false;
    if (p.slide > 0 && (p.slide -= dt) <= 0 && !(p.slide = 0) && b.owner !== p.k) p.stun = max(p.stun, 0.5);
    if (p.stun) {
    } else if (!p.i) [wx, wz] = keeper(S, p, dt);
    else if (p.fix > 0) {
      p.fix -= dt;
      const h = p.human,
        ix = h ? inp.x || 0 : 0,
        iz = h ? inp.z || 0 : 0,
        ty = S.sp?.type;
      if (hyp(ix, iz) > 0.3) p.face = Math.atan2(ix, iz);
      if ((has && h && (inp.a || inp.b)) || p.fix <= 0) {
        p.fix = 0;
        const r = S.sp?.shoot && (inp.a || (!h && rnd(S) < 0.85));
        if (r) return wantShot(S, p, iz, 'fk');
        if (ty === 'corner' && (inp.a || !h || !inp.b)) pass(S, p, 0, 0, true);
        else pass(S, p, ix || (h ? 0 : dir(S, p.t) * 0.6), iz || (h ? 0 : -sign(p.z)));
      }
      p.vx = p.vz = 0;
      continue;
    } else if (p.human) {
      const l = hyp(inp.x || 0, inp.z || 0),
        m = l > 1 ? 1 / l : 1;
      wx = (inp.x || 0) * m;
      wz = (inp.z || 0) * m;
      if (inp.c && l > 0.3 && p.sta > 0) {
        p.run = true;
        if (!S.hot[p.t]) p.sta -= dt / 2.8;
        if (p.sta <= 0) p.sta = -0.25;
      }
      if (inp.e) {
        if (has) trick(S, p, inp.x || 0, inp.z || 0);
        else slide(S, p);
      }
      if (inp.a) {
        if (has) return wantShot(S, p, inp.z || 0);
        if (S.reb && S.rebT === p.t && !o && hyp(b.x - p.x, b.z - p.z) < 2.7 && F.L - p.x * dir(S, p.t) < 16)
          return quick(S, p, inp.z || 0);
        if (!p.cool && !p.slide) lunge(S, p);
      }
      if (inp.b) {
        if (has) pass(S, p, inp.x || 0, inp.z || 0);
        else {
          let c = null,
            cd = 1e9;
          for (const q of S.P)
            if (q.t === p.t && q.i && q !== p && !q.off) {
              const d = hyp(q.x - b.x, q.z - b.z);
              if (d < cd) ((cd = d), (c = q));
            }
          if (c) {
            S.ctrl[p.t] = c.i;
            S.hold[p.t] = 1.2;
          }
        }
      }
    } else {
      const r = brain(S, p, dt);
      if (!r) return;
      [wx, wz] = r;
      if (p.want && p.sta > (p.running ? 0 : 0.3) && hyp(wx, wz) > 0.5) {
        p.run = p.running = true;
        p.sta -= dt / 2.8;
      } else p.running = false;
    }
    if (!p.run) p.sta = min(1, p.sta + dt / 5);
    const sp = topSpeed(S, p) * (p.boost ? 1.25 : 1);
    let tx = wx * sp,
      tz = wz * sp;
    if (p.dash > 0) {
      p.dash -= dt;
      tx = p.dx * 14.5;
      tz = p.dz * 14.5;
    }
    if (p.lunge > 0) {
      p.lunge -= dt;
      const lv = p.slide > 0 ? 15.5 : 14;
      tx = sin(p.face) * lv;
      tz = cos(p.face) * lv;
      const q = owner(S);
      if (q && q.t !== p.t && q.i && q.dash > 0 && !p.stun && hyp(q.x - p.x, q.z - p.z) < 2) {
        p.lunge = p.slide = 0;
        p.stun = 0.8;
        p.act = { n: 'wrong', t: 0 };
        q.n.skill++;
        heat(S, q.t, 0.1);
        emit(S, { e: 'fooled', t: p.t, k: p.k, by: q.k });
        continue;
      }
      if (
        q &&
        q.t !== p.t &&
        q.i &&
        !q.safe &&
        !q.fix &&
        hyp(q.x - p.x, q.z - p.z) < (p.slide > 0 ? 1.95 : 1.75) + (p.ab.df - 3) * 0.06
      ) {
        const sl = p.slide > 0;
        p.lunge = p.slide = 0;
        // 뒤에서 들어간 태클은 공을 못 뺏고 파울이 되기 쉽다
        const behind =
          sin(p.face) * sin(q.face) + cos(p.face) * cos(q.face) > 0.6 &&
          (q.x - p.x) * sin(q.face) + (q.z - p.z) * cos(q.face) > 0.55;
        if (behind) {
          if (rnd(S) < (inBox(S, q.t, q.x, q.z) ? 0.25 : 0.42) * (sl ? 1.45 : 1)) return foul(S, p, q);
          p.vx *= 0.2;
          p.vz *= 0.2;
          p.stun = 0.35;
          emit(S, { e: 'slip', t: p.t, k: p.k });
          continue;
        }
        q.stun = 0.75;
        q.act = { n: 'hit', t: 0 };
        q.no = 0.8;
        b.owner = p.k;
        b.last = p.t;
        b.shot = null;
        S.pass = null;
        S.stat.tackles[p.t]++;
        p.n.tackle++;
        S.fire[q.t] = max(0, S.fire[q.t] - 0.05);
        heat(S, p.t, sl ? 0.12 : 0.08);
        emit(S, { e: 'tackle', t: p.t, k: p.k, sl });
      }
    }
    const k = 1 - Math.exp(-dt * (S.ev === 'ice' && p.i ? 1.9 : p.lunge > 0 || p.dash > 0 ? 30 : 11));
    p.vx += (tx - p.vx) * k;
    p.vz += (tz - p.vz) * k;
    p.x = clamp(p.x + p.vx * dt, -F.L + 0.4, F.L - 0.4);
    p.z = clamp(p.z + p.vz * dt, -F.W + 0.4, F.W - 0.4);
    if (hyp(wx, wz) > 0.15 && !(p.lunge > 0) && !(p.dash > 0)) {
      let d = Math.atan2(wx, wz) - p.face;
      d = Math.atan2(sin(d), cos(d));
      p.face += d * (1 - Math.exp(-dt * 14));
    }
  }
  for (let i = 0; i < N * 2; i++)
    for (let j = i + 1; j < N * 2; j++) {
      const p = S.P[i],
        q = S.P[j];
      if (p.off || q.off) continue;
      const dx = q.x - p.x,
        dz = q.z - p.z,
        d = hyp(dx, dz) || 0.01;
      if (d < 1.05) {
        const m = (1.05 - d) / 2 / d;
        if (!p.fix) {
          p.x -= dx * m;
          p.z -= dz * m;
        }
        if (!q.fix) {
          q.x += dx * m;
          q.z += dz * m;
        }
      }
    }
  const h = owner(S);
  if (h) {
    const tr = h.act?.n === 'spin' && h.act.t < 0.42 ? ((h.act.s * h.act.t) / 0.42) * 2 * PI : 0,
      s = sin(h.face + tr),
      c = cos(h.face + tr),
      th = S.sp?.type === 'throw';
    b.x = clamp(h.x + s * (th ? 0.2 : 0.95), -F.L + 0.35, F.L - 0.35);
    b.z = th ? h.z : clamp(h.z + c * 0.95, -F.W + 0.35, F.W - 0.35);
    b.y = th ? 2.5 : h.i ? 0.35 : 1.3;
    b.vx = h.vx;
    b.vz = h.vz;
    b.vy = 0;
    b.to = null;
    return;
  }
  fly(S, dt);
  if (S.phase !== 'play') return;
  b.free += dt;
  if (b.free > 7) {
    b.vx *= 0.5;
    b.shot = null;
    b.free = 3;
    let q = null,
      d = 1e9;
    for (const p of S.P) if (p.i && !p.off && hyp(p.x - b.x, p.z - b.z) < d) ((d = hyp(p.x - b.x, p.z - b.z)), (q = p));
    b.owner = q.k;
    b.last = q.t;
    return;
  }
  // 결과가 정해진 슛은 골키퍼 앞에서 판정한다
  if (b.shot?.res === 'save') {
    const g = S.P[(1 - b.shot.t) * N];
    if (abs(b.x - g.x) < 0.9 || b.x * sign(g.x) > abs(g.x)) {
      g.z = clamp(b.z, -F.GW + 0.3, F.GW - 0.3);
      return saved(S, g);
    }
  }
  for (const p of S.P) {
    if (p.no || p.stun || p.off || (b.shot && p.i && b.free < 1.6) || b.shot?.res === 'goal') continue;
    const cx = b.cross && b.to === p.k,
      d = hyp(p.x - b.x, p.z - b.z),
      r = (p.i ? (cx ? 1.5 : 1.15) : p.dive && !p.dive.react ? 1.5 : 1.25) * (S.ev === 'giant' && b.shot ? 0.72 : 1);
    if (d < r && b.y < (p.i ? (cx ? 2.7 : 1.9) : b.shot?.kind === 'ace' ? 2.45 : 3) && (!cx || b.vy < 0)) {
      const s = b.shot;
      if (s && !p.i && p.t !== s.t) return saved(S, p);
      const same = S.pass && S.P[S.pass.from].t === p.t;
      if (!same || p.k === S.pass.from) S.pass = null;
      else {
        S.pass.to = p.k;
        if (p.i) heat(S, p.t, 0.025);
      }
      b.owner = p.k;
      b.last = p.t;
      b.shot = null;
      b.to = null;
      b.curve = 0;
      const c = b.cross;
      b.cross = false;
      p.hold = 0;
      p.think = 0.25;
      if (!p.i) emit(S, { e: 'catch', t: p.t, k: p.k });
      // 띄운 공을 골문 앞에서 받으면 헤딩 기회
      else if (c && same && F.L - p.x * dir(S, p.t) < 8.5 && abs(p.z) < 7) {
        if (S.level[p.t] === 'human' || rnd(S) < S.L[p.t].shoot * (S.T > S.next[p.t] ? 1 : 0.25))
          return wantShot(S, p, 0, 'head');
      }
      return;
    }
  }
}
function saved(S, p) {
  const b = S.ball,
    s = b.shot,
    d = dir(S, s.t),
    loose = () => {
      S.reb = 2.4;
      S.rebT = s.t;
      let q = null,
        m = 1e9;
      for (const o of S.P)
        if (o.t === s.t && o.i && !o.off) {
          const e = hyp(o.x - b.x, o.z - b.z);
          if (e < m) ((m = e), (q = o));
        }
      const T = 0.75;
      if (q) {
        b.vx = clamp((q.x - b.x) / T, -9, 9) + (rnd(S) - 0.5) * 4;
        b.vz = clamp((q.z - b.z) / T, -9, 9) + (rnd(S) - 0.5) * 5;
        if (b.vx * d > -3) b.vx = -d * 4;
      }
    };
  heat(S, p.t, 0.12);
  S.stat.saves[p.t]++;
  S.stat.on[s.t]++;
  p.n.save++;
  emit(S, { e: 'save', t: p.t, k: p.k, kind: s.kind, z: b.z });
  p.dive = null;
  b.shot = null;
  b.curve = 0;
  S.pass = null;
  const pen = s.how === 'pen';
  if (s.kind !== 'weak' && !pen && rnd(S) < 0.3) {
    const q = sign(b.z || rnd(S) - 0.5);
    b.vx = d * 2.6;
    b.vz = q * 9;
    b.vy = 7;
    b.last = p.t;
    p.no = 1.2;
    b.free = 0;
    return;
  }
  if (s.kind !== 'weak' && !pen && rnd(S) < 0.55) {
    b.vx = -d * (6 + rnd(S) * 4);
    b.vz = (rnd(S) - 0.5) * 13;
    b.vy = 4.5;
    b.last = p.t;
    p.no = 0.4;
    b.free = 0;
    loose();
    return;
  }
  b.owner = p.k;
  b.last = p.t;
  b.to = null;
  b.cross = false;
  p.hold = 0;
  p.think = 0.25;
  emit(S, { e: 'catch', t: p.t, k: p.k });
}
function lunge(S, p) {
  const o = owner(S),
    b = S.ball,
    tx = o && o.t !== p.t ? o : b;
  if (hyp(tx.x - p.x, tx.z - p.z) < 4.5) p.face = Math.atan2(tx.x - p.x, tx.z - p.z);
  p.lunge = 0.24;
  p.cool = p.human ? 0.95 : 1.7;
  p.act = { n: 'tackle', t: 0 };
}
function fly(S, dt) {
  const b = S.ball,
    G = grav(S);
  b.vy -= G * dt;
  if (S.ev === 'wind' && b.y > 0.4) b.vz -= 4 * dt;
  if (b.curve && b.shot) b.vz += b.curve * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;
  const r = 0.35;
  if (b.y < r) {
    b.y = r;
    b.vy = b.vy < -2 ? -b.vy * 0.55 : 0;
    const f = Math.exp(-dt * 1.1);
    b.vx *= f;
    b.vz *= f;
  }
  if (S.phase === 'goal') {
    const s = sign(b.x);
    if (abs(b.x) > F.L + 2.2) {
      b.x = s * (F.L + 2.2);
      b.vx *= -0.15;
      b.vz *= 0.4;
    }
    if (abs(b.z) > F.GW - r) {
      b.z = sign(b.z) * (F.GW - r);
      b.vz *= -0.2;
    }
    if (b.y > F.GH - r && b.vy > 0) {
      b.vy = 0;
    }
    if (abs(b.x) < F.L + r) b.x = s * (F.L + r);
    return;
  }
  if (
    abs(b.x) > F.L &&
    b.shot &&
    b.shot.res !== 'goal' &&
    ((abs(abs(b.z) - F.GW) < 0.36 && b.y < F.GH + 0.2) || (abs(b.y - F.GH) < 0.34 && abs(b.z) < F.GW))
  ) {
    const s = sign(b.x),
      t = b.shot.t;
    emit(S, { e: 'post', t, k: b.shot.k });
    b.shot = null;
    b.curve = 0;
    b.x = s * (F.L - 0.05);
    b.vx *= -0.62;
    b.vz = b.vz * 0.5 - sign(b.z) * 2;
    b.vy = abs(b.vy) * 0.3 + 2;
    b.free = 0;
    S.reb = 2.2;
    S.rebT = t;
    return;
  }
  if (abs(b.x) > F.L) {
    const t = b.x * S.flip > 0 ? 0 : 1;
    if (abs(b.z) < F.GW - 0.1 && b.y < F.GH - 0.1) {
      const pt = S.ev === 'gold' ? 2 : 1,
        own = b.last !== t && !b.shot,
        k = own ? b.from : (b.shot?.k ?? b.from),
        as = own ? null : b.shot ? (b.assist ?? null) : null;
      S.score[t] += pt;
      S.scorer = t;
      if (!own) {
        S.P[k].n.goal++;
        S.stat.on[t]++;
        if (as != null) S.P[as].n.assist++;
      }
      const g = { t, pt, own, k, as, kind: b.shot?.kind, how: b.shot?.how, min: minute(S) };
      S.goalLog.push(g);
      S.fire[1 - t] *= 0.6;
      heat(S, t, 0.12);
      S.phase = 'goal';
      S.t = 0;
      b.shot = null;
      emit(S, { e: 'goal', ...g });
    } else {
      const sh = b.shot;
      if (sh) emit(S, { e: 'wide', t: sh.t, k: sh.k });
      b.shot = null;
      if (b.last === t) goalKick(S, 1 - t);
      else corner(S, t, b.z < 0 ? -1 : 1);
    }
    return;
  }
  if (abs(b.z) > F.W + 0.3) throwIn(S, 1 - b.last, clamp(b.x, -F.L + 1.5, F.L - 1.5), sign(b.z));
}
function keeper(S, p, dt) {
  const b = S.ball,
    s = dir(S, p.t),
    gx = -F.L * s;
  if (b.owner === p.k) {
    p.hold += dt;
    if (p.hold > 0.95) {
      pass(S, p, s, 0);
      p.dive = null;
    }
    return [0, 0];
  }
  if (p.dive) {
    const d = p.dive;
    d.T -= dt;
    if (d.react > 0) {
      d.react = max(0, d.react - dt);
      return [0, 0];
    }
    if (d.T < -0.5 || !b.shot) {
      p.dive = null;
      return [0, 0];
    }
    const dz = d.z - p.z,
      m = (d.fast ? 15 : 8.2 * (1 + (p.ab.df - 3) * 0.04) * S.L[p.t].dive) * dt;
    p.z += clamp(dz, -m, m);
    p.vz = 0;
    p.vx = 0;
    return [0, 0];
  }
  let tx = gx + s * 1.7,
    tz = clamp(b.z * 0.32, -2.4, 2.4);
  if (b.owner == null && !b.shot && !b.cross && abs(b.x - gx) < 6 && abs(b.z) < 6) {
    tx = b.x;
    tz = b.z;
  }
  const dx = tx - p.x,
    dz = tz - p.z,
    d = hyp(dx, dz);
  p.face = Math.atan2(b.x - p.x, b.z - p.z);
  return d < 0.2 ? [0, 0] : [(dx / d) * min(1, d), (dz / d) * min(1, d)];
}
/* 사람이 조종하지 않는 선수의 판단. 슛 문제가 시작되면 null */
function brain(S, p, dt) {
  const b = S.ball,
    s = dir(S, p.t),
    o = owner(S),
    L = S.L[p.t],
    ai = S.level[p.t] !== 'human',
    mates = S.P.filter((q) => q.t === p.t && q.i && q !== p && !q.off),
    [hx, lane, lead] = slot(S, p);
  const go = (x, z, m = 1) => {
    const dx = x - p.x,
      dz = z - p.z,
      d = hyp(dx, dz);
    return d < 0.35 ? [0, 0] : [(dx / d) * min(1, d / 1.5) * m, (dz / d) * min(1, d / 1.5) * m];
  };
  if (o === p) {
    p.think -= dt;
    const gd = hyp(F.L * s - p.x, p.z);
    let near = 9,
      nz = 0;
    for (const q of S.P)
      if (q.t !== p.t && q.i && !q.off) {
        const d = hyp(q.x - p.x, q.z - p.z);
        if ((q.x - p.x) * s > -1 && d < near) ((near = d), (nz = q.z - p.z));
      }
    p.want = near > 2.6;
    if (ai && !S.calm && near < 2.3 && !p.sk && rnd(S) < L.trick * dt * 2.4) trick(S, p);
    if (ai && p.think <= 0) {
      p.think = L.think + rnd(S) * 0.3;
      const may = S.T > S.next[p.t];
      if (may && rnd(S) < (gd < 8 ? 0.8 : gd < 14 ? 0.36 : gd < 17 ? 0.1 * L.u : 0) * L.shoot) {
        S.next[p.t] = S.T + L.gap * (0.8 + rnd(S) * 0.5);
        wantShot(S, p, rnd(S) < 0.5 ? 1 : -1);
        return null;
      }
      if (!may && !S.calm && gd > 9 && gd < 15 && near > 2 && p.x * s > 5 && rnd(S) < 0.1 + 0.12 * L.u) {
        S.ask = { t: p.t, k: p.k, how: 'far', aim: rnd(S) < 0.5 ? 1 : -1 };
        resolveAsk(S, 'good');
        return null;
      }
      if (!may && gd < 8.5 && rnd(S) < 0.7) {
        pass(S, p, -s, p.z > 0 ? -0.6 : 0.6);
        return [0, 0];
      }
      if (abs(p.z) > 6.2 && p.x * s > 10 && rnd(S) < 0.6) {
        pass(S, p, 0, 0, true);
        return [0, 0];
      }
      if (near < 2.8 && rnd(S) < 0.6) {
        pass(S, p, s, 0);
        return [0, 0];
      }
    }
    const dodge = near < 3.6 ? -sign(nz || p.z || 1) * (1.3 - near * 0.25) : 0,
      wx = gd < 6 ? s * 0.25 : s,
      wz = clamp(dodge - p.z * (gd < 9 ? 0.2 : 0.05), -1, 1),
      l = hyp(wx, wz);
    return [wx / l, wz / l];
  }
  if (
    S.reb &&
    S.rebT === p.t &&
    !o &&
    ai &&
    !p.stun &&
    hyp(p.x - b.x, p.z - b.z) < 1.9 &&
    F.L - p.x * s < 14 &&
    rnd(S) < (0.8 + 2.2 * L.u) * dt
  ) {
    quick(S, p, rnd(S) - 0.5);
    return null;
  }
  if (b.to === p.k && !o) return go(b.x + b.vx * 0.25, b.z + b.vz * 0.25);
  if (S.sp?.type === 'corner' || b.cross) return [0, 0];
  if (o ? o.t === p.t : b.last === p.t && b.to != null) {
    const bx = b.x * s;
    let x = clamp(bx + lead, -15, 16.8),
      z = lane;
    if (bx > 9 && abs(b.z) > 5.5 && lead > 0) {
      x = lead > 6 ? 16.2 : 15;
      z = lead > 6 ? -sign(b.z) * 1.2 : abs(lane - b.z) < 6 ? lane * 0.4 : lane * 0.55;
    } else if (o && abs(o.z - lane) < 3) z = lane ? -lane * 0.2 : o.z > 0 ? -5 : 5;
    p.want = S.run[p.t] > 0 && lead > 0;
    return go(x * s, z, p.want ? 1 : 0.94);
  }
  const md0 = hyp(p.x - b.x, p.z - b.z),
    ahead = mates.filter((q) => !q.stun && hyp(q.x - b.x, q.z - b.z) < md0 - 0.01).length,
    chase = !ahead,
    pair = ai && L.press && ahead === 1 && o && md0 < 7 && (b.x * s < 3 || S.late);
  if (!o) {
    p.want = chase && md0 > 2;
    return chase || hyp(p.x - b.x, p.z - b.z) < 5
      ? go(b.x + b.vx * 0.3, b.z + b.vz * 0.3)
      : go(clamp(b.x * s * 0.6 + hx * 0.7, -16, 12) * s, lane * 0.8 + b.z * 0.15, 0.8);
  }
  if ((chase || pair) && !S.sp) {
    p.want = (ai || S.ctrl[p.t] === p.i) && md0 > 2.2;
    const d = hyp(o.x - p.x, o.z - p.z),
      bh = sin(o.face) * (o.x - p.x) + cos(o.face) * (o.z - p.z) > 0.5;
    if (
      (ai || S.ctrl[p.t] === p.i) &&
      d < 2.4 &&
      !p.cool &&
      o.i &&
      !o.fix &&
      rnd(S) <
        L.tackle * (pair ? 0.6 : 1) * (o.dash > 0 ? 1.6 : 1) * dt * 2.6 * (bh ? (inBox(S, o.t, o.x, o.z) ? 0 : 1 - L.clean) : 1)
    )
      lunge(S, p);
    if (pair) return go(o.x - s * 2.4, o.z + (p.z > o.z ? 1.2 : -1.2));
    return go(o.x + (bh ? sin(o.face) * 1.6 : -s * 0.7) + o.vx * 0.15, o.z + (bh ? cos(o.face) * 1.6 : 0) + o.vz * 0.15);
  }
  // 자기 구역을 지키면서 가까운 상대와 골문 사이에 선다
  const zx = clamp(hx + (b.x * s + 8) * 0.5, -17, 8) * s,
    zz = lane * 0.7 + b.z * 0.3;
  let m = null,
    md = 7;
  for (const q of S.P)
    if (q.t !== p.t && q.i && !q.off && q !== o) {
      const d = hyp(q.x - zx, q.z - zz);
      if (d < md) ((md = d), (m = q));
    }
  if (!m) return go(zx, zz, 0.95);
  const gx = -F.L * s;
  return go(m.x * 0.66 + gx * 0.34, m.z * 0.75 + b.z * 0.05, 0.95);
}
/* 승부차기 한 번의 결과. 칸은 왼쪽 0, 가운데 1, 오른쪽 2, 아랫줄은 +3 */
export function resolveShot(shot, guard, rows, ev) {
  let c = shot % 3,
    out = false;
  const r = (shot / 3) | 0;
  if (ev === 'mirror') c = 2 - c;
  if (ev === 'wind') {
    c++;
    if (c > 2) out = true;
  }
  const gc = ev === 'sleepy' ? 1 : guard % 3,
    gr = (guard / 3) | 0,
    cover = ev === 'giantkeeper' ? [gc, 1] : [gc],
    saved = !out && cover.includes(c) && (rows === 1 || gr === r);
  return { c: min(c, 2), r, out, saved, goal: !out && !saved, gc, gr };
}

/* ── 멈춘 공 ── */
const place = (S, p, x, z, fx, fz) => {
  p.x = clamp(x, -F.L + 0.4, F.L - 0.4);
  p.z = clamp(z, -F.W + 0.4, F.W - 0.4);
  p.face = Math.atan2((fx ?? S.ball.x) - p.x, (fz ?? S.ball.z) - p.z);
};
function dead(S, type, k, { fix = 0, pre = 0.05, shoot = false } = {}) {
  const p = S.P[k];
  S.phase = 'kick';
  S.fresh = false;
  S.pre = pre;
  S.sp = { type, k, shoot };
  S.pass = null;
  give(S, p);
  p.fix = S.level[p.t] === 'human' ? fix + 4 : fix + 0.5;
  p.safe = 6;
}
function goalKick(S, t) {
  clean(S);
  const s = dir(S, t),
    g = S.P[t * N];
  place(S, g, -F.L * s + 1.7, 0, 0, 0);
  give(S, g);
  S.phase = 'kick';
  S.fresh = false;
  S.pre = 0.3;
  emit(S, { e: 'goalkick', t });
}
const any = (S, t) => S.P.some((p) => p.t === t && p.i && !p.off);
export function throwIn(S, t, x, sd) {
  if (!any(S, t)) t = 1 - t;
  clean(S);
  S.stat.throws[t]++;
  const A = S.P.filter((p) => p.t === t && p.i && !p.off).sort(
      (p, q) => hyp(p.x - x, p.z - sd * F.W) - hyp(q.x - x, q.z - sd * F.W),
    ),
    k = A[0];
  k.x = x;
  k.z = sd * (F.W - 0.1);
  k.face = sd > 0 ? PI : 0;
  dead(S, 'throw', k.k, { fix: 0.4, pre: 0.35 });
  emit(S, { e: 'throw', t, k: k.k });
}
export function corner(S, t, sd) {
  if (!any(S, t)) return goalKick(S, 1 - t);
  clean(S);
  const s = dir(S, t),
    A = S.P.filter((p) => p.t === t && p.i && !p.off),
    D = S.P.filter((p) => p.t !== t && p.i && !p.off),
    gk = S.P[(1 - t) * N],
    k = A[S.stat.corner[t]++ % A.length],
    put = (p, x, z) => place(S, p, x * s, z, F.L * s, sd * F.W);
  place(S, k, (F.L - 0.6) * s, sd * (F.W - 0.6), (F.L - 7) * s, 0);
  A.filter((p) => p !== k).forEach((p, i) =>
    put(
      p,
      ...[
        [F.L - 4.6, sd * 1.6],
        [F.L - 6.4, -sd * 2.6],
        [F.L - 12, sd * 3],
      ][i],
    ),
  );
  put(gk, F.L - 1.2, sd * 0.5);
  D.forEach((p, i) =>
    put(
      p,
      ...[
        [F.L - 3.3, sd * 3],
        [F.L - 5.6, -sd * 0.6],
        [F.L - 7.6, -sd * 4.2],
        [F.L - 12.5, -sd * 2],
      ][i],
    ),
  );
  put(S.P[t * N], -F.L + 1.7, 0);
  dead(S, 'corner', k.k, { fix: 0.6, pre: 0.5 });
  emit(S, { e: 'corner', t, k: k.k });
}
export function foul(S, p, q) {
  const t = q.t,
    x = q.x,
    z = q.z,
    s = dir(S, t),
    D = hyp(F.L * s - x, z),
    pen = inBox(S, t, x, z);
  S.stat.fouls[p.t]++;
  S.foul[p.t]++;
  p.fc = (p.fc || 0) + 1;
  const five = S.foul[p.t] >= 4,
    card = pen || p.fc >= 2;
  emit(S, { e: 'foul', t: p.t, k: p.k, on: q.k, pen, five });
  clean(S);
  q.act = { n: 'hit', t: 0 };
  if (card) {
    p.yel++;
    p.fc = 0;
    S.stat.yellow[p.t]++;
    const red = p.yel >= 2;
    emit(S, { e: 'card', t: p.t, k: p.k, red });
    if (red && S.P.filter((o) => o.t === p.t && o.i && !o.off).length > 3) {
      p.yel = 0;
      p.off = 20;
      p.z = (p.z < 0 ? -1 : 1) * (F.W + 1.1);
    }
  }
  if (pen) return penalty(S, t, q.k);
  const shoot = D < 16 && x * s > 4;
  q.x = five && shoot ? (F.L - 10) * s : x;
  q.z = five && shoot ? 0 : z;
  const gx = F.L * s,
    a = Math.atan2(gx - q.x, -q.z);
  q.face = a;
  const W = S.P.filter((o) => o.t !== t && o.i && !o.off),
    M = S.P.filter((o) => o.t === t && o.i && !o.off && o !== q);
  if (shoot && !five) {
    W.sort((a, b) => hyp(a.x - q.x, a.z - q.z) - hyp(b.x - q.x, b.z - q.z))
      .slice(0, 2)
      .forEach((o, i) =>
        place(S, o, q.x + sin(a) * 3.7 + cos(a) * (i - 0.5) * 1.15, q.z + cos(a) * 3.7 - sin(a) * (i - 0.5) * 1.15, q.x, q.z),
      );
  } else if (shoot) W.forEach((o, i) => place(S, o, q.x - s * 2, (i - 1.5) * 4.5, gx, 0));
  if (shoot) M.forEach((o, i) => place(S, o, q.x - s * (i === 2 ? 6 : 0.6), [-7, 7, 0][i], gx, 0));
  place(S, S.P[(1 - t) * N], gx - s * 1.2, 0, q.x, q.z);
  dead(S, 'free', q.k, { fix: 0.5, pre: card ? 2.2 : 1.2, shoot });
  S.sp.five = five;
}
export function penalty(S, t, k) {
  clean(S);
  const s = dir(S, t);
  let i = 0,
    j = 0;
  for (const p of S.P)
    if (!p.off && p.k !== k) {
      if (p.i) place(S, p, (F.L - 10.6 - (p.t === t ? 0 : 1.3)) * s, (p.t === t ? i++ : j++) * 3.4 - 4.8, F.L * s, 0);
      else place(S, p, (p.t === t ? -F.L + 1.7 : F.L - 0.5) * s * 1, 0, 0, 0);
    }
  const p = S.P[k];
  place(S, p, (F.L - SPOT - 1.4) * s, 0, F.L * s, 0);
  dead(S, 'pen', k, { fix: 9, pre: 2.4 });
  S.ball.x = (F.L - SPOT) * s;
  S.ball.z = 0;
  emit(S, { e: 'penalty', t, k });
}
/* 경기 최우수 선수: 골 3점, 도움 2점, 선방 1.5점, 태클 0.6점 */
export const best = (S) =>
  [...S.P]
    .map((p) => ({
      k: p.k,
      t: p.t,
      v:
        p.n.goal * 3 +
        p.n.assist * 2 +
        p.n.save * 1.5 +
        p.n.tackle * 0.6 +
        p.n.skill * 0.4 +
        (S.score[p.t] > S.score[1 - p.t] ? 0.5 : 0),
    }))
    .sort((a, b) => b.v - a.v)[0];
