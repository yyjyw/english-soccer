// 실행에 필요한 파일만 모은다.
//   node tools/build.mjs            build/web 을 만들고 검사
//   node tools/build.mjs --android  앱에 넣을 build/android-web 을 만들고 검사
//   node tools/build.mjs --serve    build/web 을 만든 뒤 이 컴퓨터에서 열어 보기 (http://localhost:8080)
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawnSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..'),
  android = process.argv.includes('--android'),
  out = path.join(root, 'build', android ? 'android-web' : 'web'),
  bad = [],
  warn = [],
  rel = (f) => path.relative(root, f).split(path.sep).join('/'),
  isFile = (f) => fs.existsSync(f) && fs.statSync(f).isFile(),
  MB = 1048576;

/* 1. index.html 고치기: 바깥 글꼴 주소를 저장소 안 글꼴로 바꾸고, 바깥 접속을 브라우저가 막게 한다 */
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
html = html.replace(/<link\b[^>]*fonts\.(?:googleapis|gstatic)\.com[^>]*>\s*/g, '');
const head = [
  `<meta http-equiv="Content-Security-Policy" content="default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'none'" />`,
];
if (!html.includes('assets/fonts/fonts.css')) head.push('<link rel="stylesheet" href="assets/fonts/fonts.css" />');
if (android) head.push('<script src="android.js"></script>');
if (!/<meta charset=[^>]*>/.test(html)) bad.push('index.html: <meta charset> 가 없습니다');
html = html.replace(/<meta charset=[^>]*>/, (m) => [m, ...head].join('\n    '));

/* 2. index.html 에서 시작해 실제로 불러오는 파일을 따라간다 */
const seen = new Map(), // 저장소 안 경로 -> 내용(글 파일)
  imap = JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)?.[1] || '{}').imports || {},
  noComment = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
function local(ref, from, why) {
  ref = ref.trim().split(/[?#]/)[0];
  if (!ref || /^(data|blob|javascript|about):/.test(ref)) return;
  if (/^(\w+:)?\/\//.test(ref)) return void bad.push(`${rel(from)}: 바깥 주소 ${ref}`);
  const f = path.resolve(ref.startsWith('/') ? root : path.dirname(from), ref.replace(/^\//, ''));
  if (!f.startsWith(root + path.sep)) return void bad.push(`${rel(from)}: 저장소 밖 파일 ${ref}`);
  if (!isFile(f)) return void bad.push(`${rel(from)}: ${why} ${ref} 파일이 없습니다`);
  visit(f);
}
const spec = (s, from) => {
  if (/^[./]/.test(s)) return local(s, from, '불러오는');
  if (imap[s]) return local(imap[s], path.join(root, 'index.html'), 'importmap 의');
  const k = Object.keys(imap).find((k) => k.endsWith('/') && s.startsWith(k));
  if (k) return local(imap[k] + s.slice(k.length), path.join(root, 'index.html'), 'importmap 의');
  bad.push(`${rel(from)}: '${s}' 를 어디서 불러올지 모릅니다`);
};
function visit(f, text) {
  const r = rel(f);
  if (seen.has(r)) return;
  const ext = path.extname(f).slice(1);
  seen.set(r, null);
  if (!/^(html|js|mjs|css|svg)$/.test(ext)) return;
  text ??= fs.readFileSync(f, 'utf8');
  seen.set(r, text);
  if (ext === 'css' || ext === 'html') css(text, f);
  if (ext === 'js' || ext === 'mjs') js(text, f);
  if (ext === 'html') {
    const t = text.replace(/<!--[\s\S]*?-->/g, '');
    for (const m of t.matchAll(/<(?:script|img|audio|video|source|link)\b[^>]*?\s(?:src|href)="([^"]+)"/g))
      if (m[1] !== 'android.js') local(m[1], f, '불러오는');
    for (const m of t.matchAll(/<script type="module">([\s\S]*?)<\/script>/g)) js(m[1], f);
  }
}
const css = (t, f) => {
  t = noComment(t);
  for (const m of t.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g)) if (!m[2].startsWith('#')) local(m[2], f, 'url()');
  for (const m of t.matchAll(/@import\s+['"]([^'"]+)['"]/g)) local(m[1], f, '@import');
};
const js = (t, f) => {
  if (rel(f).startsWith('vendor/') && !/^\s*import|[;}]import|\bfrom\s*["']/.test(t)) return;
  t = noComment(t);
  for (const m of t.matchAll(/(?:^|[;}\n])\s*(?:import|export)\b[^'"`;()]*?\bfrom\s*(['"])([^'"\n]+)\1/g)) spec(m[2], f);
  for (const m of t.matchAll(/(?:^|[;}\n])\s*import\s*(['"])([^'"\n]+)\1/g)) spec(m[2], f);
  for (const m of t.matchAll(/\bimport\(\s*(['"])([^'"\n]+)\1/g)) {
    // 있으면 쓰는 모듈(try/catch)일 수 있으므로 없을 때는 알리기만 한다
    const n = bad.length;
    spec(m[2], f);
    if (bad.length > n) warn.push(...bad.splice(n));
  }
  for (const m of t.matchAll(/new URL\(\s*(['"])([^'"\n]+)\1\s*,\s*import\.meta\.url/g)) if (/\.\w+$/.test(m[2])) local(m[2], f, 'new URL()');
};
visit(path.join(root, 'index.html'), html);

/* 3. assets 는 코드가 이름을 만들어 부르기도 하므로 실행용 형식은 모두 담는다 */
const RUN = /\.(js|json|css|webp|png|jpg|svg|mp3|ogg|m4a|wav|glb|bin|ktx2|hdr|wasm|woff2)$/i;
const walk = (d) =>
  fs.existsSync(d)
    ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]))
    : [];
const skipped = [];
for (const f of walk(path.join(root, 'assets')))
  if (RUN.test(f)) visit(f);
  else skipped.push(rel(f));
if (fs.existsSync(path.join(root, 'LICENSES.md'))) seen.set('LICENSES.md', null);
if (fs.existsSync(path.join(root, 'assets/fonts/OFL.txt'))) seen.set('assets/fonts/OFL.txt', null);

/* 4. 내보내기 */
fs.rmSync(out, { recursive: true, force: true });
for (const r of seen.keys()) {
  const to = path.join(out, r);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  if (r === 'index.html') fs.writeFileSync(to, html);
  else fs.copyFileSync(path.join(root, r), to);
}
if (android) fs.copyFileSync(path.join(root, 'android/web/android.js'), path.join(out, 'android.js'));

/* 5. 검사: 바깥 주소(주석과 이름공간 표기는 접속이 아니므로 뺀다), 문법, 크기, 글꼴 */
const NS = /^https?:\/\/(www\.w3\.org\/(\d{4}\/|XML\/)|ns\.adobe\.com\/)/;
for (const f of walk(out)) {
  const r = path.relative(out, f);
  if (!/\.(html|js|mjs|css|json|svg)$/.test(f)) continue;
  const t = fs.readFileSync(f, 'utf8');
  for (const m of t.matchAll(/(?:https?|wss?):\/\/[^\s'"`)<>\\]*|(?<=["'`(])\/\/[\w-]+(?:\.[\w-]+)+[^\s'"`)]*/g)) {
    if (NS.test(m[0])) continue;
    const line = t.slice(t.lastIndexOf('\n', m.index) + 1, m.index),
      inBlock = t.lastIndexOf('/*', m.index) > t.lastIndexOf('*/', m.index);
    if (/\.(js|mjs|css)$/.test(f) && (inBlock || (!/\.css$/.test(f) && /(^|\s)\/\/(\s|$)/.test(line)))) continue;
    bad.push(`${r}:${t.slice(0, m.index).split('\n').length}: 바깥 주소 ${m[0].slice(0, 90)}`);
  }
  if (/\.m?js$/.test(f)) {
    // 모듈은 표준 입력으로 검사해야 확장자와 상관없이 맞게 본다
    const mod = /^\s*(import\b(?!\()|export\b)/m.test(t) || /[;}]export\s*\{/.test(t),
      c = spawnSync(process.execPath, [`--input-type=${mod ? 'module' : 'commonjs'}`, '--check'], { input: t, encoding: 'utf8' });
    if (c.status) bad.push(`${r}: 문법 오류\n${c.stderr.split('\n').slice(0, 5).join('\n')}`);
  }
}
const all = walk(out).map((f) => [path.relative(out, f), fs.statSync(f).size]),
  total = all.reduce((a, b) => a + b[1], 0);
if (total > 60 * MB) bad.push(`전체 ${(total / MB).toFixed(1)}MB: 60MB 를 넘습니다`);

const cf = path.join(root, 'assets/fonts/chars.txt'),
  have = new Set(isFile(cf) ? fs.readFileSync(cf, 'utf8') : ''),
  used = new Set();
for (const f of [
  ...fs.readdirSync(root).filter((n) => /\.(js|html|css|json)$/.test(n) && n !== 'package.json'),
  ...walk(path.join(root, 'assets')).filter((f) => /\.(js|json)$/.test(f)).map(rel),
])
  for (const c of fs.readFileSync(path.join(root, f), 'utf8')) if (c >= ' ') used.add(c);
const miss = [...used].filter((c) => !have.has(c));
if (miss.length)
  warn.push(`글꼴에 없는 새 글자 ${miss.length}개(${miss.slice(0, 40).join('')}): python3 tools/build-fonts.py 를 다시 돌리세요. 그때까지는 기기 글꼴로 보입니다`);

console.log(`${rel(out)}: 파일 ${all.length}개, ${(total / MB).toFixed(2)}MB`);
for (const [n, s] of all.sort((a, b) => b[1] - a[1]).slice(0, 5)) console.log(`  ${(s / MB).toFixed(2)}MB  ${n}`);
if (skipped.length) console.log(`  싣지 않은 assets 파일 ${skipped.length}개: ${skipped.slice(0, 6).join(', ')}`);
for (const w of new Set(warn)) console.log('알림:', w);
if (bad.length) {
  for (const b of new Set(bad)) console.error('문제:', b);
  process.exit(1);
}
console.log('검사 통과: 바깥 주소 없음, 빠진 파일 없음, 문법 오류 없음');

if (process.argv.includes('--serve')) {
  const T = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', mp3: 'audio/mpeg', ogg: 'audio/ogg', wasm: 'application/wasm', woff2: 'font/woff2' };
  const port = +process.env.PORT || 8080;
  http
    .createServer((q, r) => {
      let p;
      try {
        p = path.join(out, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
      } catch {}
      if (!p || !p.startsWith(out + path.sep) || !isFile(p)) return r.writeHead(404).end();
      r.writeHead(200, { 'content-type': T[p.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-cache' });
      fs.createReadStream(p).pipe(r);
    })
    .listen(port, () => console.log(`http://localhost:${port} 를 여세요. 끝내려면 Ctrl+C`));
}
