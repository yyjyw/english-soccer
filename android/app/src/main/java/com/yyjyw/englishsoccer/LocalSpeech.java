package kr.starlight.english.eleven;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import java.util.ArrayList;
import org.json.JSONObject;

/**
 * 한 번 누르면 영어 한 문장만 듣는다. 기기 안에서 처리하는 API가 없으면 말하기를 건너뛴다.
 * 웹에 녹음 데이터를 주지 않고, 인식한 글도 저장하거나 기록하지 않는다.
 */
final class LocalSpeech {
    static final int REQUEST_AUDIO = 713;
    private final Activity activity;
    private final Handler main = new Handler(Looper.getMainLooper());
    private WebView web;
    private final Speech speech;
    private volatile boolean supported;
    private boolean resumed;
    private boolean requesting;
    private Attempt active;

    LocalSpeech(Activity activity, WebView web, Speech speech) {
        this.speech = speech;
        this.activity = activity;
        this.web = web;
    }

    @JavascriptInterface
    public boolean available() {
        return supported;
    }

    @JavascriptInterface
    public void start(int id) {
        main.post(() -> {
            if (web == null) return;
            stop();
            Attempt a = active = new Attempt(id);
            if (!supported) { a.finish("unavailable", ""); return; }
            if (!resumed || requesting || !web.hasWindowFocus()) { stop(); return; }
            try {
                if (hasPermission()) a.listen();
                else {
                    requesting = true;
                    activity.requestPermissions(new String[] {Manifest.permission.RECORD_AUDIO}, REQUEST_AUDIO);
                }
            } catch (RuntimeException ex) {
                requesting = false;
                a.finish("denied", "");
            }
        });
    }

    @JavascriptInterface
    public void cancel(int id) {
        main.post(() -> { if (active != null && active.id == id) stop(); });
    }

    private boolean hasPermission() {
        return activity.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
    }

    void permissionResult(int[] results) {
        if (!requesting) return;
        requesting = false;
        if (active == null) return;
        if (results.length == 0 || results[0] != PackageManager.PERMISSION_GRANTED || !hasPermission()) {
            active.finish("denied", "");
        } else if (resumed) active.listen();
    }

    void resume() {
        if (web == null) return;
        resumed = true;
        try {
            supported = Build.VERSION.SDK_INT >= 31 && SpeechRecognizer.isOnDeviceRecognitionAvailable(activity);
        } catch (RuntimeException ex) {
            supported = false;
        }
        if (active != null && !requesting && active.recognizer == null) active.listen();
    }

    void pause() {
        resumed = false;
        // 시스템 권한 창 자체도 onPause를 부른다. 창이 떠 있는 동안에는 듣지 않는다.
        if (active != null && active.recognizer != null) stop();
    }

    void stop() {
        if (active != null) active.finish("cancelled", "");
    }

    void close() {
        web = null;
        supported = false;
        stop();
    }

    private final class Attempt implements RecognitionListener {
        final int id;
        SpeechRecognizer recognizer;
        final Runnable timeout = () -> finish("timeout", "");

        Attempt(int id) { this.id = id; }

        void listen() {
            if (Build.VERSION.SDK_INT < 31 || !supported) { finish("unavailable", ""); return; }
            if (!hasPermission()) { finish("denied", ""); return; }
            try {
                speech.stop();
                recognizer = SpeechRecognizer.createOnDeviceSpeechRecognizer(activity);
                recognizer.setRecognitionListener(this);
                Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-US");
                intent.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true);
                intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
                intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false);
                main.postDelayed(timeout, 14000);
                recognizer.startListening(intent);
            } catch (SecurityException ex) {
                finish("denied", "");
            } catch (RuntimeException ex) {
                finish("unavailable", "");
            }
        }

        void send(String status, String text) {
            if (web != null) web.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('localmic',{detail:{id:" + id
                + ",status:'" + status + "',text:" + JSONObject.quote(text) + "}}))", null);
        }

        void finish(String status, String text) {
            if (active != this) return;
            active = null;
            main.removeCallbacks(timeout);
            if (recognizer != null) {
                try { recognizer.cancel(); } catch (RuntimeException ignored) {}
                try { recognizer.destroy(); } catch (RuntimeException ignored) {}
                recognizer = null;
            }
            send(status, text);
        }

        @Override public void onReadyForSpeech(Bundle params) {
            if (active == this) send("ready", "");
        }
        @Override public void onResults(Bundle results) {
            ArrayList<String> words = results == null ? null : results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
            String text = words == null || words.isEmpty() ? null : words.get(0);
            if (text == null || text.isEmpty() || text.length() > 512) finish("miss", "");
            else finish("result", text);
        }
        @Override public void onError(int error) {
            switch (error) {
                case SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED:
                case SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE:
                case SpeechRecognizer.ERROR_SERVER_DISCONNECTED:
                case SpeechRecognizer.ERROR_NETWORK:
                case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:
                    finish("unavailable", ""); break;
                case SpeechRecognizer.ERROR_NO_MATCH: finish("miss", ""); break;
                case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS: finish("denied", ""); break;
                case SpeechRecognizer.ERROR_SPEECH_TIMEOUT: finish("timeout", ""); break;
                default: finish("error", "");
            }
        }
        @Override public void onBeginningOfSpeech() {}
        @Override public void onEndOfSpeech() {}
        @Override public void onPartialResults(Bundle part) {}
        @Override public void onEvent(int event, Bundle args) {}
        @Override public void onRmsChanged(float value) {}
        @Override public void onBufferReceived(byte[] buffer) {}
    }
}
