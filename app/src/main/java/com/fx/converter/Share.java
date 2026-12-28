package com.fx.converter;

import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.widget.Toast;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** «Поделиться приложением» и отправка файла настроек через системное окно. */
final class Share {

    private Share() {
    }

    static void link(Context c, String text) {
        send(c, new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text));
    }

    /**
     * Письмо человек отправляет сам из своей почты. false: почтовой программы нет.
     * Тема и текст лежат дважды: Gmail берёт их только из ссылки (2.9.5 открывала в нём пустое письмо), другие только из EXTRA.
     * EXTRA_EMAIL не добавлять: адрес уже в ссылке, часть программ сложила бы оба, и получателей стало бы двое.
     */
    static boolean mail(Context c, String link, String subject, String text) {
        try {
            c.startActivity(new Intent(Intent.ACTION_SENDTO, Uri.parse(link))
                    .putExtra(Intent.EXTRA_SUBJECT, subject)
                    .putExtra(Intent.EXTRA_TEXT, text)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            return true;
        } catch (ActivityNotFoundException e) {
            return false;
        }
    }

    /** Отправляет установленный APK под понятным именем. Вызывать не из главного потока. */
    static void file(Context c) {
        String name = "bangarang-exchange-" + BuildConfig.VERSION_NAME + ".apk";
        try (InputStream in = new FileInputStream(c.getApplicationInfo().sourceDir);
             OutputStream out = new FileOutputStream(new File(emptyDir(c), name))) {
            byte[] buffer = new byte[65536];
            for (int n; (n = in.read(buffer)) > 0; ) out.write(buffer, 0, n);
        } catch (IOException e) {
            failed(c, e);
            return;
        }
        sendFile(c, name, "application/vnd.android.package-archive");
    }

    /** Отправляет настройки файлом. Копия лежит во временной папке до следующей отправки. */
    static void settings(Context c, String name, String text) {
        try (OutputStream out = new FileOutputStream(new File(emptyDir(c), name))) {
            out.write(text.getBytes(StandardCharsets.UTF_8));
        } catch (IOException e) {
            failed(c, e);
            return;
        }
        sendFile(c, name, "application/json");
    }

    /** Папка для отправляемого файла; прошлый из неё убирается. */
    private static File emptyDir(Context c) {
        File dir = new File(c.getCacheDir(), "share");
        File[] old = dir.listFiles();
        if (old != null) for (File f : old) f.delete();
        dir.mkdirs();
        return dir;
    }

    private static void failed(Context c, IOException e) {
        Log.w("Share", "файл не подготовлен", e);
        new Handler(Looper.getMainLooper()).post(() ->
                Toast.makeText(c, Rates.load(c).text(R.string.share_failed), Toast.LENGTH_LONG).show());
    }

    private static void sendFile(Context c, String name, String type) {
        Uri uri = Uri.parse("content://" + c.getPackageName() + ".share/apk/" + name);
        Intent send = new Intent(Intent.ACTION_SEND).setType(type)
                .putExtra(Intent.EXTRA_STREAM, uri)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        send.setClipData(ClipData.newRawUri(name, uri));
        send(c, send);
    }

    private static void send(Context c, Intent intent) {
        c.startActivity(Intent.createChooser(intent, null)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION));
    }
}
