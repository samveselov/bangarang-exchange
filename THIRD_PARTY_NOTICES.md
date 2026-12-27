# Third-party notices

bangarang exchange itself is under the [MIT License](LICENSE). It uses the works below, which keep their own licenses. The [web version](https://samveselov.github.io/bangarang-exchange/) has the same pictures, currency names and rates, but none of the libraries.

## Libraries in the app

All of them are under the Apache License 2.0, except the part of Chromium described below. The full text is in [exp4j-LICENSE.txt](app/src/main/assets/exp4j-LICENSE.txt), which is also included in the app, and at <https://www.apache.org/licenses/LICENSE-2.0>.

Used directly:

| Library | Version | Author |
| --- | --- | --- |
| [exp4j](https://github.com/fasseg/exp4j) | 0.4.8 | Copyright 2014 Frank Asseg |
| [AndroidX WebKit](https://developer.android.com/jetpack/androidx/releases/webkit) | 1.18.0 | The Android Open Source Project |
| [AndroidX WorkManager](https://developer.android.com/jetpack/androidx/releases/work) (`work-runtime`) | 2.12.0 | The Android Open Source Project |

Pulled in by them:

| Library | Version | Author |
| --- | --- | --- |
| [AndroidX](https://github.com/androidx/androidx) Room | 2.7.0 | The Android Open Source Project |
| AndroidX SQLite | 2.5.0 | The Android Open Source Project |
| AndroidX Lifecycle | 2.6.2 | The Android Open Source Project |
| AndroidX Core | 1.12.0 | The Android Open Source Project |
| AndroidX Startup | 1.1.1 | The Android Open Source Project |
| AndroidX Annotation 1.9.1, Annotation Experimental 1.4.1, Arch Core 2.2.0, Collection 1.4.2, Concurrent Futures 1.1.0, Interpolator 1.0.0, Profile Installer 1.3.0, Tracing 1.2.0, Versioned Parcelable 1.1.1 | | The Android Open Source Project |
| [Kotlin standard library](https://github.com/JetBrains/kotlin) | 2.2.10 | JetBrains |
| [kotlinx.coroutines](https://github.com/Kotlin/kotlinx.coroutines) | 1.9.0 | JetBrains |
| [JetBrains annotations](https://github.com/JetBrains/java-annotations) | 23.0.0 | JetBrains |
| [Guava ListenableFuture](https://github.com/google/guava) | 1.0 | Google |
| [JSpecify](https://github.com/jspecify/jspecify) | 1.0.0 | The JSpecify project |

The list comes from `./gradlew :app:dependencies --configuration releaseRuntimeClasspath`. Release builds are shrunk, so the APK may contain only parts of these libraries.

AndroidX WebKit contains the `org.chromium.support_lib_boundary` interfaces from [Chromium](https://chromium.googlesource.com/chromium/src/), Copyright 2018 The Chromium Authors, under the BSD 3-Clause license. The text is in [other-licenses.txt](app/src/main/assets/other-licenses.txt), which is also included in the app.

## In the repository, not in the app

- [Gradle](https://github.com/gradle/gradle) Wrapper (`gradlew`, `gradlew.bat`, `gradle/wrapper`), Apache License 2.0.

## Pictures

- The cat in the app and in its icon is based on [Cat sprites](https://opengameart.org/content/cat-sprites) by Shepardskin from OpenGameArt, [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The sprites were modified for this app.
- The Armenia and Quebec versions of the icon were drawn for this app. The Quebec one is a pattern of our own pixel lilies on blue; it is not an official emblem and does not mean any connection with the Government of Quebec or its approval.
- All other pictures and icons were drawn for this app.

## Currency names and symbols

The names in four languages and the symbols in `app/src/main/assets/currencies.json` come from [Unicode CLDR](https://cldr.unicode.org) 48, Copyright © 1991-2026 Unicode, Inc., under the [Unicode License v3](https://www.unicode.org/license.txt). The text is in [other-licenses.txt](app/src/main/assets/other-licenses.txt), which is also included in the app. Some names were added or corrected for this app.

## Exchange rates

- [Rates By Exchange Rate API](https://www.exchangerate-api.com). The app uses the [open access endpoint](https://www.exchangerate-api.com/docs/free): attribution is required, caching is allowed, redistributing the data is not. The service has its own [terms](https://www.exchangerate-api.com/terms). The rates are downloaded by each phone or browser and are not part of this repository.
- Second source and the rate chart: [Frankfurter](https://frankfurter.dev), a daily blend of rates from central banks and other official sources. It is free to use, and a credit is welcome but not required. The rates are downloaded by each phone or browser and are not part of this repository.
- Optional add-on with bank rates: [bangarang-banks](https://github.com/samveselov/bangarang-banks), rates collected from the banks' own websites. The rates belong to the banks that publish them, and the code of that repository is under the MIT License. The app downloads the list when you open the Add-ons screen, or Bank rates before you have added the add-on, and the rates only after you add it. They are not part of this repository.
- The backup rates in `app/src/main/assets/currencies.json` come from [exchange-api](https://github.com/fawazahmed0/exchange-api) by fawazahmed0, CC0 1.0.

## Air quality

- Optional add-on: [bangarang-air](https://github.com/samveselov/bangarang-air). Contains information from [AirQuality.am](https://airquality.am/en/open-data), which is made available there under the [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/), its contents under the [Database Contents License (DbCL) 1.0](https://opendatacommons.org/licenses/dbcl/1-0/). The app downloads the reading and the history only after you add the add-on. They are not part of this repository, and the code of bangarang-air is under the MIT License.

## Tools

These tools helped to make the app and are not part of it. None of them requires a credit; they are listed for openness.

- [Claude Code](https://claude.com/claude-code) by Anthropic: help with the code, texts and translations.
- [Android Studio](https://developer.android.com/studio), Android SDK and emulator, [Gradle](https://gradle.org) with the Android Gradle Plugin: building and testing.
- [Node.js](https://nodejs.org): the source of the Unicode CLDR currency names.
