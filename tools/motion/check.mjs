// 움직임 검사: node tools/motion/check.mjs [초=30] [Hz=60] [씨앗=7]   브라우저 없이 경기를 돌려 잰다.
// 재는 것: 디딤 중 발가락이 미끄러진 거리, 관절 각가속도, 관절 자리가 한 프레임에 튄 거리(속도 변화 x 프레임 시간)
import { pathToFileURL } from 'url';
const JN = [
    'Hips',
    'Spine',
    'Spine1',
    'Chest',
    'Neck',
    'Head',
    'ArmL',
    'ForeL',
    'ArmR',
    'ForeR',
    'LegL',
    'ShinL',
    'FootL',
    'LegR',
    'ShinR',
    'FootR',
  ],
  qv = (a, b) => {
    // a * inv(b) 의 회전 벡터
    const [ax, ay, az, aw] = a,
      bx = -b[0],
      by = -b[1],
      bz = -b[2],
      bw = b[3];
    let x = aw * bx + ax * bw + ay * bz - az * by,
      y = aw * by - ax * bz + ay * bw + az * bx,
      z = aw * bz + ax * by - ay * bx + az * bw,
      w = aw * bw - ax * bx - ay * by - az * bz;
    if (w < 0) ((x = -x), (y = -y), (z = -z), (w = -w));
    const s = Math.hypot(x, y, z),
      m = s < 1e-9 ? 2 : (2 * Math.atan2(s, w)) / s;
    return [x * m, y * m, z * m];
  };
/* sim: sim.js 모듈, make(k,gk) → 선수, drive(선수,p,S,dt), bones(선수) → {이름:{q:[4],p:[3] 세계}} */
export function measure({ sim, make, drive, bones, sec = 30, hz = 60, seed = 7, watch }) {
  const { newMatch, step, resolveAsk } = sim,
    S = newMatch({ len: 90, level: ['c3', 'c3'], seed }),
    C = S.P.map((p) => make(p.k, !p.i)),
    M = C.map(() => ({ sl: [0, 0], n: [0, 0], t: [] })),
    acc = [],
    pop = [],
    slides = [],
    hot = [],
    dt = 1 / hz;
  let pl = 0,
    pt = 0,
    old = null;
  for (let i = 0; i < sec * hz; i++) {
    if (S.phase === 'ask') {
      S.wt = (S.wt || 0) + dt;
      if (S.wt > 0.6) {
        S.wt = 0;
        resolveAsk(S, ['good', 'super', 'ace', 'weak'][(i >> 3) % 4]);
      }
    }
    if (S.phase === 'half' || S.phase === 'end') break;
    let D = S;
    if (hz <= 60) for (let j = 0; j < 60 / hz; j++) step(S, 1 / 60);
    else {
      if (i % 2 === 0) {
        old = S.P.map((p) => [p.x, p.z]);
        step(S, 1 / 60);
        D = {
          ...S,
          P: S.P.map((p, k) =>
            Math.hypot(p.x - old[k][0], p.z - old[k][1]) > 1
              ? p
              : Object.assign(Object.create(p), { x: (p.x + old[k][0]) / 2, z: (p.z + old[k][1]) / 2 }),
          ),
        };
      }
    }
    S.events.length = 0;
    C.forEach((c, k) => {
      const p = D.P[k],
        m = M[k];
      drive(c, p, D, dt);
      watch?.(c, k, i * dt, D);
      const B = bones(c);
      if (m.x != null && Math.hypot(p.x - m.x, p.z - m.z) > 1)
        Object.assign(m, { q: null, w: null, p: null, v: null, t: [], sl: [0, 0], n: [0, 0], skip: 0.5 * hz });
      const bv = m.x == null ? 0 : Math.hypot(p.x - m.x, p.z - m.z) / dt;
      m.x = p.x;
      m.z = p.z;
      if (m.skip > 0) m.skip--;
      const on = !m.skip && i > 0.3 * hz,
        q = JN.map((j) => [...B[j].q]),
        P = JN.map((j) => [B[j].p[0] - p.x, B[j].p[1], B[j].p[2] - p.z]);
      if (m.q) {
        const w = q.map((a, j) => qv(a, m.q[j]).map((v) => v * hz)),
          v = P.map((a, j) => a.map((e, n) => (e - m.p[j][n]) * hz));
        if (m.w && on)
          w.forEach((a, j) => {
            const e = Math.hypot(a[0] - m.w[j][0], a[1] - m.w[j][1], a[2] - m.w[j][2]) * hz,
              d = (Math.hypot(v[j][0] - m.v[j][0], v[j][1] - m.v[j][1], v[j][2] - m.v[j][2]) / hz) * 100;
            acc.push(e);
            pop.push(d);
            hot.push([Math.round(e), +d.toFixed(1), k, +(i * dt).toFixed(2), JN[j], c.anim?.cur ?? c.p?.cur ?? c.cur, S.phase]);
          });
        m.w = w;
        m.v = v;
      }
      m.q = q;
      m.p = P;
      ['L', 'R'].forEach((s, f) => {
        const t = [...B['Toe' + s].p],
          o = m.t[f];
        if (
          o &&
          on &&
          t[1] < 0.0471 * 1.35 + 0.03 &&
          Math.abs(t[1] - o[1]) * hz < 0.35 &&
          Math.hypot(t[0] - o[0], t[2] - o[2]) < bv * 1.15 * dt + 0.002
        ) {
          // 몸보다 빨리 앞으로 가는 발은 떠서 넘어가는 발이라 뺀다
          const d = Math.hypot(t[0] - o[0], t[2] - o[2]);
          m.sl[f] += d;
          m.n[f]++;
          pl += d;
          pt += dt;
          const key = (c.anim?.cur ?? c.cur) || (c.anim?.info ? c.anim.info(f) : 'loco');
          (m.c ||= {})[key] = (m.c[key] || 0) + d;
        } else {
          if (m.n[f] * dt > 0.05) slides.push(m.sl[f] * 100);
          m.sl[f] = m.n[f] = 0;
        }
        m.t[f] = t;
      });
    });
  }
  const Q = (a, p) => +(a.sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] || 0).toFixed(1),
    by = {};
  for (const m of M) for (const [k, v] of Object.entries(m.c || {})) by[k] = +((by[k] || 0) + v).toFixed(2);
  return {
    out: {
      Hz: hz,
      씨앗: seed,
      '미끄럼 cm/s': +((pl / pt) * 100).toFixed(1),
      '디딤당 cm(중앙/90%)': Q(slides, 0.5) + ' / ' + Q(slides, 0.9),
      '각가속 rad/s2(99/99.9/최대)': [Q(acc, 0.99), Q(acc, 0.999), Q(acc, 1)].join(' / '),
      '튐 cm(99.9/최대)': Q(pop, 0.999) + ' / ' + Q(pop, 1),
    },
    hot,
    by,
  };
}
// 우리 뼈대로 세계 자리 계산
const PAR = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 3, 10, 11, 12, 0, 14, 15, 16, 0, 18, 19, 20];
export const rig = (A, BN, J) => (c) => {
  const a = c.anim,
    R = c.root,
    S = 1.35 * (R.scale?.y || 1),
    G = [],
    P = [],
    o = {},
    mul = (x, y) => [
      x[3] * y[0] + x[0] * y[3] + x[1] * y[2] - x[2] * y[1],
      x[3] * y[1] - x[0] * y[2] + x[1] * y[3] + x[2] * y[0],
      x[3] * y[2] + x[0] * y[1] - x[1] * y[0] + x[2] * y[3],
      x[3] * y[3] - x[0] * y[0] - x[1] * y[1] - x[2] * y[2],
    ],
    rot = (q, v) => {
      const t = mul(mul(q, [...v, 0]), [-q[0], -q[1], -q[2], q[3]]);
      return t.slice(0, 3);
    },
    Y = [0, Math.sin(R.rotation.y / 2), 0, Math.cos(R.rotation.y / 2)];
  for (let i = 0; i < 22; i++) {
    const p = PAR[i],
      q = [...a.q.subarray(i * 4, i * 4 + 4)];
    if (p < 0) {
      G[i] = mul(Y, q);
      const v = rot(Y, [J[0][0] + a.h[0], J[0][1] + a.h[1], J[0][2] + a.h[2]]);
      P[i] = [R.position.x + v[0] * S, v[1] * S, R.position.z + v[2] * S];
    } else {
      G[i] = mul(G[p], q);
      const v = rot(G[p], [J[i][0] - J[p][0], J[i][1] - J[p][1], J[i][2] - J[p][2]]);
      P[i] = [P[p][0] + v[0] * S, P[p][1] + v[1] * S, P[p][2] + v[2] * S];
    }
    o[BN[i]] = { q: p < 0 ? G[i] : q, p: P[i] }; // 골반은 세계 회전으로 잰다
  }
  return o;
};
export async function setup(dir = '../../') {
  const [an, sim, { PL }] = await Promise.all(
      ['anim.js', 'sim.js', 'players.js'].map((f) => import(new URL(dir + f, import.meta.url))),
    ),
    J = PL.q.m.joints,
    make = (k, gk) => {
      const root = { position: { x: 0, y: 0, z: 0 }, rotation: { y: 0 }, scale: { y: 1 } },
        A = an.createAnimator({ joints: J, root, gk, seed: (k * 0.37) % 1 });
      return {
        root,
        gk,
        anim: A,
        bones: [],
        act: A.act,
        stop: A.stop,
        over: A.over,
        update: A.update,
        set look(v) {
          A.look = v;
        },
        set idle(v) {
          A.idle = v;
        },
      };
    };
  return {
    an,
    sim,
    J,
    make,
    bones: rig(an, an.BN, J),
    drive: (c, p, S, dt) => an.drive(c, p, S, dt, { ball: S.ball, lefty: p.k % 5 === 3 }),
  };
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [sec, hz, seed] = [process.argv[2] || 30, process.argv[3] || 60, process.argv[4] || 7].map(Number),
    E = await setup(),
    r = measure({ ...E, sec, hz, seed });
  console.log(JSON.stringify(r.out, null, 1));
  if (process.env.HOT) {
    r.hot.sort((a, b) => b[process.env.HOT === 'pop' ? 1 : 0] - a[process.env.HOT === 'pop' ? 1 : 0]);
    console.log(
      r.hot
        .slice(0, 25)
        .map((x) => x.join(' '))
        .join('\n'),
    );
    console.log('미끄러진 거리(m)', r.by);
  }
}
