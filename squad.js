// 별빛 축구단 명단. 주장은 늘 윤성현이고, 나머지는 한국사의 중요한 인물이다. 존중하는 마음으로 다룬다.
// 카드의 역사 내용은 한국민족문화대백과사전(encykorea.aks.ac.kr), 국가기록원 등에서 확인되는 것만 적었다.
// 병사 수, 전설, 학설이 갈리는 연도, 대신 그렸다는 말이 있는 작품 이름 같은 것은 넣지 않는다.
// 순서는 sim.js 의 선수 번호 i 와 같다: 0 골키퍼, 1~4 수비수, 5~7 미드필더, 8~10 공격수
export const TEAM = { en: 'Starlight FC', ko: '별빛 축구단', ab: 'STA' };
export const CAPTAIN = 'yoon',
  CAP_SLOT = 9;

const m = (id, ko, en, no, pos, ab, sex, era, card, cardKo) => ({
  id,
  ko,
  en,
  no,
  pos,
  ab: { sp: ab[0], sh: ab[1], ps: ab[2], df: ab[3] },
  sex,
  era,
  card,
  cardKo,
  cap: id === CAPTAIN,
});
// 능력 순서는 [속도, 슛, 패스, 수비]. 골키퍼는 합 10, 나머지는 모두 합 12
export const MEMBERS = [
  m(
    'yi',
    '이순신',
    'Yi Sun-sin',
    1,
    'GK',
    [2, 1, 3, 4],
    'm',
    '조선',
    'He was an admiral who protected the sea of Korea.',
    '임진왜란 때 한산도 앞바다와 명량에서 바다를 지켜 낸 장군이에요.',
  ),
  m(
    'jeong',
    '정약용',
    'Jeong Yak-yong',
    2,
    'DF',
    [3, 2, 4, 3],
    'm',
    '조선',
    'He made a machine that could lift heavy stones.',
    '무거운 돌을 드는 거중기를 고안해 수원 화성을 쌓는 데 도움을 준 학자예요.',
  ),
  m(
    'gang',
    '강감찬',
    'Gang Gam-chan',
    4,
    'DF',
    [2, 2, 4, 4],
    'm',
    '고려',
    'He protected Goryeo as a wise general.',
    '1019년 귀주대첩에서 고려군을 이끌고 나라를 지킨 장군이에요.',
  ),
  m(
    'eulji',
    '을지문덕',
    'Eulji Mundeok',
    5,
    'DF',
    [3, 2, 3, 4],
    'm',
    '고구려',
    'He led Goguryeo to a great victory in 612.',
    '612년 살수대첩에서 고구려를 지킨 장군이에요. 살수는 지금의 청천강이에요.',
  ),
  m(
    'kimys',
    '김유신',
    'Kim Yu-sin',
    3,
    'DF',
    [4, 2, 2, 4],
    'm',
    '신라',
    'He was a great general of Silla.',
    '젊은 시절 화랑이었고, 신라가 삼국을 통일하는 데 큰 역할을 한 장군이에요.',
  ),
  m(
    'jang',
    '장영실',
    'Jang Yeong-sil',
    6,
    'MF',
    [3, 2, 4, 3],
    'm',
    '조선',
    'He helped make a water clock that told the time by itself.',
    '세종대왕 때 스스로 소리를 내어 시간을 알려 주는 물시계 자격루를 만든 과학자예요.',
  ),
  m(
    'sejong',
    '세종대왕',
    'King Sejong',
    8,
    'MF',
    [2, 3, 5, 2],
    'm',
    '조선',
    'He made Hangul, the Korean alphabet.',
    '백성이 쉽게 읽고 쓰도록 훈민정음(한글)을 만든 임금이에요.',
  ),
  m(
    'an',
    '안중근',
    'An Jung-geun',
    7,
    'MF',
    [4, 3, 3, 2],
    'm',
    '대한 제국',
    'He worked for a free Korea and wrote about peace.',
    '나라의 독립을 위해 몸 바쳤고, 『동양평화론』에 평화를 바라는 생각을 적었어요.',
  ),
  m(
    'yu',
    '유관순',
    'Yu Gwan-sun',
    11,
    'FW',
    [5, 3, 2, 2],
    'f',
    '일제 강점기',
    'She was a brave student who called for freedom.',
    '학생이던 1919년, 아우내 장터에서 사람들과 함께 독립 만세를 외쳤어요.',
  ),
  m(
    CAPTAIN,
    '윤성현',
    'Yoon Seonghyeon',
    10,
    'FW',
    [3, 4, 3, 2],
    'm',
    '별빛 축구단',
    'He is our captain, and he never gives up.',
    '별빛 축구단의 주장이에요. 끝까지 포기하지 않고 팀을 이끌어요.',
  ),
  m(
    'gwang',
    '광개토대왕',
    'Gwanggaeto',
    9,
    'FW',
    [4, 4, 2, 2],
    'm',
    '고구려',
    'He made Goguryeo a large and strong country.',
    '고구려의 땅을 크게 넓힌 임금이에요. 아들 장수왕이 그 업적을 큰 비석에 새겼어요.',
  ),
  // 벤치
  m(
    'heo',
    '허준',
    'Heo Jun',
    12,
    'GK',
    [2, 1, 4, 3],
    'm',
    '조선',
    'He was a doctor who wrote a famous medical book.',
    '의학책 『동의보감』을 쓴 의사예요. 이 책은 유네스코 세계 기록 유산이에요.',
  ),
  m(
    'kimgu',
    '김구',
    'Kim Gu',
    15,
    'DF',
    [2, 2, 4, 4],
    'm',
    '일제 강점기',
    'He was a leader who dreamed of a beautiful Korea.',
    '대한민국 임시 정부를 이끌었고, 문화의 힘이 높은 나라를 꿈꾸었어요.',
  ),
  m(
    'shin',
    '신사임당',
    'Shin Saimdang',
    14,
    'MF',
    [3, 3, 4, 2],
    'f',
    '조선',
    'She was an artist who painted and wrote poems.',
    '그림과 시에 뛰어난 예술가예요. 어머니를 그리워하는 시도 남겼어요.',
  ),
  m(
    'seondeok',
    '선덕여왕',
    'Queen Seondeok',
    16,
    'MF',
    [3, 2, 4, 3],
    'f',
    '신라',
    'She was the first queen of Silla.',
    '신라의 첫 여왕이에요. 경주에 분황사를 세웠어요.',
  ),
  m(
    'yunbg',
    '윤봉길',
    'Yun Bong-gil',
    18,
    'FW',
    [4, 3, 3, 2],
    'm',
    '일제 강점기',
    'He taught farmers to read and worked for a free Korea.',
    '야학을 열어 마을 사람들을 가르쳤고, 나라의 독립을 위해 몸 바쳤어요.',
  ),
];
export const member = (id) => MEMBERS.find((x) => x.id === id) || null;
export const LINEUP = MEMBERS.slice(0, 11).map((x) => x.id);

/* 선발 명단을 바르게 고친다. 어떤 값이 들어와도 11명, 겹침 없음, 0번은 골키퍼, 주장은 늘 CAP_SLOT 자리다 */
export function fixLineup(ids) {
  const src = Array.isArray(ids) ? ids : [],
    used = new Set([CAPTAIN]),
    out = Array(11).fill(null);
  out[CAP_SLOT] = CAPTAIN;
  const fits = (x, i) => x && !used.has(x.id) && (x.pos === 'GK') === (i === 0),
    put = (i, x) => {
      out[i] = x.id;
      used.add(x.id);
    };
  for (let i = 0; i < 11; i++) if (!out[i] && fits(member(src[i]), i)) put(i, member(src[i]));
  for (let i = 0; i < 11; i++) if (!out[i] && fits(member(LINEUP[i]), i)) put(i, member(LINEUP[i]));
  for (let i = 0; i < 11; i++)
    if (!out[i])
      put(
        i,
        MEMBERS.find((x) => fits(x, i)),
      );
  return out;
}
/* 교체: slot 자리에 id 를 넣는다. 이미 뛰는 선수면 두 자리를 바꾼다. 주장과 관련된 교체는 { ok:false, why } */
export function substitute(ids, slot, id) {
  const l = fixLineup(ids),
    x = member(id),
    no = (why) => ({ ok: false, why, lineup: l });
  if (slot === CAP_SLOT || id === CAPTAIN) return no('주장 윤성현은 늘 경기에 나서요.');
  if (!x || !(slot >= 0 && slot < 11)) return no('그 선수를 찾을 수 없어요.');
  if ((x.pos === 'GK') !== (slot === 0)) return no(slot ? '골키퍼는 골문을 지켜야 해요.' : '골문에는 골키퍼가 서야 해요.');
  const at = l.indexOf(id);
  if (at >= 0) l[at] = l[slot];
  l[slot] = id;
  return { ok: true, why: '', lineup: l };
}
export const starters = (ids) => fixLineup(ids).map(member);
export const bench = (ids) => {
  const on = new Set(fixLineup(ids));
  return MEMBERS.filter((x) => !on.has(x.id));
};
export const captainIndex = () => CAP_SLOT;
// 예전 판의 기본 선수 이름(자리별). 아이가 지은 이름이 아니므로 새 선수 이름으로 바꾼다
const OLD_DEFAULT = ['Bruno', 'Milo', 'Arthur', 'Hana', 'Theo', 'Robin', 'Nari', 'Luna', 'Leo Finn', 'Leo', 'Zoe'].map((x) =>
  x.split(' '),
);
// 다섯 명이던 예전 저장(0~4)이 옮겨 갈 자리
export const OLD5 = [0, 2, 5, 7, 8];
/* 저장된 이름에서 아이가 직접 지은 것만 남긴다(나머지는 빈 글자). 주장 자리는 늘 비운다 */
export function ownNames(names) {
  let a = Array.isArray(names) ? names : [];
  if (a.length === 5) a = Array.from({ length: 11 }, (_, i) => a[OLD5.indexOf(i)]);
  const base = new Set(MEMBERS.flatMap((x) => [x.en, x.ko]));
  return Array.from({ length: 11 }, (_, i) => {
    const v = typeof a[i] === 'string' ? a[i].trim() : '';
    return i === CAP_SLOT || OLD_DEFAULT[i].includes(v) || base.has(v) ? '' : v;
  });
}
/* 화면에 쓸 선수 이름 11개. mine 은 아이가 직접 바꾼 이름(없으면 빈 값). 주장 이름은 바꿀 수 없다 */
export const teamNames = (ids, mine = [], lang = 'en') => {
  const own = ownNames(mine);
  return starters(ids).map((x, i) => own[i] || x[lang]);
};

/* ── 구단(clubs.js 의 club() 과 같은 모양) ── */
// 문장 그림. clubs.js 의 EM 에 Object.assign(EM, EMBLEMS) 로 더한다
export const EMBLEMS = {
  starlight:
    'M2 -13 L4.6 -5.2 L12.6 -5 L6.200 -.1 L8.500 7.600 L2 3 L-4.500 7.600 L-2.200 -.1 L-8.600 -5 L-.6 -5.2 Z M-9 4 L-5.8 8.800 L-11.500 13 Z M-3.400 7.800 L.8 7 L-3.500 13 Z',
};
export const STARLIGHT = {
  ...TEAM,
  col: '#6f7dff',
  fan: '#3d46c4',
  crest: { em: 'starlight', c1: '#141a4a', c2: '#232c78', line: '#ffd76a', ink: '#ffe9a8' },
  kit: {
    a: '#2a3199',
    b: '#5a68ea',
    t: '#ffd76a',
    s: '#191e63',
    sn: '#ffe9a8',
    k: '#2a3199',
    num: '#ffe9a8',
    no2: '#141a4a',
    pat: 'shards',
    sp: 'STARLIGHT',
    bt: '#ffd76a',
    fan: '#3d46c4',
  },
  say: '밤하늘의 별처럼 함께 빛나는 우리 팀',
  pow: { sh: 4, ps: 4, df: 3, sp: 3 },
  names: teamNames(),
};

/* ── 예전 코드가 쓰던 이름과 같은 내보내기 ── */
const GK = ['Goalkeeper', '골키퍼'],
  DF = ['Defender', '수비수'],
  MF = ['Midfielder', '미드필더'],
  FW = ['Forward', '공격수'];
export const POS_NAME = { GK, DF, MF, FW };
export const POS = [GK, DF, DF, DF, DF, MF, MF, MF, FW, FW, FW];
export const BASE = LINEUP.map((id) => ({ ...member(id).ab }));
// [우리 팀, 둘이서 할 때의 상대 팀]. 성장 경기의 상대 이름은 career.js 의 구단에 있다
export const SQUAD = [
  LINEUP.map((id) => [member(id).en, member(id).no]),
  [
    ['Rocky', 1],
    ['Dana', 2],
    ['Oscar', 5],
    ['Hugo', 4],
    ['Iris', 3],
    ['Jay', 6],
    ['Mia', 8],
    ['Noel', 10],
    ['Ruby', 7],
    ['Victor', 9],
    ['Sunny', 11],
  ],
];
