# build.py <assets с правками apply.py> <куда> [--live=<версия>] [--extra <папка>]: готовый сайт из страницы приложения и папки extra.
# Все адреса относительные, сайт работает и в подпапке. Файлы страницы лежат в папке с именем версии (отпечаток содержимого):
# старая страница никогда не возьмёт новый файл. Прежние папки в <куда> сборка сама не убирает: какая из них сейчас у людей, она не знает.
# --live=v-… называет версию, которая выложена (из index.html на сайте): останутся она и новая, остальные папки уйдут.
import hashlib, json, re, shutil, sys
from pathlib import Path

SITE = 'https://samveselov.github.io/bangarang-exchange/'  # только для карточки ссылки в мессенджерах
FIRST = '2.8.6'  # с этой версии есть веб-версия, более старое «Что нового» не о ней
HERE = Path(__file__).resolve().parent
SKIP = re.compile(r'icons/.*|share-(web-)?qr\.svg|exp4j-LICENSE\.txt|old\.js|index\.html')  # есть в приложении, вебу не нужны или делаются заново
NOT_WEB = re.compile(r'widget|виджет|վիջեթ|\bapk\b|android|значк|значок|app icon|պատկերակ|icône|icones?\b|github|обновлени\w+ приложени|app updates?|mises? à jour de l’app|հավելվածի թարմաց|stay empty until|stayed black|оставался чёрным|սև էր մնում|restait noir|send the web version|gmail', re.I)

def one(text, old, new, what):
    n = text.count(old)
    if n != 1:
        sys.exit(f'{what}: нашлось {n}, нужно одно')
    return text.replace(old, new)

def number(v):
    return [int(x) for x in re.findall(r'\d+', v)]

def changelog(md):
    """Без выпусков до веб-версии и без строк о том, чего в ней нет. Строка уходит сразу из всех языков."""
    out = []
    for part in re.split(r'(?m)^(?=## )', md)[1:]:
        head, _, body = part.partition('\n')
        if number(head.split('—')[0]) < number(FIRST):
            continue
        langs = [(s.partition('\n')[0], re.findall(r'(?m)^[-*] .*', s)) for s in re.split(r'(?m)^### ', body)[1:]]
        size = {len(x) for _, x in langs}
        if len(langs) != 4 or len(size) != 1:
            sys.exit(f'CHANGELOG, {head}: в языках разное число строк, веб-версия не поймёт, какие убрать')
        keep = [i for i in range(size.pop()) if not any(NOT_WEB.search(x[i]) for _, x in langs)]
        if keep:
            out.append(head + '\n\n' + '\n'.join(f'### {n}\n' + '\n'.join(x[i] for i in keep) + '\n' for n, x in langs))
    if not out:
        sys.exit('CHANGELOG: для веб-версии не осталось ни одного выпуска')
    return '\n'.join(out)

def prefixed(css):
    """Safari до 17 и до 27 знает эти свойства только со своей приставкой."""
    return re.sub(r'(?<![-\w])(hyphens|user-select):([a-z]+)', r'-webkit-\1:\2;\1:\2', css)

def main(assets, out, extra, live):
    read = lambda f: f.read_bytes().decode('utf-8')
    app = read(assets / 'app.js')
    if 'window.FxWeb' not in app:
        sys.exit('в app.js нет правок веб-версии: сначала apply.py')
    css = read(assets / 'app.css')
    dark = 'light-dark(' in re.sub(r'/\*.*?\*/', '', css, flags=re.S)
    licenses = read(assets / 'other-licenses.txt').split('PARTS OF CHROMIUM')[0]  # дальше библиотеки Android
    if not licenses.startswith('CURRENCY NAMES'):
        sys.exit('other-licenses.txt: первым должен идти раздел Unicode CLDR')

    v = {}  # файлы версии: имя → содержимое
    v['app.css'] = prefixed(css).encode()
    v['web.css'] = read(extra / 'web.css').encode()
    v['web.js'] = read(extra / 'web.js').encode()
    v['old.js'] = one(one(read(extra / 'old.js'), '{IOS}', '17.5' if dark else '15.5', 'old.js'),
                      '{LIGHT_DARK}', "CSS.supports('color','light-dark(#000,#fff)')" if dark else 'true', 'old.js').encode()
    v['CHANGELOG.md'] = changelog(read(assets / 'CHANGELOG.md')).encode()
    v['other-licenses.txt'] = licenses.encode()
    for f in ['currencies.json', 'cat.png', 'fun.png', *(f'i18n/{x}.js' for x in ('en', 'ru', 'hy', 'fr'))]:
        v[f] = (assets / f).read_bytes()
    new = [f for f in (p.relative_to(assets).as_posix() for p in assets.rglob('*') if p.is_file()) if f not in v and f != 'app.js' and not SKIP.fullmatch(f)]
    if new:
        sys.exit('в приложении появились новые файлы, решите, нужны ли они вебу (список в main или SKIP): ' + ', '.join(new))
    page, worker, manifest = read(assets / 'index.html'), read(extra / 'sw.js'), read(extra / 'manifest.webmanifest')
    icons = {f.name: f.read_bytes() for f in sorted(extra.glob('icon-*.png'))}

    h = hashlib.sha256()
    for name, b in sorted({**v, **icons, 'app.js': app.encode(), 'page': page.encode(), 'sw': worker.encode(), 'manifest': manifest.encode(), 'build': Path(__file__).read_bytes()}.items()):
        h.update(name.encode() + b'\0' + b)
    ver = 'v-' + h.hexdigest()[:10]

    # Эти адреса app.js берёт от страницы, а файлы лежат в папке версии
    for old in ("fetch('currencies.json')", "fetch('CHANGELOG.md')"):
        app = one(app, old, old.replace("('", f"('{ver}/"), 'app.js, ' + old)
    app = one(app, 'url(fun.png)', f'url({ver}/fun.png)', 'app.js, fun.png')
    v['app.js'] = app.encode()

    csp = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; manifest-src 'self'; worker-src 'self'; " \
          "connect-src 'self' https://open.er-api.com https://api.frankfurter.dev https://raw.githubusercontent.com/samveselov/bangarang-banks/data/ https://raw.githubusercontent.com/samveselov/bangarang-air/data/; form-action 'none'; base-uri 'none'"
    page, n = re.subn(r'(<meta http-equiv="Content-Security-Policy" content=")[^"]*(">)', lambda m: m[1] + csp + m[2], page)
    if n != 1:
        sys.exit('index.html: политика безопасности не найдена')
    page = page.replace('<script src="old.js"></script>\n', '')  # в приложении он просит обновить Android System WebView
    about = 'Currency converter that also works offline, with a pixel cat'
    page = one(page, '<link rel="stylesheet" href="app.css">\n', f'''<meta name="description" content="{about}">
<meta name="theme-color" content="#83e345">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="bangarang">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta property="og:title" content="bangarang exchange">
<meta property="og:description" content="{about}">
<meta property="og:image" content="{SITE}icon-512.png">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icon-180.png">
<link rel="icon" type="image/png" sizes="32x32" href="icon-32.png">
<link rel="icon" type="image/png" sizes="192x192" href="icon-192.png">
<link rel="stylesheet" href="{ver}/app.css">
<link rel="stylesheet" href="{ver}/web.css">
<link rel="modulepreload" href="{ver}/app.js">
''', 'index.html, стили')
    page = one(page, '<script type="module" src="app.js"></script>\n', f'''<script src="{ver}/old.js"></script>
<script type="module" src="{ver}/web.js"></script>
''', 'index.html, сценарий')
    files = ['./', 'manifest.webmanifest', 'icon-32.png', 'icon-180.png', 'icon-192.png', *(f'{ver}/{f}' for f in sorted(v))]
    worker = one(one(worker, '{VER}', ver, 'sw.js'), '{FILES}', json.dumps(files), 'sw.js')

    # Чужие файлы в <куда> не трогаем, прежние версии убираем, только если названа выложенная
    out.mkdir(parents=True, exist_ok=True)
    olds = [d for d in out.glob('v-*') if re.fullmatch(r'v-[0-9a-f]{10}', d.name) and d.name != ver]
    if live:
        if live != ver and live not in [d.name for d in olds]:
            sys.exit(f'--live={live}: такой папки в {out} нет, ничего не собрано')
        for d in olds:
            if d.name != live:
                shutil.rmtree(d)
        olds = [d for d in olds if d.name == live]
    for f, b in v.items():
        p = out / ver / f
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(b)
    for f, b in {**icons, 'manifest.webmanifest': manifest.encode(), 'sw.js': worker.encode(), '.nojekyll': b'', 'index.html': page.encode()}.items():
        (out / f).write_bytes(b)
    size = sum(map(len, v.values())) + len(page)
    print(f"{ver}: файлов {len(v) + len(icons) + 4}, страница {size // 1024} КБ, самая старая iOS {'17.5' if dark else '15.5'}, сайт в {out}")
    if olds:
        print('рядом прежние версии: ' + ', '.join(d.name for d in olds) + ('' if live else '. Лишние уберёт --live=<та, что сейчас на сайте>'))

if __name__ == '__main__':
    live = next((x[7:] for x in sys.argv if x.startswith('--live=')), '')
    a = [x for x in sys.argv[1:] if not x.startswith('--live=')]
    extra = Path(a.pop(a.index('--extra') + 1)) if '--extra' in a else HERE / 'extra'
    a = [x for x in a if x != '--extra']
    if len(a) != 2:
        sys.exit('build.py <assets> <куда> [--live=<версия>] [--extra <папка>]')
    main(Path(a[0]), Path(a[1]), extra, live)
