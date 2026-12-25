"""Курсы банков Армении с их открытых страниц: наличные и безналичные, покупка и продажа.

python3 tools/banks.py [--json файл] [--pages папка]   (--pages читает сохранённые страницы, без сети)
Каждый банк читается отдельно: ответил один, упал другой, остальные на месте. Сомнительное число лучше потерять, чем показать.
"""
import argparse, datetime, html, json, os, re, statistics, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor

AGENT = 'Mozilla/5.0 (compatible; rates-check/1.0)'
CODES = 'USD EUR RUB GBP GEL CHF AED CNY KZT CAD'.split()
CASH, ACCOUNT = 'cash', 'account'


def visible(page):
    page = re.sub(r'(?s)<!--.*?-->|<(script|style|svg)\b.*?</\1>', ' ', page)
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', page)))


def rows(text):
    """Код валюты и числа сразу за ним; прочерк это None."""
    for m in re.finditer(r'(?<![A-Z])(%s|RUR)((?: \d+(?:\.\d+)?(?!\S)| -(?= ))+)' % '|'.join(CODES), text):
        yield m[1].replace('RUR', 'RUB'), [None if x == '-' else float(x) for x in m[2].split()]


def after(page, label, size=2600):
    text = visible(page)
    if label not in text:
        raise ValueError('нет заголовка таблицы, страница поменялась')
    at = text.index(label)
    return text[at:at + size]


def tables(label, *kinds):
    """Таблицы идут подряд, каждая начинается с доллара."""
    def read(page):
        found = []
        for code, v in rows(after(page, label)):
            if code == 'USD':
                found.append({})
            if found and len(v) >= 2:
                found[-1].setdefault(code, v[:2])
        if len(found) < len(kinds):
            raise ValueError('таблиц %d вместо %d' % (len(found), len(kinds)))
        return dict(zip(kinds, found))
    return read


def converse(page):
    r = [(c, v) for c, v in rows(after(page, 'ISO (Code) Unit CB Rate Cash Non-Cash BUY SELL BUY SELL', 900)) if len(v) == 6]
    return {CASH: {c: v[2:4] for c, v in r}, ACCOUNT: {c: v[4:6] for c, v in r}}


def amio(page):
    out = {CASH: {}, ACCOUNT: {}}
    for c, b, s, k in re.findall(r'"currency":"([A-Z]{3})","buyValue":"([\d.]+)","sellValue":"([\d.]+)","actualityDateTime":"[^"]+","isCash":(true|false)', page.replace('\\"', '"')):
        out[CASH if k == 'true' else ACCOUNT].setdefault(c, [float(b), float(s)])
    return out


def aeb(page):
    data = json.loads(html.unescape(re.search(r'id="rates" type="hidden" value="([^"]+)"', page)[1]))
    n = lambda x: float(x) if x not in (None, '') else None
    pick = lambda b, s: {x['currency'].replace('RUR', 'RUB'): [n(x[b]), n(x[s])] for x in data}
    return {CASH: pick('buy', 'sell'), ACCOUNT: pick('buyNC', 'sellNC')}


BANKS = {
    'Acba': ('https://acba.am/en', tables('Button CASH Button NON-CASH', CASH)),
    'Evocabank': ('https://www.evoca.am/en', tables('Cash Non-Cash', CASH, ACCOUNT)),
    'Araratbank': ('https://www.araratbank.am/en/', tables('Currency Cash Non cash', CASH, ACCOUNT)),
    'AMIO': ('https://amiobank.am/en', amio),
    'Armeconombank': ('https://www.aeb.am/en', aeb),
    'Unibank': ('https://www.unibank.am/en/', tables('EXCHANGE RATES Cash Non-cash', CASH, ACCOUNT)),
    'VTB Armenia': ('https://www.vtb.am/en/currency', tables('Կանխիկ Անկանխիկ', CASH, ACCOUNT)),
    'Converse': ('https://conversebank.am/en/exchange-rate/', converse),
    'Artsakhbank': ('https://www.artsakhbank.am/en', tables('Exchange Rate Updated', CASH, ACCOUNT)),
    'Byblos': ('https://www.byblosbankarmenia.am/en', tables('Cash Non-cash Currency', CASH, ACCOUNT)),
}


def load(name, url, pages):
    if pages:
        with open(os.path.join(pages, name + '.html'), encoding='utf-8', errors='replace') as f:
            return f.read()
    for last in (False, True):
        try:
            request = urllib.request.Request(url, headers={'User-Agent': AGENT, 'Accept': 'text/html,*/*;q=0.8', 'Accept-Language': 'en'})
            with urllib.request.urlopen(request, timeout=20) as r:
                return r.read(3_000_000).decode('utf-8', 'replace')
        except urllib.error.HTTPError:
            raise  # сайт ответил отказом: не настаиваем
        except OSError:
            if last:
                raise
            time.sleep(2)


def one(name, pages=None):
    url, read = BANKS[name]
    start = time.time()
    out = {'url': url, 'rates': {}}
    try:
        for kind, table in read(load(name, url, pages)).items():
            good = {c: v for c, v in table.items() if c in CODES and v[0] and v[1] and v[0] <= v[1] <= v[0] * 1.6}
            if good:
                out['rates'][kind] = good
        if not out['rates'].get(CASH):
            raise ValueError('курсов нет')
    except Exception as e:  # чужая страница может сломать что угодно, остальные банки от этого не страдают
        out['rates'] = {}
        out['error'] = ('%s: %s' % (type(e).__name__, e))[:120]
    out['seconds'] = round(time.time() - start, 1)
    return out


def drop_odd(banks):
    """Число, которое на треть отличается от обычного у остальных банков, это ошибка чтения, а не курс."""
    dropped = []
    for code in CODES:
        mids = {(n, k): sum(t[code]) / 2 for n, b in banks.items() for k, t in b['rates'].items() if code in t}
        if len(mids) < 3:
            continue
        usual = statistics.median(mids.values())
        for (n, k), v in mids.items():
            if abs(v / usual - 1) > .33:
                del banks[n]['rates'][k][code]
                dropped.append('%s %s %s' % (n, k, code))
    return dropped


def main():
    a = argparse.ArgumentParser()
    a.add_argument('--json')
    a.add_argument('--pages')
    a = a.parse_args()
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8')
    with ThreadPoolExecutor(5) as pool:
        banks = dict(zip(BANKS, pool.map(lambda n: one(n, a.pages), BANKS)))
    dropped = drop_odd(banks)
    show = lambda t, c: '/'.join('%g' % x for x in t[c]) if t and c in t else '-'
    lines = []
    for n, b in banks.items():
        r = b['rates']
        lines.append('%s %.1fs %s' % (n, b['seconds'], b.get('error') or ', '.join(
            '%s %s | %s' % (c, show(r.get(CASH), c), show(r.get(ACCOUNT), c)) for c in ('RUB', 'USD', 'EUR'))))
    ok = sum('error' not in b for b in banks.values())
    head = 'Answered %d of %d (cash | account)' % (ok, len(banks))
    print(head, *lines, sep='\n')
    if dropped:
        print('dropped:', ', '.join(dropped))
    if a.json:
        with open(a.json, 'w', encoding='utf-8') as f:
            json.dump({'time': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'), 'banks': banks}, f, ensure_ascii=False, indent=1)
    if os.environ.get('GITHUB_ACTIONS'):  # итог виден на странице запуска
        print('::notice title=%s::%s' % (head, '%0A'.join(lines)))
    if ok < len(banks) / 2:
        sys.exit('слишком мало банков, прошлый файл остаётся')


if __name__ == '__main__':
    main()
