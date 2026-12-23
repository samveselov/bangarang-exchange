package com.fx.converter;

import android.content.ComponentName;
import android.content.Context;
import android.content.pm.PackageManager;

import java.util.Arrays;

/** Значок приложения: у каждого варианта свой activity-alias в манифесте, включён всегда один. */
final class AppIcon {

    /** Имена alias в том же порядке, что ICONS на странице. */
    private static final String[] ALIASES = {
            "IconClassic", "IconArmenia", "IconQuebec", "IconV1", "IconSunset",
            "IconOcean", "IconAurora", "IconBerries", "IconNight",
            "IconPomegranate", "MainActivity", "IconPeach", "IconLagoon",
            "IconBlue", "IconEmerald", "IconCherry", "IconPurple",
            "IconTerracotta", "IconGraphite", "IconLime", "IconLemon", "IconSky"
    };

    /** Основной значок, «Мохито»: только он включён в манифесте. */
    private static final int MAIN = Arrays.asList(ALIASES).indexOf("MainActivity");
    /** «Мохито», выбранный до версии 2.6.1. На вид то же, что основной. */
    private static final String OLD_MOJITO = "IconMojito";

    private AppIcon() {
    }

    static int current(Context c) {
        for (int i = 0; i < ALIASES.length; i++) {
            if (i != MAIN && state(c, ALIASES[i]) == PackageManager.COMPONENT_ENABLED_STATE_ENABLED) return i;
        }
        return MAIN;
    }

    static void set(Context c, int icon) {
        if (icon < 0 || icon >= ALIASES.length || icon == current(c)) return;
        // Сначала включаем новый: без единого значка приложение пропало бы из списка
        put(c, ALIASES[icon], PackageManager.COMPONENT_ENABLED_STATE_ENABLED);
        for (int i = 0; i < ALIASES.length; i++) {
            if (i != icon) disable(c, ALIASES[i], i == MAIN);
        }
        disable(c, OLD_MOJITO, false);
    }

    private static void disable(Context c, String alias, boolean always) {
        if (always || state(c, alias) == PackageManager.COMPONENT_ENABLED_STATE_ENABLED) {
            put(c, alias, PackageManager.COMPONENT_ENABLED_STATE_DISABLED);
        }
    }

    private static int state(Context c, String alias) {
        return c.getPackageManager().getComponentEnabledSetting(name(c, alias));
    }

    private static void put(Context c, String alias, int state) {
        c.getPackageManager().setComponentEnabledSetting(name(c, alias), state, PackageManager.DONT_KILL_APP);
    }

    private static ComponentName name(Context c, String alias) {
        return new ComponentName(c, "com.fx.converter." + alias);
    }
}
