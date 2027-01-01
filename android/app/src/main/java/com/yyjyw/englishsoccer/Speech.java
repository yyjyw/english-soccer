package kr.starlight.english.eleven;

import android.content.Context;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.Voice;
import java.util.Set;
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
    private boolean failed;
    private String language;
    // 안드로이드 음성 이름은 엔진마다 다르다. 기기에 설치된 미국 영어와 발음 품질을 먼저 본다.
    private boolean selectVoice(Locale want) {
        if (want.toLanguageTag().equals(language)) return true;
        language = null;
        Set<Voice> voices = tts.getVoices();
        Voice best = null;
        int score = Integer.MIN_VALUE;
        if (voices != null) for (Voice v : voices) {
            if (v == null || v.isNetworkConnectionRequired() || !v.getLocale().getLanguage().equals(want.getLanguage())) continue;
            if (v.getFeatures() != null && v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) continue;
            String name = v.getName().toLowerCase(Locale.US);
            int rank = v.getQuality() - v.getLatency() / 8;
            if (v.getLocale().getCountry().equals(want.getCountry())) rank += 1500;
            if (name.matches(".*\\b(male|man|david|james|daniel|guy)\\b.*")) rank += 250;
            if (rank > score) { best = v; score = rank; }
        }
        if (best != null && tts.setVoice(best) == TextToSpeech.SUCCESS) {
            language = want.toLanguageTag();
            return true;
        }
        // 일부 삼성 엔진은 목록을 비워 둔다. 시스템 기본 목소리도 오프라인인지 확인한다.
        if (tts.setLanguage(want) < TextToSpeech.LANG_AVAILABLE) return false;
        Voice current = tts.getVoice();
        if (current != null && current.isNetworkConnectionRequired()) return false;
        language = want.toLanguageTag();
        return true;
    }

    Speech(Context c) {
        tts = new TextToSpeech(c.getApplicationContext(), status -> main.post(() -> init(status)));
    }

    private void init(int status) {
        if (tts == null) return;
        if (status != TextToSpeech.SUCCESS) {
            failed = true;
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
        String u = String.valueOf(id);
        try {
            if (!selectVoice(want)) { tell("error", u); return; }
            tts.setPitch(0.89f);
            tts.setSpeechRate(rate);
            if (tts.speak(text, TextToSpeech.QUEUE_FLUSH, new Bundle(), u) != TextToSpeech.SUCCESS) {
                language = null;
                tell("error", u);
            }
        } catch (RuntimeException e) {
            language = null;
            tell("error", u);
        }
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
            if (failed) tell("error", String.valueOf(id));
            else if (ready) say(t, l, r);
            else waiting = new String[] {t, l, String.valueOf(r)};
        });
    }

    @JavascriptInterface
    public void stop() {
        if (Looper.myLooper() == Looper.getMainLooper()) stopOnMain();
        else main.post(this::stopOnMain);
    }

    private void stopOnMain() {
        id++;
        waiting = null;
        if (tts != null && ready) tts.stop();
    }

    void shutdown() {
        if (tts != null) tts.shutdown();
        tts = null;
        ready = false;
    }
}
