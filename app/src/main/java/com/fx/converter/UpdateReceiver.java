package com.fx.converter;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Принимает от системного установщика ответ о ходе обновления. */
public class UpdateReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        Updater.onStatus(intent);
    }
}
