package kr.starlight.english.eleven;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.os.Handler;
import android.os.Looper;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import org.json.JSONObject;

/**
 * 한 번 누르면 영어 한 문장만 듣는다. 설치본에 포함된 모델과 마이크만 사용한다.
 * 웹에 녹음 데이터를 주지 않고, 인식한 글도 저장하거나 기록하지 않는다.
 */
final class LocalSpeech {
    static final int REQUEST_AUDIO = 713;
    private final Activity activity;
    private final Handler main = new Handler(Looper.getMainLooper());
    private WebView web;
    private final Speech speech;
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
        return activity.getPackageManager().hasSystemFeature(PackageManager.FEATURE_MICROPHONE);
    }

    @JavascriptInterface
    public void start(int id) {
        main.post(() -> {
            if (web == null) return;
            stop();
            Attempt a = active = new Attempt(id);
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
        if (active != null && !requesting && active.mic == null) active.listen();
    }

    void pause() {
        resumed = false;
        if (active != null && active.mic != null) stop();
    }

    void stop() {
        if (active != null) active.finish("cancelled", "");
    }

    void close() {
        web = null;
        stop();
    }

    private final class Attempt {
        final int id;
        OfflineMic mic;
        Attempt(int id) { this.id = id; }

        void listen() {
            if (!hasPermission()) { finish("denied", ""); return; }
            if (!resumed || active != this || mic != null) return;
            speech.stop();
            send("loading", "");
            mic = new OfflineMic(activity, (status, text) -> {
                if (active != this) return;
                if ("ready".equals(status)) send(status, "");
                else finish(status, text);
            });
            mic.start();
        }

        void send(String status, String text) {
            if (web != null) web.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('localmic',{detail:{id:" + id
                + ",status:'" + status + "',text:" + JSONObject.quote(text) + "}}))", null);
        }

        void finish(String status, String text) {
            if (active != this) return;
            active = null;
            if (mic != null) mic.cancel();
            send(status, text);
        }
    }
}
