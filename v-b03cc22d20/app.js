import en from './i18n/en.js';
import ru from './i18n/ru.js';
import hy from './i18n/hy.js';
import fr from './i18n/fr.js';
window.started=true; // страница понятна этому WebView; иначе old.js просит его обновить
AbortSignal.timeout??=ms=>{const c=new AbortController();setTimeout(()=>c.abort(),ms);return c.signal}; // WebView до 103

const LANGS={en,ru,hy,fr};
const NAME_COL={en:3,ru:4,hy:5,fr:6}; // столбец с названием в currencies.json
const API='https://open.er-api.com/v6/latest/EUR';
const API2='https://api.frankfurter.dev/v2/rates'; // смесь курсов центробанков: запас, сверка и график
// Дополнения: только данные, кода оттуда нет. Адреса вписаны здесь и в разрешённых страницы, из скачанного файла адрес не берётся
const BANKS='https://raw.githubusercontent.com/samveselov/bangarang-banks/data/',AIR='https://raw.githubusercontent.com/samveselov/bangarang-air/data/';
const REPO='samveselov/bangarang-exchange';
const MAIL='bangarang.exchange.app@gmail.com'; // сюда уходит «Сообщить о проблеме»; других почтовых адресов release.sh не пропустит
const HOUR=3600e3;
const AGED=72*HOUR; // курс старше трёх суток считается застрявшим
const LAG=36*HOUR;  // первый источник обновляется раз в сутки; пока его курс моложе, на второй не переходим
const GAP=.05;      // с какого расхождения источников предупреждать
const DEFAULT=['AMD','RUB','USD','EUR'];
const QUICK_BY={AMD:[100,200,500,1000]};

const $=id=>document.getElementById(id);
const N=window.FxNative; // мост с Android; в обычном браузере его нет, и страница работает без него
const W=window.FxWeb;    // веб-версия: счёт, «Поделиться» и всё, чего нет в приложении, лежит в web/extra/web.js; в приложении пусто
// WebView пишет localStorage на диск с задержкой, поэтому в приложении главная копия лежит в настройках Android
let sealed=false; // настройки стёрты или заменены: уходящая страница не должна записать поверх прежние
const ls={
 get(k){try{return JSON.parse((N&&N.kept&&N.kept(k))||localStorage.getItem(k)||'null')}catch(e){return null}},
 set(k,v){if(sealed||aside())return;const s=JSON.stringify(v);if(N&&N.keep)N.keep(k,s);try{localStorage.setItem(k,s)}catch(e){}}
};
// Сайт открыт в двух вкладках: в одной всё стёрли, загрузили настройки или выключили сеть, а другая записала бы поверх свои прежние.
// Поэтому такие действия меняют метку, и вкладка с чужой меткой больше ничего не пишет и не скачивает, а открывается заново
const mark=()=>{try{return localStorage.getItem('fx-gen')}catch(e){return null}};
let gen=mark();
function aside(){
 if(N||sealed||mark()===gen)return sealed;
 sealed=true;setTimeout(()=>location.reload());return true;
}
const newMark=()=>{if(N)return;try{localStorage.setItem('fx-gen',String(Date.now()))}catch(e){}gen=mark()}; // память полна: метка осталась прежней
addEventListener('storage',aside);addEventListener('pageshow',aside);document.addEventListener('visibilitychange',aside);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

const db=await(await fetch('v-b03cc22d20/currencies.json')).json();
const CUR=Object.fromEntries(db.list.map(x=>[x[0],x]));
const BACKUP=Object.fromEntries(db.list.filter(x=>x[2]).map(x=>[x[0],x[2]]));
const log=parseLog(await(await fetch('v-b03cc22d20/CHANGELOG.md')).text());
const VERSION=N&&N.version?N.version():log[0].v;

// ---------- состояние
const saved=ls.get('fx'),S=saved||{};
const hex=x=>/^#[0-9a-f]{6}$/.test(x);
let picked=LANGS[S.lang]?S.lang:''; // язык, выбранный в настройках; пусто — как на устройстве
const langNow=()=>{const l=picked||String(N&&N.language?N.language():navigator.language).slice(0,2);return LANGS[l]?l:'en'};
let lang=langNow();
let L=LANGS[lang];
let sel=Array.isArray(S.sel)?S.sel.filter((c,i,a)=>typeof c==='string'&&a.indexOf(c)===i):[...DEFAULT];
let manual=S.manual&&typeof S.manual==='object'?S.manual:null;
let pair=Array.isArray(S.pair)?S.pair:[];        // выбранная пара для виджетов «2 валюты» и 1×1
let theme=S.theme&&hex(S.theme.c1)?{c1:S.theme.c1,c2:hex(S.theme.c2)?S.theme.c2:null,dir:S.theme.dir==='down'?'down':'right',p:Array.isArray(S.theme.p)?S.theme.p:[]}:{c1:'#b6f000',c2:'#4fd68a',dir:'right',p:[]}; // «Мохито», как у значка; то же в Rates.java и colors.xml
let auto=S.auto!==false,updAuto=S.upd!==false,anim=S.anim!==false;
// «Без интернета»: сама страница в сеть не ходит совсем. auto и updAuto при этом не меняются и потом вернутся. pass — человек разрешил один раз
let off=S.off===true,pass=0;
const shut=()=>off&&!pass;
/** Все запросы страницы наружу только через неё: забытое место тоже не выйдет в сеть без разрешения */
const net=(u,o)=>shut()?Promise.reject(Error('no internet mode')):fetch(u,o);
let mode=[1,2].includes(S.mode)?S.mode:0; // 0 как на устройстве, 1 светлый, 2 тёмный
const shade=()=>{const d=document.documentElement;d.style.colorScheme=d.dataset.mode=['','light','dark'][mode]};
let live=ls.get('fx-live');       // {r: курсы, t: на какое время, f: когда скачаны, s: 1, если из второго источника}
let spare=ls.get('fx-spare');     // второй источник, {r,t,f}
let state='ok',R={};

const symOf=c=>CUR[c]?CUR[c][1]:c;
const tag=c=>symOf(c)===c?'':symOf(c);
const nameOf=c=>CUR[c]?CUR[c][NAME_COL[lang]]:c;
// Коды валют попадают в разметку, а приходят из сети: берём только три латинские буквы с обычным числом. То же в Rates.putRates
const clean=r=>Object.fromEntries(Object.entries(r||{}).filter(([c,v])=>/^[A-Z]{3}$/.test(c)&&typeof v==='number'&&v>0&&v<Infinity));
const market=()=>live&&live.r?clean(live.r):BACKUP; // без своих курсов
function pick(){R={...market(),...clean(manual)}}
const shown=()=>{const s=sel.filter(c=>R[c]>0);return s.length>1?s:DEFAULT};
pick();
let act=shown().includes(S.a)?S.a:shown()[0];
let amt=saved?(typeof S.v==='number'&&isFinite(S.v)?S.v:NaN):1000;

const settings=()=>({a:act,v:isFinite(amt)?amt:null,lang:picked,manual,sel,pair,theme,auto,upd:updAuto,anim,mode,off});
function save(){
 ls.set('fx',settings());
 push();
}
// Пара виджета — только из включённых в приложении; убранную заменяет следующая по порядку
const duo=()=>[...new Set([...pair.filter(c=>shown().includes(c)),...shown()])].slice(0,2);
let pushed='';
function push(){
 if(!N||sealed)return;
 const s=JSON.stringify({live,manual,lang:picked,act,shown:shown(),pair:duo(),color:theme.c1,color2:theme.c2,accent:inked(theme.c1),ink:light(theme.c1),dir:theme.dir,auto:auto&&!off,offline:off,anim,mode});
 if(s!==pushed){pushed=s;N.push(s)}
}
// Время из будущего (часы телефона переводили) не считается, иначе старые курсы казались бы свежими
const past=t=>t<=Date.now()?t:0;
// Забирает курсы, скачанные виджетом или быстрым окном, если они новее
function pull(){
 if(!N)return false;
 let n=null;try{n=JSON.parse(N.pull())}catch(e){}
 if(!n||!n.r||(live&&past(n.f)<=past(live.f||0)))return false;
 live=n;ls.set('fx-live',live);state='ok';return true;
}

// ---------- числа
const isOp=s=>/[-+−*×/÷]/.test(s),isExpr=s=>isOp(s)||s.includes('%');
// Пример вроде 1200+350 считает приложение (библиотека exp4j)
function parse(s){
 s=String(s).replace(/[\s\u00a0\u202f]/g,'');
 s=lang==='en'?s.replace(/,/g,''):s.replace(/,/g,'.');
 if(isExpr(s))return N&&N.calc?N.calc(s):W?W.calc(s):NaN;
 return s===''||s==='.'?NaN:+s;
}
// Вставленная сумма: «12,50 €», «$1,200», «1.234,56», арабские цифры. Лишнее убирает, дробь пишет знаком языка приложения.
// То же правило для быстрого окна: Rates.pasted
function pasted(s){
 s=s.slice(0,200); // суммы длиннее не бывает, а на огромном тексте поле замирало
 const G="\\s\\u00a0\\u202f'’",NUM=`(?:\\d[\\d${G}.,]*|[.,]\\d+)`,OP='[-+−*×/÷]',SP=`[${G}¤]*`,N1=`${NUM}(?:${SP}%)?`;
 s=s.replace(/[٠-٩۰-۹]/g,d=>d.charCodeAt(0)&15).replace(/٫/g,'.').replace(/٬/g,"'").replace(/\p{L}+\.?|\p{Sc}/gu,'¤');
 const m=s.match(new RegExp(`${OP}?${SP}${N1}(?:${SP}${OP}${SP}${N1})*(?:${SP}${OP}$)?`)),front=/^[^\d.,]*¤/.test(s);
 if(!m)return'';
 return m[0].replace(/¤/g,'').replace(new RegExp(NUM,'g'),n=>{
  n=n.replace(new RegExp(`[${G}]`,'g'),'');
  const i=Math.max(n.lastIndexOf(','),n.lastIndexOf('.'));if(i<0)return n;
  const a=n.slice(0,i),b=n.slice(i+1),bare=x=>x.replace(/[.,]/g,'');
  // Знак повторяется — это тысячи. Одна запятая и ровно три цифры («1,500») — тысячи в английском и после знака валюты
  const k=a.includes(n[i])||(n[i]===','&&(lang==='en'||front)&&/^[1-9]\d{0,2}$/.test(a)&&b.length===3);
  return k?bare(n):bare(a)+(lang==='en'?'.':',')+b;
 }).replace(new RegExp(`[${G}]`,'g'),'');
}
function fmt(v){
 if(!isFinite(v))return'';
 const a=Math.abs(v);
 return v.toLocaleString(L.loc,a&&a<.01?{maximumSignificantDigits:3}:{maximumFractionDigits:a>=1000||!a?0:a>=1?2:4});
}
// У давнего курса вместо времени год, чтобы он не казался сегодняшним
const HYM=['հունվարի','փետրվարի','մարտի','ապրիլի','մայիսի','հունիսի','հուլիսի','օգոստոսի','սեպտեմբերի','հոկտեմբերի','նոյեմբերի','դեկտեմբերի'],HYS=['հնվ','փտվ','մրտ','ապր','մյս','հնս','հլս','օգս','սեպ','հոկ','նոյ','դեկ'];
/** Дата на языке приложения, o как у toLocaleString. Армянского у многих браузеров нет: дата выходила на языке телефона, «28 дек.» среди армянского текста, поэтому пишем сами по CLDR */
const dateIn=(d,o)=>{
 if(lang!=='hy'||Intl.DateTimeFormat.supportedLocalesOf('hy').length){const s=d.toLocaleString(L.loc,o);return lang==='fr'?s.replace(/^1(?= )/,'1er'):s}
 const u=o.timeZone==='UTC'?'UTC':'',g=k=>d['get'+u+k](),z=n=>String(n).padStart(2,'0');
 return[o.day?`${g('Date')} ${(o.month==='long'?HYM:HYS)[g('Month')]}${o.year?`, ${g('FullYear')} թ.`:''}`:'',o.hour?`${z(g('Hours'))}:${z(g('Minutes'))}`:''].filter(Boolean).join(', ');
};
const when=t=>dateIn(new Date(t),{day:'numeric',month:'short',...(Date.now()-t>60*24*HOUR?{year:'numeric'}:{hour:'2-digit',minute:'2-digit'})});
const shortDay=t=>dateIn(new Date(t),{day:'numeric',month:'short'});
const percent=(v,digits=1,sign='auto')=>v.toLocaleString(L.loc,{style:'percent',maximumFractionDigits:digits,signDisplay:sign});
const day=t=>dateIn(new Date(t),{day:'numeric',month:'long',year:'numeric'});

// ---------- уход в другое приложение
// Уход ничего на экране не меняет. Окно теряет фокус, а поле остаётся активным: по такому focusout и узнаём уход, по focusin возвращение.
// Они помечены e.away и e.back, и поле никто не трогает. Порядок событий у телефонов разный: фокус, видимость и размер приходят вперемешку
let awayAt=null; // {k: поле, s, e: выделение, t: когда ушли}
let leftAt=Date.now(),cameAt=0,lateTap=null; // lateTap: вернулись позже чем через час, первое нажатие снова выделит число целиком
let syncBar=()=>{}; // ряд знаков над клавиатурой, если он есть
const here=()=>!document.hidden&&document.hasFocus()&&Date.now()-cameAt>1500; // сразу после возвращения размер ещё меняется сам
const nameIt=i=>i.id||i.dataset.k||'',isNumber=i=>i.inputMode==='decimal';
const writing=()=>document.activeElement.matches('input:not([type=checkbox],[type=range]),#repText');
/** Меньше часа назад курсор на прежнем месте. Больше часа: число выделено целиком, новое набирается поверх */
function caretTo(i,{s,e,t}){
 if(s==null)return;
 if(isNumber(i)&&Date.now()-t>HOUR){i.select();lateTap=i}
 else if(i.selectionStart!==s||i.selectionEnd!==e)i.setSelectionRange(s,e);
}
// Окно поверх, открытое само (новая версия), тоже забирает фокус: для поля это такой же уход, закроют окно, и оно прежнее
document.addEventListener('focusout',e=>{const i=e.target,d=$('dlg');if(d.contains(i))return;e.away=d.open||document.activeElement===i;awayAt=e.away?{k:nameIt(i),s:i.selectionStart,e:i.selectionEnd,t:Date.now()}:null},true);
document.addEventListener('focusin',e=>{const a=awayAt,i=e.target;if($('dlg').contains(i))return;awayAt=lateTap=null;if(a&&a.k&&a.k===nameIt(i)){e.back=true;caretTo(i,a)}},true);
document.addEventListener('click',e=>{if(lateTap&&e.target===lateTap)lateTap.select();lateTap=null},true);
document.addEventListener('input',()=>{lateTap=null},true);
addEventListener('focus',()=>{cameAt=Date.now();if(!document.hidden)forgetPlace()});
// Набранное в поле суммы, пока человек не закончил сам: {c: валюта, x: текст, v: сколько вышло, t: когда}. Пример лежит и в fx-typed,
// после выгрузки из памяти он снова на экране. Сумма или валюта стали другими: набранное больше не действует
let rawSum=null,rawKept=JSON.stringify(ls.get('fx-typed')),rawTimer;
{const w=ls.get('fx-typed');if(w&&w.c===act&&typeof w.x==='string'&&isExpr(w.x.slice(1))&&Object.is(parse(w.x),amt))rawSum={c:act,x:w.x,v:amt,t:w.t}}
const unfolded=()=>!!rawSum&&rawSum.c===act&&Object.is(rawSum.v,amt)&&isExpr(rawSum.x.slice(1));
const sumText=()=>unfolded()?rawSum.x:fmt(amt);
function keepRaw(){clearTimeout(rawTimer);const o=unfolded()?{c:act,x:rawSum.x,t:rawSum.t}:null,s=JSON.stringify(o);if(s!==rawKept){rawKept=s;ls.set('fx-typed',o)}}
function setRaw(x){rawSum={c:act,x,v:amt,t:Date.now()};clearTimeout(rawTimer);rawTimer=setTimeout(keepRaw,400)} // не на каждую цифру: запись на диск ждёт страница
/** Человек закончил сам: вместо примера остаётся итог */
function foldSum(){rawSum=null;keepRaw();const i=$('i-'+act);if(i){i.value=fmt(amt);$('r-'+act).textContent=''}}
/** «Назад» без клавиатуры: сначала отпускаем поле. Без фокуса окна браузер не шлёт focusout, поэтому пример и ряд знаков убираем сами */
function letGo(){const i=inRow();if(!i)return false;i.blur();awayAt=null;foldSum();lit();syncBar();return true}
let ownTyped=null; // поле своего курса, в котором набрал человек, а не страница: только его и сохраняем
/** Свой курс при уходе сохраняется, а текст в поле остаётся: человек мог не дописать */
function ownKeep(i){const c=i.dataset.own,v=parse(i.value);if(i===ownTyped&&v>0&&v!==parse(ownText(c))){setOwn(c,v);pick();build();save()}}
/** Новые курсы на экране своих. Набранное человеком не трогаем; если в поле только стоит курсор, оно обновляется вместе со всеми */
function ownFresh(){
 if(!stack.includes('own'))return;const a=document.activeElement;if(!a.dataset.own){fill('own');return}
 for(const i of $('s-own').querySelectorAll('[data-own]')){
  const v=ownText(i.dataset.own),n=i.value.length,at=p=>p===n?v.length:p,s=at(i.selectionStart),e=at(i.selectionEnd);
  if(i!==ownTyped&&i.value!==v){i.value=v;if(i===a)i.setSelectionRange(s,e)}
 }
}
/** Что открыто при уходе: если систему заставят выгрузить приложение, Java загрузит страницу с #again. Человек вернулся, запись стирается:
 страницу могут загрузить заново и у него на глазах (упал WebView, сменили шрифт), и прежнее место было бы уже не тем */
function keepPlace(){
 const a=document.activeElement;
 ls.set('fx-at',su?null:{v:VERSION,t:(awayAt||{t:Date.now()}).t,y:Math.round(scrollY),s:stack.map(n=>[n,Math.round($('s-'+n).scrollTop)]),f:a&&writing()&&!a.closest('#dlg,#s-pcur')?[nameIt(a),a.value,a.selectionStart,a.selectionEnd]:null,hand,where,rept,sums,one,draft:stack.includes('theme')?draft:null,add:!!add,pig:PIG.on?1:0}); // набранное в окнах копилки сюда не пишем: эта запись не зашифрована
}
const forgetPlace=()=>{if(ls.get('fx-at'))ls.set('fx-at',null)};
/** Открывает то, что было до выгрузки. Чего больше нет, на том и останавливаемся: верхние экраны стояли на нём */
function openAgain(){
 const g=ls.get('fx-at'),nums=o=>Object.fromEntries(Object.entries(o||{}).filter(([c])=>isCur(c)).map(([c,x])=>[c,isNum(x)?x:NaN]));
 forgetPlace(); // сначала стираем: если экран сам роняет страницу, следующий запуск начнётся с главного
 if(location.hash!=='#again'&&!(W&&W.again(g))||!g||g.v!==VERSION||!Array.isArray(g.s)||g.n>4||g.add&&!add)return; // add: дополнение было, а теперь его нет
 const h=g.hand,o=g.one,m=market();
 if(typeof g.where==='string')where=g.where;
 if(g.rept&&typeof g.rept.x==='string')rept={x:g.rept.x.slice(0,REPLONG),more:g.rept.more!==false};
 if(o&&isKey(o.k)&&KINDS.includes(o.kind)&&isCur(o.cur))one={k:o.k,kind:o.kind,cur:o.cur,side:+(o.side===1),v:isNum(o.v)?o.v:NaN};
 if(g.pig)PIG.set(true); // с ПИН-кодом спросит его
 for(const [n,y] of g.s){
  if(!Object.keys(SCREENS).includes(n)||n==='bank'&&!oneOk())break;
  open(n);if(!stack.includes(n))break;
  if((n==='hand'||n==='booths')&&h&&m[h.a]>0&&m[h.b]>0&&h.a!==h.b){hand={a:h.a,b:h.b,v:nums(h.v)};fill(n)}
  if(n==='banks'){sums=nums(g.sums);fill(n)}
  if(n==='theme'&&g.draft&&hex(g.draft.c1)){const d=g.draft;draft={c1:d.c1,c2:hex(d.c2)?d.c2:null,dir:d.dir==='down'?'down':'right',p:Array.isArray(d.p)?d.p:[]};fill(n)} // подобранный, но ещё не применённый цвет
  $('s-'+n).scrollTop=y;
 }
 // Поле с курсором. Не возвращаем, если в нём уже другое число: например, за полночь табло опустело
 const [k,x,s,e]=Array.isArray(g.f)?g.f:[],i=k&&(document.getElementById(k)||document.querySelector(`[data-k="${CSS.escape(k)}"]`)),p=i&&parse(x);
 if(i&&!i.closest('[inert]')&&(i.value===x||!isNumber(i)||!i.value&&!(p>0)||[fmt(p),six(p)].includes(i.value))){
  if(document.activeElement!==i)document.activeElement.blur(); // WebView сам ставит фокус на первую кнопку, и уход с неё стёр бы запомненное место курсора
  awayAt={k,s,e,t:g.t};i.focus({preventScroll:true});
  if(i.value!==x){i.value=x;i.dispatchEvent(new Event('input',{bubbles:true}))}
  caretTo(i,{s,e,t:g.t});syncBar();
 }
 const top=stack[stack.length-1];if(top)$('s-'+top).scrollTop=g.s[stack.length-1][1];
 scrollTo(0,g.y);
 // Загрузили, пока человека нет: место ещё понадобится, вдруг выгрузят снова. Счёт n на случай, если страницу роняет сам этот экран
 if(document.hidden||!document.hasFocus())ls.set('fx-at',{...g,n:(g.n||0)+1});
}
/** «Открыть приложение» в окне из виджета: тот же расчёт продолжается на главном экране. Берём один раз, старше минуты не берём */
function takeIn(){
 const q=ls.get('fx-in');if(!q)return false;
 ls.set('fx-in',null);
 if(su||!(Math.abs(Date.now()-q.t)<6e4)||!shown().includes(q.c)||typeof q.x!=='string'||!/^[\d\s.,+\-−*×/÷%]{0,200}$/.test(q.x))return false;
 while(window.fxBack());
 act=q.c;amt=parse(q.x);rawSum={c:act,x:q.x,v:amt,t:q.t};keepRaw();draw(false);save();
 $('w-'+act).scrollIntoView({block:'nearest'});return true;
}
window.fxTake=takeIn;

// ---------- главный экран
function build(){
 document.documentElement.lang=lang;bag=[];
 $('gear').setAttribute('aria-label',L.menu);$('cat').setAttribute('aria-label',L.pet);
 $('pick').lastElementChild.textContent=L.editCur;$('look').setAttribute('aria-label',L.chart);$('check').querySelector('b').textContent=L.hand;$('bank').querySelector('b').textContent=L.bn.title;$('author').textContent=L.author;PIG.button();
 [...$('ops').children].forEach((b,i)=>b.setAttribute('aria-label',L.ops[i]));
 if(!shown().includes(act)){const n=shown()[0];amt=R[act]?ratio(act,n,amt):NaN;act=n}
 const i=inRow(),f=i&&[i.dataset.c,i.value,i.selectionStart,i.selectionEnd],r=rawSum; // список новый, а поле, в котором печатают, остаётся как было
 $('list').innerHTML=shown().map(c=>`<div class="row" id="w-${c}">
<label class="cur" for="i-${c}"><b>${c} <span>${esc(tag(c))}</span></b><small>${esc(nameOf(c))}</small></label>
<input id="i-${c}" data-c="${c}" inputmode="decimal" autocomplete="off" spellcheck="false" enterkeyhint="done" aria-label="${esc(nameOf(c))}">
<span class="rel" id="r-${c}"></span></div>`).join('');
 rawSum=r;draw(false);
 const n=f&&$('i-'+f[0]);
 if(n){const [c,x,s,e]=f;if(c===act)n.value=x;awayAt=awayAt||{k:n.id,s,e,t:Date.now()};n.focus({preventScroll:true});n.value===x?n.setSelectionRange(s,e):n.select();draw(true)}
}
let told=0; // нажали «Обновить вручную»: несколько секунд на этом месте видно, на какое время курс
let settled=false; // первая попытка обновить закончилась: до неё о старом курсе не предупреждаем
// Второй источник сообщает только день, без часов
const asOf=()=>live&&live.s?shortDay(live.t):live?when(live.t):day(db.date+'T00:00');
// Курс старше трёх суток, из-за источника или без сети. Второй источник сообщает только день, ему на сутки больше, иначе врали бы понедельники
const outdated=()=>!!live&&(settled||!stale())&&Date.now()-live.t>AGED+(live.s?24*HOUR:0);
// В шапке обычно пусто (просьба пользователя). Текст: курс старый, нет сети, свои курсы. Ответ на «Обновить вручную» стоит на месте самой надписи
function status(){
 const t=asOf(),wait=state==='loading',bt=bankOld();
 $('st').textContent=manual?L.manual:bt?L.aged(when(bt)):outdated()?L.aged(t):wait?'':!live?(off?L.net.backup:L.fallback)(t):state==='fail'?L.old(t):'';
 const far=apart();if(far&&$('apart').hidden)settle();$('apart').hidden=!far;if(far)$('apart').textContent=L.apart(far[0],percent(far[1],0));
 $('check').querySelector('small').textContent=manual||chosen()?L.vs:L.real;
 PIG.tick();
}
// Валюта из списка, по которой источники расходятся сильнее всего, если это больше GAP
function apart(){
 if(manual||!live||live.s||!near()||Math.abs(live.t-spare.t)>AGED)return null;
 const d=shown().filter(c=>spare.r[c]>0).map(c=>[c,Math.abs(spare.r[c]/R[c]-1)]).sort((x,y)=>y[1]-x[1])[0];
 return d&&d[1]>GAP?d:null;
}
$('apart').addEventListener('click',()=>{
 const far=apart();if(!far)return;
 const c=far[0],b=shown().find(x=>x!==c&&spare.r[x]>0)||'EUR';
 const one=r=>{const [p,q]=r[b]<r[c]?[b,c]:[c,b];return`1 ${p} = ${fmt(r[q]/r[p])} ${q}`};
 dialog(`<h2>${esc(L.apart(c,percent(far[1],0)))}</h2><div class="card">${[['ExchangeRate-API',R,when(live.t)],['Frankfurter',spare.r,shortDay(spare.t)]].map(([n,r,t])=>`<div class="item"><span class="t">${esc(one(r))}<small>${esc(n+', '+t)}</small></span></div>`).join('')}</div><p class="note">${esc(L.apartNote)}</p><div class="bt"><button type="button" class="wide fill" data-close autofocus>${esc(L.ok)}</button></div>`);
});
let quickFor='',quickOf=''; // quickOf: чьи суммы на кнопках, той валюте они и достанутся
// Четыре суммы под порядок валюты: для доллара десятки, для рубля сотни, для иены тысячи
function quickSums(c){const k=Math.min(1000,10**Math.max(0,Math.floor(Math.log10(R[c]))));return QUICK_BY[c]||[10,50,100,500].map(x=>x*k)}
function fillQuick(){
 const c=spot(),v=sumIn(c);
 if(quickFor!==c+lang){
  quickFor=c+lang;quickOf=c;
  const n=quickSums(c).map(q=>q.toLocaleString(L.loc)),s=tag(c),sign=s&&n.join('').length+4*s.length<22?'\u00a0'+s:'';
  $('quick').setAttribute('aria-label',L.quick(c));
  $('quick').innerHTML=quickSums(c).map((q,i)=>`<button type="button" data-q="${q}">${n[i]}${esc(sign)}</button>`).join('')+`<button type="button" id="clr" aria-label="${esc(L.clear)}">${ICON.erase}</button>`;
 }
 for(const b of $('quick').querySelectorAll('[data-q]'))b.setAttribute('aria-pressed',+b.dataset.q===v);
}
/** Сколько c дадут за v единиц a: у выбранного банка, а чего у него нет, по рынку */
const ratio=(a,c,v=1)=>{const k=deal(a,c);return k?v*k:v/R[a]*R[c]};
/** Поле валюты, в котором курсор. Само нажатие чисел не меняет (просьба пользователя): исходной остаётся валюта act, в которую вписали сумму,
 пока в этом поле не наберут новую. Раньше у банка 4000 от одного нажатия превращались в 3868 */
const inRow=()=>{const i=document.activeElement;return i&&i.dataset.c&&i===$('i-'+i.dataset.c)?i:null};
const spot=()=>{const i=inRow();return i?i.dataset.c:act}; // её и подсвечиваем, для неё и быстрые суммы
const sumIn=c=>c===act?amt:ratio(act,c,amt); // точно, а не как округлено на экране
function lit(){const a='w-'+spot();for(const w of $('list').children)w.classList.toggle('on',w.id===a);fillQuick()} // по строкам на экране: пока список перестраивают, их нет
/** Подпись под числом: [текст, пометка]. С банком курс к его валюте пишется как на табло, и видно, чей он */
function relOf(c){
 const o=chosen(),k=deal(act,c),home=o&&add.e.currency,[x,y]=home===c?[act,c]:[c,act],per=home===c?ratio(act,c):k?1/k:R[act]/R[c];
 let u=1;while(per*u<.1&&u<1e6)u*=10;
 return[`${u.toLocaleString(L.loc)} ${x} = ${(k&&y===home?tab:fmt)(per*u)} ${symOf(y)}`,o?k?bankMark(o.b):esc(L.bn.mark):''];
}
function draw(keep){
 for(const c of shown()){
  const inp=$('i-'+c);if(!inp)continue;
  if(c===act){if(!keep)inp.value=sumText()}
  else{const v=fmt(sumIn(c));if(inp.value!==v){inp.value=v;if(inp===inRow())inp.select()}} // пришёл новый курс, а в поле стоит курсор: число снова выделено целиком
  let t='',whose='';
  if(c!==act)[t,whose]=relOf(c);
  else if(isExpr(inp.value.slice(1))&&isFinite(amt))t='= '+fmt(amt);
  $('r-'+c).textContent=t;if(whose)$('r-'+c).insertAdjacentHTML('beforeend',` <span class="whose">· ${whose}</span>`);
  inp.style.fontSize='';
  if(inp.scrollWidth>inp.clientWidth+1)inp.style.fontSize=Math.max(13,Math.floor(27*inp.clientWidth/inp.scrollWidth))+'px';
 }
 lit();status();bankButton();airButton();
}
const typing=()=>document.activeElement===$('i-'+act);

// Курсы весят 3 КБ, ответ больше мегабайта не дочитываем
async function body(r){
 const from=r.body.getReader(),text=new TextDecoder();
 for(let s='',n=0;;){
  const {done,value}=await from.read();
  if(done)return JSON.parse(s+text.decode());
  if((n+=value.length)>1<<20){from.cancel();throw 0}
  s+=text.decode(value,{stream:true});
 }
}

// Второй источник свежий, и на него можно опереться
const near=()=>!!(spare&&spare.r&&Date.now()-spare.t<AGED+24*HOUR);
// Датой считается самый старый день среди валют на экране: у каждой валюты там свой. То же в Rates.second
async function second(){
 try{
  const r=await net(API2+'?base=EUR',{cache:'no-store',signal:AbortSignal.timeout(8000)}),j=await body(r),x={},d={};
  if(!r.ok)throw 0;
  for(const q of j)if(CUR[q.quote]&&Date.now()-Date.parse(q.date)<30*24*HOUR){x[q.quote]=q.rate;d[q.quote]=Date.parse(q.date+'T12:00Z')}
  const rates={...clean(x),EUR:1},t=Math.min(...shown().map(c=>d[c]).filter(Boolean));
  if(!rates.USD||t===Infinity)throw 0;
  spare={r:rates,t,f:Date.now()};ls.set('fx-spare',spare);return true;
 }catch(e){return false}
}

let busy=false;
// Правила выбора источника те же, что в Rates.fetch
async function refresh(){
 if(busy||manual||shut())return;
 busy=true;state='loading';status();
 const check=!spare||Date.now()-past(spare.f||0)>12*HOUR?second():null; // для сверки хватает двух раз в день
 let a=null,helped=false;
 try{
  const r=await net(API,{cache:'no-store',signal:AbortSignal.timeout(8000)});
  const j=await body(r),rates=clean(j.rates);
  if(j.result!=='success'||!rates.USD||!rates.EUR)throw 0;
  a={r:rates,t:(j.time_last_update_unix||Date.now()/1000)*1000};
 }catch(e){}
 // Отстал и тот, кто отдаёт курс заметно старше уже сохранённого: назад не откатываемся
 const kept=live&&live.t<Date.now()+24*HOUR?live.t:0,behind=a&&kept-a.t>LAG,stuck=a&&(behind||Date.now()-a.t>AGED);
 if(!a||stuck||sel.some(c=>CUR[c]&&!a.r[c]))helped=await(check||second());
 const f=Date.now(),was=live;
 if(near()&&(a?stuck&&spare.t>a.t:helped&&(!live||f-live.t>LAG&&spare.t>live.t))&&spare.t>=kept)live={r:{...(a?a.r:market()),...spare.r},t:spare.t,f,s:1};
 else if(a&&!behind)live={r:{...(near()?spare.r:{}),...a.r},t:a.t,f}; // чего нет в первом, берётся из второго
 else if((a||helped)&&live)live={...live,f}; // сеть есть, а сохранённые курсы ещё свежие
 if(live!==was)ls.set('fx-live',live);
 state=a||helped?'ok':'fail';settled=true;
 busy=false;
 renew();
 if(check)check.then(status);
}
// Пришли новые курсы. Валюта могла пропасть из ответа, тогда её сумма пересчитывается по прежним
function renew(){
 const before=shown().join(),old=R;pick();bag=[];
 if(!shown().includes(act)){const n=shown()[0];amt=amt/old[act]*old[n];act=n;save()}
 push();
 if(before===shown().join())draw(typing());else build();
 if(stack.includes('hand')){handDraw(document.activeElement.dataset.hand);boothsDraw()}
 ownFresh();bankNews();
}
const stale=()=>!off&&auto&&(!live||state==='fail'||Date.now()-past(live.f||0)>HOUR);

$('list').addEventListener('focusin',e=>{
 const c=e.target.dataset.c;if(!c)return;
 if(c!==act&&rawSum)foldSum();
 lit();if(e.back)return;
 setTimeout(()=>{if(document.activeElement===e.target)e.target.select()},0);
});
// В английском запятая делит тысячи, но набранная с клавиатуры означает дробную часть. Вставленное целиком разбирает pasted
let was=null;
document.addEventListener('beforeinput',e=>{const i=e.target;was=i.dataset&&(i.dataset.c||i.dataset.own||i.dataset.hand||i.dataset.sum||i.dataset.pi)?{i,n:i.value.length,s:i.selectionStart,e:i.selectionEnd}:null},true);
function comma(e){
 const i=e.target,p=i.selectionStart;
 if(e.data===','){if(lang==='en'&&i.value[p-1]===',')i.setRangeText('.',p-1,p,'end');return}
 if(!was||was.i!==i||e.isComposing||!/^insert/.test(e.inputType))return;
 const to=i.value.length-was.n+was.e,x=i.value.slice(was.s,to);
 if(x.length>1){const y=pasted(x);if(y!==x)i.setRangeText(y,was.s,to,'end')}
}
$('list').addEventListener('input',e=>{const c=e.target.dataset.c;if(!c)return;comma(e);act=c;amt=parse(e.target.value);setRaw(e.target.value);draw(true);save()});
$('list').addEventListener('keydown',e=>{if(e.key==='Enter')e.target.blur()});
$('list').addEventListener('focusout',e=>{if(e.away)return;if(e.target.dataset.c===act)foldSum();lit()});
$('quick').addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 rawSum=null;keepRaw();act=quickOf;
 if(b.id==='clr'){amt=NaN;draw(false);save();$('i-'+act).focus();return}
 amt=+b.dataset.q;draw(false);save();
});
/** «Обновить вручную» в подвале */
const byHand=()=>{
 if(manual)dialog(`<h2>${esc(L.reset)}${lang==='fr'?'\u202F':''}?</h2><div class="bt"><button type="button" class="wide" data-close>${L.cancel}</button><button type="button" class="wide fill" id="autoGo" data-close>${L.resetYes}</button></div>`);
 else if(!busy)once(()=>{
  clearTimeout(told);told=1;
  return Promise.all([refresh(),loadAdd(),loadAir()]).then(()=>{told=setTimeout(()=>{told=0;status()},4000);status()});
 });
};
$('dlg').addEventListener('click',e=>{if(e.target.id==='autoGo'){manual=null;pick();save();draw(false);refresh();if(!off){loadAdd();loadAir()}}});

// Над клавиатурой: быстрые суммы переезжают сюда на время ввода, знаков действий на цифровой клавиатуре нет
if(N&&N.calc||W){
 const field=()=>{const a=document.activeElement;return a&&a.closest&&a.closest('#list')&&a.dataset.c?a:null};
 const show=()=>{
  const on=!!field(),kb=$('kb');
  if(kb.hidden===on){kb.hidden=!on;on?kb.prepend($('quick')):$('list').after($('quick'))}
  const h=on?kb.offsetHeight+8+(W?W.under():0)+'px':'';
  document.body.style.paddingBottom=document.documentElement.style.scrollPaddingBottom=h;
  if(on)field().closest('.row').scrollIntoView({block:'nearest'});
 };
 syncBar=show;
 let tall=innerHeight,wide=innerWidth,leaving=0;
 addEventListener('resize',()=>{
  const i=field(),h=innerHeight,closed=h>tall+120&&innerWidth===wide;tall=h;wide=innerWidth;
  if(!i)return;
  if(!closed)show();
  // Клавиатуру убрали кнопкой «Назад»: человек закончил. Но при уходе она исчезает сама, иногда раньше фокуса, поэтому ждём и смотрим, здесь ли он ещё
  else if(here())leaving=setTimeout(()=>{leaving=0;if(here()&&field()===i&&innerHeight>h-120)i.blur()},400);
 });
 // Коснулись, не дождавшись: значит, он здесь и закончил, отпускаем поле сразу, и касание выделит итог целиком. Набирает дальше: не отпускаем
 addEventListener('mousedown',e=>{if(!leaving||$('kb').contains(e.target))return;clearTimeout(leaving);leaving=0;const i=field();if(i)i.blur()},true);
 addEventListener('input',()=>{clearTimeout(leaving);leaving=0},true);
 $('list').addEventListener('focusin',e=>{if(!e.back)show()});
 $('list').addEventListener('focusout',e=>{if(!e.away)setTimeout(show,0)});
 const sync=()=>{if($('kb').hidden===!!field())show()}; // без фокуса и под окном поверх поле могло смениться молча
 addEventListener('focus',sync);$('dlg').addEventListener('close',sync);
 for(const t of ['pointerdown','mousedown'])$('kb').addEventListener(t,e=>e.preventDefault());
 $('ops').addEventListener('click',e=>{
  const b=e.target.closest('button'),i=field();if(!b||!i||!i.value)return;
  const c=i.dataset.c,v=sumIn(c);
  if(b.dataset.o==='='&&c!==act){i.setSelectionRange(i.value.length,i.value.length);return} // ничего не набрали, считать нечего
  if(b.dataset.o==='='){if(isFinite(amt)){rawSum=null;keepRaw();i.value=fmt(amt);i.setSelectionRange(i.value.length,i.value.length);draw(true)}return}
  let end=i.selectionStart===i.selectionEnd?i.selectionEnd:i.value.length;
  const put=(x,p,q)=>{i.setRangeText(x,p,q,'end');if(p+x.length===i.value.length)i.scrollLeft=i.scrollWidth;i.dispatchEvent(new Event('input',{bubbles:true}))};
  if(b.dataset.o==='000'){
   // Только к целому числу: к «0» и «1,5» три нуля не дописываются
   const n=i.value.slice(0,end).match(/[\d\s.,]*$/)[0].replace(lang==='en'?/[\s,]/g:/\s/g,'');
   if(/^\d{1,12}$/.test(n)&&+n)put('000',end,end);
   return}
  if(b.dataset.o==='%'&&!/\d/.test(i.value[end-1]||''))return;
  // На экране сумма округлена, дальше считаем от точной
  if(end===i.value.length&&i.value===fmt(v)){i.value=v.toLocaleString(L.loc,v&&Math.abs(v)<.01?{maximumSignificantDigits:12}:{maximumFractionDigits:6});end=i.value.length}
  const st=end&&isOp(i.value[end-1])?end-1:end;if(!st)return;
  if(b.dataset.o!=='%'&&end<i.value.length&&isOp(i.value[end]))end++;
  put(b.dataset.o,st,end);
 });
}

// ---------- тема
const SOLID=['#1d2bd8','#0b6b4f','#a3193d','#6a1fb0','#a8430c','#2f3542','#9be22d','#ffdb3a','#7ccbf7'];
const GRAD=[['#c2410c','#8b1a6b'],['#1d2bd8','#0b7285'],['#0b6b4f','#5b21b6'],['#b01246','#6a1fb0'],['#1f2937','#3b3fb5'],['#7a1020','#b8480a'],['#b6f000','#4fd68a'],['#ffc56b','#ff9ac0'],['#7fe8cf','#9fb8ff']];
function hsl(h,s,l){s/=100;l/=100;const k=n=>(n+h/30)%12,a=s*Math.min(l,1-l);return '#'+[0,8,4].map(n=>Math.round(255*(l-a*Math.max(-1,Math.min(k(n)-3,9-k(n),1)))).toString(16).padStart(2,'0')).join('')}
function toHsl(x){const [r,g,b]=[1,3,5].map(i=>parseInt(x.slice(i,i+2),16)/255),M=Math.max(r,g,b),m=Math.min(r,g,b),d=M-m,l=(M+m)/2;
 return[Math.round(60*(d?M===r?((g-b)/d+6)%6:M===g?(b-r)/d+2:(r-g)/d+4:0))%360,Math.round(100*(d?d/(1-Math.abs(2*l-1)):0)),Math.round(l*100)]}
// Цвет темы для мелкого текста: с запасом, потому что подложка бывает не белой, а сероватой или в тон темы
const inked=c=>fit(c,false,4.9);
const lum=c=>{const q=[1,3,5].map(i=>{const v=parseInt(c.slice(i,i+2),16)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return .2126*q[0]+.7152*q[1]+.0722*q[2]};
const INK='#0d0c0b';
// На светлом цвете темы текст тёмный, на тёмном белый: берём тот, что контрастнее
const light=c=>(lum(c)+.05)**2>1.05*(lum(INK)+.05);
// Самая большая светлота, при которой белый текст ещё читается (контраст 4,5)
function topL(h,s,k=4.5){for(let l=60;;l--)if(1.05/(lum(hsl(h,s,l))+.05)>=k||l<=12)return l}
// Тот же оттенок, но темнее или светлее ровно настолько, чтобы подошёл нужный текст
function fit(c,lit,k){
 if(light(c)===lit)return c;
 const [h,s]=toHsl(c);let l=topL(h,s,k);
 if(lit)while(l<88&&!light(hsl(h,s,l)))l++;
 return hsl(h,s,l);
}
// Ползунки: оттенок, насыщенность и яркость в процентах от почти чёрного до почти белого
const mixed=(h,s,b)=>hsl(h,s,12+76*b/100);
function sliders(c){const [h,s,l]=toHsl(c);return[h,s,Math.max(0,Math.min(100,Math.round((l-12)/76*100)))]}
const knobs=()=>{const i=stop&&draft.c2?1:0,p=draft.p[i],c=draftColor();return Array.isArray(p)&&mixed(...p)===c?p:sliders(c)};
/** Цвет a, разбавленный цветом b: доля p. То же, что color-mix(in srgb), но понятно и старому WebView */
const blend=(a,b,p)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*p+parseInt(b.slice(i,i+2),16)*(1-p)).toString(16).padStart(2,'0')).join('');
function dress(el,t){const ca=blend(t.c1,'#ffffff',.45),cd=inked(t.c1);for(const [k,v] of [['--ca',ca],['--el',cd+'59'],['--ed',ca+'59'],['--sl',blend(t.c1,'#ffffff',.08)],['--sd',blend(t.c1,'#10111d',.18)],['--c',t.c1],['--c2',t.c2||t.c1],['--cd',cd],['--on',light(t.c1)?INK:'#fff'],['--dot',light(t.c1)?'#d3122e':'#ffd43b'],['--dir',t.dir==='down'?'180deg':'90deg']])el.style.setProperty(k,v)}
function themeName(t){
 const i=t.c2?GRAD.findIndex(g=>g[0]===t.c1&&g[1]===t.c2):SOLID.indexOf(t.c1);
 return i<0?L.custom:(t.c2?L.grads:L.colors)[i];
}
// Значки приложения в том же порядке, что AppIcon.ALIASES
const ICONS=['classic','armenia','quebec','v1','sunset','ocean','aurora','berries','night','pomegranate','mojito','peach','lagoon','blue','emerald','cherry','purple','terracotta','graphite','lime','lemon','sky'];
const iconName=i=>[...L.icons,...L.grads,...L.colors][i];
let other=null; // второй цвет градиента, каким он был до движения ползунка
let icon=0; // черновик в окне значка
const face=(i,c='')=>`<img class="fc ${c}" src="icons/${ICONS[i]}.webp" alt="">`;

let draft=null,stop=0; // черновик в окне темы: применяется только кнопкой
const draftColor=()=>stop&&draft.c2?draft.c2:draft.c1;

// ---------- экраны настроек
const ICON={
 back:'<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
 go:'<svg class="go" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>',
 out:'<svg class="go" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 5h5v5M19 5l-9 9M17 14v5H5V7h5"/></svg>',
 x:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
 erase:'<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.500 19.500L4 15a1.800 1.800 0 0 1 0-2.500L12.500 4a1.800 1.800 0 0 1 2.500 0L20 9a1.800 1.800 0 0 1 0 2.500l-8 8zM8.500 19.500H20"/><path d="M8 8.500l7.500 7.500L20 11.500a1.800 1.800 0 0 0 0-2.500L15 4a1.800 1.800 0 0 0-2.500 0z" fill="currentColor"/></svg>',
 grip:'<svg width="16" height="24" viewBox="0 0 16 24" fill="currentColor"><circle cx="4" cy="5" r="2"/><circle cx="12" cy="5" r="2"/><circle cx="4" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="4" cy="19" r="2"/><circle cx="12" cy="19" r="2"/></svg>'
};
// Значки строк настроек
const PIC={
 mode:'<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>',
 theme:'<path d="M12 4a8 8 0 1 0 0 16c1.500 0 2.200-1 1.700-2.300-.5-1.300.3-2.400 1.700-2.400H17a3 3 0 0 0 3-3C20 7.500 16.400 4 12 4z"/><path d="M8 10.500v.01M12 8v.01M16 10v.01" stroke-width="2.600"/>',
 icon:'<rect x="4" y="4" width="16" height="16" rx="5"/><path d="M9 15.500v-6l2 1.500h2l2-1.500v6z"/>',
 lang:'<circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c4.500 4.800 4.500 11.200 0 16M12 4c-4.500 4.800-4.500 11.200 0 16"/>',
 cur:'<circle cx="9.500" cy="9.500" r="5.500"/><path d="M18.200 10.500a5.500 5.500 0 1 1-7.700 7.700"/>',
 sync:'<path d="M20 12a8 8 0 1 1-2.340-5.660"/><path d="M20 4v5h-5"/>',
 own:'<path d="M5 19l1-4L16 5l3 3L9 18z"/>',
 hand:'<path d="M5.600 4h12.800L21 9.200H3zM3 9.200a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M5 13v7h14v-7M9 16.500h6"/>',
 chart:'<path d="M4 4v16h16M8 15l3.500-4 3 2.500L20 7"/>',
 log:'<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
 widget:'<rect x="4" y="4" width="16" height="7" rx="2"/><rect x="4" y="14" width="7" height="6" rx="2"/><path d="M14 17h6M17 14v6"/>',
 news:'<path d="M12 4l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>',
 legal:'<path d="M7 4h7l4 4v12H7zM10 12h5M10 16h5"/>',
 privacy:'<rect x="6" y="11" width="12" height="9" rx="2"/><path d="M9 11V8a3 3 0 0 1 6 0v3"/>',
 pig:'<path d="M5 14.200c0-2.900 2.700-4.900 6.200-4.900h1.900c1 0 1.900.150 2.700.450L18.300 8.200v3.100c.6.600 1.100 1.200 1.400 1.900h1.500v3.400h-1.600c-.5.800-1.100 1.400-1.900 1.900v2.300h-2.900v-1.300h-4.500v1.300H7.400v-2.300C5.900 17.600 5 16.100 5 14.200z"/><path d="M5 14c-1.300 0-2.200-.7-2.200-2"/><circle cx="10.800" cy="4.300" r="2.300"/><path d="M16.100 13.100v.010"/>', // рисунок свой
 plus:'<path d="M12 5v14M5 12h14"/>',
 minus:'<path d="M5 12h14"/>',
 share:'<circle cx="6" cy="12" r="2.500"/><circle cx="17" cy="6" r="2.500"/><circle cx="17" cy="18" r="2.500"/><path d="M8.300 10.800l6.400-3.500M8.300 13.200l6.400 3.500"/>',
 again:'<path d="M4 12a8 8 0 1 0 2.340-5.660"/><path d="M4 4v5h5"/>',
 find:'<circle cx="11" cy="11" r="6"/><path d="M15.500 15.500L20 20"/>',
 file:'<path d="M7 4h7l4 4v12H7zM14 4v4h4"/>',
 qr:'<path d="M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h2v2M19 14v5h-3"/>',
 day:'<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
 down:'<path d="M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14"/>',
 addon:'<rect x="4" y="4" width="16" height="16" rx="5"/><path d="M12 8.500v7M8.500 12h7"/>',
 air:'<path d="M3 9.500h10.500a2.700 2.700 0 1 0-2.500-3.700M3 13.500h15a2.700 2.700 0 1 1-2.500 3.700M3 17.500h7"/>',
 compass:'<circle cx="12" cy="12" r="9.500"/><path d="M17.200 6.800l-3.400 7-7 3.400 3.400-7z" stroke-width="1.300"/><path d="M17.200 6.800l-3.400 7-3.600-3.600z" fill="currentColor" stroke="none"/>', // подпись про Safari: компас нарисован свой
 nonet:'<path d="M4 4l16 16M12 19h.01M8.600 15.600a5 5 0 0 1 6.200-.6M5.200 12.200a10 10 0 0 1 4.600-2.500M14.200 9.600a10 10 0 0 1 4.600 2.600"/>',
 copy:'<path d="M8.500 8.500h11v11h-11zM5.500 15.500h-1v-11h11v1"/>',
 paste:'<path d="M8.500 5.500h-3v14h13v-14h-3M9 3.500h6v3.500H9zM9 11.500h6M9 15h4"/>',
 folder:'<path d="M3.500 18.500v-13h6l2 2.500h9v10.500z"/>',
 wipe:'<path d="M4.500 7h15M9 7V4.500h6V7M6.500 7l1 12.500h9l1-12.500M10.200 10.500v5.500M13.800 10.500v5.500"/>',
 bank:'<path d="M3 9.500L12 4l9 5.500zM5.500 10v7M12 10v7M18.500 10v7M3 20.500h18"/>',
 swap:'<path d="M8 19V5M4.500 8.500L8 5l3.500 3.500M16 5v14M12.500 15.500L16 19l3.500-3.500"/>',
 eye:'<path d="M3 12c4.500-7.500 13.500-7.500 18 0-4.500 7.500-13.500 7.500-18 0z"/><circle cx="12" cy="12" r="2.600"/>',
 gear:'<path d="M10.4 4.9L10.6 2.3L13.4 2.3L13.6 4.9L15.9 5.8L17.9 4.2L19.8 6.1L18.2 8.1L19.1 10.4L21.7 10.6L21.7 13.4L19.1 13.6L18.2 15.9L19.8 17.9L17.9 19.8L15.9 18.2L13.6 19.1L13.4 21.7L10.6 21.7L10.4 19.1L8.1 18.2L6.1 19.8L4.2 17.9L5.8 15.9L4.9 13.6L2.3 13.4L2.3 10.6L4.9 10.4L5.8 8.1L4.2 6.1L6.1 4.2L8.1 5.8z"/><circle cx="12" cy="12" r="3"/>'};
const svg=n=>`<svg class="ic" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PIC[n]}</svg>`;
const text=(t,h,ic)=>`${ic?svg(ic):''}<span class="t">${esc(t)}${h?`<small>${esc(h)}</small>`:''}</span>`;
const go=(to,t,h,ic,extra='')=>`<button type="button" class="item" data-go="${to}" data-k="go-${to}">${text(t,h,ic)}${extra}${ICON.go}</button>`;
const link=(url,t,h,ic)=>`<a class="item" href="${url}">${text(t,h,ic)}${ICON.out}</a>`;
const toggle=(id,on,t,h,ic)=>`<label class="item">${text(t,h,ic)}<input type="checkbox" role="switch" class="tg" id="${id}" data-k="${id}"${on?' checked':''}></label>`;
const group=(t,...rows)=>`<h3>${esc(t)}</h3><div class="card">${rows.join('')}</div>`;
const segment=(key,names,on,cls='')=>`<div class="seg ${cls}">${names.map((n,i)=>`<button type="button" data-${key}="${i}" data-k="${key}${i}" aria-pressed="${i===on}">${esc(n)}</button>`).join('')}</div>`;

// Свои курсы вводятся к первой валюте списка. Слева та, что дороже, как на табло обменника: 1 USD = 365 AMD
const ownUp=c=>{const r={...R,...(live&&live.r?live.r:BACKUP)};return r[c]<r[shown()[0]]};
const six=v=>String(v>=1e6?Math.round(v):v>0&&v<1e-6?v.toFixed(12).replace(/0+$/,''):+v.toPrecision(6)).replace('.',lang==='en'?'.':',');
const ownText=c=>{const b=R[shown()[0]];return six(ownUp(c)?b/R[c]:R[c]/b)};
// Меняется курс только этой валюты к первой. Внутри всё хранится за 1 евро, поэтому правка самого евро пересчитывает остальные
function setOwn(c,v){const b=R[shown()[0]];setRate(c,ownUp(c)?b/v:b*v)}
function setRate(c,v){
 const r={...R,[c]:v},e=r.EUR;
 if(c==='EUR')for(const x in r)r[x]/=e;
 manual=r;
 if(P.on){P.on=null;keepP()} // свои курсы и курс банка вместе не бывают
}

// ---------- сверить курс обменника
// Экран повторяет табло у будки: строка на валюту, колонки BUY и SELL, всё в местной валюте
let hand=null; // b — местная валюта, a — строка, по которой считаем, v — {валюта: сколько её меняют}
const midnight=t=>new Date(t).setHours(0,0,0,0),sameDay=t=>midnight(t)===midnight(Date.now());
/** Вписанное с табло: {b, a, t, k:{'RUB>AMD':[BUY, SELL]}}, местной за одну чужую. Живёт до полуночи: вчерашнее число не должно попасть в сегодняшнюю запись */
const typed=()=>{const d=ls.get('fx-board')||{};return sameDay(+d.t||0)&&d.k||{}};
const boardK=(i,c=hand.a)=>{const k=(typed()[c+'>'+hand.b]||[])[i];return k>0&&k<Infinity?k:0};
const keepBoard=(k=typed())=>ls.set('fx-board',{b:hand.b,a:hand.a,t:Date.now(),k});
function setCell(i,x,c=hand.a){
 const k={...typed()},p=[boardK(0,c),boardK(1,c)];p[i]=x>0&&x<Infinity?x:0;
 delete k[c+'>'+hand.b];if(p[0]||p[1])k[c+'>'+hand.b]=p;
 keepBoard(k);
}
/** Строки: «Мои валюты» и всё, что уже вписано. Валюты без рыночного курса сравнить не с чем */
const abroad=()=>{const m=market(),l=[...new Set([...shown(),...Object.keys(typed()).filter(n=>n.endsWith('>'+hand.b)).map(n=>n.slice(0,3))])].filter(c=>c!==hand.b&&m[c]>0);return l.length?l:[hand.b==='USD'?'EUR':'USD']};
const amount=(c=hand.a)=>c in hand.v?hand.v[c]:quickSums(c)[3];
const COLS=['BUY','SELL'],colName=i=>hand.b==='AMD'?['ԱՌՔ','ՎԱՃԱՌՔ'][i]+'/'+COLS[i]:COLS[i];
const gap=(k,m)=>percent(k/m-1,1,'exceptZero');
const cash=(x,c)=>fmt(x)+'\u00a0'+symOf(c);
const flag=c=>/^(X|AN)/.test(c)?'':String.fromCodePoint(...[0,1].map(i=>c.charCodeAt(i)+127397));
// Рупию будки и правда берут на треть дешевле рынка: потерю показываем, а про опечатку только напоминаем
const wild=(i,r)=>i?r<.75||r>1.6:r>1.25||r<.4;
const picker=(key,val,name,on,list=shown(),sign=tag)=>`<select data-${key}="${val}" data-k="${key}-${val}" aria-label="${esc(name)}">${list.map(c=>`<option value="${c}"${c===on?' selected':''}>${c} ${esc(sign(c))}</option>`).join('')}</select>`;
const handField=(k,name,hint='next')=>`<input placeholder="0" data-hand="${k}" data-k="hand-${k}" inputmode="decimal" autocomplete="off" spellcheck="false" enterkeyhint="${hint}" aria-label="${esc(name)}">`;
const PADS=16; // отступы поля по бокам, как в app.css
/** Табло и итог. skip — поле, в котором сейчас печатают: его не трогаем */
function handDraw(skip=''){
 if(!$('s-hand'))return;
 const {a,b}=hand,m=market(),fair=m[b]/m[a],v=amount(),set=(n,x)=>{
  const i=document.querySelector(`[data-hand=${n}]`);if(n!==skip)i.value=x;
  // Длинное число мельчает, а не обрезается
  const room=(i.style.fontSize='',i.clientWidth)-PADS;
  if(i.scrollWidth-PADS>room+1)i.style.fontSize=Math.max(11,Math.floor(parseFloat(getComputedStyle(i).fontSize)*room/(i.scrollWidth-PADS)))+'px';
 };
 let any=false,mixed=false;
 for(const r of $('s-hand').querySelectorAll('[data-line]')){
  const c=r.dataset.line,mid=m[b]/m[c],two=[boardK(0,c),boardK(1,c)];
  two.forEach((x,i)=>{const n='bs'[i]+c,g=$('gap-'+n);set(n,x?six(x):'');g.textContent=x?gap(x,mid):'';g.className=x&&wild(i,x/mid)?'less':''});
  $('mid-'+c).textContent=L.mid((+mid.toPrecision(4)).toLocaleString(L.loc,{maximumSignificantDigits:4}));
  r.classList.toggle('on',c===a);r.querySelector('button').setAttribute('aria-pressed',c===a);
  any=any||two[0]>0||two[1]>0;mixed=mixed||two[1]>0&&two[0]>two[1];
 }
 $('boardDay').textContent=dayTitle(Date.now()).join(', ');
 ['buyIs','sellIs'].forEach(k=>{$(k).textContent=L[k](a,b)});
 set('v',fmt(v));$('sumOf').textContent=a+' '+tag(a);
 // Что выйдет на эту сумму по каждой вписанной колонке
 const side=i=>{
  const k=boardK(i);if(!k||!(v>0))return'';
  const p=k/fair-1,win=i?-p:p,s=cash(Math.abs(v*(k-fair)),b),q=percent(Math.abs(p)),far=wild(i,k/fair);
  return`<b>${esc((i?L.payFor:L.getFor)(cash(v,a),cash(v*k,b)))}</b><small${far||win<-.0005?' class="less"':win>.0005?' class="good"':''}>${esc(far?L.odd:Math.abs(p)<.0005?L.even:(win<0?L.lose:L.gain)(s,q))}</small>`+(!far&&Math.abs(p)>.25?`<small class="less">${esc(L.odd)}</small>`:'')+betterHtml(i);
 },said=side(0)+side(1),line=v>0?L.atMarket(cash(v,a)+' = '+cash(v*fair,b)):'';
 put($('handRes'),(said?said+`<small>${esc(line)}</small>`:line&&`<b>${esc(line)}</b>`)+`<small>${esc((live?L.live:L.fallback)(asOf()))}</small>`+(mixed?`<small class="less">${esc(L.swapped)}</small>`:'')); // put: иначе нажатие на строку банка из поля терялось бы
 $('boothAdd').disabled=!any;$('boothAdd').textContent=L.boothAdd(nextNo());
 // Сама история на отдельном экране, здесь только лучший курс дня
 const {by,x}=diary(),top=x.filter(e=>e.b===b&&sameDay(e.t)&&e.k[a]&&e.k[a][by]>0).sort((p,q)=>(by?p.k[a][1]-q.k[a][1]:q.k[a][0]-p.k[a][0])||p.t-q.t)[0];
 $('toLog').hidden=!x.length;$('toLog').querySelector('small').textContent=top?L.bestToday(`1 ${a} = ${six(top.k[a][by])} ${b}`,L.no(top.n)+(top.c?' '+top.c:'')):L.entries(x.length);
 const k=boardK(0)||boardK(1),on=k>0&&manual&&Math.abs(R[b]/R[a]/k-1)<1e-6;
 $('useHand').hidden=!k||on;$('useHand').textContent=k?L.useAll(`1 ${a} = ${six(k)} ${b}`):'';$('handBack').hidden=!manual;$('handOn').hidden=!on;
}
/** Другая строка табло: под неё итог и история */
function pickLine(c,skip){if(c===hand.a)return;hand.a=c;keepBoard();handDraw(skip)}
// История обменников: {by: колонка для порядка, x: [{t, b: местная, n: номер за день, c: где это, k:{RUB:[BUY, SELL]}, m:{RUB: рыночный курс в ту минуту}}]}
const BOOTHS=500;
let where=''; // недописанный комментарий
const diary=()=>{
 const d=ls.get('fx-booths')||{},ok=c=>/^[A-Z]{3}$/.test(c);
 return {by:d.by===1?1:0,x:(Array.isArray(d.x)?d.x:[]).filter(e=>e&&e.t>0&&ok(e.b)&&e.k&&e.m&&Object.keys(e.k).length&&Object.entries(e.k).every(([c,k])=>ok(c)&&e.m[c]>0&&Array.isArray(k)&&(k[0]>0||k[1]>0)))};
};
const dayTitle=t=>{const n=Math.round((midnight(Date.now())-midnight(t))/DAY),d=dateIn(new Date(t),{day:'numeric',month:'long',...(Math.abs(n)>300?{year:'numeric'}:{})});return n===0||n===1?[L.days[n],d]:[d]};
const clock=t=>dateIn(new Date(t),{hour:'2-digit',minute:'2-digit'});
const nextNo=()=>1+Math.max(0,...diary().x.filter(e=>sameDay(e.t)).map(e=>+e.n||0));
function boothAdd(){
 const {b}=hand,all=market(),d=diary(),k={},m={};let t=Date.now();while(d.x.some(e=>e.t===t))t++;
 for(const c of abroad())if(boardK(0,c)||boardK(1,c)){k[c]=[boardK(0,c),boardK(1,c)];m[c]=all[b]/all[c]}
 const cs=Object.keys(k);if(!cs.length)return;
 ls.set('fx-booths',{by:d.by,x:[...d.x,{t,b,k,m,n:nextNo(),c:where.trim().replace(/\s+/g,' ').slice(0,60)}].slice(-BOOTHS)});
 where=$('boothNote').value='';if(!k[hand.a])hand.a=cs[0];keepBoard({});
 document.activeElement.blur();handDraw();$('s-hand').scrollTop=0;$('s-hand').scrollTop=document.querySelector('.bd').getBoundingClientRect().top-document.querySelector('#s-hand .bar').getBoundingClientRect().bottom-8; // «Назад» сразу к табло, следующий обменник без прокрутки
 open('booths');boothsDraw(t); // сразу видно, каким по счёту стал этот обменник
 const r=document.querySelector(`[data-booth="${t}"]`);if(r)r.scrollIntoView({block:'center'});
}
/** История одной валюты: дни сверху вниз, внутри дня лучший курс первый; у кого в этой колонке пусто, стоят после всех в порядке записи */
function boothsDraw(fresh=0){
 const box=$('booths');if(!box)return;
 const {a,b}=hand,{by,x}=diary(),mine=x.filter(e=>e.b===b&&e.k[a]),now=midnight(Date.now()),days=[...new Set(mine.map(e=>midnight(e.t)))].sort((p,q)=>q-p);
 const head=t=>{const [p,q]=dayTitle(t);return`<div class="bh"><b>${esc(p)}${q?`<small>${esc(q)}</small>`:''}</b>${COLS.map((c,i)=>`<button type="button" data-by="${i}" data-k="by-${t}-${i}" aria-pressed="${i===by}" aria-label="${esc(L.sortBy(c))}">${c}${i===by?by?' ↑':' ↓':''}<small>${esc(L.cols[i])}</small></button>`).join('')}</div>`};
 const show=t=>{
  const day=mine.filter(e=>midnight(e.t)===t).map(e=>({...e,k:e.k[a],m:e.m[a]})),on=day.filter(e=>e.k[by]>0).sort((p,q)=>(by?p.k[1]-q.k[1]:q.k[0]-p.k[0])||p.t-q.t),off=day.filter(e=>!(e.k[by]>0)),worst=on.length&&on[on.length-1].k[by],top=on.length>1&&t===now&&on[0].k[by]!==worst?on[0].k[by]:0;
  const num=(e,i)=>`<span class="bval${i===by?' on':''}">${e.k[i]>0?`${six(e.k[i])}<small>${gap(e.k[i],e.m)}</small>`:'–'}</span>`;
  const row=e=>{const best=top&&e.k[by]===top;return`<button type="button" class="bh${best?' win':''}${e.t===fresh?' new':''}" data-booth="${e.t}" data-k="booth-${e.t}"><span><b>${esc(L.no(e.n))}</b> ${esc(e.c||'')}<small>${clock(e.t)}${best?` · <em>${esc(L.best)}</em>`:''}</small></span>${num(e,0)}${num(e,1)}</button>`};
  const v=amount()>0?amount():quickSums(a)[3]; // сколько стоит дойти до лучшего
  return`<div class="card bts${t===now?'':' old'}">${head(t)}${[...on,...off].map(row).join('')}</div>${top?`<p class="note">${esc(L.spread(cash(v*Math.abs(top-worst),b),cash(v,a)))}</p>`:''}`;
 };
 const list=shown(),pairs=[...new Set(x.flatMap(e=>Object.keys(e.k).map(c=>c+'>'+e.b)))].sort((p,q)=>(list.indexOf(p.slice(0,3))+1||99)-(list.indexOf(q.slice(0,3))+1||99)),here=a+'>'+b;
 $('logCur').innerHTML=x.length?`${[...new Set([...pairs.includes(here)?[]:[here],...pairs])].map(p=>`<button type="button" data-pp="${p}" data-k="pp-${p}" aria-pressed="${p===here}">${p.endsWith('>'+b)?p.slice(0,3):p.replace('>',' – ')}</button>`).join('')}`:'';
 box.innerHTML=(days.length?days.map((t,i)=>(t!==now&&(!i||days[i-1]===now)?`<p class="note">${esc(L.oldDays)}</p>`:'')+show(t)).join('')+`<p class="note">${esc(L.gapNote)}</p>`:`<p class="note">${esc(L.noBooths)}</p>${stack.includes('hand')?'':`<button type="button" class="wide" data-go="hand">${esc(L.hand)}</button>`}`);
 $('boothsClear').hidden=!x.length;
}
function boothOpen(t){
 const e=diary().x.find(x=>x.t===t);if(!e)return;
 dialog(`<h2>${esc(L.no(e.n)+(e.c?', '+e.c:''))}</h2><p class="note" style="margin:0">${esc(when(e.t))}</p><div class="bl"><b>${e.b}</b><b>BUY</b><b>SELL</b>${Object.entries(e.k).map(([c,k])=>`<b>${c}</b>${[0,1].map(i=>`<span>${k[i]>0?six(k[i]):'–'}</span>`).join('')}`).join('')}</div><div class="bt"><button type="button" class="wide" data-bdel="${t}">${esc(L.boothDel)}</button><button type="button" class="wide fill" data-buse="${t}" autofocus>${esc(L.boothUse)}</button></div>`);
}
$('dlg').addEventListener('click',e=>{
 const d=e.target.dataset;if(!(d.bdel||d.buse||d.ball))return;
 const g=diary(),x=d.buse&&g.x.find(x=>x.t===+d.buse);
 if(d.ball)ls.set('fx-booths',{by:g.by,x:[]});
 else if(d.bdel)ls.set('fx-booths',{by:g.by,x:g.x.filter(x=>x.t!==+d.bdel)});
 $('dlg').close();
 if(x){while(stack.includes('hand')&&stack[stack.length-1]!=='hand')back();if(!stack.includes('hand')){back();open('hand')}hand.b=x.b;if(!x.k[hand.a])hand.a=Object.keys(x.k)[0];keepBoard(Object.fromEntries(Object.entries(x.k).map(([c,k])=>[c+'>'+x.b,k])));fill('hand');$('s-hand').scrollTop=0}
 else{handDraw();boothsDraw()}
});
// Меняется только одна валюта: та, что не первая в списке, как в «Своих курсах»
function useHand(){
 const {a,b}=hand,k=boardK(0)||boardK(1);if(!k)return;
 if(a===shown()[0])setRate(b,R[a]*k);else setRate(a,R[b]/k);
 pick();draw(false);save();handDraw();
}

// ---------- дополнение: курсы банков
// Каталог, названия и числа приходят из чужого файла: проверяем при загрузке и при чтении сохранённого, в разметку только через esc.
// Без дополнения (add пусто) к его адресу обращаются экраны «Дополнения» и «Курсы банков», когда их открыли
const KINDS=['cash','account'],MAIN=['RUB','USD','EUR'];
const has=(o,k)=>!!o&&Object.prototype.hasOwnProperty.call(o,k); // ключи чужие: «constructor» не должен найтись
const isCur=c=>typeof c==='string'&&/^[A-Z]{3}$/.test(c),isKey=k=>typeof k==='string'&&/^[\p{L}\p{N} .&()-]{1,40}$/u.test(k);
const isNum=x=>typeof x==='number'&&x>0&&x<Infinity;
const isRate=x=>isNum(x)&&x>1e-6&&x<1e9; // курс из скачанного файла: с числами больше график не справится
/** Надписи {язык: текст}: только наши языки, непустые и не длиннее max. Ни одной годной — null */
const labels=(o,max,ok=/\S/)=>{const r=Object.entries(o&&typeof o==='object'?o:{}).filter(([l,s])=>has(LANGS,l)&&typeof s==='string'&&s.length<=max&&ok.test(s));return r.length?Object.fromEntries(r):null};
const inLang=o=>o[lang]||o.en||Object.values(o)[0];
const isFile=f=>typeof f==='string'&&/^[a-z0-9-]+\.json$/.test(f);
/** Запись каталога или null */
function readEntry(x){
 if(!x||typeof x!=='object'||typeof x.id!=='string'||!/^[a-z0-9-]{1,40}$/.test(x.id))return null;
 const title=labels(x.title,40);
 if(x.kind==='air')return isFile(x.now)&&title?{id:x.id,kind:'air',now:x.now,history:isFile(x.history)?x.history:'',title,about:labels(x.about,200)}:null; // до 2.9 такую запись пропускают: в ней нет валюты
 if(!isCur(x.currency)||!has(CUR,x.currency)||!isFile(x.rates))return null;
 return title&&{id:x.id,currency:x.currency,rates:x.rates,history:isFile(x.history)?x.history:'',title,about:labels(x.about,200)};
}
/** Адрес сайта из чужого файла или пусто: https://bank.am@чужой.сайт выглядит как банк */
const webUrl=s=>{try{const u=new URL(s);if(u.href.length<=300&&u.protocol==='https:'&&!u.username&&!u.password&&!u.port)return u.href}catch(e){}return''};
/** Один банк: негодные числа выпадают, без имени или букв банка нет совсем */
function readBank(x,home){
 const name=x&&labels(x.name,40),short=x&&labels(x.short,4,/^\p{L}{2,4}$/u),rates={},url=webUrl(x&&x.url);
 if(!name||!short)return null;
 for(const kind of KINDS){
  const r=Object.entries(x.rates&&x.rates[kind]||{}).filter(([c,k])=>isCur(c)&&c!==home&&Array.isArray(k)&&k.length===2&&k.every(isRate)&&k[0]<=k[1]);
  if(r.length)rates[kind]=Object.fromEntries(r);
 }
 return{url,name,short,rates};
}
const banksIn=j=>Object.entries(j&&j.banks&&typeof j.banks==='object'?j.banks:{}).filter(([k])=>isKey(k)).slice(0,40);
const answers=b=>Object.keys(b.rates).length>0; // есть ли у банка хоть один курс
/** Скачанный файл поверх прошлых банков old. Кто не ответил, остаётся с прошлыми курсами и своим временем. Негодный файл — null */
function readRates(j,home,old={}){
 const t=Math.min(Date.parse(j&&j.time),Date.now()),b={};let n=0;
 if(!(t>0))return null;
 for(const [k,x] of banksIn(j)){
  const y=readBank(x,home),was=has(old,k)?old[k]:null;
  if(y&&answers(y)){b[k]={...y,t};n++}
  else if(was)b[k]={...(y||was),rates:was.rates,t:was.t};
  else if(y)b[k]={...y,t};
 }
 return n?{b,t}:null;
}
/** Сохранённое дополнение {e: запись каталога, b: банки, t: время данных, f: когда скачаны} */
function readAdd(s){
 const e=s&&readEntry(s.e);if(!e||e.kind||!isNum(s.t))return null;
 const b=Object.fromEntries(banksIn({banks:s.b}).map(([k,x])=>[k,readBank(x,e.currency),x]).filter(x=>x[1]).map(([k,y,x])=>[k,{...y,t:isNum(x.t)?x.t:s.t}]));
 return Object.values(b).some(answers)?{e,b,t:s.t,f:isNum(s.f)?s.f:0}:null;
}
let add=readAdd(ls.get('fx-add'));
const bankAt=k=>add&&has(add.b,k)?add.b[k]:null;
/** Что выбрано на экранах банков: вид, наличные или безнал, валюта, направление (0 сдать, 1 купить), a — валюта главного экрана в тот раз;
 on — банк для главного экрана {k,kind}; для графика: cmp — банки сравнения по местам, hl — выделенный, one — банк на своей вкладке, tab — вкладка, open — раскрыт ли список всех банков */
const readP=s=>({kind:KINDS.includes(s.kind)?s.kind:'cash',cur:isCur(s.cur)?s.cur:'RUB',side:+(s.side===1),a:isCur(s.a)?s.a:'',
 on:s.on&&isKey(s.on.k)&&KINDS.includes(s.on.kind)?{k:s.on.k,kind:s.on.kind}:null,
 cmp:Array.isArray(s.cmp)?s.cmp.slice(0,3).map(k=>isKey(k)?k:null):[],hl:isKey(s.hl)?s.hl:'',one:isKey(s.one)?s.one:'',tab:[1,2,3].includes(s.tab)?s.tab:0}),P=readP(ls.get('fx-bank')||{});
const keepP=()=>ls.set('fx-bank',P);
/** Банк, по которому считает главный экран, или null. Свои курсы важнее */
const chosen=()=>{const b=!manual&&add&&P.on&&bankAt(P.on.k),r=b&&b.rates[P.on.kind];return r?{b,r}:null};
/** Сколько c стоит 1 a по банку. Курс один в обе стороны, BUY (просьба пользователя): человек уже отдал банку свою валюту, взял драмы и теперь
 прикидывает цены в магазине. По SELL те же деньги туда и обратно не сходились. 0 — такой пары у банка нет */
function deal(a,c){
 const o=chosen();if(!o||a===c)return 0;
 const home=add.e.currency,x=a===home?1:has(o.r,a)&&o.r[a][0],y=c===home?1:has(o.r,c)&&o.r[c][0];
 return x&&y?x/y:0;
}
const aged=b=>Date.now()-b.t>AGED;
let addTried=false; // первая попытка обновить закончилась: до неё о старом курсе не предупреждаем
const addStale=()=>!off&&auto&&!!add&&Date.now()-past(add.f)>3*HOUR;
const bankOld=()=>{const o=chosen();return o&&aged(o.b)&&(addTried||!addStale())?o.b.t:0};
/** Число с табло: 4,00, а не 4 */
const tab=v=>v<.01?fmt(v):v.toLocaleString(L.loc,{minimumFractionDigits:v<100?2:0,maximumFractionDigits:v<100?4:2});
const bankMark=b=>`<svg class="bi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PIC.bank}</svg>${esc(inLang(b.short))}`;
const kindName=k=>L.bn.kinds[KINDS.indexOf(k)];
const dayClock=t=>dayTitle(t)[0]+', '+clock(t);
/** Меняет разметку, только если она другая: иначе нажатие, снявшее фокус с поля, теряло бы кнопку под пальцем */
const put=(el,html)=>{if(el.was!==html){el.was=html;el.innerHTML=html}};
/** Банки с курсом валюты c, лучший первый: {k, b, x:[BUY,SELL], win}. Банк со своим старым курсом лучшим не считается */
function offers(c,side,kind){
 const l=Object.entries(add?add.b:{}).filter(([,b])=>b.rates[kind]&&has(b.rates[kind],c)).map(([k,b])=>({k,b,x:b.rates[kind][c]}))
  .sort((p,q)=>side?p.x[1]-q.x[1]||q.x[0]-p.x[0]:q.x[0]-p.x[0]||p.x[1]-q.x[1]),top=l.find(o=>!aged(o.b));
 return l.map(o=>({...o,win:!!top&&!aged(o.b)&&o.x[side]===top.x[side]}));
}
const tops=(c,side,kind)=>offers(c,side,kind).filter(o=>o.win);
/** Кнопка банков под сверкой: выбранный банк или лучшее на вписанную сумму */
function bankButton(){
 $('bank').hidden=!add;if(!add)return;
 const o=chosen(),home=add.e.currency,out=act===home,c=out?shown().find(x=>x!==home&&tops(x,1,P.kind).length):act,best=!o&&c&&amt>0&&tops(c,+out,P.kind)[0];
 $('bank').querySelector('small').textContent=o?L.bn.now(inLang(o.b.name),kindName(P.on.kind).toLowerCase())
  :best?L.bn.best(cash(amt,act),out?cash(amt/best.x[1],c):cash(amt*best.x[0],home))+(P.kind==='cash'?'':', '+kindName(P.kind).toLowerCase()):inLang(add.e.title);
}
async function grab(file,from=BANKS){
 const r=await net(from+file,{cache:'no-store',signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw 0;
 return body(r);
}
let addBusy='',addJob=0; // какое дополнение скачиваем; номер попытки, чтобы ответ не вернул убранное
/** Скачивает курсы дополнения. Негодный ответ или нет сети: сохранённое остаётся как было */
async function loadAdd(e=add&&add.e){
 if(!e||addBusy)return false;
 const job=++addJob,same=()=>add&&add.e.id===e.id;let n=null;addBusy=e.id;
 try{n=readRates(await grab(e.rates),e.currency,same()?add.b:{})}catch(x){}
 if(job!==addJob)return false;
 addBusy='';addTried=true;
 if(n){
  if(add&&!same())dropAdd();
  add=same()&&n.t<add.t?{...add,f:Date.now()}:{e,...n,f:Date.now()}; // назад не откатываемся
  ls.set('fx-add',add);
 }
 draw(typing());bankNews(true);return!!n;
}
function dropAdd(){
 addJob++;addBusy='';add=null;year=null;one=null;sums={};
 ls.set('fx-add',null);try{localStorage.removeItem('fx-year')}catch(e){}
 Object.assign(P,{on:null,cmp:[],hl:'',one:'',tab:0});keepP();
}
/** Новые курсы: обновить открытый экран. Поле, в котором печатают, не трогаем. all — пришли данные дополнения */
function bankNews(all){
 const n=stack[stack.length-1];
 if(n==='bank'&&!oneOk())back();
 else if(n==='banks'||n==='bank'){if(document.activeElement.dataset.sum){banksDraw();oneDraw()}else fill(n)}
 else if(all&&(n==='addons'||n==='settings'))fill(n);
 if(all&&stack.includes('hand'))handDraw(document.activeElement.dataset.hand);
 if(all)chartNews();
}
// Каталоги банков и воздуха скачиваются каждый раз, когда открыли экран. Каждый показан, как только пришёл: молчащий второй не держит.
// Не ответил: его прежние записи остаются. menuErr — не скачалось само дополнение; menuAsk и menuBad — какие каталоги ещё не ответили и не ответили совсем
let menu=null,menuErr='',menuAsk=[],menuBad=[],menuRe=false,menuJob=0;
const MENUS=[['',BANKS],['air',AIR]],kindOf=e=>e.kind||'';
async function loadMenu(re=false){
 const job=++menuJob;menuErr='';menuRe=re;menuAsk=shut()?[]:MENUS.map(x=>x[0]);menuBad=[];
 if(shut())return;
 await Promise.all(MENUS.map(async([kind,from])=>{
  let l=null;try{const j=await grab('addons.json',from);if(Array.isArray(j))l=j.slice(0,20).map(readEntry).filter(e=>e&&kindOf(e)===kind)}catch(e){}
  if(job!==menuJob)return; // экран открыли снова: слушаем новый запрос
  menuAsk=menuAsk.filter(k=>k!==kind);
  if(l){
   menu=MENUS.flatMap(([k])=>k===kind?l:(menu||[]).filter(e=>kindOf(e)===k));
   const e=add&&l.find(x=>x.id===add.e.id&&x.currency===add.e.currency);if(e){add.e=e;ls.set('fx-add',add);bankButton()}
   const w=air&&l.find(x=>x.id===air.e.id&&x.kind==='air');if(w){air.e=w;ls.set('fx-air',air);airButton()}
  }else menuBad.push(kind);
  plugDraw();
 }));
}
function plugDraw(){if(stack.includes('addons'))fill('addons')}

// Год истории большой, поэтому лежит только в localStorage, мимо моста: потеряется — скачаем снова
let year=null,yearBusy=null; // {days:[номера дней], b:{ключ:{cash:{RUB:[[BUY по дням],[SELL по дням]]}}}, f}, в днях без курса null
/** Файл истории в готовые ряды: 0 значит «как в предыдущий день». Негодный ряд выпадает, негодный файл — null */
function readYear(j,home){
 const days=(j&&Array.isArray(j.days)?j.days:[]).map(d=>{const n=typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)?Date.parse(d):NaN;return n>0&&new Date(n).toISOString().startsWith(d)?n/DAY:NaN}),b=Object.create(null); // 31 февраля браузер молча делает мартом
 if(!days.length||days.length>800||!days.every((d,i)=>Number.isInteger(d)&&(!i||d>days[i-1])))return null;
 const row=a=>{if(!Array.isArray(a)||a.length!==days.length||!a.every(x=>x===null||x===0||isRate(x)))return null;let was=null;return a.map(x=>was=x===0?was:x)};
 for(const [k,x] of banksIn(j))for(const kind of KINDS)for(const [c,two] of Object.entries(x&&x[kind]||{})){
  const [p,q]=isCur(c)&&c!==home&&Array.isArray(two)?two.map(row):[];if(!p||!q)continue;
  p.forEach((v,i)=>{if(v!==null&&q[i]!==null&&v>q[i])p[i]=q[i]=null}); // BUY больше SELL не бывает: за этот день курса нет
  ((b[k]=b[k]||{})[kind]=b[k][kind]||{})[c]=[p,q];
 }
 return Object.keys(b).length?{days,b}:null;
}
/** История для графика: из памяти, если скачана меньше шести часов назад и не раньше, чем собраны курсы в списке банков, иначе из сети; нет сети — какая есть, нет никакой — null */
function loadYear(){
 if(!add||!add.e.history)return Promise.resolve(null);
 return yearBusy=yearBusy||(async()=>{
  const {id,history,currency}=add.e,mine=()=>add&&add.e.id===id;
  if(!year)try{const s=JSON.parse(localStorage.getItem('fx-year')),y=s&&s.id===id&&readYear(s.d,currency);if(y)year={...y,f:isNum(s.f)?s.f:0}}catch(e){}
  if(!shut()&&(!year||Date.now()-past(year.f)>6*HOUR||past(year.f)<add.t))try{
   const d=await grab(history),y=readYear(d,currency),f=Date.now();
   if(y&&mine()){year={...y,f};localStorage.setItem('fx-year',JSON.stringify({id,f,d}))}
  }catch(e){}
  return mine()?year:null;
 })().finally(()=>{yearBusy=null});
}
/** Ряды одного банка [[BUY],[SELL]] по дням year.days или null */
const yearOf=(k,kind,c)=>{const b=year&&has(year.b,k)&&year.b[k][kind];return b&&has(b,c)?b[c]:null};

// ---------- экраны банков
let sums={},one=null; // вписанные суммы по валютам; открытый банк {k, kind, cur, side, v — сколько дам}
const neat=x=>{const n=Math.abs(x);return+x.toFixed(n>=1000?0:n>=1?2:4)||x};
const usual=c=>c===act&&amt>0?neat(amt):R[c]>0?quickSums(c)[3]:100; // сумма с главного экрана, если валюта та же
const sumOf=c=>c in sums?sums[c]:usual(c);
const kindsOf=b=>KINDS.filter(k=>(b?[b]:Object.values(add.b)).some(x=>x.rates[k]));
/** Валюты вида: рубль, доллар и евро, потом те, что есть хотя бы у двух банков, то есть сравнить уже можно. Уже выбранная остаётся, даже если банков меньше */
function cursOf(kind,b){
 const n={};for(const x of b?[b]:Object.values(add.b))for(const c of Object.keys(x.rates[kind]||{}))n[c]=(n[c]||0)+1;
 return[...MAIN.filter(c=>n[c]),...Object.keys(n).filter(c=>!MAIN.includes(c)&&(b||n[c]>1||c===P.cur)).sort()];
}
/** Вид и валюта могли пропасть из данных */
function aim(){
 const k=kindsOf();if(!k.includes(P.kind))P.kind=k[0];
 const c=cursOf(P.kind);if(!c.includes(P.cur))P.cur=c[0];
}
/** Валюта и вид курса на экранах банков: обычные списки, id начинается с буквы экрана */
const curPick=(id,l,on)=>chSelect(id+'Cur',L.gCur,l.map(c=>[c,`${c} ${tag(c)}`]),on);
const kindPick=(id,l,on)=>l.length>1?chSelect(id+'Kind',L.bn.kinds.join(', '),l.map(k=>[k,kindName(k)]),on):'';
const sumField=(id,name)=>`<input id="${id}" data-sum="${id}" data-k="${id}" placeholder="0" inputmode="decimal" autocomplete="off" spellcheck="false" enterkeyhint="done" aria-label="${esc(name)}">`;
/** Длинное число мельчает, а не обрезается */
function squeeze(e){
 e.style.fontSize='';const s=getComputedStyle(e),pad=parseFloat(s.paddingLeft)+parseFloat(s.paddingRight),room=e.clientWidth-pad,w=e.scrollWidth-pad;
 if(w>room+1)e.style.fontSize=Math.max(12,Math.floor(parseFloat(s.fontSize)*room/w))+'px';
}
const setSum=(id,v)=>{const i=$(id);if(document.activeElement!==i)i.value=v>0?fmt(v):'';squeeze(i)};
const askNote=(t,old)=>`<p class="note${old?' less':''}">${esc((old?L.aged(when(t)):dayClock(t))+'. '+L.bn.ask)}</p>`;
/** Дополнение из каталога с кнопкой во всю ширину карточки */
const plugCard=(e,s)=>{const wait=addBusy===e.id||airBusy===e.id;return`<div class="card plug"><div class="item">${text(inLang(e.title),e.about?inLang(e.about):'','addon')}</div><button type="button" class="wide fill" data-plug="${e.id}" data-k="plug-${e.id}"${wait?' disabled':''}>${esc(wait?L.wait:s)}</button></div>`};
/** Что с каталогом: скачивается, не скачался, не скачалось само дополнение */
function menuNote(){
 const known=k=>(menu||[]).some(e=>kindOf(e)===k),say=(e,b='')=>`<p class="note" role="alert">${esc(e)}</p>${b}`,more=t=>`<button type="button" class="wide" id="menuAgain" data-k="menuAgain">${esc(t)}</button>`;
 if(menuErr)return say(menuErr);
 if(shut())return menu?'':(add||air?'':`<p class="note">${esc(L.net.none)}</p>`)+more(L.net.load);
 if(menuAsk.length)return menuRe||menuAsk.some(k=>!(k?air:add)&&!known(k))?`<p class="note wait">${esc(L.wait)}</p>`:'';
 const e=!(menu||[]).length||menuBad.length===MENUS.length?L.ad.fail:menuBad.length?L.ad.part:'';
 return e&&say(e,more(L.retry));
}
/** Список банков: BUY и SELL, под каждым курсом сколько это на вписанную сумму */
function banksDraw(){
 const box=$('bankRows');if(!box)return;
 const {kind,cur,side}=P,home=add.e.currency,m=market(),fair=m[home]/m[cur],v=sumOf(cur),l=offers(cur,side,kind),on=!!chosen();
 setSum('bSum',v);
 const num=(x,y=x)=>`${tab(x)}<small>${v>0?esc(cash(v*y,home)):'\u00a0'}</small>`; // без суммы строка остаётся, чтобы ряды не прыгали
 const best=o=>o.win&&l.some(q=>!q.win); // у всех одинаково: выделять некого
 const own=o=>o.b.t<add.t?`<small>${esc(L.bn.own(when(o.b.t)))}</small>`:'';
 const mTag=on?'button type="button" id="bankOff" data-k="bankOff"':'div',mRow=fair>0?`<${mTag} class="br mkt"><span class="bn">${esc(L.bn.market)}${on?`<small><em>${esc(L.bn.back)}</em></small>`:''}</span><b class="on">${num(+fair.toPrecision(4),fair)}</b></${mTag.split(' ')[0]}>`:'';
 put(box,`<div class="brs bkl"><div class="br bhd"><span class="bn">${esc(L.bn.bank)}</span>${COLS.map((c,i)=>`<button type="button" data-bside="${i}" data-k="bside${i}" aria-pressed="${i===side}" aria-label="${esc(L.sortBy(c))}">${c}${i===side?i?'\u00a0↑':'\u00a0↓':''}<small>${esc(L.cols[i])}</small></button>`).join('')}</div>${mRow}${l.map(o=>`<button type="button" class="br${best(o)?' win':''}" data-bank="${esc(o.k)}" data-k="bank-${esc(o.k)}"><span class="bn">${esc(inLang(o.b.name))}<small class="bc">${bankMark(o.b)}</small>${own(o)}</span>${o.x.map((x,i)=>`<b${i===side?' class="on"':''}>${num(x)}</b>`).join('')}${ICON.go}</button>`).join('')}</div>${askNote(add.t,Date.now()-add.t>AGED)}`);
}
const oneOk=()=>!!one&&!!bankAt(one.k)&&answers(bankAt(one.k));
/** Вид и валюта, которые есть у этого банка */
function oneAim(){
 const b=bankAt(one.k),k=kindsOf(b);if(!k.includes(one.kind))one.kind=k[0];
 const c=cursOf(one.kind,b);if(!c.includes(one.cur)){one.cur=c[0];if(!one.side)one.v=sumOf(one.cur)}
}
/** Сколько сейчас даёт открытый банк за вписанное */
const oneGet=()=>{const x=bankAt(one.k).rates[one.kind][one.cur];return one.side?one.v/x[1]:one.v*x[0]};
function oneDraw(){
 if(!$('oRes')||!oneOk())return;
 const {kind,cur,side,v}=one,b=bankAt(one.k),home=add.e.currency,[p,q]=side?[home,cur]:[cur,home],m=market(),fair=v*m[q]/m[p];
 setSum('oGive',v);$('oGet').textContent=v>0?fmt(oneGet()):'–';squeeze($('oGet'));
 put($('oRes'),`<b>1 ${cur} = ${tab(b.rates[kind][cur][side])} ${home}</b><small>${esc((side?L.bn.sells:L.bn.buys)(cur))}</small>${fair>0?`<small>${esc(L.bn.fair(cash(fair,q)))}</small>`:''}`);
}
/** Банк выгоднее обменника: строка внутри итога, под потерей, к которой относится. Наличные, местная валюта та же */
function betterHtml(i){
 const {a,b}=hand,v=amount(),k=boardK(i);if(!add||b!==add.e.currency||!k||!(v>0))return'';
 const l=tops(a,i,'cash'),x=l.length&&l[0].x[i],d=i?k-x:x-k,who=l.map(o=>inLang(o.b.name));if(!x||!(d>1e-9))return'';
 return`<button type="button" class="inb" data-better="${i}" data-k="better${i}"><span>${esc((i?L.bn.less:L.bn.more)(cash(v*x,b),cash(v*d,b)))}<small>${esc(who.length>3?L.bn.etc(who.slice(0,2).join(', '),who.length-2):who.join(', '))}</small></span>${ICON.go}</button>`;
}
/** Поля сумм на экранах банков */
function bankSum(id,v){if(id==='bSum'){sums[P.cur]=v;banksDraw()}else{one.v=v;oneDraw()}}
/** Нажатия на экранах дополнений и банков */
function bankTap(b,d){
 const top=stack[stack.length-1];
 if(d.plug)once(()=>{menuErr='';const e=(menu||[]).find(x=>x.id===d.plug),job=(e&&e.kind?loadAir:loadAdd)(e).then(ok=>{if(!ok&&e){menuErr=L.ad.addFail;plugDraw()}});plugDraw();return job});
 else if(d.unplug){if(air&&d.unplug===air.e.id)dropAir();else{dropAdd();draw(false)}fill('addons')}
 else if(b.id==='menuAgain')once(()=>{const job=wanted().length?bring():loadMenu(true);plugDraw();return job});
 else if(b.id==='bankOff'){P.on=null;toMain()}
 else if(b.id==='oUse'){P.on={k:one.k,kind:one.kind};manual=null;pick();save();toMain();if(stale())refresh()}
 else if(b.id==='oSwap'){const g=oneGet();one.side=1-one.side;one.v=g>0?neat(g):NaN;fill('bank')}
 else if(b.id==='toChart'){P.tab=3;keepP();loadYear();open('chart')}
 else if(b.id==='oHist'){Object.assign(P,{tab:1,one:one.k,kind:one.kind,cur:one.cur});keepP();loadYear();open('chart')}
 else if(d.better){open('banks');Object.assign(P,{kind:'cash',cur:hand.a,side:+d.better});keepP();sums=amount()>0?{[hand.a]:amount()}:{};fill('banks')}
 else if(d.bank){const c=P.cur,v=sumOf(c),x=bankAt(d.bank).rates[P.kind][c],home=add.e.currency;one={k:d.bank,kind:P.kind,cur:c,side:P.side,v:!P.side?v:c in sums||act!==home||!(amt>0)?neat(v*x[1]):usual(home)};open('bank')}
 else if(d.bside){P.side=+d.bside;keepP();fill(top)}
}
/** Списки на экранах банков; false — список не отсюда */
function bankSet(id,v){
 if(id==='bCur')P.cur=v;else if(id==='bKind')P.kind=v;
 else if(id==='oCur'){one.cur=v;if(!one.side)one.v=sumOf(v)}
 else if(id==='oKind')one.kind=v;
 else return false;
 if(id[0]==='b'){keepP();fill('banks')}else fill('bank');
 return true;
}
/** Банк выбран или снят: сразу на главный экран, чтобы это увидеть */
function toMain(){keepP();while(back());settle();build()}

// ---------- дополнение: воздух
// Показания и история лежат на GitHub в своём проекте, к самому источнику приложение не обращается. Город, название, источник и лицензия приходят из данных
const LEVELS=[50,100,150,200,300,500]; // верх каждой ступени индекса, шкала US EPA
const levelOf=x=>{const i=LEVELS.findIndex(t=>x<=t);return i<0?5:i};
const inRange=(x,a,b)=>typeof x==='number'&&x>=a&&x<=b;
/** Показания из чужого файла или null: без индекса, PM2.5 и времени показывать нечего */
function readNow(j){
 const t=Math.min(Date.parse(j&&j.time),Date.now());
 if(!(t>0)||!inRange(j.aqi,0,1000)||!inRange(j.pm25,0,5000))return null;
 const o={t,aqi:Math.round(j.aqi),pm25:j.pm25},s=j.source,url=webUrl(s&&s.url);
 if(inRange(j.temperature,-60,60))o.temperature=j.temperature;
 if(inRange(j.humidity,0,100))o.humidity=j.humidity;
 if(Number.isInteger(j.stations)&&inRange(j.stations,1,1e5))o.stations=j.stations;
 const named=x=>typeof x==='string'&&/^[\p{L}\p{N} .-]{1,40}$/u.test(x),c=s&&s.license,lic=webUrl(c&&c.url);
 if(url&&named(s.name)){o.source={name:s.name,url};if(lic&&named(c.name))o.source.license={name:c.name,url:lic}}
 return o;
}
/** История: средние за сутки подряд, последние 366 дней. {first — номер первого дня, aqi, pm25}, в днях без данных null */
function readDays(j){
 const first=j&&typeof j.first==='string'&&/^\d{4}-\d\d-\d\d$/.test(j.first)?Date.parse(j.first)/DAY:NaN,row=(a,max)=>Array.isArray(a)&&a.length<2e4&&a.some(x=>x!==null)&&a.every(x=>x===null||inRange(x,0,max)),n=row(j&&j.aqi,1000)?j.aqi.length:0;
 if(!Number.isInteger(first)||!n||!row(j.pm25,5000)||j.pm25.length!==n||first+n-1>today()+1)return null;
 const from=Math.max(0,n-366);
 return{first:first+from,aqi:j.aqi.slice(from),pm25:j.pm25.slice(from)};
}
/** Сохранённое {e: запись каталога, d: показания, f: когда скачаны} */
function readAir(s){
 const e=s&&readEntry(s.e),d=e&&e.kind==='air'&&s.d&&readNow({...s.d,time:isNum(s.d.t)?new Date(s.d.t).toISOString():''});
 return d?{e,d,f:isNum(s.f)?s.f:0}:null;
}
let air=null;try{air=readAir(ls.get('fx-air'))}catch(e){} // время вне границ Date
let airBusy='',airJob=0,airYear=null,airErr=false,airSpan=1,airRows=30;
const airStale=()=>!off&&auto&&!!air&&Date.now()-past(air.f)>HOUR/2;
/** Скачивает показания. Негодный ответ или нет сети: остаются прежние со своим временем */
async function loadAir(e=air&&air.e){
 if(!e||airBusy)return false;
 const job=++airJob;let d=null;airBusy=e.id;
 try{const j=await grab(e.now,AIR);if(!(Date.parse(j.time)>Date.now()+DAY))d=readNow(j)}catch(x){} // время из будущего вечно выглядело бы свежим; сутки — запас на неверные часы телефона
 if(job!==airJob)return false;
 airBusy='';
 if(d){air={e,d:air&&air.e.id===e.id&&air.d.t>d.t?air.d:d,f:Date.now()};ls.set('fx-air',air)}
 airNews();return!!d;
}
function dropAir(){airJob++;airBusy='';air=airYear=null;ls.set('fx-air',null);try{localStorage.removeItem('fx-air-days')}catch(e){}airButton()}
/** История большая, поэтому, как и у банков, лежит только в localStorage. Новый день появляется раз в сутки: пока вчерашний есть, не скачиваем */
async function loadDays(){
 if(!air||!air.e.history)return;
 const {id,history}=air.e,mine=()=>air&&air.e.id===id;
 if(!airYear)try{const s=JSON.parse(localStorage.getItem('fx-air-days')),y=s&&s.id===id&&readDays({...s.d,first:new Date(s.d.first*DAY).toISOString().slice(0,10)});if(y)airYear={...y,f:isNum(s.f)?s.f:0}}catch(e){}
 airErr=false;
 if(airYear&&(airYear.first+airYear.aqi.length>=today()||Date.now()-past(airYear.f)<HOUR/2||shut()))return;
 if(shut()){airErr=true;if(stack.includes('airdays'))fill('airdays');return}
 let y=null;try{y=readDays(await grab(history,AIR))}catch(e){}
 if(!mine())return;
 if(y){airYear={...y,f:Date.now()};try{localStorage.setItem('fx-air-days',JSON.stringify({id,f:airYear.f,d:y}))}catch(e){}}
 else airErr=!airYear;
 if(stack.includes('airdays'))fill('airdays');
}
/** Новые показания: кнопка на главном и открытый экран */
function airNews(){airButton();const n=stack[stack.length-1];if(n==='air'||n==='addons'||n==='settings')fill(n)}
const airOld=()=>Date.now()-air.d.t>12*HOUR; // собирают раз в 3 часа; после двенадцати на кнопке вместо погоды «данные старые», на экране предупреждение
const airDot=x=>`<i class="ad lv${levelOf(x)}"></i>`;
const DROP='<svg width="10" height="12" viewBox="0 0 10 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" aria-hidden="true"><path d="M5 1C3 4 1.300 5.600 1.300 7.600a3.700 3.700 0 0 0 7.400 0C8.700 5.600 7 4 5 1z"/></svg>';
/** Кнопка на главном: слева индекс, справа погода. Время показаний только на экране воздуха */
function airButton(){
 $('airBtn').hidden=!air;if(!air)return;
 const d=air.d,old=airOld(),box=$('airW');
 $('airBtn').querySelector('b').textContent=inLang(air.e.title);
 put($('airBtn').querySelector('small'),airDot(d.aqi)+esc(`${d.aqi}, ${lower(L.air.lv[levelOf(d.aqi)])}`));
 box.className=old?'less':'';
 put(box,old?esc(L.air.late):(d.temperature===undefined?'':`<b>${plain(d.temperature)}\u00a0°C</b>`)+(d.humidity===undefined?'':`<i role="img" aria-label="${esc(L.air.hum)}">${DROP}</i>${percent(d.humidity/100,0)}`));
}
const lower=s=>s[0].toLowerCase()+s.slice(1);
const plain=(x,d=0)=>(+x.toFixed(d)||0).toLocaleString(L.loc,{maximumFractionDigits:d}); // || 0: без «-0»
const plural=(n,l)=>l[{one:0,few:1}[new Intl.PluralRules(L.loc).select(n)]??2];
/** Шкала из шести равных ступеней, метка на своём месте внутри ступени */
function airScale(x){
 const l=levelOf(x),a=l?LEVELS[l-1]:0,k=Math.min(1,(x-a)/(LEVELS[l]-a));
 return`<div class="airs" aria-hidden="true">${LEVELS.map((_,i)=>`<i class="lv${i}"></i>`).join('')}<u style="left:${((l+k)/6*100).toFixed(1)}%"></u></div>`;
}
/** Источник и лицензия мелкой строкой в самом низу: нажимают их редко, а указать обязаны */
function airFrom(){
 const s=air.d.source,l=s&&s.license,a=x=>()=>`<a href="${esc(x.url)}">${esc(x.name)}</a>`;
 return s?`<p class="note">${esc(l?L.air.lic('\n','\t'):L.air.from('\n')).replace('\n',a(s)).replace('\t',a(l||s))}</p>`:'';
}
/** Кот справа внизу: облака, хвост, сам кот, веки или цветок. Шевелится одними стилями, при выключенных анимациях сидит */
const FOG=[[],[],[[4,3,5]],[[3,0,3]],[[3,0,1],[4,2,13]],[[3,0,3],[4,0,14],[3,0,24]]];
function airCat(l,s=2.55){
 const b=(c,n,x=0,y=0,more='')=>`<b class="${c}" style="left:${x*s}px;top:${y*s}px${more}">${art(n,s)}</b>`;
 return`<span class="airk" aria-hidden="true">${FOG[l].map(([n,x,y],i)=>b('akc','smog'+n,x,y,`;animation-delay:${-2.6*i}s`)).join('')+b('akt1','akt1')+b('akt2','akt2')+b('akb','ak'+l)+(l?b('akl','akl'+(l===1?1:l===5?5:2)):b('akf1','akf1')+b('akf2','akf2'))}</span>`;
}
function airHtml(){
 const d=air.d,l=levelOf(d.aqi),A=L.air,rows=[d.temperature===undefined?'':`${esc(A.temp)} <b>${plain(d.temperature)}\u00a0°C</b>`,d.humidity===undefined?'':`${esc(A.hum)} <b>${percent(d.humidity/100,0)}</b>`,d.stations?esc(`${plain(d.stations)} ${plural(d.stations,A.st)}`):'',esc(when(d.t))];
 return`<div class="card airc lv${l}"><p>${esc(A.now)}</p><div class="airn"><b>${d.aqi}</b><p><strong>${esc(A.lv[l])}</strong><small>${esc(A.pm)} <b>${plain(d.pm25,1)}\u00a0${esc(A.unit)}</b></small></p></div>${airScale(d.aqi)}
<p class="airt">${esc(A.tip[l])}</p><div class="airw">${rows.filter(Boolean).map(x=>`<p>${x}</p>`).join('')}</div>${airCat(l)}</div>
${airOld()?`<p class="note less">${esc(A.old)}</p>`:''}
${air.e.history?`<button type="button" class="wide fill airb" data-go="airdays" data-k="go-airdays">${esc(A.hist)}</button>`:''}
<p class="note">${esc(A.how)}</p>${airFrom()}`;
}
/** Столбики за выбранный период: столько дней подряд, сколько в нём есть, последний день в конце */
function airBars(){
 const n=airYear.aqi.length,k=Math.min(SPAN[airSpan],n),v=airYear.aqi.slice(-k),x0=airYear.first+n-k,ok=v.map(x=>x!==null);if(!ok.includes(true))return null;
 const hi=Math.max(60,...v)*1.1;
 return{t:0,bars:1,days:v.map((_,i)=>x0+i),lines:[{v}],grey:[],ok,last:ok.lastIndexOf(true),lo:0,hi,X:i=>(i+.5)/k*100,Y:r=>(hi-r)/hi*100};
}
function barPaths({lines:[{v}],Y}){
 const w=100/v.length,b=v.length>60?w:w*.78,p=LEVELS.map(()=>'');
 v.forEach((x,i)=>{if(x!==null)p[levelOf(x)]+=`M${(i*w+(w-b)/2).toFixed(3)} 100V${Y(Math.max(x,1)).toFixed(2)}h${b.toFixed(3)}V100z`});
 return p.map((d,i)=>d?`<path class="abar lv${i}" d="${d}"/>`:'').join('');
}
/** Дни списком, новые сверху. Под индексом, на сколько он изменился за сутки: рост это хуже */
function airList(){
 const {first,aqi,pm25}=airYear,n=aqi.length,rows=[];
 for(let i=n-1;i>=Math.max(0,n-airRows);i--){
  const x=aqi[i],was=i?aqi[i-1]:null,d=x===null||was===null?0:x-was;
  rows.push(`<div class="adr"><span>${esc(dayText(first+i,{month:'long'}))}<small>${esc(dayText(first+i,{weekday:'long',day:undefined,month:undefined}))}</small></span><b>${x===null?'–':airDot(x)+x}${d?`<small class="${d>0?'rose':'fell'}">${d>0?'▲':'▼'} ${Math.abs(d)}</small>`:'<small>\u00a0</small>'}</b><span>${pm25[i]===null?'–':plain(pm25[i],1)}</span></div>`);
 }
 return`<h3>${esc(L.air.byDay)}</h3><div class="card"><div class="adr adh"><span>${esc(L.air.day)}</span><span>AQI</span><span>PM2.5<small>${esc(L.air.unit)}</small></span></div>${rows.join('')}</div>${n>airRows?`<button type="button" class="wide" id="airMore" data-k="airMore">${esc(L.air.more)}</button>`:''}`;
}
function airDaysHtml(){
 // Пришёл новый день: выбран прежний день, а не прежнее место в ряду
 const on=at>=0&&drawn?drawn.days[at]:null;drawn=airYear?airBars():null;if(on!==null)at=drawn?drawn.days.findIndex(d=>d>=on):-1;
 if(!airYear)return`<div class="cho1"><p class="note wait"${airErr?' role="alert"':''}>${esc(airErr?shut()?L.net.none:L.histFail:L.wait)}</p>${airErr?`<button type="button" class="wide" id="airAgain" data-k="airAgain">${esc(shut()?L.net.load:L.retry)}</button>`:''}</div>`;
 const tabs=lineTabs('chp','aspan',L.spans,airSpan),foot=`${off&&airYear.first+airYear.aqi.length<today()?`<button type="button" class="wide" id="airAgain" data-k="airAgain">${esc(L.net.load)}</button>`:''}${airList()}<p class="note">${esc(L.air.mean)}</p>${airFrom()}`;
 if(!drawn)return`<div class="cho1"><p class="note wait">–</p></div>${tabs}${foot}`; // за период ни одного дня с данными
 const v=drawn.lines[0].v,seen=v.filter(x=>x!==null),hi=v.indexOf(Math.max(...seen)),lo=v.indexOf(Math.min(...seen));
 return`<p class="pv0"><b id="pval">\u00a0</b><small id="pday"></small></p>${plot()}${tabs}
<div class="ex">${[[L.air.avg,seen.reduce((a,b)=>a+b,0)/seen.length,''],[L.high,v[hi],hi],[L.low,v[lo],lo]].map(([a,x,i])=>`<div class="chr"><span class="chn">${esc(a)}${i===''?'':`<small>${esc(dayText(drawn.days[i]))}</small>`}</span><b>${airDot(Math.round(x))}${plain(x)}</b></div>`).join('')}</div>
<p class="note">${esc(L.air.tap)}</p>${foot}`;
}
/** Нажатия на экранах воздуха; false — кнопка не отсюда */
function airTap(b,d){
 if(d.aspan){airSpan=+d.aspan;at=-1;fill('airdays')}
 else if(b.id==='airMore'){airRows+=30;fill('airdays')}
 else if(b.id==='airAgain')once(()=>{airErr=false;fill('airdays');return loadDays()});
 else return false;
 return true;
}

// ---------- график: рынок по дням, с дополнением ещё и банки
const SPAN=[7,30,182,365]; // дней в каждом из L.spans
const chartList=()=>[...new Set([...shown(),...['GEL','TRY','IRR'].filter(c=>market()[c]>0)])]; // в графике соседние валюты есть всегда
const SINCE={IRR:20468}; // до 15.01.2026 источник давал другой, казённый курс риала: 42 тысячи за доллар вместо миллиона
let look=null,span=1,hist=null,histOf='',histBusy='',at=-1; // пара, период, {p:[[день, курс]…], err} и чья она, выбранный пальцем день: место в drawn.days
let drawn=null,yearErr=false; // что сейчас на поле; историю банков скачать не вышло
const DAY=864e5,today=()=>Math.floor(Date.now()/DAY);
/** Вкладка: 0 рынок, 1 банк, 2 сравнить, 3 все. Без истории банков есть только рынок */
const chartTab=()=>add&&add.e.history?P.tab:0;
const lookPair=()=>{const m=market(),[a,b]=chartTab()?[chartOf()[0],add.e.currency]:look;return m[a]<=m[b]?[a,b]:[b,a]}; // слева та, что дороже
const points=()=>{const p=hist&&hist.p||[];if(!p.length)return p;const m=p.filter(x=>x[0]>=p[p.length-1][0]-SPAN[span]);return m.length>1?m:p.slice(-2)};
async function loadHist(){
 const [a,b]=lookPair(),key=a+'>'+b,all=ls.get('fx-hist')||{},own=all[key]&&Array.isArray(all[key].p)&&all[key].p.length>1&&all[key].p.every(x=>x&&x[1]>0&&x[0]>=Math.max(SINCE[a]||0,SINCE[b]||0))?all[key]:null,mine=()=>stack.includes('chart')&&lookPair().join('>')===key;
 hist=own?{p:own.p,f:own.f}:shut()?{err:L.net.none,again:true}:null;histOf=key;
 fill('chart');
 if(own&&Date.now()-past(own.f)<6*HOUR||histBusy===key||shut())return;
 let next;histBusy=key;
 try{
  const r=await net(`${API2}?base=${a}&quotes=${b}&from=${new Date((today()-365)*DAY).toISOString().slice(0,10)}`,{cache:'no-store',signal:AbortSignal.timeout(12000)});
  if(!r.ok&&r.status<500&&r.status!==429)next={err:L.noHist};
  else{
   if(!r.ok)throw 0;
   let p=(await body(r)).filter(x=>x.quote===b&&x.rate>0&&x.date).map(x=>[Date.parse(x.date)/DAY,+x.rate.toPrecision(6)]).filter(x=>Number.isInteger(x[0])&&isFinite(x[1])&&x[0]>=Math.max(SINCE[a]||0,SINCE[b]||0)).sort((x,y)=>x[0]-y[0]);
   // Одиночный выброс: день далеко от обоих соседей, а соседи рядом друг с другом
   const far=(x,y,k)=>Math.abs(x[1]/y[1]-1)>k;
   p=p.filter((x,i)=>!i||i===p.length-1||!(far(x,p[i-1],.08)&&far(x,p[i+1],.08)&&!far(p[i-1],p[i+1],.03)));
   next=p.length>1?{p,f:Date.now()}:{err:L.noHist};
   if(next.p){delete all[key];const keep=Object.entries(all).slice(-3);ls.set('fx-hist',{...Object.fromEntries(keep),[key]:{f:Date.now(),p}})}
  }
 }catch(e){next=hist||{err:L.histFail,again:true}}
 if(histBusy===key)histBusy='';
 if(mine()){hist=next;fill('chart')}
}
/** Открытый график собрать заново: данные могли устареть, а банк из них пропасть. Выбранный день остаётся */
function chartNews(){if(stack.includes('chart')){hist=null;loadChart()}}
/** Всё для открытой вкладки: рынок нужен каждой, история банков трём из четырёх. Обещание исполнится, когда ответят оба */
function loadChart(){
 const rates=()=>{if(histOf===lookPair().join('>')&&hist&&hist.p)fill('chart');else return loadHist()};let banks;
 if(chartTab()){
  yearErr=false;const job=loadYear(),seen=year; // сохранённая история уже в year, а сеть ещё отвечает
  banks=job.then(y=>{if(stack.includes('chart')&&chartTab()&&(y!==seen||!y)){yearErr=!y;return rates()}});
 }
 return Promise.all([rates(),banks]);
}
/** День истории словами. Пояс всегда UTC: в местном восточнее UTC+12 вышел бы следующий день */
const dayText=(n,o)=>dateIn(new Date(n*DAY),{day:'numeric',month:'short',...o,timeZone:'UTC'});
const bankName=k=>inLang(add.b[k].name),bankShort=k=>inLang(add.b[k].short);
/** Банки, у которых есть история или курс, по алфавиту */
const chartBanks=()=>Object.keys(add.b).filter(k=>answers(add.b[k])||year&&has(year.b,k)).sort((p,q)=>bankName(p).localeCompare(bankName(q),L.loc));
/** Те же банки, лучший сегодняшний курс первым, без курса в конце */
const byRate=(cur,kind)=>{const o=offers(cur,P.side,kind).map(x=>x.k),n=k=>(o.indexOf(k)+1)||99;return chartBanks().sort((p,q)=>n(p)-n(q))};
/** Банк на своей вкладке: выбранный, иначе тот, по которому считает главный экран, иначе лучший */
const chartOne=()=>{const l=chartBanks();return[P.one,P.on&&P.on.k].find(k=>l.includes(k))||byRate(P.cur,P.kind)[0]};
/** Что есть в истории: [[валюта, вид]…]. На вкладке банка только его */
function chartHas(){
 const b=year?Object.keys(year.b).filter(k=>chartTab()===1?k===chartOne():bankAt(k)).map(k=>year.b[k]):[],n=new Set(b.flatMap(x=>KINDS.flatMap(k=>Object.keys(x[k]||{}))));
 return[...MAIN.filter(c=>!n.size||n.has(c)),...[...n].filter(c=>!MAIN.includes(c)).sort()].flatMap(c=>KINDS.filter(k=>!b.length||b.some(x=>x[k]&&has(x[k],c))).map(k=>[c,k]));
}
/** Валюта и вид на графике: выбранные на экранах банков, а если истории по ним нет, ближайшие */
const chartOf=()=>{const l=chartHas();return l.find(([c,k])=>c===P.cur&&k===P.kind)||l.find(([c])=>c===P.cur)||l.find(([,k])=>k===P.kind)||l[0]};
/** Три места сравнения, на пустом null: выбранные банки или два первых по нынешнему курсу, третье свободно, чтобы сразу была видна кнопка. Цвет у места, а не у банка: убрали один, остальные цвета не сменились */
function places(){
 const l=chartBanks(),p=P.cmp.length?P.cmp:(([c,k])=>byRate(c,k).filter(x=>!year||yearOf(x,k,c)).slice(0,2))(chartOf());
 return[0,1,2].map(i=>l.includes(p[i])&&p.indexOf(p[i])===i?p[i]:null);
}
const dayShort=n=>dayText(n,{year:'numeric'}).replace(/ /g,'\u00a0');
/** Границы по высоте с запасом и места точек в процентах поля */
function scaled(g){
 const v=[...g.lines,...g.grey].flatMap(l=>l.v).filter(x=>x!==null),lo=Math.min(...v),hi=Math.max(...v),pad=(hi-lo)*.12||hi*.01,x0=g.days[0],dx=g.days[g.days.length-1]-x0;
 return{...g,lo:lo-pad,hi:hi+pad,X:i=>(g.days[i]-x0)/dx*100,Y:r=>(hi+pad-r)/(hi-lo+2*pad)*100};
}
/** Рынок на поле: {days, lines, grey, last — день, который показан без выбора} или null */
function marketDays(){
 const p=points();
 return p.length>1?scaled({t:0,days:p.map(x=>x[0]),lines:[{v:p.map(x=>x[1])}],grey:[],last:p.length-1}):null;
}
/** Банки на поле. Дни подряд за весь период, в днях без курса null: по ним линия рвётся */
function bankDays(){
 if(!year)return null;
 const t=chartTab(),[cur,kind]=chartOf(),ys=year.days,x0=ys[ys.length-1]-SPAN[span],days=Array.from({length:SPAN[span]+1},(_,i)=>x0+i),from=ys.findIndex(d=>d>=x0);
 const row=(k,i)=>{const r=yearOf(k,kind,cur),v=days.map(()=>null);if(r)for(let j=from;j<ys.length;j++)v[ys[j]-x0]=r[i][j];return v};
 const first=k=>{const r=yearOf(k,kind,cur);return r?ys[r[0].findIndex((x,j)=>x!==null||r[1][j]!==null)]:0},late=k=>first(k)>x0+2;
 const line=(k,v,c,more)=>({k,v,c,end:bankShort(k),name:bankName(k),...more}),lines=[];let grey=[],all=null,n=0,note='';
 // Рынок: курс этого дня или последний перед ним, но не старше десяти дней
 const p=histOf===lookPair().join('>')&&hist&&hist.p,up=lookPair()[0]===cur;let j=-1;
 if(p)lines.push({mk:1,end:L.bn.mark,name:L.ch.tabs[0],c:'var(--mute)',v:days.map(d=>{while(j+1<p.length&&p[j+1][0]<=d)j++;return j<0||d-p[j][0]>10?null:up?p[j][1]:1/p[j][1]})});
 if(t===1){
  const k=chartOne();
  if(k)lines.push(line(k,row(k,1),'var(--p1)',{end:COLS[1],name:COLS[1],small:L.cols[1]}),line(k,row(k,0),'var(--p0)',{end:COLS[0],name:COLS[0],small:L.cols[0]}));
  note=!first(k)?L.ch.none:late(k)?L.ch.since(dayShort(first(k))):'';
 }else if(t===2){
  const when={};
  places().forEach((k,i)=>{if(!k)return;lines.push(line(k,row(k,P.side),`var(--p${i})`,{place:i}));if(late(k))(when[first(k)]=when[first(k)]||[]).push(bankName(k))});
  note=Object.entries(when).map(([d,l])=>L.ch.sinceOf(l.join(', '),dayShort(+d))).join(' ');
 }else{
  all=byRate(cur,kind).filter(k=>yearOf(k,kind,cur)).map(k=>({k,v:row(k,P.side),won:0}));
  days.forEach((_,i)=>{const x=all.map(o=>o.v[i]).filter(y=>y!==null),top=P.side?Math.min(...x):Math.max(...x);if(x.length<3)return;n++;for(const o of all)if(o.v[i]===top)o.won++});
  all.sort((p,q)=>q.won-p.won);const l=all.filter(o=>late(o.k)).map(o=>first(o.k)),often=l.sort((x,y)=>l.filter(d=>d===y).length-l.filter(d=>d===x).length||x-y)[0];
  grey=all;
  if(l.length>all.length/2)note=L.ch.sinceMost(dayShort(often));
 }
 const some=(i,l)=>l.some(x=>x.v[i]!==null),until=l=>days.reduce((n,_,i)=>some(i,l)?i:n,-1),end=all?until(all):-1;
 if(end>=0)for(const l of lines)l.v.fill(null,end+1); // «Все»: рынок кончается в один день с банками, иначе у конца линии и в таблице разные числа
 if(note&&note!==L.ch.none)note+=' '+L.ch.idle; // история короткая и бывает вся из выходных: ровная линия не поломка
 const every=[...lines,...grey],ok=days.map((_,i)=>some(i,every)),own=all||lines.filter(l=>!l.mk);
 if(!ok.includes(true))return null;
 const last=[own,every].map(until).find(i=>i>=0);
 return scaled({t,cur,days,lines,grey,all,n,note,ok,last});
}
/** Линия с разрывами и отдельно точки: день, у которого соседей нет */
function strokes(v,{X,Y}){
 let line='',dots='';
 v.forEach((y,i)=>{
  if(y===null)return;
  const p=X(i).toFixed(2)+' '+Y(y).toFixed(2),a=i&&v[i-1]!==null,b=i<v.length-1&&v[i+1]!==null;
  if(a||b)line+=(a?'L':'M')+p;else dots+='M'+p+'h0';
 });
 return[line,dots];
}
/** Линия тянется по ширине, а подписи — обычный текст: он растёт вместе со шрифтом телефона */
function plot(){
 const g=drawn,{t,days,lines,grey,lo:a,hi:b,Y}=g,x0=days[0],dx=days[days.length-1]-x0;
 const raw=(b-a)/4,ten=10**Math.floor(Math.log10(raw)),step=[1,2,2.5,5,10].find(m=>m*ten>=raw)*ten,digits=[...Array(13).keys()].find(d=>Math.abs(step*10**d-Math.round(step*10**d))<1e-6)??12;
 const ticks=g.bars?LEVELS.filter(t=>t<b&&Y(t)>8):[...Array(12).keys()].map(i=>(Math.ceil(a/step)+i)*step).filter(t=>t<b&&Y(t)>8); // у самого верха надписи нет места: над полем списки
 const mark=t=>dayText(t,(g.bars?airSpan:span)===3?{day:undefined,year:'numeric'}:{});
 const draw=(v,cls,c)=>strokes(v,g).map((d,i)=>d?`<path class="ln ${cls}${i?' chd':''}"${c?` style="--p:${c}"`:''} d="${d}"/>`:'').join('');
 // Подписи у концов: каждая на своей высоте, а если тесно, ниже предыдущей (h — сколько строк --h она занимает)
 const tail=l=>t===3?l.v[g.last]:l.v.filter(x=>x!==null).pop()??null,all=t===3?bankGroups(g.last).l:[],num=t===3?column(all.map(x=>x.v),lines[0]?tail(lines[0]):0):null;
 const ends=t?[...lines.filter(l=>tail(l)!==null).map(l=>({v:tail(l),c:l.c,h:num?1.8:1,s:num?`<i class="gn"></i><b>${num(tail(l))}<br>${esc(l.end)}</b>`:esc(l.end)})),...all.map(x=>({v:x.v,c:x.c,h:1,s:`<i class="gn">${x.ks.length}</i>${num(x.v)}`}))].map(l=>({...l,y:Y(l.v)/100})).sort((p,q)=>p.y-q.y):[];
 const gap=(j,i)=>{let n=0;for(let m=j;m<i;m++)n+=(ends[m].h+ends[m+1].h)/2;return+n.toFixed(2)};
 const top=i=>`min(max(${ends.slice(0,i+1).map((l,j)=>`calc(var(--ph)*${l.y.toFixed(4)} + ${gap(j,i)}*var(--h))`).join()}),calc(var(--ph) - ${gap(i,ends.length-1)}*var(--h)))`;
 return`<div class="chg"><div class="plot" id="plot" role="slider" tabindex="0" data-k="plot" aria-label="${esc(g.bars?L.air.hist:L.chart)}" aria-valuemin="0" aria-valuemax="${days.length-1}">
<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${ticks.map(t=>`<path class="gl" d="M0 ${Y(t).toFixed(2)}H100"/>`).join('')}${t||g.bars?'':`<path class="ar" d="${strokes(lines[0].v,g)[0]}V100H0z"/>`}${grey.map(l=>draw(l.v,'cho')).join('')}${g.bars?barPaths(g):lines.map(l=>draw(l.v,l.mk?'chm':'',l.c)).join('')}<g id="hi"></g></svg>
${ticks.map(t=>`<span class="tk" style="top:${Y(t).toFixed(2)}%">${t.toLocaleString(L.loc,{minimumFractionDigits:digits,maximumFractionDigits:digits})}</span>`).join('')}<i class="vl"></i>${(num?[1,2,3]:g.bars?[]:lines).map(l=>`<i class="dt"${l.c?` style="--p:${l.c}"`:''}></i>`).join('')}</div>
${t?`<div class="chl${num?' gl3'+(ends.filter((l,i)=>i&&l.y-ends[i-1].y<.07).length>2?' fan':''):''}" id="chl" aria-hidden="true"><svg></svg>${ends.map((l,i)=>`<span data-y="${l.y}" style="--p:${l.c};top:${top(i)}">${l.s}</span>`).join('')}</div>`:''}
<div class="days" aria-hidden="true">${(dx%2&&dx<20?[0,1]:[0,.5,1]).map(k=>`<span>${esc(mark(Math.round(x0+dx*k)))}</span>`).join('')}</div></div>`; // у недели посередине нет дня
}
/** Сдвинутая подпись соединяется с концом своей линии чертой */
function leads(){
 const box=$('chl');if(!box)return;const r=box.getBoundingClientRect();
 box.querySelector('svg').innerHTML=[...box.querySelectorAll('span')].map(s=>{const q=s.getBoundingClientRect(),a=s.dataset.y*r.height,b=q.top+q.height/2-r.top;return Math.abs(a-b)<2&&!box.matches('.gl3')?'':`<path d="M1 ${a.toFixed(1)}L${s.firstElementChild?(s.firstElementChild.getBoundingClientRect().left-r.left).toFixed(1):10} ${b.toFixed(1)}" style="--p:${s.style.getPropertyValue('--p')}"/>`}).join('');
}
const leadsAgain=new ResizeObserver(leads);
const chRow=(l,v,pc,end='')=>`<i class="chk${l.mk?' chm':''}" style="--p:${l.c}"></i><span class="chn">${esc(l.name)}${l.small?`<small>${esc(l.small)}</small>`:''}</span><b${l.top?' class="top1"':''}>${v}</b>${pc===null&&!end?'':`<small>${pc||''}</small>`}${end}`;
/** Столбец чисел: знаков после запятой поровну, сколько у самого подробного курса, а у рынка не меньше трёх цифр */
function column(rates,fair=0){
 rates=rates.filter(x=>x>0);if([...rates,fair||1].some(x=>x<.01))return tab;
 const own=v=>{const a=v<100?2:0;return[a,a+1].find(d=>Math.abs(v*10**d-Math.round(v*10**d))<1e-6)??a+2};
 const d=Math.max(0,...rates.map(own),fair?2-Math.floor(Math.log10(fair)):0);
 return v=>v.toLocaleString(L.loc,{minimumFractionDigits:d,maximumFractionDigits:d});
}
/** Вкладка «Все»: банки дня i группами по курсу, лучшая первой. best — есть с чем сравнить; none — у кого курса в этот день нет */
function bankGroups(i){
 const m=new Map(),none=[];
 for(const o of drawn.all)if(o.v[i]===null)none.push(o.k);else m.set(o.v[i],[...m.get(o.v[i])||[],o.k]);
 const name=(p,q)=>bankName(p).localeCompare(bankName(q),L.loc),l=[...m].sort((p,q)=>P.side?p[0]-q[0]:q[0]-p[0]).map(([v,ks],n)=>({v,ks:ks.sort(name),best:!n&&m.size>1}));
 for(const x of l)x.c=x.best?'var(--good)':x.ks.includes(P.hl)?'var(--acc)':'var(--mute)';
 return{l,none:none.sort(name)};
}
/** Линии дня i: рынок, зелёным лучший банк (нажатый, если он среди лучших) и цветом темы нажатый */
function pickLines(i){
 const g=drawn,top=bankGroups(i).l.find(x=>x.best),win=top&&(top.ks.includes(P.hl)?P.hl:g.all.find(o=>top.ks.includes(o.k)).k),on=(k,c)=>{const o=g.all.find(x=>x.k===k);return o?[{k,v:o.v,c,name:bankName(k)}]:[]};
 g.lines=[...g.lines.filter(l=>l.mk),...on(win,'var(--good)'),...P.hl===win?[]:on(P.hl,'var(--acc)')];
}
/** Под рынком: курс, сколько банков его дают, и сами банки кнопками. Нажатый выделяется на поле, второе нажатие снимает */
function groupRows(i,num,off){
 const {l,none}=bankGroups(i),sign=tag(add.e.currency)||add.e.currency,chips=ks=>`<div class="gbs">${ks.map(k=>`<button type="button" data-chl="${esc(k)}" data-k="chl-${esc(k)}" aria-pressed="${k===P.hl}">${esc(bankName(k))}</button>`).join('')}</div>`;
 const row=(c,cls,head,ks)=>`<div class="gr${cls}" role="group" style="--p:${c}"><div class="grh">${head}</div>${chips(ks)}</div>`;
 return l.map(x=>row(x.c,x.best?' best':'',`<i class="gn">${x.ks.length}</i><b>${num(x.v)}\u00a0${esc(sign)}</b><small>${esc(x.best?L.ch.best:x.ks.length+' '+L.ch.n[{one:0,few:1}[new Intl.PluralRules(L.loc).select(x.ks.length)]??2])}</small>${off?`<small class="gof">${off(x.v)}</small>`:''}`,x.ks)).join('')
  +(none.length?row('var(--mute)',' none',`<small>${esc(L.ch.no)}</small>`,none):'');
}
/** Курсы выбранного дня. В сравнении лучший первым */
function dayRows(i){
 const {t,days,lines,cur,all}=drawn,home=add.e.currency,m=lines.find(l=>l.mk),fair=m&&m.v[i],own=lines.filter(l=>l!==m).map(l=>({...l,x:l.v[i]}));
 if(t===2){
  own.sort((p,q)=>(q.x!==null)-(p.x!==null)||(P.side?p.x-q.x:q.x-p.x));
  const x=own.filter(l=>l.x!==null);if(x.length&&x[0].x!==x[x.length-1].x)for(const l of x)l.top=l.x===x[0].x;
 }
 const num=column((all||own.map(l=>({v:{[i]:l.x}}))).map(l=>l.v[i]),fair),off=x=>(x/fair-1).toLocaleString(L.loc,{style:'percent',minimumFractionDigits:1,maximumFractionDigits:1,signDisplay:'exceptZero'});
 const name=l=>t===2?{...l,small:l.end===l.name?'':l.end}:l,on=t===2&&moreBanks().length?places().filter(Boolean).length:-1;
 return`<div class="chh"><b id="pday">${esc(dayShort(days[i]))}</b><span>${esc(tag(home)||home)}</span>${m?`<span>${esc(L.ch.vs)}</span>`:''}</div>`
  +(m?`<div class="chr">${chRow(m,fair===null?'–':num(fair),'')}</div>`:'')
  +(all?groupRows(i,num,fair?off:null):own.map(l=>`<div class="chr">${chRow(name(l),l.x===null?'–':num(l.x),m?l.x!==null&&fair?off(l.x):'':null,t===2?`<button type="button" class="chx" data-cdrop="${l.place}" data-k="cdrop${l.place}" aria-label="${esc(L.ch.drop(l.name))}">${ICON.x}</button>`:'')}</div>`).join(''))
  +(on<0?'':on<3?`<button type="button" class="wide fill cha" id="cadd" data-k="cadd">+ ${esc(L.ch.bank)} <small>${on}\u00a0/\u00a03</small></button>`:`<p class="note cha" id="cfull">${esc(L.ch.full)}</p>`);
}
/** Выбранный день: черта, точки на линиях и числа; без выбора — последний */
function plotAt(){
 const g=drawn,el=$('plot');if(!g||!el)return;
 const i=at<0?g.last:Math.min(at,g.days.length-1),x=g.X(i)+'%';
 if(g.all){pickLines(i);$('hi').innerHTML=g.lines.filter(l=>!l.mk).reverse().flatMap(l=>strokes(l.v,g).map((d,n)=>d?`<path class="ln${n?' chd':''}" style="--p:${l.c}" d="${d}"/>`:'')).join('');$('chl').classList.toggle('old',i!==g.last)} // подписи у концов про последний день
 el.querySelector('.vl').style.left=x;el.classList.toggle('sel',at>=0);
 el.querySelectorAll('.dt').forEach((d,j)=>{const l=g.lines[j],y=l?l.v[i]:null;d.hidden=y===null;if(y!==null){Object.assign(d.style,{left:x,top:g.Y(y)+'%'});if(g.all)d.style.setProperty('--p',l.c)}});
 if(g.t)put($('chday'),dayRows(i));
 else if(g.bars){const x=g.lines[0].v[i];$('pval').innerHTML=airDot(x)+esc(x+', '+lower(L.air.lv[levelOf(x)]));$('pday').textContent=dayShort(g.days[i])}
 else{const [a,b]=lookPair();$('pval').textContent=`1 ${a} = ${fmt(g.lines[0].v[i])}\u00a0${symOf(b)}`;$('pday').textContent=dayShort(g.days[i])}
 el.setAttribute('aria-valuenow',i);
 el.setAttribute('aria-valuetext',$('pday').textContent+': '+(g.t?g.lines.map(l=>l.name+' '+(l.v[i]===null?'–':tab(+l.v[i].toPrecision(4)))).join(', '):$('pval').textContent));
}
/** Ближайший к месту i день, в котором на поле что-то есть; to — куда искать, 0 в обе стороны */
function snap(i,to=0){
 const g=drawn,n=g.days.length,ok=j=>j>=0&&j<n&&(!g.ok||g.ok[j]);
 for(let d=0;d<n;d++)for(const j of to?[i+d*to]:[i-d,i+d])if(ok(j))return j;
 return-1;
}
function plotTo(e){
 const g=drawn,b=$('plot').getBoundingClientRect();
 if(g.bars){at=snap(Math.max(0,Math.min(g.days.length-1,Math.floor((e.clientX-b.left)/b.width*g.days.length))));return plotAt()}
 const n=g.days[0]+(e.clientX-b.left)/b.width*(g.days[g.days.length-1]-g.days[0]);
 at=snap(g.days.reduce((m,x,i)=>Math.abs(x-n)<Math.abs(g.days[m]-n)?i:m,0));plotAt();
}
let pull1=null,was1=-1; // палец, который ведёт по графику; день до касания
$('screens').addEventListener('pointerdown',e=>{const el=e.target.closest('#plot');if(!el)return;pull1=e.pointerId;was1=at;el.setPointerCapture(e.pointerId);plotTo(e)});
$('screens').addEventListener('pointermove',e=>{if(pull1===e.pointerId&&$('plot'))plotTo(e)});
$('screens').addEventListener('pointerup',e=>{if(pull1===e.pointerId)pull1=null});
$('screens').addEventListener('pointercancel',e=>{if(pull1===e.pointerId){pull1=null;at=was1;plotAt()}}); // палец прокручивал экран, а не выбирал день
$('screens').addEventListener('keydown',e=>{
 if(e.target.id!=='plot'||!['ArrowLeft','ArrowRight'].includes(e.key))return;
 e.preventDefault();const to=e.key==='ArrowLeft'?-1:1,i=snap((at<0?drawn.last:at)+to,to);if(i>=0)at=i;plotAt();
});
/** Банки, которых ещё нет в сравнении */
const moreBanks=()=>{const [c,k]=chartOf(),on=places();return byRate(c,k).filter(x=>!on.includes(x)&&yearOf(x,k,c))};
function chooseBank(){
 const [c,k]=chartOf(),l=moreBanks().map(x=>{const r=bankAt(x).rates[k];return[x,r&&has(r,c)?r[c][P.side]:0]}),num=column(l.map(x=>x[1]));
 settle();
 dialog(`<h2>${esc(L.ch.pick)}</h2><div class="card">${l.map(([x,r],i)=>`<button type="button" class="item" data-cadd="${esc(x)}"${i?'':' autofocus'}>${text(bankName(x),bankShort(x)===bankName(x)?'':bankShort(x))}<b>${r?num(r):'–'}</b></button>`).join('')}</div>`);
}
$('dlg').addEventListener('click',e=>{
 const b=e.target.closest('[data-cadd]');if(!b)return;
 const p=places(),i=p.indexOf(null);settle();$('dlg').close();if(i<0)return;
 p[i]=b.dataset.cadd;P.cmp=p;keepP();fill('chart');if(!$('cadd'))$('plot').focus({preventScroll:true});
});
const lineTabs=(cls,key,names,on)=>`<div class="${cls}" role="group">${names.map((n,i)=>`<button type="button" data-${key}="${i}" data-k="${key}${i}" aria-pressed="${i===on}"><span>${esc(n)}</span></button>`).join('')}</div>`;
const chSelect=(id,name,list,on)=>`<select id="${id}" data-k="${id}" aria-label="${esc(name)}">${list.map(([v,s])=>`<option value="${esc(v)}"${v===on?' selected':''}>${esc(s)}</option>`).join('')}</select>`;
/** Ряд выбора над полем: у рынка две валюты, у банков банк или сторона, валюта и вид */
function chartPick(t){
 if(!t)return look.map((c,i)=>picker('look',i,L.nth(i+1),c,chartList())).join('');
 const what=chSelect('cwhat',L.ch.what,chartHas().map(([c,k])=>[c+' '+k,`${c}, ${kindName(k).toLowerCase()}`]),chartOf().join(' '));
 return t===1?chSelect('cone',L.bn.bank,chartBanks().map(k=>[k,bankName(k)]),chartOne())+what
  :what+chSelect('cside',L.ch.side,[L.bn.give,L.bn.get].map((f,i)=>[''+i,`${f('').trim()}, ${COLS[i]}`]),''+P.side);
}
/** Под полем: у рынка изменение за период, у банков числа дня и кто чаще был лучшим */
function chartFoot(){
 const {t,days,lines,all,n,note}=drawn;
 if(!t){
  const v=lines[0].v,lo=v.indexOf(Math.min(...v)),hi=v.indexOf(Math.max(...v)),s=symOf(lookPair()[1]),d=v[hi]>=1000?0:v[hi]>=1?2:4,num=x=>(x<.01?fmt(x):x.toLocaleString(L.loc,{minimumFractionDigits:d,maximumFractionDigits:d}))+'\u00a0'+s;
  return`<div class="ex">${[[L.over[span],percent(v[v.length-1]/v[0]-1,1,'exceptZero'),''],[L.high,num(v[hi]),hi],[L.low,num(v[lo]),lo]].map(([a,x,i])=>`<div class="chr"><span class="chn">${esc(a)}${i===''?'':`<small>${esc(dayText(days[i]))}</small>`}</span><b>${esc(x)}</b></div>`).join('')}</div>
<p class="note">${esc(L.chartTip)}</p><p class="note">${esc(L.chartSrc)}</p>`;
 }
 // Кто чаще был лучшим: одна строка, и только когда есть за неделю. В первые дни счёт ничего не говорит
 const first=t===3&&n>6?all.filter(o=>o.won&&o.won===all[0].won):[],say=note?`<p class="note chi">${esc(note)}</p>`:'';
 return`<div class="chw${t===2?' c5':''}" id="chday"></div>${say}`
  +(first.length&&first.length<4?`<p class="note chi" id="often">${esc(L.ch.wins(first.map(o=>bankName(o.k)).join(', '),first[0].won,n))}</p>`:'')
  +`<p class="note">${esc((t===3?L.ch.tip+' ':'')+L.chartTip)}</p><p class="note">${esc(L.ch.src)}</p>`;
}
/** Нажатия на экране графика; false — кнопка не отсюда */
function chartTap(b,d){
 if(d.ctab){if(!chartTab()||d.ctab==='0')at=-1;P.tab=+d.ctab;keepP();loadChart()}
 else if(d.span){span=+d.span;at=-1;fill('chart')}
 else if(b.id==='again')once(()=>{hist=null;return loadChart()});
 else if(b.id==='cadd')chooseBank();
 else if(d.cdrop){const p=places();settle();p[d.cdrop]=null;P.cmp=p;keepP();fill('chart');if($('cadd'))$('cadd').focus({preventScroll:true})}
 else if(d.chl){P.hl=P.hl===d.chl?'':d.chl;keepP();fill('chart')}
 else return false;
 return true;
}
/** Списки над полем */
function chartSet(id,v){
 if(id==='cone')P.one=v;
 else if(id==='cwhat')[P.cur,P.kind]=v.split(' ');
 else P.side=+v;
 keepP();loadChart();
}
/** Плитка меню: a — атрибуты кнопки, t — полное имя, nick — короткое для узкой плитки */
const feat=(a,t,ic,nick='',now='')=>`<button type="button" class="fe" ${a}${nick?` aria-label="${esc(now?t+', '+now:t)}"`:''}>${text(nick||t,now,ic)}</button>`;
const featGo=(to,...x)=>feat(`data-go="${to}" data-k="go-${to}"`,...x);
// Первая строка: где менять сейчас, вторая: как было раньше, третья: чем дополнить приложение, под ней кнопками уже добавленное. Банков среди первых нет: после включения они стояли бы дважды (просьба пользователя, 28.12.2026)
const feats=()=>[
 [featGo('hand',L.hand,'hand',L.nick.hand),featGo('own',L.own,'own',L.nick.own,manual?L.ownOn:'')],
 [featGo('booths',L.booths,'log',L.nick.booths),featGo('chart',L.chart,'chart')],
 [...(N?[featGo('widget',L.addRow,'widget')]:[]),featGo('addons',L.ad.title,'addon')]
].map((r,i)=>`<div class="fr${i>1?' low':''}">${r.join('')}</div>`).join('')
 +PIG.tile()+[add,air].filter(Boolean).map(({e,d})=>`<div class="fr low my"><button type="button" class="fe" data-go="${e.kind?'air':'banks'}" data-k="my-${e.id}">${text(inLang(e.title),'',e.kind?'air':'bank')}${e.kind?`<span class="aq">${airDot(d.aqi)}${d.aqi}</span>`:''}${ICON.go}</button></div>`).join('');
const SCREENS={
 // Открывает шестерёнка: сверху возможности плитками, под ними настройки одним списком
 settings:{title:()=>L.menu,html:()=>
  (updAuto&&hasUpdate()?`<button type="button" class="item upd" id="updOffer" data-k="updOffer">${text(L.update,L.available(U.v),'down')}${ICON.go}</button>`:'')
  +`<h3>${esc(L.feats)}</h3>${feats()}`
  +group(L.gLook,go('theme',L.theme,themeName(theme),'theme','<span class="sw"></span>'),
   `<button type="button" class="item" id="modeRow" data-k="modeRow">${text(L.mode,L.modes[mode],'mode')}${ICON.go}</button>`,
   ...(N?[go('icon',L.icon,iconName(N.icon()),'icon',face(N.icon(),'tiny'))]:[]),
   `<button type="button" class="item" id="langRow" data-k="langRow">${text(L.lang,picked?L.name:L.modes[0],'lang')}${ICON.go}</button>`)
  +group(L.gCur,go('currencies',L.curs,shown().slice(0,8).join(', ')+(shown().length>8?'…':''),'cur'))
  +group(L.gRates,toggle('tgAuto',auto,L.auto,off?L.net.wait:manual?L.paused:L.autoHint,'sync'))
  +PIG.menu()
  +group(L.gData,toggle('tgOff',off,L.net.t,L.net.hint,'nonet'),
   `<button type="button" class="item" id="fileRow" data-k="fileRow">${text(L.file.t,L.file.hint,'file')}${ICON.go}</button>`,
   `<button type="button" class="item" id="wipeRow" data-k="wipeRow">${text(L.wipe.t,L.wipe.hint,'wipe')}${ICON.go}</button>`)
  +group(L.gAbout,go('news',L.news,'','news'),go('legal',L.licenses,'','legal'),go('privacy',L.privacy,'','privacy'))
  +(W?'':group(L.gUpd,toggle('tgUpd',updAuto,L.updAuto,off?L.net.wait:L.updAutoHint,'day'),`<button type="button" class="item" id="updNow" data-k="updNow">${text(L.updNow,updLine(),'down')}</button>`))
  +`<div class="card" style="margin-top:20px"><button type="button" class="item" id="againRow" data-k="againRow">${text(L.su.again,'','again')}${ICON.go}</button>${N||W?`<button type="button" class="item" id="shareRow" data-k="shareRow">${text(L.share,'','share')}${ICON.go}</button>`:''}</div>
<button type="button" class="wide" id="repRow" data-go="report" data-k="go-report">${esc(L.rep.t)}</button>`},

 // Кнопка в самом низу меню, отдельный экран и письмо целиком перед глазами: выбор пользователя, 28.12.2026
 report:{title:()=>L.rep.t,
  html:()=>`<h3>${esc(L.rep.what)}</h3><textarea class="tx" id="repText" data-k="repText" maxlength="${REPLONG}" aria-label="${esc(L.rep.what)}">${esc(rept.x)}</textarea>
<div class="card">${toggle('repMore',rept.more,L.rep.more[N?0:1],L.rep.moreHint)}</div>
<h3>${esc(L.rep.see)}</h3><p id="repSee"></p><p class="note">${esc(L.rep.note)}</p><p class="note" id="repLong" hidden>${esc(L.rep.long)}</p>${N?'':`<p class="note">${esc(L.rep.no)} <b class="mailbox">${MAIL.replace('@','<wbr>@')}</b></p>`}`,
  foot:()=>`<button type="button" class="wide" id="repCopy" data-k="repCopy"></button><button type="button" class="wide fill" id="repSend" data-k="repSend">${esc(L.rep.send)}</button>`,
  after(){repDraw()}},

 theme:{title:()=>L.theme,
  open(){draft={...theme};stop=0},
  html:()=>`<div class="pvw"><p class="pvl">${svg('eye')}<b>${esc(L.preview)}</b><small>${esc(L.previewHint)}</small></p><div class="pv" id="pv" aria-hidden="true"><div class="ph">bangarang exchange</div><div class="pb"><div class="pr">USD <i>100</i></div><div class="pw">1 $ = ${fmt(R.AMD/R.USD)} ֏</div></div></div></div>
<h3>${L.solid}</h3><div class="tiles">${SOLID.map((c,i)=>`<button type="button" data-solid="${i}" data-k="s${i}" aria-pressed="${!draft.c2&&draft.c1===c}"><i style="--x:${c};--y:${c}"></i>${esc(L.colors[i])}</button>`).join('')}</div>
<h3>${L.gradients}</h3><div class="tiles">${GRAD.map((g,i)=>`<button type="button" data-grad="${i}" data-k="g${i}" aria-pressed="${draft.c1===g[0]&&draft.c2===g[1]}"><i style="--x:${g[0]};--y:${g[1]}"></i>${esc(L.grads[i])}</button>`).join('')}</div>
<h3>${L.custom}</h3>${segment('kind',L.kinds,draft.c2?1:0)}${draft.c2?segment('dir',L.dirs,draft.dir==='down'?1:0)+segment('stop',L.stops,stop):''}
<div class="sl">${['h','s','l'].map((k,i)=>`<label><span>${esc(L.hsl[i])}</span><input type="range" id="sl-${k}" data-k="sl-${k}" min="0" max="${[359,100,100][i]}"></label>`).join('')}</div>`,
  after(){other=null;['h','s','l'].forEach((k,i)=>$('sl-'+k).value=knobs()[i]);tracks()},
  foot:()=>`<button type="button" class="wide" data-back>${L.cancel}</button><button type="button" class="wide fill" id="applyTheme">${L.apply}</button>`},

 icon:{title:()=>L.icon,
  open(){icon=N?N.icon():0},
  html:()=>`<div class="pvw"><p class="pvl">${svg('eye')}<b>${esc(L.preview)}</b><small>${esc(L.previewHint)}</small></p><div class="ps" aria-hidden="true"><span>${face(icon,'ro')}bangarang exchange</span><span>${face(icon)}bangarang exchange</span></div></div>
<p class="note">${esc(L.iconHint)}</p>
${[[L.special,0,4],[L.gradients,4,13],[L.solid,13,22]].map(([t,a,b])=>`<h3>${esc(t)}</h3><div class="tiles fcs">${ICONS.slice(a,b).map((_,j)=>`<button type="button" data-face="${a+j}" data-k="f${a+j}" aria-pressed="${icon===a+j}">${face(a+j)}${esc(iconName(a+j))}</button>`).join('')}</div>`).join('')}`,
  foot:()=>`<button type="button" class="wide" data-back>${L.cancel}</button><button type="button" class="wide fill" id="applyIcon">${L.apply}</button>`},

 currencies:{title:()=>L.curs,html:()=>`<h3>${L.chosen}</h3><div id="items">${shown().map(c=>`<div class="it" data-c="${c}"><button type="button" class="grip" data-k="grip-${c}" aria-label="${esc(L.move+': '+nameOf(c))}">${ICON.grip}</button><span class="n"><b>${c} <span>${esc(tag(c))}</span></b><small>${esc(nameOf(c))}</small></span><button type="button" class="rm" aria-label="${esc(L.remove+': '+nameOf(c))}"${shown().length<3?' disabled':''}>${ICON.x}</button></div>`).join('')}</div><p class="note">${L.dragHint}</p>
<h3>${L.add}</h3><input class="find" id="find" type="search" autocomplete="off" spellcheck="false" placeholder="${esc(L.search)}" aria-label="${esc(L.search)}"><div id="found"></div>`,
  after(){found()}},

 own:{title:()=>L.own,html:()=>`<p class="note">${L.ownNote}</p><div class="ed">${shown().slice(1).map((c,i,a,b=shown()[0],up=ownUp(c))=>`<label><span>1 ${up?c:b} =</span><input data-own="${c}" data-k="own-${c}" inputmode="decimal" autocomplete="off" value="${ownText(c)}"><b>${up?b:c}</b></label>`).join('')}</div>
<button type="button" class="wide" id="reset" style="margin-top:18px"${manual?'':' hidden'}>${L.reset}</button>`},

 hand:{title:()=>L.hand,
  open(){
   // Местная валюта: какая была в прошлый раз, иначе драм, лари, лира или дирхам из списка. Строка: то, что вписано на главном экране
   const d=ls.get('fx-board')||{},m=market(),c=shown().filter(x=>m[x]>0),b=[d.b,'AMD','GEL','TRY','AED'].find(x=>c.includes(x))||c[0]||'AMD',rest=c.filter(x=>x!==b),a=[act,d.a].find(x=>rest.includes(x))||rest[0],n=Math.abs(amt);
   hand={a,b,v:act===a&&amt>0?{[a]:+amt.toFixed(n>=1000?0:n>=1?2:4)||amt}:{}};
  },
  html:()=>{
   const {b}=hand,cs=abroad();if(!cs.includes(hand.a))hand.a=cs[0];
   return`<dl class="says">${['buyIs','sellIs'].map((k,i)=>`<div><dt>${colName(i)}</dt><dd id="${k}"></dd></div>`).join('')}</dl>
<div class="bd"><div class="tt"><b><span id="boardDay"></span><small>${esc(L.fillIn)}</small></b></div>
<div class="hd"><label>${esc(L.pricesIn)}${picker('side','b',L.pricesIn,b,[...new Set([...shown(),b])].filter(c=>market()[c]>0),()=>'')}</label>${[0,1].map(i=>`<b>${colName(i).replace('/','/<wbr>')}<small>${esc(L.cols[i])}</small></b>`).join('')}</div>
${cs.map((c,n)=>`<div class="bdl" data-line="${c}"><button type="button" data-row="${c}" data-k="row-${c}"><b><i aria-hidden="true">${flag(c)}</i>${c}</b><small id="mid-${c}"></small></button>${['b','s'].map((k,i)=>`<label>${handField(k+c,`${c}, ${COLS[i]}, ${L.cols[i]}`,i&&n===cs.length-1?'done':'next')}<small id="gap-${k+c}"></small></label>`).join('')}</div>`).join('')}
<button type="button" class="more" data-go="currencies" data-k="moreCur">${esc(L.editCur)}</button></div>
<div class="hf"><div><span>${esc(L.howMuch)}</span>${handField('v',L.howMuch,'done')}<b id="sumOf"></b></div></div>
<div class="res" id="handRes" aria-live="polite"></div>
<input id="boothNote" data-k="boothNote" maxlength="60" autocomplete="off" enterkeyhint="done" placeholder="${esc(L.where)}" aria-label="${esc(L.where)}" value="${esc(where)}">
<button type="button" class="wide fill" id="boothAdd"></button>
<div class="card" id="toLog">${go('booths',L.booths,' ','log')}</div>
<button type="button" class="wide" id="useHand"></button><p class="note" id="handOn">${esc(L.using)}</p><button type="button" class="wide" id="handBack">${esc(L.reset)}</button>`},
  after(){handDraw()}},
 booths:{title:()=>L.booths,
  open(){if(!hand)SCREENS.hand.open()},
  html:()=>`<div id="boothsHead"><div class="pp" id="logCur" role="group" aria-label="${esc(L.booths)}"></div><button type="button" id="boothsClear" data-k="boothsClear">${esc(L.boothsClear)}</button></div><div id="booths" aria-live="polite"></div>`,
  after(){boothsDraw()}},

 chart:{title:()=>L.chart,
  open(){
   const c=shown(),all=chartList(),s=ls.get('fx-look');
   look=Array.isArray(s)&&s.length===2&&s[0]!==s[1]&&s.every(x=>all.includes(x))?s:[act,c.find(x=>x!==act)];
   hist=null;at=-1;
  },
  html:()=>{
   // Пришли свежие данные: выбран прежний день, а не прежнее место в ряду
   const t=chartTab(),on=at>=0&&drawn?drawn.days[at]:null;drawn=t?bankDays():marketDays();if(on!==null)at=drawn?drawn.days.findIndex(d=>d>=on):-1;
   const err=t?year?L.ch.none:yearErr&&(shut()?L.net.none:L.histFail):hist&&hist.err,again=t?!year:err&&hist.again;
   const old=off&&drawn&&[t?year:null,hist].some(x=>x&&Date.now()-past(x.f||0)>6*HOUR); // с «Без интернета» сохранённый график сам не обновится
   return`${add&&add.e.history?lineTabs('cht','ctab',L.ch.tabs,t):''}<div class="chs">${chartPick(t)}</div>
${t?'':'<p class="pv0"><b id="pval">\u00a0</b><small id="pday"></small></p>'}${drawn?plot():`<div class="cho1"><p class="note wait">${esc(err||L.wait)}</p>${err&&again?`<button type="button" class="wide" id="again">${esc(shut()?L.net.load:L.retry)}</button>`:''}</div>`}
${lineTabs('chp','span',L.spans,span)}${old?`<button type="button" class="wide" id="again" data-k="again">${esc(L.net.load)}</button>`:''}${drawn?chartFoot():''}`},
  after(){plotAt();leadsAgain.disconnect();for(const s of document.querySelectorAll('#chl span'))leadsAgain.observe(s)}},

 addons:{title:()=>L.ad.title,
  open(){loadMenu()},
  html:()=>{
   const own=[add,air].filter(Boolean).map(x=>x.e),mine=e=>own.some(x=>x.id===e.id),l=[...own.filter(e=>!(menu||[]).some(x=>x.id===e.id)),...(menu||[])];
   return`${l.map(e=>mine(e)?`<div class="card plug"><div class="item">${text(inLang(e.title),e.about?inLang(e.about):'','addon')}</div><div class="duo2"><button type="button" class="wide" data-unplug="${e.id}">${esc(L.ad.drop)}</button><button type="button" class="wide fill" data-go="${e.kind?'air':'banks'}" data-k="plug-${e.id}">${esc(L.ad.open)}</button></div></div>`:plugCard(e,L.ad.add)).join('')}
${menuNote()}
<p class="note">${esc(L.ad.why)}</p><p class="note">${esc(L.ad.from)}</p>`}},
 air:{title:()=>inLang(air.e.title),can:()=>!!air,open(){if(airStale())loadAir();loadDays()},html:airHtml},
 airdays:{title:()=>L.air.hist,can:()=>!!air&&!!air.e.history,open(){at=-1;airRows=30;loadDays()},html:airDaysHtml,after(){plotAt()}},
 banks:{title:()=>inLang(add.e.title),can:()=>!!add,
  side:()=>add.e.history?`<button type="button" id="toChart" data-k="toChart" aria-label="${esc(L.chart)}">${svg('chart')}<span>${esc(L.ch.go)}</span></button>`:'',
  // Открыли с главного экрана с другой валютой: показываем её же, иначе то, на чём остановились
  open(){
   sums={};if(P.a===act)return;
   const home=add.e.currency,out=act===home,c=out?shown().find(x=>x!==home&&tops(x,1,P.kind).length):act;
   P.a=act;if(c&&offers(c,0,P.kind).length){P.cur=c;P.side=+out}keepP();
  },
  html:()=>{aim();return`<div class="sumr"><div class="fld">${sumField('bSum',L.howMuch)}${curPick('b',cursOf(P.kind),P.cur)}</div>${kindPick('b',kindsOf(),P.kind)}</div><div id="bankRows"></div>`},
  after(){banksDraw()}},
 bank:{title:()=>inLang(bankAt(one.k).name),can:()=>!!add,gone:()=>!oneOk(), // банк мог пропасть из данных, пока поверх был график
  open(){if(!oneOk()){aim();const o=offers(P.cur,P.side,P.kind)[0];one={k:o.k,kind:P.kind,cur:P.cur,side:0,v:sumOf(P.cur)}}},
  html:()=>{
   oneAim();const b=bankAt(one.k),{kind,cur,side}=one,home=add.e.currency,sign=c=>c===cur?curPick('o',cursOf(kind,b),cur):`<b>${c} ${esc(tag(c))}</b>`,on=chosen()&&P.on.k===one.k&&P.on.kind===kind;
   return`<div class="card swp"><label class="on"><span>${esc(L.bn.iGive)}</span>${sumField('oGive',L.bn.iGive)}${sign(side?home:cur)}</label><button type="button" id="oSwap" data-k="oSwap" aria-label="${esc(L.bn.swap)}">${svg('swap')}</button><div><span>${esc(L.bn.iGet)}</span><output id="oGet" for="oGive"></output>${sign(side?cur:home)}</div></div>
<div class="res"><div id="oRes" aria-live="polite"></div>${kindPick('o',kindsOf(b),kind)}</div>
${on?`<p class="note now">${esc(L.bn.on)}</p>`:`<button type="button" class="wide fill" id="oUse" data-k="oUse">${esc(L.bn.use)}</button>`}
<div class="duo2"><button type="button" class="wide" id="oHist" data-k="oHist">${esc(L.bn.hist)}</button>${b.url?`<a class="wide site" href="${esc(b.url)}">${esc(L.bn.site)}<small>${esc(new URL(b.url).hostname.replace(/^www\./,''))}</small></a>`:''}</div>
${askNote(b.t,aged(b))}<p class="note">${esc(L.bn.wid)}</p>`},
  after(){oneDraw()}},

 widget:{title:()=>L.widget,html:()=>`<h3>${L.addW}</h3>
${wTiles()}
<p class="note">${esc(L.pinHint)}</p>
<h3>${esc(L.pairT)}</h3><div class="duo">${duo().map((w,i)=>`<select data-i="${i}" data-k="wl${i}" aria-label="${L.nth(i+1)}">${shown().map(c=>`<option value="${c}"${c===w?' selected':''}>${c} — ${esc(nameOf(c))}</option>`).join('')}</select>`).join('')}</div>
<h3>${esc(L.bigT)}</h3><div class="card">${go('currencies',shown().slice(0,5).join(', '),L.bigHint)}</div>
<div class="card" style="margin-top:16px">${toggle('tgAnim',anim,L.anim,L.animHint)}</div>`},

 news:{title:()=>L.news,html:()=>`<div class="prose">${log.map(e=>`<h3>${e.v} <small>${day(e.date+'T00:00')}</small></h3>${bullets(e.body)}`).join('')}</div>`},
 legal:{title:()=>L.licenses,html:()=>`<div class="card" style="margin-top:14px">${L.legal.map(([t,d,u])=>link(u,t,d)).join('')}${go('apache',L.apache)}</div>`},
 apache:{title:()=>L.apache,html:()=>'<pre id="apache" style="white-space:pre-wrap;font-size:12px"></pre>',
  async after(){const t=await Promise.all(['other-licenses.txt','exp4j-LICENSE.txt'].map(async f=>(await fetch(f)).text()));if($('apache'))$('apache').textContent=t.join('')}},
 privacy:{title:()=>L.privacy,html:()=>`<div class="prose">${L.priv.map(p=>`<p>${esc(p)}</p>`).join('')}</div>`}
};

// Образцы виджетов с настоящими курсами, в том же порядке, что RatesWidget.TYPES
const wTiles=()=>`<div class="ws">${widgets().map(([cls,inner],i)=>{const tag=N&&N.canPin()?'button type="button"':'div';return`<${tag} class="wk ${cls}" data-pin="${i}" data-k="pin${i}"><span class="wg" aria-hidden="true">${inner}<i class="cat mini"></i>${tag==='div'?'':'<i class="add">+</i>'}</span><span class="wt"><b>${esc(L.wKinds[i][0])}</b><small>${esc(L.wKinds[i][1])}</small></span></${tag.split(' ')[0]}>`}).join('')}</div>`;
function widgets(){
 const sh=v=>v.toLocaleString(L.loc,v<100?{maximumSignificantDigits:3}:{maximumFractionDigits:0});
 const cell=(a,b,c='')=>`<span class="${c}"><small>${esc(a)}</small><b>${esc(b)}</b></span>`;
 const one=(a,b)=>{let u=1;while(R[b]/R[a]*u<.1&&u<1e6)u*=10;return[`${u.toLocaleString(L.loc)} ${symOf(a)} =`,`${sh(R[b]/R[a]*u)} ${symOf(b)}`]};
 const row=(u,least)=>{const c=shown().slice(0,4);while(c.some(x=>R[x]/R[c[0]]*u<least)&&u<1e6)u*=10;return c.map(x=>[x,sh(R[x]/R[c[0]]*u)])};
 const [a,b]=duo();
 return[['',cell(...one(a,b))+cell(...one(b,a))],['',row(1,.1).map((x,i)=>cell(...x,i?'':'on')).join('')],
  ['col','<span class="rows">'+row(100,1).map(x=>cell(...x)).join('')+'</span>'],['one',cell(...one(a,b))]];
}

const stack=[];
function fill(n){
 const s=SCREENS[n],el=$('s-'+n),k=el.contains(document.activeElement)&&document.activeElement.dataset.k,top=el.scrollTop;
 el.querySelector('h2').textContent=s.title();
 el.querySelector('.bk').setAttribute('aria-label',L.back);
 if(s.side)el.querySelector('.bs').innerHTML=s.side();
 el.querySelector('.body').innerHTML=s.html();
 if(s.foot)el.querySelector('.foot .wrap').innerHTML=s.foot();
 el.style.setProperty('--bar',el.firstChild.offsetHeight+'px'); // под крупным шрифтом заголовок занимает две строки
 if(s.after)s.after();
 el.scrollTop=top;
 if(k){const f=el.querySelector(`[data-k="${k}"]`);if(f)f.focus({preventScroll:true})}
}
// Второе из двух быстрых касаний не должно попасть в то, что только что открылось под пальцем
let opened=-1e9;
const settle=()=>{opened=performance.now()};
document.addEventListener('click',e=>{if(e.isTrusted&&e.detail&&performance.now()-opened<350){e.stopPropagation();e.preventDefault()}},true);
function open(n){
 if(stack[stack.length-1]===n||SCREENS[n].can&&!SCREENS[n].can())return;
 // Экран уже лежит ниже (история → табло → история): переносим его наверх, «Назад» вернёт туда, откуда нажали
 if(stack.includes(n)){$('s-'+n).remove();stack.splice(stack.indexOf(n),1);stack.forEach((x,i)=>{$('s-'+x).style.zIndex=10+i})}
 settle();if(rawSum)foldSum();
 if(n!=='settings'&&n!=='report')lastSeen=n;
 const s=SCREENS[n],el=document.createElement('section');
 el.className='screen';el.id='s-'+n;el.style.zIndex=10+stack.length;
 el.innerHTML=`<div class="bar"><div class="wrap"><button type="button" class="bk" data-back>${ICON.back}</button><h2></h2>${s.side?'<span class="bs"></span>':''}</div></div><div class="wrap body"></div>${s.foot?'<div class="foot"><div class="wrap"></div></div>':''}`;
 el.from=document.activeElement;
 if(s.open)s.open();if(s.translate===false)el.translate=false;
 $('screens').append(el);stack.push(n);
 fill(n);layers();el.querySelector('.bk').focus({preventScroll:true});
 if(n==='chart')loadChart();
}
function back(){
 const n=stack.pop();if(!n)return false;
 dr=null;if(SCREENS[n].bye)SCREENS[n].bye();
 const el=$('s-'+n);el.remove();layers();
 const p=stack[stack.length-1];
 if(p&&SCREENS[p].gone&&SCREENS[p].gone())return back();
 if(p)fill(p);
 const k=el.from&&el.from.dataset&&el.from.dataset.k,f=k?document.querySelector(`[data-k="${k}"]`):el.from;
 if(f&&f.isConnected)f.focus({preventScroll:true});
 return true;
}
// Закрытые верхним экраном слои недоступны ни пальцу, ни экранному диктору
function layers(){
 $('main').inert=!!su||stack.length>0;
 document.body.style.overflow=su||stack.length?'hidden':'';
 stack.forEach((n,i)=>{$('s-'+n).inert=!!su||i<stack.length-1});
}
window.fxOpen=n=>{if(su||!Object.keys(SCREENS).includes(n)||stack[stack.length-1]===n)return;while(window.fxBack());open(n)};
window.fxBack=()=>{if($('dlg').open){if($('dlg').querySelector('.qr'))shareApp();else $('dlg').close();return true}return su?suBack():letGo()||back()};

function tracks(){
 const h=+$('sl-h').value,s=+$('sl-s').value,b=+$('sl-l').value,g=a=>`linear-gradient(90deg,${a.join()})`;
 const set=(id,tr)=>{$(id).style.setProperty('--tr',tr);$(id).style.setProperty('--th',draftColor())};
 set('sl-h',g([0,60,120,180,240,300,359].map(x=>hsl(x,80,45))));
 set('sl-s',g([0,50,100].map(x=>mixed(h,x,b))));
 set('sl-l',g([0,50,100].map(x=>mixed(h,s,x))));
 dress($('pv'),draft);
}
const norm=s=>s.toLowerCase().replace(/ё/g,'е').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
// Валюты по коду, знаку или названию на любом языке
function search(v,skip=[]){
 const q=norm(v.trim());
 return Object.keys(R).filter(c=>!skip.includes(c)&&(!q||norm([c,symOf(c),...(CUR[c]||[]).slice(3)].join(' ')).includes(q)))
  .sort((a,b)=>(norm(b)===q)-(norm(a)===q)||norm(nameOf(b)).startsWith(q)-norm(nameOf(a)).startsWith(q)||nameOf(a).localeCompare(nameOf(b),L.loc));
}
function found(){
 const list=search($('find').value,shown());
 $('found').innerHTML=list.map(c=>`<button type="button" class="it" data-add="${c}"><span class="plus">+</span><span class="n"><b>${c} <span>${esc(tag(c))}</span></b><small>${esc(nameOf(c))}</small></span></button>`).join('')||`<p class="note">${L.none}</p>`;
}
function setSel(list){sel=list;build();save()}

document.addEventListener('click',e=>{
 const g=e.target.closest('[data-go]');
 if(g){$('dlg').close();open(g.dataset.go);return}
 if(e.target.closest('[data-back]'))back();
});
$('screens').addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 const d=b.dataset;
 if(b.id==='langRow')chooseLang();
 else if(b.id==='modeRow')chooseMode();
 else if(b.id==='shareRow')shareApp();
 else if(b.id==='repSend')sendLetter();
 else if(b.id==='repCopy')copyLetter().then(ok=>{if($('repCopy'))$('repCopy').textContent=ok?L.file.copied:L.file.self});
 else if(b.id==='againRow')startSetup(false);
 else if(b.id==='fileRow')moveIt();
 else if(b.id==='wipeRow')wipeAsk();
 else if(d.solid){draft={...draft,c1:SOLID[d.solid],c2:null};stop=0;fill('theme')}
 else if(d.grad){[draft.c1,draft.c2]=GRAD[d.grad];stop=0;fill('theme')}
 else if(d.kind){
  if(d.kind==='1'&&!draft.c2){const [h,s,b]=knobs(),p=[(h+60)%360,Math.max(s,45),b];draft.c2=fit(mixed(...p),light(draft.c1));draft.p=[draft.p[0],p];stop=1}
  else if(d.kind==='0'){draft.c2=null;stop=0}
  fill('theme')}
 else if(d.dir){draft.dir=d.dir==='1'?'down':'right';fill('theme')}
 else if(d.stop){stop=+d.stop;fill('theme')}
 else if(b.id==='applyTheme'){theme=draft;dress(document.documentElement,theme);save();back()}
 else if(d.face){icon=+d.face;fill('icon')}
 else if(b.id==='applyIcon'){if(N)N.setIcon(icon);back()}
 else if(d.add){setSel([...shown(),d.add]);fill('currencies')}
 else if(b.classList.contains('rm')){const c=b.closest('.it').dataset.c,v=$('find').value;setSel(shown().filter(x=>x!==c));fill('currencies');$('find').value=v;found()}
 else if(b.id==='reset'){manual=null;pick();build();save();fill('own');refresh().then(ownFresh)}
 else if(d.pin)N.pinWidget(+d.pin);
 else if(b.id==='useHand')useHand();
 else if(b.id==='boothAdd')boothAdd();
 else if(d.booth)boothOpen(+d.booth);
 else if(d.by){ls.set('fx-booths',{...diary(),by:+d.by});boothsDraw();const f=document.querySelector(`[data-k="${d.k}"]`);if(f)f.focus({preventScroll:true})}
 else if(d.pp){const [a,b]=d.pp.split('>');hand.a=a;hand.b=b;keepBoard();boothsDraw();const f=document.querySelector(`[data-pp="${d.pp}"]`);if(f)f.focus({preventScroll:true})}
 else if(d.row)pickLine(d.row);
 else if(b.id==='boothsClear')dialog(`<h2>${esc(L.clearAsk)}</h2><p>${esc(L.clearAll(diary().x.length))}</p><div class="bt"><button type="button" class="wide" data-close autofocus>${esc(L.cancel)}</button><button type="button" class="wide fill" data-ball="1">${esc(L.boothsClear)}</button></div>`);
 else if(b.id==='handBack'){manual=null;pick();build();save();handDraw();refresh()}
 else if(b.id==='updNow')once(()=>checkUpdate(true));
 else if(b.id==='updOffer')offerUpdate(true);
 else if(!chartTap(b,d)&&!airTap(b,d))bankTap(b,d);
});
$('screens').addEventListener('input',e=>{
 if(e.target.id==='find')found();
 else if(e.target.id==='boothNote')where=e.target.value;
 else if(e.target.id==='repText'){rept.x=e.target.value;repDraw()}
 else if(e.target.dataset.own){comma(e);ownTyped=e.target}
 else if(e.target.dataset.sum){comma(e);bankSum(e.target.dataset.sum,parse(e.target.value))}
 else if(e.target.dataset.hand){
  comma(e);const n=e.target.dataset.hand,x=parse(e.target.value);
  if(n==='v')hand.v[hand.a]=x;else setCell(n[0]==='s'?1:0,x,n.slice(1));
  handDraw(n);
 }
 else if(e.target.type==='range'){
  const p=['h','s','l'].map(k=>+$('sl-'+k).value),c=mixed(...p);
  // Текст на градиенте один, поэтому оба цвета либо тёмные, либо светлые: второй подстраивается и возвращается обратно
  if(draft.c2){other=other||(stop?draft.c1:draft.c2);const o=fit(other,light(c));if(stop)draft.c1=o;else draft.c2=o}
  if(stop&&draft.c2){draft.c2=c;draft.p=[draft.p[0],p]}else{draft.c1=c;draft.p=[p,draft.p[1]]}
  tracks();
  for(const t of $('s-theme').querySelectorAll('.tiles button'))t.setAttribute('aria-pressed','false');
 }
});
$('screens').addEventListener('change',e=>{
 const t=e.target,d=t.dataset;
 if(t.id==='tgAuto'){auto=t.checked;save();if(stale())refresh()}
 else if(t.id==='tgOff'){off=t.checked;if(off&&state==='fail')state='ok';newMark();save();status();fill('settings');if(!off)catchUp()}
 else if(t.id==='tgUpd'){updAuto=t.checked;save();if(hasUpdate())showUpd()} // строка о новой версии вверху меню
 else if(t.id==='repMore'){rept.more=t.checked;repDraw()}
 else if(t.id==='tgAnim'){anim=t.checked;save()}
 else if(d.i){
  const p=duo(),i=+d.i;
  if(p[1-i]===t.value)p[1-i]=p[i]; // такая уже есть — меняем местами
  p[i]=t.value;pair=p;save();fill('widget')}
 else if(d.look){const i=+d.look,p=[...look];if(p[1-i]===t.value)p[1-i]=p[i];p[i]=t.value;look=p;at=-1;ls.set('fx-look',p);loadHist()}
 else if(t.parentElement.classList.contains('chs'))chartSet(t.id,t.value);
 else if(bankSet(t.id,t.value));
 else if(d.side){const c=hand.b;hand.b=t.value;if(hand.a===hand.b)hand.a=c;keepBoard();fill('hand')}
 else if(d.own){const v=parse(t.value);if(v>0){setOwn(d.own,v);pick();build();save()}if(document.activeElement!==t||document.hasFocus()){t.value=ownText(d.own);ownTyped=null}$('reset').hidden=!manual} // без fill: он заменил бы поле, на которое уже нажали
});

$('screens').addEventListener('focusin',e=>{if(e.back)return;const i=e.target,n=i.dataset.hand;if(n&&n!=='v')pickLine(n.slice(1),n);if(n||i.dataset.sum)setTimeout(()=>{if(document.activeElement===i)i.select()},0)});
$('screens').addEventListener('focusout',e=>{if(e.away)return;if(e.target.dataset.own){e.target.value=ownText(e.target.dataset.own);ownTyped=null}if(e.target.dataset.hand&&stack.includes('hand'))handDraw();if(e.target.dataset.sum){banksDraw();oneDraw()}});
$('screens').addEventListener('keydown',e=>{const i=e.target;if(e.key!=='Enter'||!(i.dataset.hand||i.dataset.sum||i.id==='boothNote'))return;
 // «Далее» ведёт по табло: BUY, SELL, следующая строка
 const all=[...$('screens').querySelectorAll('.bd [data-hand]')],to=all[all.indexOf(i)+1];if(all.includes(i)&&to)to.focus();else i.blur()});

// Порядок валют. Двигаем соседей, а не саму строку: иначе браузер теряет захват пальца
let dr=null;
const scroller=()=>$('s-pcur')||$('s-currencies');
const readOrder=()=>{const l=[...$('items').children].map(e=>e.dataset.c);if($('s-pcur'))PIG.order(l);else setSel(l)};
$('screens').addEventListener('pointerdown',e=>{
 const h=e.target.closest('.grip');if(!h||dr)return;
 const el=h.closest('.it');dr={el,id:e.pointerId,y:e.clientY+scroller().scrollTop,top:el.offsetTop};
 h.setPointerCapture(e.pointerId);el.classList.add('drag');
});
$('screens').addEventListener('pointermove',e=>{
 if(!dr||e.pointerId!==dr.id)return;
 const el=dr.el,box=$('items'),want=dr.top+e.clientY+scroller().scrollTop-dr.y;
 for(let n;(n=el.nextElementSibling)&&want>(el.offsetTop+n.offsetTop)/2;)box.insertBefore(n,el);
 for(let p;(p=el.previousElementSibling)&&want<(el.offsetTop+p.offsetTop)/2;)box.insertBefore(p,el.nextSibling);
 el.style.transform=`translateY(${want-el.offsetTop}px)`;
});
const drop=e=>{if(!dr||e.pointerId!==dr.id)return;dr.el.classList.remove('drag');dr.el.style.transform='';dr=null;readOrder()};
$('screens').addEventListener('pointerup',drop);
$('screens').addEventListener('pointercancel',drop);
$('screens').addEventListener('keydown',e=>{
 const h=e.target.closest('.grip');if(!h||!['ArrowUp','ArrowDown'].includes(e.key))return;
 e.preventDefault();const el=h.closest('.it'),p=el.previousElementSibling,n=el.nextElementSibling;
 if(e.key==='ArrowUp'&&p)$('items').insertBefore(p,el.nextSibling);
 if(e.key==='ArrowDown'&&n)$('items').insertBefore(n,el);
 readOrder();h.focus();
});

// ---------- сообщить о проблеме
// Уходит ровно то, что человек видит на экране, и только из его почты. Суммы, свои курсы, банк и записи обменников сюда не попадают
const REPLONG=1500,LINK=1900; // LINK: Chrome на Windows молча не открывает ссылку длиннее примерно 2046 знаков, а русская буква занимает в ней шесть
let rept={x:'',more:true}; // написанное держится, пока открыто приложение: за снимком экрана уходят и возвращаются
let lastSeen=''; // последний экран, кроме меню и этого
const phone=()=>N&&N.phone?N.phone():W?W.phone():'';
const seenName=()=>{if(['pile','step','pcur'].includes(lastSeen))return L.pig.name;const n=lastSeen==='bank'?'banks':lastSeen;return n&&!(SCREENS[n].can&&!SCREENS[n].can())?SCREENS[n].title():L.rep.main}; // у экрана банка в заголовке сам банк, а у экрана копилки валюта: их не называем
function repTech(){
 const web=N&&/Chrome\/(\d+)/.exec(navigator.userAgent);
 return[`${L.rep.app[N?0:1]} ${VERSION}`,phone(),web?`WebView ${web[1]}`:'',`${L.rep.lang}: ${L.name}`,`${L.rep.before}: ${seenName()}`].filter(Boolean).join('\n').replace(/\u00ad/g,''); // мягкие переносы нужны экрану, а не письму
}
const letter=()=>[rept.x.trim(),rept.more?repTech():''].filter(Boolean).join('\n\n');
const mailTo=s=>`mailto:${MAIL}?subject=${encodeURIComponent('bangarang exchange: '+L.rep.t)}&body=${encodeURIComponent(s.replace(/\p{Surrogate}/gu,'').replace(/\n/g,'\r\n'))}`; // половинка смайлика, обрезанного на 1500-м знаке, ссылку бы сломала
function repDraw(){
 const x=rept.x.trim(),t=rept.more?repTech():'';
 $('repSee').innerHTML=esc(x)+(t?`<i>${x?'\n\n':''}${esc(t)}</i>`:'')||'…';
 $('repCopy').textContent=L.file.copy;$('repCopy').disabled=$('repSend').disabled=!x;
 $('repLong').hidden=!!N||mailTo(letter()).length<=LINK;
}
/** Копирует текст, не трогая поле и клавиатуру: выделяем письмо на экране, а в буфер кладём его же без оформления */
async function copyLetter(){
 const s=letter(),sel=getSelection(),put=e=>{e.clipboardData.setData('text/plain',s);e.preventDefault();e.stopImmediatePropagation();done=true};
 let done=false;
 addEventListener('copy',put,true);
 try{sel.selectAllChildren($('repSee'));document.execCommand('copy')}catch(e){}
 removeEventListener('copy',put,true);
 if(!done)try{await navigator.clipboard.writeText(s);done=true}catch(e){}
 if(done)sel.removeAllRanges(); // не вышло: письмо осталось выделенным, скопировать можно самому
 return done;
}
const noMail=ok=>dialog(`<h2>${esc(N?L.rep.none:L.rep.t)}</h2><p>${esc(ok?L.rep.copied:L.rep.self)} <b class="mailbox">${MAIL.replace('@','<wbr>@')}</b></p><div class="bt"><button type="button" class="wide fill" data-close autofocus>${esc(L.ok)}</button></div>`);
async function sendLetter(){
 const s=letter(),subject='bangarang exchange: '+L.rep.t;
 if(N&&N.mail){
  if(N.mail(mailTo(s),subject,s))return; // Gmail читает только ссылку, другие программы только тему и текст отдельно: отдаём и так и так
  return noMail(await copyLetter());
 }
 let url=mailTo(s);
 if(url.length>LINK){if(!await copyLetter())return noMail(false);url=mailTo(L.rep.paste)}
 const a=document.createElement('a');a.href=url;document.body.append(a);a.click();a.remove();
}

// ---------- окно поверх
function dialog(html){
 const d=$('dlg');d.translate=true;
 d.innerHTML=`<div class="dl"><button type="button" class="x" data-close aria-label="${esc(L.close)}">${ICON.x}</button>${html}</div>`;
 {const h=d.querySelector('h2');if(h){h.id='dlgT';d.setAttribute('aria-labelledby','dlgT')}else d.removeAttribute('aria-labelledby')}
 if(!d.open)d.showModal();else{const f=d.querySelector('[autofocus]');if(f)f.focus({preventScroll:true})} // окно сменилось на месте: браузер сам курсор уже не поставит
 d.scrollTop=0;
}
let outside=false; // нажатие началось за окном. Иначе окно закрывалось, когда мышью выделяли текст и отпускали снаружи
$('dlg').addEventListener('pointerdown',e=>{outside=e.target===$('dlg')});
$('dlg').addEventListener('click',e=>{if(e.target===$('dlg')&&outside||e.target.closest('[data-close]'))$('dlg').close()});
const list=a=>`<ul>${a.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`;

// QR-коды рисует tools/qr.py: share-qr.svg ведёт на PAGE, share-web-qr.svg на SITE
const PAGE=`https://github.com/${REPO}`,SITE=`https://${REPO.replace('/','.github.io/')}/`;
/** Три способа, по строке на каждый (выбор пользователя, 28.12.2026). В сообщении сразу обе ссылки: какой у друга телефон, знать не нужно */
function shareApp(){
 if(W)return W.share(L);
 dialog(`<h2>${esc(L.share)}</h2><div class="card">${[['link','share'],['qr','qr'],['file','file']].map(([k,ic],i)=>`<button type="button" class="item" data-share="${k}"${i?'':' autofocus'}>${text(...L.shareBy[i],ic)}</button>`).join('')}</div>`);
}
/** Оба кода в одном окне: 0 страница приложения на GitHub, 1 сайт. «Назад» возвращает к трём строкам */
function shareCode(i){
 dialog(`<h2>${esc(L.qr.t)}</h2>${segment('qr',L.qr.by,i)}<img class="qr" src="${['share-qr','share-web-qr'][i]}.svg" alt="${esc(L.qr.t+' '+L.qr.by[i])}"><p class="note qrn">${i?svg('compass')+' ':''}${esc(L.qr.note[i])}</p>`);
 $('dlg').querySelector(`[data-qr="${i}"]`).focus({preventScroll:true});
}
$('dlg').addEventListener('click',e=>{
 const q=e.target.closest('[data-qr]');if(q){shareCode(+q.dataset.qr);return}
 const b=e.target.closest('[data-share]');if(!b)return;
 const k=b.dataset.share;if(k==='qr'){shareCode(0);return}
 $('dlg').close();
 if(k==='file')N.shareFile();else N.shareLink(`${L.shareText}\n${L.shareTo[0]} ${PAGE}\n${L.shareTo[1]} ${SITE}`);
});
function chooseMode(){
 dialog(`<h2>${esc(L.mode)}</h2><div class="card" role="radiogroup" aria-label="${esc(L.mode)}">${L.modes.map((x,i)=>`<button type="button" class="item rd" role="radio" aria-checked="${i===mode}" data-mode="${i}"${i===mode?' autofocus':''}>${text(x)}</button>`).join('')}</div>`);
}
$('dlg').addEventListener('click',e=>{
 const b=e.target.closest('button[data-mode]');if(!b)return; // data-mode есть и у самой страницы: без button любое нажатие в любом окне сбрасывало выбранный вид
 mode=+b.dataset.mode;shade();save();$('dlg').close();if(stack.includes('settings'))fill('settings');
});
function chooseLang(){
 dialog(`<h2>${esc(L.lang)}</h2><div class="card" role="radiogroup" aria-label="${esc(L.lang)}">${[['',L.modes[0]],...Object.entries(LANGS).map(([k,x])=>[k,x.name])].map(([k,x])=>`<button type="button" class="item rd" role="radio" aria-checked="${k===picked}" data-lang="${k}" lang="${k||lang}"${k===picked?' autofocus':''}>${text(x)}</button>`).join('')}</div>`);
}
$('dlg').addEventListener('click',e=>{
 const b=e.target.closest('[data-lang]');if(!b)return;
 picked=b.dataset.lang;lang=langNow();L=LANGS[lang];build();save();$('dlg').close();if(stack.includes('settings'))fill('settings');
});

// ---------- начальная настройка: приветствие, цвет, валюты, виджет, обменники, копилка, список банков, график, готово
const NEAR=['AMD','RUB','USD','EUR','GEL','TRY','IRR','AED','KZT','IQD']; // Армения и соседи
const DOTS=[...SOLID.slice(0,6).map(c=>[c,null]),...GRAD.slice(0,6),...SOLID.slice(6).map(c=>[c,null]),...GRAD.slice(6)];
let su=null; // n — шаг, mine — валюты в порядке нажатий, extra — найденные поиском, find — открыт ли поиск, first — первый ли запуск
const pins=()=>!!(N&&N.canPin&&N.canPin()); // не всякий главный экран умеет добавлять виджет по кнопке
const suBar=()=>{const p=pins(),all=p?7:6,at=p||su.n<4?su.n:su.n-1;return`<div class="su-bar"><span class="dots" aria-hidden="true">${Array.from({length:all},(_,i)=>`<i${i<at?' class="on"':''}></i>`).join('')}</span><span>${esc(L.su.step(at,all))}</span>${at<all?`<button type="button" data-k="skip" data-su="end">${esc(L.su.skipAll)}</button>`:''}</div>`};
const suFoot=(why='')=>`<div class="foot"><div class="wrap"><button type="button" class="wide" data-k="back" data-su="back">${esc(L.back)}</button><button type="button" class="wide fill" data-k="next" data-su="next"${why?' disabled':''}>${esc(why||L.su.next)}</button></div></div>`;
const suName=c=>`<span class="n"><b>${c} <span>${esc(tag(c))}</span></b><small>${esc(nameOf(c))}</small></span>`;
const suNum=c=>{const i=su.mine.indexOf(c);return`<i class="num">${i<0?'':i+1}</i>`};
const suTop=()=>`<div class="su-top" aria-hidden="true"><b class="nm">bangarang exchange</b><i class="cat big"></i></div>`;
// Кот на «Готово»: погладили — мурчит
let purrT;
function suPet(){
 const b=$('suCat'),s=b.firstChild;
 b.classList.add('purr');s.textContent=L.su.purr;
 clearTimeout(purrT);purrT=setTimeout(()=>{b.classList.remove('purr');s.textContent=''},1800);
}
/** Пункты со значками теми же, что потом на кнопках: [значок, имя, пояснение] */
const suList=a=>`<ul class="su-list">${a.map(([ic,t,h])=>`<li>${text(t,h,ic)}</li>`).join('')}</ul>`;
const suEndFoot=(...b)=>`<div class="foot"><div class="wrap">${b.map(([to,t,fill])=>`<button type="button" class="wide${fill?' fill':''}" data-k="${to}" data-su="${to}">${esc(t)}</button>`).join('')}</div></div>`;
/** Валюты для образцов: первая из выбранных a к местной b, рыночный курс p и круглая сумма v */
function suPair(){
 const l=su.mine.length>1?su.mine:shown(),m=market(),b=['AMD','GEL','TRY','AED'].find(c=>l.includes(c))||l[0],a=l.filter(c=>c!==b).sort((x,y)=>m[x]-m[y])[0];
 return{a,b,p:m[b]/m[a],v:quickSums(a)[2]};
}
const near3=x=>+x.toPrecision(3);
/** Образец табло: курсы чуть хуже рынка, как в жизни */
function suBoard(){
 const {a,b,p,v}=suPair(),k=[near3(p*.985),near3(p*1.02)],lost=near3(v*(p-k[0]));
 return`<div class="sux" aria-hidden="true"><small class="ext">${esc(L.su.ex)}</small><div class="bd"><div class="hd"><b>${esc(tag(b)||b)}</b>${[0,1].map(i=>`<b>${COLS[i]}<small>${esc(L.cols[i])}</small></b>`).join('')}</div>
<div class="bdl"><span class="sxc"><i>${flag(a)}</i>${a}</span>${k.map(x=>`<span class="sxn">${tab(x)}<small>${percent(x/p-1,1,'exceptZero')}</small></span>`).join('')}</div></div>
<div class="res"><b>${esc(L.getFor(cash(v,a),cash(v*k[0],b)))}</b><small class="less">${esc(L.lose(cash(lost,b),percent(1-k[0]/p)))}</small></div></div>`;
}
/** Образец списка банков: те же строки, что на экране «Курсы банков», но без рамок и стрелок, здесь ничего не открывается. Названия и курсы выдуманы */
function suBanks(){
 const {a,b,p,v}=suPair(),num=(x,on)=>`<b${on?' class="on"':''}>${tab(x)}<small>${esc(cash(v*x,b))}</small></b>`;
 return`<div class="sux" aria-hidden="true"><small class="ext">${esc(L.su.ex)}</small><div class="fld"><b>${fmt(v)}</b><b>${a} ${esc(tag(a))}</b></div>
<div class="card brs"><div class="br bhd"><span class="bn">${esc(L.bn.bank)}</span>${COLS.map((c,i)=>`<b aria-pressed="${!i}">${c}${i?'':'\u00a0↓'}<small>${esc(L.cols[i])}</small></b>`).join('')}</div>${[[.99,1.02],[.98,1.015],[.965,1.03]].map((k,i)=>`<div class="br${i?'':' win'}"><span class="bn">${esc(L.su.ab[i])}</span>${num(near3(p*k[0]),1)}${num(near3(p*k[1]))}</div>`).join('')}</div></div>`;
}
/** Образец копилки: три первые валюты и сколько это вместе */
function suPig(){
 const l=(su.mine.length>1?su.mine:shown()).slice(0,3),m=market(),v=l.map((c,i)=>[c,+([500,400,150][i]/m.USD*m[c]).toPrecision(1)]),all=c=>cash(v.reduce((a,[x,n])=>a+n/m[x]*m[c],0),c);
 return`<div class="sux" aria-hidden="true"><small class="ext">${esc(L.su.ex)}</small><div class="pgt"><small>${L.pig.su.all}</small><b>${all(l[0])}</b><div class="oth">${l.slice(1).map(c=>`<b>${all(c)}</b>`).join('')}</div></div><div class="card pls">${v.map(([c,n])=>`<div class="item">${text(nameOf(c))}<span class="pm"><b>${cash(n,c)}</b></span></div>`).join('')}</div></div>`;
}
// Образец графика: числа выдуманы, поэтому подписан «Пример» и без настоящих названий
const SX=[['var(--mute)',' chm',[26,22,25,18,20,14,17,12,15,10]],['var(--good)','',[52,47,50,42,45,36,40,34,33,28]],['var(--L,#257de0) var(--D,#338ced)','',[70,72,64,66,58,63,56,60,54,55]]];
const suChart=()=>`<div class="sux" aria-hidden="true"><small class="ext">${esc(L.su.ex)}</small><div class="card"><div class="chg"><div class="plot"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path class="gl" d="M0 25H100M0 50H100M0 75H100"/>${SX.map(([c,k,y])=>`<path class="ln${k}" style="--p:${c}" d="M${y.map((v,i)=>(i*100/9).toFixed(1)+' '+v).join('L')}"/>`).join('')}</svg></div><div class="chl">${SX.map(([c,,y],i)=>`<span style="--p:${c};top:calc(var(--ph)*${y[9]/100})">${esc([L.ch.tabs[0],...L.su.ab][i])}</span>`).join('')}</div></div><div class="chp">${L.spans.map((s,i)=>`<b aria-pressed="${i===1}"><span>${esc(s)}</span></b>`).join('')}</div></div></div>`;
const STEPS=[
 ()=>`${suTop()}<div class="su-sheet"><h2 tabindex="-1">${esc(L.hi)}</h2>${suList(['cur','hand','bank'].map((ic,i)=>[ic,...L.su.can[i]]))}<p class="ask">${esc(L.su.ask)}</p></div>${suEndFoot(['end',L.su.skip],['next',L.su.yes,1])}`,
 ()=>{const [a,b]=shown(),v=su.first?1000:quickSums(a)[2];return`<div class="su-live" aria-hidden="true"><b class="nm">bangarang exchange</b><i class="cat"></i></div><div class="wrap su-rows" aria-hidden="true">${[[a,v],[b,v/R[a]*R[b]]].map(([c,x],i)=>`<div class="row${i?'':' on'}">${suName(c)}<span class="v">${fmt(x)}</span></div>`).join('')}</div>
<div class="wrap su-body">${suBar()}<h2 tabindex="-1">${esc(L.su.color)}</h2><div class="dotsg">${DOTS.map(([x,y],i)=>`<button type="button" data-dot="${i}" data-k="dot${i}" aria-label="${esc(themeName({c1:x,c2:y}))}" aria-pressed="${theme.c1===x&&theme.c2===y}" style="--x:${x};--y:${y||x}"></button>`).join('')}</div><p class="pickd">${esc(themeName(theme))}</p>${segment('light',L.modes,mode)}</div>${suFoot()}`},
 ()=>`<div class="wrap su-body">${suBar()}<h2 tabindex="-1">${esc(L.su.cur)}</h2><p class="note">${esc(L.su.order)}</p><div class="near">${[...NEAR,...su.extra].map(c=>`<button type="button" data-cur="${c}" data-k="cur${c}" aria-pressed="${su.mine.includes(c)}">${suName(c)}${suNum(c)}</button>`).join('')}</div><button type="button" class="wide su-find" data-k="find" data-su="find">${svg('find')}${esc(L.su.find)}</button></div>${suFoot([L.su.need,L.su.more][su.mine.length])}`,
 ()=>`<div class="wrap su-body">${suBar()}<h2 tabindex="-1">${esc(L.su.wt)}</h2><p>${esc(L.su.wx)}</p><div class="wall">${wTiles()}</div></div><div class="foot"><div class="wrap"><button type="button" class="wide" data-k="back" data-su="back">${esc(L.back)}</button><button type="button" class="wide${su.added?' fill':''}" data-su="next">${esc(su.added?L.su.next:L.su.skip)}</button></div></div>`,
 ()=>`<div class="wrap su-body">${suBar()}<h2 tabindex="-1">${esc(L.su.bt)}</h2><p>${esc(L.su.bx)}</p>${suBoard()}${suList([['hand',L.hand,L.su.at[0]],['log',L.booths,L.su.bh]])}</div>${suFoot()}`,
 ()=>`<div class="wrap su-body">${suBar()}<h2 tabindex="-1">${L.pig.su.t}</h2><p>${L.pig.su.p}</p>${suPig()}${suList([['pig',...L.pig.su.l[0]],['privacy',...L.pig.su.l[1]]])}</div>${suFoot()}`,
 ()=>`<div class="wrap su-body">${suBar()}<h2 tabindex="-1">${esc(L.su.lt)}</h2><p>${esc(L.su.lx)}</p>${suBanks()}<p class="note">${esc(L.su.ln)}</p></div>${suFoot()}`,
 ()=>`<div class="wrap su-body">${suBar()}<h2 tabindex="-1">${esc(L.su.kt)}</h2><p>${esc(L.su.kx)}</p>${suChart()}<h3>${esc(L.su.on)}</h3><ol class="how">${L.su.how.map((x,i)=>`<li>${svg(['gear','addon','chart'][i])}<span>${esc(x)}</span></li>`).join('')}</ol><p class="note">${esc(L.su.kn)}</p></div>${suFoot()}`,
 ()=>`<div class="su-top"><b class="nm" aria-hidden="true">bangarang exchange</b><button type="button" class="cat big" id="suCat" aria-label="${esc(L.pet)}"><span aria-live="polite"></span></button></div><div class="su-sheet"><h2 tabindex="-1">${esc(L.su.end)}</h2>${suList([['hand',L.hand],['chart',L.chart],['gear',L.su.rest],['bank',L.bn.title]].flatMap((x,i)=>[[...x,L.su.at[i]],...(i===1?[['pig',...L.pig.su.l[0]]]:[])]))}</div>${suEndFoot(['go',L.hiGo,1])}`
];
const suFindHtml=()=>`<div class="bar"><div class="wrap"><button type="button" class="bk" data-su="back" aria-label="${esc(L.back)}">${ICON.back}</button><h2>${esc(L.su.find)}</h2></div></div><div class="wrap su-body"><input class="find" id="suFind" type="search" autocomplete="off" spellcheck="false" placeholder="${esc(L.search)}" aria-label="${esc(L.search)}"><div id="suFound"></div></div>`;
function suFound(){
 $('suFound').innerHTML=search($('suFind').value).map(c=>`<button type="button" class="it" data-cur="${c}" aria-pressed="${su.mine.includes(c)}">${suName(c)}${suNum(c)}</button>`).join('')||`<p class="note">${esc(L.none)}</p>`;
}
/** Рисует шаг. same — тот же шаг после нажатия: прокрутка и фокус остаются на месте */
function suShow(same){
 if(!same)settle();
 const el=$('setup'),k=same&&el.contains(document.activeElement)&&document.activeElement.dataset.k,top=el.scrollTop;
 el.innerHTML=su.find?suFindHtml():STEPS[su.n]();
 if(su.find){suFound();$('suFind').focus()}
 el.scrollTop=same?top:0;
 const f=k?el.querySelector(`[data-k="${k}"]`):!same&&el.querySelector('h2[tabindex]');
 if(f)f.focus({preventScroll:true});
 if(su.first)ls.set('fx-setup',{n:su.n,mine:su.mine,extra:su.extra}); // закрыли на середине — продолжим отсюда
}
function startSetup(first,was){
 const mine=was?was.mine:first?[]:[...shown()];
 su={first,n:was?was.n:0,mine,extra:was?was.extra:mine.filter(c=>!NEAR.includes(c)),find:false};
 const el=document.createElement('section');el.id='setup';document.body.append(el);
 layers();suShow();
}
function suGo(n){su.n=n;suShow()}
function suBack(){
 if(su.find){su.find=false;suShow();return true}
 if(su.n){suGo(su.n===4&&!pins()?2:su.n-1);return true} // виджет без поддержки пропускаем
 if(su.first)return false; // с приветствия «Назад» закрывает приложение, в следующий раз оно начнёт отсюда же
 suEnd();return true;
}
function suEnd(){
 su=null;$('setup').remove();ls.set('fx-setup',null);layers();
 if(stack.includes('settings'))fill('settings');
 if(updDue())checkUpdate(false);
}
function suPick(c){
 const at=su.mine.indexOf(c);
 if(su.find){
  if(at<0)su.mine.push(c);
  if(!NEAR.includes(c)&&!su.extra.includes(c))su.extra.push(c);
  su.find=false;
 }else if(at<0)su.mine.push(c);else su.mine.splice(at,1);
 if(su.mine.length>1){
  if(su.first){act=su.mine[0];amt=act==='AMD'?1000:quickSums(act)[2]}
  setSel([...su.mine]);
 }
}
document.addEventListener('click',e=>{
 const b=su&&e.target.closest('#setup button');if(!b)return;
 const d=b.dataset;
 if(d.dot){const [c1,c2]=DOTS[d.dot];theme={c1,c2,dir:'right',p:[]};dress(document.documentElement,theme);save();suShow(true)}
 else if(d.light){mode=+d.light;shade();save();suShow(true)}
 else if(d.cur){const from=su.find;suPick(d.cur);suShow(!from);if(from)$('setup').querySelector(`[data-cur="${d.cur}"]`).scrollIntoView({block:'center'})}
 else if(b.id==='suCat')suPet();
 else if(d.su==='find'){su.find=true;suShow()}
 else if(d.su==='back')suBack();
 else if(d.su==='next')suGo(su.n===2&&!pins()?4:su.n+1);
 else if(d.pin){N.pinWidget(+d.pin);su.added=true;suShow(true)}
 else if(d.su==='end')suEnd();
 else if(d.su==='go'){suEnd();while(back());}
});
document.addEventListener('input',e=>{if(e.target.id==='suFind')suFound()});

// ---------- ваши данные: «Без интернета», перенос файлом, «Стереть всё»
/** Нажатие, которому нужна сеть. С «Без интернета» сначала спрашивает; разрешение действует, пока не кончится go */
let onceGo=null;
function once(go){
 if(!off)return go();
 onceGo=go;
 dialog(`<h2>${esc(L.net.ask)}</h2><p>${esc(L.net.askP)}</p><div class="bt"><button type="button" class="wide" data-close autofocus>${esc(L.cancel)}</button><button type="button" class="wide fill" id="netGo" data-close>${esc(L.net.yes)}</button></div>`);
}
$('dlg').addEventListener('click',e=>{
 if(e.target.id!=='netGo'||!onceGo)return;
 const go=onceGo;onceGo=null;pass++;Promise.resolve(go()).catch(()=>{}).finally(()=>{pass--});
});
const tell=t=>dialog(`<h2>${esc(t)}</h2><div class="bt"><button type="button" class="wide fill" data-close autofocus>${esc(L.ok)}</button></div>`);
/** Начинает с чистого листа: место, где человек был, и адрес экрана к новым настройкам не относятся */
function restart(){
 ls.set('fx-at',null);ls.set('fx-typed',null);sealed=true;
 history.replaceState(history.state,'',location.pathname+location.search);location.reload();
}

const FILE='bangarang-exchange-settings',FILE_MAX=1<<20;
/** Настройки одним файлом или текстом. Скачанных курсов и сумм в нём нет, от дополнений только имена: их данные приложение берёт само */
function pack(gap){
 const {a,v,...fx}=settings();
 return JSON.stringify({file:FILE,format:1,app:VERSION,saved:new Date().toISOString(),settings:fx,look:ls.get('fx-look'),addons:[...new Set([...[add,air].filter(Boolean).map(x=>x.e.id),...wanted()])],pick:P,booths:diary().x},
  (k,x)=>typeof x==='number'&&!Number.isInteger(x)?+x.toPrecision(8):x,gap);
}
const wanted=(w=ls.get('fx-want'))=>[...new Set((Array.isArray(w)?w:[]).filter(id=>typeof id==='string'&&/^[a-z0-9-]{1,40}$/.test(id)))].slice(0,5);
/** Чужой файл: каждое поле проверяется, лишнее выпадает. Не наш файл или в нём нет валют — null */
function unpack(s){
 let j;try{if(typeof s!=='string'||s.length>FILE_MAX)return null;j=JSON.parse(s.slice(s.indexOf('{'),s.lastIndexOf('}')+1))}catch(e){return null} // вокруг текста могло скопироваться лишнее
 const x=j&&j.file===FILE&&j.settings;if(!x||typeof x!=='object')return null;
 const known=c=>isCur(c)&&has(CUR,c),some=a=>[...new Set(Array.isArray(a)?a.filter(known):[])],flag=(y,d)=>typeof y==='boolean'?y:d,colour=c=>typeof c==='string'&&hex(c)?c:null;
 const sel=some(x.sel),own=Object.fromEntries(Object.entries(clean(x.manual)).filter(([c,v])=>has(CUR,c)&&isRate(v))),t=x.theme||{},pair=some(x.pair),look=some(j.look);if(sel.length<2)return null;
 const manual_=own.EUR===1&&own[sel[0]]?own:null;
 return{saved:typeof j.saved==='string'?Date.parse(j.saved):NaN,look:look.length===2?look:null,booths:readBooths(j.booths),
  want:wanted(j.addons||[]),pick:j.pick&&typeof j.pick==='object'?readP(manual_?{...j.pick,on:null}:j.pick):null, // свои курсы и банк вместе не бывают
  fx:{lang:typeof x.lang==='string'&&has(LANGS,x.lang)?x.lang:'',manual:manual_,sel,pair:pair.length===2?pair:[],auto:flag(x.auto,true),anim:flag(x.anim,true),off:flag(x.off,false),
   mode:[1,2].includes(x.mode)?x.mode:0,theme:colour(t.c1)?{c1:t.c1,c2:colour(t.c2),dir:t.dir==='down'?'down':'right',p:[]}:null}};
}
/** Записи обменников из файла: те же правила, что у своих, но проверено всё до последнего числа */
const readBooths=a=>(Array.isArray(a)?a:[]).slice(-BOOTHS).map(e=>{
 if(!e||!Number.isInteger(e.t)||!inRange(e.t,1,Date.now()+DAY)||!isCur(e.b)||!has(CUR,e.b))return null;
 const k={},m={};
 for(const [c,x] of Object.entries(e.k||{})){
  const two=Array.isArray(x)?[0,1].map(i=>isRate(x[i])?x[i]:null):[];
  if(isCur(c)&&has(CUR,c)&&(two[0]||two[1])&&e.m&&isRate(e.m[c])){k[c]=two;m[c]=e.m[c]}
 }
 return Object.keys(k).length?{t:e.t,b:e.b,k,m,n:inRange(e.n,1,1e4)?Math.floor(e.n):1,c:typeof e.c==='string'?e.c.slice(0,60):''}:null;
}).filter(Boolean);

/** Выбрать файл: настройки или копия копилки, разберёт offerFile */
function pickFile(){
 if(N){N.openFile();return}
 let i=$('fromFile');if(i)i.remove();
 i=document.createElement('input');i.type='file';i.id='fromFile';i.hidden=true;i.accept='.json,.txt,application/json,text/plain';document.body.append(i); // вне страницы Safari мог бы его забыть
 i.addEventListener('change',async()=>{const f=i.files[0];i.remove();if(f)offerFile(f.size>4*FILE_MAX?'':await f.text().catch(()=>''))});i.click(); // не прочитался: удалён или лежит в облаке без сети
}
const canSend=()=>{try{return !!(N?N.sendFile:navigator.canShare&&navigator.canShare({files:[new File(['{}'],'a.txt',{type:'text/plain'})]}))}catch(e){return false}};
function moveIt(){
 const F=L.file,row=(k,ic)=>`<button type="button" class="item" data-file="${k}">${text(...F.by[k],ic)}</button>`; // загрузка отдельной карточкой (просьба пользователя, 28.12.2026)
 dialog(`<h2>${esc(F.t)}</h2><p>${esc(F.what)}</p><div class="card">${row('save','down')}${canSend()?row('send','share'):''}${row('text','copy')}</div>${F.not?`<p class="note">${esc(F.not)}</p>`:''}<div class="card">${row('open','folder')}${row('paste','paste')}</div>`);
}
/** Те же настройки текстом: скопировать здесь и вставить там */
const area=(id,x)=>`<textarea class="tx" id="${id}" rows="9" spellcheck="false" autocomplete="off" autocapitalize="off" autocorrect="off" ${x}></textarea>`;
function textOut(){
 dialog(`<h2>${esc(L.file.by.text[0])}</h2><p>${esc(L.file.out)}</p>${area('txOut',`readonly aria-label="${esc(L.file.t)}"`)}<button type="button" class="wide fill" id="txCopy" autofocus>${esc(L.file.copy)}</button>`);
 $('txOut').value=pack();
}
function textIn(){ // курсор сразу в поле только с мышью: на телефоне клавиатура закрыла бы половину окна
 dialog(`<h2>${esc(L.file.by.paste[0])}</h2>${area('txIn',`aria-label="${esc(L.file.by.paste[0])}" aria-describedby="txBad" placeholder="${esc(L.file.here)}"${matchMedia('(pointer:fine)').matches?' autofocus':''}`)}<p class="note warn" id="txBad" role="alert"></p><div class="bt"><button type="button" class="wide" data-close>${esc(L.cancel)}</button><button type="button" class="wide fill" id="txGo">${esc(L.file.yes)}</button></div>`);
}
$('dlg').addEventListener('click',async e=>{
 const b=e.target.closest('#txCopy,#txGo');if(!b)return;
 if(b.id==='txGo'){if(unpack($('txIn').value)||PIG.isCopy($('txIn').value))offerFile($('txIn').value);else $('txBad').textContent=L.file.badText;return}
 const f=$('txOut');f.focus();f.select();
 let ok=false;try{ok=document.execCommand('copy')}catch(x){}
 if(!ok)try{await navigator.clipboard.writeText(f.value);ok=true}catch(x){}
 b.textContent=ok?L.file.copied:L.file.self; // не вышло: текст выделен, скопировать можно самому
});
$('dlg').addEventListener('click',e=>{
 const b=e.target.closest('[data-file]');if(!b)return;
 PIG.filed(false); // о сохранении копии копилки ответа больше не ждём
 const k=b.dataset.file,d=new Date(),name=`bangarang-exchange-${[d.getFullYear(),d.getMonth()+1,d.getDate()].map(x=>String(x).padStart(2,'0')).join('-')}.json`;
 if(k==='text'){textOut();return}
 if(k==='paste'){textIn();return}
 $('dlg').close();
 if(k==='open'){pickFile();return}
 if(N){N[k+'File'](name,pack(1));return}
 // .json браузеры через «Поделиться» не отдают, .txt отдают
 const send=k==='send',f=new File([pack(1)],send?name.replace('.json','.txt'):name,{type:send?'text/plain':'application/json'});
 if(send){navigator.share({files:[f]}).catch(e=>{if(e.name!=='AbortError')tell(L.file.fail)});return}
 const a=document.createElement('a'),u=URL.createObjectURL(f);a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),6e4);
});
let brought=null; // прочитанный файл, пока человек решает
/** Чужие курсы показываем числами: «Свои курсы» без них читалось бы как «ваши останутся» */
const ownLine=(m,[b,...cs])=>{const l=cs.filter(c=>m[c]).map(c=>{const x=m[c]/m[b];return x>=1?`1 ${b} = ${six(x)} ${c}`:`1 ${c} = ${six(1/x)} ${b}`});return l.slice(0,4).map(x=>x.replace(/ /g,'\u00a0')).join(', ')+(l.length>4?'…':'')};
function offerFile(s){
 const x=unpack(s);if(!x){if(!PIG.offer(s))tell(L.file.bad);return}
 brought=x;settle(); // второе из двух быстрых нажатий попало бы в «Загрузить» этого окна, и вопрос проскочил бы
 // Файл может только убавить сеть, и окно об этом говорит. Включить её, снять «Без интернета» или выключить проверку новых версий он не может
 x.fx.auto=x.fx.auto&&auto;x.fx.off=x.fx.off||off;x.fx.upd=updAuto;
 const F=L.file,bank=x.pick&&x.pick.on&&(x.want.length||add)?x.pick.on.k:'',c=x.fx.sel,rows=[[L.curs,c.slice(0,8).join(', ')+(c.length>8?'…':''),'cur'],...(x.fx.manual?[[F.own,ownLine(x.fx.manual,c),'own']]:manual?[[L.own,F.gone,'own']]:[]),...(x.booths.length?[[L.booths,L.entries(x.booths.length),'log']]:[]),...(x.want.length?[[L.ad.title,F.net,'addon']]:[]),...(bank?[[F.bank,bank,'bank']]:[]),
  ...(x.fx.off&&!off?[[L.net.t,F.on,'nonet']]:[]),...(auto&&!x.fx.auto?[[L.auto,F.off,'sync']]:[])];
 dialog(`<h2>${esc(L.file.ask)}</h2>${x.saved>0&&x.saved<Date.now()+DAY?`<p class="note" style="margin:0">${esc(L.file.from(day(x.saved)))}</p>`:''}<div class="card">${rows.map(r=>`<div class="item">${text(...r)}</div>`).join('')}</div><p>${esc(L.file.warn)}</p><div class="bt"><button type="button" class="wide" data-close autofocus>${esc(L.cancel)}</button><button type="button" class="wide fill" id="fileGo">${esc(L.file.yes)}</button></div>`);
}
$('dlg').addEventListener('click',e=>{
 if(e.target.id!=='fileGo'||!brought)return;
 const x=brought,keep=x.fx.sel.includes(act),mine=diary();brought=null;
 newMark();
 ls.set('fx',{a:keep?act:x.fx.sel[0],v:keep?isFinite(amt)?amt:null:1000,...x.fx,theme:x.fx.theme||theme});
 if(x.look)ls.set('fx-look',x.look);
 // Свои записи остаются все, из файла добавляются самые новые из тех, которых ещё нет: вытеснить свои чужими нельзя. Сотня мест остаётся свободной, иначе каждая новая запись стирала бы самую старую
 const got=new Set(mine.x.map(e=>e.t)),room=BOOTHS-100-mine.x.length,more=room>0?[...new Map(x.booths.filter(e=>!got.has(e.t)).map(e=>[e.t,e])).values()].sort((p,q)=>p.t-q.t).slice(-room):[];
 if(more.length)ls.set('fx-booths',{by:mine.by,x:[...mine.x,...more].sort((p,q)=>p.t-q.t)});
 if(x.want.length)ls.set('fx-want',x.want);
 if(x.pick)ls.set('fx-bank',x.pick);
 const now=ls.get('fx');if(!now||String(now.sel)!==String(x.fx.sel)){tell(L.file.fail);return} // память браузера закрыта или полна
 restart();
});
/** Дополнения из перенесённых настроек: ищем их в своём каталоге и качаем оттуда. Чужой файл может назвать только имя */
let bringing=false;
async function bring(){
 const want=wanted();if(!want.length||bringing||shut())return;
 bringing=true;
 try{
  const n=menuJob+1;await loadMenu();if(n!==menuJob)return; // каталог открыли на экране: вернёмся к этому в следующий раз
  const left=[];
  for(const id of want){const e=(menu||[]).find(x=>x.id===id);if(e?!(e.kind?air:add)&&!await(e.kind?loadAir:loadAdd)(e):menuBad.length)left.push(id)}
  ls.set('fx-want',left.length?left:null);plugDraw();
 }finally{bringing=false}
}
/** Android выбрал или сохранил файл. Прочитанный ждёт в Java: пока было открыто системное окно, страницу могли выгрузить */
function fileIn(){const s=N&&N.takeFile?N.takeFile():null;if(s===null||s===undefined)return false;offerFile(s);return true}
window.fxFile=how=>{
 if(how!=='open')PIG.filed(how!=='error');if(su)return;
 if(how==='open')fileIn();else tell(how==='saved'?L.file.done:how==='unsure'?L.file.unsure:L.file.fail);
};

const HOLD=2000;
function wipeAsk(){
 const X=L.wipe;
 dialog(`<h2>${esc(X.ask)}</h2><p>${esc(X.p)}</p>${[PIG.copyNote(),X.not,off&&X.off].filter(Boolean).map(t=>`<p class="note">${esc(t)}</p>`).join('')}<div class="bt"><button type="button" class="wide" data-close autofocus>${esc(L.cancel)}</button><button type="button" class="wide hold" id="wipeGo"><i></i><span>${esc(X.yes)}<small>${esc(X.hold)}</small></span></button></div>`);
 // Держать две секунды (просьба пользователя, 28.12.2026): случайно не сотрёшь. Клавиатурой так же, Enter или пробел
 const b=$('wipeGo');let t=0;
 const stop=()=>{clearTimeout(t);t=0;b.classList.remove('on')},start=()=>{if(t)return;b.classList.add('on');t=setTimeout(()=>{if(b.isConnected&&$('dlg').open)wipeAll()},HOLD)};
 // Палец браузер закрепляет за тем, чего он коснулся, и о том, что его увели с кнопки, не сообщает. Отпускаем: увёл, значит передумал
 b.addEventListener('pointerdown',e=>{if(e.target.hasPointerCapture(e.pointerId))e.target.releasePointerCapture(e.pointerId);if(e.isPrimary&&!e.button)start()});
 for(const n of ['pointerup','pointercancel','pointerleave','blur'])b.addEventListener(n,stop);
 b.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();start()}else stop()});
 b.addEventListener('keyup',stop);b.addEventListener('contextmenu',e=>e.preventDefault());
}
async function wipeAll(){
 sealed=true;clearTimeout(rawTimer);
 try{for(const k of Object.keys(localStorage))if(k.startsWith('fx'))localStorage.removeItem(k)}catch(x){}
 newMark();
 if(!N)await PIG.wipe(); // копилка и её ключ. В приложении их стирает сам N.wipe
 if(N&&N.wipe)N.wipe(); // настройки Android, виджеты, временные файлы; затем приложение запускается заново и удаляет папку WebView
 restart();
}

// ---------- что нового: CHANGELOG.md и описание релиза на GitHub в одном виде
function parseLog(md){
 return md.split(/^## /m).slice(1).map(s=>{const [h,...b]=s.split('\n'),[v,date]=h.split('—').map(x=>x.trim());return{v,date,body:b.join('\n')}});
}
function bullets(body){
 const part=body.split(/^### /m).slice(1).map(s=>[s.slice(0,s.indexOf('\n')).trim(),s]);
 const own=part.find(p=>p[0]===L.name)||part.find(p=>p[0]===en.name)||['',body];
 return list(own[1].split('\n').filter(x=>/^[-*] /.test(x)).map(x=>x.slice(2).trim()));
}
const newer=(a,b)=>{const x=a.split('.').map(Number),y=b.split('.').map(Number);for(let i=0;i<3;i++){const d=(x[i]||0)-(y[i]||0);if(d)return d>0}return false};
function whatsNew(since){
 const fresh=log.filter(e=>newer(e.v,since));if(!fresh.length)return;
 dialog(`<h2>${esc(L.newIn(VERSION))}</h2>${fresh.map(e=>(fresh.length>1?`<h3>${e.v}</h3>`:'')+bullets(e.body)).join('')}<div class="bt"><button type="button" class="wide fill" data-close autofocus>${L.ok}</button></div>`);
 // Кот научился новому между прошлой версией и этой: похвастается, когда окно закроют и он снова на виду
 if(Object.values(LEARNED).some(v=>newer(v,since)&&!newer(v,VERSION)))$('dlg').addEventListener('close',()=>{
  const t=setInterval(()=>{if(document.hidden||show||su||stack.length||$('dlg').open)return;clearInterval(t);boast()},300);
 },{once:true});
}

// ---------- обновления приложения
let U=ls.get('fx-upd')||{},checking=false,updMsg=null;
const hasUpdate=()=>!!(U.v&&U.url&&newer(U.v,VERSION));
function updLine(){return updMsg?updMsg():(hasUpdate()?L.available(U.v):L.version(VERSION)+(U.t?', '+L.checked(when(U.t)):''))}
function showUpd(){$('gear').classList.toggle('dot',updAuto&&hasUpdate());if(stack.includes('settings'))fill('settings')}
async function checkUpdate(byHand){
 if(checking)return;
 checking=true;if(byHand){updMsg=()=>L.checking;showUpd()}
 try{
  const r=await net(`https://api.github.com/repos/${REPO}/releases/latest`,{cache:'no-store',headers:{Accept:'application/vnd.github+json'},signal:AbortSignal.timeout(8000)});
  if(!r.ok&&r.status!==404)throw 0; // 404 — релизов ещё нет
  const j=r.ok?await r.json():{},a=(j.assets||[]).find(x=>x.name.endsWith('.apk'));
  U={...(r.ok?{}:U),t:Date.now(),skip:U.skip,...(a?{v:j.tag_name.replace(/^v/,''),url:a.browser_download_url,sha:(a.digest||'').replace(/^sha256:/,''),notes:j.body||'',page:j.html_url}:{})};
  ls.set('fx-upd',U);
  updMsg=byHand&&!hasUpdate()?()=>L.latest:null;
  // Сама программа предлагает каждую версию один раз, дальше напоминает только точка на кнопке настроек
  if(byHand?hasUpdate():!writing()&&offerDue())offerUpdate(byHand);
 }catch(e){updMsg=byHand?()=>L.updFail:null}
 checking=false;showUpd();
}
/** Версия найдена, но ещё не предложена: в тот раз человек набирал число. Пока он не начал, окно ничему не мешает: пример и курсор под ним остаются */
const offerDue=()=>updAuto&&!su&&hasUpdate()&&U.skip!==U.v&&!$('dlg').open;
const offerLater=()=>{if(offerDue()&&(!writing()||inRow()))offerUpdate()};
function offerUpdate(byHand){
 U.skip=U.v;ls.set('fx-upd',U);
 dialog(`<h2>${esc(L.available(U.v))}</h2>${bullets(U.notes)}<div id="upd"><div class="bt">${byHand?'':`<button type="button" class="wide never" id="updNo" data-close>${L.never}</button>`}<button type="button" class="wide" data-close>${L.later}</button><button type="button" class="wide fill" id="updGo" autofocus>${L.update}</button></div></div>`);
}
$('dlg').addEventListener('click',e=>{
 if(e.target.id==='updNo'){updAuto=false;save();showUpd();return}
 if(e.target.id!=='updGo')return;
 if(N&&N.update){window.fxUpdate('progress',0);N.update(U.url,U.sha||'')}
 else location.href=U.page;
});
window.fxUpdate=(s,v)=>{
 const box=$('upd');if(!box)return;
 if(s==='progress'){
  if(!box.querySelector('progress'))box.innerHTML='<p aria-live="off"></p><progress max="100"></progress>';
  box.querySelector('p').textContent=L.downloading(v);box.querySelector('progress').value=v;
 }
 else if(s==='confirm')box.innerHTML=`<p>${esc(L.confirm)}</p>`;
 else box.innerHTML=`<p>${esc(L.updErr)}</p><div class="bt"><a class="wide" style="flex:1;display:grid;place-items:center;text-decoration:none;margin:0;min-height:48px" href="${esc(U.page)}">${L.openPage}</a><button type="button" class="wide fill" id="updGo">${L.update}</button></div>`;
};
const updDue=()=>!W&&updAuto&&!off&&!(Date.now()-past(U.t||0)<24*HOUR);

// ---------- кот в шапке: пять анимаций по кругу
// row — ряд на листе, f — тактов на кадр, n — сколько тактов длится, to — до какой доли ширины идти
const CAT=[{row:0,f:1,to:.35},{row:2,f:4,n:40},{row:3,f:3,n:36},{row:1,f:1,to:1},{row:4,f:6,n:90},{row:0,f:1,to:.55},{row:2,f:4,n:32},{row:1,f:1,to:0}];
const SAY=['Kotik','Bangarang!','Sir-r-rok','Sirok','Bar-r-rev','Barev','Duvee~','Tibilisiii','Kotik jan!','Vay-vay!']; // на всех языках одинаковые, остальные в i18n (says)
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const cat=$('cat'),head=$('head'),fx=$('fx');
let cs=0,ct=0,cx=0,flip=1,pet=0,woke=0,sayT,said='',taps=0,need=10,show=false;
// Фразы идут по кругу вперемешку; берётся первая, которой хватает места рядом с котом
let bag=[];
function phrase(){
 const h=new Date().getHours(),[a,b]=shown(),s=$('say'),w=$('yard').clientWidth,x=Math.min(cx,w-60),room=Math.max(w-x-62,x-2);
 if(bag.length<4)bag=[L.purr,...SAY,...L.says,...(h>22||h<6?[L.night]:[]),`1 ${symOf(b)} = ${fmt(R[a]/R[b])} ${symOf(a)}`].filter(p=>p!==said).sort(()=>Math.random()-.5);
 s.hidden=false;
 const i=Math.max(0,bag.findIndex(p=>{s.textContent=p;return s.offsetWidth<=room}));
 return said=bag.splice(i,1)[0];
}
function say(t,ms=2200){
 const s=$('say'),w=$('yard').clientWidth,x=Math.min(cx,w-60);
 s.textContent=t;s.hidden=false;
 s.style.left=(x+62+s.offsetWidth<=w?x+62:Math.max(0,x-s.offsetWidth-2))+'px';
 clearTimeout(sayT);sayT=setTimeout(()=>{s.hidden=true},ms);
}
cat.addEventListener('click',()=>{
 if(show||Date.now()-woke<700)return;
 const wake=!pet&&CAT[cs].row===4,left=need-++taps;
 if(wake){cs=(cs+1)%CAT.length;ct=0}
 if(left<=0){taps=0;need=Math.min(20,need+5);surprise();return}
 if(wake)woke=Date.now();
 pet=20;
 say(wake?L.wake:left<4?left+'…':phrase());
});
const pose=(k,row,x,f)=>{cat.style.backgroundPosition=`${-60*k}px ${-45*row}px`;cat.style.transform=`translateX(${x}px) scaleX(${f})`};
function catTick(){
 if(document.hidden||show||su||stack.length)return;
 const w=$('yard').clientWidth-60;
 if(pet){pet--;pose(pet>>2&3,2,Math.min(cx,w)+pet%2,flip);return}
 const a=CAT[cs];let end;
 if('to' in a){const t=a.to*w,d=t-cx,v=a.row===1?7:3;flip=d>0?-1:1;end=Math.abs(d)<=v;cx=end?t:cx+Math.sign(d)*v}
 else end=ct>=a.n;
 pose(Math.floor(ct/a.f)%6,a.row,Math.min(cx,w),flip);
 ct++;if(end){cs=(cs+1)%CAT.length;ct=0}
}

// ---------- сюрпризы: на 10-е нажатие, потом ещё через 15 и дальше через каждые 20, каждый раз другой
const rnd=(a,b)=>a+Math.random()*(b-a),wait=ms=>new Promise(r=>setTimeout(r,ms));
// Рисует в шапке временную деталь и убирает её, когда движение кончилось
function bit(html,css,frames,opt){
 const e=document.createElement('span');e.innerHTML=html;e.style.cssText=css;fx.append(e);
 const a=e.animate(frames,{fill:'both',...opt});
 return a.finished.then(()=>e.remove(),()=>e.remove());
}
const place=()=>{const c=cat.getBoundingClientRect(),h=head.getBoundingClientRect();return{x:c.left-h.left,y:c.top-h.top,w:h.width,h:h.height}};
const move=(x,y,r=0,s=1)=>`translate(${x}px,${y}px) rotate(${r}deg) scaleX(${s})`;
// Рисунки сюрпризов на листе fun.png: место, ширина, высота. Рисует и вписывает сюда tools/art.py
const ART={dance1:[0,32,30],dance2:[33,32,30],dance3:[66,32,30],dance4:[99,32,30],mess1:[132,26,25],mess2:[159,26,25],bowl:[186,26,12],bigbowl:[213,30,11],pasta:[244,30,16],plate:[275,30,16],ball:[306,6,6],khin:[313,14,13],tail:[328,4,5],rose:[333,14,25],bird1:[348,15,25],bird2:[364,15,25],fly1:[380,22,11],fly2:[403,22,11],axo1:[426,21,8],axo2:[448,20,8],axo3:[469,17,11],axo4:[487,17,11],bub:[505,30,30],bub1:[536,5,5],hk1:[542,52,35],hk2:[595,52,35],hk3:[648,52,35],hk4:[701,52,35],hk5:[754,52,35],puck:[807,6,3],fish:[814,11,8],goal:[826,30,28],lamp:[857,5,4],sm0:[863,44,40],sm1:[908,44,40],sm2:[953,44,40],sm3:[998,44,40],sm4:[1043,44,40],fc_calm:[1088,17,13],fc_cough:[1106,17,13],fc_firm:[1124,17,13],fc_suck:[1142,17,13],fc_gulp:[1160,17,13],fc_full:[1178,17,13],fc_itch:[1196,17,13],fc_boom:[1214,17,13],fc_dizzy:[1232,17,13],fc_hic:[1250,17,13],fc_up:[1268,17,13],fc_glad:[1286,17,13],smog1:[1304,40,18],smog2:[1345,27,13],smog3:[1373,15,8],fresh:[1389,13,8],leaf:[1403,7,6],flower1:[1411,6,11],flower2:[1418,6,11],aqi:[1425,24,27],cr1:[1450,45,27],cr2:[1496,45,27],bx:[1542,28,18],beye:[1571,9,3],oops:[1581,37,30],run1:[1619,38,25],run2:[1658,38,25],ms1:[1697,22,8],ms2:[1720,22,8],ms3:[1743,13,15],ms4:[1757,16,16],bang:[1774,7,15],mb1:[1782,23,14],mb2:[1806,23,14],smog4:[1830,11,7],ak0:[1860,44,36],akf1:[1920,44,36],akf2:[1980,44,36],ak1:[2040,44,36],ak2:[2100,44,36],ak3:[2160,44,36],ak4:[2220,44,36],ak5:[2280,44,36],akt1:[2340,44,36],akt2:[2400,44,36],akl1:[2460,44,36],akl2:[2520,44,36],akl5:[2580,44,36],ngs:[2625,13,7],ngsd:[2639,13,7],ngt:[2653,13,7],ngtd:[2667,13,7],geta:[2681,30,4],soy:[2712,11,5],lant:[2724,9,13],sc_look:[2734,15,14],sc_open:[2750,15,14],sc_chew:[2766,15,14],sc_glad:[2782,15,14]},SHEET=2847;
const art=(n,s=3,f=1)=>{const [x,w,h]=ART[n];return`<i class="art" style="width:${w*s}px;height:${h*s}px;background:url(v-b03cc22d20/fun.png) ${-x*s}px 0/${SHEET*s}px auto;transform:scaleX(${f})"></i>`};
const prop=(html,x,y)=>{const e=document.createElement('span');e.innerHTML=html;e.style.cssText=`left:${x}px;top:${y}px`;fx.append(e);return e};
const stage=()=>{const h=head.getBoundingClientRect(),b=$('yard').getBoundingClientRect(),yw=$('yard').clientWidth-60,y=b.bottom-h.top-45;cx=Math.min(cx,yw);cat.style.transform=move(cx,0,0,flip);return{w:h.width,h:h.height,y,yw,ox:b.left-h.left,floor:y+45}};
const talk=(t,ms,left)=>{say(t,ms);if(left!==undefined)$('say').style.left=left+'px'};
const gait=(row,ms)=>{let k=0;return setInterval(()=>{cat.style.backgroundPosition=`${-60*(k++%6)}px ${-45*row}px`},ms)};
// Кот бежит (ряд 1) или идёт (ряд 0) до места и садится
async function dash(to,row=1,v=row?.42:.16){
 const from=cx,g=gait(row,row?60:95);cx=to;flip=to>from?-1:1;cat.style.transform=move(to,0,0,flip);
 await cat.animate([{transform:move(from,0,0,flip)},{transform:move(to,0,0,flip)}],{duration:Math.max(90,Math.abs(to-from)/v)}).finished;
 clearInterval(g);pose(0,2,cx,flip);
}
const jump=(up,ms)=>cat.animate([{transform:move(cx,0,0,flip)},{transform:move(cx,-up,flip*12,flip),easing:'ease-in'},{transform:move(cx,0,0,flip)}],{duration:ms,easing:'ease-out'}).finished;
const FUN={
 async dance(){
  const p=stage(),s=Math.min(4,Math.floor(p.h/31)),e=prop('',(p.w-32*s)/2,p.h-30*s);
  cat.style.visibility='hidden';e.style.transformOrigin='50% 100%';e.style.transition='transform .12s';
  const step=async(n,f,r,ms)=>{e.innerHTML=art('dance'+n,s,f);e.style.transform=`rotate(${r}deg)`;await wait(ms)};
  const notes=setInterval(()=>bit(Math.random()<.5?'♪':'♫',`left:${p.w/2+(Math.random()<.5?-1:1)*rnd(50,120)}px;top:${p.h-50}px;font-size:${rnd(16,26)}px`,[{opacity:1,transform:'none'},{opacity:0,transform:`translate(${rnd(-20,20)}px,-70px) rotate(${rnd(-40,40)}deg)`}],{duration:1200}),240);
  e.innerHTML=art('dance2',s);await e.animate([{transform:`translateY(${30*s}px)`},{transform:'none'}],{duration:260,easing:'ease-out'}).finished;
  for(const f of [1,-1]){
   for(let i=0;i<4;i++)await step(1,i%2?-f:f,i%2?4*f:-4*f,320);
   for(let i=0;i<9;i++)await step(i%2?3:2,1,[3,0,-3,0][i%4],115);
   await step(4,f,-5*f,330);await step(4,f,-2*f,240);await step(4,f,-5*f,420);
  }
  clearInterval(notes);
  await e.animate([{transform:'none'},{transform:`translateY(${31*s}px)`}],{duration:260,easing:'ease-in',fill:'forwards'}).finished;
 },
 async pasta(){
  const p=stage();await dash(4);flip=-1;pose(0,2,cx,flip);
  const mx=p.ox+cx+56,my=p.y+16,x0=p.w-98,e=prop(art('pasta',3),x0,p.floor-47),n=prop(`<svg width="${p.w}" height="${p.h}" fill="none" stroke-linecap="round"><path stroke="#b87a1a" stroke-width="6"/><path stroke="#f0bb45" stroke-width="4"/></svg>`,0,0),paths=n.querySelectorAll('path');
  n.hidden=true;await e.animate([{transform:'translateX(130px)'},{transform:'none'}],{duration:380,easing:'ease-out'}).finished;await wait(250);n.hidden=false;
  for(let i=0;i<=50;i++){
   const t=i/50,x=x0+(mx-14-x0)*t*t,ex=x+44,ey=p.floor-36;let d=`M${mx} ${my}`;
   for(let k=1;k<=24;k++){const u=k/24;d+=`L${(mx+(ex-mx)*u).toFixed(1)} ${(my+(ey-my)*u+Math.sin(u*14+i*1.1)*9*Math.sin(Math.PI*u)).toFixed(1)}`}
   paths.forEach(q=>q.setAttribute('d',d));e.style.left=x+'px';cat.style.transform=move(cx,i%4<2?0:-2,0,flip);
   await wait(48);
  }
  n.remove();e.innerHTML=art('plate',3);jump(8,220);
  await bit(art('ball',3),`left:${mx-9}px;top:${my-22}px`,[{transform:'translate(30px,20px)'},{transform:'translate(16px,-46px) rotate(200deg)',easing:'ease-in'},{transform:'none'},{transform:'translate(0,-16px)',easing:'ease-in'},{transform:'none'},{transform:'translate(2px,14px) scale(.2)'}],{duration:1100,easing:'ease-out'});
  talk('Mamma mia!',1900,cx+66);await wait(1500);
  await e.animate([{transform:'none'},{transform:`translateX(${p.w}px)`}],{duration:420,easing:'ease-in',fill:'forwards'}).finished;
 },
 async khinkali(){
  const p=stage();await dash(Math.round(p.yw*.22),0);flip=-1;pose(0,2,cx,flip);
  cat.style.transformOrigin='50% 100%';let fat=1;
  const body=()=>`translateX(${cx}px) scale(${-fat},${1+(fat-1)*.3})`;
  for(let i=1;i<=5;i++){
   const mx=p.ox+cx+30+24*fat;
   await bit(art('khin',3),`left:${mx-10}px;top:${p.y-14}px`,[{transform:'translateY(-150px)'},{transform:'none',offset:.62},{transform:'translateY(-7px)',offset:.76},{transform:'none',offset:.88},{transform:'translate(-16px,8px) scale(.25)'}],{duration:640,easing:'ease-in'});
   const was=body();fat+=.17;cat.style.transform=body();
   cat.animate([{transform:was},{transform:`translateX(${cx}px) scale(${-fat-.14},${1+(fat-1)*.3-.08})`},{transform:body()}],{duration:240});
   prop(art('tail',3),p.ox+cx+78+i*19,p.floor-15).animate([{transform:`translate(${-i*19}px,-26px)`},{transform:'translate(-6px,-34px) rotate(160deg)'},{transform:'none'}],{duration:330});
   talk(String(i),900,cx+100);await wait(210);
  }
  await wait(350);talk('Gaumarjos!',2000,cx+92);await wait(1300);
  const was=body();fat=1;cat.style.transform=body();
  await cat.animate([{transform:was},{transform:`translateX(${cx}px) scale(-2,1)`},{transform:`translateX(${cx}px) scale(-.8,1.15)`},{transform:`translateX(${cx}px) scale(-1.1,.95)`},{transform:body()}],{duration:560}).finished;
  await wait(250);
 },
 async parrot(){
  const p=stage();await dash(Math.round(p.yw*.12),0);flip=-1;pose(5,0,cx,flip);
  const s=2.5,tx=p.ox+cx+1,ty=p.y-22,e=prop('',0,0);
  const fly=async(x1,y1,x2,y2,f,ms)=>{const n=Math.round(ms/45);for(let i=0;i<=n;i++){const t=i/n;e.innerHTML=art(i%4<2?'fly1':'fly2',s,f);e.style.transform=`translate(${x1+(x2-x1)*t}px,${y1+(y2-y1)*t+Math.sin(t*9)*9*(1-t)}px)`;await wait(45)}};
  const sing=async n=>{for(let i=0;i<n;i++){e.innerHTML=art(i%2?'bird1':'bird2',s);if(i%2===0)bit('♪',`left:${tx+38}px;top:${ty-10}px;font-size:18px`,[{opacity:1,transform:'none'},{opacity:0,transform:`translate(${rnd(10,46)}px,-40px) rotate(${rnd(-30,30)}deg)`}],{duration:900});await wait(170)}e.innerHTML=art('bird1',s)};
  await fly(p.w+10,4,tx,ty+6,1,1500);
  e.style.transform=`translate(${tx}px,${ty}px)`;jump(3,160);
  // каждый пробует говорить на языке друга
  const line=$('st').animate({opacity:.12},{duration:200,fill:'forwards'});
  const chirp=prop(esc(L.purr),tx+44,ty+8);chirp.style.cssText+=';font-size:14px;font-weight:600;white-space:nowrap';await sing(7);chirp.remove();
  talk('Fiu… fiu?',1300);await wait(1500);await sing(3);
  talk(L.pal,1400);await wait(1500);line.cancel();
  const far=p.yw-cx,g=gait(0,95),ms=far/.09,ride=e.animate([{transform:`translate(${tx}px,${ty}px)`},{transform:`translate(${tx+far}px,${ty}px)`}],{duration:ms,fill:'forwards'}),from=cx;
  cx=p.yw;cat.style.transform=move(cx,0,0,flip);
  await cat.animate([{transform:move(from,0,0,flip)},{transform:move(cx,0,0,flip)}],{duration:ms}).finished;clearInterval(g);ride.cancel();
  flip=1;pose(0,2,cx,flip);await fly(tx+far,ty,-60,-30,1,1500);
 },
 async roses(){
  const p=stage(),s=3,mid=Math.round(p.yw*.45);
  talk('?!',700);jump(10,240);await wait(260);
  for(let i=0;i<5;i++){
   const to=Math.round(p.yw*(i%2?rnd(.02,.2):rnd(.8,.98))),side=to>cx?1:-1,x=p.ox+to+(side>0?26:-8);
   const fall=bit(art('rose',s),`left:${x}px;top:0`,[{transform:`translateY(-90px) rotate(${-side*50}deg)`,easing:'ease-in'},{transform:`translateY(${p.h-70}px) rotate(${side*10}deg)`,offset:.62},{transform:`translate(${side*16}px,${p.h-92}px) rotate(${side*60}deg)`,offset:.76,easing:'ease-in'},{transform:`translate(${side*34}px,${p.h+20}px) rotate(${side*110}deg)`}],{duration:1050});
   await dash(to);await jump(rnd(24,40),330);if(i>2)await fall;
  }
  const last=bit(art('rose',s),`left:${p.ox+mid+34}px;top:0`,[{transform:'translateY(-90px) rotate(-30deg)'},{transform:`translateY(${p.y-52}px) rotate(20deg)`}],{duration:900,easing:'ease-in'});
  await dash(mid);flip=-1;pose(0,2,cx,flip);await wait(Math.max(0,120));jump(26,420);await last;
  const held=prop(art('rose',s),p.ox+cx+50,p.y-20);held.style.transform='rotate(78deg)';
  held.animate([{transform:'translateY(-26px) rotate(20deg)'},{transform:'rotate(78deg)'}],{duration:220});
  for(let i=0;i<8;i++){bit('♥',`left:${p.ox+cx+rnd(0,56)}px;top:${p.y-6}px;font-size:${rnd(16,28)}px;color:#e0182d;text-shadow:0 0 2px #fff`,[{opacity:1,transform:'scale(.4)'},{opacity:0,transform:`translate(${rnd(-24,24)}px,-64px)`}],{duration:1200});if(i===1)talk('Sir-r-rok ♥',1700,Math.max(0,cx-96));await wait(230)}
 },
 async porridge(){
  const p=stage(),bx=p.w-96,b=prop(art('bowl',3),bx,p.floor-35);
  b.animate([{transform:'translateX(120px)'},{transform:'none'}],{duration:320,easing:'ease-out'});
  const to=Math.max(0,bx-p.ox-58);await dash(to,0);flip=-1;pose(0,2,cx,flip);await wait(350);
  cat.style.transform=move(cx+34,0,64,-1);
  await cat.animate([{transform:move(cx,0,0,-1)},{transform:move(cx+20,-30,20,-1)},{transform:move(cx+34,0,64,-1)}],{duration:420,easing:'ease-in'}).finished;
  for(let i=0;i<16;i++)bit('',`left:${bx+36}px;top:${p.floor-34}px;width:7px;height:7px;background:${i%3?'#f8e6c4':'#dcbc8c'}`,[{transform:'none'},{transform:`translate(${rnd(-80,50)}px,${rnd(-90,-30)}px)`,easing:'ease-in'},{transform:`translate(${rnd(-110,70)}px,60px)`}],{duration:rnd(600,900),easing:'ease-out'});
  await cat.animate([0,1,2,3].map(i=>({transform:move(cx+34,i%2?2:0,64+(i%2?5:-3),-1)})),{duration:200,iterations:4}).finished;
  cat.style.visibility='hidden';b.remove();
  const s=Math.max(2,Math.floor(p.h/32)),ex=p.w-30*s-20,e=prop('',ex,p.h-32*s),face=n=>{e.innerHTML=`<span style="position:absolute;left:${2*s}px;top:0">${art(n,s)}</span><span style="position:absolute;left:0;top:${21*s}px">${art('bigbowl',s)}</span>`};
  face('mess1');await e.animate([{transform:`translateY(${33*s}px)`},{transform:'none'}],{duration:420,easing:'cubic-bezier(.2,1.4,.5,1)'}).finished;
  const drip=()=>bit('',`left:${ex+14*s}px;top:${p.h-11*s}px;width:${s*2}px;height:${s}px;background:#f8e6c4`,[{transform:'scale(.3)'},{transform:'none',offset:.4,easing:'ease-in'},{transform:`translateY(${s*3}px)`}],{duration:700});
  for(const [n,ms] of [['mess1',900],['mess2',160],['mess1',500],['say',1100],['mess2',160],['mess1',900]]){if(n==='say')talk(L.yum,2200,0);else face(n);drip();await wait(ms)}
  await e.animate([{transform:'none'},{transform:`translateY(${33*s}px)`}],{duration:320,easing:'ease-in',fill:'forwards'}).finished;
 },
 async axolotl(){
  const p=stage();await dash(Math.round(p.yw*.3),0);flip=-1;pose(0,2,cx,flip);
  const s=2.5,x0=p.ox+cx,top=p.y-14,ax=x0+62,line=$('st').animate({opacity:.12},{duration:400,fill:'forwards'});
  // шапка становится аквариумом: вода поднимается, кот всплывает вместе с ней
  const d=[...Array(Math.ceil(p.w/40)+2)].map((_,i)=>`q10 -7 20 0t20 0`).join(''),sea=prop(`<svg width="${p.w+80}" height="${p.h+20}"><path d="M0 8${d}V${p.h+20}H0z" fill="#1e8fe8" fill-opacity=".5"/><path d="M0 8${d}" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="2.5"/></svg>`,0,0);
  let level=p.h+10,goal=top,k=0,held=0;
  const pop=(x,y)=>bit(art('bub1',2),`left:${x}px;top:${y}px`,[{opacity:1,transform:'none'},{opacity:1,transform:`translate(${rnd(-8,8)}px,${level-y}px)`}],{duration:rnd(700,1100)});
  const tick=setInterval(()=>{
   k++;level+=Math.max(-3.4,Math.min(5,(goal-level)*.16));sea.style.transform=`translate(${-(k*1.6%40)}px,${level-8}px)`;
   if(held){held=Math.min(1,held+.04);cat.style.transform=move(cx,top-22-p.y-6*held+Math.sin(k*.12)*3,Math.sin(k*.09)*14*held,-1);return}
   const y=Math.min(0,level-22-p.y);
   if(y<0){cat.style.backgroundPosition=`${-60*((k>>2)%6)}px 0`;cat.style.transform=move(cx,y+Math.sin(k*.2)*2,Math.sin(k*.13)*5,-1)}
   if(k%9===0&&level<p.y)pop(rnd(10,p.w-20),p.h-12);
  },40);
  try{
   const e=prop('',0,0),y=top+20,swim=async(x1,x2,y1,y2,f,ms)=>{const n=Math.round(ms/40);for(let i=0;i<=n;i++){const u=i/n;e.innerHTML=art(i%8<4?'axo1':'axo2',s,f);e.style.transform=`translate(${x1+(x2-x1)*u}px,${y1+(y2-y1)*u+Math.sin(u*10)*3}px)`;await wait(40)}};
   const words=(w,x,y)=>{const q=prop(esc(w),x,y);q.style.cssText+=';font-size:14px;font-weight:600;white-space:nowrap';return q};
   await wait(1300);
   await swim(p.w+10,-60,y+4,y+10,1,2100);await swim(-60,ax-6,y+10,y,-1,1500);
   const face=(n,dy=0)=>{e.innerHTML=art('axo'+n,s);e.style.transform=`translate(${ax}px,${y-6+dy}px)`};
   face(3);await wait(450);
   const one=words(L.bul[0],ax+17*s+4,y+2);for(let i=0;i<6;i++){face(i%2?3:4);await wait(170)}
   await wait(300);const two=words(L.bul[1],x0+62,p.y-34);await wait(1500);one.remove();two.remove();
   // пузырь для друга: ловит кота и держит его, пока вода уходит
   const b=prop(art('bub',s),x0-3,top-36);
   await b.animate([{transform:`translate(${ax-x0-14}px,${y-top+12}px) scale(.05)`},{transform:`translate(${ax-x0-10}px,${y-top+2}px) scale(.35)`,offset:.6},{transform:'none'}],{duration:900,easing:'ease-in-out'}).finished;
   held=.01;pose(0,2,cx,flip);const sway=setInterval(()=>{b.style.transform=`translateY(${-6*held+Math.sin(k*.12)*3}px)`},40);
   for(let i=0;i<4;i++){face(i%2?3:4);await wait(150)}
   await swim(ax,p.w+20,y,y+4,-1,1100);goal=p.h+14;await wait(1900);
   clearInterval(sway);clearInterval(tick);
   b.animate([{opacity:1},{opacity:0,transform:b.style.transform+' scale(1.35)'}],{duration:130,fill:'forwards'});
   for(let i=0;i<8;i++){const g=i*Math.PI/4;bit(art('bub1',2),`left:${x0+26}px;top:${p.y-20}px`,[{opacity:1,transform:`translate(${Math.cos(g)*34}px,${Math.sin(g)*34}px)`},{opacity:0,transform:`translate(${Math.cos(g)*62}px,${Math.sin(g)*62}px)`}],{duration:420})}
   const from=cat.style.transform;cat.style.transform=move(cx,0,0,flip);
   await cat.animate([{transform:from,easing:'ease-in'},{transform:move(cx,0,0,flip),offset:.55},{transform:move(cx,-9,0,flip),offset:.75},{transform:move(cx,0,0,flip)}],{duration:520}).finished;
   // отряхивается
   for(let i=0;i<14;i++)bit('',`left:${x0+28}px;top:${p.y+16}px;width:5px;height:5px;background:#4db1ff`,[{transform:'none'},{transform:`translate(${rnd(-60,60)}px,${rnd(-46,-10)}px)`,easing:'ease-in'},{transform:`translate(${rnd(-80,80)}px,40px)`}],{duration:rnd(500,800),delay:i*25,easing:'ease-out'});
   await cat.animate([0,1,2,3].map(i=>({transform:move(cx+(i%2?2:-2),0,i%2?5:-5,flip)})),{duration:130,iterations:6}).finished;await wait(200);
  }finally{clearInterval(tick);line.cancel()}
 },
 async hockey(){
  const p=stage(),s=3,gx=p.w-88,iy=p.h-10,free=50*s,line=$('st').animate({opacity:.12},{duration:300,fill:'forwards'});
  const ice=prop('',0,iy);ice.style.cssText+=`;width:${p.w}px;height:12px;background:linear-gradient(#fff,#c4e0f8 80%)`;
  const goal=prop(art('goal',s)+`<span style="position:absolute;left:${11*s}px;top:${-2*s}px">${art('lamp',s)}</span>`,gx,iy+3-27*s);
  const e=prop('',0,iy+4-34*s),puck=prop('',0,0);let x=-52*s;
  const put=(n,dy=0,r=0)=>{e.innerHTML=art('hk'+n,s);e.style.transform=`translate(${x}px,${dy}px) rotate(${r}deg)`};
  const fly=async(ms,...q)=>{const k=q.map(([a,b,offset,easing='linear'])=>({transform:`translate(${a}px,${b}px)`,easing,...(offset?{offset}:{})}));puck.style.transform=k.at(-1).transform;await puck.animate(k,{duration:ms}).finished};
  const shout=(t,left,top,size,ms)=>bit(esc(t),`left:${left}px;top:${top}px;font-size:${size}px;font-weight:800;white-space:nowrap`,[{opacity:0,transform:'scale(.5)'},{opacity:1,transform:'none',offset:.2},{opacity:1,transform:'translateY(-6px)',offset:.75},{opacity:0,transform:'translateY(-16px)'}],{duration:ms});
  // шапка замерзает, и кота уносит
  ice.animate([{transform:`translateX(${-p.w}px)`},{transform:'none'}],{duration:420,easing:'ease-out'});
  goal.animate([{transform:'translateX(110px)'},{transform:'none'}],{duration:520,delay:200,fill:'backwards',easing:'ease-out'});
  await wait(330);talk('?!',600);cat.style.backgroundPosition='-60px -45px';
  await cat.animate([{transform:move(cx,-4,0,flip)},{transform:move(cx+8,-16,-24,flip),offset:.25},{transform:move(cx-6,-4,-90,flip),offset:.45},{transform:move(-110,-4,-450,flip)}],{duration:950,easing:'ease-in'}).finished;
  cat.style.visibility='hidden';await wait(150);
  // возвращается в форме и ведёт шайбу
  puck.innerHTML=art('puck',s);let row=0;const fans=setInterval(()=>shout(L.hk[0],row%2?free:Math.max(free,gx-60),50+row++%3*17,13,900),330);
  try{
   for(let i=0;i<=26;i++){x=-52*s+(52*s+2)*Math.sin(i/26*Math.PI/2);put(i%8<4?1:2);puck.style.transform=`translate(${x+123+Math.sin(i*.8)*9}px,${iy-2}px)`;await wait(38)}
   const px=x+126,y=iy-2,shot=async()=>{put(3);await wait(420);put(4)};
   // первый бросок: штанга, а потом шлем
   await shot();await fly(150,[px,y],[gx+6,iy-46]);clearInterval(fans);
   goal.animate([0,1,2,3].map(i=>({transform:`translateX(${i%2?3:-2}px)`})),{duration:90,iterations:4});shout(L.hk[1],gx-60,iy-24,16,1000);
   await fly(620,[gx+6,iy-46,0,'ease-out'],[gx/2+50,-12,.5,'ease-in'],[x+76,iy-92]);
   put(1,3,-9);for(let i=0;i<5;i++)bit('✦',`left:${x+72}px;top:${iy-94}px;font-size:14px;color:#ffe066`,[{opacity:1,transform:'none'},{opacity:0,transform:`translate(${rnd(-46,46)}px,${rnd(-34,6)}px)`}],{duration:520});
   await fly(520,[x+76,iy-92,0,'ease-out'],[x+110,iy-112,.35,'ease-in'],[px,y,.8],[px,y-8,.9],[px,y]);put(1);await wait(330);
   // второй: в ворота
   await shot();await fly(130,[px,y],[gx+34,iy-26]);
   goal.style.transformOrigin='24% 100%';goal.animate([{transform:'none'},{transform:'scaleX(1.16)',offset:.25},{transform:'scaleX(.97)',offset:.55},{transform:'none'}],{duration:420});
   bit('',`left:${gx-14}px;top:${iy-128}px;width:110px;height:110px;border-radius:50%;background:radial-gradient(#ff2b2bcc,#ff2b2b00 68%)`,[{opacity:0},{opacity:1},{opacity:0}],{duration:260,iterations:9});
   fly(260,[gx+34,iy-26,0,'ease-in'],[gx+38,y]);shout(L.hk[2],free-4,44,23,1900);
   // болельщики бросают на лёд рыбу
   const fish=[...Array(9)].map((_,i)=>{const f=prop(art('fish',s,i%2?1:-1),i<3?8+i*46+rnd(-5,5):free-10+(i-3)*(p.w-free-28)/6+rnd(-6,6),iy-17);f.animate([{transform:`translateY(-190px) rotate(${rnd(-220,220)}deg)`,easing:'ease-in'},{transform:'none',offset:.6},{transform:'translateY(-14px) rotate(14deg)',offset:.75},{transform:'none',offset:.88},{transform:'none'}],{duration:rnd(700,900),delay:350+i*130,fill:'backwards'});return f});
   for(let i=0;i<5;i++){for(const d of [0,-8,-12,-8]){put(5,d);await wait(75)}if(i===2)shout(L.hk[3],free,iy-47,14,2300)}
   put(5);await wait(900);
   const off=(q,d)=>q.animate([{transform:'none'},{transform:`translateX(${d}px)`}],{duration:520,easing:'ease-in',fill:'forwards'}).finished;
   puck.remove();const away=[ice,goal,...fish].map(q=>off(q,p.w+20)),from=x;
   for(let i=0;i<=13;i++){x=from-(52*s+10)*(i/13)**2;put(5);await wait(38)}
   await Promise.all(away);
  }finally{clearInterval(fans);line.cancel()}
  // одну рыбку уносит с собой
  const to=Math.round(p.yw*.3),ms=(to+70)/.16;cx=-70;pose(0,0,cx,-1);cat.style.visibility='';
  const bite=prop(art('fish',2),p.ox+to+46,p.y+11);bite.animate([{transform:`translateX(${-70-to}px)`},{transform:'none'}],{duration:ms});
  await dash(to,0);await wait(260);jump(10,260);
  await bite.animate([{transform:'none'},{transform:'translate(-4px,-14px) rotate(-40deg)'},{transform:'translate(-6px,2px) scale(.1)'}],{duration:380,fill:'forwards'}).finished;await wait(300);
 },
 async smog(){
  // кот-фильтр: вдыхает смог, раздувается, чихает чистым воздухом
  const p=stage(),s=3,line=$('st').animate({opacity:.12},{duration:300,fill:'forwards'}),HOT=['#6fe09a','#e2bd4b','#e68a44','#ff6b6c','#b794e6','#d9748f'],FY=[12,11,10,9,6];
  const haze=prop('',0,0);haze.style.cssText+=`;width:${p.w}px;height:${p.h}px;background:linear-gradient(#5d5b56e6,#8b887fcc)`;
  const x0=Math.round(p.w/2-22*s-26),y0=p.h-40*s,yard=prop('',0,0),e=prop('',x0,y0);e.style.transformOrigin='50% 60%';
  const sensor=()=>prop(art('aqi',s)+'<span style="position:absolute;left:6px;top:12px;width:60px;height:30px;display:flex;align-items:center;justify-content:center"><b style="font:800 19px/1 sans-serif;white-space:nowrap;flex:none">287</b></span>',p.w-24*s-12,p.h-27*s-2);
  let fat=0;
  const meter=n=>{led.textContent=Math.round(n);led.style.color=HOT[levelOf(n)]};
  const put=(b,f)=>{fat=b;e.innerHTML=art('sm'+b,s)+`<span style="position:absolute;left:${14*s}px;top:${FY[b]*s}px">${art('fc_'+f,s)}</span>`;e.querySelector('span i').style.filter='none'};
  const mouth=()=>[x0+22*s,y0+(FY[fat]+9)*s];
  const swell=()=>e.animate([{transform:'none'},{transform:'scale(1.1,.94)'},{transform:'scale(.97,1.04)'},{transform:'none'}],{duration:260});
  // чем больше пылинок и туч, тем темнее; всё это потом уйдёт коту в рот
  const speck=(x,y,to,ms)=>bit('',`left:${x}px;top:${y}px;width:${s}px;height:${s}px;background:${Math.random()<.5?'#5a5852':'#a3a097'}`,to,{duration:ms,easing:'ease-in'});
  const puff=(x,y,dx)=>bit(art('smog3',2),`left:${x-14}px;top:${y-8}px`,[{opacity:.9,transform:'scale(.3)'},{opacity:0,transform:`translate(${dx}px,-26px) scale(1.2)`}],{duration:800,easing:'ease-out'});
  const sky=[[1,-24,-8],[2,.27*p.w,4],[1,.44*p.w,-12],[2,.8*p.w,2],[3,.17*p.w,44],[2,-14,60],[1,.62*p.w,14],[3,.58*p.w,56],[3,.02*p.w,38]].map(([n,x,y],i)=>{
   const c=prop(art('smog'+n,s),x,y),side=x+20*s<p.w/2?-1:1;c.style.opacity=.93;c.animate([{transform:`translateX(${side*(p.w/2+130)}px)`},{transform:'none'}],{duration:950+i%3*200,delay:i*55,fill:'backwards',easing:'ease-out'});
   return{c,x:x+(n===1?20:n===2?13:7)*s,y:y+8*s,drift:c.firstChild.animate([{transform:'none'},{transform:`translateX(${-side*9}px)`}],{duration:1500,iterations:Infinity,direction:'alternate',easing:'ease-in-out'})}});
  const box=sensor(),led=box.querySelector('b');led.style.transform=`scale(${Math.min(1,50/led.offsetWidth)})`; // и при крупном шрифте телефона число внутри экранчика
  try{
   haze.animate([{opacity:0},{opacity:1}],{duration:1300});box.animate([{transform:`translateY(${30*s}px)`},{transform:'none'}],{duration:350,easing:'ease-out'});
   for(let i=0;i<=24;i++){meter(34+253*(i/24)**2);if(i===10||i===17){puff(p.ox+cx+(flip<0?56:4),p.y+14,-flip*22);cat.animate([0,1,2,3].map(k=>({transform:move(cx+(k%2?2:-2),0,k%2?6:-3,flip)})),{duration:110,iterations:3})}await wait(56)}
   // засучил рукава
   cat.style.visibility='hidden';put(0,'cough');await e.animate([{transform:`translateY(${31*s}px)`},{transform:'none'}],{duration:260,easing:'ease-out'}).finished;
   for(let i=0;i<2;i++){put(0,'cough');puff(...mouth(),i?26:-26);swell();await wait(270);put(0,'calm');await wait(110)}
   put(0,'firm');await wait(380);put(0,'suck');
   // вдох: тучи по одной в рот, с каждой он толще
   const N=56,order=[...sky].sort((a,b)=>Math.hypot(a.x-p.w/2,a.y-90)-Math.hypot(b.x-p.w/2,b.y-90)),pale=haze.animate([{opacity:1},{opacity:0}],{duration:N*45,fill:'forwards'});
   for(let i=0;i<=N;i++){
    const t=i/N,b=Math.min(4,Math.floor(t*4.99)),[mx,my]=mouth();
    if(b!==fat){put(b,'suck');swell()}
    if(i%6===0&&order.length&&i<N-6){const q=order.shift();q.drift.cancel();q.c.animate([{opacity:.93,transform:'none'},{opacity:.93,transform:`translate(${(mx-q.x)*.55}px,${(my-q.y)*.4}px) scale(.8,.6) rotate(${q.x<mx?14:-14}deg)`,offset:.6},{opacity:.8,transform:`translate(${mx-q.x}px,${my-q.y}px) scale(.06)`}],{duration:520,easing:'ease-in',fill:'forwards'}).finished.then(()=>q.c.remove(),()=>{})}
    if(i<N-6)for(let k=0;k<2;k++){const a=rnd(0,Math.PI*2),x=mx+Math.cos(a)*rnd(90,190),y=my+Math.sin(a)*rnd(40,100);speck(x,y,[{opacity:0,transform:'none'},{opacity:1,offset:.25},{opacity:1,transform:`translate(${mx-x}px,${my-y}px)`}],rnd(300,480))}
    meter(287-279*Math.min(1,t*1.04));e.style.transform=`translateX(${(i%2?1:-1)*(.5+t)}px)`;await wait(45);
   }
   e.style.transform='';put(4,'full');swell();await wait(420);
   // всплыл, как шарик, и тут последняя пылинка садится на нос
   e.style.transform='translateY(-9px)';e.animate([{transform:'none'},{transform:'translateY(-9px)'}],{duration:500,easing:'ease-in-out'});
   const [nx,ny]=[x0+21.5*s,y0+(FY[4]+4)*s-9],dust=prop('',nx,ny);dust.style.cssText+=`;width:${s+1}px;height:${s+1}px;background:#3f3d39;box-shadow:0 0 0 1px #fff8`;
   await dust.animate([{transform:'translate(26px,-60px)'},{transform:'translate(-18px,-40px)'},{transform:'translate(14px,-20px)'},{transform:'none'}],{duration:850,easing:'ease-in-out'}).finished;
   put(4,'itch');talk(L.smog[0],900,-8);$('say').style.top='-14px';
   await e.animate([{transform:'translateY(-9px)'},{transform:'translateY(-11px) scale(1.03)'},{transform:'translateY(-9px) scale(.99)'},{transform:'translateY(-13px) scale(1.07)'}],{duration:850}).finished;
   // апчхи: летает, как сдувающийся шарик, а вылетает уже чистое
   dust.remove();$('say').hidden=true;put(4,'boom');
   bit(`<b style="font-weight:900">${esc(L.smog[1])}</b>`,`left:0;top:${p.h/2-26}px;width:${p.w}px;z-index:1;display:flex;justify-content:center;font-size:40px;white-space:nowrap;color:#fff;text-shadow:${[[2,0],[-2,0],[0,2],[0,-2],[2,2],[-2,2],[2,-2],[-2,-2],[0,4]].map(([x,y])=>`${x}px ${y}px 0 #1b2b22`)}`,[{opacity:0,transform:'scale(.3)'},{opacity:1,transform:'scale(1.1) rotate(-4deg)',offset:.15},{opacity:1,transform:'scale(1) rotate(-4deg)',offset:.7},{opacity:0,transform:'scale(1.2) rotate(-4deg)'}],{duration:1000});
   const word=fx.lastChild.firstChild;word.style.transform=`scale(${Math.min(1,(p.w-16)/word.offsetWidth)})`; // крупный шрифт телефона
   head.animate([0,1,2,3].map(i=>({transform:`translate(${i%2?2:-2}px,${i%2?-2:2}px) scale(1.04)`})),{duration:100,iterations:3});
   const F=54,grown=[];
   for(let i=0;i<=F;i++){
    const t=i/F,k=1-t,x=Math.sin(t*Math.PI*4)*(p.w/2-46)*Math.min(1,t*5)*Math.min(1,k*4)+26*Math.min(1,t*3)*k,y=-9-Math.abs(Math.sin(t*Math.PI*3))*30*k+Math.cos(t*Math.PI*6)*14*Math.min(1,t*6)*k,b=Math.max(0,4-Math.floor(t*5.2));
    if(b!==fat)put(b,'boom');
    e.style.transform=`translate(${x}px,${y+9*t}px) rotate(${1080*t*(2-t)}deg) scale(${1-.22*Math.sin(t*Math.PI)})`;
    const ox=x0+22*s+x,oy=y0+22*s+y;
    if(i<F-4){bit(i%3?art('leaf',2):art('fresh',2),`left:${ox-8}px;top:${oy-8}px`,[{opacity:1,transform:`scale(.6) rotate(${rnd(0,360)}deg)`},{opacity:1,offset:.6},{opacity:0,transform:`translate(${rnd(-46,46)}px,${rnd(-10,56)}px) rotate(${i%3?rnd(-200,500):0}deg)`}],{duration:rnd(800,1300),easing:'ease-out'});
     if(i%2)bit('✦',`left:${ox}px;top:${oy}px;font-size:${rnd(12,20)}px;color:#fff;text-shadow:0 0 2px #1f7a3c`,[{opacity:1,transform:'none'},{opacity:0,transform:`translate(${rnd(-60,60)}px,${rnd(-50,30)}px) rotate(90deg)`}],{duration:700})}
    // где пролетел, вырос цветок
    if(i>5&&i%5===0&&grown.length<8){const g=grown.length,f=document.createElement('span');f.innerHTML=art('flower'+(1+g%2),2.5);f.style.cssText=`position:absolute;left:${[.02,.62,.13,.2,.68,.57,.075,.265][g]*p.w}px;top:${p.h-27-(g%3)*2}px;transform-origin:50% 100%`;yard.append(f);f.animate([{transform:'scale(0)'},{transform:'scale(1.25)',offset:.7},{transform:'none'}],{duration:380});grown.push(f)}
    if(i%9===0)meter(8-i/F*3);await wait(36);
   }
   // приземлился
   e.style.transform='';put(0,'dizzy');e.animate([{transform:'translateY(-26px)',easing:'ease-in'},{transform:'none',offset:.45},{transform:'scale(1.12,.86)',offset:.6},{transform:'none'}],{duration:420});await wait(800);
   // ик: крошечное облачко смога, и оно отправляется обратно
   put(0,'calm');await wait(260);put(0,'hic');swell();const [mx,my]=mouth(),oops=prop(art('smog3',2),mx-15,my-8),up='translate(24px,-34px)';oops.style.transform=up;meter(19);
   await oops.animate([{transform:'scale(.2)'},{transform:up}],{duration:420,easing:'ease-out'}).finished;put(0,'up');await wait(520);
   put(0,'gulp');await oops.animate([{transform:up},{transform:'translate(0,2px) scale(.1)'}],{duration:200,easing:'ease-in',fill:'forwards'}).finished;oops.remove();meter(5);
   put(0,'glad');swell();for(let i=0;i<6;i++)bit('✦',`left:${x0+rnd(20,110)}px;top:${y0+rnd(30,80)}px;font-size:${rnd(12,20)}px;color:#fff;text-shadow:0 0 2px #1f7a3c`,[{opacity:0,transform:'scale(.3)'},{opacity:1,transform:'none'},{opacity:0,transform:'scale(.3) rotate(90deg)'}],{duration:700,delay:i*150});
   for(const f of grown)f.animate([{transform:'rotate(-7deg)'},{transform:'rotate(7deg)'}],{duration:500,iterations:3,direction:'alternate',easing:'ease-in-out'});
   await wait(1300);
   const off=(q,d)=>q.animate([{transform:'none'},{transform:`translateY(${d}px)`}],{duration:300,easing:'ease-in',fill:'forwards'}).finished;
   await Promise.all([off(e,31*s),off(box,30*s),off(yard,40)]);
  }finally{line.cancel();$('say').style.top='';for(const q of sky)q.drift.cancel()}
 },
 async sushi(){
  // суши-бар: коту принесли нигири, прилетел попугай; чокнулись кусочками, макнули в соус, съели.
  // Всё на одном холсте, точка — пиксель кота. u — расстояние от середины, k — чья сторона: 1 кот слева, -1 попугай справа
  const p=stage(),s=3,W=Math.ceil(p.w/s),H=Math.ceil(p.h/s),m=W>>1,top=H-10,ny=Math.max(0,top-36),mark=prop(art('ngs'),0,0),pic=new Image();
  pic.src=getComputedStyle(mark.firstChild).backgroundImage.slice(5,-2);mark.remove();
  const e=prop(`<canvas width="${W}" height="${H}" style="display:block;width:${W*s}px;height:${H*s}px;image-rendering:pixelated"></canvas>`,0,0),g=e.firstChild.getContext('2d');
  const box=(c,x,y,w,h)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h)};
  // рисунок с листа: середина cx, верх y, f -1 — отражён; строки с r0 по r1; сколько откушено слева (bite) в долях
  const put=(n,cx,y,f=1,r0=0,r1=ART[n][2],bite=0)=>{const [X,w]=ART[n],b=Math.round(w*bite);if(b>=w)return;g.save();g.translate(Math.round(cx-w/2)+(f<0?w:0),Math.round(y)+r0);g.scale(f,1);g.drawImage(pic,X+b,r0,w-b,r1-r0,b,0,w-b,r1-r0);g.restore()};
  const line=(c,x0,y0,x1,y1,w=1)=>{const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0),1),o=w>>1;for(let i=0;i<=n;i++)box(c,x0+(x1-x0)*i/n-o,y0+(y1-y0)*i/n-o,w,w)};
  // крыло попугая от плеча до кончика: сверху тёмное, книзу светлеет, край белый и зубчиками, как у него на спине
  const wing=(x0,y0,x1,y1)=>{const L=Math.hypot(x1-x0,y1-y0)||1,dx=(x1-x0)/L,dy=(y1-y0)/L,nx=dx<0?dy:-dy,ny=dx<0?-dx:dx;
   for(let i=0;i<=L*2;i++){const a=i/2,q=a/L,w=q<.35?4+q*8:7-(q-.35)*5.4,cut=(Math.floor(a)%4===3?1:0);for(let j=0;j<(w-cut)*2;j++){const v=j/2/w;box(v<.24?'#5b5c68':v<.52?'#83848f':v<.76?'#c3c4cb':'#ffffff',x0+dx*a+nx*(j/2-1.5),y0+dy*a+ny*(j/2-1.5),1,1)}}};
  const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t),seg=(t,a,b)=>ease((t-a)/(b-a));
  // дорожка: [время, значения…], между ними плавно
  const along=(K,t)=>{let i=0;while(i<K.length-1&&t>=K[i+1][0])i++;const a=K[i],b=K[i+1]||a;return a.slice(1).map((v,j)=>v+(b[j+1]-v)*seg(t,a[0],b[0]))};
  // кончик палочек (u, y) и лапа (u, y), y от стойки вверх
  const hold=(mu,my,hu,hy)=>[[3.9,26,9,29,9],[4.35,17,-14,29,-7],[5,17,-14,29,-7],[5.4,8,-5,21,-9],[5.65,8,-5,21,-9],[6.1,11,-14,24,-7],[6.5,16,-15,28,-7],[6.68,6,-15,19,-7],[6.8,6,-15,19,-7],[6.98,9,-15,22,-7],[7.75,9,-15,22,-7],[8.2,20,-13,31,-10],[8.45,20,-4,31,-6],[8.6,20,-7,31,-7],[8.75,20,-4,31,-6],[9.2,20,-13,29,-8],[9.65,mu,my,hu,hy],[11.3,mu,my,hu,hy],[11.7,17,-9,28,-6],[12.1,26,9,29,9]];
  const side=[{k:1,n:'ngs',c:'#b2b8c8',tip:'#d6dbe6',stick:'#f2c879',sh:30,K:hold(26,-9,16,-5)},{k:-1,n:'ngt',stick:'#ff7d6b',sh:33,K:hold(23,-10,16,-4)}];
  const PICK=5.5,HIT=6.68,DIP=8.45,BITE=[9.75,10.45,11.1],END=13.2,flakes=[...Array(12)].map((_,i)=>[i/12*6.28+rnd(-.2,.2),rnd(14,30)]);
  const planks=['#4a2430','#43202c'];
  const draw=t=>{
   // стена, занавески, фонари
   for(let y=0;y<H;y+=6)box(planks[y/6&1],0,y,W,6);
   for(const x of [9,W-10]){const y=ny+2,l=g.createRadialGradient(x,y+6,1,x,y+6,22);l.addColorStop(0,`rgba(255,190,90,${.5+Math.sin(t*2+x)*.05})`);l.addColorStop(1,'rgba(255,190,90,0)');g.fillStyle=l;g.fillRect(x-22,y-16,44,44)}
   box('#2a1a18',0,0,W,ny+2);
   for(const x of [9,W-10])put('lant',x+.5,ny+1+Math.round(Math.sin(t*1.7+x)*.6));
   const nw=Math.min(13,Math.floor((W-44)/6)),nn=Math.floor((W-44)/nw);
   for(let i=0;i<nn;i++){const x=(W-nw*nn>>1)+i*nw,h=9+Math.round(Math.sin(t*1.6+i*.9)*.7);box(i&1?'#2f4a94':'#36549f',x,ny+1,nw-1,h);if(nw>8){const q=x+(nw>>1);box('#eef2ff',q-3,ny+5,4,2);box('#eef2ff',q-2,ny+4,2,4);box('#eef2ff',q+2,ny+4,1,4);box('#eef2ff',q+1,ny+5,1,2)}}
   // кто сидит: кот входит слева, попугай прилетает
   const come=seg(t,.35,1.3),walk=t<1.3?Math.abs(Math.sin(t*11))*2:0,lean=seg(t,6.55,6.7)*(1-seg(t,6.9,7.3))*2,nod=seg(t,3.35,3.5)*(1-seg(t,3.6,3.8))*2,joy=t>11.3?Math.abs(Math.sin((t-11.3)*7))*2:0,chew=(t>BITE[0]+.1&&t<11.3)?Math.round(Math.abs(Math.sin(t*13))):0;
   const cx=m-35-(1-come)*(m-14)+lean,cy=top-22-walk+nod-joy;
   const mouth=BITE.some(b=>t>b-.28&&t<b),done=t>BITE[2],bit=BITE.filter(b=>t>=b).length;
   line('#7a8094',cx-9,top+1,cx-12,top-4+Math.sin(t*3)*1.5,3);line('#7a8094',cx-12,top-4+Math.sin(t*3)*1.5,cx-13+Math.sin(t*3),top-9,3);
   box('#b2b8c8',cx-5,cy+12,11,3);box('#b2b8c8',cx-6,cy+15,13,H-cy);box('#d6dbe6',cx-2,cy+14,6,H-cy);
   put(mouth?'sc_open':done?'sc_glad':bit?'sc_chew':t>6.6&&t<7.7?'sc_glad':'sc_look',cx+.5,cy+(bit&&!done?chew:0));
   const bx=m+35,by=top-17;
   if(t>2.2&&t<3.1){const q=(t-2.2)/.9,z=1-(1-q)**2;put(Math.floor(t*11)&1?'fly1':'fly2',bx+(1-z)*(m+10),by+4-(1-z)*16+Math.sin(q*9)*3*(1-q))}
   else if(t>=3.1&&t<12.35){const sing=t>3.1&&t<3.9&&Math.floor(t*6)&1,y=by+nod-joy+(bit&&!done?chew:0)-(t<3.25?1:0);put(mouth||sing?'bird2':'bird1',bx-lean+.5,y,-1);if(bit&&!mouth&&(done||Math.floor(t*6)&1)){box('#fff07a',bx-lean-3,y+5,1,1);box('#5b5c68',bx-lean-4,y+5,2,1)}}
   else if(t>=12.35){const q=(t-12.35)/.8;put(Math.floor(t*12)&1?'fly1':'fly2',bx-q*20,by+4-q*q*50)}
   // лапы, палочки и кусочки на них; пока лапа ниже края, её закрывает стойка
   const paws=under=>{if(t>3.9&&t<12.1)for(const o of side){
    const [u,y,h0,hy]=along(o.K,t),hu=o.c?h0:Math.min(h0,26);if(hy>-4!==under)continue;
    const on=t>=PICK&&bit<3,ate=on?BITE.reduce((a,b)=>a+seg(t,b,b+.12),0)/3*13:0,x=m-o.k*(u+ate),Y=top+y,hx=m-o.k*(hu+ate),hY=top+hy,gap=on?0:t>4.4&&t<5&&Math.floor(t*9)&1?0:2;
    const far=Math.hypot(x-hx,Y-hY)||1,back=o.c?3:0,bx=hx-(x-hx)/far*back,by=hY-(Y-hY)/far*back,tx=x+(on?o.k*(bit*2.2-2):0);
    const sx=m-o.k*(o.sh-lean);if(o.c)line(o.c,sx,top-5-joy,hx,hY,3);else wing(sx,top-7-joy,hx,hY-1);line(o.stick,bx,by-1,on?tx+o.k*2:x,Y-gap);
    if(on)put(o.n+(t>DIP?'d':''),x,Y-3,o.k,0,7,bit/3);
    line(o.stick,bx,by+1,tx,Y+(on?1:gap));if(o.c)box(o.tip,hx-1,hY-1,3,3);else{box('#83848f',hx-1,hY-2,1,3);box('#c3c4cb',hx+1,hY-1,1,3);box('#ffffff',hx-1,hY+1,1,2)}
   }};
   paws(true);
   // стойка
   box('#e2ae6f',0,top,W,3);box('#b87d45',0,top+3,W,1);box('#8b5433',0,top+4,W,H);for(let x=m%14;x<W;x+=14)box('#74432a',x,top+4,1,H);
   // приносят: дощечка с нигири, за ней мисочки
   const t0=(1-seg(t,1.4,2))*(W-m+20),stop=t>2&&t<2.12?1:0;
   if(t>1.4){put('geta',m+t0-stop,top-1);for(const o of side)if(t<PICK)put(o.n,m-o.k*8+t0-stop,top-8)}
   const bowl=(r0,r1)=>side.forEach((o,i)=>{const a=1.65+i*.15;if(t>a)put('soy',m-o.k*20+(1-seg(t,a,a+.55))*(W-m+30),top-2+(t>DIP&&t<DIP+.12?1:0),1,r0,r1)});
   bowl(0,2);
   paws(false);
   bowl(2,5);
   // капли соуса
   for(const o of side)for(let i=0;i<3;i++){const a=DIP+.35+i*.22,q=t-a;if(q>0&&q<.3)box('#5e2e14',m-o.k*(20+i-1),top-6+q*q*70,1,2)}
   // искры
   const q=t-HIT;if(q>0&&q<.5)flakes.forEach(([a,v],i)=>{const r=10+v*q*(1.4-q),z=i%3||q>.3?1:2;box(i&1?'#ffffff':'#ffe066',m+Math.cos(a)*r,top-15+Math.sin(a)*r*.8,z,z)});
  };
  const cue=[[3.25,()=>note(m+27)],[3.55,()=>note(m+31)],[HIT,()=>bit('Kanpai!',`left:0;width:${p.w}px;text-align:center;top:${(ny+10)*s}px;font:800 19px/1 sans-serif;color:#fff;text-shadow:0 0 3px #2a1018,0 0 3px #2a1018`,[{opacity:0,transform:'scale(.3)'},{opacity:1,transform:'scale(1.15)',offset:.12},{opacity:1,transform:'none',offset:.2},{opacity:1,transform:'none',offset:.85},{opacity:0,transform:'translateY(-6px)'}],{duration:1500})],...[11.35,11.6,11.85,12.1].map((a,i)=>[a,()=>heart(i&1?m+26:m-28)])];
  const up=(c,x,color)=>bit(c,`left:${x*s}px;top:${(top-26)*s}px;font-size:17px;color:${color}`,[{opacity:1,transform:'none'},{opacity:0,transform:`translate(${rnd(-14,14)}px,-34px)`}],{duration:1000}),note=x=>up('♪',x,'#fff'),heart=x=>up('♥',x,'#ff7d9c');
  await pic.decode();draw(0);
  e.animate([{opacity:0},{opacity:1}],{duration:450});await dash(-p.ox-70);cat.style.visibility='hidden';
  const T=performance.now();for(let t;(t=(performance.now()-T)/1000)<END;){while(cue.length&&t>=cue[0][0])cue.shift()[1]();draw(t);await new Promise(requestAnimationFrame)}
  cat.style.visibility='';e.animate([{opacity:1},{opacity:0}],{duration:500,fill:'forwards'});await dash(24,0);
 },
 async box(){
  // мышка ползёт, кот в бандане крадётся следом в коробке; обернулась — коробка просто стоит
  const p=stage(),s=3,line=$('st').animate({opacity:.12},{duration:300,fill:'forwards'}),beat=new Set();
  const night=prop('',0,0);night.style.cssText+=`;width:${p.w}px;height:${p.h}px;background:linear-gradient(#0f2a2ee0,#17393cb8)`;
  // кто на сцене: x — левый край рисунка, f — куда смотрит (1 вправо), низ всегда на полу
  const actor=()=>{const e=prop('<span style="position:absolute"></span>',0,0),o={e,pic:e.firstChild,x:0,f:1,put(n,dy=0){o.n=n;o.pic.innerHTML=art(n,s,o.f);o.pic.style.top=p.h-ART[n][2]*s+dy+'px'},at(x){o.x=x;e.style.transform=`translateX(${x}px)`}};return o};
  const go=async(o,frames,to,ms,every=130)=>{
   let i=0;o.put(frames[0]);const g=setInterval(()=>o.put(frames[++i%frames.length]),every),from=o.x;beat.add(g);o.at(to);
   await o.e.animate([{transform:`translateX(${from}px)`},{transform:`translateX(${to}px)`}],{duration:ms}).finished;clearInterval(g);beat.delete(g)};
  const pop=(html,x,y,ms,size=22)=>bit(html,`left:${x}px;top:${y}px;font:800 ${size}px/1 sans-serif;color:#fff;white-space:nowrap;text-shadow:0 0 3px #0a1c1e`,[{opacity:0,transform:'scale(.2)'},{opacity:1,transform:'scale(1.15)',offset:.12},{opacity:1,transform:'none',offset:.2},{opacity:1,transform:'none',offset:.85},{opacity:0,transform:'translateY(-6px)'}],{duration:ms});
  const dust=(x,n=3)=>{for(let i=0;i<n*2;i++)bit('',`left:${x+(i%2?1:-1)*rnd(4,40)}px;top:${p.h-8}px;width:6px;height:6px;border-radius:50%;background:#fffc`,[{opacity:.9,transform:'none'},{opacity:0,transform:`translate(${(i%2?1:-1)*rnd(8,26)}px,${rnd(-16,-4)}px) scale(1.8)`}],{duration:rnd(350,550)})};
  const box=actor(),mouse=actor(),BX=9; // коробка в кадрах ползущего кота начинается на BX точек правее
  // взгляд мышки: луч, который видно в темноте
  const look=document.createElement('span'),beam=(on,c='#b8ffcb')=>{look.style.cssText=`position:absolute;top:${p.h-62}px;left:${mouse.f>0?ART[mouse.n][1]*s-6:6-120}px;width:120px;height:62px;transition:opacity .15s;opacity:${on?1:0};background:linear-gradient(${mouse.f>0?90:270}deg,${c}b0,${c}00);clip-path:polygon(${mouse.f>0?'0 38%,100% 0,100% 100%,0 52%':'100% 38%,0 0,0 100%,100% 52%'})`};mouse.e.prepend(look);
  // коробка на полу: щель, а в ней глаза
  const eyes=(on,dx=0,k=1)=>{box.pic.querySelector('b')?.remove();if(on)box.pic.insertAdjacentHTML('beforeend',`<b style="position:absolute;left:${(9.5+dx)*s}px;top:${7.5*s}px;transform:scaleY(${k})">${art('beye',s)}</b>`)};
  const drop=()=>{box.at(box.x+4*s);box.put('bx');dust(box.x+14*s);box.pic.style.transformOrigin='50% '+18*s+'px';box.pic.animate([{transform:'translateY(-9px) rotate(-9deg)'},{transform:'none',offset:.45},{transform:'scale(1.06,.88)',offset:.65},{transform:'none'}],{duration:240})};
  const rise=()=>box.at(box.x-4*s);
  const turn=async f=>{mouse.f=f;mouse.put('ms3');await wait(70)};
  try{
   box.at(-150);mouse.at(-70);mouse.put('ms1');box.put('cr1');beam(0);
   night.animate([{opacity:0},{opacity:1}],{duration:900});
   pop('?',p.ox+cx+24,p.y-24,600);await wait(420);await dash(-p.ox-70);cat.style.visibility='hidden';
   // мышка впереди, коробка за ней
   const stopA=p.w*.5-6,stopB=p.w-84,tail=(async()=>{await wait(900);await go(box,['cr1','cr2'],stopA-172,1400,190)})();
   await go(mouse,['ms1','ms2'],p.w*.27,900);mouse.put('ms1');await wait(200);await go(mouse,['ms1','ms2'],stopA,900);await tail;
   mouse.put('ms1');await wait(120);
   // обернулась: коробка как коробка
   drop();await turn(-1);beam(1);await wait(260);pop('?',mouse.x+12,p.h-78,1500);
   eyes(1);await wait(380);eyes(1,0,.2);await wait(90);eyes(1);await wait(160);pop(esc(L.box),Math.max(8,box.x+2*s),p.h-18*s-26,1500,16);
   await wait(1050);eyes(0);beam(0);await turn(1);await wait(200);
   // поверила и ползёт дальше, коробка быстрее
   mouse.at(mouse.x);const follow=(async()=>{await wait(350);rise();await go(box,['cr1','cr2'],stopB-196,1050,120)})();
   await go(mouse,['ms1','ms2'],stopB,1050,100);await follow;mouse.put('ms1');await wait(120);
   drop();await turn(-1);beam(1);await wait(480);
   // подошла вплотную и заглядывает в щель
   beam(0);mouse.f=-1;await go(mouse,['ms1','ms2'],box.x+28*s+2,620,120);mouse.put('ms3');await wait(330);
   mouse.pic.animate([{transform:'none'},{transform:'translateX(-9px)'}],{duration:300,fill:'forwards'});await wait(520);
   eyes(1,1.5,.25);await wait(110);eyes(1,1.5);await wait(560);
   // обнаружен!
   mouse.pic.getAnimations().forEach(a=>a.cancel());mouse.put('ms4');const alarm=prop('',0,0);alarm.style.cssText+=`;width:${p.w}px;height:${p.h}px;box-shadow:inset 0 0 46px 12px #ff2424`;alarm.animate([{opacity:0},{opacity:1},{opacity:.25},{opacity:1},{opacity:.25},{opacity:1},{opacity:0}],{duration:1500,fill:'forwards'});
   mouse.e.animate([0,1,2].map(i=>({transform:`translate(${mouse.x}px,${i%2?-16:0}px)`})),{duration:260});
   bit(art('bang',4),`left:${mouse.x+8}px;top:${p.h-16*s-66}px;transform-origin:50% 100%`,[{opacity:0,transform:'scale(.2)'},{opacity:1,transform:'scale(1.35)',offset:.08},{opacity:1,transform:'none',offset:.16},{opacity:1,transform:'none',offset:.9},{opacity:0,transform:'none'}],{duration:1300});
   head.animate([0,1,2,3].map(i=>({transform:`translate(${i%2?2:-2}px,${i%2?-1:1}px) scale(1.03)`})),{duration:90,iterations:3});
   // коробку подбросило, под ней кот
   const lid=prop(art('bx',s),box.x,p.h-18*s),bx=box.x;box.at(bx-4*s);box.put('oops');
   await lid.animate([{transform:'none',easing:'ease-out'},{transform:'translateY(-93px) rotate(-7deg)'}],{duration:260,fill:'forwards'}).finished;
   await wait(850);
   // мышка наутёк, коробка на лапах за ней
   mouse.f=1;const flee=go(mouse,['ms2','ms1'],p.w+20,620,60);dust(mouse.x,2);
   await lid.animate([{transform:'translateY(-93px) rotate(-7deg)'},{transform:'none'}],{duration:170,easing:'ease-in',fill:'forwards'}).finished;lid.remove();
   box.at(bx-9*s);box.put('run1',5*s);eyes(0);dust(bx+14*s);head.animate([{transform:'translateY(3px) scale(1.03)'},{transform:'none'}],{duration:160});await wait(330);
   dust(bx+10,2);await Promise.all([flee,go(box,['run1','run2'],p.w+30,900,75)]);
   // тревога кончилась: кот бредёт обратно, а следом крадётся коробочка
   night.animate([{opacity:1},{opacity:0}],{duration:900,fill:'forwards'});await wait(250);
   cx=p.w-p.ox+10;pose(0,0,cx,1);cat.style.visibility='';mouse.f=-1;mouse.at(p.w+70);
   const mid=Math.round(p.yw*.3),sneak=(async()=>{await wait(650);await go(mouse,['mb1','mb2'],p.ox+mid+92,1250,140)})();
   await dash(mid,0);await sneak;mouse.put('mb1');await wait(150);
   flip=-1;pose(0,2,cx,flip);pop('?',p.ox+cx+26,p.y-22,900);await wait(950);
   flip=1;pose(0,2,cx,flip);await wait(180);mouse.f=1;await go(mouse,['mb1','mb2'],p.w+20,700,70);
  }finally{for(const g of beat)clearInterval(g);line.cancel()}
 }
};
const TRICKS={
 ...FUN,
 async rocket(){
  const p=place(),x=Math.min(cx,p.w-92);
  pose(0,2,x,-1);say('Bangarang!',1500);
  await cat.animate([0,1,2,3,4,5].map(i=>({transform:move(x+(i%2?3:-3),0,0,-1)})),{duration:120,iterations:5}).finished;
  const smoke=setInterval(()=>{const q=place();bit('🔥',`font-size:${rnd(12,22)}px;left:${q.x+10}px;top:${q.y+34}px`,[{opacity:1,transform:'none'},{opacity:0,transform:`translate(${rnd(-22,8)}px,26px) scale(.4)`}],{duration:500})},45);
  await cat.animate([{transform:move(x,0,0,-1)},{transform:move(p.w+60,-p.h-60,40,-1)}],{duration:900,easing:'cubic-bezier(.6,0,.9,.5)'}).finished;
  clearInterval(smoke);
  await cat.animate([{transform:move(-150,-p.h-20,30,-1)},{transform:move(x,0,0,-1),offset:.7},{transform:move(x,-12,0,-1),offset:.85},{transform:move(x,0,0,-1)}],{duration:1100,easing:'ease-in'}).finished;
 },
 async coins(){
  const p=place(),s=[...new Set([...shown().map(symOf),'₽','$','€','֏'])].slice(0,8);
  pose(0,2,Math.min(cx,p.w-92),flip);say(s.slice(0,4).join(' ')+' !!!',2600);
  await Promise.all([...Array(34)].map((_,i)=>bit(esc(s[i%s.length]),`left:${rnd(0,p.w-24)}px;font-weight:800;color:#ffe066;text-shadow:0 1px 2px #0006;font-size:${rnd(16,30)}px`,
   [{transform:'translateY(-40px)'},{transform:`translateY(${p.h-34}px) rotate(${rnd(-200,200)}deg)`,offset:.8},{transform:`translateY(${p.h-48}px) rotate(0deg)`,offset:.88},{transform:`translateY(${p.h+30}px)`}],{duration:rnd(900,1700),delay:rnd(0,1200),easing:'ease-in'})));
 },
 async crown(){
  const p=place(),x=Math.min(cx,p.w-92);
  pose(0,2,x,-1);say('Sir-r-rok!!!',3000);
  const up=cat.animate([{transform:move(x,0,0,-1)},{transform:move(x,-11,0,-1)+' scale(1.5)'},{transform:move(x,-11,0,-1)+' scale(1.5)',offset:.85},{transform:move(x,0,0,-1)}],{duration:3000});
  await bit('👑',`font-size:26px;left:${p.x+44}px;top:${p.y-33}px`,[{transform:'translateY(-120px) rotate(-30deg)'},{transform:'translateY(0) rotate(12deg)',offset:.18},{transform:'translateY(-6px) rotate(12deg)',offset:.24},{transform:'translateY(0) rotate(12deg)',offset:.3},{transform:'translateY(0) rotate(12deg)',offset:.85},{transform:'translateY(-120px) rotate(60deg)'}],{duration:3000});
  await up.finished;
 },
 async disco(){
  const p=place(),x=Math.min(cx,p.w-92);
  say('♪ ♫ ♪',3200);
  const light=head.animate([{filter:'hue-rotate(0deg)'},{filter:'hue-rotate(1080deg)'}],{duration:3300});
  const notes=setInterval(()=>{bit(Math.random()<.5?'♪':'♫',`left:${p.x+rnd(-20,60)}px;top:${p.y}px;font-size:${rnd(16,26)}px`,[{opacity:1,transform:'none'},{opacity:0,transform:`translate(${rnd(-50,50)}px,-70px) rotate(${rnd(-50,50)}deg)`}],{duration:1100})},130);
  for(let i=0;i<16;i++){pose(i%2?4:0,i%4<2?2:0,x+(i%2?9:-9),i%2?1:-1);await wait(200)}
  clearInterval(notes);await light.finished;
 },
 async parade(){
  const p=place();
  cat.style.visibility='hidden';say('Kotik × 7',2600);$('say').style.left='0';
  await Promise.all([...Array(7)].map((_,i)=>bit(`<span class="cat" style="display:block;background-position-y:${i%2?-45:0}px;animation-duration:${i%2?.4:.6}s"></span>`,`top:${p.h-45}px`,[{transform:move(-80,0,0,-1)},{transform:move(p.w+80,0,0,-1)}],{duration:1900+(i%3)*250,delay:i*230})));
  cat.style.visibility='';
 },
 async giant(){
  const p=place();
  cat.style.visibility='hidden';
  const boom=wait(700).then(()=>{say(L.wake.toUpperCase(),1900);$('say').style.left='0';return head.animate([0,1,2,3].map(i=>({transform:`translateY(${i%2?3:-3}px)`})),{duration:110,iterations:5}).finished});
  await bit('<span class="cat" style="display:block;animation-duration:2.6s;background-position-y:-90px;transform:scale(4);transform-origin:0 0"></span>',`left:${Math.max(0,p.w-250)}px;top:${p.h-150}px`,[{transform:'translateY(190px)'},{transform:'none',offset:.22},{transform:'none',offset:.8},{transform:'translateY(190px)'}],{duration:3000,easing:'ease-out'});
  await boom;cat.style.visibility='';
 }
};
// Чему кот научился и в какой версии. По этому списку он хвастается после обновления, новое умение вписывать сюда же (hands — кот в руках)
const LEARNED={dance:'2.7',pasta:'2.7',khinkali:'2.7',parrot:'2.7',roses:'2.7',porridge:'2.7',axolotl:'2.7',hockey:'2.8.17',smog:'2.9',box:'2.9.1',sushi:'3.0',hands:'2.8.17'};
// Сначала те, которых ещё не видели, самые новые вперёд; увиденные помнятся и между запусками
function nextTrick(){
 const all=Object.keys(TRICKS);let seen=ls.get('fx-tricks')||[];
 if(all.every(k=>seen.includes(k)))seen=[];
 const left=all.filter(k=>!seen.includes(k)),fresh=left.filter(k=>k in FUN),last=fresh.map(k=>LEARNED[k]).reduce((a,v)=>newer(v,a)?v:a,'0'),from=fresh.length?fresh.filter(k=>LEARNED[k]===last):left,k=from[Math.floor(Math.random()*from.length)];
 ls.set('fx-tricks',[...seen,k]);return k;
}
async function surprise(name=nextTrick()){
 show=true;pet=0;head.classList.add('trick');$('say').hidden=true;
 try{if(calm)say('👑 Sir-r-rok!!!',3000);else await TRICKS[name]()}
 finally{show=false;head.classList.remove('trick');cat.style.visibility=cat.style.transformOrigin='';fx.replaceChildren()}
}
/** После обновления, в котором кот научился новому: прибегает к краю, подпрыгивает и хвастается */
async function boast(){
 show=true;pet=0;head.classList.add('trick');$('say').hidden=true;
 try{if(calm)cx=0;else await dash(0);flip=-1;pose(0,2,0,flip);if(!calm)await jump(10,300)}
 finally{show=false;head.classList.remove('trick')}
 cs=1;ct=0;pet=36;
 const s=$('say'),l=[...L.brag].sort(()=>Math.random()-.5);s.hidden=false;
 say(l.find(p=>{s.textContent=p;return s.offsetWidth<=$('yard').clientWidth-62})||l[0],4000);
}
// ---------- кот в руках: палец на коте секунду, и он берётся; отпустить в шапке — упадёт на свой пол, ниже — убежит домой
// Шапка всё лишнее обрезает, поэтому рисуем на слое поверх главного экрана. Мера — пиксель кота, на экране это PX точек
let paws=null,grips=[]; // paws: кот не на месте; grips: какими способами он ещё не хватался, все по очереди вперемешку
{
const PX=2.5,FALL=1000,HOLD=1,SMALL=.62; // SMALL: в шапке кот мельче, чем в руках
const INK={B:'#b2b8c8',S:'#7a8094',P:'#f096af',G:'#267834',W:'#d6dbe6',K:'#2a2c38'},SKIN={o:'#d9a98c',h:'#ffe3cf'},STAR='#ffd84d';
const FACE=['B.............B','BB...........BB','BPB.........BPB','BPBBBBBBBBBBBPB',...Array(5).fill('BBBBBBBBBBBBBBB'),'BBBBBWPPPWBBBBB','BBBBBWWSWWBBBBB','.BBBBWSWSWBBBB.','..BBBBBBBBBBB..'];
const eyes=(xs,ys,c)=>xs.flatMap(x=>ys.map(y=>[x,y,c])),both=l=>[...l,...l.map(([x,y,c])=>[14-x,y,c])];
const LOOKS={
 calm:[...eyes([3,4,10,11],[6,7,8],'G'),[3,6,'W'],[10,6,'W']],
 wide:[...eyes([2,3,4,10,11,12],[5,6,7,8],'W'),...eyes([3,11],[6,7],'G'),...eyes([6,7,8],[11,12],'K')],
 happy:both([[2,8,'K'],[3,7,'K'],[4,7,'K'],[5,8,'K']]),
 dizzy:both([[2,5,'K'],[4,5,'K'],[3,6,'K'],[2,7,'K'],[4,7,'K']])};
const HEADS=Object.fromEntries(Object.entries(LOOKS).map(([k,l])=>{const f=FACE.map(r=>[...r]);for(const [x,y,c] of l)f[y][x]=c;return[k,f]}));
const PALM=['..............oo..','.............ohho.','oooo.........ohho.','ohhhoooooooooohho.','ohhhhhhhhhhhhhhho.','.oohhhhhhhhhhhhho.','..ohohohohhhhhho..','..ohohohohhhhho...','...ooooooooooo....'];
// Вариант: длины звеньев от пальца к хвосту, насколько тянутся, вес, трение, насколько кот выше пальца. Лапы и голова у первых двух одни и те же
const WAYS={
 long:{segs:[3,3,4,4,3,3,3,3,3],soft:i=>i<4?1:.5,g:.75,damp:.99,lift:34},
 cling:{segs:[3,3,4,4,3,3,3],soft:()=>1,g:.4,damp:.972,lift:26},
 palm:{segs:[3],soft:()=>1,g:1,damp:.98,lift:16},
 still:{segs:[3],soft:()=>1,g:1,damp:.98,lift:16}}; // анимации в телефоне выключены: просто едет за пальцем
const lim=(x,a,b)=>Math.max(a,Math.min(b,x)),img=new Image();img.src=getComputedStyle(cat).backgroundImage.slice(5,-2); // адрес из стилей: на сайте картинка лежит в папке версии

/** Цепочка точек с весом: тело, лапа или хвост. Первая точка привязана, остальные летят по инерции */
class Rope{
 constructor(x,y,segs,{g=1,damp=.985,soft=()=>1}={}){Object.assign(this,{segs,g,damp,soft});let Y=y;this.p=[0,...segs].map(s=>({x,y:Y+=s,px:x,py:Y}))}
 step(dt,x,y,z,kick){
  const p=this.p;p[0].x=x;p[0].y=y;
  for(let i=1;i<p.length;i++){const q=p[i],vx=(q.x-q.px)*this.damp,vy=(q.y-q.py)*this.damp;q.px=q.x;q.py=q.y;q.x+=vx+(kick?kick(i):0);q.y+=vy+FALL*this.g*dt*dt}
  for(let k=0;k<10;k++)for(let i=1;i<p.length;i++){
   const a=p[i-1],b=p[i],L=this.segs[i-1]*z,s=this.soft(i-1),dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||.001;
   const f=(s<1&&d>L*3?d-L*3:(d-L)*(s<1?s*.1:1))/d,h=i===1?0:.5; // мягкое звено тянется не больше чем втрое
   a.x+=dx*f*h;a.y+=dy*f*h;b.x-=dx*f*(1-h);b.y-=dy*f*(1-h);
  }
 }
}

class Paws{
 constructor(e){
  this.cv=document.createElement('canvas');this.cv.id='air';this.cv.setAttribute('aria-hidden','true');this.g=this.cv.getContext('2d');
  this.tip=document.createElement('span');this.tip.id='cry';this.tip.hidden=true;this.tip.setAttribute('aria-hidden','true');
  this.geo();this.st='press';this.t=this.T=this.rest=this.sq=0;this.bits=[];this.x=this.left+(cx+30)/PX;this.y=this.floor;this.f=flip;this.from=[e.pageX,e.pageY];this.finger(e);
 }
 /** Размеры в пикселях кота: слой, пол и края шапки, строки экрана, по которым кот прыгает домой */
 geo(){
  const top=e=>(e.getBoundingClientRect().top+scrollY)/PX,y=$('yard').getBoundingClientRect(),m=$('main');
  this.w=Math.floor(m.clientWidth/PX);this.h=Math.floor(Math.max(m.offsetHeight,innerHeight)/PX);
  this.floor=Math.round((y.bottom+scrollY)/PX);this.left=(y.left+scrollX)/PX;this.right=this.left+y.width/PX;
  this.rows=[...m.querySelectorAll('#list>*,#quick,#two,#check,#bank,footer p')].filter(e=>e.offsetHeight).map(e=>Math.round(top(e)));
  this.cv.width=this.w;this.cv.height=this.h;this.cv.style.width=this.w*PX+'px';this.cv.style.height=this.h*PX+'px';
 }
 finger(e){this.fx=e.pageX/PX;this.fy=e.pageY/PX}
 cry(t,ms=1300){this.tip.textContent=t;this.tip.hidden=false;this.quiet=this.T+ms/1000}
 to(st){this.st=st;this.t=0}
 /** Секунда прошла: берём */
 grab(){
  this.way=calm?'still':(grips.length?grips:grips=['long','cling','palm'].sort(()=>Math.random()-.5)).pop();
  const w=WAYS[this.way],x=this.gx=this.x,y=this.gy=this.y-(w.segs.length>1?14:2),limb=()=>new Rope(x,y,[3,3.2]);
  this.vx=this.vy=this.gvx=this.gvy=this.lift=0;this.z=SMALL;this.to('held');
  this.body=new Rope(x,y,w.segs,w);this.legs=[limb(),limb()];this.arms=[limb(),limb()];this.tail=new Rope(x,y,[3,3,3,2.6,2.4],{g:.6});
  this.qx=x;this.qy=y;this.qvx=this.qvy=this.dizzy=this.turns=this.dir=0;
  $('say').hidden=true;pet=0;
  if(!calm)this.cry(this.way==='long'?L.held[0]:this.way==='cling'?L.held[1]:L.purr);
 }
 /** Палец отпустили */
 up(){
  if(this.st==='press')return home();
  if(this.st!=='held')return;
  const p=this.body.p,low=this.way==='palm'||calm?{x:this.qx,y:this.qy-8}:p[p.length-3],v=Math.hypot(this.vx,this.vy),k=Math.min(.85,560/(v||1));
  this.vx*=k;this.vy*=k;this.quiet=0;
  if(calm){this.x=low.y<this.floor+4?this.gx:this.left+18;return home(true)}
  if(low.y<this.floor+4){this.to('air');if(this.way==='palm'&&v<160){this.vy=-190;this.vx=this.gx<this.w/2?70:-70}} // с ладони спрыгивает сам
  else{this.x=low.x;this.y=Math.min(low.y+12,this.h-6);this.f=this.x>this.left+18?1:-1;this.puff(9);this.cry('!',500);this.to('stand')}
 }
 puff(n){for(let i=0;i<n;i++)this.bits.push({x:this.x,y:this.y,vx:rnd(-70,70),vy:rnd(-60,-8),g:160,t:rnd(.25,.5),c:'#c9cedb',r:i%2+1})}
 stars(x,y,n){for(let i=0;i<n;i++)this.bits.push({x,y,vx:rnd(-80,80),vy:rnd(-120,-30),g:260,t:.6,c:STAR,r:2})}
 step(dt){
  this.T+=dt;this.t+=dt;this.sq*=.0008**dt;
  this.bits=this.bits.filter(b=>{b.t-=dt;b.vy+=b.g*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;return b.t>0});
  switch(this.st){
   case'press':if(this.t>=HOLD)this.grab();break;
   case'held':{
    this.z=Math.min(1,this.z+dt*2.2);this.lift=Math.min(WAYS[this.way].lift,this.lift+dt*150);
    const tx=lim(this.fx,6,this.w-6),ty=Math.max(5,this.fy-this.lift),x=this.gx,y=this.gy;
    if(calm){this.gx=this.qx=tx;this.gy=this.qy=ty;break}
    this.gvx+=((tx-x)*560-this.gvx*42)*dt;this.gvy+=((ty-y)*560-this.gvy*42)*dt;this.gx+=this.gvx*dt;this.gy+=this.gvy*dt;
    this.vx+=(this.gvx-this.vx)*.12;this.vy+=(this.gvy-this.vy)*.12;this.swing(dt);break}
   case'air':{
    this.z=Math.max(SMALL,this.z-dt*1.3);this.vy+=FALL*dt;this.gx+=this.vx*dt;this.gy+=this.vy*dt;
    if(this.gx<8||this.gx>this.w-8){this.gx=lim(this.gx,8,this.w-8);if(Math.abs(this.vx)>120)this.stars(this.gx,this.gy,4);this.vx*=-.55}
    if(this.gy<4){this.gy=4;this.vy=Math.abs(this.vy)*.3}
    this.swing(dt);
    if(this.gy+(this.way==='palm'?2:17*this.z)<this.floor)break;
    const hard=Math.hypot(this.vx*.7,this.vy)>450;this.x=lim(this.gx,this.left+12,this.right-12);this.y=this.floor;this.f=this.vx>0?-1:1;this.sq=.42;this.puff(hard?14:7);
    if(hard)this.stars(this.x,this.y-10,8);this.cry(hard?'Vay-vay!':L.held[2],1200);this.to(hard?'flop':'land');break}
   case'land':if(this.t>.8)home(true);break;
   case'flop':if(this.t>1.3)home(true);break;
   case'stand':if(this.t>.42){this.route();this.to('run')}break;
   case'run':{
    const [a,b]=this.path;if(!b)return home(true);
    const u=this.t/b.d;if(u>=1){this.path.shift();this.x=b.x;this.y=b.y;this.puff(4);this.sq=.18;this.t=0;break}
    this.f=b.x>a.x?-1:1;this.x=a.x+(b.x-a.x)*u;this.y=a.y+(b.y-a.y)*u-Math.sin(u*Math.PI)*b.up}
  }
 }
 /** Домой по строкам экрана, как по полкам. Список длинный: прыжки выше, но их не больше восьми */
 route(){
  const l=this.left+14,r=this.right-14,mid=(l+r)/2,gap=Math.max(20,(this.y-this.floor)/8);let side=this.x>mid?-1:1,x=this.x,y=this.y;this.path=[{x,y}];
  for(const t of this.rows.filter(t=>t<y-12&&t>this.floor+16).sort((a,b)=>b-a)){if(y-t<gap)continue;x=lim(x+side*rnd(30,46),l,r);y=t;this.path.push({x,y,d:.3,up:13});if(x>r-20)side=-1;else if(x<l+20)side=1}
  this.path.push({x:this.left+18,y:this.floor,d:.4,up:16});
 }
 swing(dt){
  if(this.way==='palm')return this.ride(dt);
  const z=this.z,air=this.st==='air',sp=Math.hypot(this.gvx,this.gvy),p=this.body.p,n=p.length-1;
  this.body.step(dt,this.gx,this.gy,z,this.way==='cling'&&sp>60?i=>Math.sin(this.T*26-i*.9)*.022*Math.min(3,sp/120):null);
  for(const q of p){const e=5*z,v=q.x-q.px;if(q.x>=e&&q.x<=this.w-e)continue;q.x=lim(q.x,e,this.w-e);q.px=q.x+v*.6;if(!air&&q===p[n]&&Math.abs(v)/dt>230&&!(this.T<this.ouch)){this.ouch=this.T+.25;this.stars(q.x,q.y,4)}} // стукнулся о край экрана
  const hip=p[n],a=Math.atan2(hip.x-p[n-1].x,hip.y-p[n-1].y),nx=Math.cos(a),ny=-Math.sin(a);
  this.legs.forEach((l,i)=>{const s=(i?3:-3)*z;l.step(dt,hip.x+nx*s,hip.y+ny*s,z,k=>Math.sin(this.T*22+(i?Math.PI:0))*.09*k)});
  this.arms.forEach((l,i)=>{const s=(i?4.4:-4.4)*z;l.step(dt,p[4].x+nx*s,p[4].y+ny*s,z)});
  this.tail.step(dt,hip.x,hip.y,z);
 }
 /** На ладони: сидит, отстаёт и подлетает; если трясти, кружится голова */
 ride(dt){
  const z=this.z,hx=this.gx,hy=this.gy;
  if(this.st==='air'){this.qx=hx;this.qy=hy}else{
   if(this.qy>=hy-.6)this.qvx+=((hx-this.qx)*300-(this.qvx-this.gvx)*17)*dt;
   this.qvy+=FALL*dt;this.qx+=this.qvx*dt;this.qy+=this.qvy*dt;
   if(this.qy>=hy){const v=this.qvy-this.gvy;if(v>140)this.sq=Math.min(.34,v/1600);this.qy=hy;this.qvy=Math.min(this.qvy,this.gvy)}
   if(Math.abs(this.qx-hx)>11){this.qx=hx+Math.sign(this.qx-hx)*11;this.qvx=this.gvx}
   if(this.qy<hy-16){this.qy=hy-16;this.qvy=Math.max(this.qvy,this.gvy)}
   const d=Math.abs(this.gvx)>110?Math.sign(this.gvx):0;if(d&&d!==this.dir){this.dir=d;this.turns++}
   this.turns=Math.max(0,this.turns-dt*1.6);this.dizzy=this.turns>4?2:Math.max(0,this.dizzy-dt);
  }
  this.tail.step(dt,this.qx+5*z,this.qy-3*z,z);
 }
 // рисование крупными точками
 dot(x,y,w,h,c){this.g.fillStyle=c;this.g.fillRect(Math.round(x),Math.round(y),w,h)}
 disc(x,y,r,c){for(let d=-Math.floor(r);d<=r;d++){const h=Math.sqrt(Math.max(0,r*r-d*d));this.dot(x-h,y+d,Math.max(1,Math.round(h*2)),1,c)}}
 line(a,b,r,c,f=(x,y)=>this.dot(x-r/2,y-r/2,Math.max(1,Math.round(r)),Math.max(1,Math.round(r)),c)){const n=Math.ceil(Math.max(Math.abs(b.x-a.x),Math.abs(b.y-a.y),1));for(let i=0;i<=n;i++)f(a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n)}
 tube(p,r,c){for(let i=1;i<p.length;i++)this.line(p[i-1],p[i],r,c,(x,y)=>this.disc(x,y,r,c))}
 rope(p,r,c){for(let i=1;i<p.length;i++)this.line(p[i-1],p[i],r,c)}
 paw(p,z){this.rope(p,3*z,INK.B);const q=p[p.length-1];this.disc(q.x,q.y,2*z,INK.W)}
 face(name,x,y,a,z){
  const f=HEADS[name],s=Math.sin(a),c=Math.cos(a),R=Math.ceil(10*z)+1;x=Math.round(x);y=Math.round(y);
  for(let j=-R;j<=R;j++)for(let i=-R;i<=R;i++){const k=f[Math.floor((c*j-s*i)/z+6.5)]?.[Math.floor((c*i+s*j)/z+7.5)];if(k&&k!=='.')this.dot(x+i,y+j,1,1,INK[k])}
 }
 sprite(row,k,x=this.x,y=this.y,sq=this.sq){const g=this.g,h=Math.round(18*(1-sq)),w=Math.round(24*(1+sq*.6));g.save();g.imageSmoothingEnabled=false;g.translate(Math.round(x),Math.round(y));g.scale(this.f,1);if(img.complete)g.drawImage(img,k*24,row*18,24,18,-w/2,-h,w,h);g.restore()}
 orbit(x,y){for(let i=0;i<4;i++){const a=this.T*6+i*Math.PI/2,X=x+Math.cos(a)*10,Y=y+Math.sin(a)*3;this.dot(X-1,Y,3,1,STAR);this.dot(X,Y-1,1,3,STAR)}}
 draw(){
  const g=this.g,s=this.st,held=s==='held'||s==='air';
  if(!this.cv.isConnected){if(s==='press'&&this.t<.25)return;$('main').append(this.cv,this.tip);cat.style.opacity=0} // короткое нажатие слоя не видит
  g.clearRect(0,0,this.w,this.h);
  if(s==='press'){this.sprite(2,this.T*8&1?4:0,this.x+(calm?0:this.T*20&1?.6:-.6),this.y,.1+this.t*.12);for(let i=0,n=Math.floor(this.t/HOLD*20);i<n;i++){const a=i/20*Math.PI*2-Math.PI/2;this.dot(this.x+Math.cos(a)*17-1,this.y-9+Math.sin(a)*15-1,2,2,getComputedStyle(head).color)}}
  else if(held)calm?this.sprite(2,0,this.gx,this.gy,0):this.way==='palm'?this.seat():this.hang();
  else if(s==='land')this.sprite(2,0,this.x,this.y-Math.abs(Math.sin(this.t*11))*7*Math.max(0,1-this.t*2.4));
  else if(s==='flop'){this.sprite(4,0);this.orbit(this.x-this.f*5,this.y-13)}
  else if(s==='stand')this.sprite(this.t<.2?0:2,2,this.x,this.y,Math.max(0,.4-this.t*2.4));
  else this.sprite(1,Math.floor(this.T*16)%6);
  for(const b of this.bits)this.dot(b.x,b.y,b.r,b.r,b.c);
  if(this.tip.hidden=!(this.quiet>this.T))return;
  const half=this.tip.offsetWidth/2+4,x=(held?this.gx:this.x)*PX,y=(held?this.gy-(this.way==='palm'?30:9):this.y-22)*PX;
  this.tip.style.left=lim(x,half,this.w*PX-half)+'px';this.tip.style.top=Math.max(24,y)+'px';
 }
 /** Держится за палец передними лапами, тело летит следом; у длинного кота оно тянется */
 hang(){
  const z=this.z,p=this.body.p,air=this.st==='air',body=p.slice(4),a=-Math.atan2(p[4].x-p[0].x,p[4].y-p[0].y),sx=Math.cos(a)*4*z,sy=Math.sin(a)*4*z;
  let len=0;for(let i=1;i<body.length;i++)len+=Math.hypot(body[i].x-body[i-1].x,body[i].y-body[i-1].y);
  const r=lim(4.7/Math.sqrt(len/(3*z*(body.length-1))),3.2,4.7)*z;
  this.rope(this.tail.p,2.6*z,INK.S);for(const l of this.legs)this.paw(l.p,z);
  this.tube(body,r,INK.B);const hip=body[body.length-1];this.disc(hip.x,hip.y,Math.max(r,4.2*z),INK.B);this.tube(body.slice(0,-1),r*.52,INK.W);
  const hold=[-1,1].map((s,i)=>air?this.arms[i].p[2]:{x:p[0].x+s*1.6*z,y:p[0].y});
  hold.forEach((q,i)=>{const s=i?1:-1;this.line({x:body[0].x+sx*s,y:body[0].y+sy*s},q,3*z,INK.B)});
  this.face(air||Math.hypot(this.gvx,this.gvy)>90?'wide':'calm',p[3].x,p[3].y,Math.abs(a)>1.6?a:a*.85,z);
  for(const q of hold)this.disc(q.x,q.y,2.2*z,INK.W);
 }
 seat(){
  const {z,qx:x,qy:y}=this,air=this.st==='air',up=air||this.gy-y>3,k=air?lim(this.vx*.001,-.4,.4):lim((x-this.gx)*.045-this.gvx*.0007,-.45,.45),at=(dx,dy)=>({x:x+dx*z-k*dy*z,y:y+dy*z*(1-this.sq)});
  if(!air)PALM.forEach((row,j)=>[...row].forEach((c,i)=>{if(c!=='.')this.dot(Math.round(this.gx)+Math.round((i-9)*1.6),Math.round(this.gy)-3+j,2,1,SKIN[c])}));
  this.rope(this.tail.p,2.6*z,INK.S);
  for(const [dy,r] of [[-5,6],[-8,5.4],[-11,4.6]]){const c=at(0,dy);this.disc(c.x,c.y,r*z,INK.B)}
  const b=at(0,-8),h=at(0,-18);this.disc(b.x,b.y,2.8*z,INK.W);
  for(const s of [-1,1]){
   const f=up?at(s*7,-3+Math.sin(this.T*24+s)*2):at(s*3,-1);this.line(at(s*4,-5),f,3*z,INK.B);this.disc(f.x,f.y,2*z,INK.W);
   if(up){const e=at(s*8,-12);this.line(at(s*3,-10),e,3*z,INK.B);this.disc(e.x,e.y,2*z,INK.W)}
  }
  this.face(this.dizzy?'dizzy':up?'wide':Math.abs(this.gvx)>150?'calm':'happy',h.x,h.y,-k*.9+(this.dizzy?Math.sin(this.T*7)*.25:0),z);if(this.dizzy)this.orbit(h.x,h.y-9);
 }
}
/** Кот снова в шапке. sit: был в руках, садится там, где оказался; иначе его только подержали меньше секунды */
function home(sit){
 const p=paws;if(!p)return;
 paws=null;show=false;p.cv.remove();p.tip.remove();cat.style.opacity='';
 if(!sit)return;
 cx=lim((p.x-p.left)*PX-30,0,$('yard').clientWidth-60);flip=p.f;cs=1;ct=0;woke=Date.now();pose(0,2,cx,flip);
}
const leave=()=>{if(!paws)return;if(paws.st!=='press'&&!(paws.y===paws.floor&&/land|flop/.test(paws.st)))paws.x=paws.left+18;home(paws.st!=='press')}; // ушли с главного экрана: кот сразу дома
function frame(t){
 const p=paws;if(!p)return;
 if(su||stack.length)return leave();
 p.rest+=Math.min(.25,(t-(p.at??t))/1000);p.at=t;
 while(p===paws&&p.rest>=1/120){p.rest-=1/120;p.step(1/120)}
 if(p===paws){p.draw();requestAnimationFrame(frame)}
}
cat.addEventListener('pointerdown',e=>{
 if(show||paws||su||!e.isPrimary||e.button)return;
 show=true;paws=new Paws(e);try{cat.setPointerCapture(e.pointerId)}catch(x){}
 requestAnimationFrame(frame);
});
cat.addEventListener('pointermove',e=>{if(paws&&e.isPrimary)paws.finger(e)}); // палец не обязан стоять ровно: сполз или потащил раньше секунды, кот всё равно возьмётся и догонит
for(const n of ['pointerup','pointercancel','lostpointercapture'])cat.addEventListener(n,e=>{if(paws&&e.isPrimary)paws.up()});
// Страница под пальцем не едет. Хватило бы touch-action в app.css, это запас. Пока палец почти на месте, не вмешиваемся: Safari после этого не считает нажатие
cat.addEventListener('touchmove',e=>{const a=e.touches[0];if(paws&&e.cancelable&&(paws.st!=='press'||a&&Math.hypot(a.pageX-paws.from[0],a.pageY-paws.from[1])>6))e.preventDefault()},{passive:false});
cat.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('resize',()=>{if(paws)paws.geo()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)leave()});
}

if(calm)pose(0,2,0,1);else setInterval(catTick,110);

document.addEventListener('visibilitychange',()=>{
 const a=document.activeElement,cell=a&&a.dataset.hand;
 if(document.hidden){leftAt=Date.now();if(a&&a.dataset.own)ownKeep(a);keepRaw();keepPlace();taps=0;need=10;return} // ушли из приложения — счёт нажатий с начала
 cameAt=Date.now();forgetPlace();if(!sameDay(leftAt))handDraw(cell==='v'?cell:''); // за полночь табло пустеет, и поле с курсором тоже
 if(pull())renew();else{handDraw(document.activeElement.dataset.hand);boothsDraw()} // «Сегодня» могло стать «Вчера»
 takeIn();offerLater();
 catchUp();if(!airStale())airButton();
 if(stack.includes('airdays'))loadDays(); // мог появиться новый день
 chartNews();
});

// ---------- копилка
/* Второй режим главного экрана: сколько денег в каких валютах и сколько это вместе. Одна валюта – одна строка.
 Записи хранятся зашифрованными: в приложении их держит Piggy.java, на сайте web.js, действия и ответы у них одинаковые. Открытыми они бывают
 только здесь, в памяти страницы, от open до shut. В ls ничего о деньгах не писать: эта папка уходит в резервную копию Android */
const PIG=(()=>{
const NB='\u00a0',MAX=999999999999,TOPS=5,CAP=2000,PIN=4;
const draw2=(p,w,k)=>`<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${k}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const JAR=draw2(PIC.pig,30,1.9),
 SWAP=`<svg aria-hidden="true" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><g stroke-width="1.9"><path transform="translate(6.900 7.500) scale(1.500) translate(-7.300 -7.300)" stroke-width="1.270" d="M9.200 5.400c-.4-.7-1.100-1-1.900-1-1.100 0-1.900.550-1.900 1.400 0 2 3.900.950 3.900 2.900 0 .9-.850 1.450-2 1.450-.950 0-1.700-.350-2.100-1M7.300 3.300v8"/><path transform="translate(17 16.700) scale(1.650) translate(-16.200 -16.700)" stroke-width="1.150" d="M18.800 14.800c-.5-.6-1.100-.9-1.900-.9-1.450 0-2.400 1.150-2.400 2.800s.950 2.800 2.400 2.800c.8 0 1.400-.3 1.900-.9M13.500 16.100H17M13.500 17.500h3.100"/><path d="M20.500 9.300c0-3-1.700-5-4.900-5.100M17.800 1.900l-2.300 2.300 2.300 2.300M3 15.700c0 2.700 1.700 4.500 4.900 4.600M5.700 18l2.300 2.300-2.300 2.300"/></g></svg>`, // $ и € со стрелками: назад к валютам. Просьба и образец пользователя, рисунок свой
 DOWN=draw2('<path d="M6 9.500l6 6 6-6"/>',20,2),DEL=draw2('<path d="M8.500 5.500H21v13H8.500L3 12zM12.500 9.700l4.600 4.600M17.100 9.700l-4.600 4.600"/>',28,1.8);
const r3=x=>Math.round(x*1000)/1000,up1=s=>s[0].toUpperCase()+s.slice(1),isO=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const ticks=()=>N&&N.ticks?N.ticks():Date.now(); // в приложении часы с включения телефона, их не переведёшь

// ---- что хранится
/* wal: записи по валютам, {USD:[{i,t,v,k,e,r,m,h}]}. i – случайный номер, t – когда, v – сумма (взяли: с минусом), k – комментарий, e – когда исправили.
 r – курс, который человек выбрал сам: {a,b,v}, в нём s – откуда: имя банка на всех языках {en,ru} или номер обменника {n:2}. Не трогал курс – r нет, и деньги
 каждый день считаются по свежему (решение пользователя, 28.12.2026). m и h – курс того дня: пара для истории и цена единицы в соседних валютах.
 cur, by, was, copy: валюты итога, по какому курсу считать, показывать ли «сколько стоило раньше», когда сохраняли копию. Их можно менять и без ПИН-кода */
const okX=x=>x>1e-9&&x<1e9; // курс в обе стороны в одних пределах: что приняли в окне, то и прочтём
const okR=(r,c)=>!!r&&isCur(r.a)&&isCur(r.b)&&r.a!==r.b&&(r.a===c||r.b===c)&&Number.isFinite(r.v)&&okX(r.v);
const okS=s=>isO(s)?Number.isInteger(s.n)&&s.n>0?{n:s.n}:(l=>l.length?Object.fromEntries(l):null)(Object.entries(s).filter(([k,v])=>/^[a-z]{2}$/.test(k)&&typeof v==='string'&&v).slice(0,8).map(([k,v])=>[k,v.slice(0,24)])):null;
const sayS=s=>s?s.n?L.pig.boothS(L.no(s.n)):inLang(s):'';
const okM=(m,c)=>okR(m,c)?{a:m.a,b:m.b,v:m.v,...(okS(m.s)?{s:okS(m.s)}:m.k==='menu'?{k:'menu'}:{})}:null;
const okH=h=>isO(h)?Object.fromEntries(Object.entries(h).filter(([c,x])=>isCur(c)&&Number.isFinite(x)&&okX(x)).slice(0,24)):{};
const okT=t=>Number.isFinite(t)&&t>0&&t<8e15,newId=()=>[...crypto.getRandomValues(new Uint8Array(8))].map(x=>x.toString(16).padStart(2,'0')).join('');
/** Записи одной валюты: негодное выпадает, номера не повторяются */
const tidy=(l,c)=>{const seen=new Set(),out=[];for(const e of Array.isArray(l)?l:[]){
 if(!isO(e)||typeof e.i!=='string'||!/^[0-9a-f]{16}$/.test(e.i)||seen.has(e.i)||!Number.isFinite(e.v)||!r3(e.v)||Math.abs(e.v)>MAX||!okT(e.t))continue;
 const m=okM(e.m,c),h=okH(e.h);seen.add(e.i);
 out.push({i:e.i,t:e.t,v:r3(e.v),k:typeof e.k==='string'?e.k.slice(0,60):'',...(okT(e.e)?{e:e.e}:{}),...(okR(e.r,c)?{r:{a:e.r.a,b:e.r.b,v:e.r.v,...(okS(e.r.s)?{s:okS(e.r.s)}:{})}}:{}),...(m?{m}:{}),...(Object.keys(h).length?{h}:{})});
}return out};
const sum=l=>r3((l||[]).reduce((a,e)=>a+e.v,0)),count=w=>Object.values(w).reduce((s,l)=>s+l.length,0);
const wallets=w=>Object.fromEntries(Object.keys(isO(w)?w:{}).filter(isCur).map(c=>[c,tidy(w[c],c)]).filter(x=>x[1].length));
const readV=s=>{let j={};try{j=JSON.parse(s||'{}')}catch(e){}if(!isO(j))j={};return{cur:Array.isArray(j.cur)?[...new Set(j.cur.filter(isCur))].slice(0,TOPS):[],by:['own','app','market'].includes(j.by)?j.by:'own',was:j.was===true,copy:okT(j.copy)?j.copy:0}};
const readB=s=>{const j=s?JSON.parse(s):{};if(!isO(j)||j.wal!==undefined&&!isO(j.wal))throw Error('записи');return wallets(j.wal)};
const readD=s=>{try{const d=JSON.parse(s||'null');return isO(d)&&d.kind==='add'&&isCur(d.c)&&isCur(d.o)&&d.c!==d.o&&['v','k','rate','paid','src'].every(k=>typeof d[k]==='string')?d:null}catch(e){return null}};
const viewS=()=>JSON.stringify({cur:G.cur,by:G.by,was:G.was,copy:G.copy});

// ---- хранилище. V – что известно и без кода, G – записи и валюты итога, no – номер версии записей, opened – записи здесь
let V={s:'none'},G={...readV(''),wal:{}},no=0,opened=false,on=false,till=0,turn=0,cur=''; // cur – открытая валюта, turn растёт, когда копилку закрывают
let chain=Promise.resolve(),line=Promise.resolve();
/** Действия хранилища идут по одному. Ответ всегда с полем s: ok, none, bad, wait, stale, shut, full, fail, broken, new, nokey */
const vault=(op,...x)=>chain=chain.then(async()=>{
 try{const r=N?JSON.parse(N.piggy(op,...[0,1,2].map(i=>String(x[i]??'')))):await window.FxVault(op,...x);if(r&&typeof r.s==='string')return r}catch(e){}
 return{s:'fail'};
});
/** Правки по одной: следующая видит то, что записала прежняя */
const queue=go=>line=line.then(go,go);
const locked=()=>!!V.pin&&!opened;
function take(r){
 if('pin' in r){V={s:'ok',pin:!!r.pin,guess:!!r.guess,eyes:!!r.eyes,eyes0:!!r.eyes0,left:r.left};Object.assign(G,readV(r.view))}
 if(r.left!==undefined)V.left=r.left;if(r.wait!==undefined)till=r.wait>0?ticks()+r.wait*1000:0;
}
/** Что видно без кода. Хранилище при этом закрывается */
async function look(){
 const r=await vault('look');opened=false;no=0;G.wal={};
 if(r.s==='ok')take(r);else{V={s:r.s};if(r.s==='none')G={...readV(''),wal:{}}}
}
/** Открывает записи. Пока открывалось, копилку закрыли: ответ late, и закрытие уже стоит в очереди */
async function unlock(code='',op='open'){
 const me=++turn,r=await vault(op,code);if(me!==turn)return'late';
 if(r.s==='ok')try{
  const w=readB(r.body);if('pin' in r)take(r);else{V={s:'none'};if(op!=='open')Object.assign(G,readV(''))}
  G.wal=w;no=r.n;opened=true;draft=readD(r.draft)||draft;if(op==='over')ls.set('fx-pig',null);
 }catch(e){close();V={s:'broken'};return'broken'}
 else if(r.s==='bad'||r.s==='wait')take(r);
 else if(!V.pin||['broken','new','nokey'].includes(r.s))V={s:r.s};
 return r.s;
}
/** Записи уходят из памяти страницы, хранилище забывает ключ */
function close(){turn++;opened=false;G.wal={};no=0;pileHtml=shownHtml='';vault('shut')}
/** Открыли ради копии или загрузки, а самой копилки на экране нет */
const rest=()=>{if(opened&&!on&&!$('dlg').open&&!stack.includes('step'))close()};
const why=s=>({full:L.pig.noRoom,broken:L.pig.brokenT,new:L.pig.newT,nokey:L.pig.noKeyT})[s]||L.pig.notSaved,sorry=s=>tell(why(s));
let failed=''; // чем кончилась последняя правка, которая не записалась
/** Правка записей: go меняет G, а false от неё значит «уже нельзя». На сайте вторая вкладка могла записать раньше: берём её записи и делаем ту же правку поверх.
 Не записалось – на экране остаётся то, что лежит на диске: иначе человек увидел бы деньги, которых после запуска нет */
const safe=(go,quiet)=>queue(async()=>{
 if(aside())return false;
 failed='shut';
 for(let i=0;i<5&&opened;i++){
  const was=JSON.stringify(G),me=turn;
  if(go()===false){G=JSON.parse(was);failed='';return false}
  if(!G.cur.length)G.cur=tops();
  const r=await vault('save',JSON.stringify({wal:G.wal}),no,viewS());
  if(me!==turn)return r.s==='ok';
  if(r.s==='ok'){no=r.n;if(V.s!=='ok')V={s:'ok',pin:false,guess:true,eyes:false};if(count(G.wal)&&!ls.get('fx-pig'))ls.set('fx-pig',1);return true}
  G=JSON.parse(was);failed=r.s;
  if(r.s!=='stale'||r.body===undefined)break;
  G.wal=readB(r.body);no=r.n;
 }
 if(failed==='shut'){if(V.pin)lock();else{await look();if(on)await unlock();if(on)paint(true)}}
 if(!quiet)sorry(failed);
 return false;
});
/** Правка того, что видно и без кода */
const keepV=(go,quiet)=>queue(async()=>{
 if(aside())return false;
 const was=readV(viewS());go();const r=await vault('view',viewS());
 if(r.s==='ok'){if(V.s!=='ok')V={s:'ok',pin:false,guess:true,eyes:false};return true}
 Object.assign(G,was);if(!quiet)sorry(r.s);return false;
});
/** Код и переключатели защиты. На сайте другие вкладки после смены кода открываются заново: их ключ уже не подходит */
const guard=(...x)=>queue(async()=>{
 if(aside())return false;
 const r=await vault(...x);if(r.s!=='ok'){sorry(r.s);return false}
 take(r);if(x[0]==='code'||x[2]==='0')newMark();if(on)paint(true);return true;
});
if(!N)addEventListener('storage',e=>{if(e.key==='fx-piggy'&&!sealed)queue(async()=>{
 if(opened){const r=await vault('again');if(r.s==='ok')try{const w=readB(r.body);take(r);G.wal=w;no=r.n}catch(x){close()}else close()}
 if(!opened){await look();if(on&&!V.pin)await unlock()}
 if(on)fresh();if(D&&!sub&&$('dlg').open)money('');
})});

/** Валюты итога. Пока ничего не записано – первые три из «Моих валют», дальше живут отдельно */
const tops=()=>{const l=(G.cur.length?G.cur:shown().slice(0,3)).filter(c=>R[c]>0);return l.length?l:shown().slice(0,1)},main=()=>tops()[0];
// Порядок записей – порядок ввода, а не время: часы телефона переводят назад
const log=c=>G.wal[c]||[],bal=c=>sum(log(c));
const mine=()=>Object.keys(G.wal).filter(c=>bal(c)>0); // взяли всё: строки нет, история ждёт этой же валюты
const mon=(v,c)=>v.toLocaleString(L.loc,{minimumFractionDigits:Number.isInteger(r3(v))?0:2,maximumFractionDigits:3})+NB+symOf(c);
/** Меньше всего лежало начиная с записи i: правка и удаление не должны увести в минус ни один шаг, а не только последний */
const room=(c,i)=>{let q=0,m=Infinity,on=false;for(const e of log(c)){q=r3(q+e.v);on=on||e.i===i;if(on)m=Math.min(m,q)}return m};
const plain=v=>String(r3(v)).replace('.',(1.5).toLocaleString(L.loc)[1]);

// ---- курс. Обычный случай – рыночный: банк это дополнение, без него слова «банк» в копилке нет (пользователь, 28.12.2026)
const perOf=(r,c)=>r.a===c?r.v:1/r.v,otherOf=(r,c)=>r.a===c?r.b:r.a;
/** Цена единицы: слева та валюта, что дороже, как в «Своих курсах» */
const pairOf=(c,t,per)=>per>=1||!(per>0)?{a:c,b:t,v:per}:{a:t,b:c,v:1/per};
const app=(a,c)=>a===c?1:ratio(a,c),mkt=(a,c)=>{const m=market();return m[c]/m[a]};
const pairAs=(c,o,x)=>pairOf(c,o,app(c,o)).a===c?{a:c,b:o,v:x}:{a:o,b:c,v:1/x}; // как в поле окна: курс 0,95 рядом с 1,05 не переворачивается
/** Сколько X стоит единица валюты c по вписанным курсам. Каждая запись переводится своим курсом в ту валюту, к которой он вписан, а дальше курсом
 главного экрана. Через средний курс самой X не переводим: так, добавив рубли, человек видел меньший итог в рублях.
 Среднее по деньгам, что ещё лежат: «Взять» его не меняет, пустая валюта начинает заново. any – есть вписанные, rest – есть нетронутые, mix – вписанные разные, via – были к другой валюте */
function mean(c,f){
 let q=0,k=0,u=0,any=false,rest=false,mix=false,via=false; // k – сколько из q с известным курсом: одна запись без курса не должна обнулить остальные
 for(const e of log(c)){
  if(e.v<0){const n=r3(q+e.v);if(n<=0){q=k=u=0;any=rest=mix=via=false}else{k=k===q?n:k*n/q;q=n}continue}
  const [x,own,far]=f(e),full=k===q;q=r3(q+e.v);if(!(x>0&&x<Infinity))continue;
  if(own)any=true;else rest=true;if(far)via=true;if(k&&Math.abs(x/u-1)>1e-6)mix=true;
  u=(k*u+e.v*x)/(k+e.v);k=full?q:k+e.v;
 }
 return{u,any,rest,mix,via};
}
/** Курс валюты, к которой вписали, пропал – эта запись идёт по свежему, как нетронутая, остальные остаются по своим */
const avg=(c,X)=>mean(c,e=>{const o=e.r&&otherOf(e.r,c),y=o?perOf(e.r,c)*app(o,X):0;return y>0?[y,true,o!==X]:[app(c,X)]});
/** Сколько единица стоила, когда её добавили: свой курс или курс того дня, в другие валюты тоже курсами того дня. Просьба пользователя, 28.12.2026 */
const then=(c,X)=>c===X?1:mean(c,e=>{const h=e.h||{},o=e.r&&otherOf(e.r,c),x=o?perOf(e.r,c)*(o===X?1:h[X]>0&&h[o]>0?h[X]/h[o]:app(o,X)):h[X];return[x>0?x:app(c,X)]}).u||app(c,X);
/** Рядом с тогдашней суммой стоит сегодняшняя, поэтому с переключателем «Ваши курсы» в сегодняшний итог не идут: они и есть «тогда» */
const mode=()=>G.was&&G.by==='own'?'app':G.by;
/** Цена единицы c в X. 1200 $ в долларах всегда 1200 $ */
const price=(c,X=main(),by=mode())=>c===X?1:by==='own'?avg(c,X).u||app(c,X):by==='market'?mkt(c,X):app(c,X);
const val=(v,a,c,by)=>v*price(a,c,by),known=(c,by)=>mine().filter(x=>price(x,c,by)>0),all=(c,by)=>known(c,by).reduce((s,x)=>s+val(bal(x),x,c,by),0);
const allThen=X=>known(X).reduce((s,c)=>s+bal(c)*then(c,X),0);
/** Курс пропал у всех источников: своя сумма на месте, в итог не входит, и это сказано. Иначе пустел весь итог */
const lost=()=>{const l=known(main());return mine().filter(c=>!l.includes(c))};
/** Три буквы, как на главном экране: их для этого и придумали (пользователь, 28.12.2026). Полное название в копилке не писать */
const bankS=()=>{const o=chosen();return o?o.b.short||o.b.name:null},bankName=()=>{const s=bankS();return s?inLang(s):''};
/** Чем считать нетронутые деньги: как главный экран (свои курсы из меню, выбранный банк), иначе рыночным */
const base=()=>G.by==='market'||!manual&&!chosen()?'market':'app',day=(c,X)=>base()==='market'?mkt(c,X):app(c,X);
/** Что участвует в итоге: any – курсы, выбранные человеком, rest – нетронутые, conv – есть ли вообще что переводить */
const used=()=>{let any=false,rest=false,conv=false;for(const X of tops())for(const c of mine())if(c!==X){const a=avg(c,X);conv=true;any=any||a.any;rest=rest||a.rest}return{any,rest,conv}};
/** Убрали дополнение или сняли банк, а под итогом стоял он: дальше рыночный. Вернут дополнение – молча обратно не переключаем */
const settleBy=()=>{if(V.s==='ok'&&G.by==='app'&&!manual&&!(add&&P.on)){G.by='market';keepV(()=>{G.by='market'},1)}};
const byText=()=>{const u=used(),T=L.pig;if(mode()==='own'&&u.any)return!u.rest||manual?T.byOwn:T.byMix(chosen()?bankName():'');
 return base()==='market'?T.byMkt(when(live?live.t:Date.now())):manual?T.byMenu:T.byBank(bankName(),shortDay(chosen().b.t),bankOld())};
/** Из чего выбирать под итогом. Один рыночный – выбирать нечего, строка не нажимается */
const byList=()=>{const u=used(),T=L.pig;return[...(u.any&&!G.was?[['own',T.own,u.rest?manual?T.restMenu:chosen()?T.restBank(bankName()):T.restMkt:T.ownH]]:[]),...(manual||chosen()?[['app',manual?T.menu:bankName(),manual?T.menuH:bankOld()?T.bankO(shortDay(chosen().b.t)):T.bankH]]:[]),['market',T.mkt,T.mktH]]};
const grp=x=>x>=1e4?Math.round(x).toLocaleString(L.loc):six(x),sixth=x=>grp(x>=1e5?x:+x.toPrecision(6)),near=x=>grp(+x.toFixed(x<10?3:2)),unit=(c,o,p)=>{const r=pairAs(c,o,p);return`1${NB}${symOf(r.a)} = ${near(r.v)}${NB}${symOf(r.b)}`};
const byBtn=()=>!used().conv?'':byList().length>1?`<button type="button" class="byb" data-pg="by" data-k="by"><span>${esc(byText())}</span>${DOWN}</button>`:`<p class="byt">${esc(byText())}</p>`;
function byDlg(){
 settle();
 const m=main(),l=byList(),now=mode()==='own'&&l[0][0]==='own'?'own':base();
 win(`<h2>${L.pig.byAsk}</h2><p class="note" style="margin:0 0 8px">${L.pig.byP}</p><div class="card" role="radiogroup" aria-labelledby="dlgT">${l.map(([k,a,h])=>`<button type="button" class="item rd" role="radio" aria-checked="${k===now}" data-pby="${k}"${k===now?' autofocus':''}>${text(a,h)}<b class="cost">${cash(all(m,k),m)}</b></button>`).join('')}</div>`);
}

// ---- главный экран, режим «Копилка»
const moved=c=>known(c).some(x=>x!==c); // «100 $, было 100 $» не писать
/** Лежит только эта валюта: сумма точная, до копейки, без «≈» */
const sumOf=c=>!known(c).length?'–':known(c).every(x=>x===c)?mon(bal(c),c):(c===main()?'':'≈ ')+cash(all(c),c);
const total=()=>{const [a,...b]=tops();const t=sumOf(a),n=t.length;return`<div class="pgt"><button type="button" class="tot" data-go="pcur" data-k="tot"><span>${L.pig.all}</span>${DOWN}</button><b${n>14?` class="lg${n>19?' xl':''}"`:''}>${n>14?t.replace(/\u00a0([^\u00a0]+)$/,' $1'):t}</b>${G.was&&moved(a)?`<p class="pgo">${L.pig.was(cash(allThen(a),a))}</p>`:''}<div class="oth">${b.map(c=>`<b>${sumOf(c)}${G.was&&moved(c)?` <span class="pgo">${L.pig.was2(cash(allThen(c),c))}</span>`:''}</b>`).join('')}</div>${lost().length?`<p class="byt">${esc(L.pig.without(lost().join(', ')))}</p>`:''}${byBtn()}</div>`};
const listed=()=>total()+`<button type="button" class="wide fill add" data-pg="add" data-k="add">${L.pig.add}</button><h3>${L.pig.list}</h3><div class="card wl">${mine().map(c=>`<button type="button" class="item" data-pg="pile" data-c="${c}" data-k="pile${c}">${text(nameOf(c),c)}<span class="pm"><b>${mon(bal(c),c)}</b>${c===main()?'':`<small>${price(c)>0?'≈ '+cash(val(bal(c),c,main()),main()):L.pig.noRate}</small>`}</span>${ICON.go}</button>`).join('')}</div>`;
/** Записей нет. Метка fx-pig переезжает на новый телефон вместе с настройками, а сами записи нет: сказать, где они */
const empty=()=>{const T=L.pig,left=V.s==='none'&&ls.get('fx-pig');return`<div class="empt"><h4>${left?T.movedT:T.empT}</h4><p>${left?T.movedP:T.empP}</p>${left?'':`<p class="note">${N?T.empN:T.empW}</p>`}</div>${left?`<button type="button" class="wide" style="margin-top:20px" data-pg="load" data-k="load">${T.load}</button>`:''}<button type="button" class="wide fill add"${left?'':' style="margin-top:20px"'} data-pg="add" data-k="add">${T.add}</button>`};
/** Не открылось: сказать почему и ничего не затирать */
const trouble=()=>{const T=L.pig,s=V.s,[t,p]={broken:[T.brokenT,T.brokenP],new:[T.newT,T.newP(!N)],nokey:[T.noKeyT,T.noKeyP],full:[T.noRoom,'']}[s]||[T.failT,''];
 return`<div class="empt"><h4>${t}</h4>${p?`<p>${p}</p>`:''}</div>${s==='broken'?`<button type="button" class="wide fill add" style="margin-top:20px" data-pg="load" data-k="load">${T.load}</button>`:''}${s==='new'?'':`<button type="button" class="wide" style="margin-top:${s==='broken'?10:20}px" data-pg="retry" data-k="retry">${L.retry}</button>`}${s==='broken'?`<button type="button" class="wide hold" id="pgNew" style="margin-top:10px"><i></i><span>${T.over}<small>${esc(L.wipe.hold)}</small></span></button>`:''}`};
const pad=(no,held)=>`<div class="pk">${[1,2,3,4,5,6,7,8,9].map(x=>`<button type="button" data-pn="${x}" data-k="pn${x}" aria-disabled="${!!held}">${x}</button>`).join('')}${no?`<button type="button" class="no" data-pg="forgot" data-k="pnf">${no}</button>`:'<span></span>'}<button type="button" data-pn="0" data-k="pn0" aria-disabled="${!!held}">0</button><button type="button" data-pn="x" data-k="pnx" aria-label="${L.pig.del1}">${DEL}</button></div>`;
const dots=(n,bad)=>`<div class="p8${bad?' bad':''}" aria-hidden="true">${Array.from({length:PIN},(_,i)=>`<i${i<n?' class="on"':''}></i>`).join('')}</div><p class="pgsr" role="status">${n?L.pig.typed(n):''}</p>`; // вслух: сколько набрано, без самих цифр
const inside=()=>V.s!=='ok'&&V.s!=='none'?trouble():locked()?lockHtml():!opened?'':mine().length?listed():empty();
let shownHtml='';
function paint(force){
 const e=$('pigm');if(!on){if(e)e.remove();shownHtml='';return}
 if(lift&&lift.on){if(!force)return;letGo()}
 const h=inside();
 if(e&&h===shownHtml&&!force)return;
 shownHtml=h;const a=document.activeElement,k=e&&e.contains(a)&&a.dataset.k;
 if(e)e.innerHTML=h;else{const d=document.createElement('div');d.id='pigm';d.setAttribute('translate','no');d.innerHTML=h;$('two').before(d)} // переводчик браузера отправил бы суммы к себе
 if(k){const b=$('pigm').querySelector(`[data-k="${k}"]`)||!locked()&&$('pigm').querySelector('button');if(b)b.focus({preventScroll:true})} // иначе с клавиатуры и вслух начинали сначала после каждой записи
 if($('pgNew'))holdTo($('pgNew'),async()=>{const s=await unlock('','over');paint(true);if(s!=='ok'&&s!=='late')sorry(s)});
}
/** Кнопка в шапке: свинка ведёт в копилку, $ и € обратно */
function button(){$('rf').innerHTML=on?SWAP:JAR;$('rf').setAttribute('aria-label',on?L.gCur:L.pig.name);$('pick').dataset.go=on?'pcur':'currencies'}
/** Туда и обратно. С ПИН-кодом каждый вход спрашивает заново. kept – записи уже открыты: только что загрузили копию */
function set(v,kept){
 if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();
 if(!kept)close();
 on=v;buf='';msg='';draft=null;hush();
 for(const i of ['list','quick'])$(i).style.display=v?'none':'';
 button();paint(true);countdown();scrollTo(0,0);if(!v)draw(false);else if(!opened)enter();
}
async function enter(){
 if(V.s!=='ok'&&V.s!=='none')await look();
 if(on&&!opened&&!V.pin)await unlock();
 paint(true);countdown();
}
$('rf').addEventListener('click',()=>{set(!on);$('rf').focus({preventScroll:true})});
window.fxBack=(was=>()=>{if(sub&&$('dlg').open){money('');return true}return was()||on&&!su&&(set(false),true)})(window.fxBack);

// ---- «Обновить вручную» внизу: ответ на месте самой надписи
$('updl').addEventListener('click',()=>byHand());
const updText=()=>{const t=manual?L.pig.backMkt:told&&state==='loading'?L.loading:told?(state==='fail'?L.old(asOf()):up1(L.live(asOf()))):L.pig.byHand;if($('updl').textContent!==t)$('updl').textContent=t};
const tick=()=>{updText();settleBy();if(on&&opened){paint();repile()}};
/** Открытая валюта: пришёл новый курс или наступил новый день. Полоску «Отменить» и удержание не трогаем */
let pileHtml='';
function repile(){
 if(!stack.includes('pile')||!opened||$('dlg').open||document.querySelector('#pgDel.on')||pileHtml===SCREENS.pile.html())return;
 const t=$('pgT');fill('pile');if(t&&t.className==='in')document.querySelector('#s-pile h3').append(t);
}

// ---- ПИН-код: ровно четыре цифры, четвёртая сама ведёт дальше, кнопок «Дальше» и «Войти» нет. Подошёл ли код, решает хранилище
let buf='',msg='',timer=0,busy=false,at='';
const left=()=>V.guess?Math.max(0,Math.ceil((till-ticks())/1000)):0;
const pause=()=>{const s=left();return L.pig.pause(`<span aria-hidden="true">${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}</span>`)}; // отсчёт вслух не читать каждую секунду
/** Набранное относится к одному экрану: бросили смену кода на середине, и на входе начинаем с пустых кружков */
const here=()=>stack.includes('step')?'step':'main',got=()=>{if(at!==here()){at=here();buf='';msg=''}return buf.length};
const cap=()=>left()?pause():msg;
const lockHtml=()=>`<div class="pn v${left()?' held':''}"><h4>${L.pig.enter}</h4>${dots(got(),msg&&!buf)}<div class="pcap${msg||left()?' bad':''}" role="status">${cap()}</div>${pad(L.pig.forgot,left())}</div>`;
/** Тот же экран: меняем кружки и подпись на месте. Клавиатура, созданная заново после каждой цифры, теряла клавиши и чтение вслух */
function patch(){
 const st=stack.includes('step'),el=$(st?'s-step':'pigm'),a=el&&el.querySelector('.pn');if(!a||!st&&!(on&&locked()&&V.s==='ok'))return false;
 const h=st?SCREENS.step.html():lockHtml(),d=document.createElement('div');d.innerHTML=h;const b=d.firstElementChild,q=(e,s)=>e.querySelector(s);
 if(q(a,'h4').textContent!==q(b,'h4').textContent)return false;
 a.className=b.className;for(const s of ['.p8','.pgsr']){q(a,s).className=q(b,s).className;if(q(a,s).innerHTML!==q(b,s).innerHTML)q(a,s).innerHTML=q(b,s).innerHTML}
 const x=q(a,'.pcap'),y=q(b,'.pcap'),m=q(x,'span'),n=q(y,'span');x.className=y.className;if(m&&n)m.textContent=n.textContent;else if(x.innerHTML!==y.innerHTML)x.innerHTML=y.innerHTML;
 const p=[...b.querySelectorAll('[data-pn]')];a.querySelectorAll('[data-pn]').forEach((e,i)=>{if(p[i].hasAttribute('aria-disabled'))e.setAttribute('aria-disabled',p[i].getAttribute('aria-disabled'))});
 if(!st)shownHtml=h;return true;
}
function redraw(){if(patch());else if(stack.includes('step'))fill('step');else paint(true);countdown()}
/** Пока идёт пауза, экран сам отсчитывает секунды, в том числе сразу после запуска */
function countdown(){clearInterval(timer);if(left())timer=setInterval(()=>{if(!left())msg='';if(stack.includes('step')||on&&locked())redraw();else if(!left())clearInterval(timer)},1000)}
const padOn=()=>stack[stack.length-1]==='step'||on&&locked()&&V.s==='ok'&&!stack.length;
async function press(k){
 const step=stack.includes('step'),old=!step||F.now()==='old',w=here(),T=L.pig;got();if(busy||old&&left())return;
 if(k==='x')buf=buf.slice(0,-1);else{buf+=k;msg=''}
 redraw();
 if(buf.length<PIN)return;
 busy=true;await new Promise(r=>setTimeout(r,180)); // четвёртый кружок успевает закраситься
 if(w!==here()||!padOn()||buf.length<PIN){busy=false;buf='';return}
 if(!old){busy=false;return F.next()}
 const code=buf,s=await unlock(code);busy=false;
 if(s==='late')return;
 buf='';
 if(['broken','new','nokey'].includes(s)){if(stack.includes('step'))back();if(on)paint(true);else sorry(s);return}
 if(s!=='ok'){msg=s==='bad'?V.guess?left()||V.left<1?'':T.badN(V.left):T.bad:s==='wait'?'':s==='full'?T.noRoomPin:T.failT;return redraw()}
 msg='';
 if(!step){paint(true);scrollTo(0,0);return}
 if(!stack.includes('step'))return rest(); // ушли, пока код проверялся
 F.old=code;if(!on&&!F.keep)close();F.next();
}
document.addEventListener('keydown',e=>{
 if(!padOn()||$('dlg').open||su||e.ctrlKey||e.metaKey||e.altKey)return;
 if(/^\d$/.test(e.key))press(e.key);else if(e.key==='Backspace')press('x');else return;
 e.preventDefault();
});
// Включить, сменить, отключить: по шагу на экран
let F=null;
const FLOW={make:['fresh','again'],change:['old','fresh','again'],off:['old'],ask:['old']};
/** done(новый код, прежний). keep: после верного кода записи нужны открытыми, даже если копилка не на экране */
function flow(kind,done,keep){
 let i=0,first='';buf='';msg='';at='step';const W=FLOW[kind];
 F={now:()=>W[i],n:1,of:W.length,kind,keep,old:'',
  async next(){
   if(W[i]==='fresh')first=buf;
   if(W[i]==='again'&&buf!==first){buf='';i--;F.n=i+1;msg=L.pig.diff;return redraw()}
   buf='';msg='';i++;F.n=i+1;
   if(i<W.length)return redraw();
   const old=F.old;back();F=null;await done(first,old);if(stack.includes('settings'))fill('settings');if(on)paint(true); // под экраном кода могла лежать закрытая копилка
  }};
 open('step');countdown();
}
const HEAD={old:()=>F.kind==='change'?L.pig.enterOld:L.pig.enter,fresh:()=>F.kind==='change'?L.pig.makeNew:L.pig.make,again:()=>L.pig.again};
SCREENS.step={title:()=>L.pig.flow[F.kind],can:()=>!!F,bye(){F=null;buf=msg=''}, // бросили на середине: прежний код в памяти не держать
 html:()=>{const w=F.now(),old=w==='old',c=old?cap():msg;return`<div class="pn v${old&&left()?' held':''}"><span class="cat"></span><h4>${HEAD[w]()}</h4>${F.of>1?`<p>${L.su.step(F.n,F.of)}</p>`:F.kind==='off'?`<p>${L.pig.offP}</p>`:''}${dots(got(),msg&&!buf)}<div class="pcap${c?' bad':''}" role="status">${c||(old?'':w==='fresh'&&F.kind==='make'?L.pig.d4x:L.pig.d4)}</div>${pad(old?L.pig.forgot:'',old&&left())}</div>`}};
function forgot(){
 settle();
 const T=L.pig;win(`<h2>${T.fgT}</h2><p>${T.fgP}</p><p class="note">${esc(copyNote())} ${T.fgN}</p><div class="bt pgb"><button type="button" class="wide" data-close>${esc(L.cancel)}</button><button type="button" class="wide hold" id="pgWipe"><i></i><span>${T.fgGo}<small>${esc(L.wipe.hold)}</small></span></button></div>`);
 holdTo($('pgWipe'),()=>{$('dlg').close();queue(async()=>{
  const v=viewS(),eyes=V.eyes&&V.eyes0;close();await vault('wipe');newMark();ls.set('fx-pig',null);await look();
  await vault('view',v);if(eyes)await vault('guard','eyes','1','');await look(); // валюты итога и прочее остаются
  draft=null;hush();buf=msg='';if(stack.includes('step'))back();F=null;if(stack.includes('settings'))fill('settings');if(on)await enter();
 })});
}
// Ушли надолго: копилка закрыта. С «Защитой от чужих глаз» через минуту, без неё через десять (пользователь, 28.12.2026)
let away=null,awayT=0,handed=false;
const limit=()=>V.eyes?6e4:6e5,bare=()=>V.pin&&(opened||stack.includes('step')); // начатая смена кода закрывается тоже, откуда бы её ни открыли: иначе через час свой код ставил любой
/** Недописанное держит хранилище: в приложении память самого приложения, а не страницы, её после верного кода отдают один раз */
const hand=d=>{handed=!!d;vault('draft',d?JSON.stringify(d):'')};
function lock(){
 if($('dlg').open)$('dlg').close();
 leave();blank();const d=draft;while(stack.length)back();
 hush();F=null;close();hand(d);handed=false;draft=null;buf=msg='';busy=false;
 paint(true);countdown();
}
document.addEventListener('visibilitychange',()=>{
 clearTimeout(awayT);
 if(document.hidden){
  away=ticks();letGo();
  if(opened){const d=D&&D.kind==='add'&&D.v.trim()?D:draft;if(d)hand(d)}
  if(bare())awayT=setTimeout(()=>{if(document.hidden&&bare())lock()},limit()); // закрыть заранее: тогда, вернувшись, суммы не мелькнут
  return;
 }
 const d=away===null?0:ticks()-away; // часы перевели назад – закрыта
 if(bare()&&!(d>=0&&d<limit())){lock();return}
 if(handed)hand(null);
 repile();countdown();
});

// ---- окна копилки: переводчик браузера отправил бы суммы к себе, а закрытое окно не должно хранить набранное
const win=h=>{dialog(h);$('dlg').translate=false};
const blank=()=>{const d=$('dlg');if(!d.open&&!d.translate){d.innerHTML='';d.translate=true}};

// ---- удаление: держать две секунды, как в «Стереть всё». no() – почему нельзя
function holdTo(b,go,no=()=>''){
 let t=0;const stop=()=>{clearTimeout(t);t=0;b.classList.remove('on')},start=()=>{if(t)return;const w=no();if(w){$('pgW').hidden=false;$('pgW').textContent=w;return}b.classList.add('on');t=setTimeout(()=>{t=0;b.classList.remove('on');if(b.isConnected)go()},HOLD)};
 b.addEventListener('pointerdown',e=>{if(e.target.hasPointerCapture(e.pointerId))e.target.releasePointerCapture(e.pointerId);if(e.isPrimary&&!e.button)start()});
 for(const n of ['pointerup','pointercancel','pointerleave','blur'])b.addEventListener(n,stop);
 b.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();start()}else stop()});
 b.addEventListener('keyup',stop);b.addEventListener('contextmenu',e=>e.preventDefault());
}

// ---- одна валюта: сколько, по какому курсу, история
SCREENS.pile={translate:false,title:()=>nameOf(cur),can:()=>opened&&bal(cur)>0,
 after(){holdTo($('pgDel'),async()=>{const c=cur;hush();if(await safe(()=>{delete G.wal[c]}))fresh()})},
 html(){
  const c=cur,o=c===main()?tops()[1]:main();
  return pileHtml=`<div class="pbig"><b>${mon(bal(c),c)}</b>${o&&!(price(c,o)>0)?`<p>${up1(L.pig.noRate)}</p>`:o?`<p>≈ ${cash(val(bal(c),c,o),o)}</p><small>${esc(`${unit(c,o,price(c,o))}, ${who(c,o)}`)}</small>${G.was?`<p class="pgo">${L.pig.was(cash(bal(c)*then(c,o),o))}</p>`:''}`:''}</div>
<div class="two2"><button type="button" class="wide" data-pg="take" data-k="take">${svg('minus')}${L.pig.take}</button><button type="button" class="wide fill" data-pg="put" data-k="put">${svg('plus')}${L.pig.put}</button></div>
<h3>${L.pig.hist}</h3><div class="card">${[...log(c)].reverse().map(e=>`<button type="button" class="hr" data-pg="fix" data-i="${e.i}" data-k="h${e.i}"><span><b class="${e.v<0?'dn':'up'}">${e.v<0?'−':'+'}${mon(Math.abs(e.v),c)}</b><small>${esc([`${dayTitle(midnight(e.t))[0]}, ${clock(e.t)}`,e.v>0&&(e.r||e.m)?said(e.r||{...e.m,s:null},c)+(e.r?'':', '+(e.m.s?sayS(e.m.s):L.pig.who[e.m.k||'mkt'])):'',e.k,e.e?L.pig.edited:''].filter(Boolean).join(', '))}</small></span>${ICON.go}</button>`).join('')}</div>
<button type="button" class="wide hold soft" id="pgDel"><i></i><span>${L.pig.delAll}<small>${L.pig.delAllH}</small></span></button>`}};
const said=(r,c)=>(r.a===c?L.pig.at(`${sixth(r.v)}${NB}${symOf(r.b)}`):`1${NB}${symOf(r.a)} = ${sixth(r.v)}${NB}${symOf(r.b)}`)+(r.s?', '+sayS(r.s):'');
/** Чей курс у валюты. У банка нет такой пары – считали по рынку, так и подписано */
function who(c,o){const a=avg(c,o),T=L.pig.who;return mode()==='own'&&a.any?a.rest?T.avg:a.via?T.via:a.mix?T.mix:T.own:base()==='market'?T.mkt:manual?T.menu:deal(c,o)?bankName():T.mkt}

// ---- окно с деньгами: добавить, взять, исправить. D – то, что вписано, переживает выбор курса и валюты
let D=null,sub=false,draft=null,saving=false; // draft – недописанное: задел мимо окна, и сумма не пропадает. sub – поверх стоит выбор курса или валюты
/** Откуда может быть курс. app – свежий каждый день, в запись не идёт. fix – число запомнится в записи: курс банка на сегодня, обменники за сегодня, прежний курс записи.
 per – сколько валюты D.o за единицу c */
function sources(c){
 const T=L.pig,t=D.o,b=!manual&&deal(c,t),m=base()==='market',l=[m||!manual&&!b?{id:'app',n:T.mkt,h:when(live?live.t:Date.now()),per:day(c,t)}:{id:'app',n:manual?T.menu:bankName(),h:manual?T.srcMenu:T.srcBank,per:day(c,t)}];
 if(!(l[0].per>0))l[0].h=T.noRate;
 if(D.keep&&otherOf(D.keep,c)===t)l.push({id:'keep',n:T.srcKeep,h:sayS(D.keep.s),per:perOf(D.keep,c),fix:1});
 if(b)l.push({id:'bank',n:bankName(),h:T.srcDay,per:b,s:bankS(),fix:1});
 for(const e of diary().x.filter(e=>sameDay(e.t)).reverse()){const x=e.b===t&&e.k[c]?e.k[c][0]:e.b===c&&e.k[t]?1/e.k[t][0]:0;if(x>0&&x<Infinity)l.push({id:'b'+e.t,n:T.booth(L.no(e.n)),s:{n:e.n},h:(e.c?e.c+', ':'')+T.today(clock(e.t)),per:x,fix:1})}
 return l;
}
const plain6=x=>six(+x.toPrecision(5));
const srcNow=()=>D.at; // источник запоминаем, когда рисуем окно: записать нужно тот курс, что человек видел
const need=()=>D.kind!=='take'&&!D.neg;
/** На что меняли эту валюту: на первую валюту итога, а её саму на вторую. Драмы тоже покупают (просьба пользователя, 28.12.2026) */
const foes=c=>[...new Set([...tops(),...shown(),'USD','EUR'])].filter(x=>x!==c&&R[x]>0),foe=c=>foes(c)[0];
const per=()=>{if(D.src==='paid'){const v=r3(parse(D.v)),p=parse(D.paid);return v>0&&p>0?p/v:NaN}if(D.src!=='own'){const x=srcNow();return x?x.per:NaN}if(D.pre&&D.rate===D.pre)return D.prex;const v=parse(D.rate),r=pairOf(D.c,D.o,app(D.c,D.o));return v>0?(r.a===D.c?v:1/v):NaN}; // pre – число этой записи, его не трогали: берём точное, а не округлённое до пяти цифр
const num=(id,k,v,label)=>`<input id="${id}" data-pi="${k}" value="${esc(v)}" placeholder="0" inputmode="decimal" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="${label}"`;
const chips=(l,at,k)=>`<div class="pgc">${l.map(([v,t])=>`<button type="button" data-${k}="${esc(v)}" aria-pressed="${v===at}">${esc(t)}</button>`).join('')}</div>`;
const TITLE={add:'add',take:'takeT',fix:'fix'},DO={add:'put',take:'take',fix:'save'};
/** Число курса так, как его пишут на табло: за единицу той валюты, что дороже */
const face=(x,f=plain6)=>{const r=pairOf(D.c,D.o,app(D.c,D.o));return x>0?f(r.a===D.c?x:1/x):''},faceT=x=>face(x,v=>grp(+v.toPrecision(5))); // faceT – с пробелами, для чтения
/** Курс одной строкой-кнопкой. Поле появляется, только если человек сам решил вписать курс или сколько отдал */
function rateHtml(at){
 const c=D.c,r=pairOf(c,D.o,app(c,D.o)),sign=x=>`<button type="button" class="foe" data-pg="foe" aria-label="${esc((D.src==='paid'?L.pig.foeP:L.pig.foe)(nameOf(D.o)))}">${x}${DOWN}</button>`;
 const line=`<button type="button" class="rl" data-pg="src" id="pgS"${at('')===' autofocus>'?' autofocus':''}><span id="pgE"></span><b>${esc(D.src==='own'?L.pig.ownR:D.src==='paid'?L.pig.paid:`${D.src==='bank'?L.pig.memo(srcNow().n):srcNow().n}, ${faceT(srcNow().per)||L.pig.noRate}`)}${DOWN}</b></button>`;
 if(D.src==='own')return line+`<label class="rfx">${r.a===D.o?sign('1'+NB+symOf(r.a))+'<span>=</span>':`<span>1${NB}${symOf(r.a)} =</span>`}${num('pgR','rate',D.rate,L.pig.ownR)}${at('pgR')}${r.b===D.o?sign(symOf(r.b)):`<span>${symOf(r.b)}</span>`}</label>`;
 if(D.src==='paid')return line+`<label class="rfx"><span>${L.pig.paidL}</span>${num('pgP','paid',D.paid,L.pig.paid)}${at('pgP')}${sign(symOf(D.o))}</label>`;
 return line;
}
/** Сколько из этой записи уже взяли: столько в ней должно остаться */
const spent=()=>r3(D.was-room(D.c,D.i));
function money(focus='pgV'){
 settle();sub=false;const all=sources(D.c);D.at=all.find(x=>x.id===D.src);if(!['own','paid'].includes(D.src)&&!D.at){D.src='app';D.at=all[0]} // банк убрали или наступил новый день, пока окно ждало
 if(D.kind==='fix'&&D.src==='app'&&D.m&&otherOf(D.m,D.c)===D.o)D.at={...D.at,n:D.m.s?sayS(D.m.s):L.pig[D.m.k||'mkt'],per:perOf(D.m,D.c)}; // в старой записи – курс того дня, как в истории
 const T=L.pig,c=D.c,have=[...new Set([...mine(),...shown()])].slice(0,4),l=have.includes(c)?have:[...have.slice(0,3),c],at=x=>focus===x?' autofocus>':'>',add=D.kind==='add';
 win(`<h2>${T[TITLE[D.kind]]}</h2>${add&&!D.one?'':`<p class="note" style="margin:0">${esc(D.kind==='fix'?T.when(D.neg,dayTitle(midnight(D.t)).slice(-1)[0],clock(D.t)):nameOf(c))}</p>`}
<label class="psum">${num('pgV','v',D.v,T.sum)}${at('pgV')}<span>${symOf(c)}</span></label>
${add&&!D.one?chips([...l.map(x=>[x,x]),['more',T.other]],c,'pc'):''}${D.kind==='take'?`<div class="avl"><span>${T.have(mon(bal(c),c))}</span><button type="button" data-pq="all">${T.every}</button></div>`:''}
${need()?rateHtml(at):''}<input class="cm" id="pgK" data-pi="k" value="${esc(D.k)}" placeholder="${T.note}" maxlength="60" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done">
<div class="stk"><p class="was" id="pgW" role="status"></p>
<div class="bt pgb">${D.kind==='fix'?`<button type="button" class="wide hold soft" id="pgRm"><i></i><span>${T.del}<small>${esc(L.wipe.hold)}</small></span></button>`:''}<button type="button" class="wide fill" id="pgGo" data-pg="ok"></button></div></div>`);
 if(D.kind==='fix')holdTo($('pgRm'),async()=>{hush();const d=D,i=d.i;if(!await safe(()=>{G.wal[c]=log(c).filter(e=>e.i!==i);return sane(log(c))}))return;if(D===d){D=null;$('dlg').close()}fresh()},()=>spent()>0&&!D.neg?T.noDel(mon(spent(),c)):'');
 recount();
}
/** Подписи и кнопка под вписанное; поля при этом не трогаются */
function recount(){
 const T=L.pig,v=r3(parse(D.v)),ok=v>0&&v<=MAX&&r3(v)>0,c=D.c,now=bal(c),x0=need()?per():1,odd=x0>0&&!okX(x0),x=odd?NaN:x0,e=$('pgE'),w=$('pgW'),put=t=>`<span>${t}</span>`,wh=t=>`<span class="wh">${t}</span>`,go=$('pgGo');let less=false,t='';
 if(e){const p=x>0?pairAs(c,D.o,x):null;e.textContent=ok&&p?D.src==='paid'?`1${NB}${symOf(p.a)} = ${near(p.v)}${NB}${symOf(p.b)}`:'≈ '+cash(v*x,D.o):T.rate}
 const will=(s,b)=>put(`${s} <b>${mon(b,c)}</b>`);
 if(D.kind!=='fix'&&count(G.wal)>=CAP){less=true;t=put(T.full(CAP.toLocaleString(L.loc)))}
 else if(v>MAX||ok&&D.kind!=='take'&&(q=>q>MAX&&q>now)(r3(now-(D.was||0)+(D.neg?-v:v)))){less=true;t=put(T.big)}
 else if(D.kind==='add')t=now>0?ok?will(T.will,r3(now+v)):put(T.now(mon(now,c))):'';
 else if(D.kind==='take'||D.neg){const max=D.neg?r3(room(c,D.i)-D.was):now;less=ok&&v>max;
  t=less?put(`<b>${D.neg?T.max(mon(max,c)):T.more}</b>`):ok&&(!D.neg||v!==-D.was)?will(T.left,D.neg?r3(now-D.was-v):r3(max-v))+(D.kind==='take'&&r3(max-v)===0?wh(T.gone):''):''}
 else{const min=spent();less=ok&&v<min;t=less?put(`<b>${T.min(mon(min,c))}</b>`):ok&&v!==D.was?will(T.will,r3(now-D.was+v)):''}
 if(need()&&!less&&ok){
  if(odd)t+=wh(T.odd);
  else if(!(x>0)&&D.src!=='app')t+=wh(D.src==='paid'?T.needPaid:T.needRate);
  else if((D.src==='own'||D.src==='paid')&&(q=>q>1.6||q<.6)(x/mkt(c,D.o)))t+=wh(T.far);
  // Итог считают не по вписанным курсам: сказать до нажатия, а не после
  else if(D.src!=='app'&&!G.was&&G.by!=='own'&&Math.abs(x/price(c,D.o)-1)>1e-6)t+=wh(esc(T.els((s=>chosen()&&s.startsWith(bankName())?s:s[0].toLowerCase()+s.slice(1))(byText()))));
 }
 w.innerHTML=t;w.hidden=!t;go.disabled=saving||!ok||!(x>0)&&D.src!=='app'||less;go.textContent=T[DO[D.kind]]+(D.kind!=='fix'&&!go.disabled?' '+mon(r3(v),c):'');
 // Подсказка выросла и накрыла поле, в котором печатают: на низком окне подвинуть
 const a=document.activeElement,k=a&&a.dataset&&a.dataset.pi&&w.closest('.stk');if(k){const d=a.getBoundingClientRect().bottom+8-k.getBoundingClientRect().top;if(d>0)$('dlg').scrollTop+=d}
}
const pair5=(c,o,x)=>{const p=pairOf(c,o,x);return{...p,v:+p.v.toPrecision(5)}}; // столько же знаков, сколько видно в окне
/** Курс дня, когда добавили: пара для истории и цена в соседних валютах, чтобы потом сказать, сколько это стоило */
function dayOf(c,o){
 const x=day(c,o),mk=base()==='market'||!manual&&!deal(c,o),h=Object.fromEntries([...new Set([...tops(),o,...shown(),...NEAR])].filter(X=>X!==c).map(X=>[X,+day(c,X).toPrecision(7)]).filter(([,x])=>x>0&&okX(x)).slice(0,20));
 return{...(x>0&&okX(x)?{m:{...pair5(c,o,x),...(mk?{}:manual?{k:'menu'}:{s:bankS()})}}:{}),...(Object.keys(h).length?{h}:{})};
}
/** Записывает окно с деньгами. Окно закрывается, только когда запись лежит на диске */
async function done(){
 if(!D||saving||$('pgGo').disabled)return;
 const d=D,kind=d.kind,c=d.c,v=r3(parse(d.v)),x=need()?per():0,src=srcNow(),k=d.k.trim(),id=kind==='fix'?d.i:newId(),t=Date.now(),fixR=need(),m=kind==='add'?dayOf(c,d.o):{},
  r=!fixR||d.src==='app'||!(x>0)?null:d.src==='keep'?d.keep:{...pairAs(c,d.o,x),...(src&&src.s?{s:src.s}:{})},same=(p,q)=>!p&&!q||!!p&&!!q&&otherOf(p,c)===otherOf(q,c)&&Math.abs(perOf(p,c)/perOf(q,c)-1)<=1e-9&&JSON.stringify(p.s)===JSON.stringify(q.s);
 let old=null,idle=false;
 const go=()=>{ // на сайте может выполниться ещё раз поверх записей другой вкладки, поэтому всё проверяет сама
  if(kind!=='fix'){if(count(G.wal)>=CAP)return false;(G.wal[c]=log(c)).push({i:id,t,v:kind==='take'?-v:v,k,...(r?{r}:{}),...m});return sane(log(c))}
  const e=log(c).find(e=>e.i===id),n=d.neg?-v:v;if(!e)return false;
  old=JSON.parse(JSON.stringify(e));idle=e.v===n&&(e.k||'')===k&&(!fixR||same(r,e.r));if(idle)return false;
  Object.assign(e,{v:n,k,e:Math.max(t,(e.e||0)+1)}); // часы перевели назад: новая правка всё равно новее
  if(fixR){if(r)e.r=r;else delete e.r}
  return sane(log(c));
 };
 saving=true;$('pgGo').disabled=true;const ok=await safe(go,true);saving=false;
 if(!ok&&!idle){ // не записалось: окно с вписанным остаётся. В другой вкладке уже взяли – остаток посчитан заново
  if(D!==d||!$('dlg').open||!sub&&!$('pgGo')){if(failed&&!locked())sorry(failed);return}
  if(kind==='fix'&&!log(c).some(e=>e.i===id)){D=null;$('dlg').close();fresh();return}
  if(sub)return;
  recount();if(failed){$('pgW').hidden=false;$('pgW').innerHTML=`<b>${esc(why(failed))}</b>`}return;
 }
 if(kind==='add')draft=null;
 if(D===d){D=null;if(sub||$('pgGo'))$('dlg').close()} // за это время окно мог занять другой вопрос
 fresh();if(!stack.length)scrollTo(0,0);if(idle)return;
 // «Отменить» трогает только эту запись: в другой вкладке могли добавить свою
 notice(kind==='fix'?L.pig.saved:(kind==='take'?'−':'+')+mon(v,c),kind==='add'?'up':kind==='take'?'dn':'',()=>safe(()=>{const l=log(c);if(!l.some(e=>e.i===id))return false;G.wal[c]=old?l.map(e=>e.i===id?old:e):l.filter(e=>e.i!==id);if(!sane(log(c)))return false;if(!G.wal[c].length)delete G.wal[c]}).then(fresh));
}
/** На шесть секунд: что записали и «Отменить». Потом исчезает само, следов на экране не остаётся.
 На экране валюты стоит в строке «История»: внизу полоска ложилась на «Удалить» */
let hushT=0;
function notice(t,cls,undo){
 hush();if(!on||!opened)return;
 const e=document.createElement('div');e.id='pgT';e.translate=false;e.setAttribute('role','status');e.innerHTML=`<b${cls?` class="${cls}"`:''}>${t}</b><button type="button">${L.pig.undo}</button>`;
 const h=stack.includes('pile')&&document.querySelector('#s-pile h3');if(h){e.className='in';h.append(e)}else if($('pigm'))$('pigm').before(e);else return;
 e.lastElementChild.onclick=()=>{hush();undo()};
 const wait=()=>{clearTimeout(hushT);hushT=setTimeout(()=>{if($('pgT')===e)hush()},6000)};wait();e.addEventListener('focusin',()=>clearTimeout(hushT));e.addEventListener('focusout',()=>{if($('pgT')===e)wait()}); // пока стоят на «Отменить», полоска не исчезает
}
function hush(){clearTimeout(hushT);if($('pgT'))$('pgT').remove()}
/** Взяли или удалили всё: на экране валюты делать нечего, возвращаемся к списку, строки с нулём там нет */
function fresh(){if(stack.includes('pile')){if(opened&&bal(cur)>0)fill('pile');else{while(stack.includes('pile'))back()}}paint(true)}
/** Валюта последнего пополнения: её скорее всего и добавляют снова */
const lastCur=()=>{let b=null;for(const c of mine())for(const e of log(c))if(e.v>0&&(!b||e.t>b.t))b={t:e.t,c};return b&&b.c};
function start(kind,x={}){
 if(!opened)return;
 leave();hush();if(kind==='add'&&draft&&!!draft.one===!!x.one&&(!x.one||draft.c===x.c)){D=draft;draft=null;return money()}
 D={kind,v:'',k:'',rate:'',paid:'',src:'app',c:lastCur()||(shown().includes(act)?act:shown()[0]),...x};D.o=D.r||D.m?otherOf(D.r||D.m,D.c):foe(D.c);money();
}
function srcDlg(){
 settle();const T=L.pig,c=D.c,r=pairOf(c,D.o,app(c,D.o)),cost=x=>`${faceT(x)}${NB}${symOf(r.b)}`,all=sources(c),
  card=l=>`<div class="card">${l.map(s=>`<button type="button" class="item rd" role="radio" aria-checked="${s.id===D.src}" data-ps="${s.id}"${s.id===D.src?' autofocus':''}>${text(s.n,s.h)}<b class="cost">${s.per?cost(s.per):''}</b></button>`).join('')}</div>`;
 win(`<h2>${T.src}</h2><p class="note" style="margin:0 0 8px">${esc(T.per1(symOf(r.a)))}</p><div role="radiogroup" aria-labelledby="dlgT"><h3 class="pgh">${manual?T.dailyM:T.daily}</h3>${card(all.filter(s=>!s.fix))}<h3 class="pgh">${T.lock}</h3>${card([...all.filter(s=>s.fix),{id:'own',n:T.ownDo,h:''},{id:'paid',n:T.paidDo,h:T.paidH}])}</div>`);sub=true;
}
const sorted=(q,first)=>{const l=search(q);first=[...new Set(first)].filter(c=>l.includes(c));return q.trim()?l:[...first,...l.filter(c=>!first.includes(c))]};
let pickO=false;
/** Список валют: какую добавляют или (o) к какой валюте курс. Про «на что меняли» не спрашивать: деньги могли и купить, и просто иметь (пользователь, 28.12.2026) */
function curDlg(o=false){settle();pickO=o;win(`<h2>${o?D.src==='paid'?L.pig.curPaid:L.pig.curRate:L.pig.cur}</h2><input class="find" id="pgF" type="search" autocomplete="off" spellcheck="false" placeholder="${esc(L.search)}" aria-label="${esc(L.search)}"><div class="card pfl" id="pgL" role="radiogroup" aria-labelledby="dlgT"></div>`);sub=true;curList();const x=$('pgL').querySelector('[aria-checked=true]');if(x)x.focus({preventScroll:true})}
function curList(){const now=pickO?D.o:D.c;$('pgL').innerHTML=sorted($('pgF').value,pickO?[...foes(D.c),...NEAR]:[D.c,...mine(),...shown(),...NEAR]).filter(c=>!pickO||c!==D.c).map(c=>`<button type="button" class="item rd" role="radio" aria-checked="${c===now}" data-pcur="${c}">${text(c+' '+tag(c),nameOf(c)+(pickO?c===main()?', '+L.pig.main:'':bal(c)>0?', '+L.pig.has:''))}</button>`).join('')||`<p class="note" style="padding:0 14px">${esc(L.none)}</p>`}

// ---- «Валюты копилки»: порядок, убрать, добавить, от одной до пяти. Сумм здесь нет, экран открывается и без ПИН-кода
SCREENS.pcur={title:()=>L.pig.tops,html:()=>`<h3>${L.pig.showIn}</h3><div id="items">${tops().map((c,i)=>`<div class="it" data-c="${c}"><button type="button" class="grip" data-k="grip-${c}" aria-label="${esc(L.move+': '+nameOf(c))}">${ICON.grip}</button><${i?`button type="button" data-pg="mkmain" data-c="${c}" data-k="mk-${c}"`:'div'} class="n mk"><b>${c} <span>${esc(tag(c))}</span></b><small>${esc(nameOf(c))}</small></${i?'button':'div'}><span class="mn">${L.pig.main}</span><button type="button" class="rm2" data-pg="rmcur" data-c="${c}" data-k="rm-${c}" aria-label="${esc(L.remove+': '+nameOf(c))}"${tops().length<2?' disabled':''}>${ICON.x}</button></div>`).join('')}</div><p class="note">${L.pig.curN}</p><div class="card">${toggle('pgWas',G.was,L.pig.wasT,L.pig.wasH,'chart')}</div>
<h3>${L.add}</h3>${tops().length<TOPS?`<input class="find" id="pgF2" type="search" autocomplete="off" spellcheck="false" placeholder="${esc(L.search)}" aria-label="${esc(L.search)}"><div id="pgFound"></div>`:`<p class="note">${L.pig.five}</p>`}`,
 after(){if($('pgF2'))curFound()}};
/** Порядок не зависит от того, что лежит в копилке: экран виден и без ПИН-кода */
function curFound(){$('pgFound').innerHTML=sorted($('pgF2').value,[...shown(),...NEAR]).filter(c=>!tops().includes(c)).map(c=>`<button type="button" class="it" data-pg="addcur" data-c="${c}"><span class="plus">+</span><span class="n"><b>${c} <span>${esc(tag(c))}</span></b><small>${esc(nameOf(c))}</small></span></button>`).join('')||`<p class="note">${L.none}</p>`}
async function order(l,redo){
 settle();const a=document.activeElement,i=a&&a.dataset.pg==='rmcur'?[...$('items').children].findIndex(e=>e.contains(a)):-1,c=a&&a.dataset.pg==='addcur'?a.dataset.c:'';
 const ok=await keepV(()=>{G.cur=[...l,...G.cur.filter(c=>!(R[c]>0)&&!l.includes(c))].slice(0,TOPS)}); // валюта без курса сейчас не видна, но человек её не убирал
 if((redo||!ok||!dr)&&stack.includes('pcur')){fill('pcur');const b=c?document.querySelector(`[data-k="grip-${c}"]`):i>=0&&[...document.querySelectorAll('#s-pcur .rm2')][Math.min(i,tops().length-1)];if(b&&!$('dlg').open)b.focus({preventScroll:true})}
 paint(true);
}

// ---- «По валютам»: удержать строку и двигать (просьба пользователя, 28.12.2026). Порядок – это порядок ключей wal
let lift=null,putAt=0;
const letGo=()=>{if(!lift)return;clearTimeout(lift.t);clearInterval(lift.s);lift.b.classList.remove('drag');lift.b.style.transform='';lift=null};
const saveOrder=()=>{const l=[...document.querySelectorAll('#pigm .wl .item')].map(e=>e.dataset.c);safe(()=>{G.wal=Object.fromEntries([...l.filter(c=>G.wal[c]),...Object.keys(G.wal).filter(c=>!l.includes(c))].map(c=>[c,G.wal[c]]))}).then(()=>paint(true))};
function haul(y){
 const {b,top,py}=lift,box=b.parentNode,want=top+y+scrollY-py;lift.cy=y;
 for(let n;(n=b.nextElementSibling)&&want>(b.offsetTop+n.offsetTop)/2;)box.insertBefore(n,b);
 for(let p;(p=b.previousElementSibling)&&want<(b.offsetTop+p.offsetTop)/2;)box.insertBefore(p,b.nextSibling);
 b.style.transform=`translateY(${want-b.offsetTop}px)`;
}
document.addEventListener('pointerdown',e=>{
 const b=e.target.closest('#pigm .wl .item');if(!b||!e.isPrimary||e.button||lift||mine().length<2)return;
 lift={b,id:e.pointerId,x:e.clientX,y:e.clientY,cy:e.clientY,t:setTimeout(()=>{
  const l=lift;l.on=true;l.top=b.offsetTop;l.py=l.cy+scrollY;b.classList.add('drag');try{b.setPointerCapture(l.id)}catch(e){}
  l.s=setInterval(()=>{const d=l.cy<80?-8:l.cy>innerHeight-60?8:0;if(d){scrollBy(0,d);haul(l.cy)}},16); // у края экрана список едет сам
 },400)};
});
document.addEventListener('pointermove',e=>{if(!lift||e.pointerId!==lift.id)return;if(lift.on)haul(e.clientY);else if(Math.hypot(e.clientX-lift.x,e.clientY-lift.y)>8)letGo();else lift.cy=e.clientY});
for(const n of ['pointerup','pointercancel'])document.addEventListener(n,e=>{if(!lift||e.pointerId!==lift.id)return;const was=lift.on;letGo();if(was){putAt=Date.now();saveOrder()}});
document.addEventListener('touchmove',e=>{if(lift&&lift.on)e.preventDefault()},{passive:false}); // иначе палец прокручивает страницу
document.addEventListener('contextmenu',e=>{if(e.target.closest('#pigm .wl'))e.preventDefault()});
addEventListener('click',e=>{if(Date.now()-putAt<300){e.stopImmediatePropagation();e.preventDefault()}},true); // отпустили после переноса – валюту не открывать
document.addEventListener('keydown',e=>{
 const b=e.altKey&&['ArrowUp','ArrowDown'].includes(e.key)&&e.target.closest&&e.target.closest('#pigm .wl .item');if(!b)return;e.preventDefault();
 const n=e.key==='ArrowUp'?b.previousElementSibling:b.nextElementSibling;if(!n)return;if(e.key==='ArrowUp')n.before(b);else n.after(b);b.focus();saveOrder();
});

// ---- меню: плитка «Копилка» и раздел «Настройки копилки»
const tile=()=>`<div class="fr low my"><button type="button" class="fe" data-pg="go" data-k="go-piggy">${text(L.pig.name,'','pig')}${ICON.go}</button></div>`;
/** Не открывается: из настроек остаётся только то, что поможет */
const menu=()=>{
 const T=L.pig,load=`<button type="button" class="item" data-pg="load" data-k="pgLoad">${text(T.load,T.loadH,'sync')}${ICON.go}</button>`;
 if(V.s!=='ok'&&V.s!=='none')return V.s==='broken'?group(T.set,load):'';
 return group(T.set,toggle('pgPin',V.pin,T.pin,V.pin?T.pinOn(V.eyes):T.pinOff,'privacy'),
  ...(V.pin?[`<button type="button" class="item" data-pg="change" data-k="pgChange">${text(T.flow.change,'','own')}${ICON.go}</button>`,toggle('pgGuess',V.guess,T.guess,T.guessH,'day')]:[]),
  ...(N||V.pin?[toggle('pgEyes',!!V.eyes,T.eyes,N?T.eyesH(!!V.pin):T.eyesW,'eye')]:[]), // снимок экрана браузер запретить не может: на сайте остаётся только короткое ожидание
  `<button type="button" class="item" data-go="pcur" data-k="go-pcur">${text(T.tops,T.topsH(main(),tops().slice(1).join(', ')),'cur')}${ICON.go}</button>`,
  `<button type="button" class="item" data-pg="copy" data-k="pgCopy">${text(T.copy,G.copy?copyNote().slice(0,-1):T.copyH,'file')}${ICON.go}</button>`,load);
};
const menuNow=()=>{if(stack.includes('settings'))fill('settings')};
document.addEventListener('change',e=>{
 const i=e.target,v=i.checked;
 if(i.id==='pgPin'){i.checked=!v;if(v)flow('make',code=>guard('code','',code));else flow('off',(_,old)=>guard('code',old,''))}
 else if(i.id==='pgWas')keepV(()=>{G.was=v}).then(ok=>{if(!ok&&i.isConnected)i.checked=!v;paint(true)});
 else if(i.id==='pgGuess'||i.id==='pgEyes'){const k=i.id==='pgGuess'?'guess':'eyes';if(!v&&V.pin){i.checked=true;flow('ask',(_,old)=>guard('guard',k,'0',old))}else guard('guard',k,v?'1':'0','').then(menuNow)}
});

// ---- копия: файл под паролем, который придумал человек. Ключ телефона из телефона не вынести, а копия должна открыться на другом
const COPY='bangarang-exchange-piggy',ROUNDS=6e5,COPY_MAX=4<<20;
const utf=s=>new TextEncoder().encode(s),un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),b64=u=>{let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
const lockBy=async(pw,salt)=>crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:ROUNDS},await crypto.subtle.importKey('raw',utf(pw.normalize('NFC')),'PBKDF2',false,['deriveKey']),{name:'AES-GCM',length:256},false,['encrypt','decrypt']); // NFC: «й» на разных телефонах набирается по-разному
const box=iv=>({name:'AES-GCM',iv,additionalData:utf(COPY+' 1')});
/** Есть ли копия: только в настройках копилки и там, где её собираются стереть. Не напоминать (пользователь, 28.12.2026) */
const onDay=t=>dateIn(new Date(t),{day:'numeric',month:'long',...(new Date(t).getFullYear()===new Date().getFullYear()?{}:{year:'numeric'})});
const copyNote=()=>(G.copy?L.pig.copyOf(onDay(G.copy)):L.pig.noCopy)+(lang==='hy'?'։':'.');
const pwIn=(h,p,ph,go,yes,note='')=>win(`<h2>${h}</h2><p>${p}</p><input class="cm" id="pgPw" placeholder="${ph}" aria-label="${ph}" maxlength="60" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" autofocus><p class="was" id="pgW" role="alert" hidden></p>${note?`<p class="note">${note}</p>`:''}<div class="bt pgb"><button type="button" class="wide" data-close>${esc(L.cancel)}</button><button type="button" class="wide fill" id="pgSave" data-pg="${go}" disabled>${yes}</button></div>`);
function copyDlg(){
 if(!opened)return;
 if(!count(G.wal))return tell(L.pig.copyNone);
 settle();pwIn(L.pig.copy,L.pig.copyP,L.pig.pw,'copy2',L.pig.save,L.pig.copyN);
}
/** Ключ из пароля считается около секунды: окно ждёт, поле закрыто. go возвращает null, если не вышло; окно за это время закрыли – undefined */
async function slow(go){
 const i=$('pgPw'),b=$('pgSave'),t=b.textContent;if(b.disabled)return;
 b.disabled=i.readOnly=true;b.textContent=L.pig.wait;$('pgW').hidden=true;await new Promise(r=>setTimeout(r,60)); // «Минутку…» успевает появиться
 let r=null;try{r=await go(i.value)}catch(e){}
 if(!i.isConnected||!$('dlg').open)return;
 i.readOnly=b.disabled=false;b.textContent=t;return r;
}
let copying=0; // копию сохраняют: когда. Android ответит, вышло ли, через fxFile
async function copyGo(){
 const t=Date.now(),s=await slow(async pw=>{
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),body=JSON.stringify({saved:t,cur:tops(),by:G.by,was:G.was,wal:G.wal}),key=await lockBy(pw,salt),data=new Uint8Array(await crypto.subtle.encrypt(box(iv),key,utf(body)));
  if(new TextDecoder().decode(await crypto.subtle.decrypt(box(iv),await lockBy(pw,salt),data))!==body)throw 0; // открылась ли копия, узнаём сейчас, а не на новом телефоне
  return JSON.stringify({file:COPY,format:1,salt:b64(salt),iv:b64(iv),data:b64(data)});
 });
 if(s===undefined)return;
 if(!s){$('pgW').hidden=false;$('pgW').innerHTML=`<b>${esc(L.pig.notSaved)}</b>`;return}
 const d=new Date(t),name=`bangarang-piggy-${[d.getFullYear(),d.getMonth()+1,d.getDate()].map(x=>String(x).padStart(2,'0')).join('-')}.json`;
 copying=t;$('dlg').close();
 if(N){N.saveFile(name,s);return}
 const a=document.createElement('a'),u=URL.createObjectURL(new File([s],name,{type:'application/json'}));a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),6e4);
 filed(true);tell(L.pig.copySee); // браузер не говорит, сохранился ли файл
}
/** Чем кончилось сохранение файла. Обычный файл настроек сюда не относится */
function filed(ok){const t=copying;copying=0;if(ok&&t)keepV(()=>{G.copy=t}).then(menuNow)}

const readCopy=s=>{try{if(typeof s!=='string'||s.length>COPY_MAX)return null;const j=JSON.parse(s.slice(s.indexOf('{'),s.lastIndexOf('}')+1));return isO(j)&&j.file===COPY?j:null}catch(e){return null}};
let pend=null; // прочитанная копия, пока человек решает: сначала закрытая, потом {wal, cur, by, was, saved}
/** Прочитали файл. Копия копилки – true, и дальше сами: код, пароль, вопрос с числами */
function offer(s){
 const j=readCopy(s);if(!j)return false;
 const T=L.pig;let bad=!Number.isInteger(j.format)||j.format<1;
 if(j.format>1)return tell(T.newT),true;
 try{if(un64(j.salt).length!==16||un64(j.iv).length!==12||un64(j.data).length<16)bad=true}catch(e){bad=true}
 if(bad)return tell(T.fileBad),true;
 if(!['ok','none','broken'].includes(V.s))return sorry(V.s),true;
 pend=j;if($('dlg').open)$('dlg').close();
 if(V.pin)flow('ask',loadDlg,true);else loadDlg();
 return true;
}
const loadDlg=()=>{settle();pwIn(L.pig.load,L.pig.loadP,L.pig.pw1,'load2',esc(L.file.yes))};
async function loadGo(){
 const j=pend,x=await slow(async pw=>new TextDecoder().decode(await crypto.subtle.decrypt(box(un64(j.iv)),await lockBy(pw,un64(j.salt)),un64(j.data))));
 if(x===undefined||pend!==j)return;
 if(x===null){$('pgW').hidden=false;$('pgW').innerHTML=`<b>${esc(L.pig.pwBad)}</b>`;$('pgPw').focus();$('pgPw').select();return}
 let g;try{const f=JSON.parse(x);g={...readV(x),wal:wallets(f.wal),saved:okT(f.saved)?f.saved:0}}catch(e){pend=null;tell(L.pig.fileBad);return}
 if(V.s!=='broken'&&!opened){const s=await unlock();if(s!=='ok'){if(s!=='late')sorry(s);return}if(!$('dlg').open)return rest()}
 pend=g;mergeDlg();
}
/** Ни на одном шаге истории денег не меньше нуля */
const sane=l=>{let q=0;return l.every(e=>(q=r3(q+e.v))>=0&&q<=MAX)};
/** Свои записи остаются все, из файла добавляются те, которых нет. Одна запись в двух местах: верна та, что исправлена позже.
 Новые встают на своё время, но не раньше соседей по файлу. Вышел минус (свои деньги уже взяли) – эта валюта остаётся как была */
function merge(own,got){
 const wal={...own};let n=0;
 for(const [c,l] of Object.entries(got)){
  const to=[...(own[c]||[])],where=new Map(to.map((e,i)=>[e.i,i])),news=[];let k=0;
  for(const e of l){const i=where.get(e.i);if(i===undefined)news.push(e);else if((e.e||0)>(to[i].e||0)){to[i]=e;k++}}
  let at=0;const add=new Set(news.map(e=>e.i));
  for(const e of l){if(!add.has(e.i)){at=Math.max(at,to.findIndex(x=>x.i===e.i)+1);continue}while(at<to.length&&to[at].t<=e.t)at++;to.splice(at++,0,e);k++}
  if(k&&sane(to)){wal[c]=to;n+=k}
 }
 return{wal,n};
}
function mergeDlg(){
 const T=L.pig,m=merge(G.wal,pend.wal),had=count(G.wal);
 if(!m.n){pend=null;return tell(count(m.wal)?T.same:T.copyNone)}
 if(count(m.wal)>CAP){pend=null;return tell(T.full(CAP.toLocaleString(L.loc)))}
 settle();const l=Object.keys(m.wal).filter(c=>m.wal[c]!==G.wal[c]);
 win(`<h2>${T.mergeT}</h2><p>${esc(T.mergeP(pend.saved?onDay(pend.saved):'…',m.n.toLocaleString(L.loc)))}</p><div class="card" translate="no">${l.map(c=>`<div class="item">${text(nameOf(c),had?T.was0(mon(bal(c),c)):c)}<b class="cost">${mon(sum(m.wal[c]),c)}</b></div>`).join('')}</div><p class="was" id="pgW" role="alert" hidden></p><div class="bt pgb"><button type="button" class="wide" data-close autofocus>${esc(L.cancel)}</button><button type="button" class="wide fill" id="pgSave" data-pg="load3">${esc(L.file.yes)}</button></div>`);
}
async function loadEnd(){
 const g=pend,b=$('pgSave');if(!g||b.disabled)return;b.disabled=true;
 if(V.s==='broken'){const s=await unlock('','over');if(s!=='ok'){if(s!=='late')sorry(s);return}}
 const ok=await safe(()=>{const m=merge(G.wal,g.wal);if(!m.n||count(m.wal)>CAP)return false;if(!count(G.wal)){Object.assign(G,{cur:g.cur,by:g.by,was:g.was});if(g.saved>G.copy)G.copy=g.saved}G.wal=m.wal},true);
 if(!ok){if(b.isConnected){b.disabled=false;$('pgW').hidden=false;$('pgW').innerHTML=`<b>${esc(why(failed))}</b>`}else if(failed)sorry(failed);return}
 pend=null;$('dlg').close();while(back());set(true,true);
}

// ---- нажатия и ввод
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if($('pgT')&&!b.closest('#pgT')&&(d.go||d.pg&&d.pg!=='ok'))hush(); // человек пошёл дальше: полоска не должна лечь на кнопки следующего экрана
 if(d.pn){press(d.pn);return}
 if(d.pby){const by=d.pby==='app'&&!used().any?'own':d.pby;$('dlg').close();keepV(()=>{G.by=by}).then(fresh);return}
 if(d.pcur&&pickO){D.o=D.set=d.pcur;D.paid=D.pre='';if(D.src==='own')D.rate=face(app(D.c,D.o));money(D.src==='own'?'pgR':D.src==='paid'?'pgP':'');return}
 if(d.pcur||d.pc){if(d.pc==='more')return curDlg();D.c=d.pcur||d.pc;D.o=D.set&&D.set!==D.c?D.set:foe(D.c);D.src='app';D.rate=D.paid=D.pre='';money();return}
 if(d.pq){D.v=plain(bal(D.c));$('pgV').value=D.v;recount();return}
 if(d.ps){const x=per();if(d.ps==='own'&&D.src!=='own'){D.rate=face(x>0?x:app(D.c,D.o),D.src==='keep'?v=>six(+v.toPrecision(8)):plain6);D.pre=D.src==='keep'?D.rate:'';D.prex=x}D.src=d.ps;money(d.ps==='own'?'pgR':d.ps==='paid'?'pgP':'');return}
 switch(d.pg){
  case'go':while(back());set(true);break;
  case'by':byDlg();break;
  case'pile':cur=d.c;open('pile');break;
  case'add':start('add');break;case'put':start('add',{c:cur,one:1});break;case'take':start('take',{c:cur});break;
  case'fix':{const x=log(cur).find(x=>x.i===d.i);if(x)start('fix',{m:x.m,c:cur,i:x.i,t:x.t,v:plain(Math.abs(x.v)),k:x.k||'',neg:x.v<0,was:x.v,r:x.r,keep:x.r,src:x.r?'keep':'app'});break}
  case'ok':done();break;case'src':srcDlg();break;case'foe':e.preventDefault();curDlg(true);break;case'forgot':forgot();break;
  case'mkmain':if(d.c!==main())order([d.c,...tops().filter(c=>c!==d.c)],1);break;
  case'rmcur':order(tops().filter(c=>c!==d.c),1);break;
  case'addcur':if(tops().length<TOPS)order([...tops(),d.c],1);break;
  case'change':flow('change',(code,old)=>guard('code',old,code));break;
  case'copy':if(V.pin)flow('ask',copyDlg,true);else if(opened)copyDlg();else unlock().then(s=>{if(s==='ok')copyDlg();else if(s!=='late')sorry(s)});break;
  case'load':copying=0;pickFile();break;
  case'copy2':copyGo();break;case'load2':loadGo();break;case'load3':loadEnd();break;
  case'retry':enter();break;
 }
});
// Крестик и «Назад» в окне выбора курса или валюты возвращают к деньгам, вписанное остаётся
$('dlg').addEventListener('click',e=>{if(sub&&(e.target===$('dlg')||e.target.closest('[data-close]'))){e.stopImmediatePropagation();money('')}},true);
$('dlg').addEventListener('cancel',e=>{if(sub){e.preventDefault();money('')}});
/** Окно с деньгами закрыли. Событие «закрыто» приходит позже самого закрытия: новое окно уже открыто, и его данные трогать нельзя */
function leave(){sub=false;if(D&&D.kind==='add'&&D.v.trim()&&on&&!locked())draft=D;D=null}
$('dlg').addEventListener('close',()=>{if($('dlg').open)return;leave();blank();rest();repile()});
document.addEventListener('input',e=>{
 const i=e.target,k=i.dataset&&i.dataset.pi;
 if(i.id==='pgPw'){$('pgSave').disabled=i.value.trim().length<8;return}
 if(i.id==='pgF')return curList();if(i.id==='pgF2')return curFound();
 if(!k||!D)return;
 if(k!=='k')comma(e);
 D[k]=i.value;recount();
});
// Встали в поле с числом – оно выделено, набранное его заменяет, как на главном экране. Иначе 600 вставало внутрь 500: 560 000
let first=null;
$('dlg').addEventListener('focusin',e=>{const i=e.target;if(['pgV','pgR','pgP'].includes(i.id)){first=i;setTimeout(()=>i.select(),0)}});
$('dlg').addEventListener('click',e=>{const i=first;first=null;if(i&&e.target===i)setTimeout(()=>i.select(),0)});
$('dlg').addEventListener('input',()=>{first=null});
$('dlg').addEventListener('keydown',e=>{ // без этого тот же Enter нажимал кнопку, на которую вернулся фокус
 if(e.key!=='Enter'||e.target.tagName!=='INPUT')return;
 if(e.target.dataset.pi){e.preventDefault();done()}else if(e.target.id==='pgPw'){e.preventDefault();if(!$('pgSave').disabled)$('pgSave').click()}
});

return{look,button,tick,set,order,tile,menu,offer,filed,isCopy:s=>!!readCopy(s),
 copyNote:()=>V.s==='ok'&&ls.get('fx-pig')?copyNote():'',
 wipe:()=>vault('wipe'),
 get on(){return on}};
})();

// ---------- запуск
if(W)W.start({LANGS,SCREENS,stack,dialog,esc,here,get L(){return L},get su(){return su},get pig(){return PIG.on},get theme(){return theme},get shut(){return shut()}});
shade();dress(document.documentElement,theme);
/** Всё, что обновляется само: курсы, дополнения, новая версия приложения */
function catchUp(){
 if(stale())refresh();
 if(addStale())loadAdd();
 if(airStale())loadAir();
 bring();
 if(!su&&updDue())checkUpdate(false);
}
pull();pick();build();push();showUpd();
const seen=ls.get('fx-ver');
ls.set('fx-ver',VERSION);
const half=ls.get('fx-setup');
PIG.look().then(()=>{ // есть ли копилка и закрыта ли она: это нужно и файлу с копией, и прежнему месту
if(!saved){save();startSetup(true)}
else if(half&&STEPS[half.n])startSetup(true,half);
else{if(fileIn())forgetPlace();else if(takeIn())forgetPlace();else try{openAgain()}catch(e){awayAt=null;while(back());} // испорченная запись: просто главный экран
 if(seen!==VERSION&&!$('dlg').open)whatsNew(seen||'0')}
catchUp();
if(!su&&Object.keys(SCREENS).includes(location.hash.slice(1)))open(location.hash.slice(1)); // «Настройки» из меню виджета
offerLater();
});
