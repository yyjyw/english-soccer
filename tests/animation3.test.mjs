// 실제 관절과 동작 자료를 써서 장면 사이에 발·공·골키퍼가 튀거나 사라지지 않는지 검사한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createAnimator, drive } from '../anim.js';
import { PEOPLE } from '../players.js';

function fixture(id, keeper = false) {
  const root = { position: { x: 0, z: 0 }, rotation: { y: 0 } },
    anim = createAnimator({ joints: PEOPLE.chars[id].J.slice(0, 22), root, gk: keeper, seed: 0.3 }),
    c = { root, anim, gk: keeper, act: anim.act, update: anim.update, over: anim.over },
    p = { k: keeper ? 0 : 9, i: keeper ? 0 : 9, face: Math.PI / 2, x: 0, z: 0, vx: 0, vz: 0 },
    S = { phase: 'play', ball: { owner: p.k, x: 0, y: 0.21, z: 0 } };
  function run(n, dt = 1 / 60) {
    for (let i = 0; i < n; i++) {
      p.x += dt * p.vx;
      drive(c, p, S, dt, { ball: S.ball });
      assert.ok(anim.q.every(Number.isFinite) && anim.h.every(Number.isFinite));
      if (anim.ball) assert.ok(Object.values(anim.ball).every(Number.isFinite));
    }
  }
  return { p, S, run, anim };
}

test('달리며 공을 몰고 퀴즈 동안 디딤발을 짚었다가 슛을 놓는다', () => {
  const { p, S, run, anim } = fixture('minho');
  p.vx = 6;
  run(40);
  assert.ok(anim.ball.w > 0.9);
  S.phase = 'ask';
  S.ask = { k: p.k, how: 'shot' };
  p.vx = 0;
  run(80);
  assert.equal(anim.cur, 'shoot2');
  assert.ok(anim.time > 0.1 && anim.time < 0.18);
  S.phase = 'play';
  S.ball.owner = null;
  S.ball.shot = { k: p.k };
  p.act = { n: 'super' };
  run(1);
  assert.equal(anim.ball.w, 1);
  run(40);
  assert.equal(anim.ball, null);
});

test('골키퍼가 높이와 거리에 맞춰 양옆으로 뛰었다가 일어선다', () => {
  for (const z of [-3, 3]) {
    const { p, S, run, anim } = fixture('bruno', true);
    S.ball.owner = null;
    run(3);
    p.dive = { react: 0, T: 0.35, y: 1.4, z };
    run(4);
    assert.equal(anim.cur, 'divelo');
    run(14);
    p.dive = null;
    run(37);
    assert.equal(anim.cur, 'riseside');
    run(150);
    assert.equal(anim.busy, false);
  }
});

test('선수 24종이 모두 급회전, 패스, 슬라이딩을 이어간다', () => {
  for (const id of Object.keys(PEOPLE.chars)) {
    const { p, S, run } = fixture(id);
    p.vx = 4;
    run(8, 1 / 30);
    p.act = { n: 'spin', s: -1 };
    run(14, 1 / 30);
    p.act = { n: 'pass' };
    S.ball.owner = null;
    run(12, 1 / 30);
    p.act = { n: 'slide' };
    run(15, 1 / 30);
  }
});
