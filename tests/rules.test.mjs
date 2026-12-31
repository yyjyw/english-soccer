// 약속된 이름과 값, 파울 취소, 조작
import test from 'node:test';
import assert from 'node:assert/strict';
import * as sim from '../sim.js';
const {
  newMatch,
  step,
  foul,
  resolveVar,
  resolveAsk,
  corner,
  throwIn,
  penalty,
  dir,
  F,
  N,
  SPOT,
  BOX,
  SMALL,
  CR,
  ARC,
  FORM,
  HARD,
} = sim;
const run = (S, sec, I, stop) => {
  for (let i = 0; i < sec * 60; i++) {
    step(S, 1 / 60, typeof I === 'function' ? I(i) : I);
    if (stop?.(S)) return true;
  }
  return false;
};
const names = (S) => S.events.map((e) => e.e);

test('규칙서의 상수', () => {
  assert.equal(N, 11);
  assert.deepEqual(F, { L: 36, W: 23, GW: 3.9, GH: 2.9 });
  assert.deepEqual([SPOT, BOX, SMALL, CR, ARC], [10, [13, 16], [4.6, 8.4], 7.5, 7.5]);
  assert.deepEqual(
    HARD.map((h) => h.ko),
    ['보통', '어려움', '최강', '쉬움'],
  );
  assert.ok(sim.strength(6, 3) < sim.strength(1, 0));
  for (const [k, f] of Object.entries(FORM)) {
    assert.equal(f.s.length, 10, k);
    for (const [x, z, h] of f.s) assert.ok(x < 0 && x > -F.L && Math.abs(z) < F.W && h >= 0 && h <= 1);
  }
  assert.ok(FORM['4-4-2'] && FORM['4-3-3'] && FORM['3-5-2'] && FORM.diamond && FORM.box && FORM.attack);
  const S = newMatch();
  assert.equal(S.P.length, 22);
  S.P.forEach((p, k) => assert.ok(p.k === k && p.t === ((k / 11) | 0) && p.i === k % 11));
});

/* 0팀 5번이 1팀 9번에게 파울하는 장면. x 는 파울한 팀이 볼 때 앞쪽이 + */
const scene = (x, z, level = ['human', 'L3'], t = 0) => {
  const S = newMatch({ level, seed: 4 });
  S.phase = 'play';
  S.t = 1;
  const p = S.P[t * N + 5],
    q = S.P[(1 - t) * N + 9],
    s = dir(S, t);
  p.x = (x - 1) * s;
  p.z = z;
  q.x = x * s;
  q.z = z;
  S.ball.owner = q.k;
  S.events.length = 0;
  return { S, p, q };
};
test('파울 취소: 맞히면 파울도 카드도 통계도 없고 우리 공으로 다시 시작', () => {
  for (const [x, z] of [
    [4, 3],
    [-28, 5],
  ]) {
    const { S, p, q } = scene(x, z);
    p.fc = 1; // 원래라면 경고
    foul(S, p, q);
    assert.equal(S.phase, 'var');
    assert.equal(S.var.t, 0);
    assert.equal(S.var.k, p.k);
    assert.equal(S.var.on, q.k);
    assert.equal(S.var.pen, x < -20);
    assert.equal(S.var.card, true);
    const e = S.events.find((e) => e.e === 'var');
    assert.ok(e && e.t === 0 && e.k === p.k && 'pen' in e && 'card' in e);
    // 답하기 전에는 완전히 멈춰 있다
    const was = JSON.stringify([S.clock, S.t, S.P.map((p) => [p.x, p.z]), S.ball]);
    run(S, 1, [{ a: 1, x: 1 }, {}]);
    assert.equal(JSON.stringify([S.clock, S.t, S.P.map((p) => [p.x, p.z]), S.ball]), was);
    resolveVar(S, true);
    assert.ok(
      names(S).includes('varOk') && !names(S).includes('foul') && !names(S).includes('card') && !names(S).includes('penalty'),
    );
    assert.deepEqual([S.stat.fouls, S.stat.yellow, S.foul, p.yel, S.var], [[0, 0], [0, 0], [0, 0], 0, null]);
    assert.equal(S.ball.last, 0);
    assert.equal(S.ball.owner, p.k);
    assert.ok(
      run(S, 5, [{ b: 1 }, {}], (S) => S.phase === 'play' && S.ball.from === p.k),
      '다시 시작',
    );
  }
});
test('파울 취소: 틀리면 원래대로 프리킥, 페널티, 카드', () => {
  let { S, p, q } = scene(4, 3);
  foul(S, p, q);
  resolveVar(S, false);
  assert.ok(names(S).indexOf('varNo') < names(S).indexOf('foul'));
  assert.deepEqual(S.stat.fouls, [1, 0]);
  assert.equal(S.sp.type, 'free');
  assert.equal(S.ball.owner, q.k);
  assert.ok(run(S, 6, [{}, {}], (S) => S.phase === 'play' && S.ball.from === q.k));
  ({ S, p, q } = scene(-28, 5));
  foul(S, p, q);
  resolveVar(S, false);
  assert.ok(names(S).includes('penalty') && names(S).includes('card'));
  assert.deepEqual(S.stat.yellow, [1, 0]);
  assert.ok(run(S, 6, [{}, {}], (S) => S.phase === 'ask' && S.ask.how === 'pen'));
  // 경고 두 번이면 20초 퇴장
  p.yel = 1;
  S.phase = 'play';
  foul(S, p, q);
  resolveVar(S, false);
  assert.ok(p.off > 0);
});
test('컴퓨터의 파울은 문제 없이 진행, 둘이서 경기는 파울한 팀이 푼다', () => {
  let { S, p, q } = scene(4, 3, ['human', 'L3'], 1);
  foul(S, p, q);
  assert.equal(S.phase, 'kick');
  assert.ok(!names(S).includes('var') && names(S).includes('foul'));
  ({ S, p, q } = scene(4, 3, ['human', 'human'], 1));
  foul(S, p, q);
  assert.equal(S.phase, 'var');
  assert.equal(S.var.t, 1);
});

test('스로인, 코너, 페널티, 프리킥이 모두 이어진다(두 팀, 양쪽)', () => {
  for (const level of [
    ['human', 'human'],
    ['L3', 'L3'],
  ])
    for (const t of [0, 1])
      for (const sd of [1, -1])
        for (const f of [(S) => throwIn(S, t, 34, sd), (S) => throwIn(S, t, 0, sd), (S) => corner(S, t, sd)]) {
          const S = newMatch({ level, seed: 9 });
          run(S, 2, [{}, {}]);
          f(S);
          const k = S.sp.k;
          S.P.forEach((p) => assert.ok(Math.abs(p.x) <= F.L && Math.abs(p.z) <= F.W + 0.01));
          assert.ok(
            run(S, 9, [{}, {}], (S) => S.ball.from === k && S.ball.owner == null),
            `${S.sp?.type} ${level} ${t} ${sd}`,
          );
        }
  const S = newMatch({ seed: 3 });
  penalty(S, 0, 7);
  const s = dir(S, 0);
  assert.equal(S.ball.x * s, F.L - SPOT);
  for (const p of S.P)
    if (p.i && p.k !== 7) assert.ok(p.x * s < F.L - BOX[0] || Math.abs(p.z) > BOX[1], '키커 말고는 벌칙 구역 밖');
  assert.ok(run(S, 4, [{}, {}], (S) => S.phase === 'ask'));
  resolveAsk(S, 'good', { chain: 1, z: 3, y: 1, res: 'goal' });
  assert.ok(run(S, 2, [{}, {}], (S) => S.phase === 'goal'));
});

/* 0팀 선수 하나가 가운데서 공을 가진 장면. 상대는 멀리 치워 둔다 */
const free = (hard = 0) => {
  const S = newMatch({ level: ['human', 'L1'], hard, seed: 6 });
  S.phase = 'play';
  S.t = 1;
  S.calm = true;
  for (const q of S.P) if (q.t && q.i) ((q.off = 1e9), (q.z = F.W + 1));
  const p = S.P[6];
  p.x = 0;
  p.z = 0;
  p.face = Math.PI / 2;
  S.ball.owner = 6;
  S.ball.last = 0;
  S.ball.x = 0.6;
  S.ball.z = 0;
  S.ctrl[0] = 6;
  S.sp = null;
  S.events.length = 0;
  return { S, p };
};
test('패스는 누른 쪽 동료에게 가고, 받을 선수로 조종이 넘어간다', () => {
  for (const [x, z] of [
    [0, 1],
    [0, -1],
    [1, 0.2],
    [-1, 0],
  ]) {
    const { S, p } = free();
    S.P[1].x = -14;
    S.P[1].z = 0;
    S.P[7].x = 0;
    S.P[7].z = -12;
    S.P[8].x = 0;
    S.P[8].z = 12;
    S.P[10].x = 15;
    S.P[10].z = 2;
    step(S, 1 / 60, [{ x, z, b: 1 }, {}]);
    const e = S.events.find((e) => e.e === 'pass');
    assert.ok(e, '패스가 나감');
    const q = S.P[e.to];
    assert.ok(((q.x - p.x) * x + (q.z - p.z) * z) / Math.hypot(q.x - p.x, q.z - p.z) / Math.hypot(x, z) > 0.7, `방향 ${x},${z}`);
    assert.equal(S.ctrl[0], q.i);
    assert.ok(
      run(S, 3, [{}, {}], (S) => S.ball.owner === q.k),
      '받는다',
    );
  }
});
test('b 를 길게(b2) 누르면 동료 앞 빈 곳으로 스루패스', () => {
  const { S } = free();
  S.P[10].x = 10;
  S.P[10].z = 6;
  S.P[9].x = 10;
  S.P[9].z = -6;
  step(S, 1 / 60, [{ x: 1, z: 0, b2: 1 }, {}]);
  const e = S.events.find((e) => e.e === 'pass');
  assert.ok(e?.through);
  const x0 = S.P[e.to].x;
  assert.ok(
    run(S, 4, [{}, {}], (S) => S.ball.owner === e.to),
    '달려가 받는다',
  );
  assert.ok(S.P[e.to].x > x0 + 4, `앞에서 받음 ${S.P[e.to].x - x0}`);
});
test('오는 공을 기다리며 누르면 원터치 패스, 원터치 슛', () => {
  for (const n of ['b', 'a']) {
    const { S } = free();
    step(S, 1 / 60, [{ x: 1, z: 0, b: 1 }, {}]);
    S.events.length = 0;
    step(S, 1 / 60, [{ x: 1, z: 0.1, [n]: 1 }, {}]);
    assert.ok(
      run(S, 3, [{}, {}], (S) => S.events.some((e) => (n === 'b' ? e.e === 'pass' && e.one : e.e === 'ask'))),
      n,
    );
  }
});
test('수비할 때 조종 선수가 공 쪽 선수로 저절로 바뀌고, 쉬움은 손을 놓아도 막으러 간다', () => {
  const S = newMatch({ level: ['human', 'L3'], hard: 3, seed: 8 });
  run(S, 1.2, [{}, {}]);
  const q = S.P[N + 7];
  for (const p of S.P) p.stun = 0;
  q.x = -10;
  q.z = 14;
  S.ball.owner = q.k;
  S.ball.last = 1;
  S.ball.to = null;
  S.ball.x = -10;
  S.ball.z = 14;
  S.ctrl[0] = 4;
  S.P[4].x = -20;
  S.P[4].z = -16;
  S.phase = 'play';
  S.hold = [0, 0];
  run(S, 0.2, [{}, {}]);
  const c = S.P[S.ctrl[0]];
  assert.notEqual(c.i, 4);
  const near = Math.min(...S.P.filter((p) => !p.t && p.i).map((p) => Math.hypot(p.x - S.ball.x, p.z - S.ball.z)));
  assert.ok(Math.hypot(c.x - S.ball.x, c.z - S.ball.z) < near + 4);
});
test('쉬움: 오답이어도 공을 바로 뺏기지 않는다. 다른 난이도는 역습이 된다', () => {
  for (const hard of [3, 1]) {
    const { S } = free(hard);
    S.P[N + 3].off = 0;
    S.P[N + 3].x = 2;
    S.P[N + 3].z = 0.5;
    step(S, 1 / 60, [{ a: 1 }, {}]);
    assert.equal(S.phase, 'ask');
    S.events.length = 0;
    resolveAsk(S, 'stolen');
    assert.equal(names(S).includes('stolen'), hard !== 3);
    assert.equal(names(S).includes('shot'), hard === 3);
  }
});
