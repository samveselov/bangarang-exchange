// Веб-версия: всё, что в приложении делает Android, а в браузере приходится делать самой странице.
// Последней строкой сам загружает app.js; тот видит window.FxWeb и зовёт start() перед запуском. В приложение этот файл не попадает.
const root=document.documentElement,$=id=>document.getElementById(id);
const HOME=location.origin+location.pathname.replace(/[^/]*$/,''),HERE=new URL('.',import.meta.url).href;
const UA=navigator.userAgent,IPHONE=/iPhone|iPod/.test(UA),IOS=IPHONE||/iPad/.test(UA);
// Стоит на экране «Домой»: у Safari свой признак, у остальных медиазапрос
const HOMED=navigator.standalone===true||matchMedia('(display-mode:standalone)').matches;
// Именно Safari: у остальных браузеров айфона в подписи своё имя, у окошек внутри других приложений нет слова Version
const SAFARI=IPHONE&&/Version\/\d/.test(UA)&&/Safari\//.test(UA)&&!/CriOS|FxiOS|EdgiOS|OPT\/|OPiOS|YaBrowser|Ddg|GSA|Brave/.test(UA);
const APK='https://github.com/samveselov/bangarang-exchange/releases/latest';
const ls={get(k){try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
let A=null; // то, что отдаёт app.js

// ---------- счёт в поле суммы
// Правила те же, что в Rates.calculate и checks/mock.js, но без просмотра назад в выражениях: старый Safari его не понимает
function calc(s){
 s=s.replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-').replace(/[-+*/]+\.?$/,'');
 if(!/^[0-9.+\-*/%]+$/.test(s)||/%[0-9.%]/.test(s))return NaN;
 // 200+10% прибавляет десятую часть от всего, что слева
 for(let m;m=/[0-9.%)]([-+])(\d+\.?\d*|\.\d+)%(?=[-+]|$)/.exec(s);)s='('+s.slice(0,m.index+1)+')*(1'+m[1]+m[2]+'/100)'+s.slice(m.index+m[0].length);
 s=s.replace(/([0-9.]+)%/g,'($1/100)');
 let i=0;
 const num=()=>{
  if(s[i]==='('){i++;const v=sum();if(s[i++]!==')')throw 0;return v}
  const m=/^(\d+\.?\d*|\.\d+)/.exec(s.slice(i));if(!m)throw 0;
  i+=m[0].length;return +m[0];
 };
 const sign=()=>s[i]==='-'?(i++,-sign()):s[i]==='+'?(i++,sign()):num();
 const mul=()=>{let v=sign();while(s[i]==='*'||s[i]==='/'){const o=s[i++],w=sign();v=o==='*'?v*w:v/w}return v};
 const sum=()=>{let v=mul();while(s[i]==='+'||s[i]==='-'){const o=s[i++],w=mul();v=o==='+'?v+w:v-w}return v};
 try{const v=sum();return i<s.length||!isFinite(v)?NaN:Math.abs(v)<1e-9?0:v}catch(e){return NaN}
}

// ---------- тексты, которые в приложении говорят о виджетах, значке, Android и обновлениях
const TEXT={
 ru:{
  can:'Сразу во все валюты, даже без интернета',rest:'Меню и настройки',
  share:'bangarang exchange, конвертер валют с котиком. Открывается в браузере:',copied:'Ссылка скопирована',copy:'Скопируйте ссылку',
  tip:'Установить как приложение: {share}, затем {add}',android:'Есть приложение для Android',
  fresh:'Вышла новая версия сайта',reload:'Обновить',
  net:'Курсы, график и дополнения только с вашего разрешения. Сам сайт браузер при открытии проверяет сам',wiped:'Сам сайт останется в браузере, чтобы открываться без интернета.',
  priv:['Эта страница ничего о вас не собирает. В ней нет аккаунтов, рекламы, аналитики и чужих скриптов.',
   'Суммы, список валют, настройки и история обменников с вашими комментариями хранятся только в этом браузере, на вашем устройстве. Если очистить данные сайта, они пропадут. Safari может стереть их и сам, если долго не открывать страницу. Страница на экране «Домой» хранит свои данные отдельно, и сами они не стираются.',
   'Страницу отдаёт GitHub Pages. В интернет она выходит, чтобы скачать курсы с open.er-api.com и api.frankfurter.dev, показать график с api.frankfurter.dev и взять с GitHub Pages свою новую версию. Как и любой сайт, эти сервисы видят ваш IP-адрес, а для графика ещё и выбранную пару валют. Автоматическое обновление курсов можно выключить в меню. Там же есть режим «Без интернета»: курсы, график и дополнения тогда загружаются только с вашего разрешения. Но когда вы открываете сайт, браузер сам спрашивает у GitHub Pages, нет ли новой версии, и страница этого запретить не может.']},
 en:{
  can:'Into all your currencies, even offline',rest:'Menu and settings',
  share:'bangarang exchange, a currency converter with a cat. Opens in the browser:',copied:'Link copied',copy:'Copy this link',
  tip:'Install as an app: {share}, then {add}',android:'There is an app for Android',
  fresh:'A new version of the site is out',reload:'Refresh',
  net:'Rates, charts and add-ons load only when you allow it. The browser still checks the site itself when you open it',wiped:'The site itself stays in the browser so that it opens offline.',
  priv:['This page collects nothing about you: no accounts, ads, analytics or third-party scripts.',
   'Amounts, your list of currencies, settings and the booth history with your comments stay only in this browser, on your device. If you clear the site data, they are gone. Safari may also erase them by itself if you don’t open the page for a long time. The page on the Home Screen keeps its own data separately, and that data is not erased this way.',
   'The page is served by GitHub Pages. It goes online to download rates from open.er-api.com and api.frankfurter.dev, to show the chart from api.frankfurter.dev, and to get its own new version from GitHub Pages. As with any website, these services see your IP address and, for the chart, the pair of currencies you chose. You can turn off automatic rate updates in the menu. The menu also has “Stay offline”: rates, charts and add-ons then load only when you allow it. When you open the site, though, the browser itself asks GitHub Pages for a new version, and the page can’t prevent that.']},
 fr:{
  can:'Vers toutes tes devises, même hors ligne',rest:'Menu et paramètres',
  share:'bangarang exchange, un convertisseur de devises avec un chat. S’ouvre dans le navigateur :',copied:'Lien copié',copy:'Copiez ce lien',
  tip:'Installer comme une application : {share}, puis {add}',android:'Il existe une application pour Android',
  fresh:'Une nouvelle version du site est disponible',reload:'Actualiser',
  net:'Taux, courbes et compléments uniquement avec votre accord. Le navigateur vérifie toujours le site lui-même à l’ouverture',wiped:'Le site lui-même reste dans le navigateur pour s’ouvrir hors ligne.',
  priv:['Cette page ne collecte rien sur vous : ni compte, ni publicité, ni statistiques d’utilisation, ni scripts de tiers.',
   'Les montants, la liste de vos devises, les paramètres et l’historique des bureaux de change avec vos commentaires restent uniquement dans ce navigateur, sur votre appareil. Si vous effacez les données du site, ils disparaissent. Safari peut aussi les effacer de lui-même si vous n’ouvrez pas la page pendant longtemps. La page ajoutée à l’écran d’accueil garde ses données à part, et celles-ci ne s’effacent pas ainsi.',
   'La page est fournie par GitHub Pages. Elle se connecte à Internet pour télécharger les taux depuis open.er-api.com et api.frankfurter.dev, afficher la courbe depuis api.frankfurter.dev et prendre sa propre nouvelle version sur GitHub Pages. Comme tout site web, ces services voient votre adresse IP et, pour la courbe, les deux devises choisies. L’actualisation automatique des taux peut être désactivée dans le menu. Le menu contient aussi « Rester hors ligne » : les taux, les courbes et les compléments ne se chargent alors qu’avec votre accord. Mais à l’ouverture du site, le navigateur demande lui-même à GitHub Pages s’il existe une nouvelle version, et la page ne peut pas l’empêcher.']},
 hy:{
  can:'Բոլոր արժույթներով, նաև առանց ինտերնետի',rest:'Մենյու և կարգավորումներ',
  share:'bangarang exchange՝ արժույթների փոխարկիչ կատվով, բացվում է բրաուզերում.',copied:'Հղումը պատճենված է',copy:'Պատճենեք հղումը',
  tip:'Տեղադրել որպես հավելված՝ {share}, հետո {add}',android:'Կա հավելված Android-ի համար',
  fresh:'Կայքի նոր տարբերակ կա',reload:'Թարմացնել',
  net:'Փոխարժեքները, գրաֆիկը և հավելումները՝ միայն ձեր թույլտվությամբ։ Բացելիս բրաուզերն ինքն է ստուգում կայքը',wiped:'Ինքը՝ կայքը, կմնա բրաուզերում, որպեսզի բացվի առանց ինտերնետի։',
  priv:['Այս էջը ձեր մասին ոչինչ չի հավաքում։ Չկա ո՛չ գրանցում, ո՛չ գովազդ, ո՛չ օգտագործման վիճակագրություն, ո՛չ էլ կողմնակի սկրիպտներ։',
   'Գումարները, արժույթների ցանկը, կարգավորումները և փոխանակման կետերի պատմությունը ձեր մեկնաբանություններով պահվում են միայն այս բրաուզերում՝ ձեր սարքում։ Եթե մաքրեք կայքի տվյալները, դրանք կջնջվեն։ Safari-ն կարող է դրանք ջնջել նաև ինքը, եթե երկար ժամանակ չբացեք էջը։ Հիմնական էկրանին ավելացված էջն իր տվյալները պահում է առանձին, և դրանք ինքնուրույն չեն ջնջվում։',
   'Էջը տրամադրում է GitHub Pages-ը։ Այն ինտերնետից օգտվում է, երբ ներբեռնում է փոխարժեքները open.er-api.com-ից և api.frankfurter.dev-ից, երբ ցույց է տալիս գրաֆիկը api.frankfurter.dev-ից և երբ GitHub Pages-ից վերցնում է իր նոր տարբերակը։ Ինչպես ցանկացած կայք, այս ծառայությունները տեսնում են ձեր IP հասցեն, իսկ գրաֆիկի համար՝ նաև ընտրված երկու արժույթը։ Փոխարժեքների ավտոմատ թարմացումը կարելի է անջատել մենյուում։ Այնտեղ կա նաև «Առանց ինտերնետի» ռեժիմը. փոխարժեքները, գրաֆիկը և հավելումներն այդ դեպքում բեռնվում են միայն ձեր թույլտվությամբ։ Բայց երբ բացում եք կայքը, բրաուզերն ինքն է հարցնում GitHub Pages-ին նոր տարբերակի մասին, և էջը դա արգելել չի կարող։']}
};
// Названия кнопок Safari пишем так, как они стоят в телефоне, а не на языке страницы: Apple, «Преобразование сайта в приложение»
const SAFARI_WORDS={en:['Share','Add to Home Screen'],ru:['Поделиться','На экран «Домой»'],fr:['Partager','Sur l’écran d’accueil']};
const T=()=>TEXT[root.lang]||TEXT.en;
function retext(){
 for(const [k,L] of Object.entries(A.LANGS)){
  const t=TEXT[k],addons=L.priv.find(p=>p.includes('raw.githubusercontent.com')),mail=L.priv.find(p=>p.includes('@'));
  L.shareText=t.share;
  if(L.su.can)L.su.can[0][1]=t.can;
  if(L.su.rest)L.su.rest=t.rest;
  L.bn.wid=''; // строка о виджетах на экране банка
  // Сам сайт при открытии проверяет браузер, страница этого запретить не может, поэтому подсказка другая
  L.net.hint=t.net;L.file.not='';L.wipe.not=t.wiped;
  L.priv=[...t.priv,...(addons?[addons]:[]),...(mail?[mail]:[])];
  // Без exp4j и библиотек Android: их здесь нет
  L.legal=L.legal.filter(x=>!/exp4j|developer\.android/.test(x[2])).map(([a,b,c])=>[a,b.replace(', Android Studio, Gradle',''),c]);
 }
 delete A.SCREENS.widget;delete A.SCREENS.icon;
 A.SCREENS.apache.after=async()=>{const t=await(await fetch(HERE+'other-licenses.txt')).text(),p=$('apache');if(p)p.textContent=t};
}

// ---------- поделиться: ссылка на эту же страницу
async function share(){
 const t=T();
 if(navigator.share){
  try{await navigator.share({title:'bangarang exchange',text:t.share,url:HOME});return}
  catch(e){if(e.name==='AbortError')return} // передумали
 }
 let done=false;try{await navigator.clipboard.writeText(HOME);done=true}catch(e){}
 A.dialog(`<h2>${A.esc(done?t.copied:t.copy)}</h2><p class="weblink">${A.esc(HOME)}</p><div class="bt"><button type="button" class="wide fill" data-close autofocus>${A.esc(A.L.ok)}</button></div>`);
}

// ---------- клавиатура лежит поверх страницы: нижний край берём у видимой области
const vv=window.visualViewport,TYPED=/^(?!checkbox|radio|range)/;
const typed=()=>{const a=document.activeElement;return a&&(a.tagName==='TEXTAREA'||a.tagName==='INPUT'&&TYPED.test(a.type))?a:null};
/** Поле, которое убирают со страницы, WebKit не извещает ни change, ни blur, и вписанное пропало бы. Поэтому сначала отпускаем его сами */
const release=()=>{const i=typed();if(i)i.blur()};
let probe,high=0,seenH=0,shut;
const covered=()=>typed()&&vv?Math.max(0,Math.round(probe.getBoundingClientRect().bottom-vv.offsetTop-vv.height)):0;
/** look: заодно показать поле, в котором пишут. При простой прокрутке нельзя, иначе страница вырывалась бы из-под пальца */
function place(look){
 const i=typed(),kb=covered(),bar=$('kb'),row=i&&i.closest('#list .row');
 root.style.setProperty('--kb',kb+'px');root.toggleAttribute('data-kb',kb>80);
 root.toggleAttribute('data-low',kb>80&&vv.height<260); // телефон лёжа: места хватает только на поле и знаки
 if(row&&!bar.hidden){
  const h=bar.offsetHeight;
  document.body.style.paddingBottom=root.style.scrollPaddingBottom=kb+h+8+'px';
  if(!look)return;
  const top=vv?vv.offsetTop:0,end=(vv?top+vv.height:innerHeight)-h;
  const r=(row.offsetHeight<end-top-8?row:i).getBoundingClientRect(); // лёжа вся строка не помещается, тогда видно хотя бы само число
  if(r.bottom>end-4)scrollBy(0,r.bottom-end+8);else if(r.top<top)scrollBy(0,r.top-top-8);
 }else if(look&&i&&kb>80&&i.closest('.screen,#setup'))i.scrollIntoView({block:'nearest'});
}
function keyboard(){
 probe=document.createElement('i');probe.style.cssText='position:fixed;top:0;bottom:0;left:0;width:1px;visibility:hidden;pointer-events:none;z-index:-1';probe.setAttribute('aria-hidden','true');
 document.body.append(probe);
 const later=()=>setTimeout(()=>place(true),0); // после того, как app.js покажет или уберёт полоску
 document.addEventListener('focusin',later);document.addEventListener('focusout',()=>{high=0;clearTimeout(shut);later()}); // иначе отложенное release() отняло бы курсор у поля, которого коснулись сразу после
 if(vv){
  seenH=vv.height;
  vv.addEventListener('resize',()=>{
   const kb=covered(),moved=Math.abs(vv.height-seenH)>40;seenH=vv.height;high=Math.max(high,kb);place(moved);
   // Клавиатуру убрали кнопкой телефона, а поле осталось выбранным: полоске пора уйти. Но при уходе в другое приложение она исчезает сама,
   // и пример должен дождаться человека: here() то же, что в app.js. Дальше ждём, пока клавиатура покажется снова
   clearTimeout(shut);if(high>120&&kb<60)shut=setTimeout(()=>{if(covered()<60)A.here()?release():high=0},200);
  });
  vv.addEventListener('scroll',()=>place(false));
 }
 // Касание полоски не должно закрывать клавиатуру. Отменённый touchend не рождает ни нажатия мыши, ни потери поля, поэтому нажимаем сами
 let from=null;const kb=$('kb');
 kb.addEventListener('touchstart',e=>{const p=e.changedTouches[0];from=e.touches.length===1?{x:p.clientX,y:p.clientY,b:e.target.closest('button')}:null},{passive:true});
 kb.addEventListener('touchend',e=>{
  const p=e.changedTouches[0],b=from&&Math.hypot(p.clientX-from.x,p.clientY-from.y)<14?from.b:null;from=null;
  if(e.cancelable)e.preventDefault();if(b)b.click();
 });
 // iOS ставит курсор в конец уже после того, как app.js выделил число, и новое дописалось бы к старому. Это поля, которые выделяет app.js:
 // главный экран, табло обменника, суммы у банков. e.back: человек вернулся из другого приложения, курсор остаётся на прежнем месте
 if(IOS)document.addEventListener('focusin',e=>{
  const i=e.target,d=i.dataset,v=i.value;if(e.back||typed()!==i||!(d.c||d.hand||d.sum))return;
  for(const ms of [80,300])setTimeout(()=>{if(document.activeElement===i&&i.value===v&&v&&i.selectionStart===i.selectionEnd)i.setSelectionRange(0,v.length)},ms);
 });
 document.addEventListener('touchstart',()=>{},{passive:true}); // без этого Safari не подсвечивает нажатые кнопки
}

// ---------- «Назад» браузера закрывает то, что открыто, а не страницу
// Сколько открыто слоёв, столько и записей в истории. Записи добавляются сразу за нажатием: созданные без него Safari и Chrome при «Назад» пропускают
let have=(history.state&&history.state.fx)|0,going=false;
const depth=()=>{const su=A.su;return($('dlg').open?1:0)+A.stack.length+(su?[0,1,2,3,3,4,5,6][su.n]+(su.find?1:0)+(su.first?0:1):0)};
function sync(){
 if(going)return;
 const want=depth(),touched=navigator.userActivation;
 if(have<want&&touched&&!touched.hasBeenActive)return; // прежнее место открылось само: запись добавит первое нажатие
 while(have<want)history.pushState({fx:++have},'');
 if(have>want){going=true;history.go(want-have)}
}
function backs(){
 history.scrollRestoration='manual';
 addEventListener('popstate',e=>{
  have=(e.state&&e.state.fx)|0;
  if(going)going=false;
  else for(let d;(d=depth())>have;){release();if(!window.fxBack()||depth()>=d)break}
  sync();
 });
 const o=new MutationObserver(sync);
 o.observe(document.body,{childList:true});o.observe($('screens'),{childList:true});o.observe($('dlg'),{attributes:true,attributeFilter:['open']});
 addEventListener('click',()=>setTimeout(sync),true); // шаги начальной настройки
 addEventListener('click',e=>{if(e.target.closest('[data-back]'))release()},true);
 setTimeout(sync);
}

// ---------- строка внизу главного экрана: на айфоне в Safari как установить, на Android ссылка на приложение
const SHARE='<svg width="18" height="20" viewBox="0 0 18 20" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 12.500V1.500M5.500 5L9 1.500 12.500 5M6 8H2.500v10.500h13V8H12"/></svg>';
const kind=()=>HOMED||ls.get('fx-tip')===0?'':SAFARI?'safari':/Android/.test(UA)?'android':'';
function tip(){
 let p=$('tip');const k=kind();
 if(!k){if(p)p.remove();return}
 if(!p){
  p=document.createElement('div');p.id='tip';$('two').parentNode.append(p);
  p.addEventListener('click',e=>{if(e.target.closest('button')){ls.set('fx-tip',0);p.remove()}});
 }
 const esc=A.esc,[a,b]=SAFARI_WORDS[String(navigator.language).slice(0,2)]||SAFARI_WORDS.en;
 // С iOS 26 «Поделиться» обычно лежит в меню «•••» рядом с адресом
 const dots=+(UA.match(/Version\/(\d+)/)||[])[1]>25?'<b aria-hidden="true">•••</b> ':'';
 const words={share:`<span>${dots}${SHARE} <b>${esc(a)}</b></span>`,add:`<b>${esc(b)}</b>`};
 p.innerHTML=`<p>${k==='android'?`<a href="${APK}">${esc(T().android)}</a>`:esc(T().tip).replace(/\{(\w+)\}/g,(_,w)=>words[w])}</p><button type="button" aria-label="${esc(A.L.close)}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
}

// ---------- цвет по умолчанию, «Мохито», стоит в app.js, до запуска его даёт web.css
// Первая сборка сайта (25.12.2026) сама записывала синий всем, кто её открыл. Один раз его убираем
if(!ls.get('fx-color')){
 const f=ls.get('fx'),t=f&&f.theme;
 if(t&&t.c1==='#1d2bd8'&&!t.c2){delete f.theme;ls.set('fx',f)}
 ls.set('fx-color',1);
}

// ---------- цвет полосы под часами: её красит сам телефон, сплошным цветом, поэтому у перехода берём середину
const mid=(a,b)=>'#'+[1,3,5].map(i=>Math.round((parseInt(a.slice(i,i+2),16)+parseInt(b.slice(i,i+2),16))/2).toString(16).padStart(2,'0')).join('');
function paint(){
 const t=A.theme,c=t.c2&&t.dir!=='down'?mid(t.c1,t.c2):t.c1,m=document.querySelector('meta[name=theme-color]');
 if(m&&m.content!==c)m.content=c;
}

// ---------- копия для работы без сети
/* Вышла новая версия: на каждой открытой странице вверху полоса с кнопкой. Сама страница не перезагружается: человек мог что-то вписывать.
   О новой версии рассказывает sw.js всем вкладкам сразу, когда уже сложил её целиком, поэтому кнопка сразу открывает новую. Ищем её раз в
   десять минут и при возвращении на страницу */
const EVERY=6e5,ME=(HERE.match(/\/(v-[0-9a-f]{10})\/$/)||[])[1];
let isNew=false,upAt=-1e9;
function news(){
 if(!isNew||!A)return;
 let p=$('fresh');const t=T();
 if(!p){
  p=document.createElement('div');p.id='fresh';p.setAttribute('role','status');document.body.prepend(p);
  p.innerHTML='<div class="wrap"><p></p><button type="button"></button></div>';
  p.querySelector('button').addEventListener('click',()=>location.reload());
  root.toggleAttribute('data-new',true);upAt=performance.now();
  const fit=()=>{const was=parseFloat(root.style.getPropertyValue('--up'))||0,h=p.offsetHeight,y=scrollY;root.style.setProperty('--up',h+'px');if(y>0)scrollTo(0,y+h-was)};
  fit();if(window.ResizeObserver)new ResizeObserver(()=>{if(p.offsetHeight!==parseFloat(root.style.getPropertyValue('--up')))fit()}).observe(p);
 }
 p.querySelector('p').textContent=t.fresh;p.querySelector('button').textContent=t.reload;
}
// Полоса сдвинула страницу вниз: нажатие, начатое до этого, не должно попасть в соседнюю кнопку
addEventListener('click',e=>{if(e.isTrusted&&e.detail&&performance.now()-upAt<350){e.stopPropagation();e.preventDefault()}},true);
async function offline(){
 const sw=navigator.serviceWorker;if(!sw)return;
 const had=!!sw.controller; // открыта из копии, значит новее копии быть не может
 sw.addEventListener('message',e=>{const v=e.data&&e.data.fresh;if(v&&v!==ME){isNew=true;news()}});
 if(sw.startMessages)sw.startMessages();
 try{
  const r=await sw.register('sw.js');let at=Date.now();
  const ask=()=>{if(ME&&sw.controller)sw.controller.postMessage(had?ME:{only:ME})}; // sw.js ответит, если у него уже другая версия
  ask();
  const look=async wait=>{if(isNew||A.shut||document.hidden||Date.now()-at<wait)return;at=Date.now();try{await r.update()}catch(e){}ask()};
  setInterval(()=>look(EVERY-1e3),EVERY);
  document.addEventListener('visibilitychange',()=>look(6e4));addEventListener('online',()=>look(0));
 }catch(e){}
 if(HOMED&&navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
}

/** Ушёл меньше часа назад, а страницу за это время выгрузила система: app.js откроет прежнее место. В приложении об этом знает Java */
const again=g=>!!g&&Math.abs(Date.now()-g.t)<36e5;

// Какой браузер и на чём, для письма о проблеме. Версию самой системы браузеры теперь пишут неверную, её не называем
function phone(){
 let name='';
 for(const [re,n] of [[/Edg(?:iOS|A)?\/(\d+)/,'Edge'],[/(?:OPR|OPiOS|OPT)\/(\d+)/,'Opera'],[/YaBrowser\/(\d+)/,'Yandex Browser'],[/SamsungBrowser\/(\d+)/,'Samsung Internet'],[/(?:Firefox|FxiOS)\/(\d+)/,'Firefox'],[/(?:Chrome|CriOS)\/(\d+)/,'Chrome'],[/Version\/(\d+).*Safari/,'Safari']]){const m=re.exec(UA);if(m){name=n+' '+m[1];break}}
 const on=IPHONE?'iPhone':/iPad/.test(UA)||/Macintosh/.test(UA)&&navigator.maxTouchPoints>1?'iPad':(/Android/.exec(UA)||/Windows|Macintosh|CrOS|Linux/.exec(UA)||[''])[0].replace('Macintosh','Mac').replace('CrOS','ChromeOS');
 return[name,on].filter(Boolean).join(', ')||UA.slice(0,80);
}

window.FxWeb={calc,share,again,phone,under:()=>probe?covered():0,start(app){
 A=app;retext();keyboard();backs();paint();
 new MutationObserver(()=>{paint();tip();news()}).observe(root,{attributes:true,attributeFilter:['lang']}); // язык сменился
 new MutationObserver(paint).observe(root,{attributes:true,attributeFilter:['style']});              // тема сменилась
 tip();
 // Ссылки наружу открываются рядом, а не вместо страницы
 document.addEventListener('click',e=>{const a=e.target.closest('a[href^="http"]');if(a){a.target='_blank';a.rel='noopener noreferrer'}},true);
 if(document.readyState==='complete')offline();else addEventListener('load',offline);
}};
// Обе части или ни одной: без этого файла app.js показал бы страницу приложения для Android. Не дошёл любой из файлов: old.js просит повторить
if(!window.tooOld)import('./app.js').catch(e=>{if(A||!window.notLoaded)throw e;console.warn(e);window.notLoaded()});
