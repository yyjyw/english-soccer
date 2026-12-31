// 난이도 하나를 여러 경기 돌려 득점이 목표 범위인지 본다. 파일마다 따로 돌아서 CPU 를 나눠 쓴다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { play, KID } from './bots.mjs';
import { CHAOS, FORM } from '../sim.js';
/* 90초 반 두 번(기본 길이)의 한 경기 평균 목표. kid: 아이 득점, com: 상대 득점, win: 아이가 지지 않는 비율
   아이 봇은 정답률 75%, 첫 정답 뒤 절반은 더 모은다 */
export const GOAL = {
  3: { kid: [4, 12], com: [0.4, 3.2], win: [0.85, 1] },
  0: { kid: [2.5, 7.5], com: [1.2, 4.8], win: [0.5, 1] },
  1: { kid: [2, 6.5], com: [1.8, 5.5], win: [0.3, 0.9] },
  2: { kid: [1.5, 5.5], com: [2.5, 7], win: [0.08, 0.65] },
};
const bad = (S) =>
  S.P.some((p) => !Number.isFinite(p.x + p.z + p.vx + p.vz + p.face + p.sta)) || !Number.isFinite(S.ball.x + S.ball.y + S.ball.z);
/* 매 걸음: 숫자가 깨지지 않고, 경기장을 벗어나지 않고, 공이 한곳에 멈춰 있지 않다 */
const guard = () => {
  let still = 0,
    old = [0, 0];
  return (S, dt) => {
    if (bad(S)) throw Error('NaN');
    const b = S.ball;
    if (S.phase === 'play') {
      if (Math.abs(b.x) > 42 || Math.abs(b.z) > 26 || b.y > 40) throw Error(`공이 밖으로 ${b.x} ${b.y} ${b.z}`);
      still = Math.hypot(b.x - old[0], b.z - old[1]) < 0.02 ? still + dt : 0;
      if (still > 9) throw Error('9초 넘게 멈춤');
      old = [b.x, b.z];
    }
  };
};
export function season(hard, n = 18) {
  const g = GOAL[hard];
  test(`난이도 ${hard}: ${n}경기 평균 득점`, () => {
    let a = 0,
      c = 0,
      w = 0,
      ask = 0;
    for (let i = 0; i < n; i++) {
      const X = play({ hard, level: ['human', 'L' + (1 + (i % 6))], seed: i * 17 + 3, look: guard() });
      assert.ok(X.done, '경기가 끝나지 않음');
      const [p, q] = X.S.score;
      a += p / n;
      c += q / n;
      w += p >= q;
      ask += (X.ask[0] + X.ask[1]) / n;
    }
    console.log(
      `난이도 ${hard}: 아이 ${a.toFixed(1)} 상대 ${c.toFixed(1)} 안 짐 ${((w / n) * 100).toFixed(0)}% 문제 ${ask.toFixed(0)}개`,
    );
    const into = (v, [lo, hi], s) => assert.ok(v >= lo && v <= hi, `${s} ${v.toFixed(2)} 목표 ${lo}~${hi}`);
    into(a, g.kid, '아이 득점');
    into(c, g.com, '상대 득점');
    into(w / n, g.win, '안 진 비율');
  });
  test(`난이도 ${hard}: 새 규칙, 포메이션, 둘이서, 컴퓨터끼리를 섞은 짧은 48경기에서 멈춤·NaN 없음`, () => {
    const ev = [null, ...Object.keys(CHAOS)],
      f = Object.keys(FORM);
    for (let i = 0; i < 48; i++) {
      const m = i % 3;
      const X = play({
        hard,
        len: 16,
        seed: 1000 + i * 7 + hard,
        ev: ev[i % ev.length],
        form: [f[i % f.length], f[(i * 5 + 1) % f.length]],
        level: [m === 2 ? 'L6' : 'human', m === 1 ? 'human' : 'L' + (1 + (i % 6))],
        bots: [m === 2 ? null : KID, m === 1 ? KID : null],
        look: guard(),
      });
      assert.ok(X.done, `경기 ${i} 가 끝나지 않음`);
    }
  });
}
