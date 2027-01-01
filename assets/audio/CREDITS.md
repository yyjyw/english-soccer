# 소리 출처

음악, 목소리 응원, 공·휘슬·골망·단추 소리는 `src/*.py` 로 직접 만들었다. 아래 녹음은 모두 CC0 1.0(공개 이용)이며 잘게 자르고 겹쳐서 썼다.
FSD50K 묶음(허깅페이스 `Fhrozen/FSD50k`)의 `clips/` 에서 받았고, 파일별 라이선스는 그 묶음의 `metadata/*_clips_info_FSD50K.json` 에서 확인했다.

| Freesound 번호 | 제목 | 올린 이 | 라이선스 | 쓴 곳 |
|---|---|---|---|---|
| 360702 | Large_crowd_far_away_stereo.wav | eguobyte | CC0 1.0 | 관중 |
| 399070 | Crowd Waiting Menin Gate 2016.wav | Stitlown | CC0 1.0 | 관중 |
| 130568 | RoaringCrowd.wav | benfree | CC0 1.0 | 관중 |
| 340928 | Generic Crowd Noise | SoundsAreGr8 | CC0 1.0 | 관중 |
| 397434 | Crowd Cheer | FoolBoyMedia | CC0 1.0 | 관중 |
| 113698 | goalloop.wav | huubjeroen | CC0 1.0 | 관중 |
| 361551 | applause002.mp3 | tec studios | CC0 1.0 | 관중 |
| 196091 | Applause, enthusiastic, short | peridactyloptrix | CC0 1.0 | 관중 |
| 432327 | Medium Crowd Clapping 4 | jentlemen | CC0 1.0 | 관중 |
| 432328 | Medium Crowd Clapping 3 | jentlemen | CC0 1.0 | 관중 |
| 432329 | Medium Crowd Clapping 2 | jentlemen | CC0 1.0 | 관중 |
| 432330 | Medium Crowd Clapping 1 | jentlemen | CC0 1.0 | 관중 |
| 432332 | Medium Crowd Clapping 7 | jentlemen | CC0 1.0 | 관중 |
| 432333 | Medium Crowd Clapping 6 | jentlemen | CC0 1.0 | 관중 |
| 432334 | Medium Crowd Clapping 5 | jentlemen | CC0 1.0 | 관중 |
| 333412 | Gasp 1 with surprise.wav | jayfrosting | CC0 1.0 | 관중 |
| 346692 | Body fall_04.wav | Adam_N | CC0 1.0 | 태클 |
| 346694 | Body fall_02.wav | Adam_N | CC0 1.0 | 태클 |
| 346695 | Body fall_01.wav | Adam_N | CC0 1.0 | 태클 |
| 369086 | VSH-42-knuckle-thump-metal pipe-med.wav | newagesoup | CC0 1.0 | 골대 |
| 369094 | VSH-24-knuckle-thump-metal pipe-long.wav | newagesoup | CC0 1.0 | 골대 |
| 369099 | VSH-25-knuckle-thump-metal pipe-short.wav | newagesoup | CC0 1.0 | 골대 |
| 395562 | Jogging in a forest.MP3 | SoundsForHim | CC0 1.0 | 발소리 |
| 395564 | Running in forest/grass.MP3 | SoundsForHim | CC0 1.0 | 발소리 |
| 48248 | footstepswetgrass.WAV | stomachache | CC0 1.0 | 발소리 |

다시 굽기: 위 번호의 wav 를 한 폴더에 모으고 `FSD=<폴더> python src/build.py` (numpy, scipy, ffmpeg 필요, 2분쯤).

영어 중계와 골키퍼 지시 0–29.mp3는 이 게임을 위해 OpenAI Sound로 생성한 영어 음성이다. 기존 12개와 같은 중계 음성으로 18개를 추가했고, 문장별로 앞뒤 여백과 음량을 조절했다. 음성 목록은 voice.js에 있다.

경기 영어 30–89.mp3는 OpenAI Sound로 만든 미국 영어 학습 음성이며 각 단계의 표현 세 개를 순서대로 담았다. 대본은 career.js의 EN에 있다.
