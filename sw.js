// Копия страницы для работы без сети. Имя версии и список файлов вписывает build.py.
// Новая версия складывается рядом целиком и сразу становится главной, даже если сайт открыт в нескольких вкладках: раньше она ждала,
// пока закроют все, и обновление страницы не помогало. Прежняя копия остаётся, пока открыта хоть одна прежняя вкладка: ей ещё нужны свои файлы.
const V='v-77beef3914',CACHE='fx-'+V,FILES=["./", "manifest.webmanifest", "icon-32.png", "icon-180.png", "icon-192.png", "v-77beef3914/CHANGELOG.md", "v-77beef3914/app.css", "v-77beef3914/app.js", "v-77beef3914/cat.png", "v-77beef3914/currencies.json", "v-77beef3914/fun.png", "v-77beef3914/i18n/en.js", "v-77beef3914/i18n/fr.js", "v-77beef3914/i18n/hy.js", "v-77beef3914/i18n/ru.js", "v-77beef3914/old.js", "v-77beef3914/other-licenses.txt", "v-77beef3914/web.css", "v-77beef3914/web.js"];
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(CACHE);
 try{
  await c.addAll(FILES.map(u=>new Request(u,{cache:'reload'})));
  // Сервер мог отдать страницу ещё прошлой версии: такую копию не оставляем, браузер попробует снова
  if(!(await(await c.match('./')).text()).includes(V))throw Error('другая версия страницы');
  await self.skipWaiting();
 }catch(x){await caches.delete(CACHE);throw x}
})()));
// Новая версия готова: говорим об этом всем открытым страницам, они покажут кнопку «Обновить»
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const c of await self.clients.matchAll({type:'window',includeUncontrolled:true}))c.postMessage({fresh:V});
})()));
self.addEventListener('message',e=>{
 // 'go' присылали страницы до 26.12.2026. Своё имя версии присылает открытая страница. Если она одна и новая, прежние копии больше не нужны.
 // Если прежняя, отвечаем, что вышла новая: первое сообщение она могла пропустить, пока спала. {only}: страница пришла не из копии, ей не отвечаем
 const d=e.data,v=d&&d.only||d;
 if(d==='go')self.skipWaiting();
 if(v===V)e.waitUntil((async()=>{
  if((await self.clients.matchAll({type:'window',includeUncontrolled:true})).length>1)return;
  for(const k of await caches.keys())if(k.startsWith('fx-')&&k!==CACHE)await caches.delete(k);
 })());
 else if(typeof d==='string'&&/^v-[0-9a-f]{10}$/.test(d)&&e.source)e.source.postMessage({fresh:V});
});
// Курсы идут мимо: их берёт и хранит сама страница
self.addEventListener('fetch',e=>{
 const q=e.request;if(q.method!=='GET'||new URL(q.url).origin!==location.origin)return;
 e.respondWith((async()=>{
  const c=await caches.open(CACHE);
  return await c.match(q.mode==='navigate'?'./':q,{ignoreSearch:true})||await caches.match(q,{ignoreSearch:true})||fetch(q);
 })());
});
