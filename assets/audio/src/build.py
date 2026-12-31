"""소리 굽기: FSD=<CC0 원본 wav 폴더> python build.py   (결과: ../*.mp3, ../sprite.js)
원본 목록과 받는 곳은 ../CREDITS.md 에 있다."""
import sys, os, json, subprocess, tempfile
sys.dont_write_bytecode = True
from dsp import *; import sfx, crowd, music
from scipy.io import wavfile
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
# 화면에서 함께 울릴 때의 크기 기준(dB): 휴대폰 스피커가 내는 300Hz 위쪽만, 가장 큰 0.12초의 K 가중 크기
MIX = dict(kick=-14, passs=-19, kickHard=-11.5, step=-29.5, bounce=-24, post=-14, net=-17, whistle=-21, whistle2=-21, whistleLong=-21, tackle=-17, slide=-22, swish=-24, catch=-17, right=-18, wrong=-24, ui=-26, tick=-25,
           var=-18, charge=-16, badge=-19, combo1=-18, combo2=-17, combo3=-16, confetti=-18, power=-12, legend=-11, cheer=-13, ooh=-18, clap=-23, save=-17.5)
def loud(x):
    x = np.atleast_2d(x); y = peq(hp(x, 300, 4), 3500, 4, .7); n = int(.12 * R); e = np.stack([np.convolve(c ** 2, np.ones(n) / n, 'full') for c in y]).mean(0); return 10 * np.log10(e.max() + 1e-12)
def enc(name, x, kb):
    x = np.atleast_2d(x)
    with tempfile.NamedTemporaryFile(suffix='.wav') as f:
        wavfile.write(f.name, R, (np.clip(x.T, -1, 1) * 32767).astype(np.int16))
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f.name, '-map_metadata', '-1', '-fflags', '+bitexact', '-c:a', 'libmp3lame', '-b:a', f'{kb}k', f'{OUT}/{name}.mp3'], check=True)
def sprite(name, M, kb):
    man = {}; at = .1; parts = []
    for k, v in M.items():
        man[k] = {'f': name, 'v': []}
        for x in v:
            g = db(MIX['passs' if k == 'pass' else k] - loud(x)); man[k]['v'].append([round(at, 4), round(x.shape[-1] / R, 4), round(float(g), 3)]); parts.append((at, x)); at += x.shape[-1] / R + .12
    y = np.zeros((parts[0][1].ndim, int((at + .1) * R)))
    for a, x in parts: add(y, x, a, .84)
    enc(name, y if parts[0][1].ndim == 2 else y[0], kb); return man
def loop(name, x, kb):
    p = int(.3 * R); enc(name, np.concatenate([x[:, -p:], x, x[:, :p]], 1), kb); return round(x.shape[1] / R, 6)
if __name__ == '__main__':
    a, b = sfx.build(); L, c = crowd.build(); man = {**sprite('sfx', a, 80), **sprite('big', {**b, **c}, 128)}
    loops = {}
    for k, x in L.items(): x = x * db(-20 - loud(x)); x = x * min(1, .89 / abs(x).max()); loops[k] = loop('crowd-' + k, x, 96)
    songs = {k: loop('music-' + k, getattr(music, k)(), 128) for k in ('menu', 'match', 'final')}
    for k in ('goal', 'win', 'end'): enc('music-' + k, music.jingle(k), 128)
    j = lambda o: json.dumps(o, separators=(',', ':'))
    with open(f'{OUT}/sprite.js', 'w') as f:
        f.write('// src/build.py 가 만든 파일. 손으로 고치지 않는다. [시작초, 길이, 크기 보정]\nexport const SPRITE = {\n' + ''.join(f'  {k}: {j(v)},\n' for k, v in man.items()) + '};\n')
        f.write(f'// 반복음 길이(초). 파일 앞뒤에 0.3초씩 여유를 붙여 이음매가 없다\nexport const LOOPS = {j(loops)};\nexport const SONGS = {j(songs)};\n')
