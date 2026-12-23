<p align="center">
  <img src="docs/banner.png" alt="bangarang exchange: a currency converter for Android with a cat">
</p>

<p align="center">
  <a href="https://github.com/samveselov/bangarang-exchange/releases/latest"><img src="https://img.shields.io/github/v/release/samveselov/bangarang-exchange?label=version&color=FF2E8A" alt="Latest version"></a>
  <img src="https://img.shields.io/badge/Android-7.0%2B-0B8A62" alt="Android 7.0 or newer">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-5B2BFF" alt="MIT License"></a>
</p>

<h3 align="center">
  <a href="https://github.com/samveselov/bangarang-exchange/releases/latest">⬇ Download the APK</a>
  &nbsp;·&nbsp;
  <a href="#русский">Русский</a>
</h3>

A small currency converter for Android with a home screen widget and a cat. You enter an amount in one currency and see it in all the others at once. No account, no ads, no analytics.

<p align="center">
  <img src="docs/screenshots/main.png" width="31%" alt="Main screen">
  <img src="docs/screenshots/widget.png" width="31%" alt="Four home screen widgets">
  <img src="docs/screenshots/themes.png" width="31%" alt="Color themes">
</p>

## Features

- **More than 160 currencies** with search. You choose which ones to show and in what order.
- **Sums** in the amount field: `1200+350`.
- **Works offline** with the last saved rates. Backup rates are built in for the first start without a connection.
- **Your own rates** instead of the automatic ones, for example from your exchange office.
- **Four home screen widgets** to choose from right in the Android widget list: 2 currencies, all currencies in a row (up to five), 4 currencies in a column, and one rate in a single cell.
- Tapping the widget opens a small window for a quick conversion. Tap a result there to copy it.
- **Color themes** for the app and the widget: solid colors, gradients or your own.
- **15 versions of the app icon**, chosen in the settings.
- English, Russian, Armenian and French.
- **A cat** that you can pet.

<p align="center">
  <img src="docs/icons.png" width="720" alt="Versions of the app icon">
</p>

> Rates are mid-market and for information only: exchange offices and banks usually give 1–3% less.

## Install

You need Android 7.0 or newer.

1. On your phone, open the [latest release](https://github.com/samveselov/bangarang-exchange/releases/latest) and download the `.apk` file.
2. Open the downloaded file. Android will ask you to allow installing apps from your browser: allow it and go back.
3. Tap Install.

## Updates

Once a day, when you open the app, it asks GitHub whether there is a newer release. If there is one, the app shows what is new and offers to update. The file is downloaded only after you tap Update, its SHA-256 checksum is compared with the one GitHub publishes, and Android asks you to confirm the installation. The first time, Android will also ask you to allow this app to install updates.

You can turn the daily check off in the settings and check by hand instead.

<details>
<summary><b>Build it yourself</b></summary>

You need JDK 17 or newer and the Android SDK with platform 37. The easiest way is to open the project in [Android Studio](https://developer.android.com/studio). From the command line:

```
./gradlew assembleDebug
```

On Windows use `gradlew.bat assembleDebug`. The result is `app/build/outputs/apk/debug/app-debug.apk`.

The main screen is a web page in `app/src/main/assets`, shown in a WebView. The widgets, the quick conversion window and the updater are written in Java, in `app/src/main/java`.

### Release checklist

1. Raise `versionCode` and `versionName` in [app/build.gradle.kts](app/build.gradle.kts).
2. Add a section at the top of [CHANGELOG.md](app/src/main/assets/CHANGELOG.md) in all four languages. The app reads this file, so keep the format: `## X.Y — YYYY-MM-DD`, then `### English`, `### Русский`, `### Հայերեն`, `### Français` with `- ` bullets in plain text.
3. Check that `../signing/keystore.properties` is in place. It is stored next to the repository folder, never inside it, and contains `storeFile`, `storePassword`, `keyAlias` and `keyPassword`. Always sign with the same key: Android refuses an update signed with a different one.
4. Run `./gradlew assembleRelease`. The result is `app/build/outputs/apk/release/app-release.apk`.
5. Create a GitHub release with the tag `vX.Y`. It must not be a draft or a pre-release.
6. Attach the APK. It must be the only `.apk` file in the release, with no spaces in its name.
7. Paste the new changelog section into the release description.

The app reads `releases/latest` from the GitHub API and takes the version from the tag, the first `.apk` file, its `sha256` digest and the description.

</details>

## Data sources

- [Rates By Exchange Rate API](https://www.exchangerate-api.com), updated once a day.
- Backup rates from [exchange-api](https://github.com/fawazahmed0/exchange-api), CC0.
- Currency names and symbols from [Unicode CLDR](https://cldr.unicode.org), Unicode License v3.



## Русский`, `### Հայերեն`, `### Français` with `- ` bullets in plain text.
3. Check that `../signing/keystore.properties` is in place. It is stored next to the repository folder, never inside it, and contains `storeFile`, `storePassword`, `keyAlias` and `keyPassword`. Always sign with the same key: Android refuses an update signed with a different one.
4. Run `./gradlew assembleRelease`. The result is `app/build/outputs/apk/release/app-release.apk`.
5. Create a GitHub release with the tag `vX.Y`. It must not be a draft or a pre-release.
6. Attach the APK. It must be the only `.apk` file in the release, with no spaces in its name.
7. Paste the new changelog section into the release description.

The app reads `releases/latest` from the GitHub API and takes the version from the tag, the first `.apk` file, its `sha256` digest and the description.

## Data sources

- [Rates By Exchange Rate API](https://www.exchangerate-api.com), updated once a day.
- Backup rates from [exchange-api](https://github.com/fawazahmed0/exchange-api), CC0.
- Currency names and symbols from [Unicode CLDR](https://cldr.unicode.org), Unicode License v3.

## License

The code is under the [MIT License](LICENSE). Libraries, pictures and data have their own terms, listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). What the app stores and sends is described in [PRIVACY.md](PRIVACY.md).

Made with the help of [Claude Code](https://claude.com/claude-code).

## Русский

Небольшой конвертер валют для Android с виджетом и котом. Вводите сумму в одной валюте и сразу видите её во всех остальных. Без аккаунтов, рекламы и аналитики.

- Больше 160 валют с поиском, список и порядок выбираете сами.
- Примеры в поле суммы: `1200+350`.
- Работает без сети по последним сохранённым курсам. Можно задать свои курсы.
- Четыре виджета, вид выбирается прямо в списке виджетов Android: 2 валюты, все валюты в ряд, 4 столбиком и один курс 1×1. Нажатие открывает окно быстрого пересчёта.
- Цветовые темы для приложения и виджета, в том числе градиенты и своя.
- 15 вариантов значка приложения на выбор.
- Английский, русский, армянский и французский языки. По умолчанию включён английский, язык меняется в настройках.

Курсы показывают середину рынка и нужны только для справки: в обменниках и банках обычно на 1–3% хуже.

**Установка.** Нужен Android 7.0 или новее. Откройте на телефоне [последний релиз](https://github.com/samveselov/bangarang-exchange/releases/latest), скачайте файл `.apk` и откройте его. Android попросит разрешить установку из браузера: разрешите и нажмите «Установить».

**Обновления.** Раз в день, когда вы открываете приложение, оно проверяет, нет ли на GitHub новой версии, и предлагает обновиться. Файл скачивается только после нажатия «Обновить», а установку подтверждаете вы. Проверку можно выключить в настройках.

**Данные и лицензии.** Курсы: [Exchange Rate API](https://www.exchangerate-api.com), запасные курсы: [exchange-api](https://github.com/fawazahmed0/exchange-api), названия валют: [Unicode CLDR](https://cldr.unicode.org). Код под лицензией [MIT](LICENSE), остальное перечислено в [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). О данных на телефоне и в сети: [PRIVACY.md](PRIVACY.md#русский).

---

<p align="center">Made with love by Sam ♥</p>
