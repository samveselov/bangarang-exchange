package com.fx.converter;

import android.content.Context;

import androidx.annotation.NonNull;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

import java.util.concurrent.TimeUnit;

/** Раз в час перерисовывает виджеты, чтобы кот сменил занятие. Сеть не нужна. */
public class CatWorker extends Worker {

    private static final String NAME = "cat";

    public CatWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    @NonNull
    @Override
    public Result doWork() {
        RatesWidget.updateAll(getApplicationContext());
        return Result.success();
    }

    static void schedule(Context c) {
        WorkManager.getInstance(c).enqueueUniquePeriodicWork(NAME, ExistingPeriodicWorkPolicy.KEEP,
                new PeriodicWorkRequest.Builder(CatWorker.class, 1, TimeUnit.HOURS).build());
    }

    static void cancel(Context c) {
        WorkManager.getInstance(c).cancelUniqueWork(NAME);
    }
}
