// Копия страницы для работы без сети. Имя версии и список файлов вписывает build.py.
// Версия берётся целиком: новая складывается рядом и начинает работать со следующего открытия, поэтому старое с новым не смешивается.
const V='v-9f14c4dbc3',CACHE='fx-'+V,FILES=["./", "manifest.webmanifest", "icon-32.png", "icon-180.png", "icon-192.png", "v-9f14c4dbc3/CHANGELOG.md", "v-9f14c4dbc3/app.css", "v-9f14c4dbc3/app.js", "v-9f14c4dbc3/cat.png", "v-9f14c4dbc3/currencies.json", "v-9f14c4dbc3/fun.png", "v-9f14c4dbc3/i18n/en.js", "v-9f14c4dbc3/i18n/fr.js", "v-9f14c4dbc3/i18n/hy.js", "v-9f14c4dbc3/i18n/ru.js", "v-9f14c4dbc3/old.js", "v-9f14c4dbc3/other-licenses.txt", "v-9f14c4dbc3/web.css", "v-9f14c4dbc3/web.js"];
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(CACHE);
 try{
  await c.addAll(FILES.map(u=>new Request(u,{cache:'reload'})));
  // Сервер мог отдать страницу ещё прошлой версии: такую копию не оставляем, браузер попробует снова
  if(!(await(await c.match('./')).text()).includes(V))throw Error('другая версия страницы');
 }catch(x){await caches.delete(CACHE);throw x}
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith('fx-')&&k!==CACHE)await caches.delete(k);
})()));
// Страницу перезагрузили, а новая версия уже ждёт. Если открыта ещё одна вкладка, ждём, пока её закроют
self.addEventListener('message',e=>{
 if(e.data==='go')e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(c=>c.length<2&&self.skipWaiting()));
});
// Курсы идут мимо: их берёт и хранит сама страница
self.addEventListener('fetch',e=>{
 const q=e.request;if(q.method!=='GET'||new URL(q.url).origin!==location.origin)return;
 e.respondWith((async()=>{
  const c=await caches.open(CACHE);
  return await c.match(q.mode==='navigate'?'./':q,{ignoreSearch:true})||fetch(q);
 })());
});
