import test from 'node:test';
import assert from 'node:assert/strict';
import { FORM, N, dir, newMatch, step } from '../sim.js';
import { CAP_SLOT } from '../squad.js';
import { setScene, demoInput, startLesson } from '../lessons.js';
import { applyStyle } from '../career.js';

test('대형이 바뀌어도 주장 자리는 중앙 공격수다', () => {
  for (const f of Object.values(FORM)) {
    const [, z, h, role] = f.s[CAP_SLOT - 1];
    assert.equal(role, 'F', f.n);
    assert.ok(h >= 0.9 && Math.abs(z) < 6, f.n);
  }
});

for (const t of [0, 1]) {
  test('원투패스는 실제로 되돌려 받았을 때만 한 번 보상한다 · 팀 ' + t, () => {
    const S = newMatch({ hard: 3 });
    setScene(S, { me: [34, -4], mates: [[28, 5, 'hold']] }, t);
    const k = t * N + CAP_SLOT, x = S.P[k].x;
    for (let i = 0; i < 130; i++) {
      const input = [{}, {}];
      if (!i) input[t] = { b: 1, c: 1 };
      else if (S.ball.owner === t * N + 10) input[t] = { b: 1 };
      step(S, 1 / 60, input);
      if (S.pass?.back) assert.equal(S.stat.oneTwos[t], 0);
    }
    const combos = S.events.filter((e) => e.e === 'oneTwo');
    assert.deepEqual(combos, [{ e: 'oneTwo', t, k, from: t * N + 10 }]);
    assert.equal(S.stat.oneTwos[t], 1);
    assert.ok(S.fire[t] > 0.15);
    assert.ok((S.P[k].x - x) * dir(S, t) > 3);
  });
}

test('원투패스 시범에서 실제 질주 패스 동작이 이어진다', () => {
  const S = newMatch({ level: ['human', 'L1'], hard: 3 });
  const run = startLesson(S, 'onetwo');
  for (let i = 0; i < 600 && run.state !== 'done'; i++) {
    const input = demoInput(S, run);
    if (!run.wait) step(S, 1 / 60, [input, {}]);
    run.update(S, S.events, 1 / 60, input);
    S.events.length = 0;
  }
  assert.equal(run.state, 'done');
  assert.equal(S.stat.oneTwos[0], 1);
});

test('측면 전술을 쓰는 상대는 공격할 때 실제로 더 넓게 벌린다', () => {
  function width(wide) {
    const S = newMatch({ level: ['human', 'L3'], seed: 1 });
    S.phase = 'play';
    S.lt = 1;
    applyStyle(S, { press: 0.5, wide, trick: 0.5, tempo: 0.5, long: 0.5 });
    step(S, 1 / 60);
    return S.plan[1].wide;
  }
  assert.ok(width(1) > width(0) + 0.3);
});

test('질주한 선수가 멈춘 뒤 뒤늦게 돌려주는 패스는 원투 보상이 없다', () => {
  const S = newMatch({ hard: 3 });
  setScene(S, { me: [34, -4], mates: [[28, 5, 'hold']] });
  step(S, 1 / 60, [{ b: 1, c: 1 }, {}]);
  for (let i = 0; i < 180; i++) step(S, 1 / 60);
  assert.equal(S.ball.owner, 10);
  assert.equal(S.P[CAP_SLOT].rn, 0);
  step(S, 1 / 60, [{ b: 1 }, {}]);
  assert.equal(S.pass.to, CAP_SLOT);
  assert.equal(S.pass.back, false);
  for (let i = 0; i < 120; i++) step(S, 1 / 60);
  assert.equal(S.stat.oneTwos[0], 0);
});
