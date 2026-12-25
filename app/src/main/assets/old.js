/* Слишком старый Android System WebView (до 89) не понимает app.js, и страница осталась бы пустой.
   Просим его обновить на языке телефона. Здесь только ES5, иначе не сработает и это. */
window.addEventListener('load',function(){
 if(window.started)return;
 var say={
  en:'This phone has an old version of Android System WebView, so the app can’t open. Update Android System WebView and Google Chrome in Google Play, then open the app again.',
  ru:'На телефоне старая версия Android System WebView, поэтому приложение не открывается. Обновите в Google Play Android System WebView и Google Chrome, потом откройте приложение снова.',
  hy:'Հեռախոսում Android System WebView-ի հին տարբերակն է, դրա համար հավելվածը չի բացվում։ Google Play-ում թարմացրեք Android System WebView-ը և Google Chrome-ը, հետո նորից բացեք հավելվածը։',
  fr:'Ce téléphone a une ancienne version d’Android System WebView, l’application ne peut donc pas s’ouvrir. Mettez à jour Android System WebView et Google Chrome dans Google Play, puis rouvrez l’application.'
 },lang=(navigator.language||'en').slice(0,2),p=document.createElement('p');
 p.id='old';p.lang=say[lang]?lang:'en';p.textContent=say[p.lang];
 p.style.cssText='margin:0;padding:32px 24px;font:18px/1.5 sans-serif;color:#14110f;background:#fff';
 document.body.innerHTML='';document.body.appendChild(p);
});
