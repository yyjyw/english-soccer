# 영어 축구 대결 2.0 작업 규칙서

목표(선생님 요청): 유명 온라인 축구 게임에 가까운 그래픽·부드러운 움직임·재미. 초등학생이 하는 영어 게임. 조작은 쉽게.
웹(three.js r180, WebGL2, 번들러 없음, ES 모듈)이며 안드로이드 WebView 앱으로도 나간다. 목표 기기: 갤럭시급 휴대폰(가로), 태블릿, PC.

## 꼭 지킬 것
- 실제 게임·구단·선수·대회의 이름, 로고, 얼굴을 쓰지 않는다("FIFA" 낱말도 게임 안에 쓰지 않는다). 모두 새로 지은 것.
- 무서운 요소, 피, 도박, 뽑기 결제 없음. 틀려도 혼내지 않는다.
- 외부 자료는 CC0·CC-BY·공개 이용 가능만. 출처와 라이선스를 LICENSES.md 에 한 줄씩. 불확실하면 쓰지 말고 직접 만든다(절차적 생성, bpy 굽기).
- 실행 중 외부 서버에 접속하지 않는다. 모든 파일은 저장소 안. 전체 60MB 이하, 첫 화면 전 내려받기 15MB 이하.
- 화면 글은 자연스러운 한국어(문제는 영어), 문장부호 과장 금지.

## 상수와 새 API (sim.js)
- 11 대 11. `N=11`, `F={L:36,W:23,GW:3.9,GH:2.9}`(반길이·반너비·골대 반폭·높이, 미터), `SPOT=10`, `BOX=[13,16]`(깊이, 반폭), 새로 `SMALL=[4.6,8.4]`(골 에어리어), `CR=7.5`(센터서클 반지름), `ARC=7.5`.
- 다른 파일은 절대 숫자 5·21·12.5 를 박지 말고 위 값을 import 한다. 선수 k = t*N+i, i=0 이 골키퍼.
- 난이도 HARD 는 인덱스 의미를 유지(0 보통,1 어려움,2 최강)하고 3 = 쉬움을 뒤에 더한다. 메뉴에는 쉬움을 맨 앞에, 새 사용자의 기본값.
- 쉬움: 자동 달리기 방향 보정, 패스·조준 보정 큼, 상대 느슨, 문제 시간 제한 없음, 오답에도 공을 안 뺏김.

### 연속 정답 슛(핵심)
- 슛 → 문제. `resolveAsk(S,kind,{chain:n})`. n=1: 보통 슛(거리에 따라 들어감). 첫 정답 뒤 "한 문제 더?" 선택: 지금 차기 / 더 모으기.
- 2연속 정답 = 파워 슛 `kind:'power'`: 상대 진영 어디서든 골(res:'goal'). 3연속 정답 = 전설 슛 `kind:'legend'`: 경기장 어디서든 골(res:'goal').
- 모으다 틀리면 앞 단계 슛으로 찬다(n-1). 첫 문제 오답: 약한 슛. 문제는 갈수록 조금 어렵고 짧다.
- 먼 거리 궤적은 자연스러워야 한다: 속도 상한 45m/s, 골대 안으로 휘어 들어감. 수비수·키퍼가 막지 않는다. 키퍼는 몸을 날리지만 못 막는다.
- 이벤트 {e:'shot',t,kind,k,how,chain}.
### 파울 취소(VAR 영어 찬스)
- 사람 팀이 파울하면 sim 은 `S.phase='var'`, `S.var={t,k,on,pen,card}` 로 멈추고 이벤트 {e:'var',t,k,pen,card}. 화면이 문제를 낸 뒤 `resolveVar(S,ok)` 를 부른다.
- ok=true: 파울·카드 모두 없던 일, 통계에서도 빼고 사람 팀 공으로 다시 시작, 이벤트 {e:'varOk',t}. false: 원래대로 프리킥/페널티/카드 {e:'varNo',t}.
- 컴퓨터 팀의 파울은 그대로 진행. 둘이서 경기에서는 파울한 팀이 푼다.

## 파일 주인 (남의 파일은 고치지 않는다. 필요한 것은 결과 보고의 requests 에 적는다)
- rules: sim.js, tests/        - view: stage.js, post.js(새), dev.html
- arena: arena.js, grass.js(새), assets/arena/   - body: people.js 의 몸·얼굴·옷·재질·LOD, players.js, assets/people/
- anim: people.js 의 Pose/동작 섞기 부분 → anim.js(새)로 옮김, motion.js, assets/motion/
- flow: game.js 의 경기 흐름·문제 흐름  - ui: index.html, ui.css(새), ui.js(새), clubs.js, game.js 의 메뉴/HUD 그리기 함수
- english: questions.js, questions2.js, kids.js, talk.js, dic.js, bank.js(새)   - audio: sound.js(새), music.js, assets/audio/
- app: android/, tools/build*.*, README.md, LICENSES.md, assets/fonts/
sound.js 의 약속: `createSound()` → `{ctx, unlock(), play(name,{x,vol,rate}), crowd(level0to1), set(kind,on), music(name|null), duck(on)}`; name: kick, kickHard, power, legend, pass, bounce, post, net, whistle, whistleLong, tackle, slide, cheer, ooh, save, right, wrong, tick, ui, charge, var.
bank.js 의 약속: `nextQuestion({level,kind:'shot'|'chain2'|'chain3'|'var'|'pen'|'keeper',seen,miss})` → 기존 문제 배열 형식 그대로(game.js 의 ask 참고), 외우기만으로 안 되게 다양한 유형.

## 확인 방법
- `node tools/look.mjs <폴더> "이름=JS"` (10초쯤). 창에서 st, S, F, go(초,그릴장수), cam(이름,...). 사진은 Read 로 직접 보고 판단한다. 소프트웨어 렌더라 fps 는 잴 수 없다: draw call, 삼각형, 텍스처 크기로 판단.
- 예산: 경기 화면 draw call 250 이하, 삼각형 60만 이하(휴대폰 low 25만 이하).
- 기계 CPU 4개를 여럿이 나눠 쓴다. 브라우저는 look.mjs 를 통해서만(잠금 있음). 직접 쓴 playwright 도 `flock /tmp/soccer-gpu-0` 으로 감싼다. 명령은 1분 안에.
- 코드 서식: 이미 prettier(130칸, 작은따옴표)로 폈다. 파일 전체 재서식 금지(합치기 충돌).

## 선생님 추가 요청 (위 내용보다 우선. 합치는 사람·검사·고치는 사람·마무리 모두 지킨다)
- 우리 팀 이름은 **별빛 축구단**(영어 표기 Starlight FC). 예전 기본 이름 Red Foxes 를 쓰던 저장 데이터도 이 이름으로 바꾼다(사용자가 직접 바꾼 이름은 유지).
- 주장은 **항상 윤성현**(Yoon Seonghyeon, 등번호 10, 주장 완장, 공격 중심). 대형을 바꾸거나 선수를 교체해도 주장으로 늘 선발이며 다른 사람으로 바꿀 수 없다.
- 나머지 선수는 한국사의 중요한 인물: 이순신(골키퍼), 강감찬, 을지문덕, 광개토대왕, 김유신, 세종대왕, 장영실, 정약용, 안중근, 유관순. 벤치: 신사임당, 허준, 김구, 선덕여왕, 윤봉길. 영어 표기 병기. 존중하는 태도로 다루고 희화화하지 않는다. 얼굴은 초상을 흉내 내지 않은 새 선수 얼굴. 성별에 맞는 모델. 선수 카드에 사실로 확인되는 업적을 쉬운 영어 한 문장과 우리말로.
- **한 판 깰 때마다**: ① 새로운 상대 팀(이름·문장·유니폼·전술·분위기가 모두 다름) ② 영어 난이도가 한 단계씩 오름 ③ 새 축구 기술 하나를 짧게 배우고(보기 → 따라 하기 → 경기에서 쓰면 보상) 그 기술의 영어 표현도 익힌다. 지면 같은 상대에게 다시 도전하고, 두 번 지면 살짝 쉬워진다.
- 이 진행은 브랜치 **w/career** 의 career.js 가 맡는다. 합칠 때 이 브랜치도 반드시 함께 합치고 game.js·메뉴·clubs.js 의 예전 6단계 리그를 이것으로 대신한다.
- 품질 기준: 큰 회사 게임을 그대로 흉내 내기보다 **다른 면에서** 앞서기: 섬세한 빛과 분위기(별빛 테마: 밤하늘, 별빛 입자, 전설 슛의 별똥별), 영어 학습과 축구가 하나로 이어지는 재미, 쉬운 조작. 검사하는 사람은 "돈을 내고 살 만한가"를 엄격히 따지고, 아니면 무엇 때문에 아닌지 적는다.

## 성장(w/career) 연결 안내 — 합치는 사람용
- `squad.js` 는 w/flow 것과 겹치면 **w/career 것을 쓴다**. 주장 칸은 9번(CAP_SLOT) 고정: 이름 칸을 잠근다.
- clubs.js: 문장은 두 파일의 EMBLEMS 를 합치고 `CLUBS.home = makeClub(STARLIGHT, drawCrest)`.
- 저장: `migrateSave(loadSave(txt))`, 진행은 `set.career`. 경기: LEAGUE/rival()/set.lg/set.won 대신 `getStage(n)`·`matchSetup(state,n,FORM)`·`finishMatch(...)`. progress.js 의 6팀 순위표·컵은 빼거나 20판에 맞춘다.
- 메뉴: 첫 실행 때 아이 수준 고르기, 스무 판 지도, 상대 소개, 기술 수업(lessons.js: startLesson → run.update(S,이벤트,dt,I[0]); 보기는 demoInput; 경기 중 보상은 createTracker).
- 자세한 사용법은 squad.js·career.js·lessons.js 의 내보내기와 tests/career.test.js 를 본다. 합친 뒤에는 수업 시험 21개가 건너뛰지 않고 모두 돌아야 한다.
- bank.js 의 nextQuestion 에 유형을 고르는 `types` 인자를 더해 questionType 과 잇는다.
- 난이도 손질: 쉬움은 시험한 여덟 단계에서 12전 12승, 평균 8~10골이라 너무 싱겁다. 쉬움도 뒤로 갈수록 팽팽하게(초반 승률 95%, 마지막 75%쯤, 점수 3~5골). 18판이 앞뒤보다 쉬운 것도 고친다.
