/* Вместо сломанной страницы короткие слова на языке телефона. Только ES5, иначе не сработает и это.
   1. Старый браузер: просим обновиться. Нужны окно dialog (Safari 15.4), inert (15.5), :has и findLast (15.4), а если в app.css есть
      light-dark(), то и он (17.5). Версию и проверку вписывает build.py. По данным MDN о совместимости.
   2. Первый заход, и файл страницы не дошёл, а копии для работы без сети ещё нет: просим повторить. */
(function(){
 var need='{IOS}',ok=false,ios=/iPhone|iPad|iPod/.test(navigator.userAgent),lang=(navigator.language||'en').slice(0,2);
 try{ok=!!(window.HTMLDialogElement&&HTMLDialogElement.prototype.showModal&&'inert' in HTMLElement.prototype&&Array.prototype.findLast&&CSS.supports('selector(:has(a))')&&({LIGHT_DARK}))}catch(e){}
 var old={
  en:ios?'This page needs iOS '+need+' or newer. Update your iPhone: Settings, General, Software Update.':'This browser is too old for the page. Update it and open the page again.',
  ru:ios?'Для этой страницы нужна iOS '+need+' или новее. Обновите айфон: «Настройки», «Основные», «Обновление ПО».':'Браузер слишком старый для этой страницы. Обновите его и откройте страницу снова.',
  hy:ios?'Այս էջի համար անհրաժեշտ է iOS '+need+' կամ ավելի նոր տարբերակ։ Թարմացրեք iPhone-ը՝ Settings, General, Software Update։':'Բրաուզերը չափազանց հին է այս էջի համար։ Թարմացրեք այն և նորից բացեք էջը։',
  fr:ios?'Cette page nécessite iOS '+need+' ou une version ultérieure. Mettez votre iPhone à jour : Réglages, Général, Mise à jour logicielle.':'Ce navigateur est trop ancien pour cette page. Mettez-le à jour, puis rouvrez la page.'
 },lost={
  en:['The page didn’t load. Check your connection and try again.','Try again'],
  ru:['Страница не загрузилась. Проверьте интернет и попробуйте ещё раз.','Повторить'],
  hy:['Էջը չբեռնվեց։ Ստուգեք ինտերնետը և նորից փորձեք։','Կրկնել'],
  fr:['La page ne s’est pas chargée. Vérifiez votre connexion et réessayez.','Réessayer']
 };
 if(!old[lang])lang='en';
 function show(text,button){
  var p=document.createElement('div'),b;
  p.id='old';p.lang=lang;p.appendChild(document.createTextNode(text));
  p.style.cssText='min-height:100vh;box-sizing:border-box;padding:48px 24px;padding:calc(48px + env(safe-area-inset-top,0px)) 24px 24px;font:18px/1.5 -apple-system,sans-serif;color:#14110f;background:#fff';
  if(button){
   b=document.createElement('button');b.type='button';b.appendChild(document.createTextNode(button));
   b.style.cssText='display:block;margin:24px 0 0;min-height:48px;padding:0 24px;border:0;border-radius:24px;font:600 17px -apple-system,sans-serif;color:#14110f;background:#b6f000';
   b.onclick=function(){location.reload()};p.appendChild(b);
  }
  document.body.innerHTML='';document.body.style.overflow='';document.body.appendChild(p);
 }
 if(!ok){window.tooOld=true;window.addEventListener('load',function(){show(old[lang])});return}
 window.notLoaded=function(){if(!document.getElementById('old'))show(lost[lang][0],lost[lang][1])}; // остальное ловит web.js, когда загружает app.js
 window.addEventListener('error',function(e){if(/\/web\.js$/.test(e.target&&e.target.src||''))window.notLoaded()},true);
 window.addEventListener('load',function(){
  // Стили тоже файлы: у недошедшего Safari не даёт таблицы, а Chrome даёт пустую
  var l=document.querySelectorAll('link[rel=stylesheet]'),i,n;
  for(i=0;i<l.length;i++){n=0;try{n=l[i].sheet.cssRules.length}catch(e){}if(!n){window.notLoaded();return}}
 });
})();
