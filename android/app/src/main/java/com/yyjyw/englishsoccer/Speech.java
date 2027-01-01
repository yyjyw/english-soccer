package kr.starlight.english.eleven;

import android.content.Context;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import java.util.Locale;

/**
 * 웹의 speechSynthesis 는 WebView 에 없다. 대신 window.AndroidTTS 로 휴대폰의 읽어 주기를 쓴다.
 * 자바스크립트: AndroidTTS.speak(text, lang, rate), AndroidTTS.stop(), AndroidTTS.ready()
 * 시작과 끝은 window 의 'androidtts' 이벤트로 알린다. detail = 'start' | 'end' | 'error'
 */
final class Speech {
    private final Handler main = new Handler(Looper.getMainLooper());
    private TextToSpeech tts;
    private WebView web;
    private volatile boolean ready;
    private String[] waiting; // 준비되기 전에 온 마지막 말
    private int id;

    Speech(Context c) {
        tts = new TextToSpeech(c.getApplicationContext(), status -> main.post(() -> init(status)));
    }

    private void init(int status) {
        if (tts == null) return;
        if (status != TextToSpeech.SUCCESS) {
            if (waiting != null) tell("error", String.valueOf(id));
            waiting = null;
            return;
        }
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override
            public void onStart(String u) {
                tell("start", u);
            }

            @Override
            public void onDone(String u) {
                tell("end", u);
            }

            @Override
            @SuppressWarnings("deprecation")
            public void onError(String u) {
                tell("error", u);
            }

            @Override
            public void onStop(String u, boolean interrupted) {
                tell("end", u);
            }
        });
        ready = true;
        if (waiting != null) say(waiting[0], waiting[1], Float.parseFloat(waiting[2]));
        waiting = null;
    }

    void attach(WebView w) {
        web = w;
    }

    /** 새 말을 시작해 끊긴 옛말의 '끝'은 알리지 않는다. */
    private void tell(String what, String u) {
        main.post(() -> {
            if (web == null || !String.valueOf(id).equals(u)) return;
            web.evaluateJavascript("window.dispatchEvent(new CustomEvent('androidtts',{detail:'" + what + "'}))", null);
        });
    }

    private void say(String text, String lang, float rate) {
        Locale want = Locale.forLanguageTag(lang);
        int ok = tts.setLanguage(want);
        if (ok < TextToSpeech.LANG_AVAILABLE) ok = tts.setLanguage(new Locale(want.getLanguage()));
        String u = String.valueOf(id);
        if (ok < TextToSpeech.LANG_AVAILABLE) {
            tell("error", u); // 휴대폰에 그 언어 목소리가 없다
            return;
        }
        tts.setPitch(0.86f);
        tts.setSpeechRate(rate);
        if (tts.speak(text, TextToSpeech.QUEUE_FLUSH, new Bundle(), u) != TextToSpeech.SUCCESS) tell("error", u);
    }

    @JavascriptInterface
    public boolean ready() {
        return ready;
    }

    @JavascriptInterface
    public void speak(String text, String lang, float rate) {
        if (text == null || text.trim().isEmpty()) return;
        final String t = text.length() > 3000 ? text.substring(0, 3000) : text;
        final String l = lang == null || lang.isEmpty() ? "en-US" : lang;
        final float r = rate > 0 ? Math.max(0.3f, Math.min(2f, rate)) : 1f;
        main.post(() -> {
            if (tts == null) return;
            id++;
            if (ready) say(t, l, r);
            else waiting = new String[] {t, l, String.valueOf(r)};
        });
    }

    @JavascriptInterface
    public void stop() {
        main.post(() -> {
            waiting = null;
            if (tts != null && ready) tts.stop();
        });
    }

    void shutdown() {
        if (tts != null) tts.shutdown();
        tts = null;
        ready = false;
    }
}
