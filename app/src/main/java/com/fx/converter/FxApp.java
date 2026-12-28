package com.fx.converter;

import android.app.Application;

import androidx.annotation.NonNull;
import androidx.work.Configuration;

/** WorkManager запускается по требованию, а не при каждом старте: так быстрое окно открывается быстрее. */
public class FxApp extends Application implements Configuration.Provider {

    @Override
    public void onCreate() {
        super.onCreate();
        Wipe.finish(this);
    }

    @NonNull
    @Override
    public Configuration getWorkManagerConfiguration() {
        return new Configuration.Builder().build();
    }
}
