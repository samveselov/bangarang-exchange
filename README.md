<p align="center">
  <img src="docs/banner.png" alt="bangarang exchange: a currency converter and piggy bank for Android with a cat">
</p>

<p align="center">
  <a href="https://github.com/samveselov/bangarang-exchange/releases/latest"><img src="https://img.shields.io/github/v/release/samveselov/bangarang-exchange?label=version&color=B6F000" alt="Latest version"></a>
  <img src="https://img.shields.io/badge/Android-8.0%2B-0B8A62" alt="Android 8.0 or newer">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2FD08A" alt="MIT License"></a>
</p>

<h3 align="center">
  <a href="https://github.com/samveselov/bangarang-exchange/releases/latest/download/bangarang-exchange.apk">⬇ Download the APK</a>
  &nbsp;·&nbsp;
  <a href="https://samveselov.github.io/bangarang-exchange/">Open in a browser</a>
  &nbsp;·&nbsp;
  <a href="#русский">Русский</a>
</h3>

A small currency converter and piggy bank for Android, with home screen widgets and a cat. Enter an amount in one currency and see it in all the others at once. Write down your money in different currencies, and the encrypted piggy bank shows what it adds up to. At an exchange booth, type in the rates from the board and see how much you would lose compared with the market. No account, no ads, no analytics.

To install it, download the APK on your phone, open the file and tap Install. [Step by step](#install)

No Android? The [web version](https://samveselov.github.io/bangarang-exchange/) opens in any modern browser and works offline after the first visit. It has no widgets.

<p align="center">
  <img src="docs/screenshots/main.png" width="23%" alt="Main screen: one amount in several currencies at once">
  <img src="docs/screenshots/piggy.png" width="23%" alt="Piggy bank: money in four currencies and what it adds up to">
  <img src="docs/screenshots/booth.png" width="23%" alt="Booth rate check: rates from the board next to the market rate, and how much you would lose">
  <img src="docs/screenshots/history.png" width="23%" alt="Booth history: the best rate of the day comes first">
  <img src="docs/screenshots/banks.png" width="23%" alt="Bank rates: banks sorted by rate, next to the market rate">
  <img src="docs/screenshots/chart.png" width="23%" alt="Rate chart for six months">
  <img src="docs/screenshots/themes.png" width="23%" alt="Color themes: solid colors and gradients with a preview">
  <img src="docs/screenshots/welcome.png" width="23%" alt="First launch: the cat offers to set up the app">
  <br><sub>Banks, booths, their rates and the amounts in the pictures are examples.</sub>
</p>

## Features

### Converting

- More than 160 currencies with search. You choose which ones to show and in what order.
- Sums and percent right in the amount field: `1200+350`, `12000−30%`.
- Two sources of rates. If one stops responding or drops a currency, the other steps in. If they differ by more than 5%, the app warns you.
- Works offline with the last saved rates, and warns you if they are more than three days old. Built-in backup rates cover a first launch without a connection.
- With “Stay offline” on, the app goes online only when you allow it, each time. You can also move your settings to another phone as a file or text, or erase everything.
- Your own rates instead of the automatic ones, for example, from an exchange booth.

### Piggy bank

- **All your money in one total.** Write down how much you have in each currency and see what it adds up to, in up to five currencies at once. Tap the pig at the top, next to the gear.
- **The rate you exchanged at.** Give an amount your own rate, or enter how much you paid and the app works out the rate.
- **History.** Everything you added or took out, with comments. It shows what the money was worth on the day you added it.
- **Encrypted.** The amounts stay on your phone. You can lock them with a PIN, slow down anyone who tries to guess it, and hide the amounts in the list of recent apps.
- **A copy with a password** moves the piggy bank to another device. Android backups do not include it, so without a copy it will be empty on a new phone.
- The app only counts: it holds no real money. In the web version the protection is weaker, because the key is kept in the same browser. [More about it](PRIVACY.md#web-version)

### Exchange booths and chart

- **Booth rate check.** Copy the rates from the board of an exchange booth. Before you exchange, you see how much you would lose compared with the market rate.
- **Booth history.** Save the booths you pass and add a comment. The best rate of the day comes first.
- **Rate chart** for a week, a month, six months or a year. Slide your finger along it to see the rate on any day.

### Add-ons

Add-ons are extra data that not everyone needs. The app works without them and downloads their data only after you add them. For example, with bank rates you can compare banks with the market rate, convert at the rate of the bank you choose and see how its rate changed. Bank rates are not available for every country yet. Another add-on shows the air quality index with a chart and the history by day, for one city so far.

### Widgets

- Four kinds to choose from right in the Android widget list: 2 currencies, up to 5 currencies in a row, 4 currencies in a column, and one rate in a single cell.
- Tap a widget to convert in a small window without opening the app. Tap a result there to copy it.

<p align="center">
  <img src="docs/widgets.png" width="100%" alt="The four widgets: 4 currencies in a column, up to 5 currencies in a row, 2 currencies, and one rate in a single cell">
</p>

### Looks

- Color themes for the app and the widgets: solid colors, gradients or your own. Light or dark mode.
- App icons in different colors.
- A quick setup on first launch: color, currencies, a widget and a short look at the booth check, the piggy bank, bank rates and the chart.
- English, Russian, Armenian and French. The app follows the phone language, or you can pick one in the menu.
- A cat that you can pet.

<p align="center">
  <img src="docs/icons.png" width="720" alt="App icons in different colors">
</p>

> Rates are for information only. The market rate is halfway between buying and selling, so banks and exchange booths usually give less.

## Install

You need Android 8.0 or newer. The file is smaller than 1&nbsp;MB. If the screens look broken, update Android System WebView in Google Play.

1. On your phone, download [bangarang-exchange.apk](https://github.com/samveselov/bangarang-exchange/releases/latest/download/bangarang-exchange.apk).
2. Open the downloaded file. Android will ask you to allow installing apps from your browser: allow it and go back.
3. Tap Install.

What is new in each version is on the [releases page](https://github.com/samveselov/bangarang-exchange/releases).

## Updates

Once a day, when you open the app, it asks GitHub whether there is a newer release. If there is one, the app shows what is new and offers to update. The file is downloaded only after you tap Update, its SHA-256 checksum is compared with the one GitHub publishes, and Android asks you to confirm the installation. The first time, Android will also ask you to allow this app to install updates.

You can turn off the daily check in the menu and check manually instead.

<details>
<summary><b>Build it yourself</b></summary>

You need JDK 17 or newer and the Android SDK with platform 37. The easiest way is to open the project in [Android Studio](https://developer.android.com/studio). From the command line:

```
./gradlew assembleDebug
```

On Windows use `gradlew.bat assembleDebug`. The result is `app/build/outputs/apk/debug/app-debug.apk`.

The screens of the app are one web page in `app/src/main/assets`, shown in a WebView. The widgets, the quick conversion window and the updater are written in Java, in `app/src/main/java`.

### Release checklist

1. Raise `versionCode` and `versionName` in [app/build.gradle.kts](app/build.gradle.kts).
2. Add a section at the top of [CHANGELOG.md](app/src/main/assets/CHANGELOG.md) in all four languages. The app reads this file, so keep the format: `## X.Y.Z — YYYY-MM-DD`, then `### English`, `### Русский`, `### Հայերեն`, `### Français` with `- ` bullets in plain text.
3. Check that `../signing/keystore.properties` is in place. It is stored next to the repository folder, never inside it, and contains `storeFile`, `storePassword`, `keyAlias` and `keyPassword`. Always sign with the same key: Android refuses an update signed with a different one.
4. Run `./gradlew assembleRelease`. The result is `app/build/outputs/apk/release/app-release.apk`.
5. Create a GitHub release with the tag `vX.Y.Z`. It must not be a draft or a pre-release.
6. Attach the APK. Name it `bangarang-exchange.apk`, without the version, so that the permanent download link keeps working. It must be the only `.apk` file in the release.
7. Paste the new changelog section into the release description.

The app reads `releases/latest` from the GitHub API and takes the version from the tag, the first `.apk` file, its `sha256` digest and the description.

</details>

## Data sources

- [Rates By Exchange Rate API](https://www.exchangerate-api.com), updated once a day.
- Second source and rate chart: [Frankfurter](https://frankfurter.dev), a daily blend of rates from central banks and other official sources.
- Optional add-ons, downloaded only if you add them: [bangarang-banks](https://github.com/samveselov/bangarang-banks) for bank rates and [bangarang-air](https://github.com/samveselov/bangarang-air) for air quality (data under the [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)).
- Backup rates: [exchange-api](https://github.com/fawazahmed0/exchange-api), CC0.
- Currency names and symbols: [Unicode CLDR](https://cldr.unicode.org), Unicode License v3.

## Something wrong?

Tap **Report a problem** at the bottom of the menu, write to bangarang.exchange.app@gmail.com or open an [issue](https://github.com/samveselov/bangarang-exchange/issues). Issues are public.

## License

The code is under the [MIT License](LICENSE). Libraries, pictures and data have their own terms, listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). What the app stores and sends is described in [PRIVACY.md](PRIVACY.md).

Made with the help of [Claude Code](https://claude.com/claude-code).

## Русский

Небольшой конвертер валют и копилка для Android, с виджетами и котом. Вводите сумму в одной валюте и сразу видите её во всех остальных. Впишите свои деньги в разных валютах, и зашифрованная копилка покажет, сколько это вместе. У обменника впишите курсы с табло и увидите, сколько потеряете по сравнению с рыночным курсом. Без аккаунтов, рекламы и аналитики.

Чтобы установить, скачайте APK на телефон, откройте файл и нажмите «Установить». [По шагам](#установка)

Нет Android? [Веб-версия](https://samveselov.github.io/bangarang-exchange/) открывается в любом современном браузере и после первого раза работает без интернета. Виджетов в ней нет.

### Возможности

#### Пересчёт

- Больше 160 валют с поиском. Какие показывать и в каком порядке, выбираете вы.
- Суммы и проценты прямо в поле суммы: `1200+350`, `12000−30%`.
- Два источника курсов. Если один не отвечает или убрал валюту, выручит другой. Если они расходятся больше чем на 5%, приложение предупредит.
- Работает без сети по последним сохранённым курсам и предупреждает, если им больше трёх дней. Для первого запуска без сети есть встроенные запасные курсы.
- Свои курсы вместо автоматических, например из обменника.

#### Копилка

- **Все деньги одной суммой.** Впишите, сколько у вас в каждой валюте, и увидите, сколько это вместе. Итог можно показать сразу в нескольких валютах, до пяти. Нажмите на свинку вверху, рядом с шестерёнкой.
- **Курс, по которому вы меняли.** К сумме можно вписать свой курс или сколько вы заплатили, тогда курс посчитает приложение.
- **История.** Всё, что вы добавили и взяли, с комментариями. Видно, сколько эти деньги стоили в тот день, когда вы их добавили.
- **Всё зашифровано.** Суммы остаются на вашем телефоне. Вход можно закрыть ПИН-кодом, включить паузы от подбора и спрятать суммы в списке недавних приложений.
- **Копия с паролем** переносит копилку на другое устройство. В резервную копию Android она не входит, поэтому без своей копии на новом телефоне копилка будет пустой.
- Приложение только считает, самих денег в нём нет. В веб-версии защита слабее: ключ лежит в том же браузере. [Подробнее](PRIVACY.md#веб-версия)

#### Обменники и график

- **Сверить курс обменника.** Впишите курсы с табло и ещё до обмена увидите, сколько потеряете по сравнению с рыночным курсом.
- **История обменников.** Записывайте обменники по дороге и добавляйте комментарий. Лучший курс дня будет первым.
- **График курса** за неделю, месяц, полгода или год. Ведите по нему пальцем, чтобы увидеть курс на любой день.

#### Дополнения

Дополнения приносят данные, которые нужны не всем. Приложение работает и без них, а скачивает эти данные, только когда вы добавите дополнение. Например, с курсами банков можно сравнить банки с рыночным курсом, считать по курсу выбранного банка и посмотреть, как он менялся. Курсы банков есть пока не для всех стран.

#### Виджеты

- Четыре вида на выбор прямо в списке виджетов Android: 2 валюты, до 5 валют в ряд, 4 валюты столбиком и один курс в одной клетке.
- Нажмите на виджет, чтобы пересчитать сумму в маленьком окне, не открывая приложение. Нажатие на результат там копирует его.

#### Внешний вид

- Цветовые темы для приложения и виджетов: однотонные, градиенты или своя. Светлый или тёмный режим.
- Значки приложения разных цветов.
- Быстрая настройка при первом запуске: цвет, валюты, виджет и короткий показ сверки, копилки, курсов банков и графика.
- Английский, русский, армянский и французский. Язык берётся с телефона, или его можно выбрать в меню.
- Кот, которого можно погладить.

> Курсы нужны только для справки. Рыночный курс лежит посередине между покупкой и продажей, поэтому в банках и обменниках обычно дают меньше.

### Установка

Нужен Android 8.0 или новее. Файл меньше 1&nbsp;МБ. Если экраны выглядят сломанными, обновите Android System WebView в Google Play.

1. Скачайте на телефон [bangarang-exchange.apk](https://github.com/samveselov/bangarang-exchange/releases/latest/download/bangarang-exchange.apk).
2. Откройте скачанный файл. Android попросит разрешить установку приложений из браузера: разрешите и вернитесь назад.
3. Нажмите «Установить».

Что нового в каждой версии, написано на [странице релизов](https://github.com/samveselov/bangarang-exchange/releases).

### Обновления

Раз в день, когда вы открываете приложение, оно спрашивает у GitHub, нет ли новой версии. Если она есть, приложение показывает, что нового, и предлагает обновиться. Файл скачивается только после нажатия «Обновить», его контрольная сумма SHA-256 сверяется с той, которую публикует GitHub, а установку подтверждаете вы. В первый раз Android ещё попросит разрешить этому приложению устанавливать обновления.

Ежедневную проверку можно выключить в меню и проверять вручную.

<details>
<summary><b>Собрать самому</b></summary>

Нужны JDK 17 или новее и Android SDK с платформой 37. Проще всего открыть проект в [Android Studio](https://developer.android.com/studio). Из командной строки: `./gradlew assembleDebug`, в Windows `gradlew.bat assembleDebug`. Результат: `app/build/outputs/apk/debug/app-debug.apk`.

Все экраны приложения собраны на одной веб-странице в `app/src/main/assets`, её показывает WebView. Виджеты, окно быстрого пересчёта и обновление написаны на Java, в `app/src/main/java`. Порядок выпуска версии описан выше по-английски, в разделе Release checklist.

</details>

### Источники данных

- [Rates By Exchange Rate API](https://www.exchangerate-api.com), курсы обновляются раз в день.
- Второй источник и график курса: [Frankfurter](https://frankfurter.dev), ежедневная смесь курсов центробанков и других официальных источников.
- Необязательные дополнения, скачиваются, только если вы их добавили: [bangarang-banks](https://github.com/samveselov/bangarang-banks), курсы банков, и [bangarang-air](https://github.com/samveselov/bangarang-air), качество воздуха (данные по лицензии [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)).
- Запасные курсы: [exchange-api](https://github.com/fawazahmed0/exchange-api), CC0.
- Названия и знаки валют: [Unicode CLDR](https://cldr.unicode.org), Unicode License v3.

### Что-то не так?

Нажмите **«Сообщить о проблеме»** внизу меню, напишите на bangarang.exchange.app@gmail.com или откройте [обращение на GitHub](https://github.com/samveselov/bangarang-exchange/issues). Обращения видны всем.

### Лицензия

Код под лицензией [MIT](LICENSE). У библиотек, картинок и данных свои условия, они перечислены в [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Что приложение хранит и отправляет, описано в [PRIVACY.md](PRIVACY.md#русский).

Сделано с помощью [Claude Code](https://claude.com/claude-code).

---

<p align="center">Made with love by Sam ♥</p>
