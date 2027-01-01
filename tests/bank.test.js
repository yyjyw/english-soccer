import test from 'node:test';
import assert from 'node:assert/strict';
import { nextQuestion, KINDS } from '../bank.js';
import { englishAt, STAGES } from '../career.js';

test('첫 판에서 그림과 첫소리 문제를 번갈아 출제한다', () => {
  const { level, types } = englishAt(1, 'low');
  const seen = new Set();
  let previous;
  for (let i = 0; i < 8; i++) {
    const q = nextQuestion({ level, types, seen });
    assert.ok(types.includes(q[7].type));
    assert.notEqual(q[7].type, previous);
    assert.ok(!seen.has(q[0]));
    seen.add(q[0]);
    previous = q[7].type;
  }
});

test('스무 판의 학습 유형과 맞는 문제가 없어도 경기 상황에 맞춰 출제한다', () => {
  for (const age of ['low', 'high', 'middle']) {
    for (let n = 1; n <= STAGES; n++) {
      const { level, types } = englishAt(n, age);
      for (const kind of KINDS) {
        const q = nextQuestion({ level, types, kind });
        const actual = q[7].kind;
        assert.ok(actual === kind || (kind === 'pen' && actual === 'shot'));
        assert.equal(new Set(q.slice(1, 5)).size, 4);
      }
    }
  }
});
