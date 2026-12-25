package com.fx.converter;

import java.util.List;

/**
 * Расчёт быстрого окна: что в нём набрано и с какого виджета его открыли. По нему окно возвращается таким же после
 * другого приложения, погасшего экрана и пересоздания. Android здесь не нужен: правила проверяются обычной Java.
 */
final class QuickDraft {

    /** Дольше часа расчёт не нужен: на виджет нажали уже за новым. */
    private static final long HOUR_MS = 60 * 60_000L;

    /** Валюта виджета и валюта, выбранная в самом окне. */
    final String widget, from;
    final String text;
    /** Курсор или выделение. */
    final int start, end;
    /** Когда ушли из окна. */
    final long time;
    /** Набрано, когда приложение было на английском: дробная часть через точку. */
    final boolean english;
    /** Сумму набрал человек, это не исходные «100». */
    final boolean typed;

    QuickDraft(String widget, String from, String text, int start, int end, long time, boolean english, boolean typed) {
        this.widget = widget;
        this.from = from;
        this.text = text;
        this.start = start;
        this.end = end;
        this.time = time;
        this.english = english;
        this.typed = typed;
    }

    /**
     * Что показать. back это само окно до пересоздания; kept запомнено раньше и годится только своему виджету и только
     * час. null: начать со «100». Без своей валюты сумма ничего не значит, а из приложения её могли убрать.
     */
    static QuickDraft pick(QuickDraft back, QuickDraft kept, String widget, List<String> shown, long now) {
        QuickDraft d = back;
        if (d == null && kept != null && kept.widget.equals(widget) && kept.fresh(now)) d = kept;
        return d != null && shown.contains(d.from) ? d : null;
    }

    /** Ушли меньше часа назад. Модуль: часы телефона могли и перевести назад. */
    boolean fresh(long now) {
        return Math.abs(now - time) < HOUR_MS;
    }

    /** Тот же текст на нынешнем языке приложения: «12,5», набранное по-русски, в английском превратилось бы в 125. */
    String text(boolean english) {
        if (english == this.english) return text;
        return english ? text.replace(',', '.') : text.replace(",", "").replace('.', ',');
    }

    /** Место курсора в тексте этой длины; если курсора не было, то в конце. */
    static int at(int place, int length) {
        return place < 0 ? length : Math.min(place, length);
    }

    /** Одной строкой; текст последним, чтобы его содержимое разбору не мешало. */
    @Override
    public String toString() {
        return widget + '|' + from + '|' + start + '|' + end + '|' + time + '|' + english + '|' + typed + '|' + text;
    }

    /** null, если строки нет или она испорчена. */
    static QuickDraft read(String line) {
        String[] p = line == null ? new String[0] : line.split("\\|", 8);
        if (p.length < 8) return null;
        try {
            return new QuickDraft(p[0], p[1], p[7], Integer.parseInt(p[2]), Integer.parseInt(p[3]),
                    Long.parseLong(p[4]), Boolean.parseBoolean(p[5]), Boolean.parseBoolean(p[6]));
        } catch (NumberFormatException e) {
            return null;
        }
    }
}
