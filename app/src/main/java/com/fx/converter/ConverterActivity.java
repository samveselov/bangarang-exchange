package com.fx.converter;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.ColorFilter;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.Rect;
import android.graphics.Shader;
import android.graphics.drawable.Drawable;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.webkit.WebViewAssetLoader;

import org.json.JSONObject;

/** Главный экран. Запускается через значки из {@link AppIcon}. */
public class ConverterActivity extends Activity implements Updater.Screen {

    private static final String START_URL =
            "https://" + WebViewAssetLoader.DEFAULT_DOMAIN + "/assets/index.html";

    /** Экран настроек, который открыть сразу. */
    static final String EXTRA_SCREEN = "screen";

    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        applyTheme();

        WebViewAssetLoader assets = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.page_bg));

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);

        web.addJavascriptInterface(new PageBridge(this, () -> runOnUiThread(this::applyTheme)), "FxNative");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assets.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (WebViewAssetLoader.DEFAULT_DOMAIN.equals(url.getHost())) {
                    return false;
                }
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, url));
                } catch (ActivityNotFoundException ignored) {
                    // Нет приложения, которое умеет открывать такую ссылку
                }
                return true;
            }

            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                // Система выгрузила процесс WebView (обычно из-за нехватки памяти): открываем экран заново
                recreate();
                return true;
            }
        });

        setContentView(web);
        String screen = savedInstanceState == null ? getIntent().getStringExtra(EXTRA_SCREEN) : null;
        web.loadUrl(screen == null ? START_URL : START_URL + "#" + screen);
        Updater.attach(this);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        String screen = intent.getStringExtra(EXTRA_SCREEN);
        if (screen != null) {
            web.evaluateJavascript("window.fxOpen && window.fxOpen(" + JSONObject.quote(screen) + ")", null);
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        Updater.setVisible(true);
    }

    @Override
    protected void onPause() {
        Updater.setVisible(false);
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        Updater.detach(this);
        web.destroy();
        super.onDestroy();
    }

    /** «Назад» сначала предлагается странице: она закрывает своё окно или внутренний экран. */
    @Override
    public void onBackPressed() {
        web.evaluateJavascript("!!(window.fxBack && window.fxBack())", closed -> {
            if (!"true".equals(closed)) super.onBackPressed();
        });
    }

    @Override
    public void onUpdate(String state, int value) {
        web.evaluateJavascript("window.fxUpdate && window.fxUpdate("
                + JSONObject.quote(state) + "," + value + ")", null);
    }

    // ---- статус-бар продолжает шапку страницы

    private void applyTheme() {
        Rates r = Rates.load(this);
        int from = band(r.color);
        if (r.color2 == null || r.vertical) {
            getWindow().setStatusBarColor(from);
            getWindow().setBackgroundDrawableResource(R.color.page_bg);
        } else {
            // Содержимое остаётся ниже статус-бара, сквозь прозрачный статус-бар виден фон окна
            getWindow().setStatusBarColor(Color.TRANSPARENT);
            getWindow().setBackgroundDrawable(new BandBackground(
                    getWindow().getDecorView(), from, band(r.color2), getColor(R.color.page_bg)));
        }
    }

    /** Цвет шапки: в тёмной теме страница приглушает его так же, см. --band в стилях. */
    private int band(int color) {
        if (getResources().getBoolean(R.bool.light_ui)) return color;
        return Color.rgb(
                mix(Color.red(color), 0x0d), mix(Color.green(color), 0x0e), mix(Color.blue(color), 0x18));
    }

    private static int mix(int color, int dark) {
        return Math.round(color * .38f + dark * .62f);
    }

    /** Горизонтальный градиент на высоту статус-бара, ниже обычный фон страницы. */
    private static final class BandBackground extends Drawable {

        private final View decor;
        private final int from;
        private final int to;
        private final Paint band = new Paint();
        private final Paint page = new Paint();

        BandBackground(View decor, int from, int to, int pageColor) {
            this.decor = decor;
            this.from = from;
            this.to = to;
            page.setColor(pageColor);
        }

        @Override
        protected void onBoundsChange(Rect b) {
            band.setShader(new LinearGradient(b.left, 0, b.right, 0, from, to, Shader.TileMode.CLAMP));
        }

        @Override
        public void draw(Canvas canvas) {
            Rect b = getBounds();
            WindowInsets insets = decor.getRootWindowInsets();
            int edge = b.top + (insets != null ? insets.getSystemWindowInsetTop() : 0);
            canvas.drawRect(b.left, b.top, b.right, edge, band);
            canvas.drawRect(b.left, edge, b.right, b.bottom, page);
        }

        @Override
        public int getOpacity() {
            return PixelFormat.OPAQUE;
        }

        @Override
        public void setAlpha(int alpha) {
        }

        @Override
        public void setColorFilter(ColorFilter filter) {
        }
    }
}
