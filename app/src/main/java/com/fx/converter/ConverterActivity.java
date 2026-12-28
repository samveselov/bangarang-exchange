package com.fx.converter;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.ColorFilter;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.Rect;
import android.graphics.Shader;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.Drawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.view.WindowInsets;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.webkit.WebViewAssetLoader;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/** Главный экран. Запускается через значки из {@link AppIcon}. */
public class ConverterActivity extends Activity implements Updater.Screen, PageBridge.Files, Piggy.Window {

    private static final String START_URL =
            "https://" + WebViewAssetLoader.DEFAULT_DOMAIN + "/assets/index.html";

    /** Экран настроек, который открыть сразу. Просят только виджеты и только {@link #WIDGET}: копилку так не откроешь. */
    static final String EXTRA_SCREEN = "screen";
    static final String WIDGET = "widget";

    /** Когда после возвращения менять страницу, чтобы она нарисовалась, мс. */
    private static final int[] WAKE_MS = {0, 60, 150, 300, 600, 1000, 1600, 2500};

    /** Когда после возвращения коснуться страницы вместо человека, мс. */
    private static final int[] TOUCH_MS = {200, 800, 1800};

    private WebView web;
    private boolean front; // экран перед человеком
    private boolean asleep; // окна не было видно, страницу надо будить
    private boolean ours; // касание сделало само приложение
    private volatile boolean secret; // на экране суммы копилки, и человек просил их прятать
    private int back; // номер последнего возвращения или касания человека после него

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        applyTheme();

        WebViewAssetLoader assets = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        web = new WebView(this) {
            @Override
            protected void onWindowVisibilityChanged(int visibility) {
                super.onWindowVisibilityChanged(visibility);
                if (visibility != VISIBLE) asleep = true;
                else post(ConverterActivity.this::wake);
            }

            @Override
            public boolean dispatchTouchEvent(MotionEvent e) {
                if (!ours) back++; // человек уже трогает страницу, будить её незачем
                return super.dispatchTouchEvent(e);
            }
        };
        web.setBackgroundColor(createConfigurationContext(Rates.shade(this)).getColor(R.color.page_bg));

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        // Двумя пальцами страница растягивалась до пустого экрана. Крупный шрифт телефона она учитывает и так
        settings.setSupportZoom(false);

        web.addJavascriptInterface(new PageBridge(this, () -> runOnUiThread(this::applyTheme), this, this), "FxNative");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                // Отправку формы shouldOverrideUrlLoading не видит. Чужой странице мост не нужен: 204 оставляет на своей
                if (request.isForMainFrame() && !own(request.getUrl())) {
                    return new WebResourceResponse("text/plain", "utf-8", 204, "No Content", null,
                            new ByteArrayInputStream(new byte[0]));
                }
                return assets.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (own(url)) return false;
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
        // Из «Недавних» система повторяет старый запуск с настройками виджета, а нужен главный экран
        boolean history = (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0;
        // Экран создан заново, а человек его не закрывал (выгрузка из памяти, смена языка или шрифта):
        // страница вернёт всё как было
        String screen = savedInstanceState != null ? "again"
                : history ? null : asked(getIntent());
        web.loadUrl(screen == null ? START_URL : START_URL + "#" + screen);
        Updater.attach(this);
        Context app = getApplicationContext();
        web.postDelayed(() -> new Thread(() -> RatesWidget.revive(app)).start(), 3000);
    }

    private static String asked(Intent intent) {
        return WIDGET.equals(intent.getStringExtra(EXTRA_SCREEN)) ? WIDGET : null;
    }

    /** Страница самого приложения, а не из сети. */
    private static boolean own(Uri url) {
        return url.toString().startsWith("https://" + WebViewAssetLoader.DEFAULT_DOMAIN + "/assets/");
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        // Расчёт из быстрого окна. Если страница ещё грузится, она возьмёт его сама
        web.evaluateJavascript("window.fxTake && window.fxTake()", null);
        String screen = asked(intent);
        if (screen == null) return;
        web.evaluateJavascript("!!window.fxOpen && (window.fxOpen(" + JSONObject.quote(screen) + "), true)", opened -> {
            // Экран только что создан заново, и страницы ещё нет: вместо прежних экранов она откроет этот
            if (!"true".equals(opened)) web.loadUrl(START_URL + "#" + screen);
        });
    }

    /** Светлую и тёмную тему система меняет на ходу: экран не пересоздаём, чтобы не потерять открытое окно. */
    @Override
    public void onConfigurationChanged(Configuration config) {
        super.onConfigurationChanged(config);
        applyTheme();
    }

    @Override
    protected void onResume() {
        super.onResume();
        front = true;
        Updater.setVisible(true);
        web.post(this::wake);
    }

    @Override
    protected void onPause() {
        front = false;
        web.onPause();
        Updater.setVisible(false);
        super.onPause();
    }

    /**
     * Окно снова видно. Если его не было больше десяти секунд, WebView уже отдал свой рисовальщик (AwContents,
     * FUNCTOR_RECLAIM_DELAY_MS), а страница в покое нового кадра не просит: экран оставался пустым до первого касания.
     * invalidate() и postVisualStateCallback() не помогают, нужна перемена в самой странице. Рамка в сотую долю
     * непрозрачности не видна, каждый раз она другая, в конце её нет. Касание угла отменяется сразу, нажатием не
     * становится. Продолжать страницу раньше, чем видно окно, нельзя: кадра после этого может не быть.
     */
    private void wake() {
        if (!front || web.getWindowVisibility() != View.VISIBLE) return;
        web.onResume();
        if (!asleep) return;
        asleep = false;
        int now = ++back;
        for (int i = 0; i < WAKE_MS.length; i++) {
            boolean last = i == WAKE_MS.length - 1;
            String line = last ? "" : "1px solid rgba(0,0,0,.0" + (i % 2 + 1) + ")";
            web.postDelayed(() -> {
                // Последний раз всегда: рамка не должна остаться
                if (front && (last || now == back)) {
                    web.evaluateJavascript("document.documentElement.style.outline='" + line + "'", null);
                }
            }, WAKE_MS[i]);
        }
        for (int ms : TOUCH_MS) web.postDelayed(() -> {
            if (front && now == back) nudge();
        }, ms);
    }

    private void nudge() {
        long at = SystemClock.uptimeMillis();
        ours = true;
        for (int action : new int[]{MotionEvent.ACTION_DOWN, MotionEvent.ACTION_CANCEL}) {
            MotionEvent e = MotionEvent.obtain(at, at, action, 1, 1, 0);
            web.dispatchTouchEvent(e);
            e.recycle();
        }
        ours = false;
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

    // ---- копилка: «Защита от чужих глаз»

    /** Когда снимать запрет после закрытия копилки, мс: страница за это время уже нарисует экран без сумм. */
    private static final int UNSECURE_MS = 500;

    /** Вызывает страница, не из главного потока. Запрет ждём: суммы она получит только после него. */
    @Override
    public void secure(boolean on) {
        if (secret == on) return;
        secret = on;
        if (!on) {
            web.postDelayed(this::unsecure, UNSECURE_MS);
            return;
        }
        CountDownLatch done = new CountDownLatch(1);
        runOnUiThread(() -> {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
            done.countDown();
        });
        try {
            done.await(2, TimeUnit.SECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    private void unsecure() {
        if (!secret) getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
    }

    // ---- настройки в файл и обратно

    @Override
    public void save(String name, String text) {
        runOnUiThread(() -> {
            if (!SettingsFile.askWhere(this, name, text)) onFile("error");
        });
    }

    @Override
    public void open() {
        runOnUiThread(() -> {
            if (!SettingsFile.askWhich(this)) onFile("error");
        });
    }

    /** Кэш WebView помнит, какие графики открывали. */
    @Override
    public void forget() {
        runOnUiThread(() -> web.clearCache(true));
    }

    @Override
    public void restart() {
        runOnUiThread(() -> Wipe.restart(this));
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        Uri file = result == RESULT_OK && data != null ? data.getData() : null;
        if (file == null || !"content".equals(file.getScheme())) { // системное окно отдаёт только такие адреса
            if (request == SettingsFile.SAVE) SettingsFile.drop(this);
            return;
        }
        Context app = getApplicationContext();
        new Thread(() -> {
            boolean saving = request == SettingsFile.SAVE;
            String done = saving ? SettingsFile.save(app, file) : SettingsFile.read(app, file) ? "open" : "error";
            runOnUiThread(() -> onFile(done));
        }).start();
    }

    /** Если страница ещё грузится, прочитанный файл она заберёт сама. */
    private void onFile(String state) {
        if (isDestroyed()) return;
        web.evaluateJavascript("window.fxFile && window.fxFile(" + JSONObject.quote(state) + ")", null);
    }

    // ---- статус-бар продолжает шапку страницы

    private void applyTheme() {
        Rates r = Rates.load(this);
        int from = r.color;
        Context shaded = createConfigurationContext(Rates.shade(this));
        int page = shaded.getColor(R.color.page_bg);
        if (web != null) web.setBackgroundColor(page);
        if (Build.VERSION.SDK_INT >= 27) {
            getWindow().setNavigationBarColor(page);
            View decor = getWindow().getDecorView();
            int flag = View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            int now = decor.getSystemUiVisibility();
            decor.setSystemUiVisibility(shaded.getResources().getBoolean(R.bool.light_ui) ? now | flag : now & ~flag);
        }
        View bars = getWindow().getDecorView();
        int dark = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
        int shown = bars.getSystemUiVisibility();
        bars.setSystemUiVisibility(r.darkText ? shown | dark : shown & ~dark);
        if (r.color2 == null || r.vertical) {
            getWindow().setStatusBarColor(from);
            getWindow().setBackgroundDrawable(new ColorDrawable(page));
        } else {
            // Содержимое остаётся ниже статус-бара, сквозь прозрачный статус-бар виден фон окна
            getWindow().setStatusBarColor(Color.TRANSPARENT);
            getWindow().setBackgroundDrawable(new BandBackground(
                    getWindow().getDecorView(), from, r.color2, page));
        }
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
