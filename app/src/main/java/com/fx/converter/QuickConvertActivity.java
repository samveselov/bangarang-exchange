package com.fx.converter;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.text.Editable;
import android.text.InputFilter;
import android.text.InputType;
import android.text.TextWatcher;
import android.text.method.DigitsKeyListener;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.TextView;
import android.widget.Toast;

/** Маленькое окно поверх главного экрана: сумма в одной валюте — результат в остальных. */
public class QuickConvertActivity extends Activity {

    /** Источник скачанных курсов: указать его требует сам ExchangeRate-API. Запасные курсы не от него. */
    private static final String SOURCE = " · ExchangeRate-API";

    private Rates rates;
    private String from;
    /** Валюта, с которой открыть окно; какая именно, решает нажатый виджет. */
    static final String EXTRA_FROM = "from";

    private EditText amount;
    private ViewGroup chips;
    private ViewGroup results;

    @Override
    protected void attachBaseContext(Context base) {
        super.attachBaseContext(base);
        Configuration config = new Configuration();
        config.uiMode = Rates.shade(base).uiMode;
        applyOverrideConfiguration(config);
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.quick_convert);
        amount = findViewById(R.id.amount);
        chips = findViewById(R.id.chips);
        results = findViewById(R.id.results);

        // Принимаем и точку, и запятую; тип ввода возвращаем, чтобы клавиатура осталась цифровой
        amount.setKeyListener(DigitsKeyListener.getInstance("0123456789., \u00a0\u202f+-−*×/÷"));
        amount.setRawInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL);

        ViewGroup operators = findViewById(R.id.operators);
        for (int i = 0; i < operators.getChildCount(); i++) {
            operators.getChildAt(i).setOnClickListener(v -> addOperator(((TextView) v).getText()));
        }

        findViewById(R.id.outside).setOnClickListener(v -> finish());
        SwipeSheet sheet = findViewById(R.id.sheet);
        sheet.setOnDismiss(this::finish);
        findViewById(R.id.open_app).setOnClickListener(v -> {
            startActivity(new Intent(this, ConverterActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            finish();
        });

        rates = Rates.load(this);
        from = savedInstanceState != null
                ? savedInstanceState.getString(EXTRA_FROM) : getIntent().getStringExtra(EXTRA_FROM);
        // В английском запятая делит тысячи, но набранная с клавиатуры означает дробную часть. Вставленное целиком разбирает pasted
        amount.setFilters(new InputFilter[]{(s, start, end, dest, ds, de) -> {
            if (end - start > 1) return Rates.pasted(s.subSequence(start, end).toString(), rates.english());
            return rates.english() && end - start == 1 && s.charAt(start) == ',' ? "." : null;
        }});
        checkFrom();
        paint();
        amount.addTextChangedListener(new TextWatcher() {
            @Override
            public void beforeTextChanged(CharSequence s, int start, int count, int after) {
            }

            @Override
            public void onTextChanged(CharSequence s, int start, int before, int count) {
            }

            @Override
            public void afterTextChanged(Editable s) {
                showResults();
            }
        });
        showAll();
        amount.setText("100");
        amount.requestFocus();
        amount.selectAll();

        if (Rates.isStale(this)) {
            new Thread(() -> {
                Rates.fetch(getApplicationContext());
                RatesWidget.updateAll(getApplicationContext());
                runOnUiThread(() -> {
                    if (isDestroyed()) return;
                    rates = Rates.load(this);
                    checkFrom();
                    showAll();
                });
            }).start();
        }
    }

    @Override
    protected void onStop() {
        super.onStop();
        if (!isChangingConfigurations()) finish(); // ушли на другой экран — в следующий раз окно откроется заново
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        state.putString(EXTRA_FROM, from);
    }

    /** Валюту могли убрать из приложения. */
    private void checkFrom() {
        if (from == null || !rates.shown.contains(from)) from = rates.shown.get(0);
    }

    /** Цвет из настроек; в тёмной теме осветляем, чтобы текст читался. */
    private void paint() {
        int accent = rates.accent;
        if (!getResources().getBoolean(R.bool.light_ui)) {
            accent = rates.color;
            accent = Color.rgb(lighter(Color.red(accent)), lighter(Color.green(accent)), lighter(Color.blue(accent)));
        }
        ((TextView) findViewById(R.id.amount_symbol)).setTextColor(accent);
        ((TextView) findViewById(R.id.open_app)).setTextColor(accent);
        findViewById(R.id.underline).setBackgroundColor(accent);
        amount.setHighlightColor((accent & 0xFFFFFF) | 0x55000000);
        if (Build.VERSION.SDK_INT >= 29 && amount.getTextCursorDrawable() != null) {
            amount.getTextCursorDrawable().setTint(accent);
        }
    }

    private static int lighter(int channel) {
        return Math.round(channel * 0.45f + 255 * 0.55f);
    }

    private void showAll() {
        LayoutInflater inflater = getLayoutInflater();
        chips.removeAllViews();
        results.removeAllViews();
        ColorStateList chipColors = new ColorStateList(
                new int[][]{{android.R.attr.state_selected}, {}},
                new int[]{rates.color, getColor(R.color.chip_bg)});
        ColorStateList chipText = new ColorStateList(
                new int[][]{{android.R.attr.state_selected}, {}},
                new int[]{getColor(rates.darkText ? R.color.on_light : R.color.on_dark), getColor(R.color.ink)});
        for (String code : rates.shown) {
            TextView chip = (TextView) inflater.inflate(R.layout.quick_chip, chips, false);
            chip.setText(code);
            chip.setTag(code);
            chip.setBackgroundTintList(chipColors);
            chip.setTextColor(chipText);
            chip.setOnClickListener(v -> {
                from = code;
                showResults();
            });
            chips.addView(chip);

            View row = inflater.inflate(R.layout.quick_row, results, false);
            row.setTag(code);
            row.setOnClickListener(v -> copy(((TextView) v.findViewById(R.id.value)).getText()));
            ((TextView) row.findViewById(R.id.code)).setText(code);
            // У многих валют своего знака нет, а код уже стоит слева
            String symbol = Rates.symbol(code);
            ((TextView) row.findViewById(R.id.symbol)).setText(symbol.equals(code) ? "" : symbol);
            row.findViewById(R.id.copy).setContentDescription(rates.text(R.string.copy));
            results.addView(row);
        }
        amount.setHint("0");
        amount.setContentDescription(rates.text(R.string.amount));
        ((TextView) findViewById(R.id.status))
                .setText(rates.time > 0 ? rates.status() + SOURCE : rates.status());
        ((TextView) findViewById(R.id.open_app)).setText(rates.text(R.string.open_app));
        showResults();
        // Валюты могут не поместиться в ширину экрана: прокручиваем ленту к выбранной
        chips.post(() -> {
            View chip = chips.findViewWithTag(from);
            if (chip != null) ((View) chips.getParent()).scrollTo(Math.max(0, chip.getRight() + chips.getLeft()
                    - ((View) chips.getParent()).getWidth()), 0);
        });
    }

    /** Дописывает знак к сумме; повторный знак заменяет предыдущий. */
    private void addOperator(CharSequence operator) {
        Editable text = amount.getText();
        int end = text.length();
        if (end == 0) return;
        if (amount.getSelectionStart() == amount.getSelectionEnd()) end = amount.getSelectionEnd();
        int start = end > 0 && Rates.isExpression(text.subSequence(end - 1, end).toString()) ? end - 1 : end;
        if (start == 0) return;
        if (end < text.length() && Rates.isExpression(text.subSequence(end, end + 1).toString())) end++;
        text.replace(start, end, operator);
        amount.setSelection(Math.min(start + 1, text.length()));
    }

    private void showResults() {
        String input = amount.getText().toString();
        double sum = rates.parseAmount(input);
        // Для примера показываем рядом его итог
        boolean total = Rates.isExpression(input.replaceFirst("^[-−]", "")) && !Double.isNaN(sum);
        TextView symbol = findViewById(R.id.amount_symbol);
        symbol.setText(total ? "= " + rates.format(sum) + "\u00a0" + Rates.symbol(from) : Rates.symbol(from));
        symbol.setTextSize(total ? 20 : 28);
        for (int i = 0; i < chips.getChildCount(); i++) {
            View chip = chips.getChildAt(i);
            chip.setSelected(from.equals(chip.getTag()));
        }
        for (int i = 0; i < results.getChildCount(); i++) {
            View row = results.getChildAt(i);
            String code = (String) row.getTag();
            row.setVisibility(code.equals(from) ? View.GONE : View.VISIBLE);
            boolean valid = !Double.isNaN(sum);
            row.setEnabled(valid);
            row.findViewById(R.id.copy).setVisibility(valid ? View.VISIBLE : View.INVISIBLE);
            ((TextView) row.findViewById(R.id.value))
                    .setText(valid ? rates.format(rates.convert(sum, from, code)) : "—");
        }
    }

    private void copy(CharSequence value) {
        String number = rates.plain(value.toString());
        getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("amount", number));
        // С Android 13 система сама показывает, что скопировано
        if (Build.VERSION.SDK_INT < 33) {
            Toast.makeText(this, rates.text(R.string.copied, number), Toast.LENGTH_SHORT).show();
        }
    }
}
