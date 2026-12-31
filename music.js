// 배경음악: 이 게임을 위해 지은 곡(assets/audio/src/music.py)을 틀고 부드럽게 넘긴다.
import { SONGS } from './assets/audio/sprite.js';
const PAD = 0.3; /* 파일 앞뒤 여유. 어느 자리에서 시작해도 정확히 한 바퀴 길이로 돌면 이어진다 */
const JINGLE = { goal: 1, win: 1, end: 1 };
export const loadAudio = async (url, rate = 44100, ch = 2) => {
  const r = await fetch(url);
  if (!r.ok) throw Error(url);
  const O = self.OfflineAudioContext || self.webkitOfflineAudioContext;
  return new O(ch, 1, rate).decodeAudioData(await r.arrayBuffer());
};
/* play('menu'|'match'|'final'|null), jingle('goal'|'win'|'end'), 문제를 읽을 때는 calm(true)로 작고 멀게 */
export function createMusic(getCtx, { out = null, base = new URL('./assets/audio/', import.meta.url).href } = {}) {
  const cache = {};
  let cur = null,
    want = null,
    on = true,
    soft = false,
    hushed = false,
    rate = 1,
    until = 0;
  const vol = { menu: 0.42, match: 0.38, final: 0.42 };
  const lv = (k = cur?.k) => (hushed ? 0 : (vol[k] ?? 0.3) * (soft ? 0.4 : 1)),
    cut = () => (soft ? 900 : 18000);
  /* 음악은 32kHz 로 풀어 메모리를 줄인다 */
  const get = (k) => (cache[k] ??= loadAudio(`${base}music-${k}.mp3`, 32000).catch((e) => ((cache[k] = null), Promise.reject(e))));
  const stop = (t = 0.3) => {
    if (!cur) return;
    const { g, s, k } = cur,
      n = g.context.currentTime;
    g.gain.setTargetAtTime(0, n, t);
    s.stop(n + t * 6);
    cur = null;
    for (const o of Object.keys(cache)) if (o !== k && o !== want && SONGS[o]) delete cache[o]; /* 안 쓰는 곡은 메모리에서 내린다 */
  };
  async function play(k) {
    if (k && JINGLE[k]) return jingle(k);
    want = k;
    if (cur?.k === k) return;
    if (!k || !on) return stop();
    try {
      const b = await get(k),
        c = getCtx();
      if (want !== k || !on || cur?.k === k) return;
      const had = !!cur;
      stop();
      const s = c.createBufferSource(),
        f = c.createBiquadFilter(),
        g = c.createGain();
      s.buffer = b;
      s.loop = true;
      s.loopStart = PAD;
      s.loopEnd = PAD + SONGS[k];
      s.playbackRate.value = rate;
      f.type = 'lowpass';
      f.frequency.value = cut();
      g.gain.value = 0;
      s.connect(f)
        .connect(g)
        .connect(out?.() || c.destination);
      s.start(c.currentTime, PAD);
      g.gain.setTargetAtTime(lv(k), c.currentTime, had ? 0.4 : 0.15);
      cur = { k, s, f, g };
    } catch {}
  }
  /* 짧은 축하 가락: 뒤에 깔린 곡은 잠깐 물러난다 */
  async function jingle(k) {
    if (!on) return;
    try {
      const b = await get(k),
        c = getCtx(),
        t = c.currentTime;
      if (t < until) return;
      until = t + b.duration * 0.8;
      const s = c.createBufferSource(),
        g = c.createGain();
      s.buffer = b;
      g.gain.value = 0.42;
      s.connect(g).connect(out?.() || c.destination);
      s.start(t);
      if (cur) {
        const p = cur.g.gain;
        p.cancelScheduledValues(t);
        p.setTargetAtTime(0, t, 0.06);
        p.setTargetAtTime(lv(), t + b.duration - 1.6, 0.6);
      }
    } catch {}
  }
  const settle = (t = 0.2) => {
    if (!cur) return;
    const n = cur.g.context.currentTime;
    cur.g.gain.cancelScheduledValues(n);
    cur.g.gain.setTargetAtTime(lv(), n, t);
    cur.f.frequency.setTargetAtTime(cut(), n, t);
  };
  return {
    play,
    jingle,
    preload: (...k) => Promise.allSettled(k.map(get)),
    set(v) {
      on = v;
      if (!v) stop(0.1);
      else if (want) play(want);
    },
    calm(v) {
      if (soft === !!v) return;
      soft = !!v;
      settle();
    },
    get now() {
      return cur?.k || null;
    },
    fast(v) {
      rate = v;
      if (cur) cur.s.playbackRate.setTargetAtTime(v, cur.g.context.currentTime, 0.4);
    },
    hush(v) {
      if (hushed === !!v) return;
      hushed = !!v;
      settle(0.1);
    },
  };
}
