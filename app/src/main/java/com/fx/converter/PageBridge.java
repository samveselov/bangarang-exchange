package com.fx.converter;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.os.Build;
import android.webkit.JavascriptInterface;

/** Мост со страницей: в JavaScript доступен как window.FxNative. */
final class PageBridge {

    private final Context context;
    private final Runnable onSettings;

    /** onSettings вызывается не в главном потоке, когда страница прислала новые настройки. */
    PageBridge(Context context, Runnable onSettings) {
        this.context = context.getApplicationContext();
        this.onSettings = onSettings;
    }

    /** Страница отдаёт курсы, ручные курсы, язык, цвет и списки валют. */
    @JavascriptInterface
    public void push(String json) {
        Rates.saveFromPage(context, json);
        RatesWidget.updateAll(context);
        onSettings.run();
    }

    /** Последние курсы, скачанные приложением или виджетом. */
    @JavascriptInterface
    public String pull() {
        return Rates.liveForPage(context);
    }

    /** Сохраняет данные страницы сразу на диск: закрытие приложения их уже не потеряет. */
    @JavascriptInterface
    public void keep(String key, String value) {
        context.getSharedPreferences("page", Context.MODE_PRIVATE).edit().putString(key, value).commit();
    }

    /** Сохранённое через keep или null. */
    @JavascriptInterface
    public String kept(String key) {
        return context.getSharedPreferences("page", Context.MODE_PRIVATE).getString(key, null);
    }

    /** Считает пример из поля суммы, дробная часть через точку. */
    @JavascriptInterface
    public double calc(String expression) {
        return Rates.calculate(expression);
    }

    @JavascriptInterface
    public boolean canPin() {
        return Build.VERSION.SDK_INT >= 26
                && AppWidgetManager.getInstance(context).isRequestPinAppWidgetSupported();
    }

    /** Предлагает добавить на главный экран виджет вида {@link RatesWidget#TYPES}[type]. */
    @JavascriptInterface
    public void pinWidget(int type) {
        if (canPin() && type >= 0 && type < RatesWidget.TYPES.length) {
            AppWidgetManager.getInstance(context).requestPinAppWidget(
                    new ComponentName(context, RatesWidget.TYPES[type]), null, null);
        }
    }

    /** Основной язык телефона. */
    @JavascriptInterface
    public String language() {
        return Rates.deviceLang();
    }

    /** Номер включённого значка приложения. */
    @JavascriptInterface
    public int icon() {
        return AppIcon.current(context);
    }

    @JavascriptInterface
    public void setIcon(int icon) {
        AppIcon.set(context, icon);
    }

    @JavascriptInterface
    public void shareLink(String text) {
        Share.link(context, text);
    }

    @JavascriptInterface
    public void shareFile() {
        Share.file(context);
    }

    @JavascriptInterface
    public String version() {
        return BuildConfig.VERSION_NAME;
    }

    /** Скачивает и ставит APK; о ходе страница узнаёт через window.fxUpdate. */
    @JavascriptInterface
    public void update(String url, String sha256) {
        Updater.update(context, url, sha256);
    }
}
