# 선수 자료 만들기
게임은 `assets/people/` 만 읽는다. 생김새를 바꿀 때만 다시 굽는다(파이썬 3.13, `pip install bpy pillow scipy numpy`).

1. 작업 폴더를 하나 만들고 이 폴더의 파일을 복사한다. `npm pack ara3d-data` 는 `work/ara3d-data`, `npm pack meshoptimizer` 는 `dl/meshopt` 에 푼다.
2. `python kit2.py m` : 셔츠·반바지 천 시뮬레이션(1분쯤) → kit_m.pkl
3. `python bake1.py` : 선수 24명의 모양 → stage1.pkl. 생김새 숫자는 `chars.py`
4. `python bake2.py lod skins hair kitn shoe detail pack` : 단계별 삼각형, 그림, people.bin, players.js (`pack` 은 항상 마지막)

원본: MakeHuman 기본 몸·얼굴 변형·머리카락·살갗(CC0 1.0). 축구화 무늬, 유니폼, 눈, 스터드, 양말, 장갑은 직접 만든 것.
사진 확인: `PAGE=assets/people/studio.html node tools/look.mjs <폴더> "g=grid(18,'joy')"`
