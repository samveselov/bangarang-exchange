package com.fx.converter;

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

/** «Поделиться приложением»: ссылка или файл APK через системное окно отправки. */
final class Share {

    private Share() {
    }

    static void link(Context c, String text) {
        send(c, new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text));
    }

    /** Отправляет установленный APK под понятным именем. Вызывать не из главного потока. */
    static void file(Context c) {
        String name = "bangarang-exchange-" + BuildConfig.VERSION_NAME + ".apk";
        File dir = new File(c.getCacheDir(), "share");
        File[] old = dir.listFiles();
        if (old != null) for (File f : old) f.delete();
        dir.mkdirs();
        try (InputStream in = new FileInputStream(c.getApplicationInfo().sourceDir);
             OutputStream out = new FileOutputStream(new File(dir, name))) {
            byte[] buffer = new byte[65536];
            for (int n; (n = in.read(buffer)) > 0; ) out.write(buffer, 0, n);
        } catch (IOException e) {
            Log.w("Share", "APK не скопирован", e);
            new Handler(Looper.getMainLooper()).post(() ->
                    Toast.makeText(c, Rates.load(c).text(R.string.share_failed), Toast.LENGTH_LONG).show());
            return;
        }
        Uri uri = Uri.parse("content://" + c.getPackageName() + ".share/apk/" + name);
        Intent send = new Intent(Intent.ACTION_SEND).setType("application/vnd.android.package-archive")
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
