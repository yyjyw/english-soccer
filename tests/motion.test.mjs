// 부드러움과 뭉침: 순간 이동, 급가속, 드리블 터치, 대형의 넓이
import test from 'node:test';
import assert from 'node:assert/strict';
import { play } from './bots.mjs';
import { newMatch, step, F, N, CHAOS } from '../sim.js';

test('선수도 공도 순간 이동하지 않고, 가속에 한계가 있다', () => {
  let maxP = 0,
    maxA = 0,
    maxB = 0,
    steps = 0;
  for (let seed = 1; seed <= 6; seed++) {
    let old = null;
    play({
      seed,
      hard: seed % 4,
      len: 45,
      level: seed & 1 ? ['human', 'L4'] : ['L5', 'L3'],
      bots: seed & 1 ? undefined : [null, null],
      look(S, dt) {
        const cut = S.events.some(
            (e) => e.cut || ['kickoff', 'goal', 'throw', 'goalkick', 'shot', 'varOk', 'foul', 'back'].includes(e.e),
          ),
          now = {
            P: S.P.map((p) => [
              p.x,
              p.z,
              p.vx,
              p.vz,
              p.lunge > 0 || p.dash > 0 || p.stun > 0 || p.fix > 0 || !!p.dive || p.off > 0,
            ]),
            b: [S.ball.x, S.ball.y, S.ball.z],
            shot: S.ball.shot,
          };
        if (old && !cut) {
          steps++;
          S.P.forEach((p, i) => {
            const a = old.P[i],
              b = now.P[i];
            maxP = Math.max(maxP, Math.hypot(b[0] - a[0], b[1] - a[1]) / dt);
            if (S.phase === 'play' && p.i && !a[4] && !b[4] && Math.abs(p.x) < F.L - 0.5 && Math.abs(p.z) < F.W - 0.5)
              maxA = Math.max(maxA, Math.hypot(b[2] - a[2], b[3] - a[3]) / dt);
          });
          if (S.phase === 'play') maxB = Math.max(maxB, Math.hypot(...now.b.map((v, i) => v - old.b[i])) / dt);
        }
        old = now;
      },
    });
  }
  console.log(
    `가장 빠른 이동 ${maxP.toFixed(1)} m/s, 가장 큰 가속 ${maxA.toFixed(1)} m/s², 공 ${maxB.toFixed(1)} m/s (${steps} 걸음)`,
  );
  assert.ok(maxP < 20, `선수 ${maxP}`);
  assert.ok(maxA < 40, `가속 ${maxA}`);
  assert.ok(maxB < 62, `공 ${maxB}`);
});

test('떼로 몰리지 않는다: 공 5m 안 필드 선수 평균 3명 미만, 팀은 넓게 선다', () => {
  let near = 0,
    n = 0,
    wide = 0,
    mate = 0,
    swarm = 0;
  for (let seed = 1; seed <= 8; seed++)
    play({
      seed: seed * 3,
      len: 45,
      hard: seed % 4,
      level: ['L4', 'L4'],
      bots: [null, null],
      form: [['4-4-2', '4-3-3', '3-5-2', '5-4-1'][seed % 4], ['4-2-3-1', '3-4-3'][seed % 2]],
      look(S) {
        if (S.phase !== 'play' || S.sp || S.clock % 0.5 > 0.03) return;
        n++;
        let c = 0;
        for (const p of S.P) if (p.i && Math.hypot(p.x - S.ball.x, p.z - S.ball.z) < 5) c++;
        near += c;
        if (c >= 6) swarm++;
        const U = S.P.filter((p) => p.t === S.ball.last && p.i),
          z = U.map((p) => p.z);
        wide += Math.max(...z) - Math.min(...z);
        for (const p of U) mate += Math.min(...U.filter((q) => q !== p).map((q) => Math.hypot(p.x - q.x, p.z - q.z))) / U.length;
      },
    });
  const r = { 공주변: near / n, 여섯명이상: swarm / n, 공격너비: wide / n, 동료간격: mate / n };
  console.log(
    '뭉침',
    Object.entries(r)
      .map(([k, v]) => `${k} ${v.toFixed(2)}`)
      .join(', '),
  );
  assert.ok(r.공주변 < 3);
  assert.ok(r.여섯명이상 < 0.05);
  assert.ok(r.공격너비 > 26);
  assert.ok(r.동료간격 > 5.5);
});

test('드리블: 공이 발에서 떨어졌다 붙기를 되풀이한다', () => {
  const S = newMatch({ level: ['human', 'L1'], seed: 2 });
  for (const q of S.P) if (q.t && q.i) ((q.off = 1e9), (q.z = F.W + 1));
  S.phase = 'play';
  const p = S.P[S.ball.owner === N + 10 ? 10 : S.ball.owner];
  S.ball.owner = p.k;
  S.ctrl[0] = p.i;
  p.x = -30;
  let lo = 9,
    hi = 0;
  for (let i = 0; i < 60 * 5; i++) {
    step(S, 1 / 60, [{ x: S.flip, c: 1 }, {}]);
    if (i > 60) {
      const d = Math.hypot(S.ball.x - p.x, S.ball.z - p.z);
      lo = Math.min(lo, d);
      hi = Math.max(hi, d);
    }
  }
  console.log(`드리블 거리 ${lo.toFixed(2)}~${hi.toFixed(2)}m, 터치 ${p.touch}번`);
  assert.ok(lo < 0.85 && hi > 1.2 && hi < 2.2);
  assert.ok(p.touch >= 8 && p.touch <= 16);
});
