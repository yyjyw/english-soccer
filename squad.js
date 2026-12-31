// 두 팀 22명의 이름과 등번호, 자리, 기본 능력. 모두 새로 지은 이름이다.
// 순서는 sim.js 의 선수 번호 i 와 같다: 0 골키퍼, 1·2 가운데 수비수, 3·4 옆 수비수, 5~7 미드필더, 8~10 공격수(10 이 최전방)
export const SQUAD = [
  [
    ['Bruno', 1],
    ['Arthur', 4],
    ['Hana', 5],
    ['Milo', 2],
    ['Theo', 3],
    ['Robin', 6],
    ['Nari', 8],
    ['Luna', 10],
    ['Finn', 7],
    ['Zoe', 11],
    ['Leo', 9],
  ],
  [
    ['Rocky', 1],
    ['Oscar', 5],
    ['Hugo', 4],
    ['Dana', 2],
    ['Iris', 3],
    ['Jay', 6],
    ['Mia', 8],
    ['Noel', 10],
    ['Ruby', 7],
    ['Sunny', 11],
    ['Victor', 9],
  ],
];
const GK = ['Goalkeeper', '골키퍼'],
  DF = ['Defender', '수비수'],
  MF = ['Midfielder', '미드필더'],
  FW = ['Forward', '공격수'];
export const POS = [GK, DF, DF, DF, DF, MF, MF, MF, FW, FW, FW];
export const BASE = [
  { sp: 2, sh: 1, ps: 3, df: 4 },
  { sp: 3, sh: 2, ps: 3, df: 4 },
  { sp: 3, sh: 2, ps: 3, df: 4 },
  { sp: 4, sh: 2, ps: 3, df: 3 },
  { sp: 4, sh: 2, ps: 3, df: 3 },
  { sp: 3, sh: 2, ps: 4, df: 3 },
  { sp: 3, sh: 3, ps: 4, df: 2 },
  { sp: 3, sh: 3, ps: 4, df: 2 },
  { sp: 4, sh: 3, ps: 3, df: 2 },
  { sp: 4, sh: 3, ps: 3, df: 2 },
  { sp: 3, sh: 4, ps: 3, df: 2 },
];
// 다섯 명이던 예전 저장(0~4)이 옮겨 갈 자리
export const OLD5 = [0, 1, 5, 7, 10];
