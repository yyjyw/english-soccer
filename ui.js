// 화면 조각: 그림·글 만들기와 HUD 그리기만 한다. 경기 흐름은 game.js, 규칙은 sim.js 가 맡는다.
import { F, N } from './sim.js';
import { crestURL, lum } from './clubs.js';
const $ = (i) => document.getElementById(i),
  esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const inkOn = (c) => (lum(c) > 0.56 ? '#10141a' : '#fff');
const CR = {};
export const crest = (c) => (CR[c.ab.trim()] ??= crestURL(c, 160));

/* ── 아이콘(24칸) ── */
const IC = {
  ball: '<circle cx="12" cy="12" r="9"/><path d="M12 7.6l4 2.9-1.5 4.7h-5L8 10.5z" fill="currentColor"/><path d="M12 3.2v4.4M20.3 9.5 16 10.5M17.2 19l-2.7-3.8M6.8 19l2.7-3.8M3.7 9.5 8 10.5"/>',
  shoot: '<circle cx="16.5" cy="7.5" r="4.5"/><path d="M3 20.5l7.5-7.5M2.5 14l4-4M9 21l4-4"/>',
  pass: '<path d="M3 17c4-8 9-9 16-9M14 3.5 19.5 8 15 13"/><circle cx="4" cy="19" r="1.8" fill="currentColor"/>',
  run: '<path d="M4 5l7 7-7 7M12 5l7 7-7 7"/>',
  skill: '<path d="M4 14a8 8 0 1 1 4 6M4 20v-6h6"/>',
  swap: '<path d="M4 8h15l-4-4M20 16H5l4 4"/>',
  tackle: '<path d="M4 5v7c0 3 2 4 5 4h9a3 3 0 0 1 3 3H4M4 12h6"/>',
  slide: '<path d="M3 19h18M5 14l6-2 8 2M9 6l4 6"/><circle cx="8" cy="4.5" r="1.8"/>',
  shirt: '<path d="M8 3 2.5 6.5 5 11l2-1v11h10V10l2 1 2.5-4.5L16 3c-1 2-2.3 2.8-4 2.8S9 5 8 3z"/>',
  cone: '<path d="M10 3h4l5 16H5zM3 20.5h18M8.3 9h7.4M7 14h10"/>',
  star: '<path d="M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 16.9 6.4 20l1.3-6.2L3 9.5l6.3-.7z"/>',
  cup: '<path d="M7 3h10v6a5 5 0 0 1-10 0zM7 5H3c0 4 1.5 6 4.5 6M17 5h4c0 4-1.5 6-4.5 6M12 14v4M7.5 21h9M9 18h6"/>',
  gear: '<path d="M4 7h9M18 7h2M4 17h2M11 17h9"/><circle cx="15.5" cy="7" r="2.5"/><circle cx="8.5" cy="17" r="2.5"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="3.5"/>',
  ear: '<path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a9 9 0 0 1 0 12"/>',
  lock: '<path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>',
  x: '<path d="M5 5l14 14M19 5 5 19"/>',
};
export const icon = (n) =>
  `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n] || ''}</svg>`;

/* ── 유니폼 그림 ── */
let uid = 0;
export function kitSVG(club, { no = 10, back = false, shorts = true } = {}) {
  const K = club.kit,
    id = 'k' + ++uid,
    BODY = 'M36 8 L14 18 L2 42 L17 50 L24 40 L24 98 L76 98 L76 40 L83 50 L98 42 L86 18 L64 8 Q50 20 36 8 Z';
  let p = '';
  const B = K.b;
  if (K.pat === 'stripes') for (const x of [27, 45, 63]) p += `<path d="M${x} 0h10v100h-10z" fill="${B}"/>`;
  if (K.pat === 'hoops') for (const y of [26, 48, 70, 92]) p += `<path d="M0 ${y}h100v11H0z" fill="${B}"/>`;
  if (K.pat === 'half') p = `<path d="M50 0h50v100H50z" fill="${B}"/>`;
  if (K.pat === 'sash') p = `<path d="M18 18 34 8 82 84 66 98z" fill="${B}"/>`;
  if (K.pat === 'chevron')
    p = [
      [36, 8],
      [50, 5],
      [61, 3],
    ]
      .map(([y, w]) => `<path d="M14 ${y - 8} 50 ${y + 12} 86 ${y - 8}" fill="none" stroke="${B}" stroke-width="${w}"/>`)
      .join('');
  if (K.pat === 'fade') p = `<path d="M0 62h100v40H0z" fill="${B}"/><path d="M0 50h100v7H0z" fill="${B}"/>`;
  if (K.pat === 'shards')
    p = `<g fill="${B}"><path d="M24 30 46 38 30 60zM60 22 78 34 66 48zM40 62 64 56 58 80zM22 74 40 84 26 98zM66 70 80 66 78 92z"/></g>`;
  const col = K.s || K.a;
  return `<svg class="kit" viewBox="0 0 100 ${shorts ? 132 : 102}" aria-hidden="true"><defs><clipPath id="${id}"><path d="${BODY}"/></clipPath></defs>${
    shorts ? `<path d="M25 101h50l4 29H54l-4-15-4 15H21z" fill="${col}" stroke="#0004"/><path d="M25 101h50l.6 4H24.4z" fill="${K.t}"/>` : ''
  }<g clip-path="url(#${id})"><path d="M0 0h100v100H0z" fill="${K.a}"/>${p}<path d="M0 38 20 53 17 58-4 44zM100 38 80 53 83 58 104 44z" fill="${K.t}"/><path d="M66 0h34v100H76V40z" fill="#000" opacity=".1"/></g><path d="${BODY}" fill="none" stroke="#0005" stroke-width="1.2"/><path d="M36 8Q50 20 64 8" fill="none" stroke="${K.t}" stroke-width="4"/>${
    back
      ? `<text x="50" y="66" font-size="40" text-anchor="middle" class="kn" fill="${K.num}" stroke="${K.no2 || K.a}" stroke-width="3" paint-order="stroke">${no}</text>`
      : `<image href="${crest(club)}" x="55" y="26" width="14" height="14"/><text x="50" y="66" font-size="24" text-anchor="middle" class="kn" fill="${K.num}" stroke="${K.no2 || K.a}" stroke-width="2.5" paint-order="stroke">${no}</text>`
  }</svg>`;
}

/* ── 능력 막대, 구단 상세 ── */
export const POW = [
  ['sh', '공격'],
  ['ps', '패스'],
  ['df', '수비'],
  ['sp', '속도'],
];
const pips = (v, max = 5) =>
  `<u class="pip" role="img" aria-label="${max}칸 중 ${v}칸">${Array.from({ length: max }, (_, i) => `<i class="${i < v ? 'on' : ''}"></i>`).join('')}</u>`;
export const powBars = (c) => `<div class="pows">${POW.map(([k, n]) => `<span>${n}</span>${pips(c.pow[k])}`).join('')}</div>`;
export const clubGrid = (clubs, on, off) =>
  `<div class="cgrid" role="group" aria-label="구단">${Object.entries(clubs)
    .map(
      ([k, c]) =>
        `<button data-club="${k}" class="${k === on ? 'on' : ''}" aria-pressed="${k === on}" ${k === off ? 'disabled' : ''}><img src="${crest(c)}" alt=""><b>${c.ko}</b></button>`,
    )
    .join('')}</div>`;
export const clubCard = (c) =>
  `<div class="ccard" style="--c:${c.col}">${kitSVG(c)}<div><h3>${c.ko} <small lang="en">${c.en}</small></h3><p>${c.say}</p>${powBars(c)}</div></div>`;

/* ── 선수 카드 ── */
export const rating = (ab, i) => {
  const w = i ? { sp: 3, sh: i < N / 2 ? 1 : 4, ps: 3, df: i < N / 2 ? 4 : 1 } : { df: 6, ps: 2, sp: 2, sh: 0 };
  let s = 0,
    n = 0;
  for (const k in w) {
    s += ab[k] * w[k];
    n += w[k];
  }
  return Math.round(42 + (s / n) * 11);
};
export const playerCard = ({ club, name, no, role, ab, i, tag = '', on, data = '' }) =>
  `<button class="pcard ${on ? 'on' : ''}" ${data} style="--c:${club.kit.a};--ci:${club.kit.num}"><span class="ov">${rating(ab, i)}<small>${role}</small></span>${kitSVG(club, { no, back: true, shorts: false })}<b>${esc(name)}</b>${tag ? `<em>${tag}</em>` : ''}</button>`;

/* ── 작전판: slots = [[x,z],...] (필드 선수, 왼쪽이 우리 골대) ── */
export function board({ slots, names = [], nos = [], col = '#e0202f', gkCol = '#f5c400', flip = false }) {
  const W = 220,
    H = 128,
    all = [[-F.L * 0.93, 0], ...slots],
    // 선수가 선 범위에 맞춰 넓게 편다
    x1 = Math.max(...slots.map((a) => a[0])),
    X = (x) => {
      const u = 20 + ((x + F.L * 0.93) / (x1 + F.L * 0.93)) * (W - 48);
      return flip ? W - u : u;
    },
    zm = Math.max(1, ...slots.map((a) => Math.abs(a[1]))),
    Z = (z) => H / 2 - 5 + (z / zm) * (H / 2 - 20),
    gx = flip ? W : 0,
    d = flip ? -1 : 1,
    ink = inkOn(col);
  return `<svg class="board" viewBox="0 0 ${W} ${H}" role="img" aria-label="선수 자리"><path d="M0 0h${W}v${H}H0z" fill="#2c7a3d"/>${[0, 2, 4, 6].map((i) => `<path d="M${(i * W) / 8} 0h${W / 8}v${H}h-${W / 8}z" fill="#318544"/>`).join('')}<g fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.2"><path d="M${gx} 30h${d * 34}v${H - 60}h${-d * 34}M${gx} 47h${d * 13}v${H - 94}h${-d * 13}"/><circle cx="${flip ? 0 : W}" cy="${H / 2}" r="22"/></g>${all
    .map(
      ([x, z], i) =>
        `<g transform="translate(${X(x).toFixed(1)} ${Z(z).toFixed(1)})"><circle r="8" fill="${i ? col : gkCol}" stroke="#fff" stroke-width="1.5"/><text y="3.4" class="kn" font-size="10" fill="${i ? ink : '#10141a'}" text-anchor="middle">${nos[i] ?? ''}</text>${names[i] ? `<text class="bn" y="18.5" font-size="9.5" font-weight="600" fill="#fff" text-anchor="middle">${esc(names[i])}</text>` : ''}</g>`,
    )
    .join('')}</svg>`;
}
/* 대형 고르기 단추 */
export const formPick = (FORM, on, t = 0) =>
  `<div class="forms" data-f="${t}" role="radiogroup" aria-label="대형">${Object.entries(FORM)
    .map(
      ([k, f]) =>
        `<label><input type="radio" name="fm${t}" value="${k}" ${on === k ? 'checked' : ''}><span><b>${f.n}</b><small>${f.ko}</small></span></label>`,
    )
    .join('')}</div>`;

/* ── 연속 정답 1·2·3 ── n: 지금까지 이어서 맞힌 수, lose: 막 틀렸을 때 true */
const CH = ['슛', '파워 슛', '전설 슛'];
export const chainHTML = (n = 0, { max = 3, lose = false } = {}) =>
  `<ol class="chain ${lose ? 'lose' : ''}" data-n="${n}" aria-label="연속 정답 ${n}개">${CH.slice(0, max)
    .map((t, i) => `<li class="${i < n ? 'on' : i === n ? 'now' : ''}"><i>${i + 1}</i><b>${t}</b></li>`)
    .join('')}</ol>`;
/* 첫 정답 뒤 "한 문제 더?" 카드. 단추: [data-x=shoot], [data-x=more] */
export const chainChoice = (n) =>
  `<div class="cc">${chainHTML(n)}<h2>${n > 1 ? n + '문제 연속 정답!' : '정답!'}</h2><div class="ccb"><button class="pick" data-x="shoot">${icon('shoot')}<span>지금 차기<small>${n > 1 ? CH[n - 1] + ', 우리 진영만 아니면 골' : '골대가 가까우면 좋아요'}</small></span></button><button class="pick hot" data-x="more">${icon('star')}<span>한 문제 더<small>${n > 1 ? '맞히면 전설 슛! 어디서든 골' : '맞히면 파워 슛! 멀어도 골'}</small></span></button></div><p>틀려도 괜찮아요. 지금 모은 만큼은 찰 수 있어요.</p></div>`;

/* ── VAR 영어 찬스 카드. 단추: [data-x=go] ── */
export const varHTML = ({ name = '', pen = false, card = null } = {}) =>
  `<div class="varc"><div class="mon"><b lang="en">VAR</b><span>영어 찬스</span></div><div><h2>파울을 취소할 기회!</h2><p>${name ? `<b>${esc(name)}</b> 선수의 파울이에요. ` : ''}영어 문제를 맞히면 ${pen ? '페널티 킥이' : card === 'red' ? '퇴장이' : card ? '카드와 파울이' : '파울이'} 없던 일이 되고 우리 공이 됩니다.</p><button class="go" data-x="go">문제 풀기</button></div></div>`;

/* ── 통계 막대 ── */
const bar2 = (ko, a, b, u = '') => {
  const s = a + b || 1;
  return `<b class="${a > b ? 'w' : ''}">${a}${u}</b><div><span>${ko}</span><u><i style="flex:${a / s || 0.0001}"></i><i style="flex:${b / s || 0.0001}"></i></u></div><b class="${b > a ? 'w' : ''}">${b}${u}</b>`;
};
export const statsHTML = (s, few) => {
  const p = Math.round((s.poss[0] / (s.poss[0] + s.poss[1] || 1)) * 100),
    L = [
      ['공 점유율', p, 100 - p, '%'],
      ['슛', ...s.shots],
      ['골대 안으로 간 슛', ...s.on],
      ['선방', ...s.saves],
      ['패스', ...s.passes],
      ['태클', ...s.tackles],
      ['코너킥', ...s.corner],
      ['파울', ...s.fouls],
    ];
  return `<div class="st">${L.slice(0, few || 8)
    .map((a) => bar2(...a))
    .join('')}</div>`;
};
/* 큰 점수: 하프타임과 경기 끝 */
export const scoreHead = ({ title, clubs, names, score, goals = '', pk = '' }) =>
  `<div class="shead"><p>${title}</p><div><span><img src="${crest(clubs[0])}" alt=""><b>${esc(names[0])}</b></span><strong>${score[0]}<i>:</i>${score[1]}</strong><span><img src="${crest(clubs[1])}" alt=""><b>${esc(names[1])}</b></span></div>${pk ? `<p>${pk}</p>` : ''}${goals}</div>`;

/* ── 손가락 조이스틱: 정해진 구역 어디를 눌러도 그 자리에 나타난다 ── */
export function bindJoy(zone, put) {
  const base = zone.firstElementChild,
    knob = base.firstElementChild;
  let id = null,
    ox = 0,
    oy = 0;
  const R = () => base.offsetWidth / 2 || 60;
  const mv = (e) => {
    const h = R() * 0.72;
    let x = (e.clientX - ox) / h,
      y = (e.clientY - oy) / h;
    const l = Math.hypot(x, y);
    if (l > 1) {
      // 손가락이 멀리 나가면 바탕도 따라간다
      if (l > 1.5) {
        ox += (x / l) * h * (l - 1.5);
        oy += (y / l) * h * (l - 1.5);
        at();
      }
      x /= l;
      y /= l;
    }
    knob.style.transform = `translate(${x * h}px,${y * h}px)`;
    put(l < 0.16 ? { x: 0, z: 0 } : { x, z: y });
  };
  const at = () => {
    const r = zone.getBoundingClientRect();
    base.style.left = ox - r.left + 'px';
    base.style.top = oy - r.top + 'px';
  };
  const up = (e) => {
    if (e && e.pointerId !== id) return;
    id = null;
    zone.classList.remove('dn');
    base.style.left = base.style.top = knob.style.transform = '';
    put(null);
  };
  zone.onpointerdown = (e) => {
    if (id != null) return;
    e.preventDefault();
    id = e.pointerId;
    try {
      zone.setPointerCapture(id);
    } catch {}
    ox = e.clientX;
    oy = e.clientY;
    zone.classList.add('dn', 'used');
    at();
    mv(e);
  };
  zone.onpointermove = (e) => e.pointerId === id && mv(e);
  zone.onpointerup = zone.onpointercancel = zone.onlostpointercapture = up;
  zone.oncontextmenu = (e) => e.preventDefault();
  return { off: () => up() };
}

/* ── 경기 단추: 글자와 그림을 함께 바꾼다 ── */
const BI = { 슛: 'shoot', 크로스: 'pass', 던지기: 'pass', '때려!': 'shoot', 태클: 'tackle', 패스: 'pass', 교체: 'swap', 개인기: 'skill', 슬라이딩: 'slide', 질주: 'run' };
export const padBtn = (b, t) => {
  if (b.dataset.l === t) return;
  b.dataset.l = t;
  b.innerHTML = `${icon(BI[t] || 'ball')}<b>${t}</b>`;
};

/* ── 레이더 ── ctl: 사람이 움직이는 선수 번호 k 목록 */
export function radar(cv, S, cols, ctl) {
  const g = cv.getContext('2d'),
    d = Math.min(3, self.devicePixelRatio || 1),
    w = cv.clientWidth || 150,
    h = cv.clientHeight || 96;
  if (cv.width !== ((w * d) | 0) || cv.height !== ((h * d) | 0)) {
    cv.width = w * d;
    cv.height = h * d;
  }
  g.setTransform(d, 0, 0, d, 0, 0);
  g.clearRect(0, 0, w, h);
  const m = 6,
    kx = (w / 2 - m) / F.L,
    kz = (h / 2 - m) / F.W,
    X = (x) => w / 2 + x * kx,
    Z = (z) => h / 2 + z * kz;
  g.fillStyle = 'rgba(16,20,26,.66)';
  g.beginPath();
  g.roundRect(0, 0, w, h, 5);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,.42)';
  g.lineWidth = 1;
  g.strokeRect(m, m, w - 2 * m, h - 2 * m);
  g.beginPath();
  g.moveTo(w / 2, m);
  g.lineTo(w / 2, h - m);
  g.moveTo(w / 2 + 7.5 * kx, h / 2);
  g.ellipse(w / 2, h / 2, 7.5 * kx, 7.5 * kz, 0, 0, 7);
  g.stroke();
  g.fillStyle = '#fff';
  for (const s of [-1, 1]) g.fillRect(X(s * F.L) - (s < 0 ? 3 : 0), Z(-F.GW), 3, F.GW * 2 * kz);
  const r = N > 6 ? 3 : 4,
    dot = (p, R) => {
      g.beginPath();
      g.arc(X(p.x), Z(p.z), R, 0, 7);
      g.fillStyle = cols[p.t];
      g.fill();
    };
  g.lineWidth = 1;
  g.strokeStyle = 'rgba(0,0,0,.55)';
  for (const p of S.P) {
    if (p.off || ctl.includes(p.k)) continue;
    dot(p, r);
    g.stroke();
  }
  g.lineWidth = 2;
  g.strokeStyle = '#fff';
  for (const k of ctl) {
    if (S.P[k].off) continue;
    dot(S.P[k], r + 1.2);
    g.stroke();
  }
  g.beginPath();
  g.arc(X(S.ball.x), Z(S.ball.z), 2.8, 0, 7);
  g.fillStyle = '#ffd91a';
  g.fill();
  g.lineWidth = 1;
  g.strokeStyle = '#10141a';
  g.stroke();
}

/* ── 화면 위에 잠깐 뜨는 것들 ── */
const pop = (el, html, cls = '') => {
  el.hidden = false;
  el.className = cls;
  el.innerHTML = html;
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
};
let gT = 0,
  gv = -1;
export const UI = {
  chainN: null,
  /* 문제 카드 위에 연속 정답 표시를 붙인다. null 이면 뗀다. 카드(P)가 새로 열릴 때마다 다시 그려진다 */
  chain(n, o) {
    this.chainN = n == null ? null : [n, o];
    const p = $('panel'),
      old = p.querySelector(':scope>.chain');
    old?.remove();
    if (this.chainN && !p.hidden) p.insertAdjacentHTML('afterbegin', chainHTML(n, o));
  },
  /* 슛 게이지 0~1. null 이면 숨긴다. kind: ''|'power'|'legend' */
  gauge(v, kind = '', text = '골 기회') {
    const e = $('gauge');
    if (v == null) {
      if (gv !== null) e.hidden = true;
      gv = null;
      return;
    }
    if (gv === null || gv < 0) e.hidden = false;
    if (Math.abs(v - gv) < 0.004 && e.dataset.k === kind) return;
    gv = v;
    e.dataset.k = kind;
    e.firstElementChild.firstElementChild.style.transform = `scaleX(${Math.max(0, Math.min(1, v))})`;
    if (e.lastElementChild.textContent !== text) e.lastElementChild.textContent = text;
    e.classList.toggle('good', v > 0.62);
  },
  /* 골 띠 */
  goal({ club, name, no, min = '', note = '', score = null, chain = 0, own = false }) {
    clearTimeout(gT);
    const e = $('goal');
    e.style.setProperty('--c', club.col);
    e.style.setProperty('--ci', inkOn(club.col));
    pop(
      e,
      `<div class="gb"><img src="${crest(club)}" alt=""><strong lang="en">GOAL</strong><div><b>${no != null ? `<i>${no}</i>` : ''}${esc(name)}</b><small>${[min, own ? '자책골' : note || (chain > 2 ? '전설 슛' : chain > 1 ? '파워 슛' : '')].filter(Boolean).join(' · ')}</small></div>${score ? `<em>${score[0]} : ${score[1]}</em>` : ''}</div>`,
    );
    gT = setTimeout(() => (e.hidden = true), 2700);
  },
  goalOff() {
    clearTimeout(gT);
    $('goal').hidden = true;
  },
  /* 아래쪽 이름 자막 */
  lower({ club, no, a, b }) {
    const e = $('lt');
    e.style.setProperty('--c', club.col);
    e.style.setProperty('--ci', inkOn(club.col));
    pop(e, `<img src="${crest(club)}" alt=""><b>${no}</b><div>${a}<small>${b}</small></div>`);
  },
  /* VAR 모니터 테두리. on 동안 화면이 멈춘 느낌을 준다 */
  var(on) {
    $('hud').classList.toggle('var', !!on);
  },
  /* VAR 결과 띠. ok: 파울 취소 */
  varResult(ok, pen = false) {
    this.var(false);
    clearTimeout(gT);
    const e = $('goal');
    e.style.setProperty('--c', ok ? '#12a05c' : '#39465a');
    e.style.setProperty('--ci', '#fff');
    $('call').innerHTML = '';
    pop(
      e,
      `<div class="gb vr"><strong lang="en">VAR</strong><div><b>${ok ? '파울 취소!' : pen ? '페널티 킥' : '프리킥'}</b><small>${ok ? '정답! 우리 공으로 다시 시작해요' : '괜찮아요, 막으면 돼요'}</small></div></div>`,
      'up',
    );
    gT = setTimeout(() => (e.hidden = true), 2200);
  },
  /* 노란·빨간 카드 */
  card(red, name = '') {
    const d = document.createElement('div');
    d.className = 'fcard' + (red ? ' red' : '');
    d.innerHTML = `<i></i>${name ? `<b>${esc(name)}</b>` : ''}`;
    $('hud').append(d);
    setTimeout(() => d.remove(), 1700);
  },
  /* 경기 전 소개. 누르면 바로 끝난다. Promise */
  versus({ clubs, names, title = '', sub = '' }, ms = 3000) {
    const e = $('vs');
    e.style.setProperty('--ca', clubs[0].col);
    e.style.setProperty('--cb', clubs[1].col);
    pop(
      e,
      `<p>${title}</p><div class="vt"><span class="l">${kitSVG(clubs[0], { shorts: false })}<b>${esc(names[0])}</b></span><img src="${crest(clubs[0])}" alt=""><strong lang="en">VS</strong><img src="${crest(clubs[1])}" alt=""><span class="r"><b>${esc(names[1])}</b>${kitSVG(clubs[1], { shorts: false })}</span></div><p>${sub}</p>`,
    );
    $('hud').style.visibility = 'hidden';
    return new Promise((r) => {
      const end = () => {
        clearTimeout(t);
        $('hud').style.visibility = '';
        e.hidden = true;
        e.onclick = null;
        r();
      };
      const t = setTimeout(end, ms);
      e.onclick = end;
    });
  },
  off() {
    this.chainN = null;
    clearTimeout(gT);
    for (const i of ['goal', 'vs', 'lt']) $(i).hidden = true;
    this.gauge(null);
    this.var(false);
  },
};
