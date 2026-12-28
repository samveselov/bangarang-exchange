export default {
 name:'English',loc:'en-US',
 // main screen
 refresh:'Refresh rates',editCur:'Edit currencies',
 quick:c=>`Quick amounts, ${c}`,clear:'Clear the amount',ops:['plus','minus','times','divided by','percent','three zeros','equals'],
 live:t=>`Rates as of ${t}`,old:t=>`Offline, rates as of ${t}`,fallback:t=>`Offline, backup rates as of ${t}`,manual:'Your own rates, not updating',loading:'Updating rates…',
 aged:t=>`Old rates, as of ${t}`,second:t=>`Rates as of ${t}, second source`,real:'Market rate. Booths usually give less',vs:'Compare with the market rate',
 apart:(c,p)=>`${c}: the sources differ by ${p}`,apartNote:'The app can’t tell which one is right and uses the first. Check with your bank before you exchange.',
 got:t=>`Market rates updated ${t}`,paused:'Paused: your own rates are on',resetYes:'Switch back',addRow:'Add a widget',
 author:'Author: samveselov on GitHub',
 // cat
 pet:'Pet the cat',purr:'purr ♥',wake:'meow?!',
 says:["Zdravstvuyte", "More!", "Left a bit… yes!", "Behind the ear!", "Not ticklish", "Got any fish?", "1 ֏ = 1 purr", "Will trade for cream", "Fee: one fish", "I’m at work", "High five!", "Zoomies!", "Lunch?", "Purr at par"],night:"It’s late…",brag:["I learned something new!","Check out what I can do!"],held:["I’m looong","Got you!","Again!"],hk:["Shai-bu!","Clang!","Goooal!","Overtime!"],smog:["Ah… aah…","ACHOO!"],box:'Just a box',bul:['Blub','Blub yourself'],pal:"Going your way",yum:"It wasn’t me.",
 // settings
 back:'Back',close:'Close',
 menu:'Menu',feats:'Features',nick:{hand:'',own:'',booths:''},
 gLook:'Appearance',theme:'Color theme',share:'Share the app',shareBy:[['Send a link','For Android and for a browser'],['Show a QR code','For a friend next to you'],['Send the APK file','For Android, works without internet']],qr:{t:'QR code',by:['Android','Web / Safari'],note:['Opens the app’s page on GitHub, where you can download it.','Opens in Safari or another browser. There is nothing to install.']},shareText:'bangarang exchange, a currency converter with a cat',shareTo:['For Android:','In a browser:'],mode:'Light or dark',modes:['Same as phone','Light','Dark'],lang:'Language',
 gCur:'Currencies',curs:'My currencies',
 gRates:'Rates',auto:'Update rates automatically',autoHint:'When off, rates update only when you tap ↻',own:'Your own rates',ownOn:'On',
 widget:'Widgets',
 gData:'Your data',
 // «Без интернета», перенос файлом, «Стереть всё»
 net:{t:'Stay offline',hint:'Goes online only when you allow it, each time',wait:'Paused: “Stay offline” is on',ask:'Go online once?',askP:'“Stay offline” will remain on.',yes:'Go online',load:'Load from the internet',none:'Nothing here: “Stay offline” is on.',backup:t=>`Backup rates as of ${t}`},
 file:{t:'Move your settings',hint:'As a file or text, to another phone or a browser',what:'The file holds your currencies, your own rates, colors, add-ons and the booth history with comments.',not:'The app icon and widgets are not included.',by:{save:['Save a file','You choose where'],send:['Send a file','By messenger or e-mail'],text:['Show as text','So that you can copy it'],open:['Load from a file','One you saved or received'],paste:['Load from text','Paste what you copied']},net:'The data will come from the internet',out:'Copy all the text and paste it on another phone or in a browser.',copy:'Copy',copied:'Copied',self:'The text is selected, copy it',here:'Paste all the text here',badText:'These are not bangarang exchange settings, or part of the text is missing',
  ask:'Load these settings?',from:d=>`File from ${d}`,warn:'Your current settings will be replaced. The booth entries will be added to yours. Only load your own settings or those from someone you trust.',own:'Rates from the file instead of market rates',gone:'Will be removed, back to market rates',bank:'Main screen uses the rate of this bank',on:'Will turn on, rates won’t update by themselves',off:'Will turn off',yes:'Load',done:'File saved',bad:'This is not a bangarang exchange settings file',fail:'That didn’t work. Please try again'},
 rep:{t:'Report a problem',what:'What happened',more:['Add phone details','Add browser details'],moreHint:'They help find the cause',see:'What the developer will see',note:'Your e-mail will open with this message. You can attach a screenshot there.',no:'E-mail didn’t open? Copy the text and send it to',
  long:'The message is long, so the text will be copied for you. Paste it when your e-mail opens.',paste:'Paste the copied text here.',none:'No e-mail app found',copied:'The text is copied. Send it to',self:'Copy the text and send it to',send:'Send',app:['App','Website'],lang:'Language',before:'Before this',main:'Main screen'},
 wipe:{t:'Erase everything',hint:'Back to the first launch',ask:'Erase everything?',p:'This deletes your currencies, your own rates, colors, add-ons and the booth history with comments. You can’t get them back.',not:'The app icon and widgets stay on your home screen.',off:'“Stay offline” will turn off.',yes:'Erase',hold:'Hold'},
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
 // cash in hand
 buyIs:(a,b)=>`The booth buys ${a} from you. For 1 ${a} you get this many ${b}. This is the smaller number.`,sellIs:(a,b)=>`The booth sells ${a} to you. For 1 ${a} you pay this many ${b}. This is the bigger number.`,cols:['you get','you pay'],fillIn:'Copy the numbers from the board',pricesIn:'prices in',howMuch:'Amount',mid:s=>`market ${s}`,
 swapped:'BUY is usually lower than SELL. Check that the columns aren’t mixed up.',
 booths:'Booth history',where:'Comment: street, mall',boothAdd:n=>`Save booth #${n}`,no:n=>`#${n}`,days:['Today','Yesterday'],sortBy:c=>`Best ${c} rates first`,best:'best',spread:(d,s)=>`Difference between best and worst: ${d} on ${s}`,gapNote:'The percentage shows how far the rate was from the market when you saved it.',oldDays:'Earlier days: these rates may have changed.',noBooths:'Today’s list will appear here. The best rate comes first.',
 bestToday:(r,w)=>`Best today: ${r}, ${w}`,entries:n=>`Entries: ${n}`,boothsClear:'Clear history',clearAsk:'Clear history?',clearAll:n=>`This deletes the entries for all currencies: ${n}. You can’t get them back.`,boothDel:'Delete',boothUse:'Put on the board',
 hand:'Booth rate check',getFor:(x,y)=>`You give ${x} and get ${y}`,payFor:(x,y)=>`You get ${x} and pay ${y}`,
 atMarket:s=>`At the market rate: ${s}`,lose:(s,p)=>`You’d lose ${s}, or ${p}`,gain:(s,p)=>`${s} better than the market, or ${p}`,even:'Almost the market rate',odd:'This is very far from the market rate. Check for a typo.',
 useAll:s=>`Use ${s} everywhere`,using:'This rate now applies across the whole app. Rates no longer update by themselves.',
 // add-ons and bank rates
 ad:{title:'Add-ons',add:'Add',drop:'Remove',open:'Open',why:'Add-ons are optional. Their data isn’t downloaded until you add them.',from:'The list and the add-on data come from GitHub.',fail:'Couldn’t load the list. Check your connection.',part:'Some add-ons didn’t load. Check your connection.',addFail:'Couldn’t download the data. Check your connection and try again.'},
 air:{now:'Air Quality Index (AQI)',lv:['Good air','Moderate air','Unhealthy for sensitive groups','Unhealthy air','Very unhealthy air','Hazardous air'],pm:'Pollutant: PM2.5 =',unit:'µg/m³',
  tip:['Spend time outside and air your rooms as much as you like.','Going out is fine. If you are sensitive to pollution, cut down on long exertion outdoors.','Children, older adults and people with heart or lung disease should exert themselves less outdoors.','Spend less time outdoors and keep the windows closed. A respirator helps.','Stay home and turn on an air purifier. Outdoors, wear a respirator that filters fine particles.','Don’t go out unless you have to. Close the windows, turn on an air purifier and wear a respirator outdoors.'],
  temp:'Weather:',hum:'Humidity:',st:['station','stations','stations'],old:'This reading is more than 12 hours old, so it may be different now.',hist:'History by day',late:'old\ndata',how:'The reading is updated about every 3 hours. The higher the index, the more harmful the air.',lic:(s,l)=>`Contains information from ${s}, available under ${l}.`,
  avg:'Average',tap:'Slide a finger along the chart to see the index for any day.',byDay:'By day',day:'Day',more:'30 more days',mean:'The index and PM2.5 are daily averages. The arrow shows the change from the day before. Today will appear tomorrow.',from:s=>`Data from ${s}.`},
 bn:{title:'Bank rates',now:(b,k)=>`Now: ${b}, ${k}`,best:(x,y)=>`Get up to ${y} for ${x}`,kinds:['Cash','Non-cash'],give:c=>`Give ${c}`,get:c=>`Get ${c}`,market:'Market rate',back:'Put back on the main screen',bank:'Bank',ask:'Check the rate with the bank before you exchange.',own:t=>`rate as of ${t}`,mark:'market',
  iGive:'I give',iGet:'I get',swap:'Swap currencies',buys:c=>`On the board this is BUY: the bank buys ${c}`,sells:c=>`On the board this is SELL: the bank sells ${c}`,fair:s=>`At the market rate it would be ${s}`,use:'Use on the main screen',on:'Now on the main screen',hist:'Rate history',site:'Bank website',wid:'The main screen uses one rate, BUY: what the bank paid for your currency. Widgets and the quick window use the market rate.',
  more:(s,d)=>`At a bank you’d get ${s}, ${d} more`,less:(s,d)=>`At a bank you’d pay ${s}, ${d} less`,etc:(l,n)=>`${l} and ${n} more`},
 // chart
 chart:'Rate chart',spans:['Week','Month','6 months','Year'],over:['Over a week','Over a month','Over 6 months','Over a year'],high:'Highest',low:'Lowest',chartTip:'Slide your finger along the chart to see the rate on any day.',chartSrc:'Market rate, data from Frankfurter. Booths usually give less.',
 ch:{go:'Chart',tabs:['Market','Bank','Compare','All'],what:'Currency and type of rate',side:'Give or get',vs:'vs market',bank:'Add a bank to the chart',full:'Three banks is the limit. To add another, remove one with ×.',pick:'Add a bank',drop:b=>`Remove from comparison: ${b}`,best:'best rate',no:'No rate on this day',n:['bank','banks','banks'],wins:(b,w,n)=>`Most often the best rate: ${b}, ${w} of ${n} days.`,tip:'Tap a bank to highlight its line.',
  none:'No history for this bank yet.',since:d=>`This bank’s history starts on ${d} and grows every day.`,sinceOf:(b,d)=>`${b}: history starts on ${d} and grows every day.`,idle:'Banks usually don’t change their rates on weekends.',sinceMost:d=>`For most banks, history starts on ${d} and grows every day.`,src:'Market data from Frankfurter, bank rates from the banks’ websites, bangarang-banks project.'},
 wait:'Loading…',noHist:'No history for this pair of currencies',histFail:'Couldn’t load the chart. Check your connection.',retry:'Try again',
 // widget
 addW:'Tap a widget to add it',wKinds:[['2 currencies','Wide'],['Up to 5 currencies','Wide, in a row'],['4 currencies','In a column'],['One rate','Small, icon-sized']],
 pinHint:'Or touch and hold an empty spot on your phone’s home screen, tap Widgets and find bangarang exchange.',
 pairT:'Shown in “2 currencies” and “One rate”',bigT:'Shown in “Up to 5 currencies” and “4 currencies”',bigHint:'The first ones from “My currencies”. Tap to change.',
 nth:n=>`Currency ${n}`,anim:'Animated cat',animHint:'Moves only while the home screen is visible',
 // first launch and what's new
 // первый запуск
 su:{purr:'Purrr',ask:'Want to set up the app together?',yes:'Let’s do it',skip:'Skip',skipAll:'Skip all',need:'Pick two currencies',more:'Pick one more',step:(a,b)=>`Step ${a} of ${b}`,color:'Which color do you like?',cur:'Which currencies do you need?',order:'Tap at least two. The first one you tap goes on top.',find:'Find your currency',next:'Next',wt:'Which widget would you like?',wx:'Tap one to add it to your home screen. You can convert right there, without opening the app.',end:'All set!',again:'Run setup again',
  can:[['I convert any amount','Into all your currencies, even in a widget'],['I check the booth’s rate','See what you’d lose before you exchange'],['I know bank rates','If you want them, not for every country yet']],
  at:['The button at the bottom','The button with this icon, just above','The gear at the top right','There too, in Add-ons'],
  ex:'Example',bt:'Changing money at a booth?',bx:'Copy the rate from the board, and I’ll tell you how much you lose compared with the market.',bh:'Save a few, and today’s best one goes on top',lt:'Which bank has the better rate?',lx:'The best rate comes first. Enter an amount to see what you get at each bank.',ln:'I’ll show how to turn it on in the next step.',kt:'Bank rates and the chart',kx:'See how the rate changed over a week, a month or a year.',ab:['Bank A','Bank B','Bank C'],on:'How to turn on the banks',how:['Tap the gear at the top right','Open “Add-ons” and add the banks','Their history appears in “Rate chart”'],kn:'The market chart works right away. Bank rates are not available for every country yet.',
  rest:'Widgets and settings'},
 hi:'Barev! I’m Kotik, the currency cat.',hiGo:'Start converting',
 newIn:v=>`What's new in ${v}`,ok:'Got it',
 // licenses and privacy: [title, text, link]
 legal:[
  ['The app','Open source under the MIT License. Copyright (c) 2026 Sam (samveselov). Provided as is, without warranty.','https://github.com/samveselov/bangarang-exchange'],
  ['Exchange rates','Rates by Exchange Rate API. Mid-market rates for information only: banks and exchange offices give less, and noticeably less for cash rubles.','https://www.exchangerate-api.com'],
  ['Second source and chart','Frankfurter, a blend of central bank rates from many countries. The app checks the main rates against it and uses it if the main source doesn’t respond.','https://frankfurter.dev'],
  ['Add-ons','Optional data that you add yourself. The app gets it from GitHub. Each add-on shows its source on its own screen. The bangarang-banks project collects the bank rates. They are for information only: check with the bank before you exchange.','https://github.com/samveselov/bangarang-banks'],
  ['Air quality','Optional add-on. The bangarang-air project collects the data and shares it under ODbL 1.0. The source is shown on the add-on’s screen.','https://github.com/samveselov/bangarang-air'],
  ['Backup rates','Used only until the app first goes online. From the exchange-api project, CC0.','https://github.com/fawazahmed0/exchange-api'],
  ['Calculator','exp4j library, Apache License 2.0.','https://github.com/fasseg/exp4j'],
  ['Android libraries','AndroidX WebKit, WorkManager and Kotlin, Apache License 2.0. WebKit includes part of Chromium, BSD license.','https://developer.android.com/jetpack/androidx'],
  ['Currency names and symbols','From Unicode CLDR, Unicode License v3.','https://cldr.unicode.org'],
  ['Cat','Based on Cat sprites by Shepardskin, OpenGameArt, CC0.','https://opengameart.org/content/cat-sprites'],
  ['Tools','Claude Code by Anthropic, Android Studio, Gradle.','https://claude.com/claude-code']],
 apache:'License texts',
 priv:['The app collects nothing about you: no accounts, ads or analytics.','Amounts, your list of currencies, settings and the booth history with your comments stay on this phone. In the menu you can save them to a file or erase them. If backup is on in Android, the system may copy them to your Google account.','Without add-ons, the app goes online for three things: to download rates from open.er-api.com and api.frankfurter.dev, to show the chart from api.frankfurter.dev, and to check GitHub for updates. As with any website, these services see your IP address and, for the chart, the pair of currencies you chose. You can turn off automatic rate updates and the update check in the menu. The menu also has “Stay offline”: with it on, the app goes online only when you allow it.','Add-ons are optional. When you open the Add-ons screen, their list is downloaded from raw.githubusercontent.com (github.com/samveselov/bangarang-banks and github.com/samveselov/bangarang-air). The data of an add-on comes from the same place, and only if you have added it. What you convert and which bank you choose is never sent there.','Updates are downloaded from GitHub only after you tap Update.','“Report a problem” opens your e-mail with a ready message to bangarang.exchange.app@gmail.com. You send it yourself and see the whole text first. Unless you turn the details off, it includes the version, the phone model or the browser name, the language and the last screen you opened. The author will see the address you write from.']
};
