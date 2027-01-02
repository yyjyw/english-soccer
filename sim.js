// 경기 규칙과 물리. 화면과 분리되어 있어 테스트가 직접 수백 경기를 돌릴 수 있다.
// 한 팀 11명(골키퍼 1명 + 필드 10명), 오프사이드 없음. 0팀은 전반에 +x 골대를 공격하고 후반에는 진영을 바꾼다.
export const F = { L: 36, W: 23, GW: 3.9, GH: 2.9 },
  N = 11,
  SPOT = 10,
  BOX = [13, 16],
  SMALL = [4.6, 8.4],
  CR = 7.5,
  ARC = 7.5;
const { sqrt, sin, cos, exp, log, PI, abs, sign, min, max, atan2 } = Math,
  hyp = (a, b, c = 0) => sqrt(a * a + b * b + c * c), // Math.hypot 보다 몇 배 빠르다
  clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
  R0 = 0.35, // 멈춘 공의 높이
  FR = 0.7, // 구르는 공이 느려지는 정도(초당)
  VMAX = 45; // 공 속도 상한(m/s)
// 쉬움에서도 상대가 몰리면 수비 라인을 정돈하고 패스 길을 읽는다.
// 초반 뒤처졌거나 연패 도움을 받는 동안에는 더 느슨하게 둔다.
const resistance = (S, t) => clamp((S.L[t].u - 0.22) / 0.6, 0, 1);
// 상대가 문제를 내는 슛(골키퍼 듣기)을 하고 나서 다음까지 쉬는 시간
const gapOf = (S, t) => S.L[t].gap * (S.hard === EASY ? 1.3 + 0.45 * (1 - resistance(S, t)) : 1);
/* 난이도. u: 첫 상대와 마지막 상대의 힘(0 약함, 1 아주 강함), easy: 크게 이기거나 질 때 상대가 맞춰 주는 정도,
   time: 문제 시간 배수(Infinity 는 시간 제한 없음). 번호 뜻은 바꾸지 않는다: 0 보통, 1 어려움, 2 최강, 3 쉬움 */
export const HARD = [
  { ko: '보통', en: 'Normal', u: [0.48, 0.8], easy: 1.2, push: 0.08, time: 1.6 },
  { ko: '어려움', en: 'Hard', u: [0.74, 0.95], easy: 0.8, push: 0.15, time: 1 },
  { ko: '최강', en: 'Extreme', u: [0.92, 1.15], easy: 0, push: 0.15, time: 0.72 },
  { ko: '쉬움', en: 'Easy', u: [0.23, 0.47], easy: 1.5, push: 0.14, time: Infinity },
];
export const EASY = 3;
export const strength = (lv, h = 1) => {
  const [a, b] = HARD[h].u;
  return a + ((b - a) * (lv - 1)) / 5;
};
export const skillOf = (u) => {
  const m = (a, b) => a + (b - a) * u;
  return {
    u,
    sp: min(1.02, m(0.76, 0.96)),
    shoot: min(1, m(0.3, 0.9)),
    tackle: max(0.08, m(0.12, 0.66)),
    know: min(0.94, m(0.42, 0.9)),
    think: max(0.18, m(0.95, 0.3)),
    clean: min(0.97, m(0.85, 0.96)),
    gap: max(14, m(38, 21)),
    trick: min(0.85, max(0, m(-0.05, 0.75))),
    press: u > 0.5,
    react: m(0.04, -0.06),
    dive: m(1, 1.35),
    sway: max(0.5, m(2.2, 1)),
    fool: m(0.4, 0.22), // 골키퍼가 방향을 늦게 읽는 비율
  };
};
const MATE = {
  u: 0.6,
  sp: 0.95,
  shoot: 0,
  tackle: 0.4,
  think: 0.3,
  clean: 0.98,
  react: 0,
  dive: 1.1,
  trick: 0,
  sway: 1.6,
  fool: 0.14,
  press: true,
};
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
/* 포메이션: 필드 선수 열 명의 [시작 x, 맡은 줄 z, 팀 안에서의 앞뒤 자리(0 맨 뒤 ~ 1 맨 앞), 역할]. 9번 칸은 주장이 서는 중앙 공격수 */
const CB = (z, x = -25) => [x, z, 0, 'D'],
  WB = (z, h = 0.14, x = -22.5) => [x, z, h, 'D'],
  MF = (x, z, h) => [x, z, h, 'M'],
  FW = (x, z, h = 1) => [x, z, h, 'F'];
export const FORM = {
  '4-4-2': {
    n: '4-4-2',
    ko: '균형',
    s: [
      CB(-5.5),
      CB(5.5),
      WB(-16),
      WB(16),
      MF(-15, -5, 0.42),
      MF(-15, 5, 0.5),
      MF(-12.5, -17, 0.64),
      MF(-12.5, 17, 0.64),
      FW(-4, -5.5, 0.94),
      FW(-3, 5.5),
    ],
  },
  '4-3-3': {
    n: '4-3-3',
    ko: '공격적',
    s: [
      CB(-5.5),
      CB(5.5),
      WB(-16),
      WB(16),
      MF(-17.5, 0, 0.32),
      MF(-12, -8, 0.54),
      MF(-12, 8, 0.58),
      FW(-5.5, -17, 0.92),
      FW(-3, 0),
      FW(-5.5, 17, 0.92),
    ],
  },
  '3-5-2': {
    n: '3-5-2',
    ko: '가운데가 강함',
    s: [
      CB(0, -26),
      CB(-9.5, -24.5),
      CB(9.5, -24.5),
      MF(-15, -19, 0.44),
      MF(-15, 19, 0.44),
      MF(-18, 0, 0.3),
      MF(-12, -7.5, 0.56),
      MF(-12, 7.5, 0.6),
      FW(-4, -5, 0.94),
      FW(-3, 5),
    ],
  },
  '4-2-3-1': {
    n: '4-2-3-1',
    ko: '패스가 좋음',
    s: [
      CB(-5.5),
      CB(5.5),
      WB(-16),
      WB(16),
      MF(-17.5, -5, 0.34),
      MF(-17.5, 5, 0.38),
      MF(-9, -16.5, 0.76),
      MF(-9, 16.5, 0.76),
      FW(-3, 0),
      MF(-9, 0, 0.72),
    ],
  },
  '3-4-3': {
    n: '3-4-3',
    ko: '아주 공격적',
    s: [
      CB(0, -26),
      CB(-9.5, -24.5),
      CB(9.5, -24.5),
      MF(-15, -18, 0.46),
      MF(-15, 18, 0.46),
      MF(-16, -5.5, 0.4),
      MF(-14, 5.5, 0.54),
      FW(-5, -14, 0.92),
      FW(-3, 0),
      FW(-5, 14, 0.92),
    ],
  },
  '5-4-1': {
    n: '5-4-1',
    ko: '수비가 단단함',
    s: [
      CB(0, -27),
      CB(-8, -26),
      CB(8, -26),
      WB(-18, 0.1),
      WB(18, 0.1),
      MF(-15, -5, 0.4),
      MF(-15, 5, 0.48),
      MF(-12, -15.5, 0.68),
      FW(-3, 0),
      MF(-12, 15.5, 0.68),
    ],
  },
};
// 예전 저장값(diamond, box, attack)도 그대로 읽힌다. 목록에는 나오지 않는다
for (const [a, b] of [
  ['diamond', '4-4-2'],
  ['box', '5-4-1'],
  ['attack', '4-3-3'],
])
  Object.defineProperty(FORM, a, { value: FORM[b] });
const AB = { sp: 3, sh: 3, ps: 3, df: 3 };
// 경기 도중에도 위치, 공, 체력은 유지하고 다음 걸음에만 새 역할을 배정한다.
export function setTactic(S, tactic) {
  const next = tactic === 'press' || tactic === 'counter' ? tactic : 'balanced';
  if (S.tactic !== next) {
    S.tactic = next;
    const g = S.plan[0];
    g.t = 0;
    g.x = g.press = null;
  }
  return next;
}
/* len: 한 반의 길이(초), 0 이면 시계 없이 goals 골을 먼저 넣는 쪽이 이긴다. level: 'human' 또는 'L1'~'L6' */
export function newMatch({
  goalQuiz = false,
  goals = 99,
  tactic = 'balanced',
  len = 0,
  level = ['human', 'human'],
  form = ['4-4-2', '4-4-2'],
  ab = [[], []],
  seed = 1,
  ev = null,
  hard = 1,
} = {}) {
  const two = () => [0, 0],
    S = {
      goals,
      len,
      hard,
      skills: true,
      fire: two(),
      hot: two(),
      run: two(),
      reb: 0,
      rebT: 0,
      L: level.map((l) => (l === 'human' ? MATE : skillOf(strength(+l.slice(1), hard)))),
      half: 1,
      flip: 1,
      level, goalQuiz,
      form,
      score: two(),
      phase: 'kick',
      t: 0,
      clock: 0,
      ev,
      events: [],
      ctrl: [N - 1, N - 1],
      hold: two(),
      P: [],
      ball: null,
      ask: null,
      sp: null,
      var: null,
      seed,
      goalLog: [],
      foul: two(),
      plan: [0, 1].map(() => ({ x: null, w: 1, z: 0, t: 0, press: null })),
      stat: {
        shots: two(),
        on: two(),
        saves: two(),
        tackles: two(),
        passes: two(),
        oneTwos: two(),
        corner: two(),
        fouls: two(),
        yellow: two(),
        throws: two(),
        poss: two(),
        cuts: two(),
        vars: two(),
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
        jam: 0,
        sta: 1,
        yel: 0,
        off: 0,
        // 자리 잡기: 목표 지점과 맡은 일, 드리블 터치
        tx: 0,
        tz: 0,
        job: 'shape',
        rn: 0,
        rt: 0,
        wx: 0,
        wz: 0,
        go: null,
        buf: null,
        da: 0,
        td: 0.6,
        tp: 0,
        ta: 0,
        touch: 0,
        // 뒤에 쓰는 칸도 미리 만들어 둔다(모양이 같아야 빠르다)
        bx: 0,
        bz: 0,
        rz: 0,
        tm: 1,
        dx: 0,
        dz: 0,
        dt: 0,
        dg: 0,
        dz1: 0,
        amp: 0,
        foot: 0,
        idle: 0,
        fc: 0,
        dive: null,
        human: false,
        run: false,
        want: false,
        running: false,
        rest: false,
        ab: { ...AB, ...(ab[t]?.[i] || {}) },
        n: { goal: 0, assist: 0, save: 0, tackle: 0, shot: 0, skill: 0 },
      });
  setTactic(S, tactic);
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
  slot = (S, p) => (p.i ? (FORM[S.form[p.t]] || FORM['4-4-2']).s[p.i - 1] : [-F.L + 1.8, 0, 0, 'G']),
  grav = (S) => (S.ev === 'moon' ? 7 : 16),
  hum = (S, t) => S.level[t] === 'human',
  easy = (S, t) => S.hard === EASY && S.level[t] === 'human';
const wrap = (a) => atan2(sin(a), cos(a)),
  turn = (a, b, m) => a + clamp(wrap(b - a), -m, m);
export const minute = (S) =>
  S.len ? Math.floor((S.half - 1) * 45 + min(45, (S.clock / S.len) * 45)) : Math.floor(S.clock / 6) + 1;
/* soft: 뛰던 선수는 관성을 지닌 채 제자리로 걸어간다(스로인, 프리킥, 골킥) */
const clean = (S, soft) => {
  for (const p of S.P) {
    if (!soft) p.vx = p.vz = 0;
    p.cool = p.stun = p.lunge = p.slide = p.sk = p.dash = p.hold = p.boost = p.safe = p.fix = p.jam = p.rn = 0;
    p.no = 0.3;
    p.act = null;
    p.dive = null;
    p.go = null;
    p.buf = null;
    p.job = 'shape';
  }
  const b = S.ball;
  Object.assign(b, {
    vx: 0,
    vy: 0,
    vz: 0,
    shot: null,
    to: null,
    cross: false,
    free: 0,
    y: R0,
    curve: 0,
    owner: null,
    miss: null,
  });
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
  p.td = max(0.6, min(2.4, hyp(b.x - p.x, b.z - p.z) || 0.6));
  p.ta = p.td > 0.61 ? atan2(b.x - p.x, b.z - p.z) : p.face;
  p.tp = 1;
  if (p.i) S.ctrl[p.t] = p.i;
};
const spotBall = (S, x, z) => {
  S.ball.x = x;
  S.ball.z = z;
};
export function kickoff(S, t) {
  S.ball ??= { x: 0, z: 0 };
  clean(S);
  for (const p of S.P) {
    const [hx, hz] = slot(S, p),
      s = dir(S, p.t);
    p.x = p.tx = hx * s;
    p.z = p.tz = hz;
    // 상대는 센터서클 밖에서 기다린다
    if (p.t !== t && p.i && hyp(p.x, p.z) < CR + 0.6) p.x = p.tx = -s * sqrt(max(4, (CR + 0.6) ** 2 - p.z * p.z));
    p.face = (s * PI) / 2;
    p.sta = 1;
  }
  const A = S.P.filter((p) => p.t === t && p.i && !p.off),
    q = A.find((p) => p.i === 9) || A.at(-1),
    m = A.filter((p) => p !== q).at(-1);
  q.x = -0.7 * dir(S, t);
  q.z = 0;
  if (m) {
    m.x = -4 * dir(S, t);
    m.z = m.z > 0 ? 3.4 : -3.4;
  }
  spotBall(S, 0, 0);
  give(S, q);
  S.ctrl = [S.ctrl[0] || N - 1, S.ctrl[1] || N - 1];
  S.ctrl[t] = q.i;
  S.phase = 'kick';
  S.fresh = true;
  S.kick = t;
  S.pass = null;
  S.var = null;
  for (const g of S.plan) g.x = null;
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
const topSpeed = (S, p) =>
  (S.goalQuiz && p.i ? 6.35 : 8.6) *
  (p.human ? 1 : S.L[p.t].sp) *
  (S.hot[p.t] > 0 ? 1.12 : 1) *
  (1 + (p.ab.sp - 3) * 0.03) *
  (S.ev === 'rush' ? 1.3 : 1) *
  (S.ball.owner === p.k ? 0.91 : 1) *
  (p.jam > 0 ? 0.86 : 1) *
  (p.run ? 1.25 : 1);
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
  b.thru = false;
  b.miss = null;
  p.no = 0.4;
  p.hold = p.fix = p.safe = 0;
  S.sp = null;
};
/* 불꽃 게이지: 태클, 개인기, 패스, 정답으로 쌓이고 가득 차면 8초 동안 온 팀이 빨라지고 보통 슛도 불꽃 슛이 된다 */
export const heat = (S, t, v) => {
  if (S.hot[t] > 0 || !S.skills) return;
  S.fire[t] = clamp(S.fire[t] + v * (hum(S, t) ? 1 : 0.35 + S.L[t].u * 0.5) * (S.late ? 1.5 : 1), 0, 1);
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
      (q.lunge > 0 || rnd(S) < (easy(S, p.t) ? 0.9 : p.human ? 0.7 : 0.55))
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
  if (hyp(q.x - p.x, q.z - p.z) < 7) p.face = atan2(q.x + (q.vx || 0) * 0.18 - p.x, q.z + (q.vz || 0) * 0.18 - p.z);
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

/* ── 패스 ── */
const need = (v0, d) => (FR * d < v0 * 0.96 ? -log(1 - (FR * d) / v0) / FR : 3); // 구르는 공이 d 미터 가는 시간
/* 줄 동료와 줄 곳을 고른다. ix,iz 는 누른 방향(없으면 몸 방향), thru 는 빈 뒷공간으로 */
const pick = (S, p, ix, iz, { thru = false, cross = false, ai = false, targetK } = {}) => {
  const target = Number.isInteger(targetK) && !thru && !cross && !ai ? S.P[targetK] : null;
  const s = dir(S, p.t),
    l = hyp(ix, iz),
    ez = easy(S, p.t),
    fx = l > 0.2 ? ix / l : ai || !p.i ? s : sin(p.face),
    fz = l > 0.2 ? iz / l : ai || !p.i ? 0 : cos(p.face);
  let best = null, giveBack = null;
  for (const q of S.P) {
    if (q.t !== p.t || q === p || !q.i || q.off || q.stun) continue;
    let x = q.x,
      z = q.z;
    if (cross) {
      const sc = (inBox(S, p.t, x, z, 1) ? 6 : 0) + x * s * 0.1 - abs(z) * 0.08 + rnd(S) * 0.8;
      if (!best || sc > best.sc) best = { q, x, z, sc, open: 2, d: hyp(x - p.x, z - p.z), thru: false };
      continue;
    }
    if (thru) {
      // 달리는 동료 앞, 골키퍼가 먼저 잡지 못할 만큼만 앞으로
      const run = clamp(6 + max(0, q.vx * s) * 0.7, 6, 12);
      x = clamp(x * s + run, -F.L, F.L - 7.5) * s;
      z = clamp(z + q.vz * 0.6 - sign(z) * 1.2, -F.W + 2.5, F.W - 2.5);
      if ((x - q.x) * s < 2) continue;
    } else {
      const T = 0.045 * hyp(x - p.x, z - p.z);
      x = clamp(x + q.vx * T, -F.L + 1, F.L - 1);
      z = clamp(z + q.vz * T, -F.W + 1, F.W - 1);
    }
    const dx = x - p.x,
      dz = z - p.z,
      d = hyp(dx, dz) || 1;
    if (d < 3 && !thru && (q !== target || d < 1.2)) continue;
    let open = 7;
    for (const o of S.P)
      if (o.t !== p.t && !o.off) {
        const u = clamp(((o.x - p.x) * dx + (o.z - p.z) * dz) / (d * d), 0, 1);
        if (u > 0.04) open = min(open, hyp(p.x + dx * u - o.x, p.z + dz * u - o.z) - u * d * 0.07);
      }
    const c = (dx * fx + dz * fz) / d,
      sc = ai
        ? min(open, 4) * 0.75 + clamp((dx * s) / 14, -0.7, 1) * 1.3 - abs(d - 13) * 0.035 + (q.rn > 0 ? 0.5 : 0)
        : c * (ez ? 2.6 : 3) +
          (c < 0 ? -2 : 0) +
          min(open, 3) * (ez ? 0.7 : 0.45) -
          max(0, d - 18) * 0.06 -
          max(0, 6 - d) * 0.12 +
          (thru ? x * s * 0.03 : 0);
    // 직접 누른 동료에게도 움직임을 예측해 발 앞으로 주고 막힌 길은 띄운다.
    if (q === target) return { q, x, z, sc, open, d, thru };
    // 질주 패스 뒤 방향키를 놓고 짧게 누르면 열린 길로만 되돌려 준다.
    if (!ai && !thru && l < 0.2 && open > 0.65 && d < 24 && S.pass?.runner === q.k && S.pass.to === p.k && q.rn > 0)
      giveBack = { q, x, z, sc, open, d, thru };
    if (!best || sc > best.sc) best = { q, x, z, sc, open, d, thru };
  }
  return giveBack || best;
};
/* 고른 곳으로 찬다. 길이 막혔거나 아주 멀면 띄운다 */
const send = (S, p, B, { cross = false, one = false, overlap = false } = {}) => {
  const b = S.ball,
    { q, d } = B,
    thr = S.sp?.type === 'throw',
    hand = thr || !p.i,
    s = dir(S, p.t),
    wing = !hand && p.i && abs(p.z) > 11.5 && p.x * s > 15 && inBox(S, p.t, q.x, q.z, 0.5) && abs(q.z) < 9,
    lob = hand || (d > 13 && B.open < 0.9) || d > 34;
  S.stat.passes[p.t]++;
  p.act = { n: hand ? 'throw' : 'pass', t: 0, one, thru: B.thru };
  if (thr) b.y = 2.2;
  else if (hand) b.y = 1.4;
  const e = { e: 'pass', t: p.t, k: p.k, to: q.k, one, through: B.thru };
  if (cross || wing) {
    const T = clamp(0.6 + d * 0.03, 0.8, 1.35),
      tx = clamp(q.x + q.vx * T * 0.5, -F.L + 1.5, F.L - 1.5),
      tz = q.z + q.vz * T * 0.5,
      y0 = b.y;
    p.face = atan2(tx - p.x, tz - p.z);
    release(S, p, (tx - b.x) / T, (2.05 - y0) / T + 0.5 * grav(S) * T, (tz - b.z) / T);
    b.cross = true;
    e.e = 'cross';
  } else if (lob) {
    const T = thr ? clamp(0.35 + d * 0.035, 0.45, 1) : 0.55 + d * 0.031,
      tx = clamp(B.thru ? B.x : q.x + q.vx * T * 0.7, -F.L + 1.5, F.L - 1.5),
      tz = clamp(B.thru ? B.z : q.z + q.vz * T * 0.7, -F.W + 1, F.W - 1);
    p.face = atan2(tx - p.x, tz - p.z);
    release(S, p, (tx - b.x) / T, (1 - b.y) / T + 0.5 * grav(S) * T, (tz - b.z) / T);
    e.lob = true;
  } else {
    let tx = B.x,
      tz = B.z,
      v = 12;
    const end = B.thru ? 5.5 : 9;
    for (let n = 0; n < 3; n++) {
      const D = hyp(tx - b.x, tz - b.z);
      v = clamp((end + FR * D) * (1 + (p.ab.ps - 3) * 0.02), 11, 33);
      if (B.thru) break;
      const T = need(v, D);
      tx = clamp(q.x + q.vx * T * 0.8, -F.L + 0.8, F.L - 0.8);
      tz = clamp(q.z + q.vz * T * 0.8, -F.W + 0.8, F.W - 0.8);
    }
    const a = atan2(tx - b.x, tz - b.z);
    p.face = a;
    release(S, p, sin(a) * v, 0.8, cos(a) * v);
  }
  b.thru = B.thru;
  b.to = q.k;
  b.tx = B.x;
  b.tz = B.z;
  if (B.thru) {
    q.rn = 2;
    q.rz = B.z;
  }
  S.ctrl[p.t] = q.i;
  const back = S.pass?.runner === q.k && S.pass.to === p.k && q.rn > 0 && !b.cross && !hand;
  S.pass = { from: p.k, to: q.k, back };
  // 패스한 쪽은 수비를 돌아 안쪽으로 침투한다. 동료와 같은 길로 뛰지 않는다.
  if (overlap && !b.cross && !hand && !B.thru && p.x * s < F.L - 8) {
    S.pass.runner = p.k;
    p.rn = 2.7;
    p.rt = S.T + 4;
    p.rz = clamp(p.z * 0.8 + sign(p.z - q.z || 1) * 3, -F.W + 3, F.W - 3);
    S.plan[p.t].t = 0;
  }
  emit(S, e);
};
/* 패스 단추. cross 면 골문 앞 동료의 머리로, thru 면 뒷공간으로 */
function pass(S, p, ix, iz, { cross = false, thru = false, one = false, overlap = false, targetK } = {}) {
  const B = (thru && pick(S, p, ix, iz, { thru: true })) || pick(S, p, ix, iz, { cross, targetK });
  if (!B) return false;
  send(S, p, B, { cross, one, overlap });
  return true;
}

/* ── 슛 ── */
/* 연속 정답 n 이면 반드시 들어가는가. 화면이 "지금 차기 / 더 모으기" 를 보여 줄 때 쓴다 */
export const sure = (S, k, n) => n >= 3 || (n === 2 && S.P[k].x * dir(S, S.P[k].t) >= -0.01);
/* 보통 슛(정답 하나)이 들어갈 만한 정도 0~1. 거리와 각도로 어림한다 */
export const chance = (S, k) => {
  const p = S.P[k],
    d = hyp(F.L * dir(S, p.t) - p.x, p.z);
  return clamp(1.05 - d * 0.035 - max(0, abs(p.z) - 8) * 0.03, 0.05, 0.95);
};
/* 실전은 즉시 슛, 연습 시뮬레이션은 외부에서 킥 종류 지정 */
function wantShot(S, p, iz, how = 'shot') {
  const g = S.P[(1 - p.t) * N];
  S.ask = {
    t: p.t,
    k: p.k,
    how,
    aim: abs(iz) > 0.3 ? sign(iz) : g.z > p.z * 0.2 ? -1 : 1,
    dist: hyp(F.L * dir(S, p.t) - p.x, p.z),
    sure2: sure(S, p.k, 2),
    chance: chance(S, p.k),
  };
  if (S.goalQuiz) {
    const { aim, dist, t } = S.ask;
    const r = S.passCall;
    const combo = how === 'shot' && r && r.until > S.T && r.k === p.k &&
      (r.ready || (S.pass?.from === r.from && S.pass.to === p.k));
    const charge = S.nextShot?.[t];
    if (charge) {
      S.nextShot[t] = 0;
      return resolveAsk(S, charge === 3 ? 'legend' : 'power', { chain: charge, ultra: charge === 3 });
    }
    if (!combo && dist > 20 && rnd(S) < clamp((dist - 20) / 22, 0, .82))
      return resolveAsk(S, 'good', { z: aim * (F.GW + .8 + rnd(S) * 2), unassisted: true });
    if (how === 'head' && dist < 10 && S.hot[t] > 0) return resolveAsk(S, 'ace');
    return resolveAsk(S, combo ? 'super' : 'good');
  }
  S.phase = 'ask';
  emit(S, { e: 'ask', t: p.t, how });
}
/* 결과가 정해진 슛의 길. 골문 앞에서 안으로 휘어 들어가는 3차 곡선이라 어디서 차도 골대를 지나친다 */
const route = (S, a, z, y, v, bend, how) => {
  const s = dir(S, a.t),
    gx = F.L * s,
    d = hyp(gx - a.x, z - a.z),
    ex = gx + s * 0.25,
    k = clamp(d * 0.35, 2.5, 10),
    zi = clamp(z + (a.z - z) * clamp(k / max(4, d), 0, 0.45), -F.GW - 5, F.GW + 5),
    x0 = clamp(a.x, -F.L + 0.35, F.L - 0.35),
    p2 = [gx - s * k, zi],
    lx = p2[0] - x0,
    lz = p2[1] - a.z,
    l = hyp(lx, lz) || 1,
    // 멀수록 크게 휜다
    B = bend * min(5, d * 0.09),
    p1 = [
      clamp(x0 + lx * 0.5 - (lz / l) * B * 0.5, -F.L + 0.35, F.L - 0.35),
      clamp(a.z + lz * 0.5 + (lx / l) * B, -F.W + 0.6, F.W - 0.6),
    ],
    H = how === 'weak' ? 0.2 : clamp(d * 0.085, 0.15, 4.6),
    r = { x: [x0, p1[0], p2[0], ex], z: [a.z, p1[1], p2[1], z], y0: a.y, y1: y, H, u: 0, T: 1, d };
  let m = 0,
    q = at(r, 0);
  for (let i = 1; i <= 40; i++) {
    const w = at(r, i / 40);
    m = max(m, hyp(w[0] - q[0], w[1] - q[1], w[2] - q[2]) * 40);
    q = w;
  }
  r.T = max(0.14, m / min(v, VMAX - 0.5));
  return r;
};
const at = (r, u) => {
  const w = 1 - u,
    b0 = w * w * w,
    b1 = 3 * w * w * u,
    b2 = 3 * w * u * u,
    b3 = u * u * u,
    f = (c) => c[0] * b0 + c[1] * b1 + c[2] * b2 + c[3] * b3;
  return [f(r.x), r.y0 * w + r.y1 * u + 4 * r.H * u * w, f(r.z)];
};
/* kind: ace(오버헤드) super(불꽃) good(보통) weak(오답) stolen(역습) power(2연속) legend(3연속).
   o: { chain: 연속 정답 수 0~3, z, y, gz, gy: 직접 고른 방향, res: 'goal'|'save' 정해진 결과 }.
   chain 이 있으면 kind 보다 앞선다: 0 약한 슛, 1 보통 슛, 2 파워 슛, 3 전설 슛 */
export function resolveAsk(S, kind, o = {}) {
  if (!S.ask) return;
  const { t, k, aim, how } = S.ask,
    p = S.P[k],
    g = S.P[(1 - t) * N],
    s = dir(S, t),
    gx = F.L * s,
    b = S.ball,
    chain =
      o.chain == null
        ? kind === 'legend'
          ? 3
          : kind === 'power'
            ? 2
            : kind === 'weak' || kind === 'stolen'
              ? 0
              : 1
        : clamp(o.chain | 0, 0, 3);
  if (o.chain != null)
    kind =
      chain >= 3
        ? 'legend'
        : chain === 2
          ? 'power'
          : chain === 1
            ? ['weak', 'stolen', 'power', 'legend'].includes(kind)
              ? 'good'
              : kind
            : kind === 'stolen'
              ? kind
              : 'weak';
  if (kind === 'stolen' && easy(S, t)) kind = 'weak';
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
    if (!q) return;
    // 멀리 있던 상대에게 공이 순간 이동하지 않게, 멀면 그쪽으로 굴러간다
    if (bd < 3) give(S, q);
    else {
      b.vx = (q.x - b.x) * 0.9;
      b.vz = (q.z - b.z) * 0.9;
      b.to = q.k;
      b.last = q.t;
      S.ctrl[q.t] = q.i;
    }
    q.boost = 2.2;
    S.pass = null;
    emit(S, { e: 'stolen', t: q.t, k: q.k });
    return;
  }
  S.stat.shots[t]++;
  p.n.shot++;
  if (kind === 'good' && S.hot[t] > 0) kind = 'super';
  const big = kind === 'power' || kind === 'legend',
    set = how === 'fk' || how === 'pen',
    head = how === 'head' && kind !== 'ace',
    slow = S.ev === 'giant' ? 0.8 : 1,
    pw = 1 + (p.ab.sh - 3) * 0.025,
    res = big && sure(S, k, chain) ? 'goal' : o.res || null,
    lim = [F.GW - 0.55, F.GH - 0.5];
  const v = min(
    VMAX - 0.5,
    { ace: 32, super: 35, good: 28, weak: 15, power: 38, legend: 44 }[kind] * (o.ultra ? 1.08 : 1) * slow * pw * (head && !big ? 0.85 : 1),
  );
  let z =
      o.z ??
      (kind === 'weak'
        ? g.z + (rnd(S) - 0.5)
        : aim * (big ? 3.1 : kind === 'ace' || kind === 'super' ? 3.2 : 2.75) * (0.86 + rnd(S) * 0.16)),
    y = o.y ?? (kind === 'weak' ? 0.7 : big || kind === 'ace' || kind === 'super' ? 1.7 + rnd(S) * 0.6 : 0.6 + rnd(S) * 1.4);
  // 쉬움: 골대 안쪽, 골키퍼가 없는 쪽으로 조준을 당겨 준다
  if (chain === 1 && !res && !o.unassisted && easy(S, t)) {
    const side = sign(z - g.z || aim);
    z = clamp(z + side * (1.1 - 0.7 * resistance(S, 1 - t)), -lim[0], lim[0]);
    y = clamp(y, 0.5, lim[1]);
  }
  if (res) {
    z = clamp(z, -lim[0], lim[0]);
    y = clamp(y, 0.4, lim[1]);
  }
  if (kind === 'ace') {
    b.x = clamp(p.x, -F.L + 1, F.L - 1);
    b.z = p.z;
    b.y = 2.9;
  } else if (head) {
    b.x = clamp(p.x, -F.L + 0.4, F.L - 0.4);
    b.z = p.z;
    b.y = 2.25;
  }
  const roll = kind === 'weak' && !res && abs(gx - b.x) > 17,
    tx = kind === 'weak' && o.z == null && !roll ? g.x : gx,
    dx = abs(tx - b.x) < 1 ? s : tx - b.x,
    dz = z - b.z,
    d = hyp(dx, dz),
    G = grav(S),
    cv = how === 'fk' && kind !== 'weak' && !res ? -sign(z || 1) * 9 : 0,
    sd = (S.shots = (S.shots || 0) + 1) & 1 ? 1 : -1,
    path = res
      ? route(
          S,
          { t, x: b.x, y: b.y, z: b.z },
          z,
          y,
          res === 'save' ? max(v, d / 2) : v,
          o.ultra ? sd * 1.45 : big || how === "fk" ? sd : sd * 0.35,
          kind,
        )
      : null;
  let T = path ? path.T : max(0.16, d / v),
    V;
  if (path) {
    const e = at(path, 0.01);
    V = [(e[0] - b.x) / 0.01 / T, (e[1] - b.y) / 0.01 / T, (e[2] - b.z) / 0.01 / T];
  } else if (roll) V = [(dx / d) * 19, 1.5, (dz / d) * 19];
  else {
    // 아주 먼 보통 슛은 뜨는 속도까지 더해 상한을 넘지 않게 한다
    V = [dx / T, (y - b.y) / T + 0.5 * G * T, dz / T - 0.5 * cv * T];
    const m = hyp(...V);
    if (m > VMAX) V = V.map((c) => (c * VMAX) / m);
  }
  p.face = atan2(dx, dz);
  p.act = { n: kind === 'ace' ? 'over' : head ? 'head' : big || kind === 'super' ? 'super' : 'kick', t: 0, kind };
  release(S, p, ...V);
  b.curve = cv;
  if (kind === 'ace') {
    p.face += PI;
    S.loft = { t: 0, T: 0.5, x: b.x, z: b.z, v: V };
    b.y = R0;
    b.vx = b.vy = b.vz = 0;
    p.vx = p.vz = 0;
  }
  b.shot = { kind, t, z, y, T, k, res, how, chain, path, ultra: !!o.ultra };
  b.assist = S.pass && S.pass.to === k && S.pass.from !== k && !set ? S.pass.from : null;
  // 골키퍼의 판단: 반응 시간과 몸을 날리는 거리가 정해져 있어서 가까이서 찰수록 유리하다
  const react =
    res === 'goal' && T > 0.6
      ? T - 0.52
      : res
        ? 0.05
        : (kind === 'ace' ? 0.6 : 0.2) +
          (S.ev === 'sleepy' ? 0.25 : 0) +
          rnd(S) * 0.16 +
          S.L[1 - t].react +
          (T > 0.8 ? T - 0.8 : 0) +
          (kind !== 'weak' && rnd(S) < S.L[1 - t].fool ? 0.34 * clamp(1.9 - T * 1.2, 0, 1) : 0);
  // 꼭 들어갈 슛에는 몸을 날리지만 손끝이 모자란다
  const miss = clamp(z - sign(z - g.z || 1) * 1.7, -F.GW, F.GW);
  g.dive = {
    z:
      big && res === 'goal'
        ? miss
        : (o.gz ?? (res === 'goal' ? miss : z + (rnd(S) - 0.5) * (kind === 'ace' ? 2.6 : kind === 'super' ? 1.3 : 0.7))),
    y: o.gy ?? y,
    react,
    T,
    fast: !!res,
  };
  emit(S, { e: 'shot', t, kind, k, how, chain, ultra: b.shot.ultra });
}
/* 파울 취소(VAR 영어 찬스)의 답. ok 면 파울도 카드도 없던 일이 되고 공은 우리 것 */
export function resolveVar(S, ok) {
  const v = S.var;
  if (S.phase !== 'var' || !v) return;
  const p = S.P[v.k],
    q = S.P[v.on];
  S.var = null;
  if (!ok) {
    emit(S, { e: 'varNo', t: v.t });
    return award(S, p, q, v);
  }
  S.stat.vars[v.t]++;
  clean(S, true);
  const s = dir(S, v.t),
    x = clamp(v.x, -F.L + 1.5, F.L - 1.5),
    z = clamp(v.z, -F.W + 1, F.W - 1);
  spotBall(S, x, z);
  p.go = [x - s * 0.6, z, x + s, z];
  dead(S, 'free', p.k, { fix: 0.4, pre: 0.5 });
  emit(S, { e: 'varOk', t: v.t, k: v.k });
}

/* ── 팀 움직임 ── */
/* 구르는 공을 언제 어디서 만나는가 */
const meet = (S, p, sp = 9) => {
  const b = S.ball;
  if (b.y > 2.2 || b.vy > 3) {
    // 뜬 공은 내려오는 곳으로
    const G = grav(S),
      T = (b.vy + sqrt(max(0, b.vy * b.vy + 2 * G * max(0, b.y - 1.2)))) / G,
      x = b.x + b.vx * T,
      z = b.z + b.vz * T;
    return [x, z, max(T, hyp(x - p.x, z - p.z) / sp)];
  }
  // 스루패스는 발밑이 아니라 앞쪽 빈 곳에서 받는다
  if (b.thru && b.to === p.k && b.vx * (b.tx - b.x) + b.vz * (b.tz - b.z) > 0 && hyp(b.vx, b.vz) > 3) {
    const e = hyp(b.tx - b.x, b.tz - b.z);
    if (e > 1.5) return [b.tx, b.tz, hyp(b.tx - p.x, b.tz - p.z) / sp];
  }
  for (let u = 0; u < 2.6; u += 0.14) {
    const q = (1 - exp(-FR * u)) / FR,
      x = b.x + b.vx * q,
      z = b.z + b.vz * q;
    if (hyp(x - p.x, z - p.z) <= 0.9 + sp * u) return [x, z, u];
  }
  const q = (1 - exp(-FR * 2.6)) / FR,
    x = b.x + b.vx * q,
    z = b.z + b.vz * q;
  return [x, z, hyp(x - p.x, z - p.z) / sp];
};
/* 0.12초마다 팀 전체의 자리를 정한다. 공을 쫓는 사람은 한두 명, 나머지는 대형을 지키며 벌려 준다 */
function plan(S, t) {
  const b = S.ball,
    o = owner(S),
    s = dir(S, t),
    g = S.plan[t],
    L = S.L[t],
    ai = !hum(S, t),
    bx = b.x * s,
    att = o ? o.t === t : b.last === t && b.to != null && S.P[b.to].t === t,
    ease = (k, v) => (g[k] = g[k] == null ? v : g[k] + (v - g[k]) * 0.16),
    U = [],
    E = [];
  for (const p of S.P) if (p.i && !p.off) (p.t === t ? U : E).push(p);
  if (!U.length) return;
  let eLine = 6;
  for (const q of E) eLine = max(eLine, q.x * s);
  if (g.x == null) g.front = g.wide = g.shift = null;
  // 전방 압박은 라인 간격을 좁히고, 역습은 중앙을 두텁게 지킨 뒤 양쪽으로 펼친다.
  const pressing = !t && S.tactic === 'press' && !S.sp,
    counter = !t && S.tactic === 'counter' && !S.sp,
    breaking = counter && att && S.run[t] > 0 && bx < F.L - 12,
    line = pressing ? 4 : counter ? -5 : 0,
    back = ease('x', att ? clamp(bx - (S.goalQuiz ? 18 : 15) + line, -26, 6 + line) : clamp(bx - 10 + line, -F.L + 7.5, -5 + line)),
    front = ease('front', att
      ? clamp(max(bx + (S.goalQuiz ? 14 : 11), min(eLine, bx + 17)) + (breaking ? 7 : 0), -4, F.L - 7)
      : clamp(bx + 11 + line, -15, o && !o.i ? 8 : 14 + line)),
    spacing = (S.goalQuiz ? 1.32 : 1.06) + ((L.wide ?? 0.5) - 0.5) * 0.48,
    wide = ease('wide', att ? spacing + (pressing ? -0.13 : counter ? 0.14 : 0) : counter ? 0.56 : pressing ? 0.72 : S.goalQuiz ? 0.81 : 0.66),
    shift = ease('shift', b.z * (att ? 0.12 : pressing ? 0.48 : counter ? 0.25 : 0.36));
  // 대형 기준 자리
  for (const p of U) {
    const [, lane, h] = slot(S, p);
    p.bx = clamp(back + (front - back) * h, -F.L + 4, F.L - 5);
    p.bz = clamp(lane * wide + shift, -F.W + 1.5, F.W - 1.5);
    p.job = 'shape';
  }
  const set = (p, x, z, job, m = 1) => {
    p.tx = clamp(x, -F.L + 1.5, F.L - 2.5) * s;
    p.tz = clamp(z, -F.W + 1.2, F.W - 1.2);
    p.job = job;
    p.tm = m;
  };
  /* 공이 떠 있거나 구를 때: 가장 먼저 닿는 한 명(받기로 한 사람이 있으면 그 사람)이 간다 */
  if (!o && !S.sp && S.phase === 'play' && !b.shot) {
    let c = null,
      m = 1e9;
    for (const p of U) {
      if (p.stun) continue;
      const w = meet(S, p, topSpeed(S, p));
      const c1 = w[2] - (p === g.ball ? 0.25 : 0) - (b.to === p.k ? 0.8 : 0);
      if (c1 < m) ((m = c1), (c = p));
    }
    g.ball = c;
    if (c) c.job = 'ball';
  } else g.ball = null;
  if (att) {
    g.press = null;
    const side = sign(b.z || 1),
      wideBall = abs(b.z) > 10.5 && bx > F.L - 23;
    let runs = 0,
      post = 0;
    for (const p of U) if (p.rn > 0) runs++;
    // 공을 되찾으면 한 명은 골문으로, 한 명은 반대쪽으로 침투한다.
    // 지정된 원투·스루패스 주자와 수비수는 그대로 둔다.
    if (breaking && o?.i && !wideBall) {
      for (const central of [true, false]) {
        if (runs >= 2) break;
        let runner = null, best = -Infinity;
        for (const q of U) {
          if (q === o || q.stun || q.fix || q.rn || q.rt > S.T || q.sta <= 0.35) continue;
          const [, lane, h] = slot(S, q);
          if (h < 0.5 || (abs(lane) < 7) !== central || q.x * s < bx - 9 || q.x * s > F.L - 7) continue;
          const score = h * 10 + q.sta * 3 + q.x * s * 0.15 - (lane * side > 0 ? 3 : 0);
          if (score > best) ((best = score), (runner = q));
        }
        if (runner) {
          runner.rn = 2.2;
          runner.rt = S.T + 4;
          runner.rz = central ? -side * 3 : sign(slot(S, runner)[1]) * (F.W - 7);
          runs++;
        }
      }
    }
    for (const p of U) {
      if (p === o || p.job === 'ball') continue;
      const [, lane, h, role] = slot(S, p),
        X = p.x * s;
      // 옆에서 크로스가 올라올 때 골문 앞으로
      if (wideBall && (role === 'F' || (role === 'M' && h > 0.5 && lane * side <= 0)) && post < 4 && abs(p.z - b.z) > 6) {
        const [x, z] = [
          [F.L - 6, side * 2.6],
          [F.L - 7.5, -side * 3.4],
          [F.L - 12, side * 0.5],
          [F.L - 13.5, -side * 8],
        ][post++];
        set(p, x, z, 'run');
        continue;
      }
      // 뒷공간 침투
      if (p.rn > 0) {
        set(p, min(eLine + 8, F.L - 6), p.rz, 'run');
        continue;
      }
      if (
        o &&
        o.i &&
        h > 0.45 &&
        S.T > p.rt &&
        runs < 2 &&
        X > bx - 6 &&
        X < eLine + 1 &&
        X - bx < 26 &&
        rnd(S) < 0.05 + (S.run[t] > 0 ? 0.12 : 0) + (S.late ? 0.03 : 0)
      ) {
        p.rn = 1.7;
        p.rt = S.T + 4 + rnd(S) * 4;
        p.rz = clamp(p.z + (rnd(S) - 0.5) * 10 - p.z * 0.2, -F.W + 3, F.W - 3);
        runs++;
        set(p, min(eLine + 8, F.L - 6), p.rz, 'run');
        continue;
      }
      let x = p.bx,
        z = p.bz;
      // 공 가까운 쪽 풀백은 바깥으로 겹쳐 올라간다
      if (!counter && role === 'D' && abs(lane) > 12 && lane * b.z > 0 && bx > (pressing ? -6 : 2)) {
        x = min(bx + (S.goalQuiz ? 6 : 3), F.L - 9);
        if (S.goalQuiz) z = side * (F.W - 3);
      }
      // 반대쪽 미드필더는 전환 패스를 받을 폭을 유지한다.
      if (S.goalQuiz && !wideBall && role === 'M' && abs(lane) > 10 && lane * b.z < 0 && abs(b.z) > 6) {
        set(p, x, -side * (F.W - 4), 'shape');
        continue;
      }
      // 근처의 빈 곳을 찾아 벌려 준다
      const D = hyp(x - bx, z - b.z);
      if (D < 30 && h > 0.1) {
        let bs = -1e9,
          px = x,
          pz = z;
        for (let n = 0; n < 6; n++) {
          let cx = x,
            cz = z;
          if (n === 5) {
            cx = p.tx * s;
            cz = p.tz;
            if (hyp(cx - x, cz - z) > 7) continue;
          } else if (n) {
            const a = (n * PI) / 2 + 0.6;
            cx += cos(a) * 4.5;
            cz += sin(a) * 4.5;
          }
          cx = clamp(cx, -F.L + 4, F.L - 5);
          cz = clamp(cz, -F.W + 1.5, F.W - 1.5);
          let near = 6,
            lane1 = 4;
          const dx = cx - bx,
            dz = cz - b.z,
            dd = dx * dx + dz * dz || 1;
          for (const e of E) {
            const ex = e.x * s;
            near = min(near, hyp(ex - cx, e.z - cz));
            const u = clamp(((ex - bx) * dx + (e.z - b.z) * dz) / dd, 0.05, 1);
            lane1 = min(lane1, hyp(bx + dx * u - ex, b.z + dz * u - e.z));
          }
          let sc = near * 0.5 + lane1 * 0.45 - hyp(cx - x, cz - z) * 0.12 + (n === 5 ? 0.9 : 0) - max(0, 7.5 - sqrt(dd)) * 0.7;
          for (const m of U) if (m !== p) sc -= max(0, 7 - hyp((m.job === 'shape' ? m.tx * s : m.x * s) - cx, m.tz - cz)) * 0.22;
          if (sc > bs) ((bs = sc), (px = cx), (pz = cz));
        }
        x = px;
        z = pz;
      }
      set(p, x, z, 'shape');
    }
    return;
  }
  /* 수비: 한 명이 압박, 한 명이 뒤를 받치고, 나머지는 줄을 맞추며 가까운 상대를 맡는다 */
  let c = null,
    c2 = null;
  if (o && o.i && !S.sp) {
    let m = 1e9,
      m2 = 1e9;
    const px = o.x * s - 1.4 + o.vx * s * 0.35,
      pz = o.z + o.vz * 0.35;
    for (const p of U) {
      if (p.stun) continue;
      const tired = pressing ? max(0, 0.4 - p.sta) * 12 : 0,
        d = hyp(p.x * s - px, p.z - pz) + (p.x * s > o.x * s + 0.5 ? 3 : 0) - (p === g.press ? 2 : 0) + tired;
      if (d < m) ((m2 = m), (c2 = c), (m = d), (c = p));
      else if (d < m2) ((m2 = d), (c2 = p));
    }
    g.press = c;
    if (c) c.job = 'press';
    // 뒤를 받치는 선수: 공과 우리 골문 사이. 강한 팀과 막판에는 두 번째 선수도 붙는다
    if (pressing && c2 && c2.sta > 0.25 && m2 < 19 && bx > -F.L + 12) {
      // 두 번째 압박자는 공에 달려들지 않고 안쪽 패스 길을 끊는다.
      const inside = abs(b.z) > 3 ? -sign(b.z) : c && c.z > b.z ? -1 : 1;
      set(c2, bx - 2.2 + o.vx * s * 0.24, b.z + 2.4 * inside + o.vz * 0.24, 'trap');
    } else if (c2 && m2 < 16) {
      const tight = (L.press && bx < 4) || S.late,
        gz = -b.z * 0.25,
        d = counter && bx > -F.L + 12 ? 7 : tight ? 3.2 : 5.5,
        l = hyp(-F.L - bx, gz) || 1;
      set(c2, bx + ((-F.L - bx) / l) * d, b.z + (gz / l) * d + (c && c.z > b.z ? -1.4 : 1.4), 'cover');
    }
  } else g.press = null;
  const taken = new Set();
  for (const p of U) {
    if (p.job !== 'shape') continue;
    const [, , h, role] = slot(S, p);
    let x = p.bx,
      z = p.bz;
    if (h < 0.8 && !(o && !o.i)) {
      let m = null,
        md = role === 'D' ? 8 : 6.5;
      for (const q of E)
        if (q !== o && !taken.has(q)) {
          const d = hyp(q.x * s - x, q.z - z);
          if (d < md) ((md = d), (m = q));
        }
      if (m) {
        taken.add(m);
        const mx = m.x * s,
          w = (role === 'D' ? 0.62 : 0.45) + (mx < -14 ? 0.25 : 0),
          l = hyp(-F.L - mx, m.z) || 1,
          gap = ai ? 2.6 - L.u * 0.9 : 1.9;
        x += (mx + ((-F.L - mx) / l) * gap - x) * w;
        z += (m.z - (m.z / l) * gap - z) * w;
        // 침투하는 공격수는 놓치지 않고 따라간다
        if (role === 'D' && m.rn > 0) p.rn = max(p.rn, 0.2);
      }
    }
    set(p, x, z, 'shape');
  }
}
/* 목표 지점으로. 가까울수록 천천히, 다 오면 멈춘다(제자리에서 떨지 않게 여유를 둔다) */
const go = (p, x, z, m = 1, slack = 0.4) => {
  const dx = x - p.x,
    dz = z - p.z,
    d = hyp(dx, dz);
  if (d < slack) return [0, 0];
  const v = min(1, d / 2.4) * m;
  return [(dx / d) * v, (dz / d) * v];
};
/* 수비를 피해 골문 쪽으로 가는 방향. 컴퓨터 드리블과 쉬움의 방향 보정에 쓴다 */
const steer = (S, p, base) => {
  const s = dir(S, p.t),
    gd = hyp(F.L * s - p.x, p.z),
    a0 = base ?? atan2(F.L * s - p.x, clamp(p.z * (gd < 24 ? 0.25 : 0.85), -18, 18) - p.z);
  let best = a0,
    bs = -1e9;
  for (let n = -4; n <= 4; n++) {
    const a = a0 + n * 0.42,
      dx = sin(a),
      dz = cos(a);
    let sc = cos(n * 0.42) * 1.5 + cos(wrap(a - p.da)) * 0.35;
    for (const q of S.P)
      if (q.t !== p.t && !q.off && !q.stun && (q.i || gd < 9)) {
        const ex = q.x + q.vx * 0.25 - p.x,
          ez = q.z + q.vz * 0.25 - p.z,
          f = ex * dx + ez * dz;
        if (f < -0.5 || f > 9) continue;
        const w = abs(ex * dz - ez * dx);
        if (w < 2.6) sc -= (1 - max(0, f) / 9) * (1 - w / 2.6) * 2.4;
      }
    const ox = p.x + dx * 4,
      oz = p.z + dz * 4;
    sc -= max(0, abs(oz) - F.W + 2) * 0.5 + max(0, abs(ox) - F.L + 2) * 0.5;
    if (sc > bs) ((bs = sc), (best = a));
  }
  return best;
};
const nearFoe = (S, p, fwd) => {
  const s = dir(S, p.t);
  let m = 99;
  for (const q of S.P)
    if (q.t !== p.t && q.i && !q.off && !q.stun && (!fwd || (q.x - p.x) * s > -1)) m = min(m, hyp(q.x - p.x, q.z - p.z));
  return m;
};

/* ── 한 걸음 ── */
/* I[t] = { x, z: 방향, a: 슛·태클, b: 패스·선수 바꾸기, b2: 길게 누른 패스(스루), c: 질주, e: 개인기·슬라이딩 } */
export function step(S, dt, I = [{}, {}]) {
  if (S.phase === 'var' || S.phase === 'confirm') return;
  S.t += dt;
  const b = S.ball;
  if (S.phase === 'ask' || S.phase === 'end' || S.phase === 'half') return;
  if (S.phase === 'goal') {
    fly(S, dt);
    for (const p of S.P) {
      if (p.act && (p.act.t += dt) > 1) p.act = null;
      if (!p.off) drive(S, p, 0, 0, dt);
    }
    if (S.t > (S.goalWait || 4.2) && !S.wait) {
      if (S.score.some((s) => s >= S.goals)) {
        S.phase = 'end';
        emit(S, { e: 'end' });
      } else kickoff(S, 1 - S.scorer);
    }
    return;
  }
  if (S.phase === 'kick') {
    const ready = walk(S, dt),
      pre = S.pre || 0.9;
    if (S.t < pre || (!ready && S.t < pre + 2.6)) return;
    S.pre = 0;
    S.phase = 'play';
    S.kt = 0;
    for (const p of S.P) {
      if (p.off && abs(p.z) < F.W + 1) p.z = sign(p.z || 1) * (F.W + 1.1);
      if (S.sp?.k === p.k && p.go) {
        if (!ready) ((p.x = p.go[0]), (p.z = p.go[1]));
        p.face = atan2(p.go[2] - p.x, p.go[3] - p.z);
        p.vx = p.vz = 0;
      }
      if (S.sp?.type !== 'free' || S.sp.k === p.k) p.go = null;
    }
    if (b.owner != null) give(S, S.P[b.owner]);
    if (S.sp?.type === 'pen') return wantShot(S, S.P[S.sp.k], 0, 'pen');
    // walk에서 이미 이 스텝을 움직였으므로 다음 스텝부터 플레이한다.
    return;
  }
  if (S.loft) {
    const l = S.loft;
    l.t += dt;
    const u = min(1, l.t / l.T);
    b.x = l.x;
    b.z = l.z;
    b.y = R0 + 2.55 * sin(u * PI * 0.5);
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
      if (!hum(S, t)) {
        const d = S.score[t] - S.score[1 - t],
          e = HARD[S.hard].easy,
          w = HARD[S.hard].push,
          lead = S.hard === EASY ? 0 : 1;
        const tier = +S.level[t].slice(1);
        S.L[t] = skillOf(
          strength(tier, S.hard) +
            (d < 0 ? min(w * 3, -d * w) + (S.late && w ? 0.08 : 0) : d > lead ? -min(0.34, (d - lead) * 0.15) * e : 0),
        );
        if (S.hard === EASY) {
          const L = S.L[t], r = resistance(S, t);
          // 후반 시즌은 공을 더 오래 지키고 직선 돌파보다 패스로 풀어낸다.
          const stage = clamp((tier - 1) / 5, 0, 1);
          const pressure = clamp((-d - 1) / 3, 0, 1);
          L.sp += 0.08 * r + 0.035 * pressure;
          L.gap *= 1 - 0.15 * stage * r;
          L.trick = min(0.85, L.trick + 0.18 * r);
          L.press ||= r > 0.58;
          L.think *= 1 - 0.24 * r;
          L.clean = min(0.98, L.clean + 0.05 * r);
          L.shield = (0.4 + stage * 0.35) * r;
          L.shoot = min(0.86, L.shoot + stage * 0.1 * r);
          L.react -= 0.12 * r;
          L.fool *= 1 - 0.92 * r;
          L.dive += 0.2 * r;
          L.tackle += 0.22 * r;
        }
      }
  }
  const o = owner(S);
  if (o && S.had !== o.t) {
    if (S.had != null && o.i) S.run[o.t] = 3;
    S.had = o.t;
  }
  S.stat.poss[b.last] += dt;
  if (S.len && S.clock >= S.len && !b.shot) {
    const s = dir(S, b.last),
      hot = ((o || b.to != null) && b.x * s > F.L - 20) || S.sp;
    if (!hot || S.clock > S.len * 1.12 + 5) {
      S.phase = S.half === 1 ? 'half' : 'end';
      S.t = 0;
      emit(S, { e: S.phase });
      return;
    }
  }
  for (const t of [0, 1]) pickCtrl(S, t, o, dt);
  for (const t of [0, 1])
    if ((S.plan[t].t -= dt) <= 0) {
      S.plan[t].t = 0.12;
      plan(S, t);
    }
  // 멈춘 공에서는 상대가 물러난다
  const sk = S.sp && S.P[S.sp.k];
  for (const p of S.P) {
    if (p.cool > 0) p.cool = max(0, p.cool - dt);
    if (p.no > 0) p.no = max(0, p.no - dt);
    if (p.stun > 0) p.stun = max(0, p.stun - dt);
    if (p.boost > 0) p.boost = max(0, p.boost - dt);
    if (p.safe > 0) p.safe = max(0, p.safe - dt);
    if (p.sk > 0) p.sk = max(0, p.sk - dt);
    if (p.rn > 0) p.rn = max(0, p.rn - dt);
    if (p.jam > 0) p.jam = max(0, p.jam - dt);
    if (p.act && (p.act.t += dt) > 1) p.act = null;
    if (p.buf && (p.buf.t -= dt) <= 0) p.buf = null;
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
      if (hyp(ix, iz) > 0.3 && ty !== 'corner') p.face = turn(p.face, atan2(ix, iz), dt * 6);
      if ((has && h && (inp.a || inp.b || inp.b2)) || p.fix <= 0) {
        p.fix = 0;
        const r = S.sp?.shoot && (inp.a || (!h && !hum(S, p.t) && S.T > S.next[p.t] - 6 && rnd(S) < 0.85));
        if (r) {
          if (!hum(S, p.t)) S.next[p.t] = S.T + gapOf(S, p.t) * (0.8 + rnd(S) * 0.5);
          return wantShot(S, p, iz, 'fk');
        }
        if (ty === 'corner') pass(S, p, 0, 0, { cross: true });
        else pass(S, p, ix || (h ? 0 : dir(S, p.t) * 0.6), iz || (h ? 0 : -sign(p.z)), { thru: !!inp.b2 && ty !== 'throw' });
      }
      p.vx = p.vz = 0;
      continue;
    } else if (p.human) {
      const r = human(S, p, inp, has, o, dt);
      if (!r) return;
      [wx, wz] = r;
    } else {
      const r = brain(S, p, dt);
      if (!r) return;
      // 판단이 바뀌어도 몸은 부드럽게 돈다
      const q = 1 - exp(-dt * (has || p.job === 'press' || p.job === 'ball' ? 14 : 6));
      wx = p.wx += (r[0] - p.wx) * q;
      wz = p.wz += (r[1] - p.wz) * q;
      if (hyp(wx, wz) < 0.05) wx = wz = 0;
      if (p.want && p.sta > (p.running ? 0 : 0.3) && hyp(wx, wz) > 0.5) p.run = p.running = true;
      else p.running = false;
      if (p.run) p.sta -= dt / 4;
    }
    if (sk && p.t !== sk.t && p.i) {
      const dx = p.x - sk.x,
        dz = p.z - sk.z,
        d = hyp(dx, dz) || 1;
      if (d < 4.2) ((wx = (dx / d) * 0.8), (wz = (dz / d) * 0.8));
    }
    if (!p.run) p.sta = min(1, p.sta + dt / 5);
    if (p.lunge > 0 && tackle(S, p, dt)) return;
    drive(S, p, wx, wz, dt);
  }
  push(S, dt);
  const h = owner(S);
  if (h) {
    if (h.i && !S.sp && duel(S, h, dt)) return;
    return carry(S, h, dt);
  }
  fly(S, dt);
  if (S.phase !== 'play') return;
  b.free += dt;
  if (b.free > 7) {
    // 아무도 못 잡는 공은 가장 가까운 선수에게 굴러간다
    b.shot = null;
    b.free = 5.5;
    let q = null,
      d = 1e9;
    for (const p of S.P) if (p.i && !p.off && hyp(p.x - b.x, p.z - b.z) < d) ((d = hyp(p.x - b.x, p.z - b.z)), (q = p));
    if (d < 2.5) return give(S, q);
    b.vx = (q.x - b.x) * 0.9;
    b.vz = (q.z - b.z) * 0.9;
    return;
  }
  // 결과가 정해진 슛은 골키퍼 앞에서 판정한다
  if (b.shot?.res === 'save') {
    const g = S.P[(1 - b.shot.t) * N];
    if ((abs(b.x - g.x) < 0.8 && abs(b.z - g.z) < 1.6) || b.shot.path?.u >= 0.97) return saved(S, g);
    return;
  }
  if (b.shot?.res === 'goal') return;
  collect(S);
}
/* 조종하는 선수를 자동으로 바꾼다: 공을 가진 선수, 받을 선수, 아니면 가장 먼저 막을 수 있는 선수 */
function pickCtrl(S, t, o, dt) {
  const b = S.ball,
    h = hum(S, t),
    s = dir(S, t);
  S.hold[t] = max(0, S.hold[t] - dt);
  if (o && o.t === t && o.i) S.ctrl[t] = o.i;
  else if (b.to != null && S.P[b.to].t === t && S.P[b.to].i && b.owner == null) S.ctrl[t] = b.to % N;
  else {
    const px = b.x + b.vx * 0.3,
      pz = b.z + b.vz * 0.3,
      cost = (p) => hyp(p.x - px, p.z - pz) + (o && o.t !== t && (p.x - b.x) * s > 1 ? 3.5 : 0);
    let c = S.P[t * N + S.ctrl[t]],
      cd = c.stun || c.off ? 1e9 : cost(c);
    if (cd > 1e8 || !(S.hold[t] > 0)) {
      let m = null,
        md = cd - 3;
      for (const p of S.P)
        if (p.t === t && p.i && p !== c && !p.stun && !p.off) {
          const d = cost(p);
          if (d < md) ((md = d), (m = p));
        }
      if (m) {
        S.ctrl[t] = m.i;
        S.hold[t] = max(S.hold[t], 0.55);
      }
    }
  }
  for (const p of S.P) if (p.t === t) p.human = h && p.i === S.ctrl[t];
}
/* 사람이 조종하는 선수. 문제가 시작되면 null */
function human(S, p, inp, has, o, dt) {
  const b = S.ball,
    ez = easy(S, p.t),
    ix = inp.x || 0,
    iz = inp.z || 0,
    l = hyp(ix, iz),
    m = l > 1 ? 1 / l : 1,
    mine = b.to === p.k && !o;
  let wx = ix * m,
    wz = iz * m;
  if (has) {
    p.idle = l > 0.2 ? 0 : (p.idle || 0) + dt;
    if (l > 0.2) {
      // 쉬움: 앞으로 가는 중이면 수비를 피하는 쪽으로 살짝 돌려 준다
      p.dt = (p.dt || 0) - dt;
      if (ez && ix * dir(S, p.t) > 0.15 * l) {
        if (p.dt <= 0) {
          p.dt = 0.12;
          p.dz1 = wrap(steer(S, p, atan2(wx, wz)) - atan2(wx, wz)) * 0.55;
        }
        const a = atan2(wx, wz) + clamp(p.dz1 || 0, -0.6, 0.6),
          v = min(1, l);
        wx = sin(a) * v;
        wz = cos(a) * v;
      }
    } else if (ez && !S.goalQuiz && p.idle > 1.1) {
      // 손을 놓고 있어도 천천히 앞으로
      p.da = turn(p.da, steer(S, p), dt * 3);
      wx = sin(p.da) * 0.62;
      wz = cos(p.da) * 0.62;
    }
  } else if (mine || (!o && l < 0.2 && S.plan[p.t].ball === p)) {
    // 나에게 오는 공은 저절로 마중 나간다
    const w = meet(S, p, topSpeed(S, p)),
      q = go(p, w[0], w[1], 1, 0.2),
      k = l < 0.2 ? 1 : ez ? 0.8 : 0.6;
    wx = wx * (1 - k) + q[0] * k;
    wz = wz * (1 - k) + q[1] * k;
    if (b.thru && mine && p.sta > 0 && hyp(wx, wz) > 0.6) ((p.run = true), (p.sta -= dt / 6));
  } else if (ez && l < 0.2) {
    // 쉬움: 스틱을 놓으면 알아서 수비한다
    const r = brain(S, p, dt);
    if (r) ((wx = r[0] * 0.9), (wz = r[1] * 0.9));
    if (!p.t && S.tactic === 'press' && p.want && p.sta > 0.35 && (p.job === 'press' || p.job === 'trap')) {
      p.run = true;
      if (!S.hot[p.t]) p.sta -= dt / 6;
    }
  }
  if (inp.c && l > 0.3 && p.sta > 0) {
    p.run = true;
    if (!S.hot[p.t]) p.sta -= dt / (ez ? 6 : 4);
    if (p.sta <= 0) p.sta = -0.25;
  }
  // 쉬움: 튕겨 나온 공 앞에 있으면 저절로 다시 찬다
  if (
    ez && !S.goalQuiz &&
    !has &&
    S.reb &&
    S.rebT === p.t &&
    !o &&
    !p.no &&
    hyp(b.x - p.x, b.z - p.z) < 1.9 &&
    F.L - p.x * dir(S, p.t) < 20 &&
    rnd(S) < 2.4 * dt
  ) {
    quick(S, p, iz);
    return null;
  }
  if (inp.e) {
    if (has) trick(S, p, ix, iz);
    else slide(S, p);
  }
  if (inp.a) {
    if (has) {
      wantShot(S, p, iz);
      return null;
    }
    if (S.reb && S.rebT === p.t && !o && hyp(b.x - p.x, b.z - p.z) < 2.9 && F.L - p.x * dir(S, p.t) < 24) {
      quick(S, p, iz);
      return null;
    }
    // 오는 공을 기다리며 미리 누르면 받자마자 찬다
    if (mine) p.buf = { n: 'a', t: 1.1, x: ix, z: iz };
    else if (!p.cool && !p.slide) lunge(S, p);
  }
  if (inp.b || inp.b2) {
    if (has) pass(S, p, ix, iz, { thru: !!inp.b2, overlap: !!inp.c, targetK: inp.targetK });
    else if (mine) p.buf = { n: inp.b2 ? 'b2' : 'b', t: 1.1, x: ix, z: iz, targetK: inp.targetK, overlap: !!inp.c };
    else {
      let c = null,
        cd = 1e9;
      for (const q of S.P)
        if (q.t === p.t && q.i && q !== p && !q.off && !q.stun) {
          const d = hyp(q.x - b.x, q.z - b.z);
          if (d < cd) ((cd = d), (c = q));
        }
      if (c) {
        S.ctrl[p.t] = c.i;
        S.hold[p.t] = 1.2;
      }
    }
  }
  return [wx, wz];
}
/* 발을 뻗은 동안의 판정. 파울로 경기가 멈추면 true */
function tackle(S, p, dt) {
  const b = S.ball,
    q = owner(S);
  p.lunge -= dt;
  if (q && q.t !== p.t && q.i && q.dash > 0 && !p.stun && hyp(q.x - p.x, q.z - p.z) < 2) {
    p.lunge = p.slide = 0;
    p.stun = 0.8;
    p.act = { n: 'wrong', t: 0 };
    q.n.skill++;
    heat(S, q.t, 0.1);
    emit(S, { e: 'fooled', t: p.t, k: p.k, by: q.k });
    return false;
  }
  if (!q || q.t === p.t || !q.i || q.safe || q.fix) return false;
  const sl = p.slide > 0,
    // 공을 감싸는 상대의 등 뒤보다 공이 드러난 쪽에서 태클하는 편이 유리하다.
    shield = S.L[q.t].shield ?? 0,
    reach = easy(S, p.t) ? 0.35 * (1 - shield) : 0,
    r = (sl ? 1.75 : 1.5) + (p.ab.df - 3) * 0.06 + reach;
  if (min(hyp(q.x - p.x, q.z - p.z), hyp(b.x - p.x, b.z - p.z) + 0.15) >= r) return false;
  p.lunge = p.slide = 0;
  // 뒤에서 들어간 태클은 공을 못 뺏고 파울이 되기 쉽다
  const behind =
    sin(p.face) * sin(q.face) + cos(p.face) * cos(q.face) > 0.6 && (q.x - p.x) * sin(q.face) + (q.z - p.z) * cos(q.face) > 0.55;
  if (behind) {
    if (rnd(S) < (inBox(S, q.t, q.x, q.z) ? 0.22 : 0.42) * (sl ? 1.45 : 1) * (easy(S, p.t) ? 0.7 : 1)) {
      foul(S, p, q);
      return true;
    }
    p.stun = 0.35;
    emit(S, { e: 'slip', t: p.t, k: p.k });
    return false;
  }
  q.stun = 0.75;
  q.act = { n: 'hit', t: 0 };
  q.no = 0.8;
  b.shot = null;
  S.pass = null;
  if (!p.human && abs(b.z) > F.W - 7 && rnd(S) < 0.4) {
    // 옆줄 근처에서는 밖으로 걷어 낸다
    release(S, p, p.vx * 0.3, 1.5, sign(b.z) * 8);
    b.to = null;
  } else if (sl && rnd(S) < 0.4) {
    // 슬라이딩은 공만 걷어 낼 때도 있다
    release(S, p, sin(p.face) * 9, 1.5, cos(p.face) * 9);
    b.to = null;
  } else give(S, p);
  S.stat.tackles[p.t]++;
  p.n.tackle++;
  S.fire[q.t] = max(0, S.fire[q.t] - 0.05);
  heat(S, p.t, sl ? 0.12 : 0.08);
  emit(S, { e: 'tackle', t: p.t, k: p.k, sl });
  return false;
}
/* 몸 움직이기: 가속, 감속, 방향 전환에 한계가 있어 미끄러지거나 순간적으로 꺾이지 않는다 */
function drive(S, p, wx, wz, dt) {
  const sp = topSpeed(S, p) * (p.boost ? 1.22 : 1);
  let tx = wx * sp,
    tz = wz * sp,
    A = S.ev === 'ice' && p.i ? 7 : p.human ? 27 : 22,
    k = 11;
  if (p.dash > 0) {
    p.dash -= dt;
    tx = p.dx * 13.5;
    tz = p.dz * 13.5;
    A = 85;
    k = 30;
  } else if (p.lunge > 0) {
    const lv = p.slide > 0 ? 14.5 : 12.5;
    tx = sin(p.face) * lv;
    tz = cos(p.face) * lv;
    A = 85;
    k = 30;
  }
  const dx = tx - p.vx,
    dz = tz - p.vz,
    d = hyp(dx, dz);
  if (d > 1e-4) {
    // 빠르게 달릴수록 더 붙는 속도는 줄고, 멈추기는 조금 더 빠르다
    const v = hyp(p.vx, p.vz),
      up = dx * p.vx + dz * p.vz > 0,
      lim = A * (up ? max(0.45, 1.15 - v / 16) : 1.1) * dt,
      m = min(d * (1 - exp(-dt * k)), lim) / d;
    p.vx += dx * m;
    p.vz += dz * m;
  }
  p.x += p.vx * dt;
  p.z += p.vz * dt;
  if (abs(p.x) > F.L - 0.4) ((p.x = sign(p.x) * (F.L - 0.4)), (p.vx = 0));
  if (abs(p.z) > F.W - 0.4) ((p.z = sign(p.z) * (F.W - 0.4)), (p.vz = 0));
  if (p.lunge > 0 || p.dash > 0 || p.stun || p.dive) return;
  // 달릴 때는 가는 쪽을, 천천히 움직이거나 서 있을 때는 공을 본다
  const b = S.ball,
    v = hyp(p.vx, p.vz),
    has = b.owner === p.k,
    f = has ? (hyp(wx, wz) > 0.15 ? atan2(wx, wz) : p.face) : v > 2 ? atan2(p.vx, p.vz) : atan2(b.x - p.x, b.z - p.z);
  if (p.i || !has) p.face += clamp(wrap(f - p.face) * (1 - exp(-dt * (v > 2 || has ? 13 : 7))), -9 * dt, 9 * dt);
}
/* 몸싸움 때 두 사람 사이로 파고드는 속도만 없앤다. 옆으로 스쳐 가는
   움직임은 유지하고, 위치 보정은 서로 반씩 맡는다. 세트피스와 골키퍼는 고정. */
function push(S, dt) {
  for (let i = 0; i < N * 2; i++) {
    const p = S.P[i];
    if (p.off) continue;
    for (let j = i + 1; j < N * 2; j++) {
      const q = S.P[j], dx = q.x - p.x;
      if (dx > 1 || dx < -1 || q.off) continue;
      const dz = q.z - p.z, d2 = dx * dx + dz * dz;
      if (d2 >= 1) continue;
      const a = p.i && !p.fix ? 1 : 0, b = q.i && !q.fix ? 1 : 0;
      if (!(a + b)) continue;
      const vx = p.vx - q.vx, vz = p.vz - q.vz, d = sqrt(d2);
      let nx, nz;
      if (d > 1e-6) {
        nx = dx / d;
        nz = dz / d;
      } else {
        // 같은 자리에서 시작하면 직전 이동 방향을 복원한다. 정지한
        // 두 선수라면 등번호로 축을 정해 경기 난수열은 건드리지 않는다.
        const speed = hyp(vx, vz);
        const angle = (i * 31 + j) * 2.399963;
        nx = speed ? vx / speed : cos(angle);
        nz = speed ? vz / speed : sin(angle);
      }
      const closing = vx * nx + vz * nz;
      if (closing > 0) {
        // 달리는 선수는 방향 전환 가속도 한도 안에서 감속한다.
        const impulse = min(closing / (a + b), dt * 4);
        if (a) { p.vx -= nx * impulse; p.vz -= nz * impulse; }
        if (b) { q.vx += nx * impulse; q.vz += nz * impulse; }
      }
      const correction = min(0.32, (1 - d) * 0.9 / (a + b));
      if (a) {
        p.x = clamp(p.x - nx * correction, -F.L + 0.4, F.L - 0.4);
        p.z = clamp(p.z - nz * correction, -F.W + 0.4, F.W - 0.4);
      }
      if (b) {
        q.x = clamp(q.x + nx * correction, -F.L + 0.4, F.L - 0.4);
        q.z = clamp(q.z + nz * correction, -F.W + 0.4, F.W - 0.4);
      }
    }
  }
}
/* 몸싸움: 붙어서 달리면 느려지고, 밀리면 공이 옆으로 흐른다. 공이 발에서 멀어진 순간이 가장 위험하다 */
function duel(S, h, dt) {
  const b = S.ball;
  if (h.safe || h.dash > 0 || h.stun || S.calm) return false;
  for (const p of S.P) {
    if (p.t === h.t || !p.i || p.off || p.stun || p.cool > 1 || hyp(p.x - h.x, p.z - h.z) > 1.35) continue;
    h.jam = p.jam = 0.18;
    const far = hyp(b.x - h.x, b.z - h.z) > 1 && hyp(b.x - p.x, b.z - p.z) < 1.1,
      me = p.human ? (easy(S, p.t) ? 1.1 : 0.6) : S.L[p.t].tackle,
      r =
        me *
        (h.human ? (easy(S, h.t) ? 0.35 : 0.75) : 1.05 - S.L[h.t].u * 0.35) *
        (1 + (p.ab.df - h.ab.sp) * 0.08) *
        (far ? 2.4 : 1 - (S.L[h.t].shield ?? 0));
    if (rnd(S) < r * dt) {
      const a = atan2(b.x - h.x, b.z - h.z) + (rnd(S) < 0.5 ? 1 : -1) * (0.5 + rnd(S) * 0.6);
      release(S, h, h.vx * 0.5 + sin(a) * 6.5, 0.8, h.vz * 0.5 + cos(a) * 6.5);
      h.no = 0.55;
      p.no = 0;
      b.to = null;
      S.pass = null;
      S.stat.tackles[p.t]++;
      heat(S, p.t, 0.04);
      emit(S, { e: 'duel', t: p.t, k: p.k, on: h.k });
      return true;
    }
  }
  return false;
}
/* 드리블: 공을 조금 앞으로 밀어 놓고 따라가 다시 건드린다. 빠를수록 멀리 친다. p.touch 는 건드린 횟수 */
function carry(S, h, dt) {
  const b = S.ball,
    th = S.sp?.type === 'throw',
    v = hyp(h.vx, h.vz),
    P = 0.44;
  let y = R0;
  if (th || !h.i) {
    h.td += ((th ? 0.15 : 0.5) - h.td) * min(1, dt * 14);
    h.ta = turn(h.ta, h.face, dt * 14);
    y = th ? 2.5 : 1.3;
  } else {
    h.tp += dt / P;
    if (h.tp >= 1) {
      if (v > 1.5) {
        h.tp = 0;
        h.touch++;
        h.foot = h.touch & 1;
        h.amp = min(1.05, v * (h.run ? 0.1 : 0.075));
      } else h.amp = 0;
    }
    const u = min(1, h.tp),
      // 치는 순간 빨리 나가고 천천히 따라잡힌다
      w = u < 0.38 ? sin((u / 0.38) * PI * 0.5) : 0.5 + 0.5 * cos(((u - 0.38) / 0.62) * PI),
      goal = 0.6 + (h.amp || 0) * w;
    h.td += (goal - h.td) * min(1, dt * 16);
    const spin = h.act?.n === 'spin' && h.act.t < 0.42 ? ((h.act.s * h.act.t) / 0.42) * 2 * PI : 0;
    h.ta = spin ? h.face + spin : turn(h.ta, h.face, dt * (11 - v * 0.4));
  }
  const x = clamp(h.x + sin(h.ta) * h.td, -F.L + 0.35, F.L - 0.35),
    z = th ? h.z + cos(h.ta) * h.td : clamp(h.z + cos(h.ta) * h.td, -F.W + 0.35, F.W - 0.35);
  b.vx = h.vx;
  b.vz = h.vz;
  b.vy = 0;
  // 멀리서 발에 걸린 공도 한 번에 붙지 않고 끌려온다
  const far = hyp(x - b.x, z - b.z),
    q = far > 32 * dt ? (32 * dt) / far : 1;
  b.x += (x - b.x) * q;
  b.z += (z - b.z) * q;
  b.y += (y - b.y) * min(1, dt * 18);
  b.to = null;
}
/* 흐르는 공을 잡는다. 가까운 선수부터 본다 */
function collect(S) {
  const b = S.ball,
    s = b.shot,
    v = hyp(b.vx, b.vz);
  let c = null,
    cd = 1e9;
  for (const p of S.P) {
    if (p.no || p.stun || p.off || (s && p.i && b.free < (s.kind === 'weak' ? 0.7 : 1.6))) continue;
    const mine = b.to === p.k,
      cx = b.cross && mine,
      d = hyp(p.x - b.x, p.z - b.z),
      r = (p.i ? (cx ? 1.7 : mine ? 1.45 : 1.1) : p.dive && !p.dive.react ? 1.5 : 1.3) * (S.ev === 'giant' && s ? 0.72 : 1);
    if (d >= r || d >= cd || b.y >= (p.i ? (cx ? 2.8 : 1.9) : s?.kind === 'ace' ? 2.45 : 2.9) || (cx && b.vy > 0)) continue;
    // 가로채기: 빠른 공은 놓치기도 한다(한 패스에 한 번만 시도)
    if (p.i && !s && b.to != null && S.P[b.to].t !== p.t && v > 9) {
      if (b.miss?.includes(p.k)) continue;
      const u = hum(S, p.t)
        ? easy(S, p.t) ? 0.82 - 0.2 * resistance(S, 1 - p.t) : 0.65
        : (0.3 + S.L[p.t].u * 0.42) * (easy(S, 1 - p.t) ? 0.55 + 0.58 * resistance(S, p.t) : 1);
      if (rnd(S) > u) {
        (b.miss ??= []).push(p.k);
        if (rnd(S) < 0.4) {
          // 발끝에 맞고 굴절된다
          const a = atan2(b.vx, b.vz) + (rnd(S) - 0.5) * 2.2,
            w = v * (0.45 + rnd(S) * 0.4);
          Object.assign(b, { vx: sin(a) * w, vz: cos(a) * w, vy: 2, to: null, cross: false, last: p.t, from: p.k });
          S.pass = null;
          p.no = 0.4;
          return;
        }
        continue;
      }
    }
    c = p;
    cd = d;
  }
  if (!c) return;
  const p = c;
  if (s && !p.i && p.t !== s.t) return saved(S, p);
  const same = S.pass && S.P[S.pass.from].t === p.t,
    from = S.pass && S.P[S.pass.from].t,
    x = b.cross;
  if (!same || p.k === S.pass.from) S.pass = null;
  else {
    if (S.pass.back && S.pass.to === p.k) {
      S.stat.oneTwos[p.t]++;
      heat(S, p.t, 0.16);
      emit(S, { e: 'oneTwo', t: p.t, k: p.k, from: S.pass.from });
    }
    S.pass.back = false;
    S.pass.to = p.k;
    if (p.i) heat(S, p.t, 0.025);
  }
  if (p.i && from != null && from !== p.t && b.to != null) {
    S.stat.cuts[p.t]++;
    heat(S, p.t, 0.05);
    emit(S, { e: 'cut', t: p.t, k: p.k });
  }
  b.shot = null;
  b.to = null;
  b.curve = 0;
  b.cross = false;
  give(S, p);
  p.hold = 0;
  p.rn = 0;
  p.think = 0.22;
  const buf = p.buf;
  p.buf = null;
  if (!p.i) return emit(S, { e: 'catch', t: p.t, k: p.k });
  // 띄운 공을 골문 앞에서 받으면 헤딩 기회
  if (
    x &&
    same &&
    F.L - p.x * dir(S, p.t) < 13 &&
    abs(p.z) < 9 &&
    (hum(S, p.t) || (S.T > S.next[p.t] && rnd(S) < S.L[p.t].shoot))
  ) {
    if (!hum(S, p.t)) S.next[p.t] = S.T + gapOf(S, p.t) * (0.8 + rnd(S) * 0.5);
    return wantShot(S, p, 0, 'head');
  }
  // 원터치
  if (buf && p.human) {
    if (buf.n === 'a') return wantShot(S, p, buf.z);
    pass(S, p, buf.x, buf.z, { thru: buf.n === 'b2', one: true, targetK: buf.targetK, overlap: buf.overlap });
  } else if (!p.human && !hum(S, p.t) && same && !S.calm && rnd(S) < 0.12 + S.L[p.t].u * 0.25) {
    const B = pick(S, p, 0, 0, { ai: true });
    if (B && B.open > 2.2 && (B.x - p.x) * dir(S, p.t) > 2) send(S, p, B, { one: true });
  }
}
function saved(S, p) {
  const b = S.ball,
    s = b.shot,
    d = dir(S, s.t),
    loose = () => {
      S.reb = 2.6;
      S.rebT = s.t;
      let q = null,
        m = 1e9;
      for (const o of S.P)
        if (o.t === s.t && o.i && !o.off) {
          const e = hyp(o.x - b.x, o.z - b.z);
          if (e < m) ((m = e), (q = o));
        }
      const T = 0.8;
      if (q) {
        b.vx = clamp((q.x - b.x) / T, -11, 11) + (rnd(S) - 0.5) * 4;
        b.vz = clamp((q.z - b.z) / T, -11, 11) + (rnd(S) - 0.5) * 5;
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
  b.miss = null;
  S.pass = null;
  b.x = clamp(b.x, -F.L + 0.4, F.L - 0.4);
  const pen = s.how === 'pen';
  if (s.kind !== 'weak' && !pen && rnd(S) < 0.3) {
    const q = sign(b.z || rnd(S) - 0.5);
    b.vx = d * 3.2;
    b.vz = q * 10;
    b.vy = 5.5;
    b.last = p.t;
    p.no = 1.2;
    b.free = 0;
    b.to = null;
    return;
  }
  // 쉬움: 약한 슛도 자주 흘러나와 한 번 더 기회가 온다
  if (!pen && rnd(S) < (s.kind !== 'weak' ? 0.55 : easy(S, s.t) ? 0.7 : 0)) {
    b.vx = -d * (6 + rnd(S) * 4);
    b.vz = (rnd(S) - 0.5) * 13;
    b.vy = 3.6;
    b.last = p.t;
    p.no = 0.6;
    b.free = 0;
    b.to = null;
    loose();
    return;
  }
  b.to = null;
  b.cross = false;
  give(S, p);
  p.hold = 0;
  p.think = 0.25;
  emit(S, { e: 'catch', t: p.t, k: p.k });
}
function lunge(S, p) {
  const o = owner(S),
    b = S.ball,
    tx = o && o.t !== p.t ? o : b;
  if (hyp(tx.x - p.x, tx.z - p.z) < 4.5) p.face = atan2(tx.x + (tx.vx || 0) * 0.1 - p.x, tx.z + (tx.vz || 0) * 0.1 - p.z);
  p.lunge = 0.24;
  p.cool = p.human ? 0.95 : 1.7;
  p.act = { n: 'tackle', t: 0 };
}
function fly(S, dt) {
  const b = S.ball,
    G = grav(S),
    r = R0,
    path = b.shot?.path;
  if (path) {
    // 정해진 길을 따라간다. 바람이나 달나라 규칙에도 흔들리지 않는다
    const x = b.x,
      y = b.y,
      z = b.z;
    path.u = min(1, path.u + dt / path.T);
    [b.x, b.y, b.z] = at(path, path.u);
    b.y = max(r, b.y);
    if (path.u < 1 || !b.vx) {
      b.vx = (b.x - x) / dt;
      b.vy = (b.y - y) / dt;
      b.vz = (b.z - z) / dt;
    }
    if (path.u >= 1 && b.shot.res === 'goal') score(S, b.x > 0 ? 1 : -1);
    return;
  }
  b.vy -= G * dt;
  if (S.ev === 'wind' && b.y > 0.4) b.vz -= 4 * dt;
  if (b.curve && b.shot) b.vz += b.curve * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;
  if (b.y < r) {
    b.y = r;
    b.vy = b.vy < -2 ? -b.vy * 0.5 : 0;
    const f = exp(-dt * FR);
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
  if (abs(b.x) > F.L) {
    // 골라인을 지난 바로 그 자리에서 판정한다
    const s = sign(b.x),
      u = abs(b.vx) > 0.1 ? min(dt, (abs(b.x) - F.L) / abs(b.vx)) : 0,
      z = b.z - b.vz * u,
      y = max(r, b.y - b.vy * u);
    if (b.shot && ((abs(abs(z) - F.GW) < 0.26 && y < F.GH + 0.2) || (abs(y - F.GH) < 0.24 && abs(z) < F.GW))) {
      const t = b.shot.t;
      emit(S, { e: 'post', t, k: b.shot.k });
      b.shot = null;
      b.curve = 0;
      b.x = s * (F.L - 0.05);
      b.z = z;
      b.vx *= -0.5;
      b.vz = b.vz * 0.5 - sign(z) * 2;
      b.vy = abs(b.vy) * 0.3 + 2;
      b.free = 0;
      S.reb = 2.4;
      S.rebT = t;
      return;
    }
    if (abs(z) < F.GW - 0.1 && y < F.GH - 0.1) {
      b.z = clamp(b.z, -F.GW + r, F.GW - r);
      return score(S, s);
    }
    const t = s * S.flip > 0 ? 0 : 1,
      sh = b.shot;
    if (sh) emit(S, { e: 'wide', t: sh.t, k: sh.k });
    b.shot = null;
    if (b.last === t) goalKick(S, 1 - t);
    else corner(S, t, b.z < 0 ? -1 : 1);
    return;
  }
  if (abs(b.z) > F.W + 0.3) throwIn(S, 1 - b.last, clamp(b.x, -F.L + 1.5, F.L - 1.5), sign(b.z));
}
/* side: 공이 들어간 골대(+1 또는 -1) */
function score(S, side) {
  const t = side * S.flip > 0 ? 0 : 1;
  if (S.goalQuiz && hum(S, t)) {
    S.pendingGoal = { side, t };
    S.phase = 'confirm';
    return;
  }
  awardGoal(S, side);
}

// Keep the ball and assist intact until a single verdict commits the goal.
export function confirmGoal(S, correct) {
  if (S.phase !== 'confirm' || !S.pendingGoal) return false;
  const { side, t } = S.pendingGoal;
  S.pendingGoal = null;
  if (correct === true) awardGoal(S, side);
  else {
    if (S.ball.shot) S.stat.on[t]++;
    goalKick(S, 1 - t, true);
  }
  return true;
}
function awardGoal(S, side) {
  const b = S.ball,
    t = side * S.flip > 0 ? 0 : 1,
    pt = S.ev === 'gold' ? 2 : 1,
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
  const g = { t, pt, own, k, as, kind: b.shot?.kind, ultra: !!b.shot?.ultra, how: b.shot?.how, chain: b.shot?.chain, min: minute(S) };
  S.goalLog.push(g);
  S.fire[1 - t] *= 0.6;
  heat(S, t, 0.12);
  S.phase = 'goal';
  S.t = 0;
  b.shot = null;
  b.to = null;
  emit(S, { e: 'goal', ...g });
}
function keeper(S, p, dt) {
  const b = S.ball,
    s = dir(S, p.t),
    gx = -F.L * s,
    o = owner(S);
  if (o === p) {
    p.hold += dt;
    // 잡은 뒤에는 동료가 벌려 설 시간을 주고, 가장 비어 있는 동료에게 던진다
    if (p.hold > 1.25) {
      p.dive = null;
      const B = pick(S, p, s, 0, { ai: true });
      if (B) send(S, p, B);
    }
    p.face = turn(p.face, atan2(s, 0), dt * 6);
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
      top = d.fast ? 15 : 7.4 * (1 + (p.ab.df - 3) * 0.04) * S.L[p.t].dive;
    d.v = min(top, (d.v ?? 2) + 90 * dt);
    p.z += clamp(dz, -d.v * dt, d.v * dt);
    return [0, 0];
  }
  // 공과 골문 사이 각을 좁혀 선다
  const bd = hyp(b.x - gx, b.z),
    out = clamp(4.2 - bd * 0.03, 1.2, 4) * (bd < 9 ? bd / 9 : 1);
  let tx = gx + s * max(0.9, out * ((b.x - gx) / (s * (bd || 1)) > 0 ? 1 : 0.4)),
    tz = clamp((b.z / (bd || 1)) * out * 1.5, -3, 3);
  // 골문 앞에 흐른 공은 상대보다 먼저 닿을 수 있을 때만 나간다
  if (!o && !b.shot && !b.cross && (b.x - gx) * s < 12 && abs(b.z) < 14) {
    const w = meet(S, p, 7);
    let first = true;
    for (const q of S.P)
      if (q.t !== p.t && q.i && !q.off && !q.stun && hyp(q.x - w[0], q.z - w[1]) / 8.5 < w[2] - 0.1) {
        first = false;
        break;
      }
    if (first && (b.last !== p.t || b.to == null || S.P[b.to].i === 0)) return go(p, w[0], w[1], 1, 0.1);
  }
  // 바로 앞까지 몰고 온 공은 덮친다
  if (
    o &&
    o.t !== p.t &&
    o.i &&
    !o.safe &&
    !p.no &&
    hyp(b.x - p.x, b.z - p.z) < 1.7 &&
    rnd(S) < (easy(S, o.t) ? 0.8 : 2.2) * dt
  ) {
    give(S, p);
    p.hold = 0;
    p.n.save++;
    S.pass = null;
    emit(S, { e: 'catch', t: p.t, k: p.k });
    return [0, 0];
  }
  const w = go(p, tx, tz, 0.9, 0.25);
  p.face = turn(p.face, atan2(b.x - p.x, b.z - p.z), dt * 8);
  return w;
}
/* 사람이 조종하지 않는 선수의 판단. 슛 문제가 시작되면 null */
function brain(S, p, dt) {
  const b = S.ball,
    s = dir(S, p.t),
    o = owner(S),
    L = S.L[p.t],
    ai = !hum(S, p.t);
  if (o === p) {
    p.think -= dt;
    p.hold += dt;
    const gd = hyp(F.L * s - p.x, p.z),
      near = nearFoe(S, p, true);
    p.want = near > 3 && gd > 9;
    if (ai && !S.calm && near < 2.3 && !p.sk && rnd(S) < L.trick * dt * 2) trick(S, p);
    if (ai && p.think <= 0) {
      p.think = L.think + rnd(S) * 0.3;
      const X = p.x * s,
        may = S.T > S.next[p.t] && !S.calm && (!S.goalQuiz || (gd < 19 && (p.hold > .72 || gd < 7)));
      if (may && rnd(S) < (gd < 13 ? 0.85 : gd < 20 ? 0.45 : gd < 25 ? 0.12 * L.u * (0.25 + 1.5 * (L.long ?? 0.5)) : 0) * L.shoot) {
        S.next[p.t] = S.T + gapOf(S, p.t) * (0.8 + rnd(S) * 0.5);
        wantShot(S, p, rnd(S) < 0.5 ? 1 : -1);
        return null;
      }
      // 문제 없이 바로 때리는 중거리 슛
      if (!may && !S.goalQuiz && !S.calm && gd > 10 && gd < 25 && near > 1.8 && rnd(S) < (0.06 + 0.16 * L.u) * (hum(S, 1 - p.t) ? 0.75 : 1)) {
        S.ask = { t: p.t, k: p.k, how: 'far', aim: rnd(S) < 0.5 ? 1 : -1 };
        resolveAsk(S, 'good');
        return null;
      }
      if (abs(p.z) > 10 && X > F.L - 15 && rnd(S) < 0.4 + 0.5 * (L.wide ?? 0.5)) {
        pass(S, p, 0, 0, { cross: true });
        return [0, 0];
      }
      if (S.calm && near > 3) return [0, 0];
      const tired = p.hold > 2.6 ? 0.3 : 0,
        T = pick(S, p, 0, 0, { ai: true, thru: true });
      if (T && T.q.rn > 0 && T.open > 1.4 && rnd(S) < 0.25 + L.u * 0.4) {
        send(S, p, T);
        return [0, 0];
      }
      const B = pick(S, p, 0, 0, { ai: true });
      if (B) {
        const fwd = (B.x - p.x) * s > 3;
        const quickPass = (L.shield ?? 0) * (near < 4 ? 0.45 : 0.13);
        if (rnd(S) < (near < 3 ? 0.62 : fwd && B.open > 2 ? 0.34 : 0.1) + tired + quickPass && (B.open > 1 || near < 2)) {
          send(S, p, B);
          return [0, 0];
        }
      }
      // 문제를 낼 차례가 아닌데 골문 앞이면 뒤로 돌려 다시 만든다
      if (!may && gd < 11 && B && rnd(S) < 0.6) {
        const C = pick(S, p, -s, p.z > 0 ? -0.6 : 0.6);
        if (C) {
          send(S, p, C);
          return [0, 0];
        }
      }
    }
    p.dt = (p.dt || 0) - dt;
    if (p.dt <= 0) {
      p.dt = 0.12;
      p.dg = steer(S, p);
    }
    p.da = turn(p.da, p.dg, dt * 5);
    const m = gd < 7 ? 0.45 : 1;
    return [sin(p.da) * m, cos(p.da) * m];
  }
  if (
    S.reb &&
    S.rebT === p.t &&
    !o &&
    (ai || (!S.goalQuiz && easy(S, p.t))) &&
    !p.stun &&
    hyp(p.x - b.x, p.z - b.z) < 1.9 &&
    F.L - p.x * s < 20 &&
    rnd(S) < (ai ? 0.8 + 2.2 * L.u : 1.6) * dt
  ) {
    quick(S, p, rnd(S) - 0.5);
    return null;
  }
  if (p.job === 'ball' && !o) {
    const w = meet(S, p, topSpeed(S, p) * 1.1);
    p.want = hyp(w[0] - p.x, w[1] - p.z) > 3;
    return go(p, w[0], w[1], 1, 0.15);
  }
  if (S.sp?.type === 'corner') return [0, 0];
  if (b.cross && !p.rn && abs(p.x) > F.L - 16 && b.x * p.x > 0) return go(p, p.x * 0.7 + p.tx * 0.3, p.z * 0.7 + p.tz * 0.3, 0.6);
  if (p.job === 'press' && o && !S.sp) {
    const d = hyp(o.x - p.x, o.z - p.z),
      mine = ai || S.ctrl[p.t] === p.i,
      bh = sin(o.face) * (o.x - p.x) + cos(o.face) * (o.z - p.z) > 0.5,
      X = b.x * s;
    if (
      d < 2.4 &&
      !p.cool &&
      !o.fix &&
      rnd(S) <
        L.tackle * (mine ? 1 : 0.4) * (o.dash > 0 ? 1.6 : 1) * dt * 2.4 * (bh ? (inBox(S, o.t, o.x, o.z) ? 0 : 1 - L.clean) : 1)
    ) {
      if (L.u > 0.75 && d > 1.6 && !bh && rnd(S) < 0.3) slide(S, p);
      else lunge(S, p);
    }
    // 느슨한 팀은 달려들지 않고 앞을 막고 물러난다. 상대 진영 깊은 곳에서도 마찬가지
    const contain = !p.t && S.tactic === 'counter' && X > -9,
      lax = contain ? 2.2 : ai ? clamp(0.62 - L.u, 0, 0.5) * 4.5 + (X > 16 ? (L.press ? 0.6 : 2.5) : 0) : 0,
      gx = -F.L * s - o.x,
      l = hyp(gx, o.z) || 1,
      gap = bh ? -1 : 0.8 + lax,
      x = o.x + (bh ? sin(o.face) * 1.6 : (gx / l) * gap) + o.vx * 0.2,
      z = o.z + (bh ? cos(o.face) * 1.6 : (-o.z / l) * gap) + o.vz * 0.2;
    p.want = hyp(x - p.x, z - p.z) > (contain ? 7 : ai && L.u < 0.45 ? 4.5 : 2);
    return go(p, x, z, 1, 0.15);
  }
  // 프리킥을 찰 때까지 벽과 공격수는 자리를 지킨다
  if (S.sp && p.go) return go(p, p.go[0], p.go[1], 1, 0.2);
  // 나머지는 정해진 자리로. 가까우면 걷고 멀면 뛴다
  const d = hyp(p.tx - p.x, p.tz - p.z);
  if (p.rest && d < 1.7) return [0, 0];
  p.rest = d < 0.7;
  if (p.rest) return [0, 0];
  const back = (p.x - p.tx) * s > 6 && o && o.t !== p.t;
  p.want = (p.job === 'run' && d > 3) || (p.rn > 0 && d > 2) || (back && d > 8) ||
    (p.job === 'cover' && d > 6) || (p.job === 'trap' && d > 2);
  return go(p, p.tx, p.tz, p.want || p.job === 'run' ? 1 : clamp(0.28 + d * 0.085, 0.34, 0.95), 0.5);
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
/* 순간 이동(코너킥, 페널티: 화면이 카메라를 끊는 장면). 그 밖에는 p.go 로 뛰어가게 한다 */
const place = (S, p, x, z, fx, fz) => {
  p.x = p.tx = clamp(x, -F.L + 0.4, F.L - 0.4);
  p.z = p.tz = clamp(z, -F.W + 0.4, F.W - 0.4);
  p.vx = p.vz = 0;
  p.go = null;
  p.face = atan2((fx ?? S.ball.x) - p.x, (fz ?? S.ball.z) - p.z);
};
/* 경기가 멈춘 동안 선수들이 자리를 찾아 뛰어간다. 찰 사람이 다 왔으면 true */
function walk(S, dt) {
  const b = S.ball,
    tk = S.sp ? S.P[S.sp.k] : null;
  if (S.fresh) {
    for (const p of S.P) if (!p.off) drive(S, p, 0, 0, dt);
    return true;
  }
  for (const t of [0, 1])
    if ((S.plan[t].t -= dt) <= 0) {
      S.plan[t].t = 0.12;
      plan(S, t);
    }
  let ready = true;
  for (const p of S.P) {
    if (p.act && (p.act.t += dt) > 1) p.act = null;
    if (p.off) {
      // 퇴장한 선수는 옆줄로 걸어 나간다
      const d = F.W + 1.1 - abs(p.z);
      if (d > 0) p.z += sign(p.z || 1) * min(d, 9 * dt);
      continue;
    }
    const hurt = p.act?.n === 'hit',
      [x, z, fx, fz] = p.go || [p.tx, p.tz, b.x, b.z],
      c = p === tk,
      still = S.sp?.type === 'corner' || S.sp?.type === 'pen';
    const d = hyp(x - p.x, z - p.z);
    if (!still && !hurt) {
      const w = go(p, x, z, c || p.go ? 1.1 : clamp(0.3 + d * 0.08, 0.35, 0.9), c ? 0.12 : 0.5);
      drive(S, p, w[0], w[1], dt);
    } else drive(S, p, 0, 0, dt);
    if (c && d > 0.35 && !still) ready = false;
    if (p.go && d < 0.8) p.face = turn(p.face, atan2(fx - p.x, fz - p.z), dt * 9);
    // 상대는 공에서 떨어진다
    if (tk && p.t !== tk.t && p.i && !p.go && !still) {
      const e = hyp(p.x - b.x, p.z - b.z) || 1;
      if (e < 4.2) ((p.x += ((p.x - b.x) / e) * dt * 5), (p.z += ((p.z - b.z) / e) * dt * 5));
    }
  }
  if (S.sp?.type !== 'corner' && S.sp?.type !== 'pen') push(S, dt);
  return ready;
}
function dead(S, type, k, { fix = 0, pre = 0.05, shoot = false } = {}) {
  const p = S.P[k],
    b = S.ball;
  S.phase = 'kick';
  S.fresh = false;
  S.pre = pre;
  S.sp = { type, k, shoot, x: b.x, z: b.z };
  S.pass = null;
  b.owner = k;
  b.last = p.t;
  S.ctrl[p.t] = p.i;
  p.fix = hum(S, p.t) ? fix + 4 : fix + 0.5;
  p.safe = 6;
}
function goalKick(S, t, disallowed = false) {
  clean(S, true);
  const s = dir(S, t),
    g = S.P[t * N];
  spotBall(S, (-F.L + SMALL[0] - 0.6) * s, 0);
  g.go = [(-F.L + SMALL[0] - 1.3) * s, 0, 0, 0];
  S.ball.owner = g.k;
  S.ball.last = t;
  S.sp = null;
  S.phase = 'kick';
  S.fresh = false;
  S.pre = 0.9;
  emit(S, { e: 'goalkick', t, disallowed });
}
const any = (S, t) => S.P.some((p) => p.t === t && p.i && !p.off);
export function throwIn(S, t, x, sd) {
  if (!any(S, t)) t = 1 - t;
  clean(S, true);
  S.stat.throws[t]++;
  const k = S.P.filter((p) => p.t === t && p.i && !p.off).sort(
    (p, q) => hyp(p.x - x, p.z - sd * F.W) - hyp(q.x - x, q.z - sd * F.W),
  )[0];
  spotBall(S, x, sd * (F.W - 0.1));
  k.go = [x, sd * (F.W - 0.4), x, 0];
  dead(S, 'throw', k.k, { fix: 0.4, pre: 0.35 });
  emit(S, { e: 'throw', t, k: k.k });
}
export function corner(S, t, sd) {
  if (!any(S, t)) return goalKick(S, 1 - t);
  clean(S);
  const s = dir(S, t),
    // 키커는 미드필더부터 돌아가며, 골문 앞에는 공격수와 키 큰 수비수가 간다
    A = S.P.filter((p) => p.t === t && p.i && !p.off).sort((p, q) => slot(S, q)[2] - slot(S, p)[2]),
    D = S.P.filter((p) => p.t !== t && p.i && !p.off).sort((p, q) => slot(S, p)[2] - slot(S, q)[2]),
    M = A.filter((p) => slot(S, p)[3] === 'M'),
    k = (M.length ? M : A)[S.stat.corner[t]++ % (M.length || A.length)],
    put = (p, x, z) => place(S, p, x * s, z, F.L * s, sd * F.W),
    L = F.L;
  spotBall(S, (L - 0.4) * s, sd * (F.W - 0.4));
  A.filter((p) => p !== k).forEach((p, i) =>
    put(
      p,
      ...[
        [L - 5, sd * 2.6],
        [L - 7.5, -sd * 2.2],
        [L - 10, sd * 0.6],
        [L - 7, -sd * 6.5],
        [L - 13, sd * 5],
        [L - 16, -sd * 4],
        [L - 9, sd * 13],
        [L - 34, -sd * 6],
        [L - 34, sd * 6],
      ][i],
    ),
  );
  put(S.P[(1 - t) * N], L - 1.1, sd * 0.4);
  D.forEach((p, i) =>
    put(
      p,
      ...[
        [L - 3.6, sd * 3.8],
        [L - 4.2, sd * 1],
        [L - 6, -sd * 1.2],
        [L - 5.6, -sd * 5.4],
        [L - 8.6, sd * 1.8],
        [L - 8.8, -sd * 3.6],
        [L - 11.5, sd * 6.4],
        [L - 14, -sd * 2],
        [L - 15.5, sd * 1.5],
        [L - 27, 0],
      ][i],
    ),
  );
  put(S.P[t * N], -L + 3, 0);
  place(S, k, (L - 0.4) * s, sd * (F.W - 0.4), (L - 7) * s, 0);
  dead(S, 'corner', k.k, { fix: 0.6, pre: 0.6 });
  emit(S, { e: 'corner', t, k: k.k, cut: true });
}
/* p 가 q 에게 파울. 사람 팀의 파울은 영어 찬스(var)로 멈춘다 */
export function foul(S, p, q) {
  const pen = inBox(S, q.t, q.x, q.z),
    card = pen || (p.fc || 0) >= 1,
    v = { t: p.t, k: p.k, on: q.k, pen, card, x: q.x, z: q.z };
  p.lunge = p.slide = 0;
  if (hum(S, p.t) && !S.calm && !S.goalQuiz) {
    S.phase = 'var';
    S.var = v;
    q.act = { n: 'hit', t: 0 };
    emit(S, { e: 'var', t: p.t, k: p.k, on: q.k, pen, card });
    return;
  }
  award(S, p, q, v);
}
function award(S, p, q, { pen, card, x, z }) {
  const t = q.t,
    s = dir(S, t),
    D = hyp(F.L * s - x, z);
  S.stat.fouls[p.t]++;
  S.foul[p.t]++;
  p.fc = (p.fc || 0) + 1;
  emit(S, { e: 'foul', t: p.t, k: p.k, on: q.k, pen });
  clean(S, true);
  q.act = { n: 'hit', t: 0 };
  if (card) {
    p.yel++;
    p.fc = 0;
    S.stat.yellow[p.t]++;
    const red = p.yel >= 2;
    emit(S, { e: 'card', t: p.t, k: p.k, red });
    if (red && S.P.filter((o) => o.t === p.t && o.i && !o.off).length > 7) {
      p.yel = 0;
      p.off = 20;
    }
  }
  if (pen) return penalty(S, t, q.k);
  const shoot = D < 27 && x * s > 8,
    gx = F.L * s;
  x = clamp(x, -F.L + 1.5, F.L - 1.5);
  z = clamp(z, -F.W + 1, F.W - 1);
  spotBall(S, x, z);
  const a = atan2(gx - x, -z);
  q.go = [x - sin(a) * 0.6, z - cos(a) * 0.6, gx, 0];
  if (shoot) {
    // 벽 세 명은 공과 골문 사이에, 공격수들은 골문 앞으로
    S.P.filter((o) => o.t !== t && o.i && !o.off)
      .sort((a, b) => hyp(a.x - x, a.z - z) - hyp(b.x - x, b.z - z))
      .slice(0, 3)
      .forEach((o, i) => (o.go = [x + sin(a) * 6 + cos(a) * (i - 1) * 1.05, z + cos(a) * 6 - sin(a) * (i - 1) * 1.05, x, z]));
    S.P.filter((o) => o.t === t && o.i && !o.off && o !== q && slot(S, o)[2] > 0.5)
      .slice(-4)
      .forEach((o, i) => (o.go = [gx - s * 9.5, (i - 1.5) * 5.4, gx, 0]));
  }
  S.P[(1 - t) * N].go = [gx - s * 1.2, clamp(z * 0.08, -1, 1), x, z];
  dead(S, 'free', q.k, { fix: 0.5, pre: card ? 2.2 : 1.4, shoot });
}
export function penalty(S, t, k) {
  clean(S);
  const s = dir(S, t),
    p = S.P[k],
    n = [0, 0];
  spotBall(S, (F.L - SPOT) * s, 0);
  // 나머지는 벌칙 구역 밖에 두 팀이 섞여 선다
  for (const q of S.P)
    if (!q.off && q.k !== k) {
      if (q.i) {
        const a = q.t === t ? 0 : 1,
          i = n[a]++;
        if (i < 6) place(S, q, (F.L - BOX[0] - 1.4 - (i & 1) * 1.3) * s, (i - 2.5) * 4 + (a ? 1.9 : 0) - 1, F.L * s, 0);
        else place(S, q, (F.L - BOX[0] - 14 - i) * s, (i - 7.5) * 8 + (a ? 2 : -2), F.L * s, 0);
      } else place(S, q, (q.t === t ? -F.L + 3 : F.L - 0.5) * s, 0, 0, 0);
    }
  place(S, p, (F.L - SPOT - 1.4) * s, 0, F.L * s, 0);
  dead(S, 'pen', k, { fix: 9, pre: 2.4 });
  emit(S, { e: 'penalty', t, k, cut: true });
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
/* 뭉침 정도: 공에서 r 미터 안의 필드 선수 수(적을수록 넓게 선다) */
export const crowd = (S, r = 5) => {
  let n = 0;
  for (const p of S.P) if (p.i && !p.off && hyp(p.x - S.ball.x, p.z - S.ball.z) < r) n++;
  return n;
};
