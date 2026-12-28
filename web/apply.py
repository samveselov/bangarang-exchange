# apply.py <assets> [--dry]: крючки веб-версии в app.js. Запускать на копии папки assets: приложению для Android они не нужны.
# window.FxWeb заводит только web.js.
# У места может быть два вида, до нового меню и после. Правка ложится, только если подошёл ровно один вид и ровно один раз.
import sys
from pathlib import Path

EDITS = [
 ('мост веб-версии', [(
  "const N=window.FxNative; // мост с Android; в обычном браузере его нет, и страница работает без него\n",
  "const N=window.FxNative; // мост с Android; в обычном браузере его нет, и страница работает без него\n"
  "const W=window.FxWeb;    // веб-версия: счёт, «Поделиться» и всё, чего нет в приложении, лежит в web/extra/web.js; в приложении пусто\n")]),
 ('счёт в поле суммы', [(
  "if(isExpr(s))return N&&N.calc?N.calc(s):NaN;",
  "if(isExpr(s))return N&&N.calc?N.calc(s):W?W.calc(s):NaN;")]),
 ('полоска над клавиатурой', [(
  "if(N&&N.calc){\n const field=",
  "if(N&&N.calc||W){\n const field=")]),
 # Клавиатура лежит поверх страницы: без её высоты отступ становился мал, страница укорачивалась, и поле съезжало под клавиатуру
 ('отступ под клавиатурой', [(
  "  const h=on?kb.offsetHeight+8+'px':'';",
  "  const h=on?kb.offsetHeight+8+(W?W.under():0)+'px':'';")]),
 ('«Поделиться» в меню', [
  ("""${N?`<button type="button" class="item" id="shareRow" data-k="shareRow">""",
   """${N||W?`<button type="button" class="item" id="shareRow" data-k="shareRow">""")]),
 ('обновления в меню', [(
  """+group(L.gUpd,toggle('tgUpd',updAuto,L.updAuto,off?L.net.wait:L.updAutoHint,'day'),`<button type="button" class="item" id="updNow" data-k="updNow">${text(L.updNow,updLine(),'down')}</button>`)\n""",
  """+(W?'':group(L.gUpd,toggle('tgUpd',updAuto,L.updAuto,off?L.net.wait:L.updAutoHint,'day'),`<button type="button" class="item" id="updNow" data-k="updNow">${text(L.updNow,updLine(),'down')}</button>`))\n""")]),
 ('прежнее место после выгрузки', [(
  "if(location.hash!=='#again'||!g||",
  "if(location.hash!=='#again'&&!(W&&W.again(g))||!g||")]),
 ('чем открыли, для письма о проблеме', [(
  "const phone=()=>N&&N.phone?N.phone():'';",
  "const phone=()=>N&&N.phone?N.phone():W?W.phone():'';")]),
 ('чем делиться', [(
  "function shareApp(){\n",
  "function shareApp(){\n if(W)return W.share(L);\n")]),
 ('проверка обновлений', [(
  "const updDue=()=>updAuto&&",
  "const updDue=()=>!W&&updAuto&&")]),
 ('запуск', [(
  "// ---------- запуск\n",
  "// ---------- запуск\n"
  "if(W)W.start({LANGS,SCREENS,stack,dialog,esc,here,get L(){return L},get su(){return su},get pig(){return PIG.on},get theme(){return theme},get shut(){return shut()}});\n")]),
]

def patched(src):
    """Новый текст app.js и список того, что не подошло."""
    bad = []
    for name, kinds in EDITS:
        if sum(src.count(new) for _, new in kinds) == 1:
            continue  # уже стоит
        hits = [(old, new) for old, new in kinds if src.count(old)]
        if len(hits) != 1 or src.count(hits[0][0]) != 1:
            bad.append(f'{name}: подходящих мест {sum(src.count(o) for o, _ in kinds)}, нужно одно')
            continue
        src = src.replace(*hits[0])
    return src, bad

if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if len(args) != 1:
        sys.exit('apply.py <папка assets> [--dry]')
    f = Path(args[0]) / 'app.js'
    was = f.read_bytes().decode('utf-8')
    now, bad = patched(was)
    if bad:
        sys.exit('app.js не тронут.\n' + '\n'.join(bad))
    if now == was:
        print('все правки уже стоят')
    else:
        if '--dry' not in sys.argv:
            f.write_bytes(now.encode('utf-8'))
        print(f"{'подходит' if '--dry' in sys.argv else 'записано'}: правок {len(EDITS)}, app.js {len(was)} -> {len(now)} знаков")
