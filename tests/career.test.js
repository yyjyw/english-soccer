// 성장(명단, 스무 판, 수업) 검사. 화면 없이 돈다: node --test tests/career.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import * as Q from '../squad.js';
import * as C from '../career.js';
import * as L from '../lessons.js';
import * as SIM from '../sim.js';
const { newMatch, step, resolveAsk, resolveVar, FORM, N } = SIM;

const freeze = (o) => {
  for (const v of Object.values(o)) if (v && typeof v === 'object') freeze(v);
  return Object.freeze(o);
};
const HEXC = /^#[0-9a-f]{6}$/,
  PATH = /^[MmLlHhVvCcSsQqTtAaZz0-9 .\-]+$/,
  PAT = ['stripes', 'pins', 'hoops', 'half', 'sash', 'chevron', 'fade', 'shards'];
const clubOk = (c, em) => {
  for (const k of ['en', 'ko', 'ab', 'say']) assert.ok(c[k]?.length, c.en + ' ' + k);
  for (const k of ['a', 'b', 't', 's', 'k', 'num', 'bt']) assert.match(c.kit[k], HEXC, c.en + ' kit.' + k);
  for (const k of ['c1', 'c2', 'line', 'ink']) assert.match(c.crest[k], HEXC, c.en + ' crest.' + k);
  assert.match(c.col, HEXC);
  assert.match(c.fan, HEXC);
  assert.ok(PAT.includes(c.kit.pat), c.kit.pat);
  assert.match(em[c.crest.em], PATH, '문장 그림 ' + c.crest.em);
  assert.equal(c.names.length, 11);
  assert.equal(c.pow.sh + c.pow.ps + c.pow.df + c.pow.sp, 14, c.en);
};

/* ── 명단 ── */
test('명단: 열여섯 명, 겹침 없음, 능력 합이 같다', () => {
  assert.equal(Q.MEMBERS.length, 16);
  for (const k of ['id', 'ko', 'en', 'no']) assert.equal(new Set(Q.MEMBERS.map((x) => x[k])).size, 16, k);
  for (const x of Q.MEMBERS) {
    const v = Object.values(x.ab);
    assert.equal(
      v.reduce((a, b) => a + b),
      x.pos === 'GK' ? 10 : 12,
      x.en,
    );
    assert.ok(v.every((n) => n >= 1 && n <= 5));
    assert.ok(x.card.split(' ').length <= 14 && x.card.endsWith('.'), x.card);
    assert.ok(/[가-힣]/.test(x.cardKo) && 'mf'.includes(x.sex));
  }
  assert.deepEqual(
    Q.MEMBERS.filter((x) => x.sex === 'f').map((x) => x.ko),
    ['유관순', '신사임당', '선덕여왕'],
  );
  assert.equal(Q.SQUAD[0].length, 11);
  assert.equal(Q.BASE.length, 11);
  assert.equal(Q.POS.length, 11);
  clubOk(Q.STARLIGHT, Q.EMBLEMS);
  assert.equal(Q.STARLIGHT.en, 'Starlight FC');
});
test('주장 윤성현은 어떤 명단에도 선발이고 바꿀 수 없다', () => {
  const caps = Q.MEMBERS.filter((x) => x.cap);
  assert.equal(caps.length, 1);
  assert.deepEqual([caps[0].ko, caps[0].no], ['윤성현', 10]);
  const ids = Q.MEMBERS.map((x) => x.id);
  let s = 5;
  const r = (n) => (s = (s * 1103515245 + 12345) >>> 0) % n;
  let cur = null;
  for (let i = 0; i < 400; i++) {
    const junk = Array.from({ length: r(14) }, () => (r(5) ? ids[r(16)] : [null, 'x', 3, {}][r(4)])),
      l = Q.fixLineup(junk);
    assert.equal(l.length, 11);
    assert.equal(new Set(l).size, 11);
    assert.equal(l[Q.CAP_SLOT], 'yoon');
    assert.equal(Q.member(l[0]).pos, 'GK');
    assert.ok(l.slice(1).every((id) => Q.member(id).pos !== 'GK'));
    const x = Q.substitute(cur, r(12), ids[r(16)]);
    cur = x.lineup;
    assert.equal(cur[Q.CAP_SLOT], 'yoon');
    assert.deepEqual(cur, Q.fixLineup(cur));
    assert.equal(Q.bench(cur).length, 5);
  }
  for (const bad of [undefined, null, 'yoon', {}, []]) assert.deepEqual(Q.fixLineup(bad), Q.LINEUP);
  assert.equal(Q.substitute(null, Q.CAP_SLOT, 'yunbg').ok, false);
  assert.equal(Q.substitute(null, 5, 'yoon').ok, false);
  assert.equal(Q.substitute(null, 0, 'kimgu').ok, false);
  assert.equal(Q.substitute(null, 0, 'heo').ok, true);
  const mine = Array(11).fill('별이');
  assert.equal(Q.teamNames(null, mine)[Q.CAP_SLOT], 'Yoon Seonghyeon');
  assert.equal(Q.teamNames(null, mine)[0], '별이');
});

/* ── 스무 판 ── */
const ST = C.allStages();
test('스무 판이 모두 바르고 서로 다르다', () => {
  assert.equal(ST.length, 20);
  for (const g of ST) {
    clubOk(g.club, C.EMBLEMS);
    assert.equal(g.club.names[g.ace.i], g.ace.en, g.club.en + ' 에이스');
    assert.equal(new Set(g.club.names).size, 11);
    assert.ok(L.LESSON[g.skill], g.skill);
    assert.equal(g.english.talk.length, 3);
    assert.ok(Object.values(g.style).every((v) => v >= 0 && v <= 1));
  }
  const uniq = (f, n = 20) => assert.equal(new Set(ST.map(f)).size, n, String(f));
  uniq((g) => g.club.en);
  uniq((g) => g.club.ko);
  uniq((g) => g.club.ab);
  uniq((g) => g.club.crest.em);
  uniq((g) => g.club.say);
  uniq((g) => g.club.col);
  uniq((g) => g.club.kit.a + g.club.kit.b + g.club.kit.pat);
  uniq((g) => JSON.stringify(g.style));
  uniq((g) => g.skill);
  uniq((g) => g.title);
  uniq((g) => g.english.talk[0][0]);
  assert.equal(new Set(ST.flatMap((g) => g.club.names)).size, 220);
  for (let i = 1; i < 20; i++) assert.notEqual(ST[i].form, ST[i - 1].form, '이웃한 판의 포메이션 ' + (i + 1));
  assert.deepEqual(
    ST.map((g) => g.season.id),
    ST.map((_, i) => 1 + ((i / 5) | 0)),
  );
  assert.ok(ST[19].final && ST.filter((g) => g.final).length === 1);
  // 글에 쓰지 않기로 한 말이 없다
  const all = JSON.stringify([ST, L.LESSONS, Q.MEMBERS]).toLowerCase();
  for (const w of ['fifa', '귀신', '유령', '해골', '좀비', '피투성이', 'ghost', 'skull', 'blood', 'zombie', '!!'])
    assert.ok(!all.includes(w), w);
});
test('유니폼은 우리 팀과 또렷이 구별된다', () => {
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)),
    far = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i])),
    H = Q.STARLIGHT;
  for (const { club: c } of ST) {
    assert.ok(far(c.kit.a, H.kit.a) > 95, c.en + ' 윗옷');
    assert.ok(far(c.fan, H.fan) > 95, c.en + ' 응원석');
    assert.ok(far(c.col, H.col) > 80, c.en + ' 대표색');
  }
});
test('상대 힘과 영어 난이도는 판마다 조금씩 오른다', () => {
  for (let i = 1; i < 20; i++) {
    const d = ST[i].lv - ST[i - 1].lv;
    assert.ok(d > 0 && d < 0.4, `${i + 1}판 힘 ${d}`);
  }
  assert.deepEqual([ST[0].lv, ST[19].lv], [1, 6]);
  for (const age of Object.keys(C.AGES))
    for (const adj of [-0.6, 0, 0.5])
      for (let n = 2; n <= 20; n++) {
        const a = C.englishAt(n - 1, age, adj).d,
          b = C.englishAt(n, age, adj).d;
        assert.ok(b >= a && b - a < 0.2, `${age} ${n} ${a}→${b}`);
        if (!adj) assert.ok(b > a);
      }
  const lev = ST.map((g) => g.english.level);
  assert.equal(lev[0], 'K');
  assert.equal(lev[19], 'B1');
  assert.ok(lev.includes('A2'));
  const s = (age) => C.englishAt(10, age).d;
  assert.ok(s('low') < s('high') && s('high') < s('middle'));
  // 익히는 말도 시즌마다 길어진다
  const words = [0, 1, 2, 3].map((k) =>
    ST.slice(k * 5, k * 5 + 5)
      .flatMap((g) => g.english.talk.map((t) => t[0].split(' ').length))
      .reduce((a, b) => a + b),
  );
  for (let i = 1; i < 4; i++) assert.ok(words[i] > words[i - 1], words.join());
});
test('문제 수준 고르기는 정한 비율을 따른다', () => {
  const e = C.englishAt(5, 'high'),
    share = (kind) =>
      Array.from({ length: 1000 }, (_, i) => C.questionLevel(e, kind, i / 1000)).filter((x) => x === e.next).length / 1000;
  assert.ok(Math.abs(share('shot') - e.up) < 0.01);
  assert.ok(share('chain3') > share('chain2') && share('chain2') > share('shot'));
  for (let i = 0; i < 20; i++) assert.ok(e.types.includes(C.questionType(e, i / 20)));
});

/* ── 상태 전이 ── */
const win = { my: 2, their: 1, right: 5, asked: 6, skill: 1 },
  loss = { my: 0, their: 1, right: 3, asked: 5 };
test('이기면 다음 판이 열리고, 스무 번 이기면 컵을 든다', () => {
  let s = C.startState({ age: 'low' });
  for (let n = 1; n <= 20; n++) {
    assert.equal(C.current(s), n);
    assert.equal(C.isOpen(s, n + 1), false);
    const before = JSON.stringify(freeze(s)),
      r = C.finishMatch(s, win);
    assert.equal(JSON.stringify(s), before, '받은 상태는 그대로다');
    assert.equal(r.outcome, 'win');
    assert.equal(r.first, true);
    assert.equal(r.unlock.stage, n < 20 ? n + 1 : null);
    assert.equal(r.unlock.season, [5, 10, 15].includes(n) ? n / 5 + 1 : null);
    assert.equal(r.unlock.cup, n === 20);
    assert.equal(r.reward.badge, n);
    s = r.state;
    assert.deepEqual(C.fixState(JSON.parse(JSON.stringify(s))), s, '저장했다 읽어도 같다');
  }
  assert.equal(s.cleared, 20);
  assert.equal(s.cups, 1);
  assert.equal(C.current(s), 20);
  assert.equal(C.finishMatch(s, { ...win, n: 20 }).state.cups, 2);
});
test('지면 같은 상대, 두 번 지면 도움이 붙고 이기면 사라진다', () => {
  let s = C.startState(),
    base = C.matchSetup(s),
    r = C.finishMatch(s, loss);
  assert.deepEqual([r.outcome, r.help, C.current(r.state)], ['lose', 0, 1]);
  assert.equal(C.matchSetup(r.state).lv, base.lv);
  r = C.finishMatch(r.state, loss);
  assert.equal(r.help, 1);
  const h1 = C.matchSetup(r.state);
  assert.ok(h1.lv < base.lv && h1.hints > base.hints && h1.time > base.time && h1.english.d <= base.english.d);
  for (let i = 0; i < 6; i++) r = C.finishMatch(r.state, loss);
  assert.equal(r.help, 3);
  assert.equal(C.current(r.state), 1);
  r = C.finishMatch(r.state, win);
  assert.equal(C.helpLevel(r.state), 0);
  assert.equal(C.current(r.state), 2);
  // 비긴 것은 진 것으로 세지 않는다. 승부차기로 이기면 이긴 것이다
  r = C.finishMatch(r.state, { my: 1, their: 1 });
  assert.deepEqual([r.outcome, r.state.lose, r.unlock.stage], ['draw', 0, null]);
  assert.equal(C.finishMatch(r.state, { my: 1, their: 1, win: true }).unlock.stage, 3);
});
test('이긴 판을 다시 해도 앞으로 건너뛰지 않고, 앞선 판은 할 수 없다', () => {
  let s = C.startState();
  for (let i = 0; i < 4; i++) s = C.finishMatch(s, win).state;
  const again = C.finishMatch(s, { ...win, n: 2 });
  assert.equal(again.state.cleared, 4);
  assert.deepEqual([again.first, again.reward.badge, again.unlock.stage], [false, null, null]);
  assert.equal(C.finishMatch(s, { ...loss, n: 2 }).state.lose, 0);
  assert.equal(C.finishMatch(s, { ...win, n: 15 }).state.cleared, 5);
  assert.equal(C.matchSetup(s, 15).stage.n, 5);
});
test('정답률에 따라 영어가 천천히 맞춰진다', () => {
  const go = (right, n) => {
    let s = C.startState();
    for (let i = 0; i < n; i++) s = C.finishMatch(s, { my: 0, their: 0, right, asked: 10 }).state;
    return s.adj;
  };
  assert.equal(go(10, 1), 0.1);
  assert.equal(go(10, 30), 0.5);
  assert.equal(go(2, 1), -0.15);
  assert.equal(go(2, 30), -0.6);
  assert.equal(go(7, 30), 0);
  assert.equal(C.finishMatch(C.startState(), { my: 0, their: 0, right: 0, asked: 3 }).state.adj, 0);
  const s = C.setAge({ ...C.startState(), adj: 0.4, cleared: 3 }, 'middle');
  assert.deepEqual([s.age, s.adj, s.cleared], ['middle', 0, 3]);
});
test('이상한 값이 들어와도 무너지지 않는다', () => {
  for (const x of [
    null,
    undefined,
    5,
    'x',
    [],
    { cleared: 'a', stars: 3, learned: {}, badges: 'q', adj: NaN, lose: -4 },
    { cleared: 999, lose: 1e9 },
  ]) {
    const s = C.fixState(x);
    assert.ok(s.cleared >= 0 && s.cleared <= 20);
    C.matchSetup(x);
    const r = C.finishMatch(x, x);
    assert.ok(Number.isFinite(r.reward.pt));
  }
  assert.equal(C.getStage(0).n, 1);
  assert.equal(C.getStage(99).n, 20);
  C.getStage(3).club.kit.a = '#000000';
  assert.notEqual(C.getStage(3).club.kit.a, '#000000', '돌려준 값을 고쳐도 원본은 그대로');
});
test('예전 저장(soccer-v2)을 옮긴다', () => {
  for (let won = 0; won <= 6; won++) {
    const o = freeze({ v: 3, won, na: 'Red Foxes', pt: 7, miss: { a: 1 }, lev: 'K' }),
      n = C.migrateSave(o);
    assert.equal(n.na, 'Starlight FC');
    assert.equal(n.career.cleared, won * 3);
    assert.equal(n.pt, 7);
    assert.deepEqual(n.miss, { a: 1 });
    assert.deepEqual(C.migrateSave(n), n, '두 번 옮겨도 같다');
  }
  assert.equal(C.migrateSave({ na: '우리 반 최고' }).na, '우리 반 최고');
  assert.equal(C.migrateSave({ na: 'Knights' }).na, 'Starlight FC');
  assert.equal(C.migrateSave({ lev: 'B1' }).career.age, 'middle');
  assert.equal(C.migrateSave(null).career.cleared, 0);
  // 예전 기본 선수 이름은 새 명단으로, 아이가 지은 이름은 그대로, 주장은 늘 윤성현
  const five = C.migrateSave({ sq: [['Bruno', 'Arthur', '별이', 'Luna', 'Leo'], ['Rocky']] });
  assert.deepEqual(five.sq[0], Q.teamNames(null, ['', '', '', '', '', '별이']));
  assert.deepEqual([five.sq[0][0], five.sq[0][5], five.sq[0][9]], ['Yi Sun-sin', '별이', 'Yoon Seonghyeon']);
  assert.deepEqual(five.sq[1], ['Rocky']);
  assert.deepEqual(C.migrateSave(five), five);
  const kept = C.migrateSave({ won: 6, career: { ...C.startState(), cleared: 2 } });
  assert.equal(kept.career.cleared, 2);
});

/* ── 수업 ── */
test('수업 글과 문제가 모두 갖추어져 있다', () => {
  assert.equal(L.LESSONS.length, 20);
  assert.deepEqual(
    L.LESSONS.map((l) => l.id),
    C.SKILLS,
  );
  const qs = new Set();
  for (const l of L.LESSONS) {
    assert.ok(L.DID[l.id], l.id);
    assert.ok(l.key.every((k) => L.KEY_KO[k]));
    assert.ok(l.coach.length >= 3 && l.coach.every(([e, k]) => /[A-Za-z]/.test(e) && !/[가-힣]/.test(e) && /[가-힣]/.test(k)));
    assert.ok(l.time <= 30 && l.need >= 1 && l.bonus.need >= 1 && l.bonus.pt > 0);
    assert.equal(l.quiz.length, 2);
    for (const q of l.quiz) {
      assert.equal(new Set(q.slice(1, 5)).size, 4, q[0]);
      assert.ok(q[5] && q[7].ko);
      qs.add(q[0]);
    }
  }
  assert.equal(qs.size, 40);
});
const DT = 1 / 60,
  level = ['human', 'L1'];
function run(id, seed, { input, answer = 'good', sec = 30, hard = 0, keys = true } = {}) {
  const S = newMatch({ level, seed, hard }),
    r = L.startLesson(S, id);
  let t = 0,
    said = null;
  for (; t < sec && r.state !== 'done'; t += DT) {
    const I = input ? input(S, r, t) : L.demoInput(S, r);
    if (S.phase === 'ask') resolveAsk(S, answer);
    else if (S.phase === 'var') resolveVar?.(S, false);
    else step(S, DT, [I, {}]);
    const o = r.update(S, S.events.splice(0), DT, keys ? I : null);
    said = o.say || said;
    for (const p of S.P) assert.ok(Number.isFinite(p.x + p.z), id);
  }
  return { done: r.state === 'done', t, have: r.have, tries: r.tries, said };
}
const big = { skip: N !== 11 && 'sim.js 가 아직 11명 판이 아니다' };
for (const l of L.LESSONS)
  test(`수업 ${l.id}: 보기 동작으로 30초 안에 되고, 가만히 있으면 되지 않는다`, big, () => {
    for (const hard of [0, 3]) {
      for (const seed of [1, 2, 3, 4]) {
        const a = run(l.id, seed, { hard });
        assert.ok(a.done, `${l.id} 난이도 ${hard} 씨앗 ${seed}: ${a.have}/${l.need}`);
      }
      const b = run(l.id, 1, { hard, input: () => ({}) });
      assert.equal(b.done, false, l.id + ' 가만히 있었는데 성공');
    }
  });
test('슛 수업은 문제를 틀리면 다시 하게 한다', big, () => {
  for (const id of ['shoot', 'freekick', 'header']) {
    const a = run(id, 1, { answer: 'weak' });
    assert.equal(a.done, false, id);
    assert.ok(a.tries > 0 && a.said);
  }
});
test('경기 중 기술 보상: 여러 번 쓰면 한 번만 보상한다', () => {
  const S = newMatch({ level, seed: 1 }),
    tr = L.createTracker('rebound'),
    e = [{ e: 'rebound', t: 0, k: 1 }];
  assert.equal(tr.update(S, [], DT), null);
  assert.equal(tr.update(S, [{ e: 'rebound', t: 1, k: 1 }], DT), null, '상대가 한 것은 세지 않는다');
  const a = tr.update(S, e, DT);
  assert.ok(a.bonus && a.done && a.first);
  assert.equal(tr.update(S, e, DT).bonus, null);
  assert.equal(tr.count, 2);
});
test('스무 판의 준비 값으로 실제 경기가 돈다', () => {
  let s = C.startState();
  for (let n = 1; n <= 20; n++) {
    const m = C.matchSetup(s, n, FORM);
    assert.ok(FORM[m.form], m.form);
    if (N === 11) assert.equal(FORM[m.form].n, m.stage.form, '화면에 적힌 포메이션과 같다');
    assert.ok(m.ab.length === 11 && m.ab.flatMap(Object.values).every((v) => v >= 1 && v <= 5));
    const S = newMatch({ level: m.level, form: [Object.keys(FORM)[0], m.form], ab: [Q.BASE, m.ab], seed: n, hard: 0, len: 60 });
    let styled = 0;
    for (let i = 0; i < 60 * 8; i++) {
      if (S.phase === 'ask') resolveAsk(S, 'good');
      else step(S, DT, [{}, {}]);
      styled += C.applyStyle(S, m.style);
      S.events.length = 0;
    }
    assert.ok(styled >= 1 && styled < 30, '성향은 sim 이 값을 새로 만들 때만 다시 건다: ' + styled);
    for (const p of S.P) assert.ok(Number.isFinite(p.x + p.z));
    s = C.finishMatch(s, win).state;
  }
});
