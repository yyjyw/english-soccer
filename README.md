# 영어 축구 대결

영어 문제를 맞히면 멋진 슛이 나가는 초등학생용 3D 축구 게임입니다. 웹 브라우저와 안드로이드 앱에서 돌아갑니다.
실행하는 동안 인터넷에 접속하지 않습니다. 광고와 결제가 없습니다.

## 실행하기

컴퓨터에 [Node.js](https://nodejs.org) 20 이상이 있으면 됩니다. 따로 설치할 꾸러미는 없습니다.

```
node tools/build.mjs --serve
```

브라우저에서 `http://localhost:8080` 을 엽니다. `index.html` 을 두 번 눌러 바로 여는 방법으로는 돌아가지 않습니다.

## 안드로이드 앱 만들기

리눅스나 맥에 JDK 17 이상, Node.js, curl, unzip 이 있으면 안드로이드 SDK 없이 한 번에 만듭니다. 첫 실행 때 도구를 약 250MB 받습니다.

```
bash tools/build-apk.sh
```

`build/english-soccer-<판>.apk` 가 나옵니다. 휴대폰으로 옮겨 누르면 설치됩니다. 처음에는 "출처를 알 수 없는 앱" 설치를 허용해야 합니다.

- 안드로이드 7 이상이고, 플레이 스토어의 "Android System WebView"나 "Chrome"이 최신이어야 합니다.
- 새로 배포할 때마다 `android/version.properties` 의 `versionCode` 를 1 올립니다.
- 영어를 읽어 주는 소리는 휴대폰의 읽어 주기(TTS) 기능을 씁니다. 소리가 안 나면 휴대폰 설정에서 영어 음성을 내려받습니다.
- 다른 열쇠로 서명한 같은 이름의 앱이 이미 있으면 설치가 거절됩니다. 옛 앱을 지우면 설치되지만 옛 앱의 기록도 지워집니다.

### 서명 열쇠

첫 실행 때 저장소 밖(`/home/user/keys`, 바꾸려면 `KEY_DIR=폴더`)에 `english-soccer.p12` 와 `english-soccer.pass` 가 생깁니다.

- 두 파일을 모두 안전한 곳에 따로 보관합니다. 잃어버리면 이미 깔린 앱을 업데이트할 수 없습니다.
- 저장소에 올리지 않습니다. 열쇠를 가진 사람은 이 앱인 척하는 앱을 만들 수 있습니다.
- 다른 컴퓨터에서 만들 때는 두 파일을 옮긴 뒤 `KEY_DIR` 로 그 폴더를 알려 줍니다.

## 구조

| 파일 | 하는 일 |
| --- | --- |
| `index.html` | 첫 화면과 경기 화면의 틀 |
| `game.js` | 경기 흐름, 문제 내기, 메뉴 |
| `sim.js` | 축구 규칙과 선수 판단(화면과 상관없는 계산) |
| `stage.js`, `arena.js` | 3D 화면, 카메라, 경기장 |
| `people.js`, `players.js`, `motion.js` | 선수 모습과 움직임 |
| `clubs.js` | 구단과 엠블럼 |
| `questions*.js`, `kids.js`, `talk.js`, `dic.js` | 영어 문제, 중계 문장, 낱말 뜻 |
| `music.js` | 음악 |
| `assets/` | 글꼴, 그림, 소리 |
| `vendor/` | three.js |
| `android/` | 안드로이드 앱 틀 |
| `tests/` | 규칙 시험 |
| `tools/` | 만들기와 확인 도구 |

만드는 규칙은 `CONTRACT.md`, 가져다 쓴 자료는 `LICENSES.md` 에 있습니다.

### 도구

| 명령 | 하는 일 |
| --- | --- |
| `node tools/build.mjs` | 실행에 필요한 파일만 `build/web` 으로 모으고 바깥 주소, 빠진 파일, 문법 오류, 60MB 초과를 검사 |
| `python3 tools/build-fonts.py` | 게임에 쓰는 글자만 담은 글꼴을 다시 만듦(`pip install fonttools brotli`). 화면 글을 고친 뒤 `build.mjs` 가 새 글자를 알리면 실행 |
| `bash tools/build-apk.sh` | 서명된 안드로이드 앱 만들기 |
| `node tools/build-check.mjs` | 앱에 들어간 게임이 열리는지 크롬으로 확인(Playwright 필요) |

GitHub 에 올리면 `.github/workflows/test.yml` 이 올릴 때마다 `build.mjs` 와 `tests/` 를 자동으로 돌립니다.

## 백업

- 코드: 고친 뒤 `git add -A`, `git commit -m "고친 내용"`, `git push` 를 하면 GitHub 에 남습니다. 실수로 지워도 `git clone <저장소 주소>` 로 되찾습니다.
- 예전 모습: `git log` 로 고친 기록을 보고 `git checkout <번호> -- <파일>` 로 그 파일만 되돌립니다.
- 서명 열쇠: GitHub 에 없습니다. 위의 두 파일을 따로 보관합니다.
- 게임 기록: 점수와 배지는 각 휴대폰이나 브라우저 안에만 저장됩니다. 앱을 지우거나 브라우저 기록을 지우면 사라집니다.
