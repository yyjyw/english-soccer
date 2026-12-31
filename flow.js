// 경기 흐름 도우미: 고정 간격 계산과 보간, 문제 뒤의 느린 화면, 문제 빈도 조절, 연속 정답 화면 조각
import { F } from './sim.js';
export const H = 1 / 60;
const { hypot: hyp, min, max, exp, PI } = Math;

/* ── 보간: step 을 부르기 직전 위치를 px,pz,pf(선수) px,py,pz(공)에 적어 둔다 ── */
const mark = (p) => {
  p.px = p.x;
  p.pz = p.z;
  p.pf = p.face;
};
const markB = (b) => {
  b.px = b.x;
  b.py = b.y;
  b.pz = b.z;
};
export function snap(S) {
  for (const p of S.P) mark(p);
  markB(S.ball);
}
// 킥오프나 코너킥처럼 한 번에 옮겨진 것은 미끄러지지 않고 바로 그 자리에 선다
export function settle(S) {
  for (const p of S.P) if (!(hyp(p.x - p.px, p.z - p.pz) < 0.9)) mark(p);
  const b = S.ball;
  if (!(hyp(b.x - b.px, b.y - b.py, b.z - b.pz) < 1.7)) markB(b);
}
export const lerpA = (a, b, u) => {
  let d = (b - a) % (2 * PI);
  if (d > PI) d -= 2 * PI;
  if (d < -PI) d += 2 * PI;
  return a + d * u;
};
// 화면 쪽이 alpha 를 모르는 판이면 여기서 섞은 사본을 준다
export function lerpView(S, u) {
  const own = (o, v) => Object.assign(Object.create(o), v),
    L = (a, b) => (a == null ? b : a + (b - a) * u),
    b = S.ball;
  return own(S, {
    ball: own(b, { x: L(b.px, b.x), y: L(b.py, b.y), z: L(b.pz, b.z) }),
    P: S.P.map((p) => own(p, { x: L(p.px, p.x), z: L(p.pz, p.z), face: p.pf == null ? p.face : lerpA(p.pf, p.face, u) })),
  });
}

/* ── 문제 창 뒤의 느린 화면: 선수들이 달리던 쪽으로 아주 천천히 움직인다 ── */
export const dream = (S) => ({ t: 0, view: Object.assign(Object.create(S), { phase: 'play' }) });
// 달리던 선수는 느리게 속도를 줄이며 멈춰 서고, 그 뒤에는 준비 자세로 숨을 쉰다. 돌려주는 값은 화면에 줄 시간
export function dreamStep(S, D, dt) {
  D.t += dt;
  const d = dt * (0.16 + 0.2 * min(1, D.t / 1.5)),
    f = exp(-dt / 0.7),
    b = S.ball,
    k = b.owner ?? S.ask?.k;
  if (!S.sp)
    for (const p of S.P) {
      if (p.off || !p.i) continue;
      const x = max(-F.L + 1, min(F.L - 1, p.x + p.vx * d)),
        z = max(-F.W + 1, min(F.W - 1, p.z + p.vz * d));
      if (p.k === k && b.y < 1) {
        b.x += x - p.x;
        b.z += z - p.z;
      }
      p.x = x;
      p.z = z;
      p.vx *= f;
      p.vz *= f;
    }
  // 달려오던 선수끼리 겹치지 않게 밀어낸다. 공 가진 선수는 그대로 둔다
  if (!S.sp)
    for (let i = 0; i < S.P.length; i++)
      for (let j = i + 1; j < S.P.length; j++) {
        const p = S.P[i],
          q = S.P[j],
          x = q.x - p.x,
          z = q.z - p.z,
          l = hyp(x, z) || 0.01;
        if (l > 1.25 || p.off || q.off) continue;
        const m = (((1.25 - l) / l) * min(1, dt * 6)) / 2;
        if (p.k !== k && p.i) ((p.x -= x * m), (p.z -= z * m));
        if (q.k !== k && q.i) ((q.x += x * m), (q.z += z * m));
      }
  snap(S);
  return d;
}

/* ── 문제 빈도: 골키퍼 듣기와 파울 문제가 너무 자주 끼어들지 않게 한다. 슛은 아이가 직접 누른 것이라 늘 문제가 나온다 ── */
export const gate = (hard) => ({ last: -99, n: {}, gap: [24, 20, 16, 30][hard] ?? 24, cap: [3, 4, 5, 2][hard] ?? 3 });
export function mayAsk(g, kind, T, half) {
  const k = kind + half;
  if (kind === 'keeper' && (T - g.last < g.gap || (g.n[k] || 0) >= g.cap)) return false;
  if (kind === 'var' && (T - g.last < 6 || (g.n[k] || 0) >= 4)) return false;
  g.n[k] = (g.n[k] || 0) + 1;
  return true;
}

/* ── 연속 정답 ── */
export const CHAIN = [
  { kind: 'weak', ko: '약한 슛', en: 'Weak shot' },
  { kind: 'good', ko: '슛', en: 'Shot' },
  { kind: 'power', ko: '파워 슛', en: 'Power shot' },
  { kind: 'legend', ko: '전설 슛', en: 'Legend shot' },
];
export const chainQ = (n) => ['shot', 'chain2', 'chain3'][n] || 'chain3';
export const gauge = (n, fill) =>
  `<div class="cg n${n}" role="img" aria-label="연속 정답 ${n}개">${CHAIN.slice(1)
    .map((c, i) => `<i class="${i < n ? 'on' : ''}${fill && i === n - 1 ? ' new' : ''}"><u></u><b>${c.ko}</b></i>`)
    .join('')}</div>`;
export const css = `.cg{display:flex;gap:6px;margin:0 0 10px}
.cg i{position:relative;flex:1;height:26px;border-radius:7px;overflow:hidden;background:#ffffff14;font-style:normal;display:grid;place-items:center}
.cg i:nth-child(2){flex:1.2}.cg i:nth-child(3){flex:1.4}
.cg u{position:absolute;inset:0;transform:scaleX(0);transform-origin:left;background:linear-gradient(90deg,#1fbf75,#62e6a4)}
.cg i:nth-child(2) u{background:linear-gradient(90deg,#ff8a1f,#ffc93c)}
.cg i:nth-child(3) u{background:linear-gradient(90deg,#6a5cff,#4fd8ff)}
.cg .on u{transform:none}.cg .new u{animation:cgf .45s cubic-bezier(.2,.8,.3,1) both}
.cg b{position:relative;font-size:14px;line-height:1;color:#ffffffa8}.cg .on b{color:#0b1020}
@keyframes cgf{from{transform:scaleX(0)}}
.chs{display:flex;gap:10px;margin:0 0 8px}
.chs button{flex:1;padding:12px 14px;font-size:19px;font-weight:700;line-height:1.2}
.chs small{display:block;font-size:14px;font-weight:600;opacity:.85;margin-top:3px}
.chs .more{background:linear-gradient(100deg,#ff8a1f,#ffc93c);border-color:#ffe08a;color:#1a1204}
.n2+.chs .more{background:linear-gradient(100deg,#7d70ff,#59dcff)}
.dg{display:grid;gap:6px;margin:0 0 12px}
.dg div{display:grid;grid-template-columns:1fr auto;gap:2px 10px;font-size:15px}
.dg u{grid-column:1/-1;height:6px;border-radius:3px;background:#ffffff1c;overflow:hidden;text-decoration:none}
.dg u i{display:block;height:100%;background:var(--gold);transform-origin:left}
.dg .ok{color:var(--gold)}
.tbl{border-collapse:collapse;width:100%;font-size:15px;font-variant-numeric:tabular-nums}
.tbl th,.tbl td{padding:4px 6px;text-align:right;font-weight:600}.tbl th:nth-child(2),.tbl td:nth-child(2){text-align:left}
.tbl .me{background:#ffc93c26;color:#ffe08a}
.cupr{display:flex;gap:8px;margin:0 0 10px}.cupr span{flex:1;padding:6px 8px;border-radius:7px;background:#ffffff14;font-size:14px}
.cupr .ok{background:#1fbf7540}.cupr .on{outline:2px solid var(--gold)}
@media(max-height:480px){.cg{margin-bottom:6px}.cg i{height:20px}.chs button{padding:8px 12px;font-size:17px}}`;
