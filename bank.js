/* 문제 은행. 쓰는 법: import { nextQuestion } from './bank.js'
   nextQuestion({level:'K'|'A2'|'B1'|'B2'|'C1', kind:'shot'|'chain2'|'chain3'|'var'|'pen'|'keeper', seen, miss, types})
   돌려주는 값은 예전과 같은 배열 [문제, 정답, 오답, 오답, 오답, 풀이, 어려움(0·1), {ko, say, pic, type, kind}]. 없으면 null.
   seen: 이미 낸 문제 글(q[0])의 Set 이나 배열, miss: {문제 글: 남은 복습 횟수}. 둘 다 없어도 된다. */
import { gradeQuestion } from './elementary.js';
import { questionType } from './career.js';
import { K } from './bank-k.js';
import { A2 } from './bank-a2.js';
import { B1 } from './bank-b1.js';
import { pic } from './bank-pics.js';

export const KINDS = ['shot', 'chain2', 'chain3', 'var', 'pen', 'keeper'];
const HARDK = { chain2: 1, chain3: 1 };

export function parse(src) {
  const out = [];
  let kind = 'shot',
    type = 'blank';
  for (const raw of src.split('\n')) {
    const line = raw.trim().replace(/'/g, '’');
    if (!line) continue;
    if (line[0] === '#') {
      [kind, type] = line.slice(1).trim().split(/\s+/);
      continue;
    }
    const c = line.split(' | '),
      x = { type, kind };
    for (const s of c.slice(6)) {
      const i = s.indexOf(':'),
        k = s.slice(0, i),
        v = s.slice(i + 1).trim();
      x[k] = k === 'pic' ? pic(v) : v;
    }
    out.push([...c.slice(0, 6), HARDK[kind] || 0, x]);
  }
  return out;
}

const own = { K: parse(K), A2: parse(A2), B1: parse(B1) },
  pools = {};
/* 예전 문제(questions.js, kids.js 의 전역 BANK)도 함께 쓴다. 축구 영어 가운데 그림·듣기 쉬운 것은 저학년, 나머지는 고학년으로 */
/* global BANK */
const legacy = () => (typeof BANK === 'undefined' ? globalThis.BANK : BANK) || {};
const tag = (q, type) => {
  const x = q[7] || {};
  const y = Object.fromEntries(Object.entries(x).filter((e) => e[1]));
  return [...q.slice(0, 6), q[6] ? 1 : 0, { ...y, type: x.say ? 'listen' : x.pic ? 'pic' : type, kind: 'shot' }];
};
export function pool(level) {
  if (pools[level]) return pools[level];
  const old = legacy(),
    kid = (old.K?.q || []).map((q) => tag(q, 'soccer')),
    low = (q) => !q[6] && (q[7].say || q[7].pic),
    add = {
      K: () => kid.filter(low),
      A2: () => [...kid.filter((q) => !low(q)), ...(old.A2?.q || []).map((q) => tag(q, 'blank'))],
    }[level] || (() => (old[level]?.q || []).map((q) => tag(q, 'blank')));
  const all = [...(own[level] || []), ...add()],
    m = new Map();
  for (const q of all) if (!m.has(q[0])) m.set(q[0], q);
  const r = [...m.values()];
  if (r.length) pools[level] = r;
  return r;
}

/* 쓰임에 맞는 문제. 고등·성인은 예전 문제로 차고, 심판·골키퍼 문제는 중등 것을 쓴다 */
function forKind(level, kind) {
  const all = pool(level),
    of = (k) => all.filter((q) => q[7].kind === k);
  if (own[level]) return of(kind).length ? of(kind) : of('shot');
  if (kind === 'var' || kind === 'keeper' || kind === 'pen') return pool('B1').filter((q) => q[7].kind === kind);
  const h = all.filter((q) => !!q[6] === (kind !== 'shot'));
  return h.length ? h : all;
}

const when = new Map(),
  lastType = {},
  pick = (a) => a[(Math.random() * a.length) | 0];
let turn = 0;
export function nextQuestion({ level = 'K', kind = 'shot', seen, miss, types, age, progress } = {}) {
  if (['low','mid','high'].includes(age)) return gradeQuestion({ age, progress, seen, miss, kind });
  const all = pool(level);
  if (!all.length) return null;
  if (!KINDS.includes(kind)) kind = 'shot';
  let from = forKind(level, kind);
  if (kind === 'pen' && own[level] && Math.random() < 0.4) from = forKind(level, 'shot');
  const out = (q) => {
    when.set(q[0], ++turn);
    lastType[kind] = q[7].type;
    return q;
  };
  /* 틀린 문제는 세 문제 넘게 지난 뒤 다시 낸다. 보통 슛에서는 심판·연속 문제에서 틀린 것도 돌아온다 */
  if (miss) {
    const due = (kind === 'shot' ? all : from).filter((q) => miss[q[0]] > 0 && turn - (when.get(q[0]) ?? -9) > 3);
    if (due.length && Math.random() < 0.4) return out(pick(due));
  }
  const s = seen instanceof Set ? seen : new Set(seen || []);
  let c = from.filter((q) => !s.has(q[0]) && !when.has(q[0]));
  if (!c.length) c = from.filter((q) => !s.has(q[0]));
  if (!c.length) c = [...from].sort((a, b) => (when.get(a[0]) || 0) - (when.get(b[0]) || 0)).slice(0, Math.max(3, from.length / 3));
  /* 같은 유형이 이어지지 않게 유형을 먼저 고른다. 유형은 남은 문제 수의 제곱근에 비례해 뽑는다 */
  const g = {};
  for (const q of c) (g[q[7].type] ||= []).push(q);
  let ts = Object.keys(g);
  if (ts.length > 1) ts = ts.filter((t) => t !== lastType[kind]);
  // 단계별 학습 유형 중 아직 남은 것을 우선하고, 없으면 일반 출제 규칙을 쓴다.
  const preferred = types?.filter((t) => ts.includes(t));
  if (preferred?.length) return out(pick(g[questionType({ types: preferred })]));
  let r = Math.random() * ts.reduce((a, t) => a + Math.sqrt(g[t].length), 0);
  const t = ts.find((t) => (r -= Math.sqrt(g[t].length)) < 0) || ts[0];
  return out(pick(g[t]));
}
/* 답 네 개를 고르게 섞는다 */
export function shuffled(q) {
  const a = q.slice(1, 5);
  for (let i = 3; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
  return { opts: a, right: a.indexOf(q[1]) };
}
