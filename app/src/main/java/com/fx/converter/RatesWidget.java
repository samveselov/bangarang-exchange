package com.fx.converter;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.appwidget.AppWidgetProviderInfo;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.os.Build;
import android.os.Bundle;
import android.util.SizeF;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Виджеты с курсами. Каждый вид стоит отдельной строкой в списке виджетов Android, поэтому выбирают его там:
 * сам этот класс показывает две валюты, наследники — все, столбик и один курс 1×1.
 */
public class RatesWidget extends AppWidgetProvider {

    /** Все виды в том же порядке, что на странице настроек виджета. */
    static final Class<?>[] TYPES = {RatesWidget.class, AllWidget.class, ColumnWidget.class, SmallWidget.class};

    private static final String ACTION_REFRESH = "com.fx.converter.REFRESH";
    /** Ширины, под которые готовится строка 4×1: чем шире, тем больше колонок. */
    private static final int[] WIDTHS_DP = {150, 250, 330};
    private static final int WIDE_DP = WIDTHS_DP[0];
    /** Высоты строки: совсем низкая, обычная и та, где помещается ещё и время курса. */
    private static final int[] LINES_DP = {40, 56, 74};
    /** Ниже этого в размере 1×1 кот сидит рядом с подписью, а не под числом. */
    private static final int SMALL_TALL_DP = 78;
    /** Поля и кот в строке 4×1 и ширина, меньше которой колонку не делаем. */
    private static final int LINE_SIDES_DP = 80;
    private static final int LINE_COLUMN_DP = 42;
    /** С этой высоты четыре строки читаются без растягивания виджета. */
    private static final int COLUMN_DP = 80;
    /** Чем кот занят: каждый час — следующее. */
    private static final int[][] CATS = {
            {R.drawable.cat_sit_0, R.drawable.cat_sit_1, R.drawable.cat_sit_2,
                    R.drawable.cat_sit_3, R.drawable.cat_sit_4, R.drawable.cat_sit_5},
            {R.drawable.cat_sleep_0, R.drawable.cat_sleep_1, R.drawable.cat_sleep_2,
                    R.drawable.cat_sleep_3, R.drawable.cat_sleep_4, R.drawable.cat_sleep_5},
            {R.drawable.cat_wash_0, R.drawable.cat_wash_1, R.drawable.cat_wash_2,
                    R.drawable.cat_wash_3, R.drawable.cat_wash_4, R.drawable.cat_wash_5},
            {R.drawable.cat_walk_0, R.drawable.cat_walk_1, R.drawable.cat_walk_2,
                    R.drawable.cat_walk_3, R.drawable.cat_walk_4, R.drawable.cat_walk_5},
            {R.drawable.cat_run_0, R.drawable.cat_run_1, R.drawable.cat_run_2,
                    R.drawable.cat_run_3, R.drawable.cat_run_4, R.drawable.cat_run_5}};
    /** Скорость для каждого занятия: у каждой своя разметка. */
    private static final int[] CAT_SPEEDS = {R.layout.widget_cat_calm, R.layout.widget_cat_slow,
            R.layout.widget_cat_calm, R.layout.widget_cat_fast, R.layout.widget_cat_fast};
    private static final int[] FRAMES = {R.id.frame0, R.id.frame1, R.id.frame2,
            R.id.frame3, R.id.frame4, R.id.frame5};
    private static final int[] ROWS = {R.id.row1, R.id.row2, R.id.row3, R.id.row4, R.id.row5};
    private static final int[] CODES = {R.id.code1, R.id.code2, R.id.code3, R.id.code4, R.id.code5};
    private static final int[] VALUES = {R.id.value1, R.id.value2, R.id.value3, R.id.value4, R.id.value5};

    static void updateAll(Context c) {
        updateAll(c, false);
    }

    private static void updateAll(Context c, boolean loading) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        List<Integer> ids = ids(c, m);
        if (ids.isEmpty()) return;
        Rates rates = Rates.load(c);
        for (int id : ids) update(c, m, id, rates, loading);
    }

    /** По расписанию курсы обновляются, только пока на экране есть виджет и включено автообновление. */
    static void schedule(Context c, boolean auto) {
        if (auto && !ids(c, AppWidgetManager.getInstance(c)).isEmpty()) RatesWorker.schedule(c);
        else RatesWorker.cancel(c);
    }

    /** «Остановить» в настройках телефона снимает задания, а вернуть их может только запуск WorkManager. */
    static void revive(Context c) {
        if (ids(c, AppWidgetManager.getInstance(c)).isEmpty()) return;
        schedule(c, Rates.load(c).auto);
        CatWorker.schedule(c);
    }

    private static List<Integer> ids(Context c, AppWidgetManager m) {
        List<Integer> out = new ArrayList<>();
        for (Class<?> type : TYPES) {
            for (int id : m.getAppWidgetIds(new ComponentName(c, type))) out.add(id);
        }
        return out;
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        Rates rates = Rates.load(c);
        schedule(c, rates.auto);
        CatWorker.schedule(c);
        for (int id : ids) update(c, m, id, rates, false);
        if (Rates.isStale(c)) refresh(c);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle options) {
        update(c, m, id, Rates.load(c), false);
    }

    @Override
    public void onDisabled(Context c) {
        // Вызывается отдельно для каждого вида: другие ещё могут стоять на экране
        if (!ids(c, AppWidgetManager.getInstance(c)).isEmpty()) return;
        RatesWorker.cancel(c);
        CatWorker.cancel(c);
    }

    @Override
    public void onReceive(Context c, Intent intent) {
        if (ACTION_REFRESH.equals(intent.getAction())) {
            if (Rates.load(c).offline) {
                updateAll(c);
                return;
            }
            updateAll(c, true);
            refresh(c);
        } else if (Intent.ACTION_LOCALE_CHANGED.equals(intent.getAction())) {
            updateAll(c); // язык «как на устройстве»; ловит только этот класс, обновляются все виды
        } else {
            super.onReceive(c, intent);
        }
    }

    private void refresh(Context c) {
        PendingResult pending = goAsync();
        Thread load = new Thread(() -> {
            Rates.fetch(c);
            updateAll(c);
        });
        load.start();
        new Thread(() -> {
            try {
                load.join(8000); // Android даёт виджету 10 секунд; при Wi-Fi без интернета загрузка дольше
                if (load.isAlive()) updateAll(c);
            } catch (InterruptedException ignored) {
                // Процесс закрывают
            } finally {
                pending.finish();
            }
        }).start();
    }

    private static void update(Context c, AppWidgetManager m, int id, Rates rates, boolean loading) {
        AppWidgetProviderInfo info = m.getAppWidgetInfo(id);
        String type = info != null ? info.provider.getClassName() : "";
        boolean all = type.equals(AllWidget.class.getName());
        boolean column = type.equals(ColumnWidget.class.getName());
        RemoteViews views;
        if (Build.VERSION.SDK_INT >= 31) {
            Map<SizeF, RemoteViews> sizes = new LinkedHashMap<>();
            sizes.put(new SizeF(16, 16), small(c, rates, false));
            sizes.put(new SizeF(16, SMALL_TALL_DP), small(c, rates, true));
            for (int w : WIDTHS_DP) {
                for (int h : LINES_DP) {
                    if (!column || h < LINES_DP[2]) sizes.put(new SizeF(w, h), line(c, rates, w, h, !all && !column));
                }
                // Система берёт ближайший по размеру вид, поэтому столбик нужен для каждой ширины
                if (column) sizes.put(new SizeF(w, COLUMN_DP), column(c, rates, loading));
            }
            views = new RemoteViews(sizes);
        } else {
            // В портретной ориентации размер виджета — это MIN_WIDTH на MAX_HEIGHT
            Bundle options = m.getAppWidgetOptions(id);
            int width = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, WIDE_DP);
            int height = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT);
            if (width < WIDE_DP) views = small(c, rates, height >= SMALL_TALL_DP);
            else views = column && height >= LINES_DP[2]
                    ? column(c, rates, loading) : line(c, rates, width, height, !all && !column);
        }
        m.updateAppWidget(id, views);
    }

    /** Образец для системного окна «Добавить виджет»: в цвете темы и с выбранными валютами. */
    static Bundle preview(Context c, int type) {
        Rates rates = Rates.load(c);
        Bundle extras = new Bundle();
        extras.putParcelable(AppWidgetManager.EXTRA_APPWIDGET_PREVIEW,
                TYPES[type] == SmallWidget.class ? small(c, rates, true)
                        : TYPES[type] == ColumnWidget.class ? column(c, rates, false)
                        : line(c, rates, WIDTHS_DP[2], LINES_DP[2], TYPES[type] == RatesWidget.class));
        return extras;
    }

    /** Один курс: первая валюта пары ко второй. */
    private static RemoteViews small(Context c, Rates rates, boolean tall) {
        String from = rates.pair.get(0);
        String to = rates.pair.get(1);
        int unit = rates.unit(from, to);
        RemoteViews v = new RemoteViews(c.getPackageName(), tall ? R.layout.widget_small : R.layout.widget_small_low);
        v.setTextViewText(R.id.title, money(rates.format(unit), from) + " =");
        v.setTextViewText(R.id.rates, money(rates.formatShort(rates.convert(unit, from, to)), to));
        look(c, v, rates, from);
        return v;
    }

    /** Пара в обе стороны или ровные колонки «код, под ним сумма», где первая — основная валюта. */
    private static RemoteViews line(Context c, Rates rates, int width, int height, boolean pair) {
        List<String> labels = new ArrayList<>();
        List<String> values = new ArrayList<>();
        if (pair) {
            for (int i = 0; i < 2; i++) {
                String from = rates.pair.get(i);
                String to = rates.pair.get(1 - i);
                int unit = rates.unit(from, to);
                labels.add(money(rates.format(unit), from) + " =");
                values.add(money(rates.formatShort(rates.convert(unit, from, to)), to));
            }
        } else {
            int columns = Math.max(2, Math.min(ROWS.length, (width - LINE_SIDES_DP) / LINE_COLUMN_DP));
            List<String> codes = first(rates, columns);
            String base = codes.get(0);
            double sum = sum(rates, base, codes, 1, 0.1);
            for (String code : codes) {
                labels.add(code);
                values.add(rates.formatShort(rates.convert(sum, base, code)));
            }
        }
        RemoteViews v = new RemoteViews(c.getPackageName(), pair ? R.layout.widget_pair : R.layout.widget_line);
        boolean time = height >= LINES_DP[2];
        float size = textSize(values, (width - LINE_SIDES_DP) / values.size() - 4, height - (time ? 14 : 0));
        for (int i = 0; i < (pair ? 2 : ROWS.length); i++) {
            if (i < values.size()) {
                setRow(v, i, labels.get(i), values.get(i));
                v.setTextViewTextSize(VALUES[i], TypedValue.COMPLEX_UNIT_DIP, size);
            } else {
                v.setViewVisibility(ROWS[i], View.GONE);
            }
        }
        if (!pair) {
            v.setInt(ROWS[0], "setBackgroundResource",
                    rates.darkText ? R.drawable.widget_chip_dark : R.drawable.widget_chip);
        }
        v.setViewVisibility(R.id.time, time ? View.VISIBLE : View.GONE);
        v.setTextViewText(R.id.time, rates.shortStatus());
        look(c, v, rates, pair ? rates.pair.get(0) : rates.shown.get(0));
        return v;
    }

    /** Один размер для всех чисел строки: чтобы самое длинное влезло в колонку, а подпись и число — в высоту. */
    private static float textSize(List<String> values, int columnDp, int heightDp) {
        Paint paint = new Paint();
        paint.setTypeface(Typeface.DEFAULT_BOLD);
        paint.setTextSize(100);
        float widest = 1;
        for (String value : values) widest = Math.max(widest, paint.measureText(value) / 100);
        return Math.max(9, Math.min(22, Math.min(columnDp / widest, (heightDp - 12 - 14) / 1.2f)));
    }

    /** Четыре валюты друг под другом: первая — сумма, остальные — сколько это в них. */
    private static RemoteViews column(Context c, Rates rates, boolean loading) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_column);
        List<String> codes = first(rates, 4);
        String base = codes.get(0);
        double sum = sum(rates, base, codes, 100, 1);
        int row = 0;
        for (String code : codes) {
            setRow(v, row++, code, beside(rates.format(rates.convert(sum, base, code)), code));
        }
        // Если в приложении включено меньше четырёх валют, лишние строки убираем
        for (; row < 4; row++) v.setViewVisibility(ROWS[row], View.GONE);
        finish(c, v, rates, loading);
        return v;
    }

    /** Первые валюты главного экрана приложения. */
    private static List<String> first(Rates rates, int count) {
        return rates.shown.subList(0, Math.min(rates.shown.size(), count));
    }

    /** Круглая сумма от start и выше, за которую дают не меньше least каждой валюты. */
    private static double sum(Rates rates, String base, List<String> codes, double start, double least) {
        double sum = start;
        for (String code : codes) {
            while (rates.convert(sum, base, code) < least && sum < 1_000_000) sum *= 10;
        }
        return sum;
    }

    /** Цвет, кот и нажатие — общее для всех видов; from — валюта, с которой откроется быстрое окно. */
    private static void look(Context c, RemoteViews v, Rates rates, String from) {
        v.setInt(android.R.id.background, "setColorFilter", rates.color);
        // Второй цвет лежит поверх первого и плавно проявляется от прозрачного: вместе это градиент
        v.setViewVisibility(R.id.fade, rates.color2 != null ? View.VISIBLE : View.GONE);
        if (rates.color2 != null) {
            v.setImageViewResource(R.id.fade,
                    rates.vertical ? R.drawable.widget_fade_down : R.drawable.widget_fade_right);
            v.setInt(R.id.fade, "setColorFilter", rates.color2);
        }
        // Каких-то из этих строк в разметке может не быть: такие RemoteViews пропускает
        int text = c.getColor(rates.darkText ? R.color.on_light : R.color.on_dark);
        v.setTextColor(R.id.title, text);
        v.setTextColor(R.id.rates, text);
        v.setTextColor(R.id.time, text);
        for (int i = 0; i < ROWS.length; i++) {
            v.setTextColor(CODES[i], text);
            v.setTextColor(VALUES[i], text);
        }
        v.setInt(R.id.refresh, "setColorFilter", text);
        v.removeAllViews(R.id.cat);
        v.addView(R.id.cat, cat(c, rates.anim));
        v.setOnClickPendingIntent(R.id.widget, openQuick(c, from));
    }

    /**
     * Кот отдельной разметкой: кадры листает сам главный экран, приложение для этого не просыпается.
     * Неподвижному коту ViewFlipper не ставим совсем: даже скрытый он продолжал бы тикать.
     */
    private static RemoteViews cat(Context c, boolean anim) {
        int pose = (int) (System.currentTimeMillis() / 3_600_000L % CATS.length);
        RemoteViews v = new RemoteViews(c.getPackageName(), anim ? CAT_SPEEDS[pose] : R.layout.widget_cat_still);
        for (int i = 0; i < (anim ? FRAMES.length : 1); i++) v.setImageViewResource(FRAMES[i], CATS[pose][i]);
        return v;
    }

    /** Время, кнопка обновления и нажатие на виджет. */
    private static void finish(Context c, RemoteViews v, Rates rates, boolean loading) {
        v.setTextViewText(R.id.time, loading ? rates.text(R.string.updating) : rates.shortStatus());
        v.setContentDescription(R.id.refresh, rates.text(R.string.refresh));
        v.setViewVisibility(R.id.refresh, rates.offline ? View.INVISIBLE : View.VISIBLE); // спросить разрешение виджет не может
        v.setOnClickPendingIntent(R.id.refresh, PendingIntent.getBroadcast(c, 0,
                new Intent(c, RatesWidget.class).setAction(ACTION_REFRESH)
                        .addFlags(Intent.FLAG_RECEIVER_FOREGROUND),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
        look(c, v, rates, rates.shown.get(0));
    }

    private static void setRow(RemoteViews v, int row, String left, String right) {
        v.setViewVisibility(ROWS[row], View.VISIBLE);
        v.setTextViewText(CODES[row], left);
        v.setTextViewText(VALUES[row], right);
    }

    private static String money(String number, String code) {
        return number + '\u00a0' + Rates.symbol(code);
    }

    /** Сумма рядом с кодом валюты: если своего знака у неё нет, код не повторяем. */
    private static String beside(String number, String code) {
        return Rates.symbol(code).equals(code) ? number : money(number, code);
    }

    private static PendingIntent openQuick(Context c, String from) {
        return PendingIntent.getActivity(c, from.hashCode(),
                new Intent(c, QuickConvertActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                        .putExtra(QuickConvertActivity.EXTRA_FROM, from),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }
}
