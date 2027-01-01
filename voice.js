// 자주 듣는 중계와 골키퍼 지시는 기기 음성 엔진이 없어도 들린다.
const phrases = ["And we're off!",'What a goal!','Great save!','Nice pass!','Take the shot!',
  'Top left!','Top middle!','Top right!','Bottom left!','Bottom middle!','Bottom right!','Well played!'];
const files = Array.from({length:12}, (_,i) => './assets/audio/' + i + '.mp3');
const normalize = s => s.toLowerCase().replace(/[^a-z]/g,'');
const ids = phrases.map(normalize);
let playing, timeout, token = 0;
export function stopVoice() {
  token++;
  clearTimeout(timeout);
  playing?.pause();
  playing = null;
  window.speechSynthesis?.cancel();
  window.EnglishCoach?.stop();
}
export function narrate(text, rate, duck) {
  stopVoice();
  const id = ids.indexOf(normalize(text)), turn = token;
  const end = () => { if (token === turn) duck(false); };
  duck(true);
  timeout = setTimeout(end, Math.max(3000, text.length*100));
  const synth = () => {
    if (turn !== token) return;
    if (window.EnglishCoach?.read(text,rate)) return;
    if (!window.speechSynthesis) return end();
    const line = new SpeechSynthesisUtterance(text);
    line.lang = 'en-US';
    const voices = (speechSynthesis.getVoices?.()||[]).filter(v => /^en[-_]US/i.test(v.lang) && v.localService);
    line.voice = voices.find(v=>/David|Alex|Aaron|Daniel|Guy|James/i.test(v.name)) || voices[0] || null;
    line.rate = rate;
    line.pitch = 0.84;
    line.onend = line.onerror = end;
    speechSynthesis.speak(line);
  };
  if (id < 0) return synth();
  playing = new Audio(files[id]);
  playing.onended = end;
  playing.play().catch(synth);
}
