/* 영어 중계, 골키퍼에게 외치는 말, 배지, 상대 팀. {n}은 선수, {m}은 도와준 선수, {t}는 팀 */
const LINE = {
  off: [
    ['And we are off!', '경기 시작!'],
    ['Here we go! It’s kick-off!', '자, 킥오프!'],
    ['The referee blows the whistle!', '심판이 호루라기를 불어요!'],
  ],
  half2: [
    ['The second half begins!', '후반전 시작!'],
    ['The teams change sides. Here we go again!', '진영을 바꿔 다시 시작해요!'],
  ],
  ready: [
    ['{n} is ready to shoot!', '{n}, 슛 준비!'],
    ['{n} looks at the goal!', '{n}, 골대를 봅니다!'],
    ['Can {n} score?', '{n}, 넣을 수 있을까요?'],
  ],
  goal: [
    ['Goal! What a shot by {n}!', '골! {n}의 멋진 슛!'],
    ['{n} scores! The fans go wild!', '{n} 득점! 팬들이 열광해요!'],
    ['It’s in the back of the net! Well done, {n}!', '골망을 갈랐어요! 잘했어요, {n}!'],
    ['Yes! {n} finds the corner!', '구석으로 정확하게! {n}!'],
  ],
  assist: [
    ['Great pass from {m}, and {n} scores!', '{m}의 좋은 패스, {n}의 골!'],
    ['{m} and {n}! What great teamwork!', '{m}, 그리고 {n}! 멋진 팀워크!'],
  ],
  head: [
    ['What a header by {n}!', '{n}의 멋진 헤딩!'],
    ['{n} jumps high and scores with the head!', '{n}, 높이 뛰어 헤딩골!'],
  ],
  ace: [
    ['Wow! A bicycle kick!', '와! 오버헤드 킥!'],
    ['{n} is upside down! What a kick!', '{n}, 거꾸로 떠서 찼어요!'],
  ],
  super: [
    ['Here comes the fire shot!', '불꽃 슛이 갑니다!'],
    ['Stand back! This one is on fire!', '물러서요! 불이 붙었어요!'],
  ],
  free: [['It goes over the wall and into the goal!', '벽을 넘어 골대로!']],
  hat: [['Three goals! It’s a hat-trick for {n}!', '세 골! {n}의 해트트릭!']],
  own: [['Oh no! It’s an own goal.', '이런! 자책골이에요.']],
  skill: [
    ['What a skill by {n}!', '{n}의 멋진 개인기!'],
    ['{n} goes past the defender!', '{n}, 수비수를 제쳤어요!'],
    ['Too quick! {n} is away!', '너무 빨라요! {n}, 빠져나갑니다!'],
  ],
  fooled: [['{n} goes the wrong way!', '{n}, 반대쪽으로 속았어요!']],
  slide: [['A great sliding tackle by {n}!', '{n}의 멋진 슬라이딩 태클!']],
  fever: [
    ['{t} are on fire!', '{t}, 불이 붙었어요!'],
    ['Nobody can stop {t} now!', '{t}, 이제 아무도 못 막아요!'],
  ],
  rebound: [['The ball is loose! {n} shoots again!', '공이 흘렀어요! {n}, 한 번 더 슛!']],
  push: [['{t} send everyone forward!', '{t}, 모두 공격하러 올라와요!']],
  save: [
    ['What a save by {n}!', '{n}의 멋진 선방!'],
    ['{n} stops the ball! Great hands!', '{n}, 막았어요! 대단한 손!'],
    ['No goal! The keeper is amazing!', '골이 아니에요! 골키퍼가 대단해요!'],
  ],
  post: [['It hits the post! So close!', '골대를 맞았어요! 정말 아까워요!']],
  wide: [
    ['Just wide! So close!', '살짝 빗나갔어요! 아깝다!'],
    ['It misses the goal.', '골대를 벗어났어요.'],
  ],
  weak: [['That was a weak shot.', '힘이 없는 슛이었어요.']],
  stolen: [
    ['Here comes the counterattack!', '역습이 시작돼요!'],
    ['{t} win the ball. Run!', '{t}, 공을 빼앗았어요. 달려요!'],
  ],
  tackle: [
    ['Great tackle by {n}!', '{n}의 멋진 태클!'],
    ['{n} wins the ball!', '{n}, 공을 빼앗았어요!'],
  ],
  corner: [
    ['Corner kick! Get into the box!', '코너킥! 골문 앞으로!'],
    ['It’s a corner. This is a big chance!', '코너킥이에요. 좋은 기회!'],
  ],
  throw: [['The ball is out. It’s a throw-in.', '공이 나갔어요. 스로인이에요.']],
  goalkick: [['Goal kick. The keeper has the ball.', '골킥이에요. 골키퍼 공!']],
  foul: [
    ['Foul! That tackle came from behind.', '파울! 뒤에서 태클했어요.'],
    ['The referee stops the game. Free kick!', '심판이 경기를 멈춰요. 프리킥!'],
  ],
  yellow: [['Yellow card for {n}! Be careful!', '{n}, 옐로카드! 조심해요!']],
  red: [['Two yellow cards! {n} must leave the field!', '옐로카드 두 장! {n}, 잠시 퇴장!']],
  back: [['{n} is back in the game!', '{n}, 다시 경기에 들어와요!']],
  pen: [['Penalty kick! Everyone is quiet now.', '페널티 킥! 모두 조용해졌어요.']],
  cross: [['{n} sends it into the box!', '{n}, 골문 앞으로 띄웁니다!']],
  half: [['It’s half time! Drink some water.', '전반 끝! 물을 마시며 쉬어요.']],
  late: [['Only a few minutes left! Hurry up!', '몇 분 안 남았어요! 서둘러요!']],
  replay: [['Let’s watch that again!', '다시 볼까요?']],
};
/* 골키퍼 듣기: 칸 번호 0 왼쪽 위, 1 가운데 위, 2 오른쪽 위, 3 왼쪽 아래, 4 가운데 아래, 5 오른쪽 아래 (화면에서 보이는 쪽) */
const CALL = [
  [
    ['High left!', 'Jump left! It is high!'],
    ['High, in the middle!', 'Jump up! It is right above you!'],
    ['High right!', 'Jump right! It is high!'],
    ['Low left!', 'Dive left! It is low!'],
    ['Low, in the middle!', 'Stay there! It is low!'],
    ['Low right!', 'Dive right! It is low!'],
  ],
  [
    ['He is shooting at the top left corner!', 'Go left and jump high!'],
    ['It is coming high, over your head!', 'Stay in the middle and jump!'],
    ['He is shooting at the top right corner!', 'Go right and jump high!'],
    ['Watch the bottom left corner!', 'Go left and stay low!'],
    ['It is coming low, between your feet!', 'Stay in the middle and close your legs!'],
    ['Watch the bottom right corner!', 'Go right and stay low!'],
  ],
  [
    ['Not the right side! Go left and jump high!', 'It looks low, but it is high! Top left!'],
    ['Don’t go left. Don’t go right. Just jump up!', 'Stay in the middle, but it is not low!'],
    ['Not the left side! Go right and jump high!', 'It looks low, but it is high! Top right!'],
    ['Not the right side! Go left and stay low!', 'It looks high, but it is low! Bottom left!'],
    ['Don’t go left. Don’t go right. Stay low!', 'Stay in the middle, but don’t jump!'],
    ['Not the left side! Go right and stay low!', 'It looks high, but it is low! Bottom right!'],
  ],
];
const CALLKO = ['왼쪽 위', '가운데 위', '오른쪽 위', '왼쪽 아래', '가운데 아래', '오른쪽 아래'],
  CALLEN = ['top left', 'top middle', 'top right', 'bottom left', 'bottom middle', 'bottom right'];
const LEAGUE = [
  ['루키 타운', 'Rookie Town', '첫 상대, 방심 금지', 'rookie'],
  ['리버 시티', 'River City', '패스를 잘 돌린다', 'river'],
  ['아이언 월', 'Iron Wall United', '수비가 단단함', 'iron'],
  ['매직 FC', 'Magic FC', '개인기로 속인다', 'magic'],
  ['썬더 윙스', 'Thunder Wings', '빠르고 끈질김', 'thunder'],
  ['챔피언 킹스', 'Champion Kings', '결승전 상대', 'kings'],
];
const SQUAD = [
    [
      ['Bruno', 1],
      ['Arthur', 4],
      ['Robin', 7],
      ['Luna', 8],
      ['Leo', 10],
    ],
    [
      ['Rocky', 1],
      ['Oscar', 5],
      ['Jay', 7],
      ['Mia', 8],
      ['Victor', 9],
    ],
  ],
  POS = [
    ['Goalkeeper', '골키퍼'],
    ['Defender', '수비수'],
    ['Midfielder', '미드필더'],
    ['Midfielder', '미드필더'],
    ['Striker', '공격수'],
  ],
  BASE = [
    { sp: 2, sh: 1, ps: 3, df: 4 },
    { sp: 3, sh: 2, ps: 3, df: 4 },
    { sp: 4, sh: 2, ps: 3, df: 3 },
    { sp: 3, sh: 3, ps: 4, df: 2 },
    { sp: 3, sh: 4, ps: 3, df: 2 },
  ],
  ABN = { sp: ['Speed', '속도'], sh: ['Shooting', '슛'], ps: ['Passing', '패스'], df: ['Defense', '수비'] };
const BADGE = {
  first: ['First Goal', '첫 골', '경기에서 첫 골 넣기'],
  hat: ['Hat-trick', '해트트릭', '한 선수가 한 경기에서 세 골'],
  clean: ['Clean Sheet', '무실점 승리', '한 골도 내주지 않고 이기기'],
  keeper: ['Super Keeper', '슈퍼 골키퍼', '한 경기에서 듣고 네 번 막기'],
  over: ['Bicycle Kick', '오버헤드 골', '오버헤드 킥으로 골 넣기'],
  head: ['Header', '헤딩 골', '크로스를 머리로 넣기'],
  free: ['Free Kick', '프리킥 골', '프리킥으로 골 넣기'],
  team: ['Teamwork', '팀워크', '한 경기에서 도움 두 개'],
  come: ['Comeback', '역전승', '지고 있다가 이기기'],
  fair: ['Fair Play', '페어플레이', '파울 없이 이기기'],
  brain: ['Perfect Score', '모두 정답', '다섯 문제 이상 풀고 다 맞히기'],
  trick: ['Skill Master', '개인기 달인', '한 경기에서 수비수 다섯 명 제치기'],
  fire: ['On Fire', '불꽃 모드 골', '불꽃 모드에서 골 넣기'],
  reb: ['Second Chance', '리바운드 골', '튕겨 나온 공을 바로 차 넣기'],
  king: ['Extreme', '최강 승리', '난이도 최강에서 이기기'],
  champ: ['Champions', '리그 우승', '여섯 팀을 모두 이기기'],
};
const CELE = {
  cheer: ['Jump for Joy', '만세'],
  spin: ['Airplane', '비행기'],
  slide: ['Knee Slide', '무릎 슬라이딩'],
  flip: ['Backflip', '공중제비'],
  dance: ['Dance', '춤추기'],
  magic: ['Sky Point', '하늘 가리키기'],
};
