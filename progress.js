// 저장 데이터와 성장: 예전 저장 읽기, 매일 목표, 선수 경험치, 리그 순위표, 컵. 화면과 분리되어 있어 테스트할 수 있다.
import { SQUAD, BASE, POS, OLD5 } from './squad.js';
export const KEY = 'soccer-v2',
  VER = 4;
const M = SQUAD[0].length,
  names = (t) => SQUAD[t].map((x) => x[0]),
  bases = () => BASE.map((a) => ({ ...a }));
export const fresh = () => ({
  v: VER,
  mode: 'league',
  hard: '3',
  lev: 'auto',
  n: 't1',
  pn: '3',
  form: null,
  cele: 'cheer',
  sq: [names(0), names(1)],
  ab: bases(),
  xp: Array(M).fill(0),
  pt: 0,
  bd: {},
  rec: { w: 0, d: 0, l: 0, g: 0, sv: 0, q: 0, top: {} },
  drilled: false,
  auto: true,
  kosub: true,
  chaos: false,
  lg: '1',
  won: 0,
  miss: {},
  pq: null,
  tbl: null,
  cup: null,
  cups: 0,
  day: null,
  stk: 0,
});
const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : null);
// 저장된 글자를 읽어 지금 판의 모양으로 바꾼다. 깨진 값은 기본값으로 둔다
export function loadSave(txt) {
  const N = fresh();
  let o = null;
  try {
    o = obj(JSON.parse(txt || 'null'));
  } catch {}
  if (!o) return N;
  let s = { ...N, ...o };
  if (!(o.v >= 3)) {
    // 아주 오래된 저장: 팀 이름, 단어장, 열린 상대만 남기고 나머지는 새로 시작
    const { lg, won, miss, pq, ...rest } = N;
    void [lg, won, miss, pq];
    s = { ...s, ...rest };
  } else if (o.v < 4 && o.sq?.[0]?.length!==11) {
    const Q = ['Rocky', 'Bones', 'Shadow', 'Hexa', 'Skully'],
      B5 = [
        { sp: 2, sh: 1, ps: 3, df: 4 },
        { sp: 3, sh: 2, ps: 3, df: 4 },
        { sp: 4, sh: 2, ps: 3, df: 3 },
        { sp: 3, sh: 3, ps: 4, df: 2 },
        { sp: 3, sh: 4, ps: 3, df: 2 },
      ];
    s.sq = [names(0), names(1)];
    s.ab = bases();
    OLD5.forEach((n, i) => {
      for (const t of [0, 1]) {
        const x = o.sq?.[t]?.[i];
        if (typeof x === 'string' && x.trim() && !(t && x === Q[i])) s.sq[t][n] = x;
      }
      // 훈련으로 올린 만큼만 새 능력에 더한다
      for (const k in B5[i]) s.ab[n][k] = Math.min(5, s.ab[n][k] + Math.max(0, (o.ab?.[i]?.[k] ?? 0) - B5[i][k]));
    });
    const top = {};
    for (const [i, v] of Object.entries(obj(o.rec)?.top || {})) if (OLD5[i] != null) top[OLD5[i]] = v;
    s.rec = { ...N.rec, ...obj(o.rec), top };
    s.form = null;
    s.n = o.n === '3' ? 't2' : o.n || N.n;
  }
  const O = { Knights: 'Red Foxes', Skeletons: 'Blue Sharks' };
  for (const k of ['na', 'nb']) if (O[s[k]]) s[k] = O[s[k]];
  s.v = VER;
  s.rec = { ...N.rec, ...obj(s.rec) };
  s.rec.top = obj(s.rec.top) || {};
  s.sq = [0, 1].map((t) => N.sq[t].map((d, i) => (typeof s.sq?.[t]?.[i] === 'string' && s.sq[t][i].trim() ? s.sq[t][i] : d)));
  s.ab = BASE.map((b, i) =>
    Object.fromEntries(Object.entries(b).map(([k, v]) => [k, Math.max(1, Math.min(5, +s.ab?.[i]?.[k] || v))])),
  );
  s.xp = Array.from({ length: M }, (_, i) => Math.max(0, +s.xp?.[i] || 0));
  s.pt = Math.max(0, +s.pt || 0);
  s.won = Math.max(0, Math.min(6, +s.won || 0));
  if (!(+s.lg >= 1 && +s.lg <= 20)) s.lg = '1';
  if (!/^[0-3]$/.test(s.hard)) s.hard = N.hard;
  for (const k of ['bd', 'miss']) s[k] = obj(s[k]) || {};
  return s;
}

/* ── 매일 목표 ── */
export const TASK = {
  q: ['영어 문제 8개 맞히기', 8],
  goal: ['골 2개 넣기', 2],
  power: ['2연속 정답 파워 슛으로 골 넣기', 1],
  legend: ['3연속 정답 전설 슛으로 골 넣기', 1],
  combo: ['연속 정답 4번 이어 가기', 4],
  keep: ['영어를 듣고 슛 2번 막기', 2],
  play: ['경기 2번 끝까지 하기', 2],
  pass: ['패스 20번 하기', 20],
  miss: ['전에 틀린 문제 2개 맞히기', 2],
};
export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function today(set, now = new Date()) {
  const d = dayKey(now);
  if (set.day?.d === d) return set.day;
  let h = 7;
  for (const c of d) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const pool = ['goal', 'power', 'legend', 'combo', 'keep', 'play', 'pass'];
  if (Object.keys(set.miss || {}).length >= 2) pool.push('miss');
  const a = pool.splice(h % pool.length, 1)[0],
    b = pool[(h >>> 5) % pool.length];
  set.day = { d, g: ['q', a, b].map((id) => ({ id, have: 0 })), all: false };
  return set.day;
}
// 목표를 v만큼 올린다(max 면 가장 큰 값으로). 이번에 끝낸 목표를 돌려준다
export function bump(set, id, v = 1, max = false, now = new Date()) {
  const D = today(set, now),
    out = [];
  for (const g of D.g) {
    const n = TASK[g.id]?.[1];
    if (g.id !== id || g.have >= n) continue;
    g.have = Math.min(n, max ? Math.max(g.have, v) : g.have + v);
    if (g.have >= n) {
      set.pt += 4;
      out.push(TASK[id][0]);
    }
  }
  if (!D.all && D.g.every((g) => g.have >= (TASK[g.id]?.[1] ?? 0))) {
    D.all = true;
    set.pt += 6;
    const y = new Date(now);
    y.setDate(y.getDate() - 1);
    set.stk = set.last === dayKey(y) ? (set.stk || 0) + 1 : 1;
    set.last = D.d;
  }
  return out;
}

/* ── 선수 경험치: 경기에서 한 일로 쌓이고, 오르면 자리에 맞는 능력이 한 칸 는다 ── */
const NEED = 10,
  ORDER = { Goalkeeper: ['df', 'ps', 'sp', 'sh'], Defender: ['df', 'sp', 'ps', 'sh'], Midfielder: ['ps', 'sp', 'sh', 'df'], Forward: ['sh', 'sp', 'ps', 'df'] };
export const level = (xp) => {
  let l = 1,
    n = NEED,
    r = xp;
  while (r >= n) {
    r -= n;
    n += 6;
    l++;
  }
  return { l, have: r, need: n };
};
export function grow(set, P, won) {
  const out = [];
  for (const p of P) {
    if (p.t || p.i >= M) continue;
    const n = p.n,
      x =
        2 +
        (won ? 2 : 0) +
        n.goal * 4 +
        n.assist * 3 +
        Math.min(6, (n.save || 0) * 2) +
        Math.min(4, n.tackle || 0) +
        Math.min(4, n.skill || 0),
      a = level(set.xp[p.i]).l;
    set.xp[p.i] += x;
    const b = level(set.xp[p.i]).l;
    for (let l = a; l < b; l++) {
      const k = ORDER[POS[p.i][0]].find((k) => set.ab[p.i][k] < 5);
      if (k) set.ab[p.i][k]++;
      out.push({ i: p.i, l: l + 1, k: k || null });
    }
  }
  return out;
}

/* ── 리그 순위표: 0 은 우리 팀, 1~6 은 상대. 우리가 한 경기 할 때 다른 팀들도 한 경기씩 한다 ── */
const row = () => ({ p: 0, w: 0, d: 0, l: 0, f: 0, a: 0 });
export function playRound(set, lv, my, their, rnd = Math.random) {
  if (!set.tbl || set.tbl.end) set.tbl = { no: (set.tbl?.no || 0) + 1, r: Array.from({ length: 7 }, row) };
  const R = set.tbl.r,
    put = (i, j, x, y) => {
      const A = R[i],
        B = R[j];
      A.p++;
      B.p++;
      A.f += x;
      A.a += y;
      B.f += y;
      B.a += x;
      if (x > y) (A.w++, B.l++);
      else if (x < y) (B.w++, A.l++);
      else (A.d++, B.d++);
    };
  put(0, lv, my, their);
  const o = [1, 2, 3, 4, 5, 6].filter((i) => i !== lv);
  for (let i = o.length; i-- > 1;) {
    const j = (rnd() * (i + 1)) | 0;
    [o[i], o[j]] = [o[j], o[i]];
  }
  // 뒤 상대일수록 강하지만 이변도 있다. 남는 한 팀은 쉰다
  for (let i = 0; i + 1 < o.length; i += 2) {
    const g = (a, b) => Math.max(0, Math.round(rnd() * 2.6 + (a - b) * 0.22 - 0.2));
    put(o[i], o[i + 1], g(o[i], o[i + 1]), g(o[i + 1], o[i]));
  }
}
export const standing = (set) =>
  (set.tbl?.r || Array.from({ length: 7 }, row))
    .map((r, i) => ({ i, ...r, pts: r.w * 3 + r.d, gd: r.f - r.a }))
    .sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.f - a.f || a.i - b.i);

/* ── 컵: 8강, 준결승, 결승. 져도 그 자리에서 다시 도전한다 ── */
export const ROUND = ['8강', '준결승', '결승'];
export function cupNow(set, rnd = Math.random) {
  if (!set.cup || !(set.cup.opp?.length === 3) || !(set.cup.r < 3))
    set.cup = { r: 0, opp: [1 + ((rnd() * 2) | 0), 3 + ((rnd() * 2) | 0), 5 + ((rnd() * 2) | 0)] };
  return set.cup;
}
// 이겼을 때 부른다. 우승이면 true
export function cupWin(set) {
  const c = cupNow(set);
  if (++c.r < 3) return false;
  set.cups = (set.cups || 0) + 1;
  set.cup = null;
  return true;
}
