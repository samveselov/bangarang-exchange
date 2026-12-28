# Privacy

[Русский](#русский)

bangarang exchange collects nothing about you. It has no accounts, ads or analytics, and its author receives nothing from it unless you write to them.

## What is stored on your phone

- what you typed last, the chosen currencies and their order, and your own rates if you entered them;
- the language, color theme, light or dark mode, app icon, widget and update settings;
- the exchange booth rates you entered, the booth history with your comments and the last charts you opened;
- the last downloaded rates, and the time and result of the last update check;
- if you added an add-on: its data and what you chose on its screens;
- the piggy bank, if you use it: your amounts, their rates and your comments. It is encrypted, see below;
- a few marks for the app itself, for example, which version you opened last.

All of this stays on the phone and is deleted when you uninstall the app. You can also delete a saved booth or the whole booth history in the app, and removing an add-on deletes its data. **Erase everything** in the menu deletes all of it at once. The app icon and the widgets stay where they are.

You can save your settings to a file, send the file, or copy the same thing as text. It contains the currencies, your own rates, colors and modes, the names of your add-ons, the bank you chose, and the booth history with your comments. It does not contain the amounts you typed. The file and the text are not encrypted, and they go only where you put them: the app sends them nowhere itself. Copied text stays in the clipboard, where your keyboard can see it.

There is one exception that depends on you: if backup is turned on in your Android settings, Android itself may copy this data to your Google account or to your new phone. The piggy bank is never part of that copy.

### Piggy bank

The amounts are kept in one encrypted file on your phone (AES-256). The key is in the Android Keystore, the protected storage of the phone, and cannot be copied from it. The app never sends these amounts anywhere and never puts them in the settings file, in the widgets or in a problem report.

Three settings are up to you: a four-digit PIN, protection against guessing it, and protection from prying eyes, which hides the amounts in the list of recent apps and blocks screenshots while the piggy bank is open. Without a PIN, anyone who holds your unlocked phone can open the piggy bank.

You can save a copy to a file. It is encrypted with the password you choose and goes only where you put it. The author does not know your PIN or your password and cannot recover them. If you forget the PIN, the piggy bank can only be erased and then loaded from a copy.

## When the app goes online

**[Exchange Rate API](https://www.exchangerate-api.com)** (`open.er-api.com`), to download exchange rates:

- when you open the app, return to it or open the quick window, if the saved rates are more than an hour old;
- when you add a widget, and every few hours while it is on the home screen;
- when you tap **Update manually**.

**[Frankfurter](https://frankfurter.dev)** (`api.frankfurter.dev`), to check the rates against a second source, to use it if the first one fails, and to show the rate chart:

- the rates: together with the first source, usually no more than twice a day;
- the chart: when you open it or choose another pair, if the saved chart is more than six hours old.

**[bangarang-banks](https://github.com/samveselov/bangarang-banks)** on GitHub (`raw.githubusercontent.com`), for the optional add-on with bank rates:

- its name and description for the list of add-ons: when you open the Add-ons screen, or after you load settings that name an add-on;
- the rates: only after you add the add-on, then when you open the app or return to it, if they are more than three hours old, and when you tap **Update manually**;
- the history of these rates: when you open it, if the saved one is more than six hours old.

**[bangarang-air](https://github.com/samveselov/bangarang-air)** on GitHub (`raw.githubusercontent.com`), for the optional add-on with air quality:

- its name and description for the list of add-ons: at the same moments as above;
- the air reading: only after you add the add-on, then when you open the app or return to it, if the saved one was downloaded more than half an hour ago, and when you tap **Update manually**;
- the history by day: when you open the add-on or return to its history, if yesterday is not in the saved one yet.

The app never contacts the site that measures the air.

**GitHub** (`api.github.com`, `github.com` and the file server it redirects to), for new versions of the app:

- to find out if there is one: once a day when you open the app or return to it, and when you tap "Check now";
- to download it: only after you tap "Update".

The app never sends them your amounts, settings, piggy bank, booth history or the bank you chose. What they can see:

- all of them: your IP address, as with any website, and possibly the phone model and Android version, which Android adds to requests;
- Frankfurter: the pair of currencies in the chart you open, because it has to return the right chart;
- GitHub: that your phone asked for a new version, the list of add-ons or the data of the one you added.

They handle this under their own rules: [Exchange Rate API terms](https://www.exchangerate-api.com/terms), [Frankfurter](https://frankfurter.dev/#faq), [GitHub privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).

The app does not contact banks. Links to websites open in your browser, and only when you tap them. If you share the app, Android passes the link or the file to the app you choose.

The screens are shown by Android WebView, a system component made by Google. The app has turned off its diagnostic reports to Google.

You can turn off automatic rate updates and the daily update check in the app menu, under the gear. Then the app goes online only when you tap a button, open a chart or open the Add-ons screen.

With **Stay offline** in the same menu, the app downloads nothing by itself, and neither do the widgets. When something needs the internet, it asks first, and your permission covers that one time only.

## If you report a problem

**Report a problem** at the bottom of the menu opens your own e-mail app, or the one in your browser, with a message to `bangarang.exchange.app@gmail.com`. The app does not send it: you do. The screen shows the whole message first. It contains:

- what you wrote;
- unless you turn it off: the app version, the Android version, the phone model, the WebView version, the language and the last screen you opened. On the website it is the site version, the browser and the kind of device instead of the phone details.

It never contains your amounts, your piggy bank, your own rates, the bank you chose or the booth history, unless you write them there yourself.

The author sees the address you write from and whatever you attach. The mailbox is at Gmail, so Google handles the messages under its own [privacy policy](https://policies.google.com/privacy).

## Permissions

- `INTERNET`: to download rates and updates.
- `REQUEST_INSTALL_PACKAGES`: to pass a downloaded update to the Android installer. Android asks you to confirm every installation.
- `WAKE_LOCK`, `RECEIVE_BOOT_COMPLETED`, `ACCESS_NETWORK_STATE`, `FOREGROUND_SERVICE`: added by WorkManager, the Android library that updates the widget in the background, waits for a connection and resumes after a restart.
- `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`: added by AndroidX. It belongs to this app only and keeps other apps from sending it internal messages.

The app has no access to your location, contacts or camera. It has no access to your files either: when you save or open a settings file or a copy of the piggy bank, you choose it in the Android window, and the app gets that file only.

## Web version

[The same converter in a browser](https://samveselov.github.io/bangarang-exchange/) follows the same rules: no accounts, ads or analytics. The differences:

- everything listed above is kept in your browser on your device and is gone if you clear the site data; Safari may erase it by itself if you don't open the page for a long time;
- the piggy bank is encrypted there too, but the protection is weaker: the key is kept in the same browser, so someone with access to the device itself could get to it, and the page cannot block screenshots;
- GitHub Pages serves the page and its new versions, so GitHub sees your IP address, as with any website;
- rates, charts and add-ons come from the same `open.er-api.com`, `api.frankfurter.dev` and `raw.githubusercontent.com`; the page does not ask for updates of the Android app and needs no permissions;
- with **Stay offline** on, the page itself downloads nothing without your permission, but each time you open the site, the browser asks GitHub Pages whether there is a new version of it. A page cannot turn that off.

## Contact

Write to bangarang.exchange.app@gmail.com, or open an issue on [GitHub](https://github.com/samveselov/bangarang-exchange/issues). Issues are public, so please do not include personal data there.

## Русский

bangarang exchange ничего о вас не собирает. В нём нет аккаунтов, рекламы и аналитики, и автор ничего от приложения не получает, если вы сами ему не напишете.

### Что хранится на телефоне

- то, что вы вписали последним, выбранные валюты и их порядок, а также свои курсы, если вы их ввели;
- язык, цветовая тема, светлый или тёмный режим, значок приложения, настройки виджета и обновлений;
- курсы обменников, которые вы вписали, история обменников с вашими комментариями и последние открытые графики;
- последние скачанные курсы, время и результат последней проверки обновлений;
- если вы добавили дополнение: его данные и то, что вы выбрали на его экранах;
- копилка, если вы ей пользуетесь: ваши суммы, их курсы и комментарии. Она зашифрована, подробнее ниже;
- несколько пометок для самого приложения, например какую версию вы открывали последней.

Всё это остаётся на телефоне и удаляется вместе с приложением. Записанный обменник или всю историю обменников можно удалить и в самом приложении, а если убрать дополнение, удалятся и его данные. **«Стереть всё»** в меню удаляет всё сразу. Значок и виджеты остаются на своих местах.

Настройки можно сохранить в файл, отправить файлом или скопировать текстом. Там валюты, свои курсы, цвет и режим, названия дополнений, выбранный банк и история обменников с вашими комментариями. Вписанных сумм там нет. Файл и текст не зашифрованы и попадают только туда, куда вы их положите: само приложение никуда их не передаёт. Скопированный текст остаётся в буфере обмена, его видит ваша клавиатура.

Одно исключение зависит от вас: если в настройках Android включено резервное копирование, сам Android может скопировать эти данные в ваш аккаунт Google или на новый телефон. Копилка в эту копию никогда не входит.

#### Копилка

Суммы лежат в одном зашифрованном файле на телефоне (AES-256). Ключ находится в Android Keystore, защищённом хранилище телефона, и скопировать его оттуда нельзя. Приложение никуда не передаёт эти суммы и не кладёт их ни в файл настроек, ни в виджеты, ни в письмо о проблеме.

Три настройки на ваш выбор: ПИН-код из четырёх цифр, защита от его подбора и защита от чужих глаз: пока копилка открыта, она прячет суммы в списке недавних приложений и запрещает снимки экрана. Без ПИН-кода копилку откроет любой, у кого в руках ваш разблокированный телефон.

Копию можно сохранить в файл. Он зашифрован паролем, который придумали вы, и попадает только туда, куда вы его положите. Автор не знает ни ПИН-кода, ни пароля и восстановить их не может. Если забыть ПИН-код, копилку можно только стереть и загрузить из копии.

### Когда приложение выходит в интернет

**[Exchange Rate API](https://www.exchangerate-api.com)** (`open.er-api.com`), чтобы скачать курсы валют:

- когда вы открываете приложение, возвращаетесь в него или открываете окно быстрого пересчёта, а сохранённым курсам больше часа;
- когда вы добавляете виджет, и раз в несколько часов, пока он на главном экране;
- по кнопке «Обновить вручную».

**[Frankfurter](https://frankfurter.dev)** (`api.frankfurter.dev`), чтобы сверить курсы со вторым источником, взять их оттуда, если первый не отвечает, и показать график курса:

- курсы: вместе с первым источником, обычно не чаще двух раз в день;
- график: когда вы открываете его или выбираете другую пару, а сохранённому графику больше шести часов.

**[bangarang-banks](https://github.com/samveselov/bangarang-banks)** на GitHub (`raw.githubusercontent.com`), для необязательного дополнения с курсами банков:

- его название и описание для списка дополнений: когда вы открываете экран «Дополнения» или загрузили настройки, в которых есть дополнение;
- курсы: только после того, как вы добавили дополнение; дальше, когда вы открываете приложение или возвращаетесь в него, если курсам больше трёх часов, и по кнопке «Обновить вручную»;
- история этих курсов: когда вы её открываете, а сохранённой больше шести часов.

**[bangarang-air](https://github.com/samveselov/bangarang-air)** на GitHub (`raw.githubusercontent.com`), для необязательного дополнения о качестве воздуха:

- его название и описание для списка дополнений: в те же моменты, что и выше;
- показания: только после того, как вы добавили дополнение; дальше, когда вы открываете приложение или возвращаетесь в него, если прошлые скачаны больше получаса назад, и по кнопке «Обновить вручную»;
- история по дням: когда вы открываете дополнение или возвращаетесь к его истории, а вчерашнего дня в сохранённой ещё нет.

К сайту, который измеряет воздух, приложение не обращается.

**GitHub** (`api.github.com`, `github.com` и файловый сервер, куда он перенаправляет), для новых версий приложения:

- узнать, есть ли новая версия: раз в день, когда вы открываете приложение или возвращаетесь в него, и по кнопке «Проверить сейчас»;
- скачать её: только после нажатия «Обновить».

Суммы, настройки, копилку, историю обменников и выбранный банк приложение им никогда не передаёт. Что они могут увидеть:

- все: ваш IP-адрес, как и любой сайт, и, возможно, модель телефона и версию Android, которые Android добавляет к запросам;
- Frankfurter: пару валют на графике, который вы открыли, иначе он не пришлёт нужный график;
- GitHub: что ваш телефон запросил сведения о новой версии, список дополнений или данные того, которое вы добавили.

Они обращаются с этим по своим правилам: [условия Exchange Rate API](https://www.exchangerate-api.com/terms), [Frankfurter](https://frankfurter.dev/#faq), [политика конфиденциальности GitHub](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).

К банкам приложение не обращается. Ссылки на сайты открываются в вашем браузере и только по нажатию. Если вы делитесь приложением, Android передаёт ссылку или файл в ту программу, которую вы выбрали.

Экраны показывает Android WebView, системный компонент Google. Отправку его диагностических отчётов в Google приложение отключило.

Автоматическое обновление курсов и ежедневную проверку обновлений можно выключить в меню приложения, под шестерёнкой. Тогда приложение выходит в интернет, только когда вы нажимаете кнопку, открываете график или экран «Дополнения».

В режиме **«Без интернета»**, он в том же меню, приложение ничего не скачивает само, и виджеты тоже. Если для чего-то нужен интернет, оно сначала спросит, и разрешение действует только на этот раз.

### Если вы сообщаете о проблеме

Кнопка **«Сообщить о проблеме»** внизу меню открывает вашу почтовую программу, на сайте ту, что выбрана в браузере, с письмом на `bangarang.exchange.app@gmail.com`. Отправляет его не приложение, а вы. Сначала экран показывает письмо целиком. В нём:

- то, что вы написали;
- если вы это не выключили: версия приложения, версия Android, модель телефона, версия WebView, язык и последний открытый экран. На сайте вместо сведений о телефоне версия сайта, браузер и вид устройства.

Сумм, копилки, своих курсов, выбранного банка и истории обменников там нет, если вы сами о них не напишете.

Автор видит адрес, с которого вы пишете, и всё, что вы приложили. Ящик находится в Gmail, поэтому с письмами работает и Google по своей [политике конфиденциальности](https://policies.google.com/privacy).

### Разрешения

- `INTERNET`: скачивать курсы и обновления.
- `REQUEST_INSTALL_PACKAGES`: передать скачанное обновление установщику Android. Каждую установку подтверждаете вы.
- `WAKE_LOCK`, `RECEIVE_BOOT_COMPLETED`, `ACCESS_NETWORK_STATE`, `FOREGROUND_SERVICE`: их добавляет WorkManager, библиотека Android, которая обновляет виджет в фоне, ждёт появления сети и продолжает работу после перезагрузки.
- `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`: его добавляет AndroidX. Оно принадлежит только этому приложению и не даёт другим приложениям слать ему внутренние сообщения.

Доступа к местоположению, контактам и камере у приложения нет. К файлам тоже: когда вы сохраняете или открываете файл настроек или копию копилки, вы сами выбираете его в окне Android, и приложение получает только его.

### Веб-версия

[Тот же конвертер в браузере](https://samveselov.github.io/bangarang-exchange/) работает по тем же правилам: без аккаунтов, рекламы и аналитики. Отличия:

- всё перечисленное выше хранится в вашем браузере, на вашем устройстве, и пропадёт, если очистить данные сайта; Safari может стереть их и сам, если долго не открывать страницу;
- копилка там тоже зашифрована, но защита слабее: ключ лежит в том же браузере, поэтому тот, у кого есть доступ к самому устройству, сможет до неё добраться, а запретить снимки экрана страница не может;
- страницу и её новые версии отдаёт GitHub Pages, поэтому GitHub видит ваш IP-адрес, как и любой сайт;
- курсы, графики и дополнения приходят с тех же `open.er-api.com`, `api.frankfurter.dev` и `raw.githubusercontent.com`; обновления приложения для Android страница не проверяет, разрешения ей не нужны;
- в режиме **«Без интернета»** сама страница ничего не скачивает без вашего разрешения, но при каждом открытии сайта браузер спрашивает у GitHub Pages, нет ли его новой версии. Отключить это страница не может.

### Связь

Пишите на bangarang.exchange.app@gmail.com или в [GitHub Issues](https://github.com/samveselov/bangarang-exchange/issues). Обращения на GitHub видны всем, поэтому не указывайте там личные данные.
