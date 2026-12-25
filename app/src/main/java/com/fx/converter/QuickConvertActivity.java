package com.fx.converter;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.text.Editable;
import android.text.InputFilter;
import android.text.InputType;
import android.text.TextWatcher;
import android.text.method.DigitsKeyListener;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

/** Маленькое окно поверх главного экрана: сумма в одной валюте — результат в остальных. */
public class QuickConvertActivity extends Activity {

    /** Источник скачанных курсов: указать его требует сам ExchangeRate-API. Запасные курсы не от него. */
    private static final String SOURCE = " · ExchangeRate-API", SECOND = " · Frankfurter";
    private static final int[] OPERATORS = {R.string.op_plus, R.string.op_minus, R.string.op_times, R.string.op_divide,
            R.string.op_percent, R.string.op_zeros};

    /** Валюта, с которой открыть окно; какая именно, решает нажатый виджет. */
    static final String EXTRA_FROM = "from";
    /** Расчёт окна: под этим именем он лежит и в памяти телефона, и в состоянии экрана. */
    private static final String DRAFT = "draft";

    private Rates rates;
    /** Валюта нажатого виджета и валюта, выбранная в окне. */
    private String widget, from;
    /** Сумму набрал человек, это не исходные «100». */
    private boolean typed;
    /** Когда окно пропало с экрана; 0, пока оно на экране. */
    private long left;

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
        amount.setKeyListener(DigitsKeyListener.getInstance("0123456789., \u00a0\u202f+-−*×/÷%"));
        amount.setRawInputType(InputType.TYPE_CLASS_NUMBER | InputType.TYPE_NUMBER_FLAG_DECIMAL);

        ViewGroup operators = findViewById(R.id.operators);
        for (int i = 0; i < operators.getChildCount(); i++) {
            operators.getChildAt(i).setOnClickListener(v -> addOperator(((TextView) v).getText()));
        }

        findViewById(R.id.outside).setOnClickListener(v -> finish());
        SwipeSheet sheet = findViewById(R.id.sheet);
        sheet.setOnDismiss(this::finish);
        if (getResources().getConfiguration().fontScale > 1.3f) { // рядом с кнопкой дате курса не хватает места
            View status = findViewById(R.id.status);
            ((LinearLayout) status.getParent()).setOrientation(LinearLayout.VERTICAL);
            status.setLayoutParams(new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.WRAP_CONTENT));
        }
        findViewById(R.id.open_app).setOnClickListener(v -> {
            // Расчёт продолжится на главном экране, а нетронутые «100» сумму приложения не меняют
            if (touched() && amount.length() > 0) PageBridge.hand(this, from, amount.getText().toString());
            startActivity(new Intent(this, ConverterActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            finish();
        });

        // В английском запятая делит тысячи, но набранная с клавиатуры означает дробную часть. Вставленное целиком разбирает pasted
        amount.setFilters(new InputFilter[]{(s, start, end, dest, ds, de) -> {
            if (end - start > 1) return Rates.pasted(s.subSequence(start, end).toString(), rates.english());
            return rates.english() && end - start == 1 && s.charAt(start) == ',' ? "." : null;
        }});
        amount.setSaveEnabled(false); // текст возвращает open: этот фильтр принял бы его за вставку и обрезал
        amount.addTextChangedListener(new TextWatcher() {
            @Override
            public void beforeTextChanged(CharSequence s, int start, int count, int after) {
            }

            @Override
            public void onTextChanged(CharSequence s, int start, int before, int count) {
            }

            @Override
            public void afterTextChanged(Editable s) {
                typed = true;
                showResults();
            }
        });
        amount.requestFocus();
        open(savedInstanceState != null ? QuickDraft.read(savedInstanceState.getString(DRAFT)) : null);
        refresh();
    }

    /** На виджет нажали, пока окно живо: двойное нажатие или окно, оставшееся после погасшего экрана. */
    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        open(null); // свой расчёт окно только что запомнило в onPause или раньше в onStop
    }

    /** Экран погас и зажёгся: окно прежнее, а курсы, валюты и язык приложения могли смениться. */
    @Override
    protected void onRestart() {
        super.onRestart();
        open(draft());
        left = 0;
        refresh();
    }

    @Override
    protected void onPause() {
        super.onPause();
        remember();
    }

    /** Ушли в другое приложение: окно закрывается, но расчёт ждёт следующего нажатия на тот же виджет. */
    @Override
    protected void onStop() {
        super.onStop();
        if (isFinishing()) return; // закрыли сами, запомнено в onPause
        left = System.currentTimeMillis();
        remember();
        // Погас экран: человек никуда не уходил, после разблокировки окно должно быть на месте
        boolean away = getSystemService(PowerManager.class).isInteractive()
                && !getSystemService(KeyguardManager.class).isKeyguardLocked();
        if (away && !isChangingConfigurations()) finish();
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        state.putString(DRAFT, draft().toString());
    }

    private void refresh() {
        if (!Rates.isStale(this)) return;
        new Thread(() -> {
            Rates.fetch(getApplicationContext());
            RatesWidget.updateAll(getApplicationContext());
            runOnUiThread(() -> {
                if (!isFinishing() && !isDestroyed()) open(draft());
            });
        }).start();
    }

    // ---- расчёт переживает уход из окна

    /** Показывает back, а без него запомненное с того же виджета или снова «100». Тот же текст не переписывает. */
    private void open(QuickDraft back) {
        rates = Rates.load(this);
        String code = back != null ? back.widget : getIntent().getStringExtra(EXTRA_FROM);
        widget = rates.shown.contains(code) ? code : rates.shown.get(0); // валюту могли убрать из приложения
        long now = System.currentTimeMillis();
        QuickDraft kept = QuickDraft.read(memory().getString(DRAFT, null));
        QuickDraft old = QuickDraft.pick(back, kept, widget, rates.shown, now);
        from = old != null ? old.from : widget;
        String text = old != null ? old.text(rates.english()) : "100";
        if (!text.contentEquals(amount.getText())) {
            InputFilter[] filters = amount.getFilters();
            amount.setFilters(new InputFilter[0]); // это не вставка, менять нечего
            amount.setText(text);
            amount.setFilters(filters);
        }
        // Прошёл час: текст на месте, но новое число набирается поверх
        if (old == null || !old.fresh(now)) amount.selectAll();
        else amount.setSelection(QuickDraft.at(old.start, text.length()), QuickDraft.at(old.end, text.length()));
        typed = old != null && (back == null || old.typed);
        paint();
        showAll();
    }

    /** Окно как есть. Если его закрыли сами, всё выделено: в следующий раз новое число наберётся поверх. */
    private QuickDraft draft() {
        String text = amount.getText().toString();
        boolean closed = isFinishing();
        return new QuickDraft(widget, from, text, closed ? 0 : amount.getSelectionStart(),
                closed ? text.length() : amount.getSelectionEnd(), left != 0 ? left : System.currentTimeMillis(),
                rates.english(), typed);
    }

    /**
     * Нетронутые «100» не запоминаем: прежний расчёт с другого виджета пусть остаётся. А запись с этого же виджета
     * могло сделать само окно, пока в нём была выбрана другая валюта: вернули валюту обратно, и она уже не нужна.
     */
    private void remember() {
        if (!touched()) {
            QuickDraft kept = QuickDraft.read(memory().getString(DRAFT, null));
            if (kept != null && kept.widget.equals(widget)) memory().edit().remove(DRAFT).apply();
            return;
        }
        SharedPreferences.Editor e = memory().edit();
        if (isFinishing() && amount.length() == 0) e.remove(DRAFT); // стёрли и закрыли, возвращать нечего
        else e.putString(DRAFT, draft().toString());
        e.apply();
    }

    /** В окне что-то набрали или сменили валюту. */
    private boolean touched() {
        return typed || !from.equals(widget);
    }

    /** Отдельный файл: в резервную копию он не идёт, см. backup.xml и data_extraction.xml. */
    private SharedPreferences memory() {
        return getSharedPreferences("quick", MODE_PRIVATE);
    }

    // ---- вид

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
                .setText(rates.time > 0 ? rates.status() + (rates.second ? SECOND : SOURCE) : rates.status());
        ((TextView) findViewById(R.id.open_app)).setText(rates.text(R.string.open_app));
        ViewGroup operators = findViewById(R.id.operators); // язык приложения может быть не таким, как у телефона
        for (int i = 0; i < OPERATORS.length; i++) operators.getChildAt(i).setContentDescription(rates.text(OPERATORS[i]));
        showResults();
        // Валюты могут не поместиться в ширину экрана: прокручиваем ленту к выбранной
        chips.post(() -> {
            View chip = chips.findViewWithTag(from);
            if (chip != null) ((View) chips.getParent()).scrollTo(Math.max(0, chip.getRight() + chips.getLeft()
                    - ((View) chips.getParent()).getWidth()), 0);
        });
    }

    /** Дописывает к сумме знак, процент или три нуля; повторный знак заменяет предыдущий. */
    private void addOperator(CharSequence operator) {
        Editable text = amount.getText();
        int end = text.length();
        if (end == 0) return;
        if (amount.getSelectionStart() == amount.getSelectionEnd()) end = amount.getSelectionEnd();
        if (end == 0) return;
        char last = text.charAt(end - 1);
        int start = end;
        if (operator.length() > 1) {
            if (!rates.takesZeros(text.subSequence(0, end).toString())) return;
        } else if (operator.charAt(0) == '%') {
            if (!Character.isDigit(last)) return;
        } else {
            if (Rates.isSign(last)) start--;
            if (start == 0) return;
            if (end < text.length() && Rates.isSign(text.charAt(end))) end++;
        }
        text.replace(start, end, operator);
        amount.setSelection(Math.min(start + operator.length(), text.length()));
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
