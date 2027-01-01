import {EMBLEMS as homeEm,STARLIGHT} from './squad.js';import {EMBLEMS,makeClub} from './career.js';
// 구단: 이름, 유니폼, 문장. 실제 구단과 관계없는 이름과 무늬만 쓴다.
const EM = {
...homeEm,...EMBLEMS,
  fox: 'M-11 -10 L-5 -3 L5 -3 L11 -10 L10 3 L0 12 L-10 3 Z M-6 1 L-2 3 L-5 5 Z M6 1 L2 3 L5 5 Z',
  shark: 'M-12 6 C-6 -1 -3 -4 1 -12 C4 -5 5 0 12 6 C7 5 4 6 0 9 C-4 6 -8 5 -12 6 Z',
  star: 'M0 -12 L3.2 -4 L11.6 -3.6 L5 1.6 L7.2 9.8 L0 5 L-7.2 9.8 L-5 1.6 L-11.6 -3.6 L-3.2 -4 Z',
  wave: 'M-12 -5 C-8 -10 -4 -10 0 -5 C4 0 8 0 12 -5 L12 0 C8 5 4 5 0 0 C-4 -5 -8 -5 -12 0 Z M-12 5 C-8 0 -4 0 0 5 C4 10 8 10 12 5 L12 9 C8 14 4 14 0 9 C-4 4 -8 4 -12 9 Z',
  tower:
    'M-10 -10 L-6 -10 L-6 -7 L-2 -7 L-2 -10 L2 -10 L2 -7 L6 -7 L6 -10 L10 -10 L10 -2 L7 0 L7 11 L3 11 L3 5 L-3 5 L-3 11 L-7 11 L-7 0 L-10 -2 Z',
  magic: 'M0 -13 L2.6 -3.4 L12 0 L2.6 3.4 L0 13 L-2.6 3.4 L-12 0 L-2.6 -3.4 Z',
  bolt: 'M4 -13 L-8 2 L-1 2 L-4 13 L8 -3 L1 -3 Z',
  crown: 'M-12 -7 L-6 0 L0 -10 L6 0 L12 -7 L9 9 L-9 9 Z',
  comet: 'M12 -12 L1 -5 A8 8 0 1 0 6 1 Z M-4 -1 A4.4 4.4 0 1 1 -4.1 -1 Z M12 -5 L8 1 L12 2 Z M5 -12 L-1 -8 L-2 -12 Z',
  panda:
    'M-9 -11 A4.6 4.6 0 0 0 -10 -3 A11 10.5 0 1 0 10 -3 A4.6 4.6 0 0 0 9 -11 A5 5 0 0 0 5 -8.4 A12 12 0 0 0 -5 -8.4 A5 5 0 0 0 -9 -11 Z M-7 -1 A3 3.6 25 1 0 -2 1 A3 3.6 25 1 0 -7 -1 Z M7 -1 A3 3.6 -25 1 1 2 1 A3 3.6 -25 1 1 7 -1 Z M-2 5 L2 5 L0 7.4 Z',
  owl: 'M-10 -12 L-5 -9 Q0 -11 5 -9 L10 -12 L11 1 Q9 11 0 13 Q-9 11 -11 1 Z M-5 -6 A4 4 0 1 0 -4.9 -6 Z M5 -6 A4 4 0 1 0 5.1 -6 Z M0 1 L2 4 L0 7 L-2 4 Z',
  turtle:
    'M0 -13 A3 3.4 0 0 1 3 -9 A9 9 0 0 1 8 -5 L12 -7 L11 -2 L9 -1 A9 9 0 0 1 7 6 L10 10 L6 11 L4 8 A9 9 0 0 1 -4 8 L-6 11 L-10 10 L-7 6 A9 9 0 0 1 -9 -1 L-11 -2 L-12 -7 L-8 -5 A9 9 0 0 1 -3 -9 A3 3.4 0 0 1 0 -13 Z M0 -5 L4.4 -2.4 L4.4 2.6 L0 5.2 L-4.4 2.6 L-4.4 -2.4 Z',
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
// pow: 구단 성격 [공격, 패스, 수비, 속도]. 어느 구단이나 합이 14라서 센 팀, 약한 팀이 없다
const club = (en, ko, ab, col, crest, kit, say, pow, names) => {
  const c = { en, ko, ab, col, crest, fan: kit.fan || kit.a, say, names: names.split(' ') };
  c.pow = { sh: pow[0], ps: pow[1], df: pow[2], sp: pow[3] };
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
    '재빠르게 파고드는 여우',
    [4, 3, 3, 4],
    'Bruno Arthur Noah Robin Felix Luna Hugo Leo Ruby Ivy Max',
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
    '먼저 달려드는 상어',
    [5, 3, 3, 3],
    'Rocky Oscar Finn Jay Marlin Mia Kai Coral Dean Nemo Victor',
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
    '작지만 씩씩한 새 팀',
    [3, 4, 3, 4],
    'Teddy Alfie Sunny Ben Poppy Joey Lily Sam Daisy Toby Milo',
  ),
  river: club(
    'River City',
    '리버 시티',
    'RIV',
    '#0fb5a6',
    { em: 'wave', c1: '#06383a', c2: '#0a5355', line: '#8ff3e6', ink: '#d9fffa', shape: ROUND },
    { a: '#0b8f86', b: '#0a6f6b', t: '#d9fffa', s: '#063f40', k: '#0b8f86', pat: 'hoops', sp: 'FLOW', bt: '#ffffff' },
    '물 흐르듯 이어지는 패스',
    [3, 5, 3, 3],
    'Otto Brook Dylan Rio Nina Marina Eddie Tess Lake Owen Rory',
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
    '뚫리지 않는 단단한 벽',
    [3, 3, 5, 3],
    'Magnus Stone Greta Boris Tank Hilda Rex Nora Karl Ingrid Gus',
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
    '깜짝 놀랄 발재주',
    [4, 4, 2, 4],
    'Merlin Wanda Oz Stella Jinx Nova Pip Iris Zed Mimi Ace',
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
    '번개처럼 빠른 날개',
    [4, 3, 2, 5],
    'Bolt Storm Skye Dash Gale Rai Echo Volt Wren Jett Blaze',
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
    '실수가 없는 우승 팀',
    [4, 4, 4, 2],
    'Rex Regina Alex Duke Clara Baron Grace Prince Vera Louis Conrad',
  ),
  comet: club(
    'Mint Comets',
    '민트 코메츠',
    'CMT',
    '#17c98b',
    { em: 'comet', c1: '#0c2f2a', c2: '#125045', line: '#7ff0c6', ink: '#e4fff5', shape: HEX },
    { fan: '#1fbf8a', a: '#8fe9cb', b: '#ffffff', t: '#0c3a33', s: '#0c3a33', k: '#8fe9cb', num: '#0c3a33', pat: 'sash', sp: 'SKY HIGH', bt: '#ffffff' },
    '밤하늘을 가르는 긴 슛',
    [5, 3, 2, 4],
    'Cosmo Orion Lyra Leo Vega Atlas Juno Astro Mira Apollo Halley',
  ),
  panda: club(
    'Cherry Pandas',
    '체리 판다스',
    'PAN',
    '#ff5d8f',
    { em: 'panda', c1: '#ffffff', c2: '#ffe3ec', line: '#d92e66', ink: '#1d2027' },
    { fan: '#ff7ea6', a: '#ff7ea6', b: '#ffffff', t: '#1d2027', s: '#1d2027', k: '#ff7ea6', num: '#1d2027', no2: '#ffffff', pat: 'hoops', sp: 'BIG HUG', bt: '#1d2027' },
    '서로 잘 돕는 단짝 친구들',
    [3, 5, 4, 2],
    'Bao Momo Lin Coco Bobo Hana Mochi Yuna Toto Nana Kiki',
  ),
  owl: club(
    'Snow Owls',
    '스노 아울스',
    'OWL',
    '#8fa3bf',
    { em: 'owl', c1: '#e8eef6', c2: '#ffffff', line: '#3b4c66', ink: '#2c3b53', shape: ROUND },
    { fan: '#c9d6e6', a: '#dfe7f1', b: '#aebdd1', t: '#33445e', s: '#33445e', k: '#dfe7f1', num: '#22314a', no2: '#ffffff', pat: 'chevron', sp: 'WISE GAME', bt: '#ffcf3a' },
    '차분하게 잘 막는 똑똑한 팀',
    [2, 4, 5, 3],
    'Hoot Frost Elsie Winter Neve Archie Pearl Jasper Holly Theo Blanche',
  ),
  turtle: club(
    'Green Turtles',
    '그린 터틀스',
    'TUR',
    '#3f9b3a',
    { em: 'turtle', c1: '#173a1c', c2: '#21552a', line: '#c7e86b', ink: '#e9f9c0', shape: ROUND },
    { a: '#2f7d32', b: '#1f5a25', t: '#c7e86b', s: '#f3f6e8', sn: '#2f7d32', k: '#2f7d32', num: '#f3f6e8', pat: 'shards', sp: 'SLOW & STRONG', bt: '#c7e86b' },
    '천천히, 그러나 끝까지 단단하게',
    [4, 3, 5, 2],
    'Shelly Moss Fern Oak Ash Willow Reed Hazel Basil Clover Sage',
  ),
};
CLUBS.home=makeClub(STARLIGHT,drawCrest);
export const CLUB_IDS = Object.keys(CLUBS);
// 등번호와 자리. k = t*N+i 의 i 차례(0 은 골키퍼)
export const NOS = [1, 2, 4, 5, 3, 6, 8, 7, 10, 11, 9];
const gk = ['Goalkeeper', '골키퍼'],
  df = ['Defender', '수비수'],
  mf = ['Midfielder', '미드필더'],
  st = ['Striker', '공격수'];
export const ROLE = [gk, df, df, df, df, mf, mf, mf, mf, st, st];
// 처음 능력치(키우기 전)
const AB4 = [
  { sp: 2, sh: 1, ps: 3, df: 4 },
  { sp: 3, sh: 2, ps: 3, df: 4 },
  { sp: 3, sh: 3, ps: 4, df: 2 },
  { sp: 3, sh: 4, ps: 3, df: 2 },
];
export const baseAb = (i) => ({ ...AB4[i ? (i < 5 ? 1 : i < 9 ? 2 : 3) : 0] });
// 구단 성격을 선수 능력에 조금 얹는다
export const clubAb = (ab, c) =>
  ab.map((a) => Object.fromEntries(Object.entries(a).map(([k, v]) => [k, Math.max(1, Math.min(5, v + ((c.pow[k] ?? 3.5) - 3.5) * 0.4))])));
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)),
  far = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
export const lum = (h) => {
  const [r, g, b] = rgb(h);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
};
// 두 팀 옷이 비슷하면 상대가 원정 유니폼을 입는다. ab 끝의 빈칸은 stage.js 가 옷이 바뀐 것을 알게 하는 표시
export function awayKit(a, b) {
  if (far(a.kit.a, b.kit.a) > 95 && far(a.fan, b.fan) > 95 && far(a.col, b.col) > 80) return b;
  const dark = lum(a.kit.a) > 0.45,
    m = dark ? '#1b222d' : '#f3f5f8',
    n = dark ? '#ffffff' : '#1b222d';
  return {
    ...b,
    ab: b.ab + ' ',
    col: dark ? '#39465a' : '#f3f5f8',
    fan: m,
    kit: { ...b.kit, a: m, b: dark ? '#2b3646' : '#dde3ea', t: far(b.col, a.col) > 80 ? b.col : n, s: m, sn: n, k: m, num: n, no2: undefined, pat: 'sash' },
  };
}
// 골키퍼는 두 팀 모두와 다른 색을 입는다
export const gkKit = (t, opp) => {
  const y = opp?.ab.trim() === 'THU',
    k = t
      ? { a: '#c9f227', b: '#9ccc12', t: '#14210a', s: '#14210a', k: '#c9f227', num: '#14210a', no2: '#e8ff8a', gl: '#ffffff' }
      : y
        ? { a: '#18b7c4', b: '#0f8f9b', t: '#062b30', s: '#062b30', k: '#18b7c4', num: '#f2feff', gl: '#ffffff' }
        : { a: '#f5c400', b: '#e09a00', t: '#17140a', s: '#17140a', k: '#f5c400', num: '#17140a', no2: '#ffe88a', gl: '#ffffff' };
  return { ...k, pat: 'fade', sp: '', bt: '#f3f4f5' };
};
