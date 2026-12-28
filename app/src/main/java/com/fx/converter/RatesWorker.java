package com.fx.converter;

import android.content.Context;

import androidx.annotation.NonNull;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

import java.util.concurrent.TimeUnit;

/** Обновляет курсы раз в 4 часа. Когда это нужно, решает {@link RatesWidget#schedule}. */
public class RatesWorker extends Worker {

    private static final String NAME = "rates";

    public RatesWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    @NonNull
    @Override
    public Result doWork() {
        if (Rates.load(getApplicationContext()).offline) return Result.success();
        boolean ok = Rates.fetch(getApplicationContext());
        RatesWidget.updateAll(getApplicationContext());
        return ok ? Result.success() : Result.retry();
    }

    static void schedule(Context c) {
        PeriodicWorkRequest work = new PeriodicWorkRequest.Builder(RatesWorker.class, 4, TimeUnit.HOURS)
                .setConstraints(new Constraints.Builder()
                        .setRequiredNetworkType(NetworkType.CONNECTED).build())
                .build();
        WorkManager.getInstance(c).enqueueUniquePeriodicWork(NAME, ExistingPeriodicWorkPolicy.KEEP, work);
    }

    static void cancel(Context c) {
        WorkManager.getInstance(c).cancelUniqueWork(NAME);
    }
}
