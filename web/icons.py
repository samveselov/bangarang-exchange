# icons.py <папка FxConverter> <куда>: значки веб-версии из рисунка «Мохито» приложения (тот же котик и тот же переход цвета).
# Квадратные и без прозрачности: углы скругляет сам телефон, а прозрачное айфон заливает чёрным.
import re, sys
from pathlib import Path
from PIL import Image

src, out = Path(sys.argv[1]), Path(sys.argv[2])
xml = (src / 'app/src/main/res/drawable/ic_launcher_foreground.xml').read_text(encoding='utf-8')
num = lambda n: float(re.search(rf'android:{n}="([-\d.]+)"', xml).group(1))
K, DX, DY = num('scaleX'), num('translateX'), num('translateY')
A, B = (0xb6, 0xf0, 0x00), (0x4f, 0xd6, 0x8a)  # «Мохито» из набора тем app.js

def cells(path):
    """Клетки пиксельного рисунка внутри контура (правило ненулевого обхода)."""
    edges, x, y, x0, y0 = [], 0, 0, 0, 0
    for c, a in re.findall(r'([MHVz])([-\d,]*)', path):
        px, py = x, y
        if c == 'M':
            x, y = map(int, a.split(',')); x0, y0 = x, y; continue
        if c == 'H': x = int(a)
        elif c == 'V': y = int(a)
        else: x, y = x0, y0
        if px == x and py != y: edges.append((x, min(py, y), max(py, y), 1 if y > py else -1))
    xs = [e[0] for e in edges]; ys = [e[1] for e in edges] + [e[2] for e in edges]
    return [(cx, cy) for cy in range(min(ys), max(ys)) for cx in range(min(xs), max(xs))
            if sum(d for ex, a, b, d in edges if ex <= cx and a <= cy < b)]

art = [(tuple(int(c[i:i+2], 16) for i in (0, 2, 4)), cells(p)) for c, p in re.findall(r'fillColor="#(\w{6})" android:pathData="([^"]+)"', xml)]

def icon(size, view):
    """view: сколько единиц рисунка 108x108 попадает в значок, от середины."""
    n = size * 4; f = n / view; off = (108 - view) / 2
    ramp = Image.linear_gradient('L').resize((n, n))  # сверху вниз
    diag = Image.blend(ramp, ramp.rotate(90), .5)      # из угла в угол
    im = Image.composite(Image.new('RGB', (n, n), B), Image.new('RGB', (n, n), A), diag)
    for color, cs in art:
        for x, y in cs:
            box = [round((v - off) * f) for v in (x*K+DX, y*K+DY, (x+1)*K+DX, (y+1)*K+DY)]
            im.paste(color, box)
    return im.resize((size, size), Image.LANCZOS)

for name, size, view in (('icon-180', 180, 72), ('icon-192', 192, 72), ('icon-512', 512, 72), ('icon-maskable-512', 512, 90), ('icon-32', 32, 72)):
    icon(size, view).save(out / f'{name}.png', optimize=True)
    print(name, (out / f'{name}.png').stat().st_size)
