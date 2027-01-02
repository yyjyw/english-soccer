# 영어 축구 대결 인수인계

## 시작 위치

1. yyjyw/english-soccer의 최신 main에서 시작한다. 먼저 git status -sb, git log -3 --oneline을 확인하고 다른 사람의 로컬 변경은 보존한다. 최신 main에 더 새 작업이 있으면 아래 기준점으로 되돌리지 않는다. 과거 w/ 브랜치 11개를 다시 병합하지 않는다.
2. AGENTS.md → WORKLOG.md 맨 아래 최신 기록 → README.md 경기 방법 → CONTRACT.md 순으로 읽는다. CONTRACT.md는 2.0 당시 구조 설명이다. 출제 시점은 최신 사용자 지시와 AGENTS.md를 따른다.
3. 기준점은 90d28d4, 앱 9.0.0, versionCode 10이다. 이 인수인계 시점에 미커밋 게임 코드는 없다. GitHub에는 소스가 있고 9.0 APK 공개는 아직 승인되지 않았다.

## 먼저 재현할 동작

- node tests/net9.test.mjs 실행. sim.js의 wantShot → score → confirmGoal → awardGoal 또는 goalKick, game.js의 checkNet → goalQuestion, 승부차기 pkKick을 읽는다. 실제 경기에서 goalQuiz가 켜져 있다.
- 공 탈취, 슛, 골대, 선방, 파울, AI 득점에는 출제하지 않는다. 사람이 골망에 넣은 뒤 딱 한 문제만 낸다. 정답에만 골과 도움을 기록한다. 오답과 시간 초과는 상대 골킥, 승부차기는 실패다. 말하기는 선택이고 다음 슛을 강화한다.
- 9.0에서 npm test 33개 파일과 APK 추출본의 Chromium 검사가 통과했다. 음성은 모의 입력이었다. 실제 갤럭시 성능, 마이크와 어린이 발음 정확도는 확인하지 못했다.

## 다음 개발 순서

1. 축구를 오래 직접 즐기는 것이 우선이다. 같은 시드와 조작으로 공을 빼앗은 뒤 첫 슛까지의 시간, 패스 수, 좌우 동료 위치를 기록한다. 중앙 직진만으로 수비가 무너지거나 스틱을 놓았는데 자동 슛이 나오는 상황을 찾아 고친다. sim.js의 human, brain, plan과 runs.js부터 확인한다. 기존 기준은 무수비 일반 드리블로 중앙선에서 골문 6m 전까지 5.45초다. 속도만 더 낮추지 말고 측면 돌파, 침투 패스, 수비 복귀를 개선한다.
2. match-camera.js, broadcast.js, stage.js에서 중계·돌파 시야를 비교한다. body.js, anim.js, motion.js, arena.js, grass.js에서 발 미끄러짐, 공 접촉, 몸싸움, 조명과 잔디를 실제 3D 화면으로 점검한다. 갤럭시 가로 화면에서 조작 버튼에 가리는 선수와 카메라 급회전을 확인한다. 상용 게임의 자산을 복제하지 않는다.
3. elementary.js, bank.js, dialogues.js에서 저·중·고학년별 수준과 반복을 점검한다. 단순 개수 세기나 축구 규칙 지식을 요구하는 문항을 피한다. speech.js와 Android Speech.java의 오프라인 인식, 권한 거부, 재시도를 점검한다. 낱말·어순 일치를 발음 정밀 평가로 표현하지 않는다. 아동 음성을 저장하거나 외부로 보내지 않는다.
4. 수정 후 npm test와 node tools/build.mjs --android를 실행한다. APK는 tools/build-apk.sh와 android/version.properties를 확인한 뒤 만든다. node tools/check-package.mjs와 CHROMIUM=/실제/브라우저/경로 node tools/build-check.mjs로 설치본을 검사한다. 실측과 모의 검증을 구분해 WORKLOG.md에 기록한다.

## 설치와 다음 인계

- 8.1·9.0 서명 인증서 SHA-256은 b901dd1efc78c69c9decaf176eb0c24f43067e187a22b5df853bb0a4df8d48f3이다. 개인 키와 암호는 GitHub에 없다. 빌드 스크립트는 키가 없으면 새 키를 만들 수 있다. 서명이 다르면 테스트용으로만 구분하고 기존 앱 업데이트로 배포하지 않는다. 기존 앱 삭제를 권하지 않는다. 키나 암호를 채팅·저장소에 올리지 않는다.
- 변경 단위마다 검증한 소스와 진행 기록을 함께 저장한다. 인계 직전에는 마지막 원격 커밋, 미반영 파일, 검증 결과, 남은 문제와 시작 함수를 갱신한다. 푸시가 안 되면 커밋과 미반영 변경을 따로 보존하고 접근 가능 여부를 밝힌다. 인계 후에는 새 담당자만 수정한다.
