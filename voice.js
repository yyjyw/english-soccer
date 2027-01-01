import { englishAt, STAGES } from './career.js';
// 녹음과 기기 읽어 주기를 한 번에 한 문장만 재생한다.
// 낱말 경계를 보존해 "a goal"과 "ago Al" 같은 다른 문장을 같은 녹음으로 읽지 않는다.
const phrases = [
  "And we're off!", 'What a goal!', 'Great save!', 'Nice pass!', 'Take the shot!',
  'Top left!', 'Top middle!', 'Top right!', 'Bottom left!', 'Bottom middle!', 'Bottom right!', 'Well played!',
  'Lightning fast!', 'Correct!', 'Great job!', 'You got it!', 'Perfect!', 'What a header!',
  'Power shot!', 'Legend shot!', 'What a tackle!', 'Corner kick!', 'Free kick!', 'Half time!',
  'The second half begins!', 'Starlight wins!', 'Goal!', 'What a finish!', 'Keep going!', 'The crowd goes wild!',
];
phrases.push(...Array.from({length:STAGES},(_,i)=>englishAt(i+1).talk.map(pair=>pair[0])).flat());
const normalize = (s) => s.toLowerCase().replace(/[’']/g, '').replace(/[.!?,:;]+/g, ' ').trim().replace(/\s+/g, ' ');
const recordings = new Map(phrases.map((s, i) => [normalize(s), './assets/audio/' + i + '.mp3']));
let active = null;

export function stopVoice() {
  const previous = active;
  if (!previous) return;
  previous.end();
  previous.audio?.pause();
  window.speechSynthesis?.cancel();
}

export function narrate(text, rate = 1, duck = () => {}) {
  stopVoice();
  if (!text?.trim()) return;
  const source = recordings.get(normalize(text));
  const turn = active = {
    end() {
      if (active !== turn) return;
      active = null;
      clearTimeout(turn.timer);
      duck(false);
    },
  };
  const pace = Math.max(0.65, Math.min(1.1, Number(rate) || 1));
  duck(true);
  // 끝 알림이 누락된 오래된 엔진에서만 동작할 안전장치.
  turn.timer = setTimeout(turn.end, Math.max(5000, 2000 + text.length * 135 / pace));
  const synth = () => {
    if (active !== turn || turn.attempted) return;
    turn.attempted = true;
    const reveal = () => {
      if (active !== turn) return;
      // 휴대폰에 영어 음성이 없을 때에도 글을 보고 듣기 문제를 풀 수 있다.
      const caption = document.getElementById('qs') || document.getElementById('kcall');
      if (caption) caption.hidden = false;
      const phrase = document.getElementById('phrase');
      if (phrase) phrase.textContent = text;
      turn.end();
    };
    const engine = window.speechSynthesis;
    if (!engine) return reveal();
    try {
      const line = new SpeechSynthesisUtterance(text);
      line.lang = 'en-US';
      const voices = (engine.getVoices?.() || []).filter(v => v.localService && /^en[-_]US/i.test(v.lang));
      const preferred = voices.find(v => /\b(David|Alex|Aaron|Daniel|Guy|James|Male)\b/i.test(v.name)) || voices[0];
      if (preferred) line.voice = preferred;
      line.rate = pace;
      line.pitch = 0.89;
      line.onend = turn.end;
      line.onerror = reveal;
      engine.speak(line);
    } catch {
      reveal();
    }
  };
  if (!source) return synth();
  try {
    const clip = turn.audio = new Audio(source);
    clip.onended = turn.end;
    clip.onerror = synth;
    clip.playbackRate = pace;
    clip.preservesPitch = true;
    clip.play().catch(synth);
  } catch {
    synth();
  }
}
