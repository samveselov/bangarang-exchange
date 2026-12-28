package com.fx.converter;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.util.Log;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

/**
 * Настройки в файл и обратно. Файл человек выбирает сам в системном окне, поэтому разрешение на файлы приложению не нужно.
 * Что внутри, решает и проверяет страница.
 */
final class SettingsFile {

    static final int SAVE = 1;
    static final int OPEN = 2;

    private static final int MAX = 4 << 20; // копия копилки с двумя тысячами записей не помещается в один мегабайт

    /** Прочитанный файл ждёт страницу: пока было открыто системное окно, её могли выгрузить. */
    private static String taken;

    private SettingsFile() {
    }

    static synchronized String take() {
        String text = taken;
        taken = null;
        return text;
    }

    private static synchronized void put(String text) {
        taken = text;
    }

    /** Пока человек выбирает место, текст лежит на диске: приложение за это время могут закрыть. */
    private static File draft(Context c) {
        return new File(c.getCacheDir(), "settings.json");
    }

    /** Открывает системное окно «Сохранить». Ложь, если такого окна в телефоне нет или текст не записался. */
    static boolean askWhere(Activity a, String name, String text) {
        try (OutputStream out = new FileOutputStream(draft(a))) {
            out.write(text.getBytes(StandardCharsets.UTF_8));
        } catch (IOException e) {
            Log.w("SettingsFile", "черновик", e);
            return false;
        }
        return start(a, new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("application/json")
                .putExtra(Intent.EXTRA_TITLE, name), SAVE);
    }

    /** Тип любой: мессенджеры отдают .json под разными типами, и нужный файл оказался бы серым. */
    static boolean askWhich(Activity a) {
        return start(a, new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*"), OPEN);
    }

    private static boolean start(Activity a, Intent intent, int request) {
        try {
            a.startActivityForResult(intent.addCategory(Intent.CATEGORY_OPENABLE), request);
            return true;
        } catch (ActivityNotFoundException e) {
            return false;
        }
    }

    /**
     * Вызывать не из главного потока: файл может лежать в облаке. Ответ для страницы: saved; unsure, если записалось, но
     * прочитать обратно и сверить не дали; error.
     */
    static String save(Context c, Uri to) {
        File from = draft(c);
        try (InputStream in = new FileInputStream(from);
             OutputStream out = c.getContentResolver().openOutputStream(to, "wt")) {
            if (out == null) throw new FileNotFoundException();
            if (!copy(in, out)) throw new IOException("размер");
            out.close(); // облако дописывает файл при закрытии
            return check(c, to, from);
        } catch (IOException | RuntimeException e) { // RuntimeException: так отвечают чужие хранилища
            Log.w("SettingsFile", "не сохранён", e);
            return "error";
        } finally {
            from.delete();
        }
    }

    private static String check(Context c, Uri to, File from) throws IOException {
        ByteArrayOutputStream was = new ByteArrayOutputStream(), now = new ByteArrayOutputStream();
        try (InputStream in = new FileInputStream(from)) {
            copy(in, was);
        }
        try (InputStream in = c.getContentResolver().openInputStream(to)) {
            if (in == null) return "unsure";
            copy(in, now);
        } catch (IOException | RuntimeException e) {
            Log.w("SettingsFile", "не сверен", e);
            return "unsure";
        }
        return Arrays.equals(was.toByteArray(), now.toByteArray()) ? "saved" : "error";
    }

    /** Слишком большой файл не наш: страница получит пустую строку и скажет об этом. */
    static boolean read(Context c, Uri from) {
        try (InputStream in = c.getContentResolver().openInputStream(from)) {
            if (in == null) throw new FileNotFoundException();
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            put(copy(in, out) ? new String(out.toByteArray(), StandardCharsets.UTF_8) : "");
            return true;
        } catch (IOException | RuntimeException e) {
            Log.w("SettingsFile", "не прочитан", e);
            return false;
        }
    }

    /** Ложь, если данных больше предела. */
    private static boolean copy(InputStream in, OutputStream out) throws IOException {
        byte[] buffer = new byte[16384];
        int all = 0;
        for (int n; (n = in.read(buffer)) > 0; ) {
            all += n;
            if (all > MAX) return false;
            out.write(buffer, 0, n);
        }
        return true;
    }

    /** Место не выбрали: текст с историей обменников оставлять незачем. */
    static void drop(Context c) {
        draft(c).delete();
    }

    /** Убирает всё временное: черновик, отправленный файл и прочитанный. */
    static void clean(Context c) {
        take();
        draft(c).delete();
        File[] sent = new File(c.getCacheDir(), "share").listFiles();
        if (sent != null) for (File f : sent) f.delete();
    }
}
