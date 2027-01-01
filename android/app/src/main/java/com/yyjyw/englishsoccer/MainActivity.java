package kr.starlight.english.eleven;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

/** 앱 안에 담긴 웹 게임을 전체 화면으로 띄운다. */
public final class MainActivity extends Activity {
    /**
     * 뒤로 가기를 게임에 먼저 물어본다. 게임이 window.onAndroidBack 을 만들면 그것을 쓰고(처리했으면 true),
     * 없으면 멈춤 화면을 여닫는다.
     */
    private static final String BACK =
            "(function(){try{"
                    + "if(typeof window.onAndroidBack==='function')return !!window.onAndroidBack();"
                    + "var go=function(){return document.querySelector('#panel:not([hidden]) [data-x=\"r\"]')};"
                    + "var r=go();if(r){r.click();return true}"
                    + "var p=document.getElementById('pause');"
                    + "if(p&&p.getClientRects().length){p.click();return !!go()}"
                    + "}catch(e){}return false})()";

    private WebView web;
    private Speech speech;
    private LocalSpeech mic;
    private boolean resumed;
    private long lastBack = -10000;
    private long lastCrash = -100000;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
                | WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams p = getWindow().getAttributes();
            p.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30
                    ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                    : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(p);
        }
        // 휴대폰의 소리 단추가 늘 게임 소리를 조절하게 한다
        setVolumeControlStream(android.media.AudioManager.STREAM_MUSIC);
        speech = new Speech(this);
        startGame();
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    private void startGame() {
        web = new WebView(this);
        web.setBackgroundColor(0xff070b16);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        // 길게 눌러도 글자 선택이나 진동이 끼어들지 않게 한다. 이름 칸에서는 붙여넣기를 쓸 수 있다
        web.setOnLongClickListener(v ->
                web.getHitTestResult().getType() != WebView.HitTestResult.EDIT_TEXT_TYPE);
        web.setHapticFeedbackEnabled(false);
        if (Build.VERSION.SDK_INT >= 26) {
            web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, true);
        }

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setSupportZoom(false);
        s.setTextZoom(100);
        s.setUseWideViewPort(true);

        web.addJavascriptInterface(speech, "AndroidTTS");
        mic = new LocalSpeech(this, web, speech);
        if (resumed) mic.resume();
        web.addJavascriptInterface(mic, "LocalMic");
        web.setWebChromeClient(new WebChromeClient());
        final Assets files = new Assets(getAssets());
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return files.answer(r);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return !Assets.HOST.equals(r.getUrl().getHost()); // 바깥 주소로는 나가지 않는다
            }

            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                // 메모리가 모자라 화면 프로그램이 꺼지면 앱을 죽이지 않고 새로 연다
                if (v != web) return true;
                mic.close();
                speech.attach(null);
                web = null;
                setContentView(new View(MainActivity.this));
                v.destroy();
                long now = SystemClock.elapsedRealtime();
                boolean again = now - lastCrash < 30000; // 거듭 꺼지면 되풀이하지 않는다
                lastCrash = now;
                if (again) finish();
                else if (!isFinishing()) startGame();
                return true;
            }
        });
        speech.attach(web);
        setContentView(web);
        hideBars();
        web.loadUrl("https://" + Assets.HOST + "/index.html");
        web.requestFocus();
    }

    @SuppressWarnings("deprecation")
    private void hideBars() {
        View v = getWindow().getDecorView();
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = v.getWindowInsetsController();
            if (c != null) {
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                c.hide(WindowInsets.Type.systemBars());
            }
        } else {
            v.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean has) {
        super.onWindowFocusChanged(has);
        if (has) hideBars();
    }

    @Override
    protected void onPause() {
        resumed = false;
        mic.pause();
        speech.stop();
        if (web != null) web.onPause(); // 웹에는 visibilitychange 로 전해져 경기가 멈춘다
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        resumed = true;
        if (web != null) web.onResume();
        mic.resume();
    }

    @Override
    protected void onStop() {
        mic.stop();
        super.onStop();
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code == LocalSpeech.REQUEST_AUDIO) mic.permissionResult(results);
    }

    @Override
    protected void onDestroy() {
        speech.attach(null);
        mic.close();
        speech.shutdown();
        if (web != null) {
            WebView w = web;
            web = null;
            setContentView(new View(this));
            w.destroy();
        }
        super.onDestroy();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (web == null) {
            finish();
            return;
        }
        web.evaluateJavascript(BACK, done -> {
            if ("true".equals(done)) return;
            long now = SystemClock.elapsedRealtime();
            if (now - lastBack < 2500) {
                finish();
            } else {
                lastBack = now;
                Toast.makeText(this, R.string.back_again, Toast.LENGTH_SHORT).show();
            }
        });
    }
}
