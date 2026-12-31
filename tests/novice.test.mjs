import test from 'node:test';
import assert from 'node:assert/strict';
import { play } from './bots.mjs';

test('쉬움은 영어를 절반만 맞혀도, 단추를 늦게 눌러도 즐겁다', () => {
  let a = 0,
    c = 0;
  for (let i = 0; i < 12; i++) {
    const X = play({
      hard: 3,
      level: ['human', 'L' + (1 + (i % 6))],
      seed: i + 50,
      bots: [{ right: 0.5, greedy: 0.3, hear: 0.4, range: 22, lag: 0.7 }, null],
    });
    a += X.S.score[0] / 12;
    c += X.S.score[1] / 12;
  }
  console.log(`서툰 아이 ${a.toFixed(1)} 상대 ${c.toFixed(1)}`);
  assert.ok(a >= 2 && a > c, `${a} : ${c}`);
});
