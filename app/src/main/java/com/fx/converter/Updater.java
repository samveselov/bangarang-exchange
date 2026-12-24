package com.fx.converter;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;

/**
 * Скачивает новую версию и передаёт её системному установщику.
 * Подпись и имя пакета сверяет сама система: чужой APK поверх приложения не встанет.
 */
final class Updater {

    /** Экран приложения: показывает ход обновления и открывает системный запрос на установку. */
    interface Screen {
        /** progress 0..100, confirm или error. */
        void onUpdate(String state, int value);

        void startActivity(Intent intent);
    }

    private static final String TAG = "Updater";
    private static final Handler MAIN = new Handler(Looper.getMainLooper());

    // Всё состояние меняется только в главном потоке
    private static Screen screen;
    private static boolean visible;
    private static boolean running;
    /** Сессия текущей попытки: ответы по прошлым, уже брошенным, не нужны. */
    private static int current;
    /** Системный запрос, который ещё не показали: из фона его открыть нельзя. */
    private static Intent confirm;

    private Updater() {
    }

    // ---- экран

    static void attach(Screen s) {
        screen = s;
    }

    static void detach(Screen s) {
        if (screen == s) screen = null;
    }

    static void setVisible(boolean v) {
        visible = v;
        if (v) showConfirm();
    }

    private static void showConfirm() {
        if (!visible || screen == null || confirm == null) return;
        Intent intent = confirm;
        confirm = null;
        try {
            screen.startActivity(intent);
            report("confirm", 0);
        } catch (RuntimeException e) { // установщика нет или он запрещён политикой устройства
            Log.w(TAG, "confirm", e);
            report("error", 0);
        }
    }

    private static void report(String state, int value) {
        if (screen != null) screen.onUpdate(state, value);
    }

    // ---- обновление

    /** Можно звать из любого потока. Пока идёт одно обновление, второе не начинается. */
    static void update(Context c, String url, String sha256) {
        Context app = c.getApplicationContext();
        MAIN.post(() -> {
            if (running) return;
            String hash = sha256 == null ? "" : sha256.trim();
            if (!allowed(url) || !hash.matches("[0-9a-fA-F]{64}")) { // без контрольной суммы не ставим
                Log.w(TAG, "not allowed: " + url + " " + hash);
                report("error", 0);
                return;
            }
            running = true;
            current = 0;
            confirm = null;
            report("progress", 0);
            new Thread(() -> run(app, url, hash), "updater").start();
        });
    }

    /** Только файлы .apk из релизов приложения; «..» увёл бы по адресу в чужой репозиторий. */
    static boolean allowed(String url) {
        return url != null
                && url.startsWith(BuildConfig.UPDATE_PREFIX)
                && !url.contains("..")
                && url.substring(BuildConfig.UPDATE_PREFIX.length()).matches("[\\w.+/-]+\\.apk");
    }

    private static void run(Context app, String url, String sha256) {
        PackageInstaller installer = app.getPackageManager().getPackageInstaller();
        try {
            dropSessions(installer);
            install(app, installer, url, sha256);
        } catch (IOException | GeneralSecurityException | RuntimeException e) {
            // RuntimeException: так установщик сообщает о запретах и о лишних сессиях
            Log.w(TAG, "update failed", e);
            dropSessions(installer);
            MAIN.post(() -> {
                running = false;
                current = 0;
                report("error", 0);
            });
        }
    }

    private static void install(Context app, PackageInstaller installer, String url, String sha256)
            throws IOException, GeneralSecurityException {
        // GitHub перенаправляет на свой файловый сервер, HttpURLConnection переходит туда сам
        HttpURLConnection http = (HttpURLConnection) new URL(url).openConnection();
        http.setConnectTimeout(15_000);
        http.setReadTimeout(30_000);
        http.setUseCaches(false);
        http.setRequestProperty("Accept-Encoding", "identity"); // со сжатием неизвестен размер файла
        try {
            int code = http.getResponseCode();
            if (code != HttpURLConnection.HTTP_OK) throw new IOException("HTTP " + code);
            long total = http.getContentLengthLong();

            PackageInstaller.SessionParams params =
                    new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
            params.setAppPackageName(app.getPackageName());
            if (total > 0) params.setSize(total);
            int id = installer.createSession(params);
            MAIN.post(() -> current = id);

            try (PackageInstaller.Session session = installer.openSession(id)) {
                String hash = copy(http, session, total);
                if (!hash.equalsIgnoreCase(sha256)) {
                    throw new IOException("sha256 mismatch: " + hash);
                }
                session.commit(statusIntent(app, id).getIntentSender());
            }
        } finally {
            http.disconnect();
        }
    }

    /** Пишет файл прямо в сессию и возвращает его SHA-256. */
    private static String copy(HttpURLConnection http, PackageInstaller.Session session, long total)
            throws IOException, GeneralSecurityException {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        try (InputStream in = http.getInputStream();
             OutputStream out = session.openWrite("app.apk", 0, total > 0 ? total : -1)) {
            byte[] buf = new byte[64 * 1024];
            long done = 0;
            int shown = 0;
            for (int n; (n = in.read(buf)) > 0; ) {
                out.write(buf, 0, n);
                digest.update(buf, 0, n);
                done += n;
                int percent = total > 0 ? (int) Math.min(100, done * 100 / total) : 0;
                if (percent != shown) {
                    shown = percent;
                    MAIN.post(() -> report("progress", percent));
                }
            }
            if (total > 0 && done != total) throw new IOException("incomplete: " + done + " of " + total);
            session.fsync(out);
        }
        StringBuilder hex = new StringBuilder();
        for (byte b : digest.digest()) {
            hex.append(Character.forDigit(b >> 4 & 15, 16)).append(Character.forDigit(b & 15, 16));
        }
        return hex.toString();
    }

    private static PendingIntent statusIntent(Context app, int id) {
        // Система дописывает в ответ статус и запрос пользователю, поэтому Intent изменяемый, но адресный
        int flags = PendingIntent.FLAG_UPDATE_CURRENT
                | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
        return PendingIntent.getBroadcast(app, id, new Intent(app, UpdateReceiver.class), flags);
    }

    /** Убирает недокачанное и неподтверждённое, в том числе от прошлых запусков. */
    private static void dropSessions(PackageInstaller installer) {
        for (PackageInstaller.SessionInfo info : installer.getMySessions()) {
            try {
                installer.abandonSession(info.getSessionId());
            } catch (RuntimeException e) { // сессия успела закрыться сама
                Log.w(TAG, "abandon", e);
            }
        }
    }

    // ---- ответ установщика, приходит через UpdateReceiver

    static void onStatus(Intent intent) {
        if (intent.getIntExtra(PackageInstaller.EXTRA_SESSION_ID, -1) != current) return;
        running = false;
        int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            confirm = intent.getParcelableExtra(Intent.EXTRA_INTENT);
            showConfirm();
        } else if (status != PackageInstaller.STATUS_SUCCESS) {
            // Отказ самого пользователя (STATUS_FAILURE_ABORTED) тоже сюда: страница предложит повторить
            Log.w(TAG, "status " + status + ": "
                    + intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
            report("error", 0);
        }
    }
}
