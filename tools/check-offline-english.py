"""Check the bundled game audio and synthetic voices against a local English model.

Requires Python vosk, Node and FFmpeg with flite. No microphone or network used.
python3 tools/check-offline-english.py /path/to/vosk-model-small-en-us-0.15
"""
import argparse
import json
from pathlib import Path
from subprocess import check_output
from zipfile import ZipFile

from vosk import KaldiRecognizer, Model, SetLogLevel

ROOT = Path(__file__).resolve().parents[1]
RATE = 16000
PROMPT = 'Jake is going to the garden.'


def game(js, data=None):
    return json.loads(check_output(['node', '--input-type=module', '-e', js],
                                   cwd=ROOT, input=json.dumps(data).encode()))


def pcm(*inputs):
    return check_output(['ffmpeg', '-loglevel', 'error', '-nostdin', '-threads', '1',
                         *inputs, '-ar', str(RATE), '-ac', '1', '-f', 's16le', 'pipe:1'],
                        cwd=ROOT)


def decode(model, audio):
    rec = KaldiRecognizer(model, RATE)
    output = []
    for i in range(0, len(audio), 3200):
        if rec.AcceptWaveform(audio[i:i+3200]):
            output.append(json.loads(rec.Result())['text'])
    output.append(json.loads(rec.FinalResult())['text'])
    return ' '.join(s for s in output if s)


def scores(pairs):
    return game("""
      import {speechPower} from './speech.js';
      import {readFileSync} from 'node:fs';
      console.log(JSON.stringify(JSON.parse(readFileSync(0,'utf8')).map(
        ([target, heard]) => speechPower(target,heard))));
    """, pairs)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('model', type=Path)
    parser.add_argument('--verbose', action='store_true')
    parser.add_argument('--quick', action='store_true', help='sample one clip per five stages')
    parser.add_argument('--apk', type=Path, help='also verify model and test audio bytes in this APK')
    args = parser.parse_args()
    if not (args.model / 'am/final.mdl').is_file():
        parser.error('Expected an extracted Vosk model directory')
    if args.apk:
        with ZipFile(args.apk) as apk:
            native = [name for name in apk.namelist() if name.endswith('/libvosk.so')]
            if len(native) != 1 or native[0].replace('libvosk.so', 'libjnidispatch.so') not in apk.namelist():
                raise SystemExit('Missing Vosk or JNA for the selected ABI')
            dex = apk.read('classes.dex')
            for name in (b'OfflineMic$Onset', b'OfflineModel', b'org/vosk/Recognizer', b'com/sun/jna/Native'):
                if name not in dex:
                    raise SystemExit(f'Missing speech class {name}')
            if b'android/speech/SpeechRecognizer' in dex:
                raise SystemExit('Unexpected system recognizer dependency')
            for subdir in ('am', 'conf', 'graph', 'ivector'):
                for path in (args.model / subdir).rglob('*'):
                    if not path.is_file():
                        continue
                    name = 'assets/english-model/' + path.relative_to(args.model).as_posix()
                    if apk.read(name) != path.read_bytes():
                        raise SystemExit(f'Model mismatch for {name}')
            for index in range(30, 90):
                name = f'assets/audio/{index}.mp3'
                if apk.read('assets/web/' + name) != (ROOT / name).read_bytes():
                    raise SystemExit(f'Audio mismatch for {name}')
        print('APK matches the local model and game clips')
    SetLogLevel(-1)
    model = Model(str(args.model))
    if decode(model, bytes(RATE*2*3)):
        raise SystemExit('Silence generated text')
    print('Silence rejected')
    synthetic = []
    for voice in ['slt', 'awb', 'rms', 'kal', 'kal16']:
        audio = pcm('-f', 'lavfi', '-i', f"flite=text='{PROMPT}':voice={voice}")
        synthetic.append([PROMPT, decode(model, audio)])
        print('Synthetic', voice, synthetic[-1][1])
    prompts = game("""
      import {englishAt,STAGES} from './career.js';
      console.log(JSON.stringify(Array.from({length:STAGES},
        (_,i)=>englishAt(i+1).talk.map(pair=>pair[0])).flat()));
    """)
    recordings = []
    for index, prompt in enumerate(prompts, start=30):
        if args.quick and index % 15:
            continue
        heard = decode(model, pcm('-i', f'assets/audio/{index}.mp3'))
        recordings.append([prompt, heard])
        if args.verbose:
            print(index, prompt, '=>', heard)
    for label, pairs in [('Synthetic', synthetic), ('Game', recordings)]:
        powers = scores(pairs)
        print(label, 'total', len(powers), 'exact', powers.count(2),
              'partial', powers.count(1), 'miss', powers.count(0))
        if powers.count(2) < len(powers) / 2:
            raise SystemExit('Fewer than half the reference clips matched exactly for ' + label)


if __name__ == '__main__':
    main()
