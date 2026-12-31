/* 안드로이드 앱에서만 쓰는 이음매. tools/build.mjs --android 가 index.html 맨 앞에 넣는다.
   웹용 코드가 그대로 돌아가도록 WebView 에 없는 speechSynthesis 를 AndroidTTS 로 채운다. */
(() => {
  const T = window.AndroidTTS;
  if (T && !window.speechSynthesis) {
    let now = null;
    const fire = (u, type) => {
      const e = new Event(type);
      e.utterance = u;
      u['on' + type]?.(e);
      u.dispatchEvent(e);
    };
    class Utterance extends EventTarget {
      constructor(text = '') {
        super();
        this.text = String(text);
        this.lang = 'en-US';
        this.rate = this.pitch = this.volume = 1;
        this.voice = null;
      }
    }
    const S = new EventTarget();
    Object.assign(S, {
      pending: false,
      speak(u) {
        const old = now;
        now = u;
        if (old) fire(old, 'end');
        T.speak(u.text, u.lang || 'en-US', +u.rate || 1);
      },
      cancel() {
        const old = now;
        now = null;
        T.stop();
        if (old) fire(old, 'end');
      },
      pause() {},
      resume() {},
      getVoices: () => [{ name: 'Android', lang: 'en-US', default: true, localService: true, voiceURI: 'android' }],
    });
    Object.defineProperty(S, 'speaking', { get: () => !!now });
    addEventListener('androidtts', (e) => {
      const u = now;
      if (!u) return;
      if (e.detail === 'start') return fire(u, 'start');
      now = null;
      fire(u, e.detail === 'error' ? 'error' : 'end');
    });
    Object.defineProperty(window, 'speechSynthesis', { value: S, configurable: true });
    window.SpeechSynthesisUtterance = Utterance;
  }

  /* 앱이 뒤로 가면 소리를 멈추고, 돌아오면 멈춘 것만 다시 켠다 */
  const live = new Set(),
    AC = window.AudioContext;
  if (AC) {
    window.AudioContext = class extends AC {
      constructor(...a) {
        super(...a);
        live.add(this);
      }
      close() {
        live.delete(this);
        return super.close();
      }
    };
    let slept = [];
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        slept = [...live].filter((c) => c.state === 'running');
        for (const c of slept) c.suspend().catch(() => {});
      } else {
        for (const c of slept) c.resume().catch(() => {});
        slept = [];
      }
    });
  }

  /* 오래된 WebView 는 게임을 못 연다. 빈 화면 대신 까닭을 알려 준다 */
  if (!window.HTMLScriptElement?.supports?.('importmap') || !window.WebGL2RenderingContext)
    addEventListener('DOMContentLoaded', () => {
      const d = document.createElement('div');
      d.style.cssText =
        'position:fixed;inset:0;z-index:9999;display:grid;place-content:center;gap:8px;padding:24px;text-align:center;background:#070b16;color:#fff;font:18px/1.6 sans-serif';
      d.innerHTML =
        '<b>이 기기에서는 게임을 열 수 없습니다</b><span>플레이 스토어에서 "Android System WebView"와 "Chrome"을 업데이트한 뒤 다시 열어 주세요</span>';
      document.body.append(d);
    });
})();
