package com.fx.converter;

import android.content.Context;
import android.os.SystemClock;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.system.ErrnoException;
import android.system.Os;
import android.system.OsConstants;
import android.util.Log;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.File;
import java.io.FileDescriptor;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.Key;
import java.security.KeyStore;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Arrays;

import javax.crypto.AEADBadTagException;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/**
 * Копилка на диске: зашифрованный файл и ПИН-код. Записи для этого класса просто строка, что в них, знает только страница.
 * <p>
 * Ключ телефона не покидает Android Keystore, из него и соли файла получаются два ключа: для верхней части (валюты итога и
 * переключатели, видны до ПИН-кода) и для записей (с ПИН-кодом он входит в вычисление). Файл лежит там, откуда Android не делает
 * резервных копий. В журнал уходит только имя ошибки.
 */
final class Piggy {

    /** Экран, который показывает копилку. */
    interface Window {
        /** Запретить снимки и показ в «Недавних». С true возвращается, когда запрет уже действует. */
        void secure(boolean on);
    }

    private static final String KEY = "piggy";
    private static final int FORMAT = 1;
    private static final int HASH = 32;
    private static final int SALT = 16;
    private static final int NONCE = 12;
    private static final int LIMIT = 8 << 20;

    /** Ошибок без паузы и сами паузы: каждая следующая ошибка даёт следующую паузу, последняя повторяется, секунды. */
    private static final int FREE = 5;
    private static final int[] PAUSE = {30, 60, 300, 900};

    /** Чья сейчас копилка. Экран пересоздали: прежний, пока его не убрали, уже ничего не прочтёт и не запишет. */
    private static Piggy owner;

    /** Недописанное окно с деньгами: переживает закрытие копилки, но не приложения. Отдаётся один раз после верного кода. */
    private static String draft = "";

    /** Файл рассыпался, или ключа к нему больше нет. Записи при этом никто не трогает. */
    private static final class Broken extends Exception {
        Broken(String why) {
            super(why);
        }
    }

    /** Файл записала более новая версия приложения. */
    private static final class Newer extends Exception {
    }

    /** Прочитанный файл: части ещё зашифрованы. */
    private static final class Box {
        boolean pin;
        byte[] salt;
        byte[] top;
        byte[] body;
    }

    private final File dir;
    private final Window window;

    private Box box;          // что лежит в файле; null, если файла нет
    private byte[] topKey;
    private byte[] bodyKey;
    private boolean opened;   // записи отданы странице, и только поверх них она может писать
    private long number;      // номер их версии
    private boolean gone;     // стёрли: до новой страницы ничего не пишем

    Piggy(Context context, Window window) {
        this.dir = context.getNoBackupFilesDir();
        this.window = window;
    }

    /** Все действия страницы. Ответ всегда JSON, поле s говорит, чем кончилось. */
    String call(String what, String a, String b, String c) {
        synchronized (Piggy.class) {
            return act(what, a, b, c);
        }
    }

    private String act(String what, String a, String b, String c) {
        try {
            if (what.equals("look")) {
                owner = this;
                gone = false;
                return look();
            }
            if (owner != this) {
                shut();
                return said("shut");
            }
            switch (what) {
                case "open":
                    return open(a);
                case "save":
                    return save(a, Long.parseLong(b), c);
                case "view":
                    return view(a);
                case "code":
                    return code(a, b);
                case "guard":
                    return guard(a, "1".equals(b), c);
                case "over":
                    return over();
                case "wipe":
                    erase();
                    return said("ok");
                case "draft":
                    draft = a.length() < 4000 ? a : "";
                    return said("ok");
                case "shut":
                    shut();
                    return said("ok");
                default:
                    return said("fail");
            }
        } catch (Newer e) {
            return said("new");
        } catch (Broken e) {
            Log.w("Piggy", what + ": " + e.getMessage());
            return said("broken");
        } catch (Exception e) {
            Log.w("Piggy", what + ": " + e.getClass().getSimpleName());
            return said(full(e) ? "full" : "fail");
        }
    }

    // ---- что делает страница

    /** Новая страница или просто взгляд со стороны: копилка закрывается, отвечаем тем, что видно без кода. */
    private String look() throws Exception {
        shut();
        return there() ? state() : said("none");
    }

    /** Открывает: без кода пустая строка. */
    private String open(String pin) throws Exception {
        if (gone) return said("shut");
        if (!there()) {
            if (!ready()) return said("nokey");
            opened = true;
            return opened("");
        }
        String no = enter(pin);
        if (no != null) return no;
        opened = true;
        ByteBuffer in = ByteBuffer.wrap(decrypt(bodyKey, box, "body", box.body));
        number = in.getLong();
        byte[] text = new byte[in.remaining()];
        in.get(text);
        return opened(new String(text, StandardCharsets.UTF_8));
    }

    /** Записи целиком и то, что видно без кода. Только после open, и только поверх той версии, которую страница видела. */
    private String save(String body, long from, String view) throws Exception {
        if (gone || !opened) return said("shut");
        if (from != number) return said("stale");
        if (box == null) start(view);
        JSONObject top = top().put("view", view);
        write(box.pin, box.salt, topKey, top.toString(), bodyKey, records(from + 1, body), null);
        number = from + 1;
        return new JSONObject().put("s", "ok").put("n", number).toString();
    }

    /** Валюты итога и выбор курса: меняются и без кода, записи остаются как были. */
    private String view(String view) throws Exception {
        if (gone) return said("shut");
        if (!there()) {
            if (!ready()) return said("nokey");
            start(view);
            return said("ok");
        }
        write(box.pin, box.salt, topKey, top().put("view", view).toString(), null, null, box.body);
        return said("ok");
    }

    /** Включить, сменить или отключить код: что пусто, того нет. Новый принимается только вместе с верным прежним. */
    private String code(String old, String now) throws Exception {
        if (gone || !now.isEmpty() && !now.matches("[0-9]{4}")) return said("fail");
        if (!there()) {
            if (!ready()) return said("nokey");
            start("");
        }
        String no = enter(old);
        if (no != null) return no;
        boolean pin = !now.isEmpty();
        JSONObject top = top();
        // С кодом сразу включаются обе защиты; «чужие глаза» после отключения кода возвращаются к тому, что было
        if (pin && !box.pin) top.put("eyes0", top.getBoolean("eyes")).put("eyes", true).put("guess", true);
        if (!pin) top.put("eyes", top.getBoolean("eyes") && top.getBoolean("eyes0"));
        Box to = new Box();
        to.pin = pin;
        to.salt = random(SALT);
        byte[] topTo = stretch("top", to.salt, "");
        byte[] bodyTo = bodyKey(to, now);
        write(pin, to.salt, topTo, top.toString(), bodyTo, decrypt(bodyKey, box, "body", box.body), null);
        topKey = topTo;
        bodyKey = opened ? bodyTo : null;
        trial().delete();
        if (opened) window.secure(top.getBoolean("eyes"));
        return state();
    }

    /** Переключатели «защита от подбора» и «от чужих глаз». Выключить их при включённом коде можно только с кодом. */
    private String guard(String name, boolean on, String pin) throws Exception {
        if (gone || !name.equals("guess") && !name.equals("eyes")) return said("fail");
        if (!there()) {
            if (!ready()) return said("nokey");
            start("");
        }
        if (box.pin && !on) {
            String no = enter(pin);
            if (no != null) return no;
            if (!opened) bodyKey = null;
        }
        write(box.pin, box.salt, topKey, top().put(name, on).toString(), null, null, box.body);
        if (name.equals("eyes") && opened) window.secure(on);
        return state();
    }

    /** Файл не читается, и человек решил начать заново: прежний остаётся рядом до стирания копилки. */
    private String over() throws Exception {
        shut();
        if (!ready()) return said("nokey"); // ключ не отвечает: файл не трогаем, может, он ещё откроется
        if (file().exists()) Os.rename(file().getPath(), new File(dir, "piggy.broken").getPath());
        trial().delete();
        return open("");
    }

    /** Сначала файлы, потом ключ: оборвалось на середине, и без файла ключ уже ни к чему не подходит. */
    void wipe() {
        synchronized (Piggy.class) {
            erase();
        }
    }

    private void erase() {
        shut();
        gone = true;
        draft = "";
        for (String name : new String[]{"piggy", "piggy.new", "piggy.try", "piggy.try.new", "piggy.broken"}) {
            new File(dir, name).delete();
        }
        try {
            KeyStore store = store();
            if (store.containsAlias(KEY)) store.deleteEntry(KEY);
        } catch (Exception e) {
            Log.w("Piggy", "ключ: " + e.getClass().getSimpleName());
        }
    }

    private void shut() {
        if (bodyKey != null) Arrays.fill(bodyKey, (byte) 0);
        bodyKey = null;
        topKey = null;
        box = null;
        opened = false;
        number = 0;
        window.secure(false);
    }

    // ---- ответы странице

    private static String said(String s) {
        return "{\"s\":\"" + s + "\"}";
    }

    /** То, что видно без кода. */
    private String state() throws Exception {
        JSONObject top = top();
        long[] t = tries();
        return new JSONObject().put("s", "ok").put("pin", box.pin).put("guess", top.getBoolean("guess"))
                .put("eyes", top.getBoolean("eyes")).put("eyes0", top.getBoolean("eyes0")).put("view", top.getString("view"))
                .put("wait", box.pin && top.getBoolean("guess") ? left(t) : 0).put("left", FREE - t[0]).toString();
    }

    private String opened(String body) throws Exception {
        if (box != null && top().getBoolean("eyes")) window.secure(true); // раньше, чем суммы попадут на экран
        String kept = draft;
        draft = "";
        JSONObject out = new JSONObject(box == null ? said("ok") : state());
        return out.put("body", body).put("n", number).put("draft", kept).toString();
    }

    // ---- ПИН-код

    /** Подходит ли код (без кода пустая строка). Да: ключ записей в bodyKey, ответ null. Нет: готовый ответ странице. */
    private String enter(String pin) throws Exception {
        if (!box.pin) {
            bodyKey = bodyKey(box, "");
            try {
                decrypt(bodyKey, box, "body", box.body);
                return null;
            } catch (AEADBadTagException e) {
                throw new Broken("записи");
            }
        }
        boolean guess = top().getBoolean("guess");
        long[] t = tries();
        if (guess && left(t) > 0) return new JSONObject().put("s", "wait").put("wait", left(t)).toString();
        long[] was = t.clone();
        if (guess) { // сначала засчитать на диске, потом проверять: иначе приложение закрывали бы, не дав записать ошибку
            t[0]++;
            t[1] = SystemClock.elapsedRealtime();
            t[2] = t[0] < FREE ? 0 : PAUSE[(int) Math.min(PAUSE.length - 1, t[0] - FREE)] * 1000L;
            keep(t);
        }
        byte[] key = null;
        try {
            key = bodyKey(box, pin);
            if (!fits(key)) {
                byte[] again = bodyKey(box, pin);
                if (Arrays.equals(key, again)) {
                    return new JSONObject().put("s", "bad").put("wait", guess ? left(t) : 0).put("left", FREE - t[0]).toString();
                }
                key = again; // ключ телефона отвечает по-разному: виноват не человек
                if (!fits(key)) throw new GeneralSecurityException("HMAC");
            }
        } catch (Exception e) {
            if (guess) keep(was);
            throw e;
        }
        bodyKey = key;
        trial().delete();
        return null;
    }

    private boolean fits(byte[] key) throws GeneralSecurityException {
        try {
            decrypt(key, box, "body", box.body);
            return true;
        } catch (AEADBadTagException e) {
            return false;
        }
    }

    private File trial() {
        return new File(dir, "piggy.try");
    }

    /** {ошибок, когда началась пауза, сколько длится, мс}. Часы те, что идут с включения телефона: их не переведёшь. */
    private long[] tries() throws IOException, ErrnoException {
        if (!trial().exists()) return new long[3];
        long now = SystemClock.elapsedRealtime();
        long[] t;
        try {
            String[] x = new String(all(trial()), StandardCharsets.US_ASCII).trim().split(" ");
            t = new long[]{Long.parseLong(x[0]), Long.parseLong(x[1]), Long.parseLong(x[2])};
            if (x.length != 3 || t[0] < 0 || t[0] > 1000000 || t[2] < 0 || t[2] > 900000) throw new NumberFormatException();
        } catch (RuntimeException e) { // испорчен: одна самая длинная пауза
            t = new long[]{FREE + PAUSE.length, now, 900000};
            keep(t);
        }
        if (now < t[1]) { // телефон перезагрузили, часы пошли с нуля: пауза начинается заново
            t[1] = now;
            keep(t);
        }
        return t;
    }

    private void keep(long[] t) throws IOException, ErrnoException {
        File to = new File(dir, "piggy.try.new");
        put(to, (t[0] + " " + t[1] + " " + t[2]).getBytes(StandardCharsets.US_ASCII));
        Os.rename(to.getPath(), trial().getPath());
    }

    /** Сколько секунд паузы осталось. */
    private static long left(long[] t) {
        return Math.max(0, (t[1] + t[2] - SystemClock.elapsedRealtime() + 999) / 1000);
    }

    // ---- файл: формат, есть ли код, соль, верхняя часть, записи, сумма

    private File file() {
        return new File(dir, "piggy");
    }

    private static JSONObject fresh() throws JSONException {
        return new JSONObject().put("view", "").put("guess", true).put("eyes", false).put("eyes0", false);
    }

    private JSONObject top() throws Exception {
        try {
            return new JSONObject(new String(decrypt(topKey, box, "top", box.top), StandardCharsets.UTF_8));
        } catch (AEADBadTagException | JSONException e) {
            throw new Broken("верхняя часть");
        }
    }

    /** Первый файл этой копилки, без кода и без записей. Ключ телефона уже проверен. */
    private void start(String view) throws Exception {
        Box to = new Box();
        to.salt = random(SALT);
        byte[] top = stretch("top", to.salt, "");
        byte[] body = bodyKey(to, "");
        write(false, to.salt, top, fresh().put("view", view).toString(), body, records(0, ""), null);
        topKey = top;
        bodyKey = opened ? body : null;
    }

    /** Файл есть, и он прочитан. */
    private boolean there() throws Exception {
        if (box == null && file().exists()) load();
        return box != null;
    }

    /** Читает файл и сверяет, что верхняя часть открывается. Хранилище ключей иногда отвечает не сразу, поэтому три раза. */
    private void load() throws Exception {
        for (int i = 1; ; i++) {
            try {
                Box b = parse(all(file()));
                byte[] key = stretch("top", b.salt, "");
                decrypt(key, b, "top", b.top);
                box = b;
                topKey = key;
                return;
            } catch (Newer e) {
                throw e;
            } catch (Exception e) {
                if (i == 3) throw e instanceof Broken ? e : new Broken(e.getClass().getSimpleName());
                Thread.sleep(150);
            }
        }
    }

    private static Box parse(byte[] all) throws Exception {
        if (all.length > 0 && all[0] > FORMAT) throw new Newer();
        if (all.length < HASH + 2 + SALT || all[0] != FORMAT) throw new Broken("размер");
        int size = all.length - HASH;
        MessageDigest sum = MessageDigest.getInstance("SHA-256");
        sum.update(all, 0, size);
        if (!Arrays.equals(sum.digest(), Arrays.copyOfRange(all, size, all.length))) throw new Broken("сумма");
        DataInputStream in = new DataInputStream(new ByteArrayInputStream(all, 1, size - 1));
        Box b = new Box();
        b.pin = in.readBoolean();
        b.salt = new byte[SALT];
        in.readFully(b.salt);
        b.top = part(in);
        b.body = part(in);
        return b;
    }

    private static byte[] part(DataInputStream in) throws Exception {
        int n = in.readInt();
        if (n < NONCE + 16 || n > in.available()) throw new Broken("часть");
        byte[] x = new byte[n];
        in.readFully(x);
        return x;
    }

    private static byte[] records(long n, String body) {
        byte[] text = body.getBytes(StandardCharsets.UTF_8);
        return ByteBuffer.allocate(8 + text.length).putLong(n).put(text).array();
    }

    /**
     * Пишет рядом, читает обратно, расшифровывает и только потом заменяет. Любая ошибка до замены: прежний файл цел.
     * body пусто: записи не меняются, их прежняя зашифрованная часть переносится как есть.
     */
    private void write(boolean pin, byte[] salt, byte[] topKey, String top, byte[] bodyKey, byte[] body, byte[] asWas)
            throws Exception {
        Box b = new Box();
        b.pin = pin;
        b.salt = salt;
        b.top = encrypt(topKey, b, "top", top.getBytes(StandardCharsets.UTF_8));
        b.body = body == null ? asWas : encrypt(bodyKey, b, "body", body);
        ByteArrayOutputStream bytes = new ByteArrayOutputStream(b.body.length + 512);
        DataOutputStream out = new DataOutputStream(bytes);
        out.writeByte(FORMAT);
        out.writeBoolean(pin);
        out.write(salt);
        for (byte[] x : new byte[][]{b.top, b.body}) {
            out.writeInt(x.length);
            out.write(x);
        }
        out.write(MessageDigest.getInstance("SHA-256").digest(bytes.toByteArray()));
        File to = new File(dir, "piggy.new");
        try {
            put(to, bytes.toByteArray());
            Box back = parse(all(to));
            if (!Arrays.equals(decrypt(topKey, back, "top", back.top), top.getBytes(StandardCharsets.UTF_8))
                    || !(body == null ? Arrays.equals(back.body, asWas)
                    : Arrays.equals(decrypt(bodyKey, back, "body", back.body), body))) throw new IOException("сверка");
            Os.rename(to.getPath(), file().getPath());
        } catch (Exception e) {
            to.delete();
            throw e;
        }
        try { // чтобы замену не отменило внезапное выключение
            FileDescriptor d = Os.open(dir.getPath(), OsConstants.O_RDONLY, 0);
            try {
                Os.fsync(d);
            } finally {
                Os.close(d);
            }
        } catch (ErrnoException e) {
            Log.w("Piggy", "папка: " + e.getClass().getSimpleName());
        }
        box = b;
    }

    private static void put(File to, byte[] data) throws IOException {
        try (FileOutputStream out = new FileOutputStream(to)) {
            out.write(data);
            out.getFD().sync();
        }
    }

    private static byte[] all(File from) throws IOException {
        if (from.length() > LIMIT) throw new IOException("размер");
        ByteArrayOutputStream out = new ByteArrayOutputStream((int) from.length() + 1);
        byte[] buffer = new byte[16384];
        try (InputStream in = new FileInputStream(from)) {
            for (int n; (n = in.read(buffer)) > 0; ) out.write(buffer, 0, n);
        }
        return out.toByteArray();
    }

    /** Ошибка из-за того, что в телефоне нет места. */
    private static boolean full(Throwable e) {
        for (; e != null; e = e.getCause()) {
            if (e instanceof ErrnoException && ((ErrnoException) e).errno == OsConstants.ENOSPC) return true;
        }
        return false;
    }

    // ---- шифр

    private static byte[] random(int n) {
        byte[] x = new byte[n];
        new SecureRandom().nextBytes(x);
        return x;
    }

    private static KeyStore store() throws GeneralSecurityException, IOException {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        return store;
    }

    /**
     * Ключ телефона есть и считает верно. На части телефонов с Android 8–10 он отвечает ошибкой или чужим числом: там копилку не
     * заводим, чтобы записи не оказались закрыты навсегда. Годный ключ не меняем, к нему подходит и отложенный испорченный файл.
     */
    private boolean ready() {
        for (int i = 0; i < 2; i++) {
            try {
                if (!store().containsAlias(KEY)) {
                    KeyGenerator maker = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_HMAC_SHA256, "AndroidKeyStore");
                    maker.init(new KeyGenParameterSpec.Builder(KEY, KeyProperties.PURPOSE_SIGN).build());
                    maker.generateKey();
                }
                byte[] salt = random(SALT);
                if (Arrays.equals(stretch("test", salt, ""), stretch("test", salt, ""))) return true;
            } catch (Exception e) {
                Log.w("Piggy", "проверка ключа: " + e.getClass().getSimpleName());
            }
        }
        return false;
    }

    private static byte[] bodyKey(Box b, String pin) throws Exception {
        return stretch(b.pin ? "pin" : "open", b.salt, b.pin ? pin : "");
    }

    /** Ключ одной части: HMAC ключом телефона от её имени, соли и кода. Каждый раз ключ берётся из хранилища заново. */
    private static byte[] stretch(String part, byte[] salt, String pin) throws Exception {
        Key key = store().getKey(KEY, null);
        if (key == null) throw new Broken("ключа нет");
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(key);
        mac.update(("piggy1|" + part + "|").getBytes(StandardCharsets.UTF_8));
        mac.update(salt);
        mac.update(pin.getBytes(StandardCharsets.UTF_8));
        byte[] x = mac.doFinal();
        if (x.length != HASH) throw new GeneralSecurityException("HMAC");
        return x;
    }

    private static byte[] encrypt(byte[] key, Box b, String part, byte[] plain) throws GeneralSecurityException {
        byte[] nonce = random(NONCE);
        byte[] x = aes(Cipher.ENCRYPT_MODE, key, nonce, b, part).doFinal(plain);
        return ByteBuffer.allocate(NONCE + x.length).put(nonce).put(x).array();
    }

    private static byte[] decrypt(byte[] key, Box b, String part, byte[] x) throws GeneralSecurityException {
        return aes(Cipher.DECRYPT_MODE, key, Arrays.copyOf(x, NONCE), b, part).doFinal(x, NONCE, x.length - NONCE);
    }

    /** Формат, наличие кода, соль и имя части подписаны вместе с содержимым: переставить их нельзя. */
    private static Cipher aes(int mode, byte[] key, byte[] nonce, Box b, String part) throws GeneralSecurityException {
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(mode, new SecretKeySpec(key, "AES"), new GCMParameterSpec(128, nonce));
        c.updateAAD(new byte[]{FORMAT, (byte) (b.pin ? 1 : 0)});
        c.updateAAD(b.salt);
        c.updateAAD(part.getBytes(StandardCharsets.UTF_8));
        return c;
    }
}
