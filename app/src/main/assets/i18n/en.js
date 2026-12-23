export default {
 name:'English',loc:'en-US',
 // main screen
 refresh:'Refresh rates',settings:'Settings',editCur:'Add or reorder currencies',
 quick:c=>`Quick, ${c}:`,clear:'Clear',ops:['plus','minus','times','divided by','equals'],
 live:t=>`Rates as of ${t}`,old:t=>`Offline, rates as of ${t}`,fallback:t=>`Offline, backup rates as of ${t}`,manual:'Your own rates',loading:'Updating rates…',
 author:'Author: samveselov on GitHub',
 // cat
 pet:'Pet the cat',purr:'purr ♥',wake:'meow?!',
 // settings
 back:'Back',close:'Close',
 gLook:'Appearance',theme:'Color theme',share:'Share the app',shareHint:'Link, file or QR code',shareBy:[['Send a link','To the latest version on GitHub'],['Send the APK file','The version you have now'],['Show a QR code','For someone next to you']],qrNote:'Point a phone camera at the code to open the latest version.',shareText:'bangarang exchange, a currency converter with widgets and a cat:',mode:'Light or dark',modes:['Same as device','Light','Dark'],lang:'Language',
 gCur:'Currencies',curs:'Currencies on the main screen',
 gRates:'Rates',auto:'Update rates automatically',autoHint:'When off, rates change only after you tap ↻',own:'Your own rates',ownHint:'For example, from your exchange office',ownOn:'On, auto-update is paused',
 gWidget:'Home screen widget',widget:'Widget settings',widgetHint:'Add to the home screen, currencies, animated cat',
 gAbout:'About',news:"What's new",licenses:'Licenses and sources',privacy:'Privacy',source:'Source code on GitHub',
 gUpd:'App updates',updAuto:'Check for updates once a day',updAutoHint:'Only when you open the app',updNow:'Check for updates',
 version:v=>`Version ${v}`,checked:t=>`checked ${t}`,checking:'Checking…',latest:'You have the latest version',updFail:"Couldn't check, try again later",available:v=>`Version ${v} is available`,
 update:'Update',never:"Don't offer again",later:'Later',downloading:p=>`Downloading… ${p}%`,confirm:'Confirm the installation in the Android window',updErr:"Couldn't install the update",openPage:'Open the download page',
 // color theme
 preview:'Preview',previewHint:'Changes after you tap Apply',solid:'Solid colors',gradients:'Gradients',custom:'Custom theme',kinds:['One color','Gradient'],stops:['Color 1','Color 2'],dirs:['Left to right','Top to bottom'],hsl:['Hue','Saturation','Brightness'],
 colors:['Blue','Emerald','Cherry','Purple','Terracotta','Graphite','Lime','Lemon','Sky blue'],grads:['Sunset','Ocean','Northern lights','Berries','Night','Pomegranate','Mojito','Peach','Lagoon'],
 icon:'App icon',icons:['Classic','Armenia','Quebec','Version 1.0'],special:'Special',iconHint:'The phone picks the shape, round or square. After you tap Apply the app closes, and the icon changes in a few seconds.',
 cancel:'Cancel',apply:'Apply',
 // currencies
 chosen:'On the main screen',dragHint:'Drag the dots to change the order. Keep at least two currencies.',add:'Add a currency',search:'Name or code',none:'Nothing found',move:'Move',remove:'Remove',
 // own rates
 ownNote:'Change any rate and auto-update pauses until you tap the button below.',reset:'Back to automatic rates',
 // widget
 addW:'Tap a widget to add it',wKinds:[['2 currencies','4×1'],['All currencies','4×1, up to 5 in a row'],['4 currencies','In a column'],['One rate','1×1']],
 pinHint:'Or touch and hold an empty spot on the home screen, tap Widgets and find bangarang exchange.',
 pairT:'Currencies in “2 currencies” and “One rate”',bigT:'Currencies in “All currencies” and “4 currencies”',bigHint:'Taken from the app’s main screen, from the top down. Tap to change them there.',
 nth:n=>`Currency ${n}`,anim:'Animated cat',animHint:'Moves only while the home screen is visible',
 // first launch and what's new
 // первый запуск
 su:{purr:'Purrr',t:"Enter an amount and I'll convert it to the rest. You can even do it right on your home screen, in my widget.",ask:'Shall we set the app up for you?',yes:"Yes, let's",skip:'Skip',step:(a,b)=>`Step ${a} of ${b}`,color:'Which color do you like?',cur:'Which currencies do you need?',order:'Tap at least two, in order: the first one goes on top.',find:'Find your currency',next:'Next',wt:'Add a widget to your home screen?',wx:'Tap it and convert right there, without opening the app.',pin:'Add the widget',end:'All set!',later:'You can change everything in the settings.',again:'Run the first setup again'},
 hi:"Barev! I'm Kotik, I do currencies.",hiTips:['Sums work too: 1200+350','I update rates once a day'],hiEnd:'You can pet me, too.',hiGo:'Start',
 newIn:v=>`What's new in ${v}`,ok:'Got it',
 // licenses and privacy: [title, text, link]
 legal:[
  ['The app','Open source under the MIT License. Copyright (c) 2026 Sam (samveselov). Provided as is, without warranty.','https://github.com/samveselov/bangarang-exchange'],
  ['Exchange rates','Rates by Exchange Rate API. Mid-market rates for information only: exchange offices and banks usually give 1–3% less.','https://www.exchangerate-api.com'],
  ['Backup rates','Used only when there is no connection yet. From the currency-api project, CC0.','https://github.com/fawazahmed0/exchange-api'],
  ['Calculator','exp4j library, Apache License 2.0.','https://github.com/fasseg/exp4j'],
  ['Android libraries','AndroidX WebKit, WorkManager and Kotlin, Apache License 2.0. WebKit includes a part of Chromium, BSD license.','https://developer.android.com/jetpack/androidx'],
  ['Currency names and signs','From Unicode CLDR, Unicode License v3.','https://cldr.unicode.org'],
  ['Cat','Based on Cat sprites by Shepardskin, OpenGameArt, CC0.','https://opengameart.org/content/cat-sprites'],
  ['Tools','Claude Code by Anthropic, Android Studio, Gradle.','https://claude.com/claude-code']],
 apache:'License texts',
 priv:['The app collects nothing about you: no accounts, ads or analytics.','Amounts, currencies and settings stay on this phone.','The app goes online for two things: it downloads rates from open.er-api.com and checks GitHub for updates. As with any website, these services see your IP address. Both can be turned off in settings.','An update is downloaded from GitHub only after you tap “Update”.']
};
