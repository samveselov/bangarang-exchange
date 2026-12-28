package com.fx.converter;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.util.Log;

import java.io.File;
import java.io.IOException;

/**
 * Конец «Стереть всё». Удалённое из localStorage WebView ещё долго держит в своём журнале на диске, а пока он работает,
 * журнал занят. Поэтому приложение запускается заново и до появления страницы удаляет папку WebView целиком.
 */
final class Wipe {

    private Wipe() {
    }

    /** Метка лежит там, откуда Android не делает резервных копий. */
    private static File mark(Context c) {
        return new File(c.getNoBackupFilesDir(), "wipe");
    }

    /** Из главного потока. Не вышло открыться снова: приложение закроется, а папка удалится при следующем запуске. */
    static void restart(Activity a) {
        try {
            mark(a).createNewFile();
        } catch (IOException e) {
            Log.w("Wipe", "метка", e);
            return; // страница уже чистая, останется только журнал
        }
        a.startActivity(Intent.makeRestartActivityTask(a.getComponentName()));
        Runtime.getRuntime().exit(0);
    }

    /** При запуске приложения, пока WebView ещё нет. */
    static void finish(Context c) {
        File mark = mark(c);
        if (!mark.exists()) return;
        delete(new File(c.getDataDir(), "app_webview"));
        delete(new File(c.getCacheDir(), "WebView"));
        mark.delete();
    }

    private static void delete(File f) {
        File[] inside = f.listFiles();
        if (inside != null) for (File x : inside) delete(x);
        f.delete();
    }
}
