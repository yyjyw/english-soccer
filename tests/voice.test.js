import { englishAt } from '../career.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { narrate, stopVoice } from '../voice.js';

test('중계 30개, 경기 영어 60개와 기기 읽어 주기 전환, 취소와 오류 처리', async () => {
  let clip, line, caption = { hidden: true };
  const levels = [];
  const mix = on => levels.push(on);
  globalThis.window = {
    speechSynthesis: {
      getVoices: () => [
        { name:'David', lang:'en-US', localService:false },
        { name:'James', lang:'en-US', localService:true },
      ],
      cancel() {},
      speak(u) { line = u; },
    },
  };
  globalThis.document = {getElementById: () => caption};
  globalThis.Audio = class {
    constructor(file) { clip = this; this.file = file; }
    play() { return Promise.resolve(); }
    pause() { this.stopped = true; }
  };
  globalThis.SpeechSynthesisUtterance = class {
    constructor(text) { this.text = text; }
  };
  for (let i=0; i<90; i++) assert.ok(statSync(new URL('../assets/audio/' + i + '.mp3',import.meta.url)).size > 1024);
  narrate('And we’re off!',1,mix);
  assert.ok(clip.file.endsWith('/0.mp3'));
  const first = clip;
  narrate('Lightning fast!',1,mix);
  assert.ok(clip.file.endsWith('/12.mp3'));
  assert.ok(first.stopped);
  first.onended();
  assert.equal(levels.at(-1),true);
  clip.onerror();
  assert.equal(line.text,'Lightning fast!');
  assert.equal(line.voice.name,'James');
  assert.ok(line.pitch < 1);
  line.onend();
  assert.equal(levels.at(-1),false);
  narrate('Goal 2!',.85,mix);
  assert.equal(line.text,'Goal 2!');
  assert.equal(line.rate,.85);
  line.onerror();
  assert.equal(caption.hidden,false);
  narrate('The crowd goes wild!',1,mix);
  assert.ok(clip.file.endsWith('/29.mp3'));
  stopVoice();
  assert.ok(clip.stopped);
  for(let n=1;n<=20;n++)for(const [index,[text]] of englishAt(n).talk.entries()){
    narrate(text,.68,mix);
    assert.ok(clip.file.endsWith('/'+(30+3*(n-1)+index)+'.mp3'),text);
    assert.equal(clip.playbackRate,.68);
    clip.onended();
  }
  assert.equal(levels.at(-1),false);
});
