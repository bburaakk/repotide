package app.repoakisi;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.TextView;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;

/** Uygulamanın kabuğu: assets/www içindeki arayüzü tam ekran gösterir, paylaşma ve dış bağlantıları Android'e verir. */
public class MainActivity extends Activity {

    private static final String KONAK = "appassets.androidplatform.net";
    private static final int ACIK_GEZINME_CUBUGU = 0x10; // View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR (Android 8+)

    private WebView web;
    private boolean yuklendi;
    private boolean hazir;
    private int ust;
    private int alt;
    private int klavye;

    @Override
    protected void onCreate(Bundle durum) {
        super.onCreate(durum);
        Window p = getWindow();
        p.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
        p.setStatusBarColor(Color.TRANSPARENT);
        p.setNavigationBarColor(Build.VERSION.SDK_INT >= 26 ? Color.TRANSPARENT : Color.BLACK);

        try {
            web = new WebView(this);
        } catch (RuntimeException e) {
            TextView t = new TextView(this);
            t.setGravity(Gravity.CENTER);
            t.setPadding(48, 48, 48, 48);
            t.setTextSize(18);
            t.setText(R.string.webview_yok);
            setContentView(t);
            return;
        }
        WebSettings a = web.getSettings();
        a.setJavaScriptEnabled(true);
        a.setDomStorageEnabled(true);
        a.setMediaPlaybackRequiresUserGesture(false);
        a.setAllowFileAccess(false);
        a.setAllowContentAccess(false);
        a.setGeolocationEnabled(false);
        a.setTextZoom(Math.min(a.getTextZoom(), 120));
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setWebViewClient(new Istemci());
        web.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            public WindowInsets onApplyWindowInsets(View v, WindowInsets i) {
                kenarlar(i.getSystemWindowInsetTop(), i.getSystemWindowInsetBottom());
                return i;
            }
        });
        setContentView(web, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        gorunum();
        web.requestApplyInsets();
        web.postDelayed(new Runnable() {
            @Override
            public void run() {
                yukle();
            }
        }, 400);
    }

    /** Durum çubuğu, gezinme çubuğu ve klavye payını arayüze bildirir. */
    private void kenarlar(int u, int a) {
        float yogunluk = getResources().getDisplayMetrics().density;
        ust = Math.round(u / yogunluk);
        int altDp = Math.round(a / yogunluk);
        if (altDp > 110) {
            klavye = altDp;
        } else {
            klavye = 0;
            alt = altDp;
        }
        if (yuklendi) {
            kenarGonder();
        } else {
            yukle();
        }
    }

    private void yukle() {
        if (yuklendi || web == null) {
            return;
        }
        yuklendi = true;
        web.loadUrl("https://" + KONAK + "/index.html?tema=" + tema() + "&ust=" + ust + "&alt=" + alt);
    }

    private void kenarGonder() {
        js("uygulama.kenar(" + ust + "," + alt + "," + klavye + ")");
    }

    private void js(String kod) {
        if (hazir && web != null) {
            web.evaluateJavascript("window.uygulama&&" + kod, null);
        }
    }

    private boolean koyuMu() {
        return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
    }

    private String tema() {
        return koyuMu() ? "koyu" : "acik";
    }

    @SuppressWarnings("deprecation")
    private void gorunum() {
        boolean koyu = koyuMu();
        int b = View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN;
        if (Build.VERSION.SDK_INT >= 26) {
            b |= View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION;
        }
        if (!koyu) {
            b |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            if (Build.VERSION.SDK_INT >= 26) {
                b |= ACIK_GEZINME_CUBUGU;
            }
        }
        getWindow().getDecorView().setSystemUiVisibility(b);
        getWindow().getDecorView().setBackgroundColor(koyu ? Color.BLACK : Color.WHITE);
        web.setBackgroundColor(koyu ? Color.BLACK : Color.WHITE);
    }

    @Override
    public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        if (web != null) {
            gorunum();
            js("uygulama.tema('" + tema() + "')");
            web.requestApplyInsets();
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (!hazir || web == null) {
            super.onBackPressed();
            return;
        }
        web.evaluateJavascript("window.uygulama?uygulama.geri():false", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String s) {
                if (!"true".equals(s) && !isFinishing()) {
                    moveTaskToBack(true);
                }
            }
        });
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (web != null) {
            web.onPause();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) {
            web.onResume();
        }
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    private void disarida(Intent i) {
        try {
            startActivity(i);
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, R.string.acilamadi, Toast.LENGTH_SHORT).show();
        }
    }

    private final class Istemci extends WebViewClient {

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest istek) {
            Uri u = istek.getUrl();
            if (!KONAK.equals(u.getHost())) {
                return null; // GitHub istekleri doğrudan internete gider
            }
            String yol = u.getPath();
            if (yol != null && !yol.contains("..")) {
                try {
                    return new WebResourceResponse(tur(yol), yol.endsWith(".woff2") ? null : "utf-8", getAssets().open("www" + yol));
                } catch (IOException e) {
                    // aşağıda 404 döner
                }
            }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
                    Collections.<String, String>emptyMap(), new ByteArrayInputStream(new byte[0]));
        }

        private String tur(String yol) {
            if (yol.endsWith(".html")) return "text/html";
            if (yol.endsWith(".js")) return "text/javascript";
            if (yol.endsWith(".css")) return "text/css";
            if (yol.endsWith(".woff2")) return "font/woff2";
            return "text/plain";
        }

        @Override
        @SuppressWarnings("deprecation")
        public boolean shouldOverrideUrlLoading(WebView v, String adres) {
            Uri u = Uri.parse(adres);
            if ("repoakisi".equals(u.getScheme())) {
                String metin = "paylas".equals(u.getHost()) ? u.getQueryParameter("metin") : null;
                if (metin != null) {
                    Intent i = new Intent(Intent.ACTION_SEND);
                    i.setType("text/plain");
                    i.putExtra(Intent.EXTRA_TEXT, metin.length() > 100000 ? metin.substring(0, 100000) : metin);
                    disarida(Intent.createChooser(i, null));
                }
                return true;
            }
            if (KONAK.equals(u.getHost())) {
                return false;
            }
            if ("https".equals(u.getScheme()) || "http".equals(u.getScheme())) {
                disarida(new Intent(Intent.ACTION_VIEW, u));
            }
            return true;
        }

        @Override
        public void onPageFinished(WebView v, String adres) {
            hazir = true;
            kenarGonder();
            js("uygulama.tema('" + tema() + "')");
        }

        /* Android 8+: sayfa süreci bellek yüzünden kapanırsa uygulama çökmesin, yeniden açılsın */
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail ayrinti) {
            if (web != null) {
                ViewGroup k = (ViewGroup) web.getParent();
                if (k != null) {
                    k.removeView(web);
                }
                web.destroy();
                web = null;
                recreate();
            }
            return true;
        }
    }
}
