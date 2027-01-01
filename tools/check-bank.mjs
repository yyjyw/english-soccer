// 문제 은행 검사: node tools/check-bank.mjs [K|A2|B1]  (level 을 주면 그 수준 문제를 모두 읽기 좋게 찍는다)
import vm from 'vm';
import fs from 'fs';
import path from 'path';
const root = path.resolve(import.meta.dirname, '..'),
  c = vm.createContext({});
for (const f of ['questions.js', 'questions2.js', 'kids.js', 'dic.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), c);
globalThis.BANK = vm.runInContext('BANK', c);
const mean = vm.runInContext('mean', c),
  { pool, nextQuestion, shuffled, KINDS } = await import('../bank.js'),
  bad = [],
  warn = [],
  norm = (s) => s.toLowerCase().replace(/[^a-z0-9가-힣:]+/g, ' ').trim();
const show = process.argv[2];
if (show) {
  for (const q of pool(show))
    console.log(`[${q[7].kind}/${q[7].type}] ${q[0]} >> ${q[1]} // ${q.slice(2, 5).join(' / ')}${q[7].say ? ` {${q[7].say}}` : ''} (${q[5]})`);
  process.exit();
}
for (const L of ['K', 'A2', 'B1']) {
  const all = pool(L),
    ids = new Map(),
    n = {},
    ty = {};
  if (all.length < 250) bad.push(`${L}: ${all.length}개, 250개 미만`);
  for (const q of all) {
    const w = (m) => bad.push(`${L} "${q[0].slice(0, 60)}": ${m}`),
      o = q.slice(1, 5),
      x = q[7];
    n[x.kind] = (n[x.kind] || 0) + 1;
    ty[x.type] = (ty[x.type] || 0) + 1;
    if (q.length !== 8 || q.slice(0, 6).some((s) => typeof s !== 'string' || !s.trim())) w('칸이 비었거나 모자람');
    if (new Set(o.map((s) => s.trim().toLowerCase())).size < 4) w('보기가 겹침');
    if ((q[0].match(/___/g) || []).length > 1) w('빈칸이 둘');
    if (/[가-힣]/.test(q[0] + o + (x.say || ''))) w('영어 칸에 한글');
    if (!/[가-힣]/.test(q[5])) w('우리말 풀이 없음');
    if (q[5].length > 70) w('풀이가 김');
    if (/['"]/.test(q[0] + o + q[5] + (x.ko || ''))) w('곧은 따옴표');
    if (/!!|\?\?|~~|—/.test(q[5] + (x.ko || ''))) w('문장부호');
    if ('pic' in x && !x.pic) w('그림 이름 틀림');
    if (x.type === 'listen' && !x.say) w('듣기 글 없음');
    if (L !== 'B1' && !x.ko && x.kind !== 'shot') w('우리말 뜻 없음');
    if (o.some((s) => / \| |:$/.test(s) || /^(ko|say|pic):/.test(s))) w('칸 구분 오류');
    const end = o.map((s) => /[.!?]$/.test(s));
    if (new Set(end).size > 1) w('보기 끝 문장부호가 섞임');
    const cap = o.map((s) => /^[A-Z]/.test(s));
    if (cap[0] !== cap[1] && cap[1] === cap[2] && cap[2] === cap[3] && !/^I\b/.test(o[0])) w('정답만 대소문자가 다름');
    const len = o.map((s) => s.length),
      mx = Math.max(...len.slice(1)),
      mn = Math.min(...len.slice(1));
    if (len[0] > 8 && len[0] > mx * 1.45) w(`정답이 혼자 김 ${len[0]}>${mx}`);
    if (mn > 8 && len[0] < mn * 0.6) w(`정답이 혼자 짧음 ${len[0]}<${mn}`);
    if ((x.kind === 'chain2' || x.kind === 'chain3') && q[0].length + o.join('').length > 140) w('연속 문제인데 김');
    const id = norm(q[0]);
    if (ids.has(id)) w('문제 글 중복');
    ids.set(id, q);
    // 빈칸을 정답으로 채운 문장이 같은 것도 중복
    const full = norm(q[0].replace('___', q[1]) + '>' + q[1]);
    if (ids.has('f' + full)) w('채운 문장 중복');
    ids.set('f' + full, q);
  }
  const rate = (a, f) => a.filter(f).length / a.length,
    L4 = (q) => q.slice(1, 5).map((s) => s.length),
    long = (q) => (([a, ...w]) => a > Math.max(...w))(L4(q)),
    short = (q) => (([a, ...w]) => a < Math.min(...w))(L4(q));
  console.log(`\n${L} ${all.length}개`, n, ty);
  for (const k of ['all', ...KINDS]) {
    const a = k === 'all' ? all : all.filter((q) => q[7].kind === k);
    if (!a.length) {
      bad.push(`${L} ${k}: 문제 없음`);
      continue;
    }
    const lo = rate(a, long),
      sh = rate(a, short),
      pos = [0, 0, 0, 0];
    const trials = Math.max(200, Math.ceil(20000 / a.length));
    for (const q of a) for (let i = 0; i < trials; i++) pos[shuffled(q).right]++;
    const p = pos.map((x) => x / a.length / trials);
    console.log(
      ` ${k.padEnd(7)} ${String(a.length).padStart(3)}  정답이 가장 긴 비율 ${(lo * 100).toFixed(0)}%  가장 짧은 비율 ${(sh * 100).toFixed(0)}%  섞은 뒤 위치 ${p.map((x) => (x * 100).toFixed(0)).join('/')}`,
    );
    if (lo > (k === 'all' ? 0.33 : 0.42)) bad.push(`${L} ${k}: 정답이 가장 긴 쪽으로 쏠림 ${(lo * 100).toFixed(0)}%`);
    if (sh > (k === 'all' ? 0.33 : 0.42)) bad.push(`${L} ${k}: 정답이 가장 짧은 쪽으로 쏠림 ${(sh * 100).toFixed(0)}%`);
    if (p.some((x) => Math.abs(x - 0.25) > 0.03)) bad.push(`${L} ${k}: 위치 쏠림`);
  }
  const ans = {};
  for (const q of all) ans[q[1]] = (ans[q[1]] || 0) + 1;
  console.log(' 자주 나온 정답', Object.entries(ans).sort((a, b) => b[1] - a[1]).slice(0, 8).map((x) => x.join(' ')).join(', '));
  // 뽑기: 형식, 처음 도는 동안 반복 없음, 틀린 문제가 돌아옴
  for (const kind of KINDS) {
    const size = all.filter((q) => q[7].kind === kind).length,
      seen = new Set();
    for (let i = 0; i < size; i++) {
      const q = nextQuestion({ level: L, kind, seen });
      if (seen.has(q[0])) {
        bad.push(`${L} ${kind}: ${i}번째에 벌써 반복`);
        break;
      }
      seen.add(q[0]);
    }
  }
  const m = { [all[5][0]]: 2 };
  let back = 0;
  for (let i = 0; i < 60; i++) if (nextQuestion({ level: L, kind: 'shot', miss: m })[0] === all[5][0]) back++;
  if (back < 3) bad.push(`${L}: 틀린 문제가 안 돌아옴`);
  console.log(` 틀린 문제 하나가 60번 중 ${back}번 다시 나옴`);
  if (L !== 'B1') {
    const no = new Set();
    for (const q of all)
      for (const w of `${q[0]} ${q.slice(1, 5).join(' ')} ${q[7].say || ''}`.match(/[A-Za-z][A-Za-z’]*/g) || []) if (!mean(w)) no.add(w);
    if (no.size) warn.push(`${L}: 낱말 뜻(dic.js) 없음 ${no.size}개: ${[...no].join(' ')}`);
  }
}
for (const L of ['B2', 'C1']) for (const k of KINDS) if (!nextQuestion({ level: L, kind: k })) bad.push(`${L} ${k}: 못 뽑음`);
if (nextQuestion({ level: 'my' }) !== null) bad.push('my 는 null 이어야 함');
if (warn.length) console.log('\n알림\n' + warn.join('\n'));
console.log(bad.length ? `\n고칠 것 ${bad.length}\n${bad.join('\n')}` : '\n모두 통과');
process.exit(bad.length ? 1 : 0);
