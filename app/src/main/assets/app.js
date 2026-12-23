import en from './i18n/en.js';
import ru from './i18n/ru.js';
import hy from './i18n/hy.js';
import fr from './i18n/fr.js';

const LANGS={en,ru,hy,fr};
const NAME_COL={en:3,ru:4,hy:5,fr:6}; // столбец с названием в currencies.json
const API='https://open.er-api.com/v6/latest/EUR';
const REPO='samveselov/bangarang-exchange';
const HOUR=3600e3;
const DEFAULT=['AMD','RUB','USD','EUR'];
const QUICK_BY={AMD:[100,200,500,1000]};

const $=id=>document.getElementById(id);
const N=window.FxNative; // мост с Android; в обычном браузере его нет, и страница работает без него
// WebView пишет localStorage на диск с задержкой, поэтому в приложении главная копия лежит в настройках Android
const ls={
 get(k){try{return JSON.parse((N&&N.kept&&N.kept(k))||localStorage.getItem(k)||'null')}catch(e){return null}},
 set(k,v){const s=JSON.stringify(v);if(N&&N.keep)N.keep(k,s);try{localStorage.setItem(k,s)}catch(e){}}
};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

const db=await(await fetch('currencies.json')).json();
const CUR=Object.fromEntries(db.list.map(x=>[x[0],x]));
const BACKUP=Object.fromEntries(db.list.filter(x=>x[2]).map(x=>[x[0],x[2]]));
const log=parseLog(await(await fetch('CHANGELOG.md')).text());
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
let theme=S.theme&&hex(S.theme.c1)?{c1:S.theme.c1,c2:hex(S.theme.c2)?S.theme.c2:null,dir:S.theme.dir==='down'?'down':'right',p:Array.isArray(S.theme.p)?S.theme.p:[]}:{c1:'#1d2bd8',c2:null,dir:'right',p:[]};
let auto=S.auto!==false,updAuto=S.upd!==false,anim=S.anim!==false;
let mode=[1,2].includes(S.mode)?S.mode:0; // 0 как на устройстве, 1 светлый, 2 тёмный
const shade=()=>{document.documentElement.style.colorScheme=['','light','dark'][mode]};
let live=ls.get('fx-live');
let state='ok',R={};

const symOf=c=>CUR[c]?CUR[c][1]:c;
const tag=c=>symOf(c)===c?'':symOf(c);
const nameOf=c=>CUR[c]?CUR[c][NAME_COL[lang]]:c;
function pick(){R={...(live&&live.r?live.r:BACKUP),...manual}}
const shown=()=>{const s=sel.filter(c=>R[c]>0);return s.length>1?s:DEFAULT};
pick();
let act=shown().includes(S.a)?S.a:shown()[0];
let amt=saved?(typeof S.v==='number'&&isFinite(S.v)?S.v:NaN):1000;

function save(){
 ls.set('fx',{a:act,v:isFinite(amt)?amt:null,lang:picked,manual,sel,pair,theme,auto,upd:updAuto,anim,mode});
 push();
}
// Пара виджета — только из включённых в приложении; убранную заменяет следующая по порядку
const duo=()=>[...new Set([...pair.filter(c=>shown().includes(c)),...shown()])].slice(0,2);
let pushed='';
function push(){
 if(!N)return;
 const s=JSON.stringify({live,manual,lang:picked,act,shown:shown(),pair:duo(),color:theme.c1,color2:theme.c2,accent:fit(theme.c1,false),ink:light(theme.c1),dir:theme.dir,auto,anim,mode});
 if(s!==pushed){pushed=s;N.push(s)}
}
// Забирает курсы, скачанные виджетом или быстрым окном, если они новее
function pull(){
 if(!N)return false;
 let n=null;try{n=JSON.parse(N.pull())}catch(e){}
 if(!n||!n.r||(live&&n.f<=(live.f||0)))return false;
 live=n;ls.set('fx-live',live);state='ok';return true;
}

// ---------- числа
const isExpr=s=>/[-+−*×/÷]/.test(s);
// Пример вроде 1200+350 считает приложение (библиотека exp4j)
function parse(s){
 s=String(s).replace(/[\s\u00a0\u202f]/g,'');
 s=lang==='en'?s.replace(/,/g,''):s.replace(/,/g,'.');
 if(isExpr(s))return N&&N.calc?N.calc(s):NaN;
 return s===''||s==='.'?NaN:+s;
}
function fmt(v){
 if(!isFinite(v))return'';
 const a=Math.abs(v);
 return v.toLocaleString(L.loc,a&&a<.01?{maximumSignificantDigits:3}:{maximumFractionDigits:a>=1000||!a?0:a>=1?2:4});
}
const when=t=>new Date(t).toLocaleString(L.loc,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const day=t=>new Date(t).toLocaleDateString(L.loc,{day:'numeric',month:'long',year:'numeric'});

// ---------- главный экран
function build(){
 document.documentElement.lang=lang;
 $('rf').setAttribute('aria-label',L.refresh);$('gear').setAttribute('aria-label',L.settings);$('cat').setAttribute('aria-label',L.pet);
 $('pick').lastElementChild.textContent=L.editCur;$('author').textContent=L.author;
 [...$('ops').children].forEach((b,i)=>b.setAttribute('aria-label',L.ops[i]));
 if(!shown().includes(act)){const n=shown()[0];amt=R[act]?amt/R[act]*R[n]:NaN;act=n}
 $('list').innerHTML=shown().map(c=>`<div class="row" id="w-${c}">
<label class="cur" for="i-${c}"><b>${c} <span>${esc(tag(c))}</span></b><small>${esc(nameOf(c))}</small></label>
<input id="i-${c}" data-c="${c}" inputmode="decimal" autocomplete="off" spellcheck="false" enterkeyhint="done" aria-label="${esc(nameOf(c))}">
<span class="rel" id="r-${c}"></span></div>`).join('');
 draw(false);
}
function status(){
 $('st').textContent=manual?L.manual:state==='loading'?L.loading:live?(state==='fail'?L.old:L.live)(when(live.t)):L.fallback(day(db.date+'T00:00'));
}
let quickFor='';
// Четыре суммы под порядок валюты: для доллара десятки, для рубля сотни, для иены тысячи
function quickSums(c){const k=Math.min(1000,10**Math.max(0,Math.floor(Math.log10(R[c]))));return QUICK_BY[c]||[10,50,100,500].map(x=>x*k)}
function fillQuick(){
 if(quickFor!==act+lang){
  quickFor=act+lang;
  const n=quickSums(act).map(q=>q.toLocaleString(L.loc)),s=tag(act),sign=s&&n.join('').length+4*s.length<24?'\u00a0'+s:'';
  $('quick').setAttribute('aria-label',L.quick(act));
  $('quick').innerHTML=quickSums(act).map((q,i)=>`<button type="button" data-q="${q}">${n[i]}${esc(sign)}</button>`).join('')+`<button type="button" id="clr" aria-label="${esc(L.clear)}">${ICON.del}</button>`;
 }
 for(const b of $('quick').querySelectorAll('[data-q]'))b.setAttribute('aria-pressed',+b.dataset.q===amt);
}
function draw(keep){
 for(const c of shown()){
  const inp=$('i-'+c);if(!inp)continue;
  $('w-'+c).classList.toggle('on',c===act);
  if(!(keep&&c===act))inp.value=fmt(amt/R[act]*R[c]);
  let t='';
  if(c!==act){const per=R[act]/R[c];let u=1;while(per*u<.1&&u<1e6)u*=10;t=`${u.toLocaleString(L.loc)} ${c} = ${fmt(per*u)} ${symOf(act)}`}
  else if(keep&&isExpr(inp.value.slice(1))&&isFinite(amt))t='= '+fmt(amt);
  $('r-'+c).textContent=t;
  inp.style.fontSize='';
  if(inp.scrollWidth>inp.clientWidth+1)inp.style.fontSize=Math.max(13,Math.floor(27*inp.clientWidth/inp.scrollWidth))+'px';
 }
 fillQuick();status();
}
const typing=()=>document.activeElement===$('i-'+act);

let busy=false;
async function refresh(){
 if(busy||manual)return;
 busy=true;state='loading';$('rf').classList.add('spin');status();
 try{
  const r=await fetch(API,{cache:'no-store',signal:AbortSignal.timeout(8000)});
  const j=await r.json();
  if(j.result!=='success'||!(j.rates.USD>0))throw 0;
  live={r:Object.fromEntries(Object.entries(j.rates).filter(([,v])=>v>0)),t:(j.time_last_update_unix||Date.now()/1000)*1000,f:Date.now()};
  ls.set('fx-live',live);state='ok';
 }catch(e){state='fail'}
 busy=false;$('rf').classList.remove('spin');
 const before=shown().join();pick();push();
 if(before===shown().join())draw(typing());else build();
}
const stale=()=>auto&&(!live||state==='fail'||Date.now()-live.f>HOUR);

$('list').addEventListener('focusin',e=>{
 const c=e.target.dataset.c;if(!c)return;
 if(c!==act){amt=amt/R[act]*R[c];act=c;draw(true);save()} // от точной суммы, а не от округлённой на экране
 setTimeout(()=>{if(document.activeElement===e.target)e.target.select()},0);
});
// В английском запятая делит тысячи, но набранная с клавиатуры означает дробную часть
function comma(e){
 const i=e.target,p=i.selectionStart;
 if(lang==='en'&&e.data===','&&i.value[p-1]===',')i.setRangeText('.',p-1,p,'end');
}
$('list').addEventListener('input',e=>{const c=e.target.dataset.c;if(!c)return;comma(e);act=c;amt=parse(e.target.value);draw(true);save()});
$('list').addEventListener('keydown',e=>{if(e.key==='Enter')e.target.blur()});
$('list').addEventListener('focusout',e=>{if(e.target.dataset.c===act){e.target.value=fmt(amt);$('r-'+act).textContent=''}});
$('quick').addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.id==='clr'){amt=NaN;draw(false);save();$('i-'+act).focus();return}
 amt=+b.dataset.q;draw(false);save();
});
$('rf').addEventListener('click',()=>{
 if(manual)dialog(`<h2>${esc(L.reset)}?</h2><div class="bt"><button type="button" class="wide" data-close>${L.cancel}</button><button type="button" class="wide fill" id="autoGo" data-close>${L.reset}</button></div>`);
 else refresh();
});
$('dlg').addEventListener('click',e=>{if(e.target.id==='autoGo'){manual=null;pick();save();draw(false);refresh()}});

// Над клавиатурой: быстрые суммы переезжают сюда на время ввода, знаков действий на цифровой клавиатуре нет
if(N&&N.calc){
 const field=()=>{const a=document.activeElement;return a&&a.closest&&a.closest('#list')&&a.dataset.c?a:null};
 const show=()=>{
  const on=!!field(),kb=$('kb');
  if(kb.hidden===on){kb.hidden=!on;on?kb.prepend($('quick')):$('list').after($('quick'))}
  const h=on?kb.offsetHeight+8+'px':'';
  document.body.style.paddingBottom=document.documentElement.style.scrollPaddingBottom=h;
  if(on)field().closest('.row').scrollIntoView({block:'nearest'});
 };
 let tall=innerHeight;
 addEventListener('resize',()=>{
  const i=field(),closed=innerHeight>tall+120;tall=innerHeight;
  if(i)closed?i.blur():show(); // клавиатуру убрали кнопкой «Назад»
 });
 $('list').addEventListener('focusin',show);
 $('list').addEventListener('focusout',()=>setTimeout(show,0));
 for(const t of ['pointerdown','mousedown'])$('kb').addEventListener(t,e=>e.preventDefault());
 $('ops').addEventListener('click',e=>{
  const b=e.target.closest('button'),i=field();if(!b||!i||!i.value)return;
  if(b.dataset.o==='='){if(isFinite(amt)){i.value=fmt(amt);i.setSelectionRange(i.value.length,i.value.length);draw(true)}return}
  let end=i.selectionStart===i.selectionEnd?i.selectionEnd:i.value.length;
  // На экране сумма округлена, дальше считаем от точной
  if(end===i.value.length&&i.value===fmt(amt)){i.value=amt.toLocaleString(L.loc,{maximumFractionDigits:6});end=i.value.length}
  const st=end&&isExpr(i.value[end-1])?end-1:end;if(!st)return;
  if(end<i.value.length&&isExpr(i.value[end]))end++;
  i.setRangeText(b.dataset.o,st,end,'end');
  if(st+1===i.value.length)i.scrollLeft=i.scrollWidth;
  i.dispatchEvent(new Event('input',{bubbles:true}));
 });
}

// ---------- тема
const SOLID=['#1d2bd8','#0b6b4f','#a3193d','#6a1fb0','#a8430c','#2f3542','#9be22d','#ffdb3a','#7ccbf7'];
const GRAD=[['#c2410c','#8b1a6b'],['#1d2bd8','#0b7285'],['#0b6b4f','#5b21b6'],['#b01246','#6a1fb0'],['#1f2937','#3b3fb5'],['#7a1020','#b8480a'],['#b6f000','#4fd68a'],['#ffc56b','#ff9ac0'],['#7fe8cf','#9fb8ff']];
function hsl(h,s,l){s/=100;l/=100;const k=n=>(n+h/30)%12,a=s*Math.min(l,1-l);return '#'+[0,8,4].map(n=>Math.round(255*(l-a*Math.max(-1,Math.min(k(n)-3,9-k(n),1)))).toString(16).padStart(2,'0')).join('')}
function toHsl(x){const [r,g,b]=[1,3,5].map(i=>parseInt(x.slice(i,i+2),16)/255),M=Math.max(r,g,b),m=Math.min(r,g,b),d=M-m,l=(M+m)/2;
 return[Math.round(60*(d?M===r?((g-b)/d+6)%6:M===g?(b-r)/d+2:(r-g)/d+4:0))%360,Math.round(100*(d?d/(1-Math.abs(2*l-1)):0)),Math.round(l*100)]}
const lum=c=>{const q=[1,3,5].map(i=>{const v=parseInt(c.slice(i,i+2),16)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return .2126*q[0]+.7152*q[1]+.0722*q[2]};
const INK='#0d0c0b';
// На светлом цвете темы текст тёмный, на тёмном белый: берём тот, что контрастнее
const light=c=>(lum(c)+.05)**2>1.05*(lum(INK)+.05);
// Самая большая светлота, при которой белый текст ещё читается (контраст 4,5)
function topL(h,s){for(let l=60;;l--)if(1.05/(lum(hsl(h,s,l))+.05)>=4.5||l<=12)return l}
// Тот же оттенок, но темнее или светлее ровно настолько, чтобы подошёл нужный текст
function fit(c,lit){
 if(light(c)===lit)return c;
 const [h,s]=toHsl(c);let l=topL(h,s);
 if(lit)while(l<88&&!light(hsl(h,s,l)))l++;
 return hsl(h,s,l);
}
// Ползунки: оттенок, насыщенность и яркость в процентах от почти чёрного до почти белого
const mixed=(h,s,b)=>hsl(h,s,12+76*b/100);
function sliders(c){const [h,s,l]=toHsl(c);return[h,s,Math.max(0,Math.min(100,Math.round((l-12)/76*100)))]}
const knobs=()=>{const i=stop&&draft.c2?1:0,p=draft.p[i],c=draftColor();return Array.isArray(p)&&mixed(...p)===c?p:sliders(c)};
function dress(el,t){for(const [k,v] of [['--c',t.c1],['--c2',t.c2||t.c1],['--cd',fit(t.c1,false)],['--on',light(t.c1)?INK:'#fff'],['--dot',light(t.c1)?'#d3122e':'#ffd43b'],['--dir',t.dir==='down'?'180deg':'90deg']])el.style.setProperty(k,v)}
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
 del:'<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6h11v12H9l-6-6zM12 9.500l5 5M17 9.500l-5 5"/></svg>',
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
 widget:'<rect x="4" y="4" width="16" height="7" rx="2"/><rect x="4" y="14" width="7" height="6" rx="2"/><path d="M14 17h6M17 14v6"/>',
 news:'<path d="M12 4l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>',
 legal:'<path d="M7 4h7l4 4v12H7zM10 12h5M10 16h5"/>',
 privacy:'<rect x="6" y="11" width="12" height="9" rx="2"/><path d="M9 11V8a3 3 0 0 1 6 0v3"/>',
 share:'<circle cx="6" cy="12" r="2.500"/><circle cx="17" cy="6" r="2.500"/><circle cx="17" cy="18" r="2.500"/><path d="M8.300 10.800l6.400-3.500M8.300 13.200l6.400 3.500"/>',
 again:'<path d="M4 12a8 8 0 1 0 2.340-5.660"/><path d="M4 4v5h5"/>',
 find:'<circle cx="11" cy="11" r="6"/><path d="M15.500 15.500L20 20"/>',
 file:'<path d="M7 4h7l4 4v12H7zM14 4v4h4"/>',
 qr:'<path d="M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h2v2M19 14v5h-3"/>',
 code:'<path d="M9 8l-4 4 4 4M15 8l4 4-4 4"/>',
 day:'<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
 down:'<path d="M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14"/>',
 eye:'<path d="M3 12c4.500-7.500 13.500-7.500 18 0-4.500 7.500-13.500 7.500-18 0z"/><circle cx="12" cy="12" r="2.600"/>'};
const svg=n=>`<svg class="ic" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PIC[n]}</svg>`;
const text=(t,h,ic)=>`${ic?svg(ic):''}<span class="t">${esc(t)}${h?`<small>${esc(h)}</small>`:''}</span>`;
const go=(to,t,h,ic,extra='')=>`<button type="button" class="item" data-go="${to}" data-k="go-${to}">${text(t,h,ic)}${extra}${ICON.go}</button>`;
const link=(url,t,h,ic)=>`<a class="item" href="${url}">${text(t,h,ic)}${ICON.out}</a>`;
const toggle=(id,on,t,h,ic)=>`<label class="item">${text(t,h,ic)}<input type="checkbox" role="switch" class="tg" id="${id}" data-k="${id}"${on?' checked':''}></label>`;
const group=(t,...rows)=>`<h3>${esc(t)}</h3><div class="card">${rows.join('')}</div>`;
const segment=(key,names,on,cls='')=>`<div class="seg ${cls}">${names.map((n,i)=>`<button type="button" data-${key}="${i}" data-k="${key}${i}" aria-pressed="${i===on}">${esc(n)}</button>`).join('')}</div>`;

const SCREENS={
 settings:{title:()=>L.settings,html:()=>
  group(L.gLook,go('theme',L.theme,themeName(theme),'theme','<span class="sw"></span>'),
   `<button type="button" class="item" id="modeRow" data-k="modeRow">${text(L.mode,L.modes[mode],'mode')}${ICON.go}</button>`,
   ...(N?[go('icon',L.icon,iconName(N.icon()),'icon',face(N.icon(),'tiny'))]:[]),
   `<button type="button" class="item" id="langRow" data-k="langRow">${text(L.lang,picked?L.name:L.modes[0],'lang')}${ICON.go}</button>`)
  +group(L.gCur,go('currencies',L.curs,shown().slice(0,8).join(', ')+(shown().length>8?'…':''),'cur'))
  +group(L.gRates,toggle('tgAuto',auto,L.auto,L.autoHint,'sync'),go('own',L.own,manual?L.ownOn:L.ownHint,'own'))
  +(N?group(L.gWidget,go('widget',L.widget,L.widgetHint,'widget')):'')
  +group(L.gAbout,go('news',L.news,'','news'),go('legal',L.licenses,'','legal'),go('privacy',L.privacy,'','privacy'),link(`https://github.com/${REPO}`,L.source,'','code'))
  +group(L.gUpd,toggle('tgUpd',updAuto,L.updAuto,L.updAutoHint,'day'),`<button type="button" class="item" id="updNow" data-k="updNow">${text(L.updNow,updLine(),'down')}</button>`)
  +`<div class="card" style="margin-top:20px"><button type="button" class="item" id="againRow" data-k="againRow">${text(L.su.again,'','again')}${ICON.go}</button>${N?`<button type="button" class="item" id="shareRow" data-k="shareRow">${text(L.share,L.shareHint,'share')}${ICON.go}</button>`:''}</div>`},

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

 own:{title:()=>L.own,html:()=>`<p class="note">${L.ownNote}</p><div class="ed">${shown().filter(c=>c!=='EUR').map(c=>`<label><span>1 EUR =</span><input data-own="${c}" data-k="own-${c}" inputmode="decimal" autocomplete="off" value="${String(+R[c].toPrecision(6)).replace('.',lang==='en'?'.':',')}"><b>${c}</b></label>`).join('')}</div>
<button type="button" class="wide" id="reset" style="margin-top:18px"${manual?'':' hidden'}>${L.reset}</button>`},

 widget:{title:()=>L.widget,html:()=>`<h3>${L.addW}</h3>
<div class="ws">${widgets().map(([cls,inner],i)=>{const tag=N&&N.canPin()?'button type="button"':'div';return`<${tag} class="wk ${cls}" data-pin="${i}" data-k="pin${i}"><span class="wg" aria-hidden="true">${inner}<i class="cat mini"></i></span><span class="wt"><b>${esc(L.wKinds[i][0])}</b><small>${esc(L.wKinds[i][1])}</small></span></${tag.split(' ')[0]}>`}).join('')}</div>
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
 el.querySelector('.body').innerHTML=s.html();
 if(s.foot)el.querySelector('.foot .wrap').innerHTML=s.foot();
 if(s.after)s.after();
 el.scrollTop=top;
 if(k){const f=el.querySelector(`[data-k="${k}"]`);if(f)f.focus({preventScroll:true})}
}
function open(n){
 if(stack.includes(n))return;
 const s=SCREENS[n],el=document.createElement('section');
 el.className='screen';el.id='s-'+n;el.style.zIndex=10+stack.length;
 el.innerHTML=`<div class="bar"><div class="wrap"><button type="button" class="bk" data-back>${ICON.back}</button><h2></h2></div></div><div class="wrap body"></div>${s.foot?'<div class="foot"><div class="wrap"></div></div>':''}`;
 el.from=document.activeElement;
 if(s.open)s.open();
 $('screens').append(el);stack.push(n);
 fill(n);layers();el.querySelector('.bk').focus({preventScroll:true});
}
function back(){
 const n=stack.pop();if(!n)return false;
 dr=null;
 const el=$('s-'+n);el.remove();layers();
 const p=stack[stack.length-1];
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
window.fxOpen=n=>{if(su||!SCREENS[n]||stack[stack.length-1]===n)return;while(window.fxBack());open(n)};
window.fxBack=()=>{if($('dlg').open){$('dlg').close();return true}return su?suBack():back()};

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
 else if(b.id==='againRow')startSetup(false);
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
 else if(b.id==='reset'){manual=null;pick();build();save();fill('own');refresh().then(()=>{if(stack.includes('own'))fill('own')})}
 else if(d.pin)N.pinWidget(+d.pin);
 else if(b.id==='updNow')checkUpdate(true);
});
$('screens').addEventListener('input',e=>{
 if(e.target.id==='find')found();
 else if(e.target.dataset.own)comma(e);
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
 else if(t.id==='tgUpd'){updAuto=t.checked;save();$('gear').classList.toggle('dot',updAuto&&hasUpdate())}
 else if(t.id==='tgAnim'){anim=t.checked;save()}
 else if(d.i){
  const p=duo(),i=+d.i;
  if(p[1-i]===t.value)p[1-i]=p[i]; // такая уже есть — меняем местами
  p[i]=t.value;pair=p;save();fill('widget')}
 else if(d.own){const v=parse(t.value);if(v>0){manual={...R,[d.own]:v};pick();build();save()}fill('own')}
});

// Порядок валют. Двигаем соседей, а не саму строку: иначе браузер теряет захват пальца
let dr=null;
const scroller=()=>$('s-currencies');
const readOrder=()=>setSel([...$('items').children].map(e=>e.dataset.c));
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

// ---------- окно поверх
function dialog(html){
 const d=$('dlg');
 d.innerHTML=`<div class="dl"><button type="button" class="x" data-close aria-label="${esc(L.close)}">${ICON.x}</button>${html}</div>`;
 if(!d.open)d.showModal();
 d.scrollTop=0;
}
$('dlg').addEventListener('click',e=>{if(e.target===$('dlg')||e.target.closest('[data-close]'))$('dlg').close()});
const list=a=>`<ul>${a.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`;

// QR-код в share-qr.svg ведёт по этому же адресу
const LATEST=`https://github.com/${REPO}/releases/latest`;
function shareApp(){
 dialog(`<h2>${esc(L.share)}</h2><div class="card">${[['link','share'],['file','file'],['qr','qr']].map(([k,ic],i)=>`<button type="button" class="item" data-share="${k}"${i?'':' autofocus'}>${text(...L.shareBy[i],ic)}</button>`).join('')}</div>`);
}
$('dlg').addEventListener('click',e=>{
 const b=e.target.closest('[data-share]');if(!b)return;
 if(b.dataset.share==='qr'){dialog(`<h2>${esc(L.shareBy[2][0])}</h2><img class="qr" src="share-qr.svg" alt="${LATEST}"><p class="note">${esc(L.qrNote)}</p>`);return}
 $('dlg').close();
 if(b.dataset.share==='link')N.shareLink(`${L.shareText}\n${LATEST}`);else N.shareFile();
});
function chooseMode(){
 dialog(`<h2>${esc(L.mode)}</h2><div class="card" role="radiogroup" aria-label="${esc(L.mode)}">${L.modes.map((x,i)=>`<button type="button" class="item rd" role="radio" aria-checked="${i===mode}" data-mode="${i}"${i===mode?' autofocus':''}>${text(x)}</button>`).join('')}</div>`);
}
$('dlg').addEventListener('click',e=>{
 const b=e.target.closest('[data-mode]');if(!b)return;
 mode=+b.dataset.mode;shade();save();$('dlg').close();if(stack.includes('settings'))fill('settings');
});
function chooseLang(){
 dialog(`<h2>${esc(L.lang)}</h2><div class="card" role="radiogroup" aria-label="${esc(L.lang)}">${[['',L.modes[0]],...Object.entries(LANGS).map(([k,x])=>[k,x.name])].map(([k,x])=>`<button type="button" class="item rd" role="radio" aria-checked="${k===picked}" data-lang="${k}" lang="${k||lang}"${k===picked?' autofocus':''}>${text(x)}</button>`).join('')}</div>`);
}
$('dlg').addEventListener('click',e=>{
 const b=e.target.closest('[data-lang]');if(!b)return;
 picked=b.dataset.lang;lang=langNow();L=LANGS[lang];build();save();$('dlg').close();if(stack.includes('settings'))fill('settings');
});

// ---------- начальная настройка: приветствие, цвет, валюты, виджет, готово
const NEAR=['AMD','RUB','USD','EUR','GEL','TRY','IRR','AED','KZT','IQD']; // Армения и соседи
const DOTS=[...SOLID.slice(0,6).map(c=>[c,null]),...GRAD.slice(0,6),...SOLID.slice(6).map(c=>[c,null]),...GRAD.slice(6)];
let su=null; // n — шаг, mine — валюты в порядке нажатий, extra — найденные поиском, find — открыт ли поиск, first — первый ли запуск
const pins=()=>!!(N&&N.canPin&&N.canPin()); // не всякий главный экран умеет добавлять виджет по кнопке
const suBar=()=>{const all=pins()?3:2;return`<div class="su-bar"><span class="dots" aria-hidden="true">${Array.from({length:all},(_,i)=>`<i${i<su.n?' class="on"':''}></i>`).join('')}</span><span>${esc(L.su.step(su.n,all))}</span>${su.n<3?`<button type="button" data-k="skip" data-su="end">${esc(L.su.skip)}</button>`:''}</div>`};
const suFoot=(ok=true)=>`<div class="foot"><div class="wrap"><button type="button" class="wide" data-k="back" data-su="back">${esc(L.back)}</button><button type="button" class="wide fill" data-k="next" data-su="next"${ok?'':' disabled'}>${esc(L.su.next)}</button></div></div>`;
const suName=c=>`<span class="n"><b>${c} <span>${esc(tag(c))}</span></b><small>${esc(nameOf(c))}</small></span>`;
const suNum=c=>{const i=su.mine.indexOf(c);return`<i class="num">${i<0?'':i+1}</i>`};
const suTop=()=>`<div class="su-top" aria-hidden="true"><b class="nm">bangarang exchange</b><i class="cat big"></i></div>`;
// Кот на «Готово»: по нажатию меняет занятие и мурчит. Ряд на листе и сколько длится круг из шести кадров
const POSES=[[2,'2.6s'],[0,'.75s'],[4,'4s'],[1,'.55s']];
let purrT;
function suPet(){
 const b=$('suCat'),s=b.firstChild,[row,time]=POSES[su.pose=((su.pose||0)+1)%POSES.length];
 b.style.backgroundPositionY=-180*row+'px';b.style.animationDuration=time;
 s.textContent=L.su.purr;clearTimeout(purrT);purrT=setTimeout(()=>{s.textContent=''},1500);
}
const STEPS=[
 ()=>`${suTop()}<div class="su-sheet"><h2 tabindex="-1">${esc(L.hi)}</h2><p>${esc(L.su.t)}</p><p class="ask">${esc(L.su.ask)}</p><button type="button" class="wide fill" data-su="next">${esc(L.su.yes)}</button><button type="button" class="wide" data-su="end">${esc(L.su.skip)}</button></div>`,
 ()=>{const [a,b]=shown(),v=su.first?1000:quickSums(a)[2];return`<div class="su-live" aria-hidden="true"><b class="nm">bangarang exchange</b><i class="cat"></i></div><div class="wrap su-rows" aria-hidden="true">${[[a,v],[b,v/R[a]*R[b]]].map(([c,x],i)=>`<div class="row${i?'':' on'}">${suName(c)}<span class="v">${fmt(x)}</span></div>`).join('')}</div>
<div class="wrap su-body">${suBar()}<h2 tabindex="-1">${esc(L.su.color)}</h2><div class="dotsg">${DOTS.map(([x,y],i)=>`<button type="button" data-dot="${i}" data-k="dot${i}" aria-label="${esc(themeName({c1:x,c2:y}))}" aria-pressed="${theme.c1===x&&theme.c2===y}" style="--x:${x};--y:${y||x}"></button>`).join('')}</div><p class="pickd">${esc(themeName(theme))}</p>${segment('light',L.modes,mode)}</div>${suFoot()}`},
 ()=>`<div class="wrap su-body">${suBar()}<h2 tabindex="-1">${esc(L.su.cur)}</h2><p class="note">${esc(L.su.order)}</p><div class="near">${[...NEAR,...su.extra].map(c=>`<button type="button" data-cur="${c}" data-k="cur${c}" aria-pressed="${su.mine.includes(c)}">${suName(c)}${suNum(c)}</button>`).join('')}</div><button type="button" class="wide su-find" data-k="find" data-su="find">${svg('find')}${esc(L.su.find)}</button></div>${suFoot(su.mine.length>1)}`,
 ()=>`<div class="wrap su-body su-w">${suBar()}<h2 tabindex="-1">${esc(L.su.wt)}</h2><p>${esc(L.su.wx)}</p><div class="wall" aria-hidden="true"><span class="wg">${widgets()[0][1]}<i class="cat mini"></i></span><span class="apps"><i></i>${face(N.icon())}<i></i><i></i></span></div><button type="button" class="wide fill" data-su="pin">${esc(L.su.pin)}</button><button type="button" class="wide" data-su="next">${esc(L.su.skip)}</button></div>`,
 ()=>`<div class="su-top"><b class="nm" aria-hidden="true">bangarang exchange</b><button type="button" class="cat big" id="suCat" aria-label="${esc(L.pet)}"><span aria-live="polite"></span></button></div><div class="su-sheet"><h2 tabindex="-1">${esc(L.su.end)}</h2><p>${esc(L.su.later)}</p>${list([...L.hiTips,L.hiEnd])}<button type="button" class="wide fill" data-su="go">${esc(L.hiGo)}</button></div>`
];
const suFindHtml=()=>`<div class="bar"><div class="wrap"><button type="button" class="bk" data-su="back" aria-label="${esc(L.back)}">${ICON.back}</button><h2>${esc(L.su.find)}</h2></div></div><div class="wrap su-body"><input class="find" id="suFind" type="search" autocomplete="off" spellcheck="false" placeholder="${esc(L.search)}" aria-label="${esc(L.search)}"><div id="suFound"></div></div>`;
function suFound(){
 $('suFound').innerHTML=search($('suFind').value).map(c=>`<button type="button" class="it" data-cur="${c}" aria-pressed="${su.mine.includes(c)}">${suName(c)}${suNum(c)}</button>`).join('')||`<p class="note">${esc(L.none)}</p>`;
}
/** Рисует шаг. same — тот же шаг после нажатия: прокрутка и фокус остаются на месте */
function suShow(same){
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
function suGo(n){su.n=n;su.pose=0;suShow()}
function suBack(){
 if(su.find){su.find=false;suShow();return true}
 if(su.n){suGo(su.n===4&&!pins()?2:su.n-1);return true}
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
 else if(d.su==='pin'){N.pinWidget(0);suGo(4)}
 else if(d.su==='end')suEnd();
 else if(d.su==='go'){suEnd();while(back());}
});
document.addEventListener('input',e=>{if(e.target.id==='suFind')suFound()});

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
  const r=await fetch(`https://api.github.com/repos/${REPO}/releases/latest`,{cache:'no-store',headers:{Accept:'application/vnd.github+json'},signal:AbortSignal.timeout(8000)});
  if(!r.ok&&r.status!==404)throw 0; // 404 — релизов ещё нет
  const j=r.ok?await r.json():{},a=(j.assets||[]).find(x=>x.name.endsWith('.apk'));
  U={t:Date.now(),skip:U.skip,...(a?{v:j.tag_name.replace(/^v/,''),url:a.browser_download_url,sha:(a.digest||'').replace(/^sha256:/,''),notes:j.body||'',page:j.html_url}:{})};
  ls.set('fx-upd',U);
  updMsg=byHand&&!hasUpdate()?()=>L.latest:null;
  // Сама программа предлагает каждую версию один раз, дальше напоминает только точка на кнопке настроек
  if(hasUpdate()&&(byHand||(U.skip!==U.v&&!$('dlg').open)))offerUpdate(byHand);
 }catch(e){updMsg=byHand?()=>L.updFail:null}
 checking=false;showUpd();
}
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
const updDue=()=>updAuto&&!(Date.now()-(U.t||0)<24*HOUR);

// ---------- кот в шапке: пять анимаций по кругу
// row — ряд на листе, f — тактов на кадр, n — сколько тактов длится, to — до какой доли ширины идти
const CAT=[{row:0,f:1,to:.35},{row:2,f:4,n:40},{row:3,f:3,n:36},{row:1,f:1,to:1},{row:4,f:6,n:90},{row:0,f:1,to:.55},{row:2,f:4,n:32},{row:1,f:1,to:0}];
const SAY=['Kotik','Bangarang!','Sir-r-rok','Sirok','Bar-r-rev','Barev'];
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const cat=$('cat'),head=$('head'),fx=$('fx');
let cs=0,ct=0,cx=0,flip=1,pet=0,woke=0,sayT,said='',taps=0,need=10,trick=0,show=false;
function phrase(){const all=[L.purr,...SAY].filter(p=>p!==said);return said=all[Math.floor(Math.random()*all.length)]}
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
 if(left<=0){taps=0;need+=5;surprise();return}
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

// ---------- сюрпризы: на 10-е нажатие, потом ещё через 15, 20 и так далее, каждый раз другой
const rnd=(a,b)=>a+Math.random()*(b-a),wait=ms=>new Promise(r=>setTimeout(r,ms));
// Рисует в шапке временную деталь и убирает её, когда движение кончилось
function bit(html,css,frames,opt){
 const e=document.createElement('span');e.innerHTML=html;e.style.cssText=css;fx.append(e);
 const a=e.animate(frames,{fill:'both',...opt});
 return a.finished.then(()=>e.remove(),()=>e.remove());
}
const place=()=>{const c=cat.getBoundingClientRect(),h=head.getBoundingClientRect();return{x:c.left-h.left,y:c.top-h.top,w:h.width,h:h.height}};
const move=(x,y,r=0,s=1)=>`translate(${x}px,${y}px) rotate(${r}deg) scaleX(${s})`;
const TRICKS={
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
const order=Object.keys(TRICKS).sort(()=>Math.random()-.5);
async function surprise(name=order[trick++%order.length]){
 show=true;pet=0;head.classList.add('trick');
 try{if(calm)say('👑 Sir-r-rok!!!',3000);else await TRICKS[name]()}
 finally{show=false;head.classList.remove('trick');cat.style.visibility='';fx.replaceChildren()}
}
if(calm)pose(0,2,0,1);else setInterval(catTick,110);

document.addEventListener('visibilitychange',()=>{
 if(document.hidden){const a=document.activeElement;if(a&&a.dataset.own)a.blur();taps=0;need=10;return} // ушли из приложения — счёт нажатий с начала
 if(pull()){pick();draw(typing())}
 if(stale())refresh();
 if(!su&&updDue())checkUpdate(false);
});

// ---------- запуск
shade();dress(document.documentElement,theme);
pull();pick();build();push();showUpd();
if(stale())refresh();
const seen=ls.get('fx-ver');
ls.set('fx-ver',VERSION);
const half=ls.get('fx-setup');
if(!saved){save();startSetup(true)}
else if(half&&STEPS[half.n])startSetup(true,half);
else if(seen!==VERSION)whatsNew(seen||'0');
if(!su&&updDue())checkUpdate(false);
if(!su&&SCREENS[location.hash.slice(1)])open(location.hash.slice(1)); // «Настройки» из меню виджета
