// 짧은 경기에서는 리그 진도를 바꾸지 않는다. 별은 이전 최고 기록을 깰 때만 지급한다.
export const challenges = [
  { id:'gold', name:'골든 골', en:'GOLDEN GOAL', seconds:45, score:[0,0], rule:'먼저 골을 넣으면 승리', bonus:'영어 한 문제 맞히기', target:1 },
  { id:'turn', name:'역전 드라마', en:'COMEBACK', seconds:75, score:[0,1], rule:'한 골 뒤진 경기를 뒤집어요', bonus:'영어 두 문제 맞히기', target:2 },
  { id:'hold', name:'끝까지 지켜라', en:'HOLD THE LEAD', seconds:60, score:[2,1], rule:'한 골 앞선 채로 상대 킥오프', bonus:'한 골 더 넣기', target:0 },
];
export function challengeStars(c, score, right) {
  if (score[0] <= score[1]) return 0;
  const bonus = c.target ? right >= c.target : score[0] > c.score[0];
  return 1 + Number(bonus) + Number(score[1] === c.score[1]);
}
export function updateBest(records, key, value) {
  const old = records[key] || 0;
  const best = Math.max(old, value);
  records[key] = best;
  return (best - old) * 2;
}
export function listeningCards(talk, shuffle) {
  return shuffle(talk.slice()).map(([en,ko]) => ({
    en,ko, choices:shuffle([...new Set(talk.map(x=>x[1]))])
  }));
}
