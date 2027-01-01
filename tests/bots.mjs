// 테스트용 가상 선수: 아이처럼 조종하고 문제를 풀며 한 경기를 끝까지 돌린다.
import { newMatch, step, resolveAsk, resolveVar, secondHalf, sure, crowd, dir, F, N } from '../sim.js';
export const DT = 1 / 30;
/* right: 문제 정답률, greedy: 첫 정답 뒤 더 모을 확률, hear: 골키퍼 듣기를 맞힐 확률, range: 슛 버튼을 누르는 거리 */
export const KID = { right: 0.75, greedy: 0.5, hear: 0.55, range: 24, lag: 0.3 };
const { hypot, random: _ } = Math;
export const rng = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0), s / 4294967296);
export function pad(S, t, B, M, r) {
  // 0.3초마다 생각을 바꾸는 느린 손
  const I = { x: M.x || 0, z: M.z || 0, a: 0, b: 0, b2: 0, c: M.c || 0, e: 0 };
  if ((M.w = (M.w || 0) - DT) > 0) return I;
  M.w = B.lag * (0.6 + r() * 0.8);
  const s = dir(S, t),
    me = S.P[t * N + S.ctrl[t]],
    b = S.ball,
    has = b.owner === me.k,
    o = b.owner == null ? null : S.P[b.owner];
  let x, z;
  if (has) {
    const gd = hypot(F.L * s - me.x, me.z);
    x = F.L * s - me.x;
    z = -me.z * 0.4;
    if (gd < B.range && r() < 0.5) I.a = 1;
    let near = 99;
    for (const q of S.P) if (q.t !== t && !q.off) near = Math.min(near, hypot(q.x - me.x, q.z - me.z));
    if (near < 3.5 && !I.a) r() < 0.25 ? (I.e = 1) : r() < 0.55 && (I[r() < 0.25 ? 'b2' : 'b'] = 1);
    else if (!I.a && r() < 0.08) I.b2 = 1;
    if (S.sp && r() < 0.5) I[S.sp.shoot ? 'a' : 'b'] = 1;
  } else {
    const q = o && o.t !== t ? o : b;
    x = q.x - me.x + (q.vx || 0) * 0.2;
    z = q.z - me.z + (q.vz || 0) * 0.2;
    if (o && o.t !== t && o.i && hypot(x, z) < 2.4 && r() < 0.6) r() < 0.2 ? (I.e = 1) : (I.a = 1);
  }
  const l = hypot(x, z) || 1;
  I.x = M.x = l < 0.4 ? 0 : x / l;
  I.z = M.z = l < 0.4 ? 0 : z / l;
  I.c = M.c = r() < 0.6 ? 1 : 0;
  return I;
}
/* 경기 안의 문제를 봇이 푼다 */
export function quiz(S, bots, r) {
  const { t, k } = S.ask,
    B = bots[t],
    H = bots[1 - t];
  if (B) {
    let n = 0;
    if (r() < B.right) {
      n = 1;
      while (n < 3 && r() < B.greedy) {
        if (r() < B.right) n++;
        else {
          n--;
          break;
        }
      }
    }
    // 사람은 골키퍼를 보고 차므로 가끔 구석, 가끔 가운데
    const z = n === 1 ? { z: (r() * 2 - 1) * (F.GW + 0.3), y: 0.5 + r() * 2.2 } : {};
    resolveAsk(S, ['weak', 'good', 'power', 'legend'][n], { chain: n, ...z });
    return n;
  }
  const z = (r() < 0.5 ? -1 : 1) * 2.9;
  if (H)
    resolveAsk(
      S,
      'good',
      r() < H.hear ? { z, y: 1.2, gz: z, gy: 1.2, res: 'save' } : { z, y: 1.2, gz: -z, gy: 1.2, res: 'goal' },
    );
  else resolveAsk(S, r() < S.L[t].know ? 'good' : 'weak');
}
/* 한 경기. look(S, dt) 는 매 걸음 불린다 */
export function play({
  level = ['human', 'L3'],
  bots = [KID, null],
  len = 90,
  hard = 0,
  seed = 1,
  form, ab,
  ev = null,
  look,
  varOk = 0.6,
}) {
  const S = newMatch({ level, len, hard, seed, ev, form, ab }),
    r = rng(seed * 7919 + 13),
    M = [{}, {}],
    X = { ask: [0, 0], ev: {}, near: 0, n: 0, frames: 0 };
  for (let i = 0; i < 60000; i++) {
    X.frames++;
    if (S.phase === 'end') break;
    if (S.phase === 'half') secondHalf(S);
    if (S.phase === 'ask') {
      X.ask[S.ask.t]++;
      quiz(S, bots, r);
    }
    if (S.phase === 'var') resolveVar(S, r() < varOk);
    step(S, DT, [bots[0] ? pad(S, 0, bots[0], M[0], r) : {}, bots[1] ? pad(S, 1, bots[1], M[1], r) : {}]);
    if (S.phase === 'play' && !S.sp && i % 4 === 0) {
      X.near += crowd(S, 5);
      X.n++;
    }
    look?.(S, DT);
    for (const e of S.events) X.ev[e.e] = (X.ev[e.e] || 0) + 1;
    S.events.length = 0;
  }
  X.S = S;
  X.done = S.phase === 'end';
  return X;
}
