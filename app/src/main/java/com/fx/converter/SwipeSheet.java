package com.fx.converter;

import android.content.Context;
import android.util.AttributeSet;
import android.view.MotionEvent;
import android.view.VelocityTracker;
import android.view.ViewConfiguration;
import android.widget.ScrollView;

/** Нижняя шторка: прокручивается, а из верхнего положения закрывается свайпом вниз. */
public class SwipeSheet extends ScrollView {

    private final int slop = ViewConfiguration.get(getContext()).getScaledTouchSlop();
    private float downX, downY;
    /** Касание началось, когда шторка была прокручена до верха. */
    private boolean fromTop;
    private boolean dragging;
    private VelocityTracker velocity;
    private Runnable onDismiss;

    public SwipeSheet(Context context, AttributeSet attrs) {
        super(context, attrs);
    }

    void setOnDismiss(Runnable action) {
        onDismiss = action;
    }

    @Override
    public boolean onInterceptTouchEvent(MotionEvent e) {
        if (e.getActionMasked() == MotionEvent.ACTION_DOWN) {
            downX = e.getRawX();
            downY = e.getRawY();
            fromTop = getScrollY() == 0;
            dragging = false;
        } else if (startsDrag(e)) {
            return true;
        }
        return super.onInterceptTouchEvent(e);
    }

    @Override
    public boolean onTouchEvent(MotionEvent e) {
        if (!dragging && !startsDrag(e)) {
            super.onTouchEvent(e);
            return true;
        }
        float dy = Math.max(0, e.getRawY() - downY);
        // Сама шторка едет за пальцем, поэтому скорость считаем в координатах экрана
        MotionEvent raw = MotionEvent.obtain(e);
        raw.setLocation(e.getRawX(), e.getRawY());
        if (velocity == null) velocity = VelocityTracker.obtain();
        velocity.addMovement(raw);
        raw.recycle();

        int action = e.getActionMasked();
        if (action == MotionEvent.ACTION_MOVE) {
            setTranslationY(dy);
        } else if (action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_CANCEL) {
            velocity.computeCurrentVelocity(1000);
            boolean fling = velocity.getYVelocity() > 800 * getResources().getDisplayMetrics().density;
            velocity.recycle();
            velocity = null;
            dragging = false;
            if (action == MotionEvent.ACTION_UP && onDismiss != null && (fling || dy > getHeight() / 4f)) {
                onDismiss.run();
            } else {
                animate().translationY(0).setDuration(150);
            }
        }
        return true;
    }

    private boolean startsDrag(MotionEvent e) {
        float dy = e.getRawY() - downY;
        // Долистав длинный список до верха, палец не должен сразу утянуть шторку вниз
        dragging = e.getActionMasked() == MotionEvent.ACTION_MOVE && fromTop && getScrollY() == 0
                && dy > slop && dy > Math.abs(e.getRawX() - downX);
        return dragging;
    }
}
