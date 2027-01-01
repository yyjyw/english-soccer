// 소리 연결: sound.js(createSound)가 있으면 그것을 부르고, 없으면 조용히 넘어간다. 음악은 sound.js 가 맡고, 없을 때만 예전 music.js 를 쓴다
import { createMusic } from './music.js';
let snd = null;
try {
  snd = (await import('./sound.js')).createSound();
} catch (e) {
  console.warn('sound.js 없음', e?.message);
}
let ac = null;
const old = snd
  ? null
  : createMusic(() => {
      ac ??= new (self.AudioContext || self.webkitAudioContext)();
      ac.resume();
      return ac;
    });
const S = (f) => {
  try {
    return f();
  } catch (e) {
    console.warn('소리', e?.message);
  }
};
let fxOn = true,
  musOn = true,
  tune = null,
  ready = false;
export const play = (name, o) => fxOn && snd && S(() => snd.play(name, o));
export const sound = {
  has: !!snd,
  unlock() {
    S(() => snd?.unlock());
    ready = true;
    if (tune) this.music(tune);
  },
  set(k, on) {
    if (k === 'music') {
      musOn = on;
      old ? old.set(on) : S(() => snd.set('music', on));
    } else {
      fxOn = on;
      S(() => snd?.set('sfx', on));
      S(() => snd?.set('crowd', on));
    }
  },
  crowd: (v) => S(() => snd?.crowd(fxOn ? v : 0)),
  music(n) {
    tune = n;
    if (!ready || !musOn) return;
    old ? n && old.play(n) : S(() => snd.music(n));
  },
  speech: (on) => (old ? old.calm(on) : S(() => snd.speech(on))),
  duck: (on) => (old ? old.calm(on) : S(() => snd.duck(on))),
  fast: (v) => (old ? old.fast(v) : S(() => snd.fast?.(v))),
  hush(on) {
    if (old) return old.hush(on);
    S(() => (on ? snd.ctx?.suspend?.() : ready && snd.ctx?.resume?.()));
  },
};
// 게임 안에서 부르는 짧은 이름
export const SFX = {
  kick: (p = 1, x) => play(p < 0.8 ? 'kickHard' : 'kick', { x, rate: p < 0.8 ? 1 : 1 + (p - 1) * 0.3 }),
  pass: (x) => play('pass', { x }),
  power: (x) => play('power', { x }),
  legend: (x) => play('legend', { x }),
  charge: (n = 1) => play('charge', { rate: 0.85 + n * 0.15 }),
  whistle: (n = 1) => play(n > 1 ? 'whistleLong' : 'whistle'),
  roar: () => play('cheer'),
  ooh: () => play('ooh'),
  net: (x) => play('net', { x }),
  save: (x) => play('save', { x }),
  post: (x) => play('post', { x }),
  bounce: (v, x) => play('bounce', { vol: v, x }),
  tackle: (x) => play('tackle', { x }),
  slide: (x) => play('slide', { x }),
  swish: (x) => play('slide', { x, vol: 0.5, rate: 1.5 }),
  boost: (x) => play('power', { x, vol: 0.7 }),
  ok: () => play('right'),
  no: () => play('wrong'),
  tick: () => play('tick'),
  tap: () => play('ui'),
  badge: () => play('right', { rate: 1.25 }),
  clap: () => play('cheer', { vol: 0.35 }),
  var: () => play('var'),
};
