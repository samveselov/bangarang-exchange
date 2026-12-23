package com.fx.converter;

import android.content.ComponentName;
import android.content.Context;
import android.content.pm.PackageManager;

/** Значок приложения: у каждого варианта свой activity-alias в манифесте, включён всегда один. */
final class AppIcon {

    /** Имена alias в том же порядке, что ICONS на странице. Первый включён в манифесте. */
    private static final String[] ALIASES = {
            "MainActivity", "IconArmenia", "IconQuebec", "IconV1", "IconSunset",
            "IconOcean", "IconAurora", "IconBerries", "IconNight",
            "IconPomegranate", "IconMojito", "IconPeach", "IconLagoon",
            "IconBlue", "IconEmerald", "IconCherry", "IconPurple",
            "IconTerracotta", "IconGraphite", "IconLime", "IconLemon", "IconSky"
    };

    private AppIcon() {
    }

    static int current(Context c) {
        for (int i = 1; i < ALIASES.length; i++) {
            if (state(c, i) == PackageManager.COMPONENT_ENABLED_STATE_ENABLED) return i;
        }
        return 0;
    }

    static void set(Context c, int icon) {
        if (icon < 0 || icon >= ALIASES.length || icon == current(c)) return;
        // Сначала включаем новый: без единого значка приложение пропало бы из списка
        put(c, icon, PackageManager.COMPONENT_ENABLED_STATE_ENABLED);
        for (int i = 0; i < ALIASES.length; i++) {
            if (i != icon && (i == 0 || state(c, i) == PackageManager.COMPONENT_ENABLED_STATE_ENABLED)) {
                put(c, i, PackageManager.COMPONENT_ENABLED_STATE_DISABLED);
            }
        }
    }

    private static int state(Context c, int icon) {
        return c.getPackageManager().getComponentEnabledSetting(name(c, icon));
    }

    private static void put(Context c, int icon, int state) {
        c.getPackageManager().setComponentEnabledSetting(name(c, icon), state, PackageManager.DONT_KILL_APP);
    }

    private static ComponentName name(Context c, int icon) {
        return new ComponentName(c, "com.fx.converter." + ALIASES[icon]);
    }
}
