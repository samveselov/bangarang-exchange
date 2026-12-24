package com.fx.converter;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.content.res.Resources;
import android.graphics.Color;

import net.objecthunter.exp4j.ExpressionBuilder;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.text.DateFormat;
import java.text.NumberFormat;
import java.text.ParseException;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Date;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Курсы и настройки для виджета и быстрого окна (им localStorage страницы недоступен).
 * Страница присылает сюда свои данные через {@link PageBridge}.
 */
final class Rates {

    private static final String API = "https://open.er-api.com/v6/latest/EUR";
    /** Курсы на сервере меняются раз в сутки, чаще раза в час спрашивать незачем. */
    private static final long FRESH_MS = 60 * 60_000L;

    /** Курсы весят 3 КБ; ответ больше мегабайта не дочитываем. */
    private static final int MAX_TEXT = 1 << 20;

    private static final int DEFAULT_COLOR = 0xFF1D2BD8;
    private static final List<String> DEFAULT_SHOWN = Arrays.asList("AMD", "RUB", "USD", "EUR");

    /** Из currencies.json, читается один раз: знаки, запасные курсы и дата, на которую они взяты. */
    private static final Map<String, String> SYMBOLS = new HashMap<>();
    private static final Map<String, Double> BACKUP = new HashMap<>();
    private static String backupDate;

    /** Сколько единиц валюты дают за 1 EUR. Валют, для которых курса нет, здесь тоже нет. */
    final Map<String, Double> perEur = new HashMap<>();
    /** Валюты, выбранные в приложении, в выбранном порядке. */
    final List<String> shown = new ArrayList<>();
    /** Язык, выбранный в приложении: en, ru, hy или fr. */
    final String lang;
    final boolean manual;
    /** Время курса на сервере; 0 — работаем на запасных курсах. */
    final long time;
    /** Последняя попытка обновления не удалась. */
    final boolean failed;
    /** Обновлять курсы самостоятельно, а не только по кнопке. */
    final boolean auto;
    /** Кот в виджете двигается. */
    final boolean anim;
    /** Пара для виджетов «2 валюты» и 1×1; остальные виджеты показывают {@link #shown}. */
    final List<String> pair = new ArrayList<>();
    /** Основной цвет, выбранный в приложении. */
    final int color;
    /** Цвет темы для текста на белом фоне: у светлых тем он темнее самой темы. */
    final int accent;
    /** Тема светлая, и текст на ней тёмный. */
    final boolean darkText;
    /** Второй цвет градиента или null, если тема одноцветная. */
    final Integer color2;
    /** Градиент идёт сверху вниз, а не слева направо. */
    final boolean vertical;

    private final Locale locale;
    /** Ресурсы на языке приложения, а не системы. */
    private final Context local;
    private final NumberFormat numbers;

    private Rates(Context c) {
        readCurrencies(c);
        SharedPreferences p = prefs(c);
        JSONObject own = parse(p.getString("manual", null));
        JSONObject live = parse(p.getString("live", null));
        manual = own != null;
        time = live != null ? p.getLong("time", 0) : 0;
        failed = p.getBoolean("failed", false);
        auto = p.getBoolean("auto", true);
        if (live != null) putRates(perEur, live);
        else perEur.putAll(BACKUP);
        if (manual) putRates(perEur, own);

        JSONObject page = parse(p.getString("page", null));
        if (page == null) page = new JSONObject();
        JSONArray list = page.optJSONArray("shown");
        for (int i = 0; list != null && i < list.length(); i++) show(list.optString(i));
        if (shown.size() < 2) {
            shown.clear();
            for (String code : DEFAULT_SHOWN) show(code);
        }

        String picked = page.optString("lang");
        lang = picked.isEmpty() ? deviceLang() : picked;
        locale = locale(lang);
        Configuration config = new Configuration(c.getResources().getConfiguration());
        config.setLocale(locale);
        local = c.createConfigurationContext(config);
        numbers = NumberFormat.getNumberInstance(locale);
        numbers.setRoundingMode(RoundingMode.HALF_UP);

        JSONArray two = page.optJSONArray("pair");
        for (int i = 0; two != null && i < two.length(); i++) addPair(two.optString(i));
        for (String code : shown) addPair(code);
        anim = page.optBoolean("anim", true);
        Integer main = color(page.optString("color"));
        color = main != null ? main : DEFAULT_COLOR;
        Integer readable = color(page.optString("accent"));
        accent = readable != null ? readable : color;
        darkText = page.optBoolean("ink");
        color2 = page.isNull("color2") ? null : color(page.optString("color2"));
        vertical = "down".equals(page.optString("dir"));
    }

    private static void readCurrencies(Context c) {
        if (backupDate != null) return;
        try (InputStream in = c.getAssets().open("currencies.json")) {
            JSONObject json = new JSONObject(readText(in));
            JSONArray list = json.getJSONArray("list");
            for (int i = 0; i < list.length(); i++) {
                JSONArray item = list.getJSONArray(i);
                SYMBOLS.put(item.getString(0), item.getString(1));
                if (!item.isNull(2)) BACKUP.put(item.getString(0), item.getDouble(2));
            }
            backupDate = json.getString("date");
        } catch (IOException | JSONException e) {
            throw new IllegalStateException(e); // файл лежит в самом приложении
        }
    }

    /** Коды приходят из сети и попадают в разметку страницы: ничего, кроме трёх латинских букв. */
    private static final Pattern CODE = Pattern.compile("[A-Z]{3}");

    private static void putRates(Map<String, Double> out, JSONObject rates) {
        for (Iterator<String> i = rates.keys(); i.hasNext(); ) {
            String code = i.next();
            double v = rates.optDouble(code);
            if (v > 0 && !Double.isInfinite(v) && CODE.matcher(code).matches()) out.put(code, v);
        }
    }

    private void show(String code) {
        if (perEur.containsKey(code) && !shown.contains(code)) shown.add(code);
    }

    /** Основной язык телефона, например "ru". Языки, которых в приложении нет, превращаются в английский. */
    static String deviceLang() {
        String lang = Resources.getSystem().getConfiguration().getLocales().get(0).getLanguage();
        return lang.equals("hyw") ? "hy" : lang; // западноармянский
    }

    private static Locale locale(String lang) {
        switch (lang) {
            case "ru": return new Locale("ru", "RU");
            case "hy": return new Locale("hy", "AM");
            case "fr": return Locale.FRANCE;
            default: return Locale.US;
        }
    }

    private void addPair(String code) {
        if (pair.size() < 2 && shown.contains(code) && !pair.contains(code)) pair.add(code);
    }

    private static Integer color(String hex) {
        try {
            return Color.parseColor(hex);
        } catch (IllegalArgumentException | StringIndexOutOfBoundsException e) {
            return null;
        }
    }

    static synchronized Rates load(Context c) {
        return new Rates(c);
    }

    // ---- обновление

    /** Скачивает курсы. Вызывать не из главного потока. */
    static boolean fetch(Context c) {
        try {
            JSONObject json = new JSONObject(download());
            if (!"success".equals(json.optString("result"))) throw new IOException("bad result");
            long now = System.currentTimeMillis();
            long time = json.optLong("time_last_update_unix") * 1000;
            if (saveLive(c, json.getJSONObject("rates"), time > 0 ? time : now, now)) return true;
        } catch (IOException | JSONException ignored) {
            // Ниже запоминаем, что обновить не удалось
        }
        prefs(c).edit().putBoolean("failed", true).apply();
        return false;
    }

    /** Время из будущего (часы телефона переводили) не считается, иначе старые курсы казались бы свежими. */
    private static long past(long time) {
        return time <= System.currentTimeMillis() ? time : 0;
    }

    /** Пора обновить курсы самим; при выключенном автообновлении — никогда. */
    static boolean isStale(Context c) {
        SharedPreferences p = prefs(c);
        if (!p.getBoolean("auto", true)) return false;
        long age = System.currentTimeMillis() - p.getLong("fetched", 0);
        return p.getBoolean("failed", false) || age < 0 || age > FRESH_MS;
    }

    /** Сохраняет все валюты, которые прислал сервер. */
    private static synchronized boolean saveLive(Context c, JSONObject live, long time, long fetched) {
        Map<String, Double> rates = new HashMap<>();
        putRates(rates, live);
        // Без них ответ считаем испорченным: курсы идут к евро, а в списке по умолчанию нужны хотя бы две валюты
        if (!rates.containsKey("EUR") || !rates.containsKey("USD")) return false;
        prefs(c).edit()
                .putString("live", new JSONObject(rates).toString())
                .putLong("time", time)
                .putLong("fetched", fetched)
                .putBoolean("failed", false)
                .apply();
        return true;
    }

    private static String download() throws IOException {
        HttpURLConnection http = (HttpURLConnection) new URL(API).openConnection();
        http.setConnectTimeout(4000);
        http.setReadTimeout(4000);
        http.setUseCaches(false);
        try (InputStream in = http.getInputStream()) {
            return readText(in);
        } finally {
            http.disconnect();
        }
    }

    private static String readText(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        for (int n; (n = in.read(buf)) > 0; ) {
            out.write(buf, 0, n);
            if (out.size() > MAX_TEXT) throw new IOException("too long");
        }
        return new String(out.toByteArray(), StandardCharsets.UTF_8);
    }

    // ---- обмен со страницей

    /** {r: курсы, t: время курса, f: когда скачали} — в том же виде, в каком их хранит страница. */
    static synchronized String liveForPage(Context c) {
        SharedPreferences p = prefs(c);
        JSONObject live = parse(p.getString("live", null));
        if (live == null) return "null";
        try {
            return new JSONObject().put("r", live)
                    .put("t", p.getLong("time", 0))
                    .put("f", p.getLong("fetched", 0)).toString();
        } catch (JSONException e) {
            return "null";
        }
    }

    /** Настройки телефона с режимом, выбранным в приложении: 1 — светлый, 2 — тёмный, 0 — как на устройстве. */
    static Configuration shade(Context c) {
        Configuration config = new Configuration(c.getResources().getConfiguration());
        JSONObject page = parse(prefs(c).getString("page", null));
        int mode = page == null ? 0 : page.optInt("mode");
        if (mode != 0) {
            config.uiMode = config.uiMode & ~Configuration.UI_MODE_NIGHT_MASK
                    | (mode == 2 ? Configuration.UI_MODE_NIGHT_YES : Configuration.UI_MODE_NIGHT_NO);
        }
        return config;
    }

    static void saveFromPage(Context c, String text) {
        JSONObject in = parse(text);
        if (in == null) return;
        SharedPreferences p = prefs(c);
        JSONObject live = in.optJSONObject("live");
        if (live != null && live.optJSONObject("r") != null
                && past(live.optLong("f")) > past(p.getLong("fetched", 0))) {
            saveLive(c, live.optJSONObject("r"), live.optLong("t"), live.optLong("f"));
        }
        SharedPreferences.Editor e = p.edit();
        JSONObject own = in.optJSONObject("manual");
        if (own != null) e.putString("manual", own.toString());
        else e.remove("manual");

        in.remove("live");
        in.remove("manual");
        boolean auto = in.optBoolean("auto", true);
        boolean changed = auto != p.getBoolean("auto", true);
        e.putBoolean("auto", auto).putString("page", in.toString()).apply();
        if (changed) RatesWidget.schedule(c, auto);
    }

    // ---- пересчёт и вид чисел, как в приложении

    /** Знаки читаются в {@link #load}; у незнакомой валюты вместо знака — код. */
    static String symbol(String code) {
        String symbol = SYMBOLS.get(code);
        return symbol != null ? symbol : code;
    }

    double convert(double amount, String from, String to) {
        return amount / perEur.get(from) * perEur.get(to);
    }

    /** Круглая сумма, за которую дают не меньше 0,1 другой валюты: 1 C$, но 100 ֏. */
    int unit(String from, String to) {
        int unit = 1;
        while (convert(unit, from, to) < 0.1 && unit < 1_000_000) unit *= 10;
        return unit;
    }

    /** Строка на языке приложения. */
    String text(int id, Object... args) {
        return local.getString(id, args);
    }

    String format(double v) {
        double a = Math.abs(v);
        return number(v, a >= 1000 || a == 0 ? 0 : a >= 1 ? 2 : a >= 0.01 ? 4 : significant(a));
    }

    /** Короткий вид для виджета: три значащие цифры, крупные числа целиком. */
    String formatShort(double v) {
        return number(v, Math.max(0, significant(v)));
    }

    /** Сколько знаков после запятой нужно, чтобы показать три значащие цифры. */
    private static int significant(double v) {
        return v > 0 ? 2 - (int) Math.floor(Math.log10(v)) : 0;
    }

    private String number(double v, int digits) {
        numbers.setMaximumFractionDigits(digits);
        return numbers.format(v);
    }

    /** NaN, если введено не число. */
    double parseAmount(String s) {
        s = s.replaceAll("[\\s\\u00a0\\u202f]", "");
        // Запятая разделяет тысячи только в английском, в остальных языках это дробная часть
        return calculate(english() ? s.replace(",", "") : s.replace(',', '.'));
    }

    private static final String GAP = "\\s\\u00a0\\u202f'’", OP = "[-+−*×/÷]", FREE = "[" + GAP + "¤]*",
            NUM = "(?:[0-9][0-9" + GAP + ".,]*|[.,][0-9]+)";
    private static final Pattern NUMBER = Pattern.compile(NUM), SUM = Pattern.compile(
            OP + "?" + FREE + NUM + "(?:" + FREE + OP + FREE + NUM + ")*(?:" + FREE + OP + "$)?");

    /**
     * Вставленная сумма: «12,50 €», «$1,200», «1.234,56», арабские цифры. Лишнее убирает, дробь пишет знаком языка
     * приложения. То же правило на странице: pasted в app.js.
     */
    static String pasted(String text, boolean english) {
        StringBuilder digits = new StringBuilder();
        for (char ch : text.toCharArray()) {
            if (ch >= '٠' && ch <= '٩' || ch >= '۰' && ch <= '۹') digits.append((char) ('0' + (ch & 15)));
            else digits.append(ch == '٫' ? '.' : ch == '٬' ? '\'' : ch);
        }
        String s = digits.toString().replaceAll("\\p{L}+\\.?|\\p{Sc}", "¤");
        Matcher sum = SUM.matcher(s);
        if (!sum.find()) return "";
        boolean front = s.matches("(?s)[^0-9.,]*¤.*");
        Matcher m = NUMBER.matcher(sum.group().replace("¤", ""));
        StringBuffer out = new StringBuffer();
        while (m.find()) {
            String n = m.group().replaceAll("[" + GAP + "]", "");
            int i = Math.max(n.lastIndexOf(','), n.lastIndexOf('.'));
            if (i >= 0) {
                String a = n.substring(0, i), b = n.substring(i + 1);
                // Знак повторяется — это тысячи. Одна запятая и ровно три цифры («1,500») — тысячи в английском и после знака валюты
                boolean thousands = a.indexOf(n.charAt(i)) >= 0 || n.charAt(i) == ',' && (english || front)
                        && a.matches("[1-9][0-9]{0,2}") && b.length() == 3;
                n = a.replaceAll("[.,]", "") + (thousands ? "" : english ? "." : ",") + b;
            }
            m.appendReplacement(out, n);
        }
        return m.appendTail(out).toString().replaceAll("[" + GAP + "]", "");
    }

    /** Число из {@link #format} без разделителей тысяч, чтобы его можно было вставить куда угодно. */
    String plain(String formatted) {
        String s = formatted.replaceAll("[\\s\\u00a0\\u202f]", "");
        return english() ? s.replace(",", "") : s;
    }

    boolean english() {
        return locale == Locale.US;
    }

    static boolean isExpression(String s) {
        return s.matches(".*[+\\-−*×/÷].*");
    }

    /** Число или пример вроде «1200+350»; недописанный знак в конце не мешает. NaN, если посчитать нельзя. */
    static double calculate(String s) {
        s = s.replace('×', '*').replace('÷', '/').replace('−', '-').replaceAll("[+\\-*/]+\\.?$", "");
        if (!s.matches("[0-9.+\\-*/]+")) return Double.NaN;
        try {
            if (!isExpression(s)) return Double.parseDouble(s);
            double v = new ExpressionBuilder(s).build().evaluate();
            if (Math.abs(v) < 1e-9) return 0; // 0,3−0,1−0,2 даёт не ровно ноль
            return Double.isInfinite(v) ? Double.NaN : v;
        } catch (RuntimeException e) { // exp4j так сообщает и об ошибке в примере, и о делении на ноль
            return Double.NaN;
        }
    }

    String status() {
        if (manual) return text(R.string.status_manual);
        if (time == 0) return text(R.string.status_backup, backupDay());
        return text(failed ? R.string.status_offline : R.string.status_live, when());
    }

    /** Короткая подпись для виджета. */
    String shortStatus() {
        if (manual) return text(R.string.status_manual_short);
        if (time == 0) return text(R.string.status_backup_short);
        return when();
    }

    private String when() {
        // У давнего курса вместо времени год, чтобы он не казался сегодняшним
        boolean old = System.currentTimeMillis() - time > 60L * 24 * 3600 * 1000;
        String pattern = english() ? (old ? "MMM d, yyyy" : "MMM d, h:mm a") : (old ? "d MMM yyyy" : "d MMM, HH:mm");
        return new SimpleDateFormat(pattern, locale).format(new Date(time));
    }

    private String backupDay() {
        try {
            Date day = new SimpleDateFormat("yyyy-MM-dd", Locale.US).parse(backupDate);
            return DateFormat.getDateInstance(DateFormat.LONG, locale).format(day);
        } catch (ParseException e) {
            return backupDate;
        }
    }

    private static SharedPreferences prefs(Context c) {
        return c.getApplicationContext().getSharedPreferences("rates", Context.MODE_PRIVATE);
    }

    private static JSONObject parse(String s) {
        if (s == null) return null;
        try {
            return new JSONObject(s);
        } catch (JSONException e) {
            return null;
        }
    }
}
