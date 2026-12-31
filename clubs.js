// 구단: 이름, 유니폼, 문장. 실제 구단과 관계없는 이름과 무늬만 쓴다.
const EM = {
  fox: 'M-11 -10 L-5 -3 L5 -3 L11 -10 L10 3 L0 12 L-10 3 Z M-6 1 L-2 3 L-5 5 Z M6 1 L2 3 L5 5 Z',
  shark: 'M-12 6 C-6 -1 -3 -4 1 -12 C4 -5 5 0 12 6 C7 5 4 6 0 9 C-4 6 -8 5 -12 6 Z',
  star: 'M0 -12 L3.2 -4 L11.6 -3.6 L5 1.6 L7.2 9.8 L0 5 L-7.2 9.8 L-5 1.6 L-11.6 -3.6 L-3.2 -4 Z',
  wave: 'M-12 -5 C-8 -10 -4 -10 0 -5 C4 0 8 0 12 -5 L12 0 C8 5 4 5 0 0 C-4 -5 -8 -5 -12 0 Z M-12 5 C-8 0 -4 0 0 5 C4 10 8 10 12 5 L12 9 C8 14 4 14 0 9 C-4 4 -8 4 -12 9 Z',
  tower:
    'M-10 -10 L-6 -10 L-6 -7 L-2 -7 L-2 -10 L2 -10 L2 -7 L6 -7 L6 -10 L10 -10 L10 -2 L7 0 L7 11 L3 11 L3 5 L-3 5 L-3 11 L-7 11 L-7 0 L-10 -2 Z',
  magic: 'M0 -13 L2.6 -3.4 L12 0 L2.6 3.4 L0 13 L-2.6 3.4 L-12 0 L-2.6 -3.4 Z',
  bolt: 'M4 -13 L-8 2 L-1 2 L-4 13 L8 -3 L1 -3 Z',
  crown: 'M-12 -7 L-6 0 L0 -10 L6 0 L12 -7 L9 9 L-9 9 Z',
};
const SHIELD = 'M-20 -23 Q0 -29 20 -23 L20 4 Q18 20 0 30 Q-18 20 -20 4 Z',
  ROUND = 'M0 -26 A26 26 0 1 1 -.01 -26 Z',
  HEX = 'M0 -28 L24 -14 L24 13 L0 29 L-24 13 L-24 -14 Z';
export function drawCrest(g, c, r = 24) {
  const k = r / 26;
  g.save();
  g.scale(k, k);
  const p = new Path2D(c.shape || SHIELD);
  g.fillStyle = c.c1;
  g.fill(p);
  g.save();
  g.clip(p);
  if (c.c2) {
    g.fillStyle = c.c2;
    g.fillRect(-30, -30, 30, 62);
  }
  g.restore();
  g.lineWidth = 3.4;
  g.lineJoin = 'round';
  g.strokeStyle = c.line;
  g.stroke(p);
  g.fillStyle = c.ink;
  g.save();
  g.translate(0, 1);
  g.scale(1.12, 1.12);
  g.fill(new Path2D(EM[c.em]), 'evenodd');
  g.restore();
  g.restore();
}
export function crestURL(club, s = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  g.translate(s / 2, s / 2);
  drawCrest(g, club.crest, s * 0.43);
  return c.toDataURL('image/png');
}
const club = (en, ko, ab, col, crest, kit) => {
  const c = { en, ko, ab, col, crest, fan: kit.fan || kit.a };
  c.kit = { num: '#fff', sp: 'READ & SHOOT', bt: '#f3f4f5', ...kit, crest: (g, r) => drawCrest(g, crest, r) };
  return c;
};
export const CLUBS = {
  home: club(
    'Red Foxes',
    '레드 폭스',
    'FOX',
    '#e0202f',
    { em: 'fox', c1: '#ffffff', c2: '#ffd9dc', line: '#7c0716', ink: '#c3122f' },
    { a: '#c8132c', b: '#a90c22', t: '#ffffff', s: '#ffffff', sn: '#c8132c', k: '#c8132c', pat: 'stripes' },
  ),
  away: club(
    'Blue Sharks',
    '블루 샤크',
    'SHK',
    '#1f6bff',
    { em: 'shark', c1: '#0b1c3d', c2: '#12305f', line: '#7fd0ff', ink: '#e9f6ff', shape: ROUND },
    {
      fan: '#1d4fae',
      a: '#12357f',
      b: '#1d52b8',
      t: '#7fd0ff',
      s: '#0d2459',
      k: '#12357f',
      num: '#f1f9ff',
      pat: 'shards',
      sp: 'THINK & WIN',
      bt: '#ffd23a',
    },
  ),
  rookie: club(
    'Rookie Town',
    '루키 타운',
    'ROO',
    '#4fb7ee',
    { em: 'star', c1: '#ffffff', c2: '#dff3ff', line: '#1b6fa8', ink: '#1b86c9' },
    {
      fan: '#58b9ea',
      a: '#eef6fb',
      b: '#58b9ea',
      t: '#1b6fa8',
      s: '#1b4f7a',
      sn: '#fff',
      k: '#eef6fb',
      num: '#123a5c',
      no2: '#fff',
      pat: 'stripes',
      sp: 'FIRST STEP',
      bt: '#ff6a3d',
    },
  ),
  river: club(
    'River City',
    '리버 시티',
    'RIV',
    '#0fb5a6',
    { em: 'wave', c1: '#06383a', c2: '#0a5355', line: '#8ff3e6', ink: '#d9fffa', shape: ROUND },
    { a: '#0b8f86', b: '#0a6f6b', t: '#d9fffa', s: '#063f40', k: '#0b8f86', pat: 'hoops', sp: 'FLOW', bt: '#ffffff' },
  ),
  iron: club(
    'Iron Wall United',
    '아이언 월',
    'IRN',
    '#ff8a1f',
    { em: 'tower', c1: '#1c1f26', c2: '#2b303b', line: '#ff8a1f', ink: '#ffb46b' },
    {
      fan: '#d9701a',
      a: '#23272f',
      b: '#343a46',
      t: '#ff8a1f',
      s: '#16181d',
      k: '#23272f',
      num: '#ffb46b',
      pat: 'half',
      sp: 'NO WAY IN',
      bt: '#ff8a1f',
    },
  ),
  magic: club(
    'Magic FC',
    '매직 FC',
    'MAG',
    '#a64dff',
    { em: 'magic', c1: '#2b0f57', c2: '#4a1a8c', line: '#ff9df0', ink: '#ffd9fa', shape: HEX },
    {
      a: '#5b21b6',
      b: '#8a3ff0',
      t: '#ff9df0',
      s: '#3a1378',
      k: '#5b21b6',
      num: '#ffe6fb',
      pat: 'fade',
      sp: 'WONDER',
      bt: '#ff9df0',
    },
  ),
  thunder: club(
    'Thunder Wings',
    '썬더 윙스',
    'THU',
    '#ffc400',
    { em: 'bolt', c1: '#14161c', c2: '#272b35', line: '#ffc400', ink: '#ffd84a', shape: HEX },
    {
      a: '#f7bd00',
      b: '#1a1c22',
      t: '#1a1c22',
      s: '#1a1c22',
      sn: '#f7bd00',
      k: '#f7bd00',
      num: '#16181d',
      no2: '#ffe27a',
      pat: 'chevron',
      sp: 'FAST',
      bt: '#111',
    },
  ),
  kings: club(
    'Champion Kings',
    '챔피언 킹스',
    'KNG',
    '#d9a441',
    { em: 'crown', c1: '#111522', c2: '#20283d', line: '#e8c06a', ink: '#ffd98a' },
    {
      fan: '#c8963a',
      a: '#f7f5ef',
      b: '#e5dcc6',
      t: '#c8963a',
      s: '#f7f5ef',
      sn: '#9a6e1e',
      k: '#f7f5ef',
      num: '#9a6e1e',
      no2: '#fff',
      pat: 'sash',
      sp: 'ROYAL',
      bt: '#c8963a',
    },
  ),
};
// 골키퍼는 두 팀 모두와 다른 색을 입는다
export const gkKit = (t, opp) => {
  const y = opp?.ab === 'THU',
    k = t
      ? { a: '#c9f227', b: '#9ccc12', t: '#14210a', s: '#14210a', k: '#c9f227', num: '#14210a', no2: '#e8ff8a', gl: '#ffffff' }
      : y
        ? { a: '#18b7c4', b: '#0f8f9b', t: '#062b30', s: '#062b30', k: '#18b7c4', num: '#f2feff', gl: '#ffffff' }
        : { a: '#f5c400', b: '#e09a00', t: '#17140a', s: '#17140a', k: '#f5c400', num: '#17140a', no2: '#ffe88a', gl: '#ffffff' };
  return { ...k, pat: 'fade', sp: '', bt: '#f3f4f5' };
};
