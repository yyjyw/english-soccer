/* 문제 그림. 문제 줄의 "pic:이름 값 값" 을 SVG 글로 바꾼다 */
const box = (b, bg = '#4bb043') =>
  `<svg viewBox="0 0 220 110" role="img" aria-hidden="true"><rect width="220" height="110" rx="12" fill="${bg}"/>${b}</svg>`;
const ball = (x, y, r = 14) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="#1b1638" stroke-width="2.5"/><path d="M${x} ${y - r * 0.45}l${r * 0.43} ${r * 0.31}l-${r * 0.16} ${r * 0.5}h-${r * 0.54}l-${r * 0.16} -${r * 0.5}z" fill="#1b1638"/>`;
const crate = (x, y, w = 62, h = 44) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="#d9a05b" stroke="#7a4a28" stroke-width="3"/><path d="M${x} ${y + h / 2}h${w}" stroke="#7a4a28" stroke-width="2.5"/>`;
const POSN = {
  in: `<path d="M74 42L82 32H138L146 42Z" fill="#8a5a30"/>${ball(110, 42, 18)}<path d="M72 48H148V94H72Z" fill="#d9a05b" stroke="#7a4a28" stroke-width="3"/><path d="M72 70H148" stroke="#7a4a28" stroke-width="2.5"/>`,
  on: crate(74, 48, 72, 48) + ball(110, 30, 17),
  under:
    '<rect x="45" y="30" width="130" height="13" rx="4" fill="#b9794a"/><path d="M58 43V96M162 43V96" stroke="#7a4a28" stroke-width="9"/>' +
    ball(110, 78, 17),
  between: crate(18, 44) + crate(140, 44) + ball(110, 72, 16),
};
const COL = { red: '#e8352b', blue: '#2470c8', green: '#2f9e44', yellow: '#ffd54a' };
const text = (x, y, s, size, fill = '#fff') =>
  `<text x="${x}" y="${y}" fill="${fill}" font-family="Arial Black,Arial,sans-serif" font-size="${size}" font-weight="900" text-anchor="middle">${s}</text>`;
const MAKE = {
  // 그림 글자. 여러 개면 나란히
  e(s) {
    const a = [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(s)].map((x) => x.segment),
      n = a.length,
      f = n === 1 ? 74 : n === 2 ? 62 : 48;
    return box(
      a
        .map((c, i) => `<text x="${110 + (i - (n - 1) / 2) * (f + 12)}" y="${55 + f * 0.36}" font-size="${f}" text-anchor="middle">${c}</text>`)
        .join(''),
      '#eaf4ff',
    );
  },
  clock(h, m) {
    h = +h;
    m = +m;
    const at = (deg, r) => `${(110 + Math.sin((deg * Math.PI) / 180) * r).toFixed(1)} ${(55 - Math.cos((deg * Math.PI) / 180) * r).toFixed(1)}`,
      num = Array.from({ length: 12 }, (_, i) => {
        const [x, y] = at((i + 1) * 30, 37).split(' ');
        return text(x, +y + 4, i + 1, 11, '#1b1638');
      }).join('');
    return box(
      `<circle cx="110" cy="55" r="49" fill="#fff" stroke="#1b1638" stroke-width="4"/>${num}<path d="M110 55L${at((h % 12) * 30 + m / 2, 20)}" stroke="#e8352b" stroke-width="7" stroke-linecap="round"/><path d="M110 55L${at(m * 6, 30)}" stroke="#1b1638" stroke-width="4" stroke-linecap="round"/><circle cx="110" cy="55" r="4.5" fill="#1b1638"/>`,
    );
  },
  balls(n) {
    n = +n;
    const top = n > 4 ? Math.ceil(n / 2) : n,
      row = (k, y) => Array.from({ length: k }, (_, i) => ball(110 + (i - (k - 1) / 2) * 44, y, 17)).join('');
    return box(n > 4 ? row(top, 32) + row(n - top, 78) : row(n, 55));
  },
  shirt(c, no) {
    return box(
      `<path d="M84 14L52 32L64 56L76 50V98H144V50L156 56L168 32L136 14Q110 30 84 14Z" fill="${COL[c]}" stroke="#1b1638" stroke-width="3" stroke-linejoin="round"/>${text(110, 80, no, 38, c === 'yellow' ? '#1b1638' : '#fff')}`,
      '#eaf4ff',
    );
  },
  score(a, b) {
    return box(
      `<rect x="36" y="26" width="148" height="58" rx="10" fill="#1b1638"/><rect x="36" y="26" width="60" height="58" rx="10" fill="#e8352b"/><rect x="124" y="26" width="60" height="58" rx="10" fill="#2470c8"/>${text(66, 68, a, 36)}${text(154, 68, b, 36)}${text(110, 66, ':', 34)}`,
    );
  },
  pos: (k) => box(POSN[k], '#dff0c8'),
  card: (c) => box(`<rect x="84" y="16" width="52" height="78" rx="7" fill="${COL[c]}" stroke="#1b1638" stroke-width="3" transform="rotate(8 110 55)"/>`),
  goal: () =>
    box(
      `<path d="M50 92V22H170V92" fill="#ffffff22" stroke="#fff" stroke-width="7" stroke-linejoin="round"/><path d="${[1, 2, 3, 4, 5, 6, 7].map((i) => `M${50 + i * 15} 26V92`).join('')}${[1, 2, 3, 4].map((i) => `M54 ${22 + i * 14}H166`).join('')}" stroke="#ffffff88" stroke-width="1.5"/>${ball(110, 94, 11)}`,
    ),
};
export function pic(s) {
  const [k, ...a] = s.split(' ');
  return MAKE[k]?.(...(k === 'e' ? [a.join('')] : a));
}
