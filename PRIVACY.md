# Privacy

[Русский](#русский)

bangarang exchange collects nothing about you. It has no accounts, ads or analytics, and its author receives no data from it.

## What is stored on your phone

- the last amount, the chosen currencies and their order, and your own rates if you entered them;
- the language, color theme, widget and update settings;
- the last downloaded rates, and the time and result of the last update check.

All of this stays on the phone and is deleted when you uninstall the app. There is one exception that depends on you: if backup is turned on in your Android settings, Android itself may copy the app's settings to your Google account or to your new phone.

## When the app goes online

| Service | Why | When |
| --- | --- | --- |
| open.er-api.com ([Exchange Rate API](https://www.exchangerate-api.com)) | to download exchange rates | when you open the app or the quick window and the saved rates are more than an hour old, every few hours while the widget is on the home screen, and when you tap ↻ |
| api.github.com | to find out if there is a new version | once a day when you open the app, and when you tap "Check now" |
| github.com and the GitHub file server it redirects to | to download the new version | only after you tap "Update" |

The app sends no amounts, currencies or settings to them. As with any website, these services see your IP address. They handle it under their own rules: [Exchange Rate API terms](https://www.exchangerate-api.com/terms), [GitHub privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).

You can turn off automatic rate updates and the daily update check in Settings. Then the app goes online only when you tap a button.

## Permissions

- `INTERNET`: to download rates and updates.
- `REQUEST_INSTALL_PACKAGES`: to pass a downloaded update to the Android installer. Android asks you to confirm every installation.
- `WAKE_LOCK`, `RECEIVE_BOOT_COMPLETED`, `ACCESS_NETWORK_STATE`, `FOREGROUND_SERVICE`: added by WorkManager, the Android library that updates the widget in the background, waits for a connection and resumes after a restart.

The app has no access to your location, contacts, camera or files.

## Contact

Open an issue on [GitHub](https://github.com/samveselov/bangarang-exchange/issues). Issues are public, so please do not include personal data.

## Русский

bangarang exchange ничего о вас не собирает. В нём нет аккаунтов, рекламы и аналитики, и автор не получает от приложения никаких данных.

### Что хранится на телефоне

- последняя сумма, выбранные валюты и их порядок, а также свои курсы, если вы их ввели;
- язык, цветовая тема, настройки виджета и обновлений;
- последние скачанные курсы, время и результат последней проверки обновлений.

Всё это остаётся на телефоне и удаляется вместе с приложением. Одно исключение зависит от вас: если в настройках Android включено резервное копирование, сам Android может скопировать настройки приложения в ваш аккаунт Google или на новый телефон.

### Когда приложение выходит в интернет

| Сервис | Зачем | Когда |
| --- | --- | --- |
| open.er-api.com ([Exchange Rate API](https://www.exchangerate-api.com)) | скачать курсы валют | когда вы открываете приложение или окно быстрого пересчёта, а сохранённым курсам больше часа; раз в несколько часов, пока на главном экране стоит виджет; по кнопке ↻ |
| api.github.com | узнать, есть ли новая версия | раз в день, когда вы открываете приложение, и по кнопке «Проверить сейчас» |
| github.com и файловый сервер GitHub, куда он перенаправляет | скачать новую версию | только после нажатия «Обновить» |

Суммы, валюты и настройки приложение им не передаёт. Как и любой сайт, эти сервисы видят ваш IP-адрес и обращаются с ним по своим правилам: [условия Exchange Rate API](https://www.exchangerate-api.com/terms), [политика конфиденциальности GitHub](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).

Автоматическое обновление курсов и ежедневную проверку обновлений можно выключить в настройках. Тогда приложение выходит в интернет, только когда вы нажимаете кнопку.

### Разрешения

- `INTERNET`: скачивать курсы и обновления.
- `REQUEST_INSTALL_PACKAGES`: передать скачанное обновление установщику Android. Каждую установку подтверждаете вы.
- `WAKE_LOCK`, `RECEIVE_BOOT_COMPLETED`, `ACCESS_NETWORK_STATE`, `FOREGROUND_SERVICE`: их добавляет WorkManager, библиотека Android, которая обновляет виджет в фоне, ждёт появления сети и продолжает работу после перезагрузки.

Доступа к местоположению, контактам, камере и файлам у приложения нет.

### Связь

Пишите в [GitHub Issues](https://github.com/samveselov/bangarang-exchange/issues). Обращения там видны всем, поэтому не указывайте личные данные.
