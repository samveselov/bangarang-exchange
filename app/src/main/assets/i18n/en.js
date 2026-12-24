export default {
 name:'English',loc:'en-US',
 // main screen
 refresh:'Refresh rates',settings:'Settings',editCur:'Edit currencies',
 quick:c=>`Quick amounts, ${c}`,clear:'Clear the amount',ops:['plus','minus','times','divided by','equals'],
 live:t=>`Rates as of ${t}`,old:t=>`Offline, rates as of ${t}`,fallback:t=>`Offline, backup rates as of ${t}`,manual:'Your own rates, not updating',loading:'Updating rates…',
 fresh:'These are the latest rates',paused:'Paused: your own rates are on',resetYes:'Switch back',addRow:'Add a widget',
 author:'Author: samveselov on GitHub',
 // cat
 pet:'Pet the cat',purr:'purr ♥',wake:'meow?!',
 says:["Zdravstvuyte", "More!", "Left a bit… yes!", "Behind the ear!", "Not ticklish", "Got any fish?", "1 ֏ = 1 purr", "Will trade for cream", "Fee: one fish", "I’m at work", "High five!", "Zoomies!", "Lunch?", "Purr at par"],night:"It’s late…",bul:['Blub','Blub yourself'],pal:"Going your way",yum:"It wasn’t me.",
 // settings
 back:'Back',close:'Close',
 gLook:'Appearance',theme:'Color theme',share:'Share the app',shareHint:'Link, file or QR code',shareBy:[['Send a link','To the latest version on GitHub'],['Send the APK file','The version you have now'],['Show a QR code','For someone next to you']],qrNote:'Scan this code with another phone to get the latest version.',shareText:'bangarang exchange, a currency converter with widgets and a cat:',mode:'Light or dark',modes:['Same as phone','Light','Dark'],lang:'Language',
 gCur:'Currencies',curs:'My currencies',
 gRates:'Rates',auto:'Update rates automatically',autoHint:'When off, rates update only when you tap ↻',own:'Your own rates',ownHint:'For example, from a currency exchange',ownOn:'On, auto-update is paused',
 gWidget:'Home screen widget',widget:'Widgets',widgetHint:'And set it up: currencies, cat animation',
 gAbout:'About',news:"What's new",licenses:'Licenses and sources',privacy:'Privacy',
 gUpd:'App updates',updAuto:'Look for a new version once a day',updAutoHint:'Only when you open the app',updNow:'Check now',
 version:v=>`Version ${v}`,checked:t=>`checked ${t}`,checking:'Checking…',latest:'You have the latest version',updFail:"Couldn't check. Try again later.",available:v=>`Version ${v} is available`,
 update:'Update',never:"Don't ask again",later:'Later',downloading:p=>`Downloading… ${p}%`,confirm:'Confirm the update when Android asks',updErr:"Couldn't install the update",openPage:'Open the download page',
 // color theme
 preview:'Preview',previewHint:'Tap Apply to save',solid:'Solid colors',gradients:'Gradients',custom:'Custom theme',kinds:['Solid color','Gradient'],stops:['Color 1','Color 2'],dirs:['Left to right','Top to bottom'],hsl:['Hue','Saturation','Brightness'],
 colors:['Blue','Emerald','Cherry','Purple','Terracotta','Graphite','Lime','Lemon','Sky blue'],grads:['Sunset','Ocean','Northern lights','Berries','Night','Pomegranate','Mojito','Peach','Lagoon'],
 icon:'App icon',icons:['Classic','Armenia','Quebec','Version 1.0'],special:'Special',iconHint:'Your phone picks the icon shape, round or square. When you tap Apply, the app closes and the icon changes in a few seconds.',
 cancel:'Cancel',apply:'Apply',
 // currencies
 chosen:'Selected',dragHint:'Drag the dots to change the order. Keep at least two currencies.',add:'Add a currency',search:'Name or code',none:'Nothing found',move:'Move',remove:'Remove',
 // own rates
 ownNote:'Type a rate and it’s saved right away. Rates then stop updating until you tap “Back to automatic rates”.',reset:'Back to automatic rates',
 // widget
 addW:'Tap a widget to add it',wKinds:[['2 currencies','Wide'],['Up to 5 currencies','Wide, in a row'],['4 currencies','In a column'],['One rate','Small, icon-sized']],
 pinHint:'Or touch and hold an empty spot on your phone’s home screen, tap Widgets and find bangarang exchange.',
 pairT:'Shown in “2 currencies” and “One rate”',bigT:'Shown in “Up to 5 currencies” and “4 currencies”',bigHint:'The first ones from “My currencies”. Tap to change.',
 nth:n=>`Currency ${n}`,anim:'Animated cat',animHint:'Moves only while the home screen is visible',
 // first launch and what's new
 // первый запуск
 su:{purr:'Purrr',t:"Enter an amount and I'll convert it for you. With my widget, you can even do it right on your home screen.",ask:'Want to set up the app together?',yes:"Let's do it",skip:'Skip',skipAll:'Skip all',need:'Pick two currencies',more:'Pick one more',step:(a,b)=>`Step ${a} of ${b}`,color:'Which color do you like?',cur:'Which currencies do you need?',order:'Tap at least two. The first one you tap goes on top.',find:'Find your currency',next:'Next',wt:'Which widget would you like?',wx:'Tap one to add it to your home screen. You can convert right there, without opening the app.',end:'All set!',later:'You can change all of this later in Settings.',again:'Run setup again'},
 hi:"Barev! I'm Kotik, the currency cat.",hiTips:['Sums work too: 1200+350','I update rates once a day'],hiEnd:'You can pet me, too',hiGo:'Start converting',
 newIn:v=>`What's new in ${v}`,ok:'Got it',
 // licenses and privacy: [title, text, link]
 legal:[
  ['The app','Open source under the MIT License. Copyright (c) 2026 Sam (samveselov). Provided as is, without warranty.','https://github.com/samveselov/bangarang-exchange'],
  ['Exchange rates','Rates by Exchange Rate API. Mid-market rates for information only: currency exchanges and banks usually give 1–3% less.','https://www.exchangerate-api.com'],
  ['Backup rates','Used only until the app first goes online. From the exchange-api project, CC0.','https://github.com/fawazahmed0/exchange-api'],
  ['Calculator','exp4j library, Apache License 2.0.','https://github.com/fasseg/exp4j'],
  ['Android libraries','AndroidX WebKit, WorkManager and Kotlin, Apache License 2.0. WebKit includes part of Chromium, BSD license.','https://developer.android.com/jetpack/androidx'],
  ['Currency names and symbols','From Unicode CLDR, Unicode License v3.','https://cldr.unicode.org'],
  ['Cat','Based on Cat sprites by Shepardskin, OpenGameArt, CC0.','https://opengameart.org/content/cat-sprites'],
  ['Tools','Claude Code by Anthropic, Android Studio, Gradle.','https://claude.com/claude-code']],
 apache:'License texts',
 priv:['The app collects nothing about you: no accounts, ads or analytics.','Amounts, currencies and settings stay on this phone.','The app goes online for two things: to download rates from open.er-api.com and to check GitHub for updates. As with any website, these services see your IP address. You can turn off both in Settings.','Updates are downloaded from GitHub only after you tap Update.']
};
