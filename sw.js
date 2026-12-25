// Копия страницы для работы без сети. Имя версии и список файлов вписывает build.py.
// Новая версия складывается рядом целиком и сразу становится главной, даже если сайт открыт в нескольких вкладках: раньше она ждала,
// пока закроют все, и обновление страницы не помогало. Прежняя копия остаётся, пока открыта хоть одна прежняя вкладка: ей ещё нужны свои файлы.
const V='v-43e5695700',CACHE='fx-'+V,FILES=["./", "manifest.webmanifest", "icon-32.png", "icon-180.png", "icon-192.png", "v-43e5695700/CHANGELOG.md", "v-43e5695700/app.css", "v-43e5695700/app.js", "v-43e5695700/cat.png", "v-43e5695700/currencies.json", "v-43e5695700/fun.png", "v-43e5695700/i18n/en.js", "v-43e5695700/i18n/fr.js", "v-43e5695700/i18n/hy.js", "v-43e5695700/i18n/ru.js", "v-43e5695700/old.js", "v-43e5695700/other-licenses.txt", "v-43e5695700/web.css", "v-43e5695700/web.js"];
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(CACHE);
 try{
  await c.addAll(FILES.map(u=>new Request(u,{cache:'reload'})));
  // Сервер мог отдать страницу ещё прошлой версии: такую копию не оставляем, браузер попробует снова
  if(!(await(await c.match('./')).text()).includes(V))throw Error('другая версия страницы');
  await self.skipWaiting();
 }catch(x){await caches.delete(CACHE);throw x}
})()));
self.addEventListener('message',e=>{
 // 'go' присылали страницы до 26.12.2026. Своё имя версии присылает открывшаяся страница: если она одна, прежние копии больше не нужны
 if(e.data==='go')self.skipWaiting();
 if(e.data===V)e.waitUntil((async()=>{
  if((await self.clients.matchAll({type:'window',includeUncontrolled:true})).length>1)return;
  for(const k of await caches.keys())if(k.startsWith('fx-')&&k!==CACHE)await caches.delete(k);
 })());
});
// Курсы идут мимо: их берёт и хранит сама страница
self.addEventListener('fetch',e=>{
 const q=e.request;if(q.method!=='GET'||new URL(q.url).origin!==location.origin)return;
 e.respondWith((async()=>{
  const c=await caches.open(CACHE);
  return await c.match(q.mode==='navigate'?'./':q,{ignoreSearch:true})||await caches.match(q,{ignoreSearch:true})||fetch(q);
 })());
});
