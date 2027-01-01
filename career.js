// 성장: 네 시즌 스무 판. 한 판 이길 때마다 새 상대, 조금 어려운 영어, 새 축구 기술 하나를 만난다.
// 화면과 저장에 손대지 않는 순수 함수만 있다. 받은 상태는 고치지 않고 늘 새 상태를 돌려준다.
import { teamNames } from './squad.js';
export const STAGES = 20,
  PER = 5,
  VER = 1;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  num = (v, d = 0) => (Number.isFinite(+v) ? +v : d),
  int = (v, d = 0) => Math.trunc(num(v, d)),
  obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {}),
  r2 = (v) => Math.round(v * 100) / 100;

/* ── 시즌 ── */
export const SEASONS = [
  { id: 1, ko: '새싹 시즌', en: 'Seed Season', say: '동네 친구들과 첫 경기를 해요.' },
  { id: 2, ko: '바람 시즌', en: 'Wind Season', say: '이웃 마을의 재주꾼들을 만나요.' },
  { id: 3, ko: '파도 시즌', en: 'Wave Season', say: '바다와 산을 건너 원정을 떠나요.' },
  { id: 4, ko: '별 시즌', en: 'Star Season', say: '달빛 컵 결승까지 한 걸음씩 올라가요.' },
];
export const CUP = { ko: '달빛 컵', en: 'Moonlight Cup' };

/* ── 문장 그림(가운데 0,0 에서 ±13). clubs.js 의 EM 에 Object.assign(EM, EMBLEMS) 로 더한다 ── */
const C = (x, y, r) => `M${x} ${y - r} A${r} ${r} 0 1 1 ${x - 0.01} ${y - r} Z`;
export const EMBLEMS = {
  duck: `M-3 -11 A5.500 5.500 0 0 1 6 -8 L12 -6.500 L7 -3.500 Q6.500 -1 5 0 Q11 1 12 -1 Q13 10 2 11 L-5 11 Q-13 9 -11 1 Q-7 4 -3 1 Q-7 -5 -3 -11 Z ${C(2, -7, 1.3)}`,
  bread:
    'M-9 -9 Q0 -14 9 -9 Q14 -5 9 0 L9 11 L-9 11 L-9 0 Q-14 -5 -9 -9 Z M-5 -5 L-3 -5 L-3 4 L-5 4 Z M-1 -6 L1 -6 L1 5 L-1 5 Z M3 -5 L5 -5 L5 4 L3 4 Z',
  plane: 'M13 -11 L-13 -1 L-5 3 L-3 12 L1 6 L7 10 Z M9 -7 L-2 4 L-4 2.500 Z',
  snail: `M-12 11 L-12 7 L-8 7 A9 9 0 1 1 9 5 L9 -4 L7 -9 L9 -10 L11 -5 L13 -9 L14.500 -8 L13 -3 Q15 11 6 11 Z ${C(0, 0, 5.5)} ${C(0, 0, 2.4)}`,
  kite: 'M0 -13 L10 -3 L0 9 L-10 -3 Z M-1 -9 L-1 -4 L-6 -4 Z M1 -9 L6 -4 L1 -4 Z M1 5 L1 -2 L6 -2 Z M-1 9 L1 9 L5 13 L-3 13 Z',
  crab: `M-7 1 Q0 -6 7 1 Q9 9 0 10 Q-9 9 -7 1 Z M-8 0 L-12 -5 Q-14 -12 -7 -12 L-9 -8 L-5 -8 Q-5 -4 -9 -4 L-6 0 Z M8 0 L12 -5 Q14 -12 7 -12 L9 -8 L5 -8 Q5 -4 9 -4 L6 0 Z ${C(-2.6, 2, 1.3)} ${C(2.6, 2, 1.3)} M-9 5 L-13 9 L-8 8 Z M9 5 L13 9 L8 8 Z`,
  gear: `M-2.500 -13 L2.500 -13 L3 -9.500 L6 -8.200 L9 -10.500 L12 -7 L9.500 -4.500 L10.200 -2 L13 -1 L13 3 L9.500 3.500 L8 6.500 L10 9.500 L6 12.500 L3.500 9.800 L0 10.300 L-3.500 9.800 L-6 12.500 L-10 9.500 L-8 6.500 L-9.500 3.500 L-13 3 L-13 -1 L-10.200 -2 L-9.500 -4.500 L-12 -7 L-9 -10.500 L-6 -8.200 L-3 -9.500 Z ${C(0, 0.4, 4.6)}`,
  leaf: 'M0 -13 L3 -7 L7 -9 L6 -3 L12 -4 L9 1 L11 4 L3 6 L1 5 L1.200 13 L-1.200 13 L-1 5 L-3 6 L-11 4 L-9 1 L-12 -4 L-6 -3 L-7 -9 L-3 -7 Z',
  candy: `${C(0, 0, 7)} M-6 -4 L-13 -8 L-12 0 L-13 8 L-6 4 Z M6 -4 L13 -8 L12 0 L13 8 L6 4 Z M-3 -4 Q1 0 -3 4 L-1 5 Q4 0 -1 -5 Z M2 -4.500 Q5 0 2 4.500 L4 3.500 Q6.500 0 4 -3.500 Z`,
  cactus:
    'M-3 12 L-3 5 L-8 5 Q-11 5 -11 1 L-11 -4 L-7.500 -4 L-7.500 1 L-3 1 L-3 -9 Q0 -14 3 -9 L3 -2 L7.500 -2 L7.500 -7 L11 -7 L11 -2 Q11 2 8 2 L3 2 L3 12 Z',
  light:
    'M-4 -6 L4 -6 L6.500 12 L-6.500 12 Z M-3 -12 L0 -14 L3 -12 L3 -7.500 L-3 -7.500 Z M-5 -11 L-13 -14 L-13 -6 L-5 -9 Z M5 -11 L13 -14 L13 -6 L5 -9 Z M-3.800 -1 L3.800 -1 L4.300 3 L-4.300 3 Z',
  jelly:
    'M-10 0 A10 11 0 0 1 10 0 L7 2 L4 0 L1.500 2 L-1.500 2 L-4 0 L-7 2 Z M-7 4 Q-4 7 -7 12 L-5 12 Q-2 7 -5 3.500 Z M-1 4 Q2 8 -1 13 L1 13 Q4 8 1 4 Z M5 3.500 Q8 7 5 12 L7 12 Q10 7 7 4 Z',
  drum: 'M-10 -3 A10 4 0 0 1 10 -3 L10 8 A10 4 0 0 1 -10 8 Z M-7.500 -3 A7.500 2.300 0 0 0 7.500 -3 A7.500 2.300 0 0 0 -7.500 -3 Z M-8 1 L-4 9 L0 2.500 L4 9 L8 1 L8 3.500 L4 11 L0 5 L-4 11 L-8 3.500 Z M-13 -13 L-3 -7 L-4 -5.500 L-14 -11.500 Z M13 -13 L3 -7 L4 -5.500 L14 -11.500 Z',
  peak: 'M-13 10 L-4 -9 L1 0 L5 -6 L13 10 Z M-4 -4 L-6.500 1.500 L-4.500 0 L-3 2 L-1.500 .5 Z',
  robot: `M-8 -7 L-1 -7 L-1 -10 L1 -10 L1 -7 L8 -7 L8 9 L-8 9 Z ${C(0, -11.5, 1.8)} M-12 -2 L-9.500 -2 L-9.500 5 L-12 5 Z M9.500 -2 L12 -2 L12 5 L9.500 5 Z ${C(-3.6, -1.5, 2)} ${C(3.6, -1.5, 2)} M-5 4 L5 4 L5 6.500 L-5 6.500 Z`,
  mirror: 'M-12 -1 L-5 -11 L0 -4 L4 -9 L12 -1 Z M-12 1 L12 1 L4 9 L0 4 L-5 11 Z',
  rocket: `M0 -14 Q6 -8 5.500 1 L10 7 L5 6 L3 9 L-3 9 L-5 6 L-10 7 L-5.500 1 Q-6 -8 0 -14 Z ${C(0, -3.5, 2.3)} M-2 10 L2 10 L0 14 Z`,
  rook: 'M-9 -12 L-5 -12 L-5 -9 L-2 -9 L-2 -12 L2 -12 L2 -9 L5 -9 L5 -12 L9 -12 L9 -5 L5.500 -3 L6.500 6 L10 9 L10 12 L-10 12 L-10 9 L-6.500 6 L-5.500 -3 L-9 -5 Z',
  aurora:
    'M-12 -6 Q-8 -13 -3 -7 T6 -8 T12 -11 L12 -6 Q8 -2 3 -4 T-5 -3 T-12 -1 Z M-12 3 Q-7 -3 -2 1 T7 0 T12 -3 L12 2 Q8 6 3 4 T-5 5 T-12 8 Z M-7 11 L7 9 L7 11 L-7 13 Z',
  sunrise:
    'M-9 5 A9 9 0 0 1 9 5 Z M-13 7 L13 7 L13 9.500 L-13 9.500 Z M-1.200 -13 L1.200 -13 L1 -6.500 L-1 -6.500 Z M-10 -9.500 L-8 -11 L-4.800 -5.500 L-6.300 -4.500 Z M10 -9.500 L8 -11 L4.800 -5.500 L6.300 -4.500 Z M-14 -2 L-13 -4.200 L-9 -1 L-9.600 .4 Z M14 -2 L13 -4.200 L9 -1 L9.600 .4 Z',
};
const ROUND = 'M0 -26 A26 26 0 1 1 -.01 -26 Z',
  HEX = 'M0 -28 L24 -14 L24 13 L0 29 L-24 13 L-24 -14 Z',
  SHAPE = { round: ROUND, hex: HEX };

/* ── 상대 스무 팀 ──
   kit 는 clubs.js 와 같은 값. pow 는 [공격, 패스, 수비, 속도] 이고 합이 늘 14 라서 센 팀은 상대 힘(lv)으로만 갈린다.
   style: press 앞에서 달려들기, wide 옆으로 넓히기, long 멀리서 차기, trick 발재주, tempo 빠른 판단 (0~1)
   ace: [선수 차례 i, 영어 이름, 우리말 이름, 잘하는 것] */
const T = (en, ko, ab, em, shape, crest, col, kit, form, style, pow, names, ace, say, tip) => ({
  en,
  ko,
  ab,
  col,
  fan: kit.fan || kit.a,
  crest: { em, ...(SHAPE[shape] ? { shape: SHAPE[shape] } : {}), c1: crest[0], c2: crest[1], line: crest[2], ink: crest[3] },
  kit: { num: '#ffffff', sp: 'PLAY FAIR', bt: '#f3f4f5', ...kit },
  form,
  style: { press: style[0], wide: style[1], long: style[2], trick: style[3], tempo: style[4] },
  pow: { sh: pow[0], ps: pow[1], df: pow[2], sp: pow[3] },
  names: names.split(' '),
  ace: { i: ace[0], en: ace[1], ko: ace[2], good: ace[3] },
  say,
  tip,
});
// prettier-ignore
const TEAMS = [
  T('Splash Ducklings', '스플래시 덕클링스', 'DUC', 'duck', '', ['#fff7cf', '#ffe98a', '#c77700', '#e58a00'], '#ffd02e',
    { a: '#ffd83d', b: '#fff3b0', t: '#e58a00', s: '#ffffff', sn: '#c77700', k: '#ffd83d', num: '#5a3600', no2: '#fff7cf', pat: 'hoops', sp: 'SPLASH', bt: '#ff8a1f' },
    '4-4-2', [0.1, 0.3, 0.1, 0.05, 0.1], [3, 4, 4, 3], 'Waddle Benny Coby Maisie Tilly Robbie Pearl Dot Buddy Quincy Lulu', [9, 'Quincy', '퀸시', '느긋한 드리블'],
    '비 온 다음 날 웅덩이에서 연습하는 꼬마 오리들이에요.', '달려드는 일이 적어요. 천천히 패스를 이어 보세요.'),
  T('Butter Bakers', '버터 베이커스', 'BUT', 'bread', 'round', ['#fbe6c4', '#f3cf97', '#7a4312', '#8a4e18'], '#c97a35',
    { a: '#f4dcb4', b: '#c97a35', t: '#7a4312', s: '#7a4312', sn: '#f4dcb4', k: '#f4dcb4', num: '#5b2f0b', no2: '#fff6e6', pat: 'stripes', sp: 'WARM BREAD', bt: '#7a4312' },
    '5-4-1', [0.12, 0.25, 0.15, 0.1, 0.15], [3, 4, 5, 2], 'Rolly Crumb Olive Rye Ginger Barley Honey Cookie Benoit Clove Sesame', [3, 'Rye', '라이', '빵 반죽처럼 끈질긴 수비'],
    '새벽에 빵을 굽고 오후에 공을 차는 빵집 식구들이에요.', '가운데가 두꺼워요. 공을 몰고 옆으로 돌아가 보세요.'),
  T('Paper Gliders', '페이퍼 글라이더스', 'PAP', 'plane', 'hex', ['#ffffff', '#eef1f4', '#d9364a', '#d9364a'], '#ff5563',
    { a: '#ffffff', b: '#ff6b77', t: '#d9364a', s: '#d9364a', sn: '#ffffff', k: '#ffffff', num: '#b3182d', no2: '#ffffff', pat: 'pins', sp: 'FOLD & FLY', bt: '#d9364a', fan: '#ff6b77' },
    '4-3-3', [0.18, 0.4, 0.3, 0.12, 0.2], [4, 3, 3, 4], 'Folder Penny Glenn Ruler Margo Dart Inky Wingo Sheila Swoop Loop', [9, 'Swoop', '스우프', '가벼운 달리기'],
    '종이비행기처럼 가볍게 날아다니는 팀이에요.', '슛할 틈이 자주 나요. 기회가 보이면 차 보세요.'),
  T('Garden Snails', '가든 스네일스', 'SNA', 'snail', 'round', ['#e9f7d5', '#cfeeb0', '#4d7c1f', '#5a8d26'], '#8ccf4d',
    { a: '#a9dc6b', b: '#7dba3f', t: '#ffffff', s: '#4d7c1f', sn: '#ffffff', k: '#a9dc6b', num: '#22400a', no2: '#eaffd0', pat: 'hoops', sp: 'NO HURRY', bt: '#ffffff' },
    '4-2-3-1', [0.2, 0.2, 0.2, 0.1, 0.12], [3, 4, 6, 1], 'Shelby Minty Trailer Dewey Petal Clover Slowy Mossy Rosie Curly Twig', [2, 'Trailer', '트레일러', '자리를 지키는 수비'],
    '느리지만 자기 자리는 꼭 지키는 정원의 친구들이에요.', '공을 오래 끌어요. 가까이 붙어서 태클해 보세요.'),
  T('Kite Hill', '카이트 힐', 'KIT', 'kite', 'hex', ['#5b1f3b', '#7a2b50', '#ffb3d1', '#ffd9e8'], '#ff8fbd',
    { a: '#ff9cc4', b: '#ffffff', t: '#7a2b50', s: '#7a2b50', sn: '#ffd9e8', k: '#ff9cc4', num: '#5b1f3b', no2: '#ffffff', pat: 'sash', sp: 'CATCH THE WIND', bt: '#ffffff' },
    '4-3-3', [0.28, 0.5, 0.3, 0.18, 0.25], [4, 2, 2, 6], 'Gusty Tully Breeze Hilda Spool Ribbon Airy Tassel Zippy Kiri Flutter', [8, 'Zippy', '지피', '바람 같은 질주'],
    '언덕에서 바람을 타고 달리는 연날리기 친구들이에요.', '발이 빨라요. 질주로 빈 곳을 먼저 차지해 보세요.'),

  T('Harbor Crabs', '하버 크랩스', 'CRB', 'crab', '', ['#fff0ea', '#ffd9cc', '#b3331a', '#d8451f'], '#ff6a45',
    { a: '#f0562f', b: '#ffd9cc', t: '#ffffff', s: '#7c1f0d', sn: '#ffd9cc', k: '#f0562f', num: '#ffffff', no2: '#7c1f0d', pat: 'chevron', sp: 'SIDE STEP', bt: '#ffffff' },
    '3-4-3', [0.3, 0.85, 0.3, 0.2, 0.3], [4, 4, 3, 3], 'Pinch Dockie Sandy Anchor Buoy Scuttle Pierre Shelly Tidey Clawson Rowan', [10, 'Rowan', '로언', '옆줄을 타는 돌파'],
    '게처럼 옆으로 옆으로 넓게 움직이는 항구 팀이에요.', '가운데로 모이지 말고, 받을 사람이 먼저 움직여요.'),
  T('Clockwork Town', '클락워크 타운', 'CLK', 'gear', 'round', ['#3a2a18', '#54401f', '#e0b45a', '#ffdf9a'], '#d9a13b',
    { a: '#6b4a22', b: '#8a6330', t: '#ffdf9a', s: '#3a2a18', sn: '#ffdf9a', k: '#6b4a22', num: '#ffdf9a', no2: '#3a2a18', pat: 'pins', sp: 'TICK TOCK', bt: '#ffdf9a' },
    '3-5-2', [0.35, 0.4, 0.3, 0.2, 0.45], [3, 6, 3, 2], 'Tock Minnie Spring Cogs Belle Winder Tempo Dial Chime Hansel Pendy', [6, 'Tempo', '템포', '박자에 맞춘 패스'],
    '태엽 시계처럼 박자에 맞춰 패스하는 팀이에요.', '둘이서 주고받으면 톱니 사이가 벌어져요.'),
  T('Maple Squirrels', '메이플 스쿼럴스', 'SQR', 'leaf', '', ['#fff1dc', '#ffdcae', '#a63c06', '#c94f0b'], '#e8691b',
    { a: '#b8430a', b: '#e8691b', t: '#ffe3b8', s: '#ffe3b8', sn: '#8f3206', k: '#b8430a', num: '#fff1dc', no2: '#6d2503', pat: 'half', sp: 'NUTS!', bt: '#ffe3b8' },
    '4-3-3', [0.45, 0.45, 0.25, 0.35, 0.45], [3, 4, 2, 5], 'Acorn Nutmeg Hazelyn Chipper Bushy Pecan Mabel Scamper Russet Almond Twiggy', [9, 'Almond', '아몬드', '재빠른 방향 바꾸기'],
    '도토리를 모으듯 부지런히 뛰어다니는 숲속 팀이에요.', '부지런하지만 뒤가 비어요. 빈 곳을 찾아보세요.'),
  T('Candy Jugglers', '캔디 저글러스', 'CAN', 'candy', 'hex', ['#fff5fb', '#ffe0f1', '#e0218a', '#e0218a'], '#ff4fb0',
    { a: '#ff5fb7', b: '#7fe3e0', t: '#ffffff', s: '#ffffff', sn: '#e0218a', k: '#ff5fb7', num: '#ffffff', no2: '#a0105e', pat: 'half', sp: 'SWEET MOVES', bt: '#7fe3e0' },
    '4-2-3-1', [0.4, 0.5, 0.3, 0.9, 0.4], [4, 4, 2, 4], 'Toffee Lolly Sprinkle Gummy Minto Caramel Fizz Pepper Swirl Jellybean Truffle', [7, 'Pepper', '페퍼', '공 저글링 묘기'],
    '사탕 세 개를 던지고 받는 솜씨로 공을 다루는 팀이에요.', '개인기가 좋아요. 우리도 개인기로 맞서 보세요.'),
  T('Cactus Valley', '캑터스 밸리', 'CAC', 'cactus', '', ['#0f3d33', '#17594b', '#ffe27a', '#fff0b8'], '#17a589',
    { a: '#1fa283', b: '#ffe27a', t: '#ffe27a', s: '#0a4337', sn: '#ffe27a', k: '#1fa283', num: '#ffffff', no2: '#0a4337', pat: 'sash', sp: 'STAND TALL', bt: '#ffe27a' },
    '5-4-1', [0.3, 0.3, 0.4, 0.3, 0.4], [2, 3, 6, 3], 'Spike Sandra Dusty Agave Rocky Sunna Prickle Mesa Aloe Bronco Oasis', [3, 'Agave', '아가베', '꿈쩍 않는 수비'],
    '햇볕 아래 꼿꼿이 서서 골문을 지키는 팀이에요.', '줄 사이로 달리는 친구에게 스루패스를 넣어 보세요.'),

  T('Lighthouse Bay', '라이트하우스 베이', 'LIT', 'light', 'round', ['#ffffff', '#ffe1e1', '#c21f2e', '#c21f2e'], '#e8313f',
    { a: '#d62839', b: '#ffffff', t: '#ffd45a', s: '#ffffff', sn: '#d62839', k: '#d62839', num: '#ffffff', no2: '#7d0f1b', pat: 'hoops', sp: 'SHINE FAR', bt: '#ffd45a' },
    '4-4-2', [0.45, 0.6, 0.9, 0.35, 0.5], [6, 3, 3, 2], 'Beacon Harriet Skipper Fogg Marnie Lampy Bay Gully Foster Ray Sailor', [9, 'Ray', '레이', '멀리서 차는 슛'],
    '등대 불빛처럼 멀리까지 닿는 슛을 차는 팀이에요.', '운동장을 넓게 쓰면 등대도 다 비추지 못해요.'),
  T('Jelly Drifters', '젤리 드리프터스', 'JEL', 'jelly', 'hex', ['#e6fbff', '#c8f3fb', '#0a7f96', '#0c93ad'], '#4fd6ea',
    { a: '#8feaf5', b: '#e8fdff', t: '#0a7f96', s: '#0a7f96', sn: '#e8fdff', k: '#8feaf5', num: '#075464', no2: '#ffffff', pat: 'fade', sp: 'GO WITH THE FLOW', bt: '#ff9ed2' },
    '3-5-2', [0.42, 0.75, 0.45, 0.55, 0.5], [3, 5, 3, 3], 'Bubbles Drifta Coralie Lagoon Wavy Pelle Float Splashy Mellow Ripple Dewdrop', [7, 'Splashy', '스플래시', '흐물흐물 빠져나가기'],
    '물결을 타듯 부드럽게 빠져나가는 바다 친구들이에요.', '옆에서 크로스를 올리면 물결이 흔들려요.'),
  T('Drum Parade', '드럼 퍼레이드', 'DRM', 'drum', '', ['#2b2b2b', '#454545', '#ffb300', '#ffd262'], '#ffb300',
    { a: '#ffb300', b: '#2f2f33', t: '#ff5a4f', s: '#2f2f33', sn: '#ffb300', k: '#2f2f33', num: '#ffffff', no2: '#2f2f33', pat: 'chevron', sp: 'BOOM BOOM', bt: '#ff5a4f', fan: '#ffb300' },
    '4-3-3', [0.75, 0.55, 0.45, 0.45, 0.7], [4, 3, 3, 4], 'Bongo Cymba Snare Bassie Marcha Rhythm Taps Conga Tempest Beatrix Rolla', [9, 'Beatrix', '비어트릭스', '둥둥 박자에 맞춘 헤딩'],
    '북소리에 맞춰 다 함께 앞으로 나오는 신나는 팀이에요.', '앞으로 몰려나와요. 높은 공을 머리로 받아 보세요.'),
  T('Icicle Peaks', '아이시클 픽스', 'ICE', 'peak', 'hex', ['#1f3a4a', '#2d5368', '#cfefff', '#ffffff'], '#a9dcf2',
    { a: '#d8f1fb', b: '#a8d8ec', t: '#1f3a4a', s: '#1f3a4a', sn: '#d8f1fb', k: '#d8f1fb', num: '#1f3a4a', no2: '#ffffff', pat: 'shards', sp: 'STAY COOL', bt: '#ff7a3d' },
    '5-4-1', [0.5, 0.45, 0.55, 0.4, 0.55], [3, 3, 5, 3], 'Glacia Alpo Summit Flake Yuki Sledge Nordy Misty Chillon Peaky Snowden', [0, 'Glacia', '글레이샤', '침착한 골키퍼'],
    '눈 덮인 산에서 내려온, 좀처럼 당황하지 않는 팀이에요.', '수비가 단단해요. 코너킥으로 기회를 만들어 보세요.'),
  T('Copper Robots', '코퍼 로봇츠', 'ROB', 'robot', '', ['#efe3da', '#d9bfae', '#8c3f1c', '#a24a22'], '#c8693a',
    { a: '#b86a42', b: '#e9c3a6', t: '#24d6c3', s: '#4a2a1a', sn: '#24d6c3', k: '#b86a42', num: '#ffffff', no2: '#4a2a1a', pat: 'pins', sp: 'BEEP BEEP', bt: '#24d6c3' },
    '4-4-2', [0.55, 0.5, 0.6, 0.45, 0.65], [4, 4, 4, 2], 'Bolty Gizmo Rivet Sprocket Dynamo Circuit Pixel Widget Laser Turbo Nano', [6, 'Pixel', '픽셀', '정확한 프리킥'],
    '연습한 그대로 움직이는 로봇 동아리 팀이에요.', '반칙이 나면 침착하게 프리킥으로 노려 보세요.'),

  T('Mirror Lake', '미러 레이크', 'MIR', 'mirror', 'round', ['#f2fff9', '#d3f5e6', '#1c6b57', '#23876d'], '#74e0bd',
    { a: '#c9f7e6', b: '#58c9a5', t: '#154f41', s: '#154f41', sn: '#c9f7e6', k: '#c9f7e6', num: '#0e3a30', no2: '#ffffff', pat: 'half', sp: 'LOOK AGAIN', bt: '#ffffff' },
    '4-2-3-1', [0.55, 0.6, 0.55, 0.6, 0.75], [3, 5, 4, 2], 'Echo Gemma Glassy Twinny Vera Shimmer Reflet Lake Silvia Doubles Clara', [7, 'Lake', '레이크', '따라 하는 듯한 패스'],
    '거울처럼 상대의 움직임을 따라 하는 차분한 팀이에요.', '패스 길을 미리 읽고, 옆에서 깔끔하게 태클해요.'),
  T('Rocket Yard', '로켓 야드', 'RKT', 'rocket', 'hex', ['#30343d', '#474d5a', '#ff5a36', '#ffb199'], '#ff5a36',
    { a: '#9aa1ad', b: '#ff5a36', t: '#ffffff', s: '#30343d', sn: '#ffb199', k: '#9aa1ad', num: '#ffffff', no2: '#20232a', pat: 'sash', sp: 'THREE TWO ONE', bt: '#ffffff', fan: '#ff5a36' },
    '3-4-3', [0.7, 0.65, 0.65, 0.55, 0.8], [4, 2, 2, 6], 'Launch Fuse Orbit Module Astra Booster Payton Sparky Nitro Zoom Rocketta', [10, 'Rocketta', '로케타', '눈 깜짝할 새 돌파'],
    '셋, 둘, 하나! 신호와 함께 튀어 나가는 빠른 팀이에요.', '공을 갖기 전에 앞에서 먼저 압박해요.'),
  T('Chess Castle', '체스 캐슬', 'CHS', 'rook', '', ['#f5f2ea', '#26262b', '#8f8a7c', '#b99b52'], '#cfc7b2',
    { a: '#ece6d6', b: '#1f1f24', t: '#b99b52', s: '#1f1f24', sn: '#ece6d6', k: '#ece6d6', num: '#b8862b', no2: '#1f1f24', pat: 'half', sp: 'YOUR MOVE', bt: '#b99b52' },
    '4-3-3', [0.8, 0.65, 0.75, 0.65, 0.9], [4, 4, 4, 2], 'Rookie Bishop Knighton Pawnee Castellan Tacta Queenie Gambit Checker Kingsley Matey', [6, 'Queenie', '퀴니', '세 수 앞을 보는 패스'],
    '세 수 앞을 내다보고 움직이는 생각 깊은 팀이에요.', '수비 줄을 나란히 맞추면 수를 막을 수 있어요.'),
  T('Aurora Dancers', '오로라 댄서스', 'AUR', 'aurora', 'round', ['#10302c', '#3b1b4f', '#9dffcf', '#d7ffe9'], '#9dffcf',
    { a: '#e9dcff', b: '#6fe3b4', t: '#10302c', s: '#10302c', sn: '#9dffcf', k: '#e9dcff', num: '#10302c', no2: '#ffffff', pat: 'fade', sp: 'DANCE ON', bt: '#9dffcf', fan: '#9dffcf' },
    '4-2-3-1', [0.7, 0.75, 0.7, 0.95, 0.9], [4, 4, 2, 4], 'Borealis Lumi Swayne Twyla Solveig Waltz Prisma Glimmer Tango Selene Polka', [9, 'Selene', '셀레네', '춤추는 듯한 개인기'],
    '밤하늘의 빛처럼 춤추며 공을 모는 아름다운 팀이에요.', '골키퍼가 쳐 낸 공까지 끝까지 따라가 보세요.'),
  T('Sunrise Crown', '선라이즈 크라운', 'SUN', 'sunrise', '', ['#fff3d6', '#ffd9a0', '#b8500f', '#e0660f'], '#ff9a3c',
    { a: '#ffb45e', b: '#ff6f61', t: '#fff3d6', s: '#fff3d6', sn: '#b8500f', k: '#ffb45e', num: '#ffffff', no2: '#8a2f0a', pat: 'fade', sp: 'NEW DAY', bt: '#fff3d6' },
    '4-3-3', [0.85, 0.8, 0.75, 0.8, 1], [4, 4, 3, 3], 'Dawn Rayna Helio Morrow Ember Zenith Soleil Noonan Flare Regan Amber', [9, 'Regan', '리건', '못하는 것이 없는 에이스'],
    '가장 먼저 운동장에 나와 아침 해를 보는 우승 후보예요.', '공을 뺏으면 바로 역습! 지금까지 배운 것을 모두 써 보세요.'),
];

/* ── 판마다 익히는 영어 ──
   types: 문제 은행의 유형 이름(앞에 있을수록 많이). talk: 그 판에서 익히는 표현 세 개(뒤로 갈수록 길어진다) */
// prettier-ignore
const EN = [
  ['그림 낱말', ['pic', 'phonics'], ['Pass!', '패스!'], ['Good job!', '잘했어!'], ['Kick the ball.', '공을 차.']],
  ['색과 숫자', ['pic', 'phonics', 'soccer'], ['Run!', '달려!'], ['Go left!', '왼쪽으로 가!'], ['I have the ball.', '내가 공을 가졌어.']],
  ['첫소리와 낱말', ['phonics', 'pic', 'soccer'], ['Shoot!', '슛!'], ['Nice shot!', '멋진 슛!'], ['Look at the goal.', '골대를 봐.']],
  ['위치를 나타내는 말', ['soccer', 'pic', 'words'], ['Stop him!', '막아!'], ['Get the ball!', '공을 뺏어!'], ['Stay close to me.', '내 가까이 있어.']],
  ['짧은 인사와 대답', ['talk', 'soccer', 'pic'], ['Run faster!', '더 빨리 달려!'], ['Are you ready?', '준비됐니?'], ["Yes, I'm ready.", '응, 준비됐어.']],
  ['can 으로 말하기', ['talk', 'soccer', 'words'], ['Come to the ball.', '공 쪽으로 와.'], ['I can help you.', '내가 도와줄 수 있어.'], ['Can you run fast?', '빨리 달릴 수 있니?']],
  ['지금 하는 일', ['blank', 'talk', 'soccer'], ['Give it back to me!', '다시 나에게 줘!'], ['She is running now.', '그 애가 지금 달리고 있어.'], ['We are playing well.', '우리는 잘하고 있어.']],
  ['be 동사와 장소', ['blank', 'soccer', 'words'], ['Find an open space.', '빈 곳을 찾아.'], ['There is a big space.', '넓은 빈 곳이 있어.'], ['Who is open now?', '지금 비어 있는 사람은 누구니?']],
  ['듣고 고르기', ['listen', 'talk', 'blank'], ['Turn and go past him.', '돌아서 제쳐.'], ['That was a great move!', '정말 멋진 동작이었어!'], ['Do it one more time.', '한 번 더 해 봐.']],
  ['지난 일 말하기', ['blank', 'listen', 'soccer'], ['Pass it into the space.', '빈 곳으로 패스해.'], ['He ran behind the defender.', '그는 수비수 뒤로 달렸어.'], ['I saw you running.', '네가 달리는 것을 봤어.']],
  ['비교하는 말', ['words', 'blank', 'read'], ['Use the whole field.', '운동장 전체를 써.'], ['This side is wider.', '이쪽이 더 넓어.'], ['Play it to the other side.', '반대쪽으로 보내.']],
  ['앞일 말하기', ['read', 'talk', 'blank'], ['I will cross the ball.', '내가 크로스를 올릴게.'], ['Wait for him in the box.', '골문 앞에서 그를 기다려.'], ['The ball is going to come.', '공이 올 거야.']],
  ['이유 말하기', ['order', 'read', 'listen'], ['Jump and use your head.', '뛰어올라 머리를 써.'], ['I scored because I jumped early.', '일찍 뛰어서 골을 넣었어.'], ['Keep your eyes on the ball.', '공에서 눈을 떼지 마.']],
  ['차례대로 말하기', ['order', 'listen', 'blank'], ['First, look at your friends.', '먼저 친구들을 봐.'], ['Then kick it high and far.', '그다음 높고 멀리 차.'], ['After that, run to the goal.', '그 뒤에 골대로 달려.']],
  ['조언하기', ['read', 'order', 'words'], ['You should stay calm first.', '먼저 침착해야 해.'], ['You should aim for the corner.', '구석을 노리는 게 좋아.'], ["Don't rush. Take your time.", '서두르지 마. 천천히 해.']],
  ['해 본 일 말하기', ['read', 'blank', 'listen'], ['Have you ever tried a slide tackle?', '슬라이딩 태클을 해 본 적 있니?'], ['Go for the ball, not the player.', '선수가 아니라 공을 노려.'], ['I have practiced this many times.', '나는 이것을 여러 번 연습했어.']],
  ['만약에 말하기', ['blank', 'read', 'order'], ['Press them before they turn around.', '돌아서기 전에 압박해.'], ['If we press together, we will win it.', '함께 압박하면 공을 뺏을 거야.'], ['We have to win the ball back quickly.', '공을 빨리 되찾아야 해.']],
  ['꾸며 주는 말', ['order', 'read', 'blank'], ['Stay in line with your teammates.', '동료들과 줄을 맞춰.'], ['Watch the player who is running behind you.', '네 뒤로 달리는 선수를 봐.'], ['The team that works together stays strong.', '함께 움직이는 팀은 단단해.']],
  ['짧은 글 읽기', ['read', 'listen', 'order'], ['Always follow the ball after a shot.', '슛 뒤에는 늘 공을 따라가.'], ['The keeper stopped it, but the ball is loose.', '골키퍼가 막았지만 공이 흘렀어.'], ['Be the first player who reaches the ball.', '공에 가장 먼저 닿는 선수가 돼.']],
  ['모두 모아 쓰기', ['read', 'order', 'listen', 'blank'], ['As soon as we win the ball, go forward.', '공을 뺏자마자 앞으로 나가.'], ['We have come this far because we helped each other.', '서로 도왔기 때문에 여기까지 왔어.'], ['Win or lose, I am proud of our team.', '이기든 지든 우리 팀이 자랑스러워.']],
];
// 판마다 배우는 기술. lessons.js 의 id 와 같다
// prettier-ignore
export const SKILLS = [
  'pass', 'dribble', 'shoot', 'tackle', 'sprint',
  'offball', 'onetwo', 'space', 'skill', 'through',
  'wide', 'cross', 'header', 'corner', 'freekick',
  'slide', 'press', 'line', 'rebound', 'counter',
];

/* ── 아이 수준 ── */
export const LEVELS = ['K', 'A2', 'B1', 'B2'];
// from, to: 첫 판과 마지막 판의 영어 난이도(0 K, 1 A2, 2 B1, 3 B2). opp: 상대 힘에 더하는 값
export const AGES = {
  low: { ko: '초등 저학년', en: 'Grades 1–2', from: 0, to: 1.3, opp: -0.5 },
  mid: { ko: '초등 중학년', en: 'Grades 3–4', from: 0.1, to: 1.8, opp: -0.25 },
  high: { ko: '초등 고학년', en: 'Grades 5–6', from: 0.2, to: 2.4, opp: 0 },
  middle: { ko: '중학생', en: 'Middle school', from: 1, to: 2.6, opp: 0.3 },
};
export const ageOf = (a) => (Object.hasOwn(AGES, a) ? a : 'high');
const ADJ = [-0.6, 0.5],
  HELP_MAX = 3;

/* n 판의 영어. adj 는 정답률로 정해지는 -0.6~0.5, help 는 두 번 졌을 때 붙는 0~3 */
export function englishAt(n, age = 'high', adj = 0, help = 0) {
  n = clamp(int(n, 1), 1, STAGES);
  const A = AGES[ageOf(age)],
    d = r2(clamp(A.from + ((A.to - A.from) * (n - 1)) / (STAGES - 1) + num(adj) - 0.2 * num(help), 0, 3)),
    i = Math.min(LEVELS.length - 1, Math.floor(d)),
    f = r2(d - i),
    [ko, types, ...talk] = EN[n - 1];
  // level 이 기본이고, 다음 수준 next 의 문제가 up 만큼(0~1) 섞인다
  return {
    d,
    level: LEVELS[i],
    next: LEVELS[Math.min(LEVELS.length - 1, i + 1)],
    up: i + 1 < LEVELS.length ? f : 0,
    focus: ({
      low: ['물건과 색깔', '장소와 동작', '좋아하는 것', '짧은 단서 듣기'],
      mid: ['일상과 약속', '요일과 순서', '과거와 현재', '대화 속 단서'],
      high: ['시제와 문장', '비교와 순서', '조건과 선택', '여러 단서 추론'],
    })[age]?.[Math.floor((n-1)/5)] ?? ko,
    types: [...types],
    talk: talk.map((x) => [...x]),
  };
}
/* 문제 하나의 수준. 연속 정답 문제(chain2, chain3)는 조금씩 어렵다. r 은 0~1 난수 */
export const questionLevel = (e, kind = 'shot', r = Math.random()) =>
  r < e.up + (kind === 'chain3' ? 0.25 : kind === 'chain2' ? 0.12 : 0) ? e.next : e.level;
export const questionType = (e, r = Math.random()) => e.types[Math.min(e.types.length - 1, Math.floor(r * r * e.types.length))];

/* ── 판 정보 ── */
const lvAt = (n) => r2(1 + 5 * ((n - 1) / (STAGES - 1)) ** 1.08);
export function getStage(n) {
  n = clamp(int(n, 1), 1, STAGES);
  const club = TEAMS[n - 1],
    s = Math.ceil(n / PER);
  return {
    n,
    id: 's' + n,
    season: { ...SEASONS[s - 1] },
    round: n - (s - 1) * PER,
    final: n === STAGES,
    title: n === STAGES ? `${CUP.ko} 결승` : `${SEASONS[s - 1].ko} ${n - (s - 1) * PER}번째 경기`,
    titleEn: n === STAGES ? `${CUP.en} Final` : `${SEASONS[s - 1].en}, Match ${n - (s - 1) * PER}`,
    club: structuredClone(club),
    form: club.form,
    style: { ...club.style },
    ace: { ...club.ace },
    lv: lvAt(n),
    skill: SKILLS[n - 1],
    english: englishAt(n),
    // 상대마다 경기장 느낌을 조금씩 바꾼다(별빛 테마는 늘 같다)
    night: n % 2 === 0 || s === 4,
  };
}
export const allStages = () => Array.from({ length: STAGES }, (_, i) => getStage(i + 1));

/* ── 상태 ── */
export const startState = ({ age = 'high' } = {}) => ({
  v: VER,
  age: ageOf(age),
  cleared: 0,
  lose: 0,
  adj: 0,
  acc: null,
  stars: {},
  learned: [],
  badges: [],
  cups: 0,
  games: 0,
});
/* 저장에서 읽은 값을 바르게 고친다. 깨진 값은 기본값이 된다 */
export function fixState(s) {
  const o = obj(s),
    N = startState({ age: o.age }),
    cleared = clamp(int(o.cleared), 0, STAGES),
    stars = {};
  for (const [k, v] of Object.entries(obj(o.stars))) if (int(k) >= 1 && int(k) <= STAGES) stars[int(k)] = clamp(int(v), 0, 3);
  return {
    ...N,
    cleared,
    lose: clamp(int(o.lose), 0, 99),
    adj: r2(clamp(num(o.adj), ...ADJ)),
    acc: o.acc == null ? null : r2(clamp(num(o.acc, 0.7), 0, 1)),
    stars,
    learned: SKILLS.filter((x) => Array.isArray(o.learned) && o.learned.includes(x)),
    badges: Array.from({ length: STAGES }, (_, i) => i + 1).filter((n) => Array.isArray(o.badges) && o.badges.includes(n)),
    cups: Math.max(0, int(o.cups)),
    games: Math.max(0, int(o.games)),
  };
}
// 지금 도전할 판(모두 이겼으면 마지막 판)
export const current = (s) => Math.min(STAGES, fixState(s).cleared + 1);
export const isOpen = (s, n) => n >= 1 && n <= current(s);
export const setAge = (s, age) => ({ ...fixState(s), age: ageOf(age), adj: 0, acc: null });
export const learn = (s, id) => {
  const o = fixState(s);
  return SKILLS.includes(id) && !o.learned.includes(id) ? fixState({ ...o, learned: [...o.learned, id] }) : o;
};
// 같은 상대에게 두 번 지면 1, 그 뒤로 질 때마다 1씩, 최대 3. 이기면 사라진다
export const helpLevel = (s) => clamp(fixState(s).lose - 1, 0, HELP_MAX);
export const HELP = [
  null,
  { ko: '상대가 조금 느긋해지고, 문제 힌트를 하나 더 드려요.', en: 'You can do it! Here is an extra hint.' },
  { ko: '상대가 더 느긋해지고, 문제 시간이 넉넉해져요.', en: 'Take your time. We are with you.' },
  { ko: '상대가 많이 느긋해지고, 문제도 쉬워져요.', en: 'Let’s play it easy this time.' },
];

/* 경기 준비: newMatch 와 문제 은행에 넣을 값. FORM 을 주면 sim.js 의 포메이션 이름으로 바꿔 준다 */
export function matchSetup(state, n = current(state), FORM = null) {
  const s = fixState(state);
  n = clamp(int(n, 1), 1, current(s));
  const g = getStage(n),
    help = n === s.cleared + 1 ? helpLevel(s) : 0,
    lv = r2(g.lv + AGES[s.age].opp - 0.8 * help);
  return {
    stage: g,
    level: ['human', 'L' + lv],
    lv,
    form: formId(FORM, g.form, n),
    ab: teamAb(g.club),
    names: g.club.names,
    style: g.style,
    english: englishAt(n, s.age, s.adj, help),
    help,
    hints: 1 + Math.min(help, 2),
    time: r2(1 + 0.25 * help),
    skill: g.skill,
    learned: s.learned.includes(g.skill),
  };
}
/* sim.js 의 FORM 에서 숫자 표기 n 이 같은 포메이션을 찾는다. 없으면 수비 줄 수가 가장 비슷한 것 */
export function formId(FORM, want, n = 1) {
  if (!FORM) return want;
  const K = Object.keys(FORM),
    same = K.find((k) => k === want || FORM[k].n === want);
  if (same) return same;
  const v = (x) =>
      String(x ?? '')
        .split('-')
        .map(Number),
    [a, z] = [v(want)[0], v(want).at(-1)],
    far = (k) => Math.abs((v(FORM[k].n)[0] || 0) - a) * 2 + Math.abs((v(FORM[k].n).at(-1) || 0) - z),
    low = Math.min(...K.map(far)),
    P = K.filter((k) => far(k) === low);
  return P[n % P.length];
}
/* 구단 성격과 에이스를 선수 능력(1~5)에 얹는다 */
const ROLE = [
  { sp: 2, sh: 1, ps: 3, df: 4 },
  { sp: 3, sh: 2, ps: 3, df: 4 },
  { sp: 3, sh: 3, ps: 4, df: 2 },
  { sp: 3, sh: 4, ps: 3, df: 2 },
];
export const teamAb = (club) =>
  Array.from({ length: 11 }, (_, i) => {
    const a = ROLE[i ? (i < 5 ? 1 : i < 8 ? 2 : 3) : 0],
      up = club.ace.i === i ? 0.6 : 0;
    return Object.fromEntries(Object.entries(a).map(([k, v]) => [k, r2(clamp(v + (club.pow[k] - 3.5) * 0.4 + up, 1, 5))]));
  });
/* 전술 성향: S.L[t] (sim.js 의 skillOf 결과) 를 팀 색깔대로 조금 바꾼다. sim 이 1초마다 새로 만들므로 step 뒤에 매번 불러도 한 번만 걸린다 */
export function applyStyle(S, style, t = 1) {
  const L = S?.L?.[t];
  if (!L || L.styled || !style) return false;
  const k = (key, by, a = 0, b = 1) => {
    if (typeof L[key] === 'number') L[key] = clamp(L[key] * by, a, b);
  };
  k('tackle', 0.8 + 0.4 * style.press, 0, 0.8);
  k('trick', 0.4 + 1.1 * style.trick, 0, 0.85);
  k('shoot', 0.9 + 0.2 * style.long);
  k('think', 1.15 - 0.3 * style.tempo, 0.16, 1.2);
  if (style.press >= 0.7) L.press = true;
  if (style.press < 0.4) L.press = false;
  L.wide = style.wide;
  L.long = style.long;
  L.styled = true;
  return true;
}

/* ── 경기 끝 ──
   result: { n 몇째 판, my, their 점수, win(승부차기 등으로 정해졌으면 true/false), right, asked 맞힌 문제/푼 문제, skill 그 판의 기술을 쓴 횟수 }
   돌려주는 값: { state, outcome:'win'|'draw'|'lose', first, reward:{pt, stars, best, badge, skillBonus}, unlock:{stage, season, cup}, help, level:'up'|'down'|null, say:[영어, 우리말] } */
export function finishMatch(state, result = {}) {
  const s = fixState(state),
    r = obj(result),
    n = clamp(int(r.n, s.cleared + 1), 1, Math.min(STAGES, s.cleared + 1)),
    my = Math.max(0, int(r.my)),
    their = Math.max(0, int(r.their)),
    win = typeof r.win === 'boolean' ? r.win : my > their,
    draw = typeof r.win !== 'boolean' && my === their,
    asked = Math.max(0, int(r.asked)),
    right = clamp(int(r.right), 0, asked),
    used = Math.max(0, int(r.skill)),
    frontier = n === s.cleared + 1,
    N = { ...s, stars: { ...s.stars }, badges: [...s.badges], games: s.games + 1 };
  // 정답률: 네 문제 넘게 푼 경기만 본다. 천천히 오르고, 어려워하면 조금 더 빨리 내려간다
  let level = null;
  if (asked >= 4) {
    N.acc = r2(s.acc == null ? right / asked : s.acc * 0.5 + (right / asked) * 0.5);
    const d = N.acc >= 0.85 ? 0.1 : N.acc < 0.55 ? -0.15 : 0;
    N.adj = r2(clamp(s.adj + d, ...ADJ));
    level = N.adj > s.adj ? 'up' : N.adj < s.adj ? 'down' : null;
  }
  const reward = {
      pt: right + (used ? 3 : 0) + (win ? 5 : draw ? 2 : 1),
      stars: 0,
      best: s.stars[n] || 0,
      badge: null,
      skillBonus: used ? 3 : 0,
    },
    unlock = { stage: null, season: null, cup: false },
    out = { state: N, outcome: win ? 'win' : draw ? 'draw' : 'lose', first: false, reward, unlock, help: 0, level, say: null };
  if (win) {
    reward.stars = 1 + (used > 0) + (asked > 0 && right / asked >= 0.7);
    N.stars[n] = reward.best = Math.max(reward.best, reward.stars);
    if (!N.badges.includes(n)) {
      N.badges = [...N.badges, n].sort((a, b) => a - b);
      reward.badge = n;
    }
    if (frontier) {
      out.first = true;
      N.cleared = n;
      N.lose = 0;
      reward.pt += 5;
      if (n < STAGES) unlock.stage = n + 1;
      if (n % PER === 0 && n < STAGES) unlock.season = n / PER + 1;
    }
    if (n === STAGES) {
      N.cups = s.cups + 1;
      unlock.cup = true;
      reward.pt += 20;
    }
    out.say = unlock.cup
      ? ['We won the cup together!', '우리가 함께 컵을 들어 올렸어요!']
      : ['Great game! Who is next?', '멋진 경기였어요! 다음 상대는 누구일까요?'];
  } else {
    if (!draw && frontier) N.lose = s.lose + 1;
    out.help = frontier ? helpLevel(N) : 0;
    out.say = out.help
      ? [HELP[out.help].en, HELP[out.help].ko]
      : draw
        ? ['So close! Let’s try again.', '정말 아까웠어요! 다시 해 봐요.']
        : ['Good try! We can play them again.', '잘 싸웠어요! 같은 상대와 다시 만나요.'];
  }
  return out;
}

/* ── 예전 저장(soccer-v2) 옮기기 ──
   여섯 단계 리그의 won(0~6)을 스무 판의 0~18 로 옮긴다. 마지막 시즌의 끝 두 판은 모두가 새로 만난다.
   팀 이름은 예전 기본 이름일 때만 바꾸고, 아이가 직접 지은 이름은 그대로 둔다 */
const OLD_NAMES = ['', 'Red Foxes', '레드 폭스', 'Knights'];
export function migrateSave(set, home = 'Starlight FC') {
  const o = obj(set),
    na = typeof o.na === 'string' ? o.na.trim() : '';
  let career;
  if (o.career && typeof o.career === 'object') career = fixState(o.career);
  else {
    const won = clamp(int(o.won), 0, 6),
      age = o.lev === 'B1' || o.lev === 'B2' ? 'middle' : 'high';
    career = fixState({ age, cleared: won * 3, badges: Array.from({ length: won * 3 }, (_, i) => i + 1) });
  }
  const out = { ...o, na: OLD_NAMES.includes(na) ? home : na, career };
  // 선수 이름도 예전 기본 이름이면 새 명단으로. 주장 이름은 늘 윤성현
  if (Array.isArray(o.sq)) out.sq = [teamNames(null, o.sq[0]), ...o.sq.slice(1)];
  return out;
}

/* clubs.js 의 구단과 같은 모양으로 만든다: makeClub(getStage(3).club, drawCrest) */
export const makeClub = (d, drawCrest) => ({ ...d, kit: { ...d.kit, crest: (g, r) => drawCrest(g, d.crest, r) } });
