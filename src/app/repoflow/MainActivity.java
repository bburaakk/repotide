package app.repoflow;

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

/** The app's shell: shows the interface in assets/www full screen and hands sharing and outside links to Android. */
public class MainActivity extends Activity {

    private static final String HOST = "appassets.androidplatform.net";
    private static final int LIGHT_NAVIGATION_BAR = 0x10; // View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR (Android 8+)

    private WebView web;
    private boolean loading;
    private boolean ready;
    private int top;
    private int bottom;
    private int keyboard;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Window window = getWindow();
        window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
        window.setStatusBarColor(Color.TRANSPARENT);
        window.setNavigationBarColor(Build.VERSION.SDK_INT >= 26 ? Color.TRANSPARENT : Color.BLACK);

        try {
            web = new WebView(this);
        } catch (RuntimeException e) {
            showMissingWebView();
            return;
        }
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setGeolocationEnabled(false);
        settings.setTextZoom(Math.min(settings.getTextZoom(), 120));
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setWebViewClient(new Client());
        web.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            public WindowInsets onApplyWindowInsets(View view, WindowInsets insets) {
                updateInsets(insets.getSystemWindowInsetTop(), insets.getSystemWindowInsetBottom());
                return insets;
            }
        });
        setContentView(web, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        applyTheme();
        web.requestApplyInsets();
        web.postDelayed(new Runnable() {
            @Override
            public void run() {
                load();
            }
        }, 400);
    }

    private void showMissingWebView() {
        TextView text = new TextView(this);
        text.setGravity(Gravity.CENTER);
        text.setPadding(48, 48, 48, 48);
        text.setTextSize(18);
        text.setText(R.string.webview_missing);
        setContentView(text);
    }

    /** Tells the interface how much room the status bar, navigation bar and keyboard take. */
    private void updateInsets(int topPixels, int bottomPixels) {
        float density = getResources().getDisplayMetrics().density;
        top = Math.round(topPixels / density);
        int bottomDp = Math.round(bottomPixels / density);
        if (bottomDp > 110) {
            keyboard = bottomDp;
        } else {
            keyboard = 0;
            bottom = bottomDp;
        }
        if (loading) {
            sendInsets();
        } else {
            load();
        }
    }

    private void load() {
        if (loading || web == null) {
            return;
        }
        loading = true;
        web.loadUrl("https://" + HOST + "/index.html?theme=" + themeName() + "&top=" + top + "&bottom=" + bottom);
    }

    private void sendInsets() {
        run("app.insets(" + top + "," + bottom + "," + keyboard + ")");
    }

    private void run(String script) {
        if (ready && web != null) {
            web.evaluateJavascript("window.app&&" + script, null);
        }
    }

    private boolean isDark() {
        return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
    }

    private String themeName() {
        return isDark() ? "dark" : "light";
    }

    @SuppressWarnings("deprecation")
    private void applyTheme() {
        boolean dark = isDark();
        int flags = View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN;
        if (Build.VERSION.SDK_INT >= 26) {
            flags |= View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION;
        }
        if (!dark) {
            flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            if (Build.VERSION.SDK_INT >= 26) {
                flags |= LIGHT_NAVIGATION_BAR;
            }
        }
        getWindow().getDecorView().setSystemUiVisibility(flags);
        getWindow().getDecorView().setBackgroundColor(dark ? Color.BLACK : Color.WHITE);
        web.setBackgroundColor(dark ? Color.BLACK : Color.WHITE);
    }

    @Override
    public void onConfigurationChanged(Configuration configuration) {
        super.onConfigurationChanged(configuration);
        if (web != null) {
            applyTheme();
            run("app.theme('" + themeName() + "')");
            web.requestApplyInsets();
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (!ready || web == null) {
            super.onBackPressed();
            return;
        }
        web.evaluateJavascript("window.app?app.back():false", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String closedSomething) {
                if (!"true".equals(closedSomething) && !isFinishing()) {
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

    private void open(Intent intent) {
        try {
            startActivity(intent);
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, R.string.no_app_found, Toast.LENGTH_SHORT).show();
        }
    }

    private void share(String text) {
        Intent intent = new Intent(Intent.ACTION_SEND);
        intent.setType("text/plain");
        intent.putExtra(Intent.EXTRA_TEXT, text.length() > 100000 ? text.substring(0, 100000) : text);
        open(Intent.createChooser(intent, null));
    }

    private final class Client extends WebViewClient {

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (!HOST.equals(url.getHost())) {
                return null; // GitHub requests go straight to the internet
            }
            String path = url.getPath();
            if (path != null && !path.contains("..")) {
                try {
                    return new WebResourceResponse(mimeType(path), path.endsWith(".woff2") ? null : "utf-8", getAssets().open("www" + path));
                } catch (IOException e) {
                    // falls through to 404
                }
            }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
                    Collections.<String, String>emptyMap(), new ByteArrayInputStream(new byte[0]));
        }

        private String mimeType(String path) {
            if (path.endsWith(".html")) return "text/html";
            if (path.endsWith(".js")) return "text/javascript";
            if (path.endsWith(".css")) return "text/css";
            if (path.endsWith(".woff2")) return "font/woff2";
            return "text/plain";
        }

        @Override
        @SuppressWarnings("deprecation")
        public boolean shouldOverrideUrlLoading(WebView view, String address) {
            Uri url = Uri.parse(address);
            if ("repoflow".equals(url.getScheme())) {
                String text = "share".equals(url.getHost()) ? url.getQueryParameter("text") : null;
                if (text != null) {
                    share(text);
                }
                return true;
            }
            if (HOST.equals(url.getHost())) {
                return false;
            }
            if ("https".equals(url.getScheme()) || "http".equals(url.getScheme())) {
                open(new Intent(Intent.ACTION_VIEW, url));
            }
            return true;
        }

        @Override
        public void onPageFinished(WebView view, String address) {
            ready = true;
            sendInsets();
            run("app.theme('" + themeName() + "')");
        }

        /* Android 8+: when the system kills the page to free memory, start over instead of crashing */
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            if (web != null) {
                ViewGroup parent = (ViewGroup) web.getParent();
                if (parent != null) {
                    parent.removeView(web);
                }
                web.destroy();
                web = null;
                recreate();
            }
            return true;
        }
    }
}
