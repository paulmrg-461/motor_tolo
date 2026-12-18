package com.devpaul.motortolo;

import android.app.Activity;
import android.media.AudioAttributes;
import android.os.Build;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.util.Log;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.util.Locale;

public class MainActivity extends Activity {
    private WebView gameView;
    private NetBridge netBridge;
    private long lastBackAt = 0L;

    private TextToSpeech tts;
    private volatile boolean ttsReady = false;
    private final Object ttsLock = new Object();
    private String pendingTts = null;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        getWindow().setFlags(
            WindowManager.LayoutParams.FLAG_FULLSCREEN,
            WindowManager.LayoutParams.FLAG_FULLSCREEN
        );
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams attrs = getWindow().getAttributes();
            attrs.layoutInDisplayCutoutMode =
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(attrs);
        }
        hideSystemUi();
        initTts();

        gameView = new WebView(this);
        if (Build.VERSION.SDK_INT >= 26) {
            try {
                gameView.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, true);
            } catch (Exception e) { /* noop */ }
        }
        gameView.setBackgroundColor(0xFF070A13);
        gameView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        gameView.setHorizontalScrollBarEnabled(false);
        gameView.setVerticalScrollBarEnabled(false);
        gameView.setLayerType(View.LAYER_TYPE_HARDWARE, null);

        WebSettings settings = gameView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        if (Build.VERSION.SDK_INT >= 21) {
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        }

        gameView.addJavascriptInterface(new TtsBridge(), "AndroidTTS");
        netBridge = new NetBridge(this, gameView);
        gameView.addJavascriptInterface(netBridge, "AndroidNet");
        gameView.setWebViewClient(new WebViewClient());
        gameView.setWebChromeClient(new WebChromeClient());
        setContentView(gameView);
        gameView.loadUrl("file:///android_asset/index.html");
    }

    private void initTts() {
        tts = new TextToSpeech(this, new TextToSpeech.OnInitListener() {
            @Override
            public void onInit(int status) {
                if (status != TextToSpeech.SUCCESS || tts == null) {
                    ttsReady = false;
                    Log.w("MOTOR_TTS", "TTS no disponible: " + status);
                    return;
                }
                int lang = tts.setLanguage(new Locale("es", "MX"));
                if (lang < 0) lang = tts.setLanguage(new Locale("es", "ES"));
                if (lang < 0) lang = tts.setLanguage(new Locale("es", "US"));
                if (lang < 0) lang = tts.setLanguage(Locale.getDefault());
                tts.setSpeechRate(1.08f);
                tts.setPitch(0.92f);
                try {
                    tts.setAudioAttributes(new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_GAME)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build());
                } catch (Exception e) { /* API vieja o motor sin soporte */ }
                ttsReady = true;
                Log.i("MOTOR_TTS", "TTS listo; lang=" + lang);
                synchronized (ttsLock) {
                    if (pendingTts != null) {
                        tts.speak(pendingTts, TextToSpeech.QUEUE_FLUSH, null, "motor-pending");
                        pendingTts = null;
                    }
                }
            }
        });
    }

    private static float clamp(float v, float lo, float hi) {
        return Math.max(lo, Math.min(hi, v));
    }

    public class TtsBridge {
        @JavascriptInterface
        public boolean isReady() { return ttsReady; }

        @JavascriptInterface
        public void speak(final String text, final float rate, final float pitch, final boolean flush) {
            if (text == null || text.trim().isEmpty()) return;
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (!ttsReady || tts == null) {
                        synchronized (ttsLock) { pendingTts = text; }
                        Log.i("MOTOR_TTS", "pendiente: " + text);
                        return;
                    }
                    tts.setSpeechRate(clamp(rate, 0.5f, 2.0f));
                    tts.setPitch(clamp(pitch, 0.5f, 2.0f));
                    int mode = flush ? TextToSpeech.QUEUE_FLUSH : TextToSpeech.QUEUE_ADD;
                    tts.speak(text, mode, null, "motor-" + System.nanoTime());
                }
            });
        }

        @JavascriptInterface
        public void stop() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() { if (tts != null) tts.stop(); }
            });
        }

        @JavascriptInterface
        public void prime() { /* TTS nativo no requiere gesto */ }
    }

    private void hideSystemUi() {
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_FULLSCREEN
        );
    }

    private void pauseGameIfNeeded() {
        if (gameView == null) return;
        gameView.evaluateJavascript(
            "(function(){try{var t=window.__TOLO__;" +
            "if(t&&t.game&&(t.game.state==='race'||t.game.state==='countdown'))" +
            "t.game.togglePause();}catch(e){}})()",
            null
        );
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemUi();
    }

    @Override
    public void onBackPressed() {
        long now = System.currentTimeMillis();
        if (now - lastBackAt < 2200) {
            super.onBackPressed();
            return;
        }
        lastBackAt = now;
        pauseGameIfNeeded();
        Toast.makeText(this, "Atrás otra vez para salir", Toast.LENGTH_SHORT).show();
    }

    @Override
    protected void onPause() {
        super.onPause();
        pauseGameIfNeeded();
        if (tts != null) tts.stop();
        if (gameView != null) gameView.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (gameView != null) gameView.onResume();
        hideSystemUi();
    }

    @Override
    protected void onDestroy() {
        if (netBridge != null) {
            netBridge.shutdown();
            netBridge = null;
        }
        if (tts != null) {
            tts.stop();
            tts.shutdown();
            tts = null;
        }
        if (gameView != null) {
            gameView.loadUrl("about:blank");
            gameView.destroy();
            gameView = null;
        }
        super.onDestroy();
    }
}
