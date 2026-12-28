package com.fx.converter;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.os.Build;
import android.os.SystemClock;
import android.webkit.JavascriptInterface;

import org.json.JSONObject;

import java.util.Locale;

/** Мост со страницей: в JavaScript доступен как window.FxNative. */
final class PageBridge {

    private final Context context;
    private final Runnable onSettings;
    private final Files files;
    private final Piggy piggy;

    /** Окна выбора файла и кэш страницы есть только у экрана. Вызывается не в главном потоке. */
    interface Files {
        void save(String name, String text);

        void open();

        void forget();

        void restart();
    }

    /** onSettings вызывается не в главном потоке, когда страница прислала новые настройки. */
    PageBridge(Context context, Runnable onSettings, Files files, Piggy.Window window) {
        this.context = context.getApplicationContext();
        this.onSettings = onSettings;
        this.files = files;
        this.piggy = new Piggy(this.context, window); // свой у каждого экрана: пересоздали экран, и копилка закрыта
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

    /** Копилка: что сделать и до трёх значений к этому, см. {@link Piggy#call}. */
    @JavascriptInterface
    public String piggy(String what, String a, String b, String c) {
        return piggy.call(what, a, b, c);
    }

    /** Миллисекунды с включения телефона, сон тоже считается: перевод часов на них не действует. */
    @JavascriptInterface
    public double ticks() {
        return SystemClock.elapsedRealtime();
    }

    /** Расчёт из быстрого окна. Страница забирает его один раз: при запуске, при возвращении на экран или в fxTake. */
    static void hand(Context c, String code, String text) {
        String in = "{\"c\":" + JSONObject.quote(code) + ",\"x\":" + JSONObject.quote(text)
                + ",\"t\":" + System.currentTimeMillis() + "}";
        c.getSharedPreferences("page", Context.MODE_PRIVATE).edit().putString("fx-in", in).apply();
    }

    /** Считает пример из поля суммы, дробная часть через точку. */
    @JavascriptInterface
    public double calc(String expression) {
        return Rates.calculate(expression);
    }

    @JavascriptInterface
    public boolean canPin() {
        return AppWidgetManager.getInstance(context).isRequestPinAppWidgetSupported();
    }

    /** Предлагает добавить на главный экран виджет вида {@link RatesWidget#TYPES}[type]. */
    @JavascriptInterface
    public void pinWidget(int type) {
        if (canPin() && type >= 0 && type < RatesWidget.TYPES.length) {
            AppWidgetManager.getInstance(context).requestPinAppWidget(
                    new ComponentName(context, RatesWidget.TYPES[type]), RatesWidget.preview(context, type), null);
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

    /** Версия Android и модель: для письма о проблеме, человек видит их до отправки. */
    @JavascriptInterface
    public String phone() {
        String maker = Build.MANUFACTURER, model = Build.MODEL;
        boolean named = model.toLowerCase(Locale.ROOT).startsWith(maker.toLowerCase(Locale.ROOT));
        return "Android " + Build.VERSION.RELEASE + ", " + (named ? model : maker + " " + model);
    }

    /** Открывает почтовую программу с готовым письмом: link — вся ссылка mailto. false: такой программы нет. */
    @JavascriptInterface
    public boolean mail(String link, String subject, String text) {
        return link.startsWith("mailto:") && Share.mail(context, link, subject, text);
    }

    @JavascriptInterface
    public String version() {
        return BuildConfig.VERSION_NAME;
    }

    /** Предлагает сохранить настройки файлом: место человек выбирает в системном окне. */
    @JavascriptInterface
    public void saveFile(String name, String text) {
        files.save(name, text);
    }

    @JavascriptInterface
    public void sendFile(String name, String text) {
        Share.settings(context, name, text);
    }

    /** Предлагает выбрать файл настроек; прочитанное страница забирает через takeFile. */
    @JavascriptInterface
    public void openFile() {
        files.open();
    }

    /** Текст выбранного файла, один раз, или null. */
    @JavascriptInterface
    public String takeFile() {
        return SettingsFile.take();
    }

    /** Стирает всё, что приложение хранит вне самой страницы. Значок и виджеты остаются на своих местах. */
    @JavascriptInterface
    public void wipe() {
        piggy.wipe();
        for (String name : new String[]{"page", "rates", "quick"}) {
            context.getSharedPreferences(name, Context.MODE_PRIVATE).edit().clear().commit();
        }
        SettingsFile.clean(context);
        files.forget();
        RatesWidget.schedule(context, true); // автообновление снова включено, как в новом приложении
        RatesWidget.updateAll(context);
        files.restart(); // остальное дотирает Wipe
    }

    /** Скачивает и ставит APK; о ходе страница узнаёт через window.fxUpdate. */
    @JavascriptInterface
    public void update(String url, String sha256) {
        Updater.update(context, url, sha256);
    }
}
