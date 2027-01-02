# 가져다 쓴 자료

새 자료를 넣는 사람은 한 줄을 더한다: 무엇, 만든 곳, 사용 허락, 어디에 쓰는지. 확실하지 않은 자료는 쓰지 않는다.

## 게임 안에 들어가는 것
- 영어 중계와 골키퍼 지시, 듣기 수업 0–89.mp3는 이 게임을 위해 OpenAI Sound로 생성한 음성입니다.

| 자료 | 만든 곳 | 사용 허락 | 위치 |
| --- | --- | --- | --- |
| three.js r180 | three.js authors, https://threejs.org | MIT (아래 전문) | `vendor/` |
| 선수 몸, 얼굴, 옷, 머리카락 원본 | MakeHuman 팀, http://www.makehumancommunity.org | CC0 1.0 | `players.js` |
| 달리기, 킥, 점프, 공중제비 동작 | Carnegie Mellon University Motion Capture Database, http://mocap.cs.cmu.edu (NSF EIA-0196217) | 자유 이용 허용(자료 자체의 되팔기만 금지) | `motion.js` |
| Barlow Condensed | The Barlow Project Authors, https://github.com/jpt/barlow | SIL OFL 1.1 | `assets/fonts/barlow-*.woff2` |
| Black Han Sans | The Black Han Sans Project Authors, https://github.com/zesstype/Black-Han-Sans | SIL OFL 1.1 | `assets/fonts/blackhan-400.woff2` |
| IBM Plex Sans KR | IBM Corp., https://github.com/IBM/plex | SIL OFL 1.1 | `assets/fonts/body-*.woff2` |

글꼴은 npm 의 `@fontsource` 꾸러미에서 받아 쓰는 글자만 남기고 파일 안 글꼴 이름을 바꾸었다. 전문은 `assets/fonts/OFL.txt`.

나머지 코드, 경기장, 엠블럼, 음악, 영어 문제는 이 게임을 위해 새로 만들었다. 실제 구단, 선수, 대회의 이름과 로고를 쓰지 않는다.

## 만들 때만 쓰는 것 (앱에 들어가지 않음)

| 도구 | 사용 허락 |
| --- | --- |
| R8/D8 8.9.35 (Google) | BSD 3-Clause |
| apksig 2.3.0 (Google) | Apache 2.0 |
| aapt2 (apktool-lib 3.0.3 에 든 것) | Apache 2.0 |
| Robolectric android-all 15 (안드로이드 API 정의) | Apache 2.0 |
| fontTools | MIT |

## three.js 사용 허락 (MIT)

Copyright © 2010-2025 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

### Android 앱 내장 음성 인식

- [Vosk Android 0.3.75](https://github.com/alphacep/vosk-api) 및 [vosk-model-small-en-us-0.15](https://alphacephei.com/vosk/models) · Alpha Cephei Inc. · Apache-2.0
- [Java Native Access 5.18.1](https://github.com/java-native-access/jna) · Timothy Wall 및 기여자 · Apache-2.0 선택
- 라이선스와 고지문은 tools/apk 및 APK의 assets/licenses에 들어 있다. 실행 중에는 모델을 다운로드하지 않는다.
