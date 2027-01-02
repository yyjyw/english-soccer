// 움직임: 동작 자료를 읽어 섞고, 튀지 않게 잇고(관성 보간), 발을 땅에 붙인다(IK). three.js 없이 숫자만 다룬다.
// 단위는 몸 기준 미터(키 1.75), 화면 크기는 scale 로 곱한다. 모든 스프링은 정확한 해를 써서 60/120Hz 결과가 같다.
import { MO, MOB } from './motion.js';
const { min, max, abs, sin, cos, PI, atan2, hypot, exp, sqrt, sign, floor } = Math,
  cl = (v, a, b) => (v < a ? a : v > b ? b : v),
  ss = (a, b, v) => ((v = cl((v - a) / (b - a), 0, 1)), v * v * (3 - 2 * v)),
  wrap = (a) => a - 2 * PI * floor((a + PI) / (2 * PI)),
  fr = (x) => x - floor(x);
export const BN = (
  'Hips Spine Spine1 Chest Neck Head ClavL ArmL ForeL HandL ClavR ArmR ForeR HandR ' +
  'LegL ShinL FootL ToeL LegR ShinR FootR ToeR'
).split(' ');
export const BI = Object.fromEntries(BN.map((b, i) => [b, i]));
const NB = 22,
  PAR = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 3, 10, 11, 12, 0, 14, 15, 16, 0, 18, 19, 20],
  MIR = BN.map((b) =>
    /^(Clav|Arm|Fore|Hand|Leg|Shin|Foot|Toe)[LR]$/.test(b) ? BI[b.slice(0, -1) + (b.at(-1) === 'L' ? 'R' : 'L')] : BI[b],
  );
// ── 동작 자료 ──
const CL = {};
{
  const s = atob(MOB),
    u = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  for (const [k, c] of Object.entries(MO)) {
    const a = (o, n) => new Int16Array(u.buffer.slice(c.o + o, c.o + o + n));
    CL[k] = {
      ...c,
      name: k,
      q: a(0, c.n * 176),
      h: a(c.n * 176, c.n * 6),
      r: a(c.n * 182, c.n * 4),
      dur: (c.loop ? c.n : c.n - 1) / c.fps,
      ct: c.ct || [[], []],
    };
  }
}
export const clips = CL;
// ── 사원수(배열의 o 자리에서 x,y,z,w) ──
const mul = (r, a, i, b, j, k = 0) => {
  const ax = a[i],
    ay = a[i + 1],
    az = a[i + 2],
    aw = a[i + 3],
    bx = b[j],
    by = b[j + 1],
    bz = b[j + 2],
    bw = b[j + 3];
  r[k] = aw * bx + ax * bw + ay * bz - az * by;
  r[k + 1] = aw * by - ax * bz + ay * bw + az * bx;
  r[k + 2] = aw * bz + ax * by - ay * bx + az * bw;
  r[k + 3] = aw * bw - ax * bx - ay * by - az * bz;
  return r;
};
const rot = (r, q, i, x, y, z) => {
  const a = q[i],
    b = q[i + 1],
    c = q[i + 2],
    w = q[i + 3],
    tx = 2 * (b * z - c * y),
    ty = 2 * (c * x - a * z),
    tz = 2 * (a * y - b * x);
  r[0] = x + w * tx + b * tz - c * ty;
  r[1] = y + w * ty + c * tx - a * tz;
  r[2] = z + w * tz + a * ty - b * tx;
  return r;
};
const Q4 = () => new Float64Array([0, 0, 0, 1]),
  V3 = () => new Float64Array(3);
// 각축 → 사원수
const ex = (r, x, y, z, k = 0) => {
  const a = hypot(x, y, z),
    s = a < 1e-6 ? 0.5 : sin(a / 2) / a;
  r[k] = x * s;
  r[k + 1] = y * s;
  r[k + 2] = z * s;
  r[k + 3] = cos(a / 2);
  return r;
};
// a * inv(b) 의 각축
const LG = Q4();
const logd = (r, k, a, i, b, j) => {
  const bx = -b[j],
    by = -b[j + 1],
    bz = -b[j + 2],
    bw = b[j + 3],
    ax = a[i],
    ay = a[i + 1],
    az = a[i + 2],
    aw = a[i + 3];
  LG[0] = aw * bx + ax * bw + ay * bz - az * by;
  LG[1] = aw * by - ax * bz + ay * bw + az * bx;
  LG[2] = aw * bz + ax * by - ay * bx + az * bw;
  LG[3] = aw * bw - ax * bx - ay * by - az * bz;
  const g = LG[3] < 0 ? -1 : 1,
    s = hypot(LG[0], LG[1], LG[2]),
    m = s < 1e-7 ? 2 * g : (2 * atan2(s, abs(LG[3])) * g) / s;
  r[k] = LG[0] * m;
  r[k + 1] = LG[1] * m;
  r[k + 2] = LG[2] * m;
};
// 두 방향 사이의 가장 짧은 회전
const arc = (r, a, b) => {
  const x = a[1] * b[2] - a[2] * b[1],
    y = a[2] * b[0] - a[0] * b[2],
    z = a[0] * b[1] - a[1] * b[0],
    w = hypot(a[0], a[1], a[2]) * hypot(b[0], b[1], b[2]) + a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    l = 1 / max(1e-9, hypot(x, y, z, w));
  r[0] = x * l;
  r[1] = y * l;
  r[2] = z * l;
  r[3] = w * l;
  return r;
};
// ── 자세 ──
export class Pose {
  constructor() {
    this.q = new Float64Array(NB * 4);
    this.h = V3();
    this.r = V3();
  }
  // t초의 자세를 읽는다. mir 이면 좌우를 바꾼다
  read(c, t, mir) {
    let f = t * c.fps,
      a,
      b;
    if (c.loop) {
      f = ((f % c.n) + c.n) % c.n;
      a = min(c.n - 1, f | 0);
      b = (a + 1) % c.n;
    } else {
      f = cl(f, 0, c.n - 1);
      a = f | 0;
      b = min(c.n - 1, a + 1);
    }
    const u = f - a,
      Q = c.q,
      q = this.q,
      g1 = mir ? -1 : 1;
    // 4점 보간(Catmull-Rom)으로 프레임 사이 속도까지 잇는다
    const z = c.loop ? (a + c.n - 1) % c.n : max(0, a - 1),
      e = c.loop ? (b + 1) % c.n : min(c.n - 1, b + 1),
      u2 = u * u,
      u3 = u2 * u,
      wz = (-u3 + 2 * u2 - u) / 2,
      wa = (3 * u3 - 5 * u2 + 2) / 2,
      wb = (-3 * u3 + 4 * u2 + u) / 2,
      we = (u3 - u2) / 2;
    for (let j = 0; j < NB; j++) {
      const s = (mir ? MIR[j] : j) * 4,
        o = s + a * 88,
        p = s + b * 88,
        m = s + z * 88,
        n = s + e * 88,
        d = j * 4,
        ox = Q[o],
        oy = Q[o + 1],
        oz = Q[o + 2],
        ow = Q[o + 3],
        gp = ox * Q[p] + oy * Q[p + 1] + oz * Q[p + 2] + ow * Q[p + 3] < 0 ? -wb : wb,
        gm = ox * Q[m] + oy * Q[m + 1] + oz * Q[m + 2] + ow * Q[m + 3] < 0 ? -wz : wz,
        gn = ox * Q[n] + oy * Q[n + 1] + oz * Q[n + 2] + ow * Q[n + 3] < 0 ? -we : we,
        x = ox * wa + Q[p] * gp + Q[m] * gm + Q[n] * gn,
        y = (oy * wa + Q[p + 1] * gp + Q[m + 1] * gm + Q[n + 1] * gn) * g1,
        zz = (oz * wa + Q[p + 2] * gp + Q[m + 2] * gm + Q[n + 2] * gn) * g1,
        w = ow * wa + Q[p + 3] * gp + Q[m + 3] * gm + Q[n + 3] * gn,
        l = 1 / hypot(x, y, zz, w);
      q[d] = x * l;
      q[d + 1] = y * l;
      q[d + 2] = zz * l;
      q[d + 3] = w * l;
    }
    for (let k = 0; k < 3; k++)
      this.h[k] = (c.h[z * 3 + k] * wz + c.h[a * 3 + k] * wa + c.h[b * 3 + k] * wb + c.h[e * 3 + k] * we) / 8000;
    for (let k = 0; k < 2; k++)
      this.r[k * 2] = (c.r[z * 2 + k] * wz + c.r[a * 2 + k] * wa + c.r[b * 2 + k] * wb + c.r[e * 2 + k] * we) / 4000;
    if (mir) {
      this.h[0] *= -1;
      this.r[0] *= -1;
    }
    return this;
  }
  // side: 앞 프레임의 두 자세를 기억하는 배열(거의 반 바퀴 차이 나는 두 자세를 섞을 때 도는 쪽이 뒤집히지 않게)
  mix(o, w, mask, side) {
    if (w <= 0) return this;
    const a = this.q,
      b = o.q;
    for (let j = 0; j < NB; j++) {
      const m = mask ? w * mask[j] : w;
      if (m <= 0) continue;
      const d = j * 4,
        dot = (p, q, e = d) => p[d] * q[e] + p[d + 1] * q[e + 1] + p[d + 2] * q[e + 2] + p[d + 3] * q[e + 3];
      let neg = dot(a, b) < 0;
      if (side) {
        // 두 자세를 저마다 앞 프레임에서 이어지는 부호로 두고 섞는다
        const e = d + NB * 4;
        if (side[NB * 8]) neg = dot(a, side) < 0 !== dot(b, side, e) < 0;
        const sa = side[NB * 8] && dot(a, side) < 0 ? -1 : 1;
        for (let i = 0; i < 4; i++) {
          side[d + i] = a[d + i] * sa;
          side[e + i] = b[d + i] * (neg ? -sa : sa);
        }
      }
      const g = neg ? -m : m,
        n = 1 - m,
        x = a[d] * n + b[d] * g,
        y = a[d + 1] * n + b[d + 1] * g,
        z = a[d + 2] * n + b[d + 2] * g,
        v = a[d + 3] * n + b[d + 3] * g,
        l = 1 / hypot(x, y, z, v);
      a[d] = x * l;
      a[d + 1] = y * l;
      a[d + 2] = z * l;
      a[d + 3] = v * l;
    }
    if (side) side[NB * 8] = 1;
    const m = mask ? w * mask[0] : w;
    for (let k = 0; k < 3; k++) {
      this.h[k] += (o.h[k] - this.h[k]) * m;
      this.r[k] += (o.r[k] - this.r[k]) * m;
    }
    return this;
  }
  copy(o) {
    this.q.set(o.q);
    this.h.set(o.h);
    this.r.set(o.r);
    return this;
  }
}
const mk = (f) => BN.map(f);
export const MASK = {
  up: mk((b) => (/^(Clav|Arm|Fore|Hand)/.test(b) ? 1 : /^(Chest|Spine1)/.test(b) ? 0.35 : 0)),
  arms: mk((b) => (/^(Arm|Fore|Hand)/.test(b) ? 1 : 0)),
  // 달리며 차기: 차는 다리(오른쪽)와 윗몸만
  kickR: mk((b) =>
    /R$/.test(b) && /^(Leg|Shin|Foot|Toe)/.test(b) ? 1 : /^(Leg|Shin|Foot|Toe)/.test(b) ? 0 : b === 'Hips' ? 0.4 : 0.75,
  ),
};
MASK.kickL = MASK.kickR.map((_, i) => MASK.kickR[MIR[i]]);
// ── 스프링: 정확한 해. hl 은 반으로 줄어드는 시간(초) ──
const LN = 0.69314718;
// x 를 목표 g 로. s=[값, 속도]
const spring = (s, g, hl, dt) => {
  const y = (2 * LN) / hl,
    j = s[0] - g,
    k = s[1] + j * y,
    e = exp(-y * dt);
  s[0] = g + (j + k * dt) * e;
  s[1] = (s[1] - k * y * dt) * e;
  return s[0];
};
// 배열 전체를 0 으로
const decay = (o, v, hl, dt) => {
  const y = (2 * LN) / hl,
    e = exp(-y * dt);
  for (let i = 0; i < o.length; i++) {
    const k = v[i] + o[i] * y;
    o[i] = (o[i] + k * dt) * e;
    v[i] = (v[i] - k * y * dt) * e;
  }
};
// ── 달리기 단계 ──
const FWD = ['walk', 'jog', 'run', 'sprint'].map((n) => CL[n]),
  ctd = (c) => [
    wrap((c.ct[0][0] || 0) * 2 * PI) / (2 * PI),
    c.ct[0][1],
    wrap((c.ct[1][0] - 0.5) * 2 * PI) / (2 * PI),
    c.ct[1][1],
  ];
for (const c of [...FWD, CL.back, CL.backrun, CL.side]) c.cd = ctd(c);
const TMP = new Pose(),
  T2 = new Pose(),
  T3 = new Pose(),
  q0 = Q4(),
  q1 = Q4(),
  q2 = Q4(),
  a0 = V3(),
  a1 = V3(),
  a2 = V3(),
  a3 = V3();
// 땅에 닿지 않은 것으로 볼 구간(앞에서부터 초). 미끄러지거나 누워 있는 동안
const FREE = { slide: 0.95, fall: 1.35, over: 1.35, dive: 9, divelo: 9, riseside: 0.5, knee: 9, flip: 1.05 };
// 몸 이동을 자료 그대로 따르는 정도(미터 제한)
const ROOT = {
  shoot: 0.5,
  shoot2: 0.5,
  pass: 0.4,
  tackle: 0.4,
  slide: 0.5,
  fall: 0.8,
  over: 0.6,
  flip: 1.5,
  twist: 0.8,
  stumble: 0.3,
};
// 고개로 공을 보는 정도
const LOOK = {
  shoot: 0.5,
  shoot2: 0.5,
  pass: 0.6,
  tackle: 0.8,
  stumble: 0.5,
  gkthrow: 0.4,
  throw: 0.4,
  slide: 0.5,
  chest: 0.3,
  clap: 0.7,
  catchlo: 0.3,
  catchmid: 0.3,
  riseside: 0.7,
};

/* joints: 기본 자세 관절 자리(22개), root: {position,rotation,scale}, tilt: 바깥에서 기울이는 그룹(없어도 됨) */
export function createAnimator({ joints: J, root, tilt = null, scale = 1.35, gk = false, idle, seed = Math.random() }) {
  const OFF = J.map((p, i) => (PAR[i] < 0 ? p : [p[0] - J[PAR[i]][0], p[1] - J[PAR[i]][1], p[2] - J[PAR[i]][2]])),
    H0 = J[0],
    LEN = (i) => hypot(...OFF[i]),
    HR = (LEN(15) + LEN(16)) / 0.8851, // 다리 길이에 맞춘 골반 높이 비율
    TY = J[17][1],
    AY = J[16][1];
  const P = new Pose(), // 이번 목표 자세
    O = new Pose(), // 나간 자세(IK 전)
    prev = new Pose(),
    vel = new Float64Array(NB * 3), // 나간 자세의 각속도
    hv = V3(),
    off = new Float64Array(NB * 3),
    ofv = new Float64Array(NB * 3),
    oh = V3(),
    ohv = V3();
  const previousRendered = new Float64Array(NB * 4);
  let recovery = 0;
  let ihl = 0.09,
    first = true,
    act = null,
    ph = seed,
    idT = seed * 7,
    ov = null,
    ovL = CL.plane,
    ovT = 0,
    back = false,
    idNow = null,
    hipY = 0,
    px = 0,
    pz = 0,
    spin = null;
  const vx = [0, 0], // 화면 속도(세계 좌표, 몸 단위) 와 가속도
    vz = [0, 0],
    yd = [0, 0], // 화면에 보이는 몸 방향
    ovW = [0, 0],
    lF = [0, 0], // 앞뒤·옆 기울기, 낮춤
    lS = [0, 0],
    cr = [0, 0],
    bank = [0, 0], // 방향 전환을 이끄는 상체의 회전
    hy = [0, 0],
    lkx = [0, 0],
    lky = [0, 0],
    lkw = [1, 0],
    drop = [0, 0],
    gkw = [0, 0],
    sg = [0, 0],
    sdW = [0, 0], // 옆걸음 비율
    bd = [0.6, 0],
    fo = [0, 0], // 규칙의 자리에서 벗어난 만큼
    act0 = V3(),
    actv = V3(),
    lag = V3(),
    lagv = V3();
  const G = new Float64Array(NB * 4),
    W = new Float64Array(NB * 3);
  // 발: on 붙음, x z a 붙은 자리와 방향, 나머지는 부드럽게 푸는 차이
  const feet = [0, 1].map(() => ({
    on: false,
    x: 0,
    z: 0,
    a: 0,
    st: -1,
    sx: 0,
    sz: 0,
    sa: 0,
    o: new Float64Array(4),
    v: new Float64Array(4),
    p: new Float64Array(4),
    pv: new Float64Array(4),
    t: new Float64Array(4),
    pt: new Float64Array(4),
  }));
  const api = {
    q: new Float64Array(NB * 4),
    h: V3(),
    scale,
    toes: feet.map((f) => f.p),
    idle: idle || (gk ? 'gk' : 'ready'),
    look: null,
    lod: 0,
    lock: true,
    vel: null, // {x,z} 세계 속도. 없으면 자리 변화로 안다
    ball: null, // drive 가 채우는 화면용 공 자리 {x,y,z,w}
    get phase() {
      return ph;
    },
    get busy() {
      return !!act && !act.dying;
    },
    get cur() {
      return act?.n;
    },
    get time() {
      return act?.t ?? 0;
    },
    get speed() {
      return hypot(vx[0], vz[0]) * scale;
    },
    get yaw() {
      return yd[0];
    },
    get lag() {
      return lag;
    },
  };
  // ── 달리기 섞기 ──
  const wf = [0, 0, 0, 0];
  let sdT = 0;
  const loco = { s: 0, w: 0, D: 1.46, wb: 0, wsd: 0, sd: 1, bk: 0 };
  // 속도로 섞는 비율을 정한다
  function gauge(vf, vs, dt) {
    const s0 = hypot(vf, vs),
      th = atan2(vs, vf),
      s = sg[0]; // 자세를 섞는 빠르기는 한 번 더 부드럽게
    loco.s = s0;
    // 앞/뒤 고르기(경계에서 왔다 갔다 하지 않게)
    if (back ? abs(th) < 1.45 : abs(th) > 1.85) {
      if (s0 > 0.15) {
        back = !back;
        trans(0.09);
      }
    }
    // 거의 멈춘 순간에는 방향이 없으므로 쓰던 비율을 지킨다
    if (s0 > 0.12 || first) sdT = ss(0.7, 1.25, abs(sin(th))) * (1 - ss(2.2, 3.4, s));
    if (first) sdW[0] = sdT;
    loco.wsd = cl(spring(sdW, sdT, 0.05, dt), 0, 1) * ss(0.05, 0.3, s);
    if (loco.wsd < 0.002) loco.wsd = 0;
    // 옆걸음은 좌우를 뒤집은 자료라서 바뀌는 순간을 이어 붙인다
    if (vs * loco.sd < 0 && (abs(vs) > 0.12 || loco.wsd < 0.02)) {
      loco.sd = -loco.sd;
      if (loco.wsd * loco.w > 0.02) trans(0.1);
    }
    const lean = back ? wrap(th - PI) : th;
    hipY = cl(lean, -1.35, 1.35) * ss(0.1, 0.7, s) * (1 - loco.wsd);
    if (back) {
      const u = ss(0.6, 1.6, s);
      loco.bk = u;
      loco.D = (CL.back.D * (1 - u) + CL.backrun.D * u) * (1 + 0.5 * ss(1.2, 3, s));
      loco.w = min(1, s / 0.55);
    } else {
      const A = FWD;
      wf.fill(0);
      if (s <= A[0].sp) wf[0] = 1;
      else if (s >= A[3].sp) wf[3] = 1;
      else {
        let i = 0;
        while (s > A[i + 1].sp) i++;
        const u = (s - A[i].sp) / (A[i + 1].sp - A[i].sp);
        wf[i] = 1 - u;
        wf[i + 1] = u;
      }
      loco.D = 0;
      for (let i = 0; i < 4; i++) loco.D += wf[i] * A[i].D;
      loco.w = min(1, s / A[0].sp);
    }
    if (loco.wsd > 0) loco.D += (CL.side.D * (1 + 0.25 * ss(1.5, 3, s)) - loco.D) * loco.wsd;
    loco.f = min(2.7, s0 / max(0.3, loco.D * max(0.12, loco.w)));
    return s0;
  }
  function locoPose(out, p, it) {
    out.read(CL[api.idle] || CL.ready, it);
    const w = loco.w;
    if (w > 0.001) {
      let k = 0;
      if (back) {
        TMP.read(CL.back, p * CL.back.dur);
        if (loco.bk > 0) TMP.mix(T2.read(CL.backrun, p * CL.backrun.dur), loco.bk);
      } else
        for (let i = 0; i < 4; i++)
          if (wf[i] > 0) {
            if (!k) TMP.read(FWD[i], p * FWD[i].dur);
            else TMP.mix(T2.read(FWD[i], p * FWD[i].dur), wf[i] / (k + wf[i]));
            k += wf[i];
          }
      if (loco.wsd > 0) {
        const c = CL.side,
          m = loco.sd < 0;
        TMP.mix(T2.read(c, fr(p + (m ? 0.656 : 0)) * c.dur, m), loco.wsd);
      }
      TMP.r.fill(0);
      out.mix(TMP, w);
      // 골키퍼·수비 자세는 옆걸음 때도 팔과 낮은 몸을 지킨다
      if (gkw[0] > 0.01) {
        T2.read(CL.gk, it);
        const y = out.h[1];
        out.mix(T2, 0.8 * gkw[0], MASK.up);
        out.h[1] = y + (min(y, -0.15) - y) * gkw[0];
      }
    }
    // 가는 쪽으로 골반을 돌리고 윗몸은 앞을 본다
    if (hy[0]) {
      ex(q0, 0, hy[0], 0);
      mul(q1, q0, 0, out.q, 0);
      out.q.set(q1, 0);
      rot(a0, q0, 0, out.h[0], 0, out.h[2]);
      out.h[0] = a0[0];
      out.h[2] = a0[2];
      ex(q0, 0, -hy[0] * 0.3, 0);
      for (const j of [1, 2, 3]) {
        mul(q1, q0, 0, out.q, j * 4);
        out.q.set(q1, j * 4);
      }
    }
    return out;
  }
  // 지금 발이 땅에 붙어 있어야 하는가
  function contact(k) {
    if (act && !(act.mask && act.lower)) {
      const a = act,
        t = a.t;
      if (a.c.loop) return !/cheer/.test(a.n);
      if (t < (FREE[a.n] || 0)) return false;
      for (const [s, e] of a.c.ct[a.mir ? 1 - k : k]) if (t >= s && t <= e) return true;
      return t >= a.end - 0.02 && a.hold;
    }
    if (loco.s < 0.22) return true;
    let st = 0,
      ln = 0;
    const add = (c, w, m) => {
      const i = (m ? 1 - k : k) * 2,
        d = c.cd;
      st += w * (m ? wrap((d[i] + (m && !k ? 0.5 : -0.5) - 0.656 + (k ? 0 : 0)) * 2 * PI) / (2 * PI) : d[i]);
      ln += w * d[i + 1];
    };
    const r = 1 - loco.wsd;
    if (back) {
      add(CL.back, (1 - loco.bk) * r);
      add(CL.backrun, loco.bk * r);
    } else for (let i = 0; i < 4; i++) if (wf[i]) add(FWD[i], wf[i] * r);
    if (loco.wsd > 0) add(CL.side, loco.wsd, loco.sd < 0);
    // 빠르게 뛸 때에는 뒤꿈치가 닿기 전과 발끝이 차고 나간 뒤를 지지기로 보지 않는다.
    const speed = ss(1.4, 5, loco.s);
    return fr(ph - (k ? 0.5 : 0) - st + 0.012 - 0.027 * speed) < ln + 0.03 - 0.054 * speed;
  }
  // 동작 자세(+겹치기)
  function target(out, dT) {
    locoPose(out, fr(ph + loco.f * dT), idT + dT);
    if (ovW[0] > 0.002) {
      T3.read(ovL, ovT + dT);
      out.mix(T3, min(1, ovW[0]), ovL === CL.throwhold ? null : ovL === CL.plane ? MASK.arms : MASK.up);
    }
    if (act && !act.dying) {
      const t = act.t + dT * act.rate;
      T3.read(act.c, t, act.mir);
      if (act.c2) T3.mix(TMP.read(act.c2, t, act.mir), act.w2, null, (act.sd ??= new Float64Array(NB * 8 + 1)));
      out.mix(T3, 1, act.mask);
    }
    if (act?.lift) {
      // 높은 공: 닿는 순간에 가장 높게 더 뛴다
      const u = cl((act.t + dT * act.rate - act.c.hit) / 0.32, -1, 1);
      out.h[1] += act.lift * (1 - u * u) ** 2;
    }
    out.h[0] *= HR;
    out.h[1] *= HR;
    out.h[2] *= HR;
    return out;
  }
  // 다음 자세로 튀지 않게 넘어간다: 지금 나간 자세와의 차이와 속도 차이를 기억해 0 으로 줄인다
  let pend = 0;
  const trans = (hl = 0.09) => {
    pend = pend ? min(pend, hl) : hl;
  };
  const tA = new Pose(),
    dv = V3();
  function begin() {
    ihl = pend;
    pend = 0;
    if (first) return;
    const e = 1 / 120;
    target(tA, e);
    for (let j = 0; j < NB; j++) {
      const k = j * 3;
      logd(off, k, O.q, j * 4, P.q, j * 4);
      // 지금 속도로 조금 더 간 자세와 목표의 조금 뒤 자세를 견줘 차이의 속도를 구한다
      ex(q0, vel[k] * e, vel[k + 1] * e, vel[k + 2] * e);
      mul(q1, q0, 0, O.q, j * 4);
      logd(dv, 0, q1, 0, tA.q, j * 4);
      for (let i = 0; i < 3; i++) ofv[k + i] = cl((dv[i] - off[k + i]) / e, -28, 28);
    }
    for (let i = 0; i < 3; i++) {
      oh[i] = O.h[i] - P.h[i];
      ohv[i] = cl(hv[i] - (tA.h[i] - P.h[i]) / e, -5, 5);
    }
  }
  Object.assign(api, {
    // 동작 하나를 시작한다. speed 배속, from 시작(초), fade/out 들어가고 나오는 시간, hold 끝 자세로 멈춤, mir 좌우 바꿈
    act(
      n,
      {
        speed = 1,
        from = 0,
        fade = 0.12,
        out = 0.22,
        hold = false,
        mir = false,
        mask = null,
        end = null,
        lower = false,
        c2 = null,
        w2 = 0,
      } = {},
    ) {
      const c = CL[n] || CL.ready;
      act = {
        c,
        n,
        t: from,
        speed,
        rate: speed,
        fade,
        out,
        hold,
        mir,
        mask,
        lower,
        w: 1,
        end: end ?? c.dur,
        c2: c2 && CL[c2],
        w2,
        r0: null,
        abs: null,
      };
      if (c.loop && !hold) act.end = end ?? 1e9;
      trans(cl(fade * 0.8, 0.045, 0.2));
      return act;
    },
    stop(f = 0.25) {
      if (act && !act.dying) {
        act = null;
        trans(cl(f * 0.5, 0.05, 0.2));
      }
    },
    over(n) {
      if (!n) ov = null;
      else {
        ov = CL[n];
        if (ovL !== ov && ovW[0] > 0.05) trans(0.08);
        ovL = ov;
        ovT = 0;
      }
    },
    // 한 바퀴 돌기(개인기). s 방향, T 초
    spin(s, T = 0.42) {
      spin = { s, T, t: 0 };
    },
    // 자리를 옮긴 뒤(킥오프 등) 섞지 않고 새로 시작
    // 자리를 옮긴 뒤(다시 차기 시작 등) 하던 동작과 남은 흔들림을 모두 지운다
    reset() {
      first = true;
      act = ov = spin = null;
      ovW[0] = ovW[1] = 0;
      pend = 0;
      api.d = api.ball = null;
    },
  });
  // 읽을 때마다 지금 값을 준다(Object.assign 은 getter 를 한 번만 읽어 버린다)
  Object.defineProperty(api, 'act_', { get: () => act });
  // ── IK 준비: 지금 자세의 다리 자리(뿌리 기준) ──
  const fk = (j, pose = O) => {
    const p = PAR[j];
    if (p < 0) {
      for (let i = 0; i < 4; i++) G[i] = pose.q[i];
      for (let i = 0; i < 3; i++) W[i] = H0[i] + pose.h[i];
      return;
    }
    mul(G, G, p * 4, pose.q, j * 4, j * 4);
    rot(a0, G, p * 4, OFF[j][0], OFF[j][1], OFF[j][2]);
    for (let i = 0; i < 3; i++) W[j * 3 + i] = W[p * 3 + i] + a0[i];
  };
  function update(dt, speed = 0, face) {
    if (!(dt > 0)) {
      if (!first) return;
      dt = 1e-5;
    }
    dt = min(dt, 0.1);
    const S = scale * (root.scale?.y || 1),
      f = face ?? root.rotation.y,
      x = root.position.x,
      z = root.position.z,
      jump = hypot(x - px, z - pz);
    if (first || jump > 1.6 + 16 * dt) {
      yd[0] = f;
      yd[1] = 0;
      for (const s of [vx, vz, lF, lS, cr, bank, hy, lkx, lky, drop, sg, sdW, gkw]) s[0] = s[1] = 0;
      off.fill(0);
      ofv.fill(0);
      oh.fill(0);
      ohv.fill(0);
      recovery = 0;
      act0.fill(0);
      actv.fill(0);
      if (act?.abs) act = null; // 다이빙은 옛 자리에 묶여 있다
      first = true;
      px = x;
      pz = z;
    }
    // ── 속도와 방향 ──
    let wx, wz;
    if (api.vel) {
      wx = api.vel.x / S;
      wz = api.vel.z / S;
    } else {
      const d = hypot(x - px, z - pz);
      if (d > 1e-5 && speed > 0.05) {
        wx = ((x - px) / d) * (speed / S);
        wz = ((z - pz) / d) * (speed / S);
      } else {
        wx = (sin(f) * speed) / S;
        wz = (cos(f) * speed) / S;
      }
    }
    // 화면의 몸은 규칙의 점을 사람이 낼 만한 가속도로 따라간다(순간 방향 전환에도 미끄러지거나 튀지 않게)
    if (first || act?.abs) {
      vx[0] = wx;
      vz[0] = wz;
      vx[1] = vz[1] = 0;
      if (first) fo[0] = fo[1] = 0;
    } else {
      // 한 프레임의 이동량을 각 물리 스텝에 나눠 넣는다. 한꺼번에 빼면
      // 곧게 달릴 때도 화면 속 몸이 한 프레임 가까이 앞서간다.
      const n = max(1, Math.ceil(dt * 239)),
        h = dt / n,
        stepX = (x - px) / n, stepZ = (z - pz) / n,
        AM = 26 + 30 * ss(0.3, 0.75, hypot(fo[0], fo[1])),
        wv = hypot(wx, wz) * S,
        CM = wv < 0.05 ? 0 : 0.9 * ss(0, 1.5, wv) + 0.3 * wv; // 자리 차이를 메우는 빠르기. 점이 멈췄으면 되돌아가지 않고 선다
      for (let i = 0; i < n; i++) {
        const d = hypot(fo[0], fo[1]) || 1e-9,
          c = min(d * 5, CM) / d;
        let ax = (wx * S - fo[0] * c - vx[0] * S) * 34,
          az = (wz * S - fo[1] * c - vz[0] * S) * 34;
        const l = hypot(ax, az);
        if (l > AM) {
          ax *= AM / l;
          az *= AM / l;
        }
        vx[0] += (ax * h) / S;
        vz[0] += (az * h) / S;
        fo[0] += vx[0] * S * h - stepX;
        fo[1] += vz[0] * S * h - stepZ;
        const e = exp(-h * 25);
        vx[1] = vx[1] * e + (ax / S) * (1 - e);
        vz[1] = vz[1] * e + (az / S) * (1 - e);
      }
      const l = hypot(fo[0], fo[1]);
      if (l > 0.9) {
        fo[0] *= 0.9 / l;
        fo[1] *= 0.9 / l;
      }
    }
    // 몸 방향: 목표를 부드럽게 따라가고, 빠를수록 도는 속도에 한계가 있다
    {
      const g = yd[0] + wrap(f - yd[0]),
        o = yd[0];
      spring(yd, g, 0.075, dt);
      const m = (act ? 20 : 15) * dt;
      if (abs(yd[0] - o) > m) {
        yd[0] = o + sign(yd[0] - o) * m;
        yd[1] = cl(yd[1], -m / dt, m / dt);
      }
      if (yd[0] > 60 || yd[0] < -60) yd[0] = wrap(yd[0]);
    }
    let yaw = yd[0];
    if (spin) {
      spin.t += dt;
      const u = min(1, spin.t / spin.T);
      yaw += spin.s * 2 * PI * (u * u * u * (10 - 15 * u + 6 * u * u));
      if (u >= 1) spin = null;
    }
    const sy = sin(yaw),
      cy = cos(yaw),
      s0 = sin(yd[0]), // 한 바퀴 도는 개인기 중에도 발놀림은 가던 쪽
      c0 = cos(yd[0]),
      vf = vx[0] * s0 + vz[0] * c0,
      vs = vx[0] * c0 - vz[0] * s0;
    // ── 달리기 ──
    if (first) sg[0] = hypot(vf, vs);
    spring(sg, hypot(vf, vs), 0.085, dt);
    const s = gauge(vf, vs, dt);
    if (api.idle !== idNow) {
      if (idNow) trans(0.13);
      idNow = api.idle;
    }
    spring(hy, hipY, 0.06, dt);
    spring(gkw, api.idle === 'gk' ? 1 - ss(2.4, 4, s) : 0, 0.1, dt);
    idT += dt;
    ph = fr(ph + loco.f * dt);
    if (ov) ovT += dt;
    spring(ovW, ov ? 1 : 0, 0.07, dt);
    // ── 동작 진행 ──
    if (act) {
      const a = act;
      a.t += dt * a.rate;
      const left = (a.end - a.t) / a.rate;
      if (a.next && left <= 0.03) {
        const [n, o] = a.next;
        api.act(n, { fade: 0.14, ...o });
      } else if (!a.hold && left <= min(a.out * 0.45, 0.14)) {
        act = null;
        trans(cl(a.out * 0.5, 0.06, 0.16));
      } else if (a.hold && a.t > a.end && !a.c.loop) a.t = a.end;
    }
    target(P, 0);
    if (pend) begin();
    decay(off, ofv, ihl, dt);
    decay(oh, ohv, ihl, dt);
    prev.copy(O);
    for (let j = 0; j < NB; j++) {
      const k = j * 3;
      ex(q0, off[k], off[k + 1], off[k + 2]);
      mul(O.q, q0, 0, P.q, j * 4, j * 4);
    }
    for (let i = 0; i < 3; i++) O.h[i] = P.h[i] + oh[i];
    if (!first) {
      for (let j = 0; j < NB; j++) logd(vel, j * 3, O.q, j * 4, prev.q, j * 4);
      for (let i = 0; i < NB * 3; i++) vel[i] /= dt;
      for (let i = 0; i < 3; i++) hv[i] = (O.h[i] - prev.h[i]) / dt;
    }
    // ── 몸 이동(자료의 이동을 화면에만 더한다) ──
    {
      const a = act,
        lim = a ? ROOT[a.n] || 0 : 0;
      if (a?.abs) {
        // 골키퍼 다이빙: 시작 자리에서 자료의 이동을 그대로
        const [bx, bz, k] = a.abs,
          rx = (P.r[0] - a.abs[3]) * k * S,
          rz = P.r[2] * S,
          c = cos(a.yaw),
          s2 = sin(a.yaw),
          gx = bx + rx * c + rz * s2 - x - fo[0],
          gz = bz - rx * s2 + rz * c - z - fo[1],
          u = 1 - exp(-dt * 30);
        const ox = act0[0],
          oz = act0[2];
        act0[0] += (gx - act0[0]) * u;
        act0[2] += (gz - act0[2]) * u;
        actv[0] = cl((act0[0] - ox) / dt, -6, 6);
        actv[2] = cl((act0[2] - oz) / dt, -6, 6);
      } else if (lim && !a.mask) {
        const rx = a.r0 ? P.r[0] - a.r0[0] : 0,
          rz = a.r0 ? P.r[2] - a.r0[1] : 0;
        a.r0 = [P.r[0], P.r[2]];
        // 자료가 간 만큼에서 실제로 간 만큼을 뺀다
        const dx = (rx * cy + rz * sy) * S - (first ? 0 : vx[0] * S * dt),
          dz = (-rx * sy + rz * cy) * S - (first ? 0 : vz[0] * S * dt),
          L = lim * S,
          y = (2 * LN) / 0.3,
          e = exp(-y * dt);
        const d = hypot(act0[0], act0[2]) / L,
          g = max(0, 1 - d * d);
        act0[0] = act0[0] * e + dx * g;
        act0[2] = act0[2] * e + dz * g;
        actv[0] = (dx * g) / dt;
        actv[2] = (dz * g) / dt;
      } else decay(act0, actv, a ? 0.3 : 0.16, dt);
      lag[0] = act0[0] + fo[0];
      lag[2] = act0[2] + fo[1];
    }
    // ── 기울기: 가속하면 앞으로, 멈추면 뒤로, 돌면 안쪽으로 ──
    const af = vx[1] * sy + vz[1] * cy,
      as = vx[1] * cy - vz[1] * sy,
      free = act && !act.mask ? 0 : 1;
    spring(lF, free * cl(af * 0.016, -0.2, 0.17), 0.08, dt);
    spring(lS, free * cl(as * 0.024, -0.42, 0.42), 0.08, dt);
    spring(cr, free * min(0.1, hypot(af, as) * 0.0045), 0.08, dt);
    // 방향을 바꿀 때 어깨가 골반보다 조금 먼저 돌고 바깥팔을 벌려 균형을 잡는다.
    // 전력 질주나 급정거 때도 원래의 모션캡처 팔 흔들기는 남긴다.
    const steering = !spin && !gk && !act && !back ? ss(1.3, 4, s) : 0;
    spring(bank, steering * cl(yd[1] * 0.075 + as * 0.01, -0.32, 0.32), 0.048, dt);
    // ── 발 목표 ──
    const moved = tilt && (abs(tilt.rotation.x) > 0.02 || abs(tilt.rotation.z) > 0.02 || abs(tilt.position.y) > 0.02),
      ik = api.lock && api.lod < 2 && !moved,
      ca = cos(yaw),
      sa = sin(yaw),
      wX = (mx, mz) => x + lag[0] + (mx * ca + mz * sa) * S,
      wZ = (mx, mz) => z + lag[2] + (-mx * sa + mz * ca) * S;
    fk(0);
    for (let j = 14; j < 22; j++) fk(j);
    for (let k = 0; k < 2; k++) {
      const F = feet[k],
        b = 14 + k * 4,
        t = (b + 3) * 3,
        T = F.t;
      // 자료 속 발가락 자리(세계)
      rot(a1, G, (b + 2) * 4, 0, 0, 1);
      const ang = yaw + atan2(a1[0], a1[2]);
      T[0] = wX(W[t], W[t + 2]);
      T[2] = wZ(W[t], W[t + 2]);
      T[1] = max(W[t + 1], TY - 0.012, TY + (W[(b + 2) * 3 + 1] < AY ? min(0.1, AY - W[(b + 2) * 3 + 1]) : 0)) * S;
      T[3] = ang;
      if (act && FREE[act.n] > act.t) T[1] = max(W[t + 1], 0.03) * S;
      if (first || !ik) {
        F.on = false;
        F.st = -1;
        F.o.fill(0);
        F.v.fill(0);
        F.p.set(T);
        F.pt.set(T);
        F.pv.fill(0);
        continue;
      }
      const c = contact(k),
        still = !act && loco.s < 0.22,
        yr = abs(yd[1]) + (spin ? 9 : 0);
      // 붙고 떨어지는 순간: 지금 나간 자리와의 차이를 속도까지 이어받는다
      const sw = (tx, ty, tz, ta, vx_, vy_, vz_, va_) => {
        const A = [tx, ty, tz, ta],
          B = [vx_, vy_, vz_, va_];
        for (let i = 0; i < 4; i++) {
          const d = i === 3 ? wrap(F.p[3] - A[3]) : F.p[i] - A[i];
          F.o[i] = d;
          F.v[i] = cl(F.pv[i] - B[i], -9, 9);
        }
      };
      const tv = (i) => cl((T[i] - F.pt[i]) / dt, -14, 14);
      // 속도에 따라 착지 때 흡수할 수평 운동량과 잠금 시간을 조절한다.
      const grip = !act && !still ? ss(0.5,2.5,loco.s) : 0;
      if (c && !F.on && yr < 6.5) {
        F.on = true;
        F.st = -1;
        // 디딜 자리: 지금 속도로 조금 더 간 자리
        F.x = F.p[0] + (T[0] - F.p[0]) * (0.6 - grip * 0.35);
        F.z = F.p[2] + (T[2] - F.p[2]) * (0.6 - grip * 0.35);
        F.a = T[3];
        sw(F.x, TY * S, F.z, F.a, 0, 0, 0, 0);
        for (let axis = 0; axis < 3; axis++) F.v[axis] *= 1 - 0.85 * grip;
      } else if ((!c || yr >= 7.5) && F.on) {
        F.on = false;
        F.st = -1;
        sw(T[0], T[1], T[2], T[3], tv(0), tv(1), tv(2), cl(wrap(T[3] - F.pt[3]) / dt, -9, 9));
      }
      let gx = T[0],
        gy = T[1],
        gz = T[2],
        ga = T[3];
      if (F.on) {
        const ex_ = F.x - T[0],
          ez = F.z - T[2],
          d = hypot(ex_, ez),
          da = wrap(F.a - T[3]);
        if (still && F.st < 0) {
          // 제자리에서 자세가 어긋나면 한 발씩 옮겨 딛는다
          if ((d > 0.11 * S || abs(da) > 0.42) && feet[1 - k].st < 0 && (feet[1 - k].on || first)) {
            const o = feet[1 - k],
              e2 = hypot(o.x - o.t[0], o.z - o.t[2]);
            if (d >= e2 - 0.02 || k) {
              F.st = 0;
              F.sx = F.x;
              F.sz = F.z;
              F.sa = F.a;
            }
          }
        } else if (!still) F.st = -1;
        if (F.st >= 0) {
          F.st = min(1, F.st + dt / 0.3);
          const u = F.st,
            w = u * u * u * (10 - 15 * u + 6 * u * u);
          F.x = F.sx + (T[0] - F.sx) * w;
          F.z = F.sz + (T[2] - F.sz) * w;
          F.a = F.sa + wrap(T[3] - F.sa) * w;
          gy = TY * S + 0.075 * S * 16 * u * u * (1 - u) * (1 - u);
          if (u >= 1) F.st = -1;
        } else {
          gy = max(TY * S, 0);
          // 너무 벌어지면 넘친 만큼만 끌려간다
          const L = (still ? 0.6 : 0.2 + 0.012 * loco.s) * S;
          if (d > L) {
            F.x = T[0] + (ex_ * L) / d;
            F.z = T[2] + (ez * L) / d;
          }
          if (abs(da) > 0.6) F.a = T[3] + sign(da) * 0.6;
        }
        gx = F.x;
        gz = F.z;
        ga = F.a;
      }
      decay(F.o, F.v, F.on ? 0.045 - 0.026 * grip : 0.06, dt);
      const n0 = gx + F.o[0],
        n1 = max(gy + F.o[1], (act && FREE[act.n] > act.t ? 0.03 : TY - 0.012) * S),
        n2 = gz + F.o[2],
        n3 = ga + F.o[3];
      F.pv[0] = (n0 - F.p[0]) / dt;
      F.pv[1] = (n1 - F.p[1]) / dt;
      F.pv[2] = (n2 - F.p[2]) / dt;
      F.pv[3] = wrap(n3 - F.p[3]) / dt;
      F.p[0] = n0;
      F.p[1] = n1;
      F.p[2] = n2;
      F.p[3] = n3;
      F.pt.set(T);
    }
    // ── 골반: 기울기와 낮춤 ──
    const tl = hypot(lF[0], lS[0]);
    if (tl > 1e-4) {
      ex(q0, lF[0], 0, -lS[0]);
      const e = 0.55; // 발목이 아니라 조금 위를 축으로 기운다
      mul(q1, q0, 0, O.q, 0);
      rot(a0, q0, 0, W[0], W[1] - e, W[2]);
      W[0] = a0[0];
      W[1] = a0[1] + e;
      W[2] = a0[2];
    } else for (let i = 0; i < 4; i++) q1[i] = O.q[i];
    W[1] -= cr[0];
    // 화면 방향과 뿌리 방향의 차이, 이동 차이를 골반에 넣는다
    const dy = yaw - root.rotation.y,
      cr_ = cos(root.rotation.y),
      sr = sin(root.rotation.y),
      lx = (lag[0] * cr_ - lag[2] * sr) / S,
      lz = (lag[0] * sr + lag[2] * cr_) / S;
    ex(q0, 0, dy, 0);
    mul(q2, q0, 0, q1, 0); // 골반 회전(뿌리 기준)
    rot(a0, q0, 0, W[0], W[1], W[2]);
    a0[0] += lx;
    a0[2] += lz;
    const out = api.q;
    // 발을 떼거나 다시 디딜 때 IK 결과가 한 프레임에 크게 달라질 수 있다.
    // 동작 직전의 최종 자세를 보관해 빠른 관절 회전만 제한한다.
    if (act && !gk && /^(pass|shoot2?|tackle|slide|stumble|fall)$/.test(act.n)) recovery=0.32;
    const protect = !first && recovery > 0;
    if (protect) previousRendered.set(out);
    out.set(O.q);
    const HX = a0[0],
      HZ = a0[2];
    let HY = a0[1];
    // ── 다리 IK ──
    if (ik) {
      const RQ = q0; // 뿌리 기준으로 돌린 자료 회전
      const goal = [];
      let low = 0;
      for (let k = 0; k < 2; k++) {
        const F = feet[k],
          b = 14 + k * 4;
        // 발 회전: 자료의 전체 회전에 방향 차이만 더한다
        const Fq = Q4();
        mul(Fq, RQ, 0, G, (b + 2) * 4);
        ex(q1, 0, wrap(F.p[3] - F.t[3]), 0);
        mul(Fq, q1, 0, Fq, 0);
        // 발목 = 발가락 - 발 길이
        rot(a1, Fq, 0, OFF[b + 3][0], OFF[b + 3][1], OFF[b + 3][2]);
        const mx = (F.p[0] - x) / S,
          mz = (F.p[2] - z) / S,
          tx = mx * cr_ - mz * sr - a1[0],
          ty = F.p[1] / S - a1[1],
          tz = mx * sr + mz * cr_ - a1[2];
        // 엉덩관절
        rot(a2, q2, 0, OFF[b][0], OFF[b][1], OFF[b][2]);
        const la = LEN(b + 1),
          lb = LEN(b + 2),
          M = (la + lb) * 0.996,
          hx = HX + a2[0],
          hz = HZ + a2[2],
          hyy = HY + a2[1],
          dxz = hypot(tx - hx, tz - hz);
        // 디딘 발에 다리가 안 닿으면 골반을 낮춘다
        if (F.on && F.st < 0 && dxz < M) low = max(low, hyy - ty - sqrt(M * M - dxz * dxz));
        goal.push([Fq, tx, ty, tz, a2[0], a2[1], a2[2], la, lb, b]);
      }
      spring(drop, cl(low, 0, 0.16), 0.035, dt);
      HY -= max(0, drop[0]);
      for (const [Fq, tx, ty, tz, ox, oy, oz, la, lb, b] of goal) {
        const hx = HX + ox,
          hyy = HY + oy,
          hz = HZ + oz;
        let dx = tx - hx,
          dY = ty - hyy,
          dz = tz - hz,
          L = hypot(dx, dY, dz) || 1e-6;
        mul(q1, RQ, 0, G, b * 4);
        rot(a3, q1, 0, OFF[b + 1][0], OFF[b + 1][1], OFF[b + 1][2]); // 지금 허벅지
        mul(q1, RQ, 0, G, (b + 1) * 4);
        rot(a2, q1, 0, OFF[b + 2][0], OFF[b + 2][1], OFF[b + 2][2]); // 지금 정강이
        dx /= L;
        dY /= L;
        dz /= L;
        // 다 펴지기 직전에는 천천히 펴져서 무릎이 튀지 않게
        const M = la + lb,
          A = M * 0.975,
          B = M * 0.9985;
        if (L > A) L = A + (B - A) * (1 - exp(-(L - A) / (B - A)));
        L = max(L, abs(la - lb) + 0.03);
        // 무릎은 허벅지의 옆 축(경첩)에 수직인 앞쪽으로만 나온다
        mul(q1, RQ, 0, G, b * 4);
        rot(a1, q1, 0, 1, 0, 0);
        const ex0 = a3[0] + a2[0],
          ey0 = a3[1] + a2[1],
          ez0 = a3[2] + a2[2];
        let kx = ey0 * a1[2] - ez0 * a1[1],
          ky = ez0 * a1[0] - ex0 * a1[2],
          kz = ex0 * a1[1] - ey0 * a1[0];
        // 다리가 향한 쪽이 달라진 만큼 무릎 방향도 함께 돌린다(무릎이 뒤집히지 않게)
        arc(LG, [a3[0] + a2[0], a3[1] + a2[1], a3[2] + a2[2]], [dx, dY, dz]);
        rot(a1, LG, 0, kx, ky, kz);
        kx = a1[0];
        ky = a1[1];
        kz = a1[2];
        const pd = kx * dx + ky * dY + kz * dz;
        kx -= dx * pd;
        ky -= dY * pd;
        kz -= dz * pd;
        const kl = 1 / max(1e-6, hypot(kx, ky, kz)),
          p = (la * la - lb * lb + L * L) / (2 * L),
          h = sqrt(max(0, la * la - p * p)) * kl,
          nx = dx * p + kx * h,
          ny = dY * p + ky * h,
          nz = dz * p + kz * h;
        const n1 = [nx, ny, nz],
          n2 = [dx * L - nx, dY * L - ny, dz * L - nz];
        // 허벅지, 정강이를 새 방향으로
        const g1 = Q4(),
          g2 = Q4(),
          t1 = Q4();
        mul(q1, RQ, 0, G, b * 4);
        arc(t1, a3, n1);
        mul(g1, t1, 0, q1, 0);
        mul(q1, RQ, 0, G, (b + 1) * 4);
        arc(t1, a2, n2);
        mul(g2, t1, 0, q1, 0);
        const inv = (q) => ((q[0] *= -1), (q[1] *= -1), (q[2] *= -1), q);
        const i0 = inv(Q4().map((_, i) => q2[i]));
        mul(out, i0, 0, g1, 0, b * 4);
        mul(out, inv(g1), 0, g2, 0, (b + 1) * 4);
        mul(out, inv(g2), 0, Fq, 0, (b + 2) * 4);
        // 발목이 엉덩이 가까이 접힌 동안은 자료의 다리 모양을 따른다(방향을 정할 수 없어 무릎이 도는 것을 막는다)
        const fw = 1 - ss(0.42, 0.66, hypot(tx - hx, ty - hyy, tz - hz) / M);
        if (fw > 0)
          for (let j = b * 4; j < b * 4 + 12; j += 4) {
            const w =
              out[j] * O.q[j] + out[j + 1] * O.q[j + 1] + out[j + 2] * O.q[j + 2] + out[j + 3] * O.q[j + 3] < 0 ? -fw : fw;
            let l = 0;
            for (let i = j; i < j + 4; i++) l += (out[i] = out[i] * (1 - fw) + O.q[i] * w) ** 2;
            l = 1 / sqrt(l);
            for (let i = j; i < j + 4; i++) out[i] *= l;
          }
      }
    } else drop[0] = drop[1] = 0;
    for (let i = 0; i < 4; i++) out[i] = q2[i];
    api.h[0] = HX - H0[0];
    api.h[1] = HY - H0[1];
    api.h[2] = HZ - H0[2];
    if (abs(bank[0]) > 0.001) {
      const twist = bank[0];
      for (let j = 1; j <= 3; j++) {
        ex(q0,0,twist/3,0);
        mul(out,q0,0,out,j*4,j*4);
      }
      // 캐릭터 기준 +X는 왼쪽이다. 좌회전에서 오른팔이 몸 밖으로 벌어진다.
      const arm = twist>0 ? BI.ArmR : BI.ArmL;
      ex(q0,0,0,-twist*0.65);
      mul(out,q0,0,out,arm*4,arm*4);
    }
    // ── 고개는 공을 따라간다 ──
    {
      let ty = 0,
        tx = 0;
      if (api.look) {
        const lx_ = api.look.x - x - lag[0],
          lz_ = api.look.z - z - lag[2],
          d = wrap(atan2(lx_, lz_) - yaw);
        ty = abs(d) > 2.5 ? 0 : cl(d, -1.2, 1.2);
        tx = cl(-(api.look.y - 1.55 * S) / max(1.4, hypot(lx_, lz_)), -0.55, 0.42);
      }
      spring(lkw, act ? (act.mask ? 1 : (LOOK[act.n] ?? 0)) : 1, 0.1, dt);
      spring(lkx, ty, 0.11, dt);
      spring(lky, tx, 0.11, dt);
      const ax = lkx[0] * lkw[0],
        ay = lky[0] * lkw[0];
      if (abs(ax) + abs(ay) > 0.002)
        for (const [j, k] of [
          [3, 0.18],
          [4, 0.37],
          [5, 0.45],
        ]) {
          ex(q0, 0, ax * k, 0);
          ex(q1, ay * k, 0, 0);
          mul(q0, q0, 0, q1, 0);
          mul(q1, out, j * 4, q0, 0);
          for (let i = 0; i < 4; i++) out[j * 4 + i] = q1[i];
        }
    }
    if (protect) {
      // 짧은 회전 경로를 따라가고 복귀 말미에는 서서히 제한을 푼다.
      // 스윙과 공 접촉의 시간축은 원본 그대로 유지한다.
      const limit = dt * (21 + 32 * (1 - ss(0, .16, recovery)));
      const threshold = cos(min(PI, limit * .7) * .5);
      for (let i=0; i<NB*4; i+=4) {
        let dot=0;
        for (let j=i; j<i+4; j++) dot += previousRendered[j]*out[j];
        if (abs(dot)>=threshold) continue;
        logd(dv,0,out,i,previousRendered,i);
        const theta=hypot(dv[0],dv[1],dv[2]);
        const k=limit*(1-.3*exp(-max(0,theta/limit-.7)/.3))/theta;
        ex(q0,dv[0]*k,dv[1]*k,dv[2]*k);
        mul(out,q0,0,previousRendered,i,i);
      }
      recovery-=dt;
    }
    px = x;
    pz = z;
    first = false;
  }
  api.update = update;
  // 공 다루기에 쓰는 자료: 차는 발이 가장 앞에 있을 때 발가락 자리(몸 기준)
  const reachP = new Pose(), saveQ = O.q.slice(), saveH = O.h.slice();
  // 최종 IK와 관성 보간을 적용한 발끝. 월드 변환 전에 이미 골반 회전과 지연을 포함한다.
  const toe = V3();
  api.renderedToe = foot => {
    const b = 14 + foot * 4;
    fk(0, api);
    for (let j = b; j <= b + 3; j++) fk(j, api);
    for (let i = 0; i < 3; i++) toe[i] = W[(b + 3) * 3 + i];
    return toe;
  };
  api.reach = (p, foot) => {
    const sv = saveQ, sh = saveH;
    sv.set(O.q);
    sh.set(O.h);
    locoPose(reachP, p, idT);
    O.q.set(reachP.q);
    for (let i = 0; i < 3; i++) O.h[i] = reachP.h[i] * HR;
    fk(0);
    for (let j = 14 + foot * 4; j < 18 + foot * 4; j++) fk(j);
    O.q.set(sv);
    O.h.set(sh);
    return [W[(17 + foot * 4) * 3], W[(17 + foot * 4) * 3 + 1], W[(17 + foot * 4) * 3 + 2]];
  };
  api.toeAt = (n, t, mir) => {
    const sv = saveQ, sh = saveH;
    sv.set(O.q);
    sh.set(O.h);
    reachP.read(CL[n], t, mir);
    O.q.set(reachP.q);
    for (let i = 0; i < 3; i++) O.h[i] = reachP.h[i] * HR;
    const k = mir ? 0 : 1;
    fk(0);
    for (let j = 14 + k * 4; j < 18 + k * 4; j++) fk(j);
    O.q.set(sv);
    O.h.set(sh);
    return [W[(17 + k * 4) * 3], W[(17 + k * 4) * 3 + 1], W[(17 + k * 4) * 3 + 2]];
  };
  api.setPhase = (p) => {
    ph = fr(p);
    trans(0.07);
  };
  api.loco = loco;
  api.info = (k = 0) =>
    'loco' + (feet[k].on ? (feet[k].st >= 0 ? '-옮김' : '-붙음') : '-뜸') + Math.round(loco.s) + (back ? 'b' : '');
  api.bd = bd;
  return api;
}

// ── 경기 상태(sim.js 의 선수 p) → 동작 ──
// c: makePlayer 가 준 선수(api). 자리, 방향, 동작 고르기, 다이빙, 공 닿는 순간까지 모두 맡는다.
// opt: {ball: 화면 공 자리(고개가 따라간다), lefty}. 돌려주는 값: 이번에 새로 시작한 동작 이름 또는 null
// c.anim.ball: 화면에서 공을 그릴 자리 {x,y,z,w}. w 만큼 실제 공 자리에서 옮겨 그리면 발에 닿아 보인다
const KICKS = {
  kick: 'shoot',
  super: 'shoot2',
  power: 'shoot2',
  legend: 'shoot2',
  good: 'shoot',
  weak: 'pass',
  volley: 'volley',
};
export function drive(c, p, S, dt, { ball = null, lefty = false } = {}) {
  const A = c.anim,
    D = (A.d ??= { last: null, T: 0, ov: null, hold: null, dive: 0, wx: 0 }),
    R = c.root,
    a = p.act,
    b = S.ball,
    scale = A.scale * (R.scale?.y || 1),
    v = hypot(p.vx || 0, p.vz || 0),
    asking = S.phase === 'ask' || S.phase === 'var',
    moving = S.phase === 'play' || S.phase === 'kick' || p.run,
    own = b.owner === p.k && !b.shot,
    thr = S.sp?.type === 'throw' && S.sp.k === p.k && own && !asking;
  let began = null;
  if (hypot(p.x - (D.x ?? p.x), p.z - (D.z ?? p.z)) > 1.6 + 16 * dt) D.face = D.b = D.ball = null; // 순간 이동
  D.x = R.position.x = p.x;
  D.z = R.position.z = p.z;
  // 공이 없고 천천히 움직일 때는 공 쪽을 보며 옆·뒷걸음을 친다
  let face = p.face;
  if (p.i && !own && !a && ball && !p.off && moving) {
    const w = 1 - ss(2.2, 4.2, v),
      g = atan2(ball.x - p.x, ball.z - p.z);
    face += wrap(g - face) * w * (hypot(ball.x - p.x, ball.z - p.z) > 1 ? 1 : 0);
  }
  D.face = D.face == null ? face : D.face + wrap(face - D.face) * (1 - exp(-dt * 16));
  R.rotation.y = a && D.face != null ? (D.face = D.face + wrap(p.face - D.face) * (1 - exp(-dt * 40))) : D.face;
  c.look = ball;
  // 문제를 푸는 동안은 시간이 거의 멈춘 것처럼 아주 천천히 움직인다(차는 선수만 다리를 뒤로 뺀다)
  const shooter = asking && (S.ask?.k ?? S.var?.k) === p.k;
  D.slow = asking && !shooter ? 0.05 + ((D.slow ?? 1) - 0.05) * exp(-dt * 7) : 1 - (1 - (D.slow ?? 1)) * exp(-dt * 14);
  const active = moving || (asking && !shooter);
  A.vel ??= { x: 0, z: 0 };
  A.vel.x = active ? p.vx || 0 : 0;
  A.vel.z = active ? p.vz || 0 : 0;
  const run = v / scale > 2.3 && moving;
  const go = (n, o) => {
    began = n;
    return c.act(n, o);
  };
  // 차기 전 뒤로 젖힌 자세: 문제를 푸는 동안
  const wind = asking && S.ask?.k === p.k && S.ask.how !== 'head' && S.phase === 'ask';
  if (wind && !D.wind) {
    D.wind = 1;
    D.w = go('shoot2', { speed: 0.0001, from: 0, fade: 0.16, hold: true, mir: lefty });
  }
  if (D.wind && D.w) {
    // 천천히 다리를 뒤로 뺀다
    if (wind) D.w.t += (0.16 - D.w.t) * (1 - exp(-dt * 2.4));
    else if (!a || a === D.last) {
      D.wind = 0;
      if (A.act_ === D.w) A.stop(0.2);
      D.w = null;
    }
  }
  if (a && a !== D.last) {
    const n = a.n,
      from = D.wind && D.w && A.act_ === D.w ? D.w.t : null,
      hit = (name, lead, o = {}) => {
        // 공에 닿는 순간까지 lead 초가 걸리도록 시작 자리를 정한다
        const C = CL[name],
          t0 = from != null && name === 'shoot2' ? from : max(0, C.hit - lead * (o.speed || 1)),
          m = o.mir ?? lefty,
          mk_ = run && !/over|header|volley/.test(name);
        if (mk_) {
          // 달리면서 차기: 디딤발이 땅에 있는 단계에 맞춘다
          const f = A.loco.s / max(0.5, A.loco.D),
            want = (m ? 0.5 : 0) + 0.1;
          A.setPhase(want - f * lead);
        }
        go(name, { fade: 0.08, out: 0.3, ...o, from: t0, mir: m, mask: mk_ ? (m ? MASK.kickL : MASK.kickR) : null, lower: mk_ });
        const toe = A.toeAt(name, C.hit, m);
        D.ball = { t: 0, hit: (C.hit - t0) / (o.speed || 1), p: toe, k: 1, from: [b.x, b.y, b.z] };
      };
    if (n === 'pass') {
      if (p.i) hit('pass', 0.12, { speed: 1.25, end: 1.0 });
      else hit('shoot', 0.16, { speed: 1.2, end: 1.2 });
    } else if (n === 'throw') {
      if (S.sp?.type === 'throw' || p.i || D.thr) go('throw', { fade: 0.05 });
      else {
        go('gkthrow', { from: 0.2, speed: 1.15, fade: 0.08, out: 0.3 });
        D.ball = { t: 0, hit: 0.2, hand: lefty ? 'L' : 'R', k: 1 };
      }
    } else if (KICKS[n])
      hit(KICKS[n], n === 'weak' ? 0.14 : 0.16, {
        speed: KICKS[n] === 'shoot2' ? 1.1 : 1.15,
        end: KICKS[n] === 'shoot2' ? 1.15 : 1.25,
      });
    else if (n === 'over') go('over', { from: 0.0, speed: 0.95, fade: 0.08 });
    else if (n === 'head') go('header', { from: 0.3, speed: 1, fade: 0.09 });
    else if (n === 'chest') go('chest', { fade: 0.08 });
    else if (n === 'tackle')
      go('tackle', {
        speed: 1.05,
        from: 0.04,
        fade: 0.07,
        mir: lefty,
        ...(v > 3 ? { mask: lefty ? MASK.kickL : MASK.kickR, lower: true, end: 0.62 } : {}),
      });
    else if (n === 'slide') go('slide', { from: 0.05, fade: 0.11, out: 0.3 });
    else if (n === 'spin') {
      A.spin(a.s, 0.42);
      began = 'spin';
    } else if (n === 'wrong') go('stumble', { fade: 0.09, mir: p.k % 2 === 1 });
    else if (n === 'hit')
      go(S.phase === 'kick' || p.stun > 0.9 || p.off ? 'fall' : 'stumble', { speed: 1.25, fade: 0.13, out: 0.3 });
    D.last = a;
    D.wind = 0;
    D.w = null;
  }
  if (!a) D.last = null;
  D.thr = thr;
  // 넘어져 있는데 규칙에서는 벌써 뛰기 시작했으면 서두른다
  const cur = A.act_;
  if (cur && !cur.hold && v > 2 && moving && !cur.mask) {
    if (/slide|fall|over|riseside|stumble/.test(cur.n) && !(p.slide > 0) && cur.t > 0.45) cur.rate = max(cur.speed, 1.9);
    if (cur.t > (CL[cur.n].hit ?? 0.5) + 0.32 && !/slide|fall|over|riseside/.test(cur.n)) A.stop(0.22);
    if (/slide|fall|over/.test(cur.n) && cur.t > cur.end * 0.78) A.stop(0.3);
  }
  // ── 골키퍼 다이빙 ──
  const d = p.dive;
  if (d && d.react <= 0 && !D.dive) {
    const dz = d.z - p.z,
      T = cl(d.T ?? 0.4, 0.16, 0.7),
      sd = sign(-dz * sin(p.face)) || 1,
      yb = (d.y ?? 1) / scale;
    if (abs(dz) < 0.85) {
      const n = yb > 1.45 ? 'catchhi' : yb > 0.62 ? 'catchmid' : 'catchlo',
        H = n === 'catchlo' ? 0.2 : CL[n].hit,
        sp = max(0.8, H / T);
      // 공이 아직 멀면 자세를 잡고 기다린다
      const wait = T > H / 0.8 + dt;
      const act = wait ? {} : go(n, { speed: min(sp, 1.8), from: max(0, H - T * 1.8), fade: 0.07, out: 0.3 });
      act.lift = n === 'catchhi' ? cl(yb - 2.08, -0.4, 0.5) : n === 'catchmid' ? cl(yb - 1.09, -0.28, 0.36) : 0;
      if (!wait) D.dive = 1;
    } else {
      const H = 0.4,
        sp = cl(H / T, 0.62, 1.7),
        t0 = max(0, H - T * sp),
        r0 = new Pose().read(CL.divelo, t0, sd < 0).r[0],
        k = cl((abs(dz) / scale - 0.84) / max(0.35, abs(r0)), -0.15, 2.6),
        act = go('divelo', {
          speed: sp,
          from: t0,
          fade: 0.07,
          hold: true,
          end: 0.92,
          mir: sd < 0,
          c2: 'dive',
          w2: cl((yb - 0.42) / 0.86, 0, 1),
        });
      act.lift = cl(yb - 1.28, 0, 0.75);
      act.yaw = p.face;
      act.abs = [p.x + A.lag[0], p.z + A.lag[2], k, r0];
      D.dive = 2;
      D.dt = 0;
    }
  }
  if (D.dive === 2) {
    const q = A.act_;
    D.dt += dt;
    if (!q || !/^dive/.test(q.n)) D.dive = d ? 3 : 0;
    else if (q.t >= 0.9 || (!d && q.t > 0.72 && v > 2)) {
      go('riseside', { mir: q.mir, speed: v > 2 ? 1.6 : 1.15, from: 0.05, fade: 0.14, out: 0.35 });
      D.dive = d ? 3 : 0;
    }
  } else if (D.dive && !d) D.dive = 0;
  // ── 들고 있기 ──
  const hug = own && !p.i && !p.act && D.dive !== 2,
    w = thr ? 'throwhold' : hug ? 'hug' : null;
  if (w !== D.ov) {
    D.ov = w;
    c.over(w);
  }
  if (p.off && !D.sit) {
    D.sit = 1;
    go('sad', { hold: true });
  } else if (!p.off && D.sit) {
    D.sit = 0;
    A.stop(0.3);
  }
  c.idle = c.gk
    ? S.phase === 'play' || S.phase === 'ask' || b.shot
      ? 'gk'
      : 'stand'
    : S.phase === 'goal' || S.phase === 'end'
      ? 'stand'
      : 'ready';
  c.update(dt * D.slow, moving ? v : 0, R.rotation.y);
  // ── 화면 공 ──
  const yaw = A.yaw,
    sy = sin(yaw),
    cy = cos(yaw),
    put = (lx, y, lz, w_) =>
      (A.ball = { x: p.x + A.lag[0] + (lx * cy + lz * sy) * scale, y, z: p.z + A.lag[2] + (-lx * sy + lz * cy) * scale, w: w_ });
  A.ball = null;
  if (D.w && wind) {
    // 문제 푸는 동안 공은 디딤발 옆에
    const t = (D.wp ??= A.toeAt('shoot2', CL.shoot2.hit, lefty));
    D.on = min(1, (D.on || 0) + dt * 3);
    put(t[0], 0.21, t[2] + 0.1, D.on);
  } else if (D.ball) {
    const B = D.ball;
    B.t += dt;
    const w_ = B.t < B.hit ? 1 : 1 - ss(0, 0.2, B.t - B.hit);
    if (w_ <= 0) D.ball = null;
    else if (B.hand) {
      const h = c.bones.find((x) => x.name === 'Hand' + B.hand);
      if (h) {
        if (!B.v || B.t < B.hit) h.getWorldPosition((B.v ??= h.position.clone()));
        A.ball = { x: B.v.x, y: B.v.y, z: B.v.z, w: w_ };
      }
    } else if (B.t < B.hit || !B.at) {
      put(B.p[0], 0.21, B.p[2] + 0.1, w_);
      B.at = A.ball;
    } else A.ball = { ...B.at, w: w_ };
  } else if (own && p.i && moving && !thr && !p.fix) {
    // 몰고 가기: 오른발(왼발잡이는 왼발)이 앞으로 나올 때마다 살짝 밀고 따라간다
    const k = lefty ? 0 : 1,
      s = A.loco.s,
      TP = 0.42 + (k ? 0 : 0.5),
      r = A.reach(TP % 1, k),
      u = fr(A.phase - TP),
      go_ = ss(0.3, 1.2, s),
      // 발에 닿기 직전 공이 뒤로 끌리지 않도록 마지막 구간의 상대 속도를 낮춘다.
      far = (0.1 + 0.075 * s) * 4 * u * (1 - u) * go_ * (1 - 0.38 * ss(0.72, 1, u));
    // 멈춰 있을 때는 발 앞에
    const q = (D.b ??= [r[0], 0.5]),
      e = 1 - exp(-dt * 14);
    q[0] += (r[0] * 0.85 * go_ + (k ? -0.1 : 0.1) * (1 - go_) - q[0]) * e;
    q[1] += (r[2] + 0.13 - q[1]) * e;
    D.on = min(1, (D.on || 0) + dt * 6);
    const hint = put(q[0], 0.21, max(0.34, q[1]) + far, D.on * D.on * (3 - 2 * D.on));
    // 발이 앞으로 나오는 짧은 구간에서만 실제 발끝과 공의 표면을 맞춘다.
    // 골반이 돌아가거나 키가 달라도 발끝이 공 속으로 파고들지 않도록 한다.
    const near = min(u, 1 - u);
    if (near < 0.11 && go_ && !a && !A.busy) {
      const t = A.renderedToe(k), radius = 0.21;
      const reach = sqrt(max(0, radius ** 2 - (scale * t[1] - radius) ** 2));
      const x = scale * t[0], z = scale * t[2] + reach;
      const sx = sin(R.rotation.y), cz = cos(R.rotation.y);
      const dx = p.x + x * cz + z * sx - hint.x;
      const dz = p.z - x * sx + z * cz - hint.z;
      const blend = go_ * (1 - ss(0.015, 0.11, near)) * min(1, 0.14 / max(0.001, hypot(dx, dz)));
      hint.x += dx * blend;
      hint.z += dz * blend;
    }
  }
  if (!own && !wind) D.on = 0;
  return began;
}
