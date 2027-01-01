// 연속 정답 슛: 2연속은 상대 진영 어디서나, 3연속은 경기장 어디서나 100% 골
import test from 'node:test';
import assert from 'node:assert/strict';
import { newMatch, step, resolveAsk, secondHalf, sure, dir, CHAOS, F, N } from '../sim.js';

const evs = [null, ...Object.keys(CHAOS)];
/* 한 선수를 (x,z)에 세우고 문제를 연 다음 chain 으로 찬다 */
function shoot({
  t,
  half,
  ev,
  x,
  z,
  chain,
  how = 'shot',
  seed = 1,
  o = {},
  dt = 1 / 60,
  hard = 1,
  crowded = true,
  level = ['human', 'L6'],
}) {
  const S = newMatch({ level, seed, ev, hard });
  if (half === 2) secondHalf(S);
  S.phase = 'play';
  S.t = 1;
  const s = dir(S, t),
    p = S.P[t * N + 1 + (seed % 10)];
  p.x = x * s;
  p.z = z;
  p.face = (s * Math.PI) / 2;
  // 앞에 수비수를 세워 두어도 막히지 않아야 한다
  if (crowded)
    S.P.filter((q) => q.t !== t && q.i).forEach((q, i) => {
      q.x = Math.max(-F.L + 0.5, Math.min(F.L - 0.5, p.x + s * (1.2 + i * 1.5)));
      q.z = z * (1 - i * 0.08) + (i % 3) - 1;
    });
  S.ball.owner = p.k;
  S.ball.last = t;
  S.ball.x = Math.max(-F.L + 0.35, Math.min(F.L - 0.35, p.x + s * 0.6));
  S.ball.z = z;
  S.ask = { t, k: p.k, how, aim: seed & 1 ? 1 : -1 };
  S.phase = 'ask';
  const was = S.score[t];
  resolveAsk(S, ['weak', 'good', 'power', 'legend'][chain], { chain, ...o });
  let top = 0,
    n = 0,
    from = [S.ball.x, S.ball.y, S.ball.z];
  for (; n < 60 * 8 && S.phase === 'play' && S.ball.owner == null && !S.sp; n++) {
    step(S, dt);
    if (S.loft) continue;
    const b = S.ball,
      v = Math.hypot(b.x - from[0], b.y - from[1], b.z - from[2]) / dt;
    if (S.phase === 'play') top = Math.max(top, v);
    if (S.phase === 'play' && b.shot && Math.abs(b.x) > F.L)
      assert.ok(Math.abs(b.z) < F.GW && b.y < F.GH, `골대 밖으로 지나감 ${x},${z}`);
    from = [b.x, b.y, b.z];
  }
  return { S, goal: S.phase === 'goal' && S.score[t] > was && S.scorer === t, top, sec: n * dt };
}

for (const chain of [2, 3])
  test(`chain ${chain}: ${chain === 2 ? '상대 진영' : '경기장'} 모든 곳, 전후반, 두 팀, 모든 새 규칙에서 100% 골`, () => {
    let n = 0;
    // 격자 90칸 × 팀·전후반 4 × 새 규칙 9
    const x0 = chain === 2 ? 0 : -F.L + 0.4;
    for (const t of [0, 1])
      for (const half of [1, 2])
        for (const ev of evs)
          for (let i = 0; i <= 9; i++)
            for (let j = 0; j <= 8; j++) {
              const x = x0 + ((F.L - 0.4 - x0) * i) / 9,
                z = (F.W - 0.4) * (j / 4 - 1),
                r = shoot({ t, half, ev, x, z, chain, seed: ++n, how: ['shot', 'head', 'shot', 'fk', 'shot', 'pen'][n % 6] });
              assert.ok(r.goal, `골이 아님: chain ${chain} t${t} half${half} ${ev} x${x.toFixed(1)} z${z.toFixed(1)}`);
              assert.ok(r.top <= 45.01, `너무 빠름 ${r.top.toFixed(1)} m/s`);
              assert.ok(r.sec < 4, `너무 오래 날아감 ${r.sec}`);
              assert.equal(r.S.goalLog.at(-1).chain, chain);
            }
    assert.ok(n >= 3000);
  });

test('화면이 넘기는 방향이나 결과가 이상해도 2·3연속은 골', () => {
  for (const o of [
    { z: 9, y: 5 },
    { z: -4.3, y: 0.1 },
    { res: 'save', z: 1, y: 1, gz: 1, gy: 1 },
    { z: 0, y: 1, gz: 0, gy: 1 },
  ])
    for (const chain of [2, 3]) assert.ok(shoot({ t: 0, half: 1, ev: 'giant', x: 5, z: 12, chain, o }).goal);
  for (const dt of [1 / 90, 1 / 45, 1 / 30, 1 / 20])
    assert.ok(shoot({ t: 1, half: 2, ev: 'moon', x: -30, z: -20, chain: 3, dt }).goal);
  for (const hard of [0, 1, 2, 3]) assert.ok(shoot({ t: 0, half: 1, x: 1, z: 0, chain: 2, hard }).goal);
});

test('sure 와 실제가 같다: 2연속은 자기 진영에서는 보장되지 않는다', () => {
  const S = newMatch({ seed: 1 }),
    p = S.P[5];
  p.x = 3 * dir(S, 0);
  assert.equal(sure(S, 5, 2), true);
  p.x = -3 * dir(S, 0);
  assert.equal(sure(S, 5, 2), false);
  assert.equal(sure(S, 5, 3), true);
  assert.equal(sure(S, 5, 1), false);
});

test('보통 슛은 가까울수록 잘 들어가고, 약한 슛은 거의 안 들어간다', () => {
  const rate = (x, chain) => {
    let g = 0;
    for (let i = 0; i < 80; i++) {
      const z = ((i * 7) % 11) - 5;
      g += shoot({ t: 0, half: 1, x, z, chain, seed: i * 31 + 5, crowded: false, level: ['human', 'L3'], hard: 0 }).goal;
    }
    return g / 80;
  };
  const d = [8, 14, 20, 27, 46].map((m) => rate(F.L - m, 1)),
    weak = rate(F.L - 14, 0);
  console.log(`보통 슛 성공률 8m ${d[0]} 14m ${d[1]} 20m ${d[2]} 27m ${d[3]} 46m ${d[4]}, 약한 슛 14m ${weak}`);
  assert.ok(d[0] > 0.6, `가까운 슛 ${d[0]}`);
  assert.ok(d[1] > 0.3 && d[1] <= d[0], `14m ${d[1]}`);
  assert.ok(d[2] > 0.1 && d[2] < d[1], `20m ${d[2]}`);
  assert.ok(d[3] < d[2] && d[4] < 0.12, `먼 슛 ${d[3]} ${d[4]}`);
  assert.ok(weak < 0.2, `약한 슛 ${weak}`);
});

test('말하기 울트라 슛 360개가 전후반 양쪽 골문 안에 들어가며 속도 상한을 지킨다',()=>{
  let seed=0;
  for(const t of [0,1]) for(const half of [1,2])
    for(let i=0;i<10;i++) for(let j=0;j<9;j++){
      const r=shoot({t,half,x:(2*i/9-1)*(F.L-.4),z:(j/4-1)*(F.W-.4),chain:3,seed:++seed,o:{ultra:true}});
      assert.ok(r.goal&&r.top<=45.01&&r.sec<4);
    }
});
