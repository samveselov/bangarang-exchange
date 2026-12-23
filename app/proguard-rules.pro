# Методы моста вызывает страница, из кода на Java их вызовов не видно
-keepclassmembers class com.fx.converter.PageBridge {
    @android.webkit.JavascriptInterface <methods>;
}
