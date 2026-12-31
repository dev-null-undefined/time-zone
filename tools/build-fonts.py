#!/usr/bin/env python3
"""Cuts the letters of greetings.js out of Noto Sans, one small file per script, into fonts/hello-*.woff2 and fonts/fonts.css.

The cutting is done by Google Fonts (its text= parameter), so this needs the network; the page itself does not.
Every font here is under the SIL Open Font License (fonts/OFL.txt).
"""
import pathlib, re, unicodedata, urllib.parse, urllib.request
ROOT = pathlib.Path(__file__).resolve().parent.parent
UA = {'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0'}
SCRIPTS = {  # file: (Google family, its languages)
    'latin': ('Hanken Grotesk', None),  # all the Latin ones in one file: letters from two files are not kerned (Šťastný)
    'cyrillic': ('Noto Sans', 'ru uk be bg sr mk kk ky tg mn el to haw sm'), 'japanese': ('Noto Sans JP', 'ja'), 'korean': ('Noto Sans KR', 'ko'),
    'hans': ('Noto Sans SC', 'zh-Hans'), 'hant': ('Noto Sans TC', 'zh-Hant'), 'arabic': ('Noto Sans Arabic', 'ar fa ur'), 'hebrew': ('Noto Sans Hebrew', 'he'), 'devanagari': ('Noto Sans Devanagari', 'hi ne'),
    'bengali': ('Noto Sans Bengali', 'bn'), 'sinhala': ('Noto Sans Sinhala', 'si'), 'myanmar': ('Noto Sans Myanmar', 'my'), 'thai': ('Noto Sans Thai', 'th'), 'lao': ('Noto Sans Lao', 'lo'), 'khmer': ('Noto Sans Khmer', 'km'),
    'georgian': ('Noto Sans Georgian', 'ka'), 'armenian': ('Noto Sans Armenian', 'hy'),
}
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30).read()
src = (ROOT / 'greetings.js').read_text()
block = src[src.index('GREETINGS = {'):src.index('};')]
words = {k.strip("'"): v for k, v in re.findall(r"('[\w-]+'|\b\w+): '((?:[^'\\]|\\.)*)'", block)}
used = {l for _, ls in SCRIPTS.values() if ls for l in ls.split()} - {'to', 'haw', 'sm'}
latin = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'
ext = 'U+0100-0130,U+0132-0151,U+0154-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF'
css = ["/* Made by tools/build-fonts.py: do not edit. */",
       "@font-face { font-family: Anybody; src: url(anybody.woff2) format('woff2'); font-weight: 100 900; font-stretch: 50% 150%; font-display: swap; }",
       f"@font-face {{ font-family: Hanken; src: url(hanken.woff2) format('woff2'); font-weight: 100 900; font-display: swap; unicode-range: {latin}; }}",
       f"@font-face {{ font-family: Hanken; src: url(hanken-ext.woff2) format('woff2'); font-weight: 100 900; font-display: swap; unicode-range: {ext}; }}"]
for name, (family, langs) in SCRIPTS.items():
    own = ''.join(words[l] for l in (langs.split() if langs else [w for w in words if w not in used])).replace('\\u200b', '')
    if name == 'cyrillic': own = ''.join(c for c in own if ord(c) > 0x24F)  # with the ʻokina, which Hanken lacks
    # A shaper may take a letter apart (Sinhala ේ), so its parts are needed too.
    text = ''.join(sorted(set(own + unicodedata.normalize('NFD', own) if name not in ('latin', 'cyrillic', 'korean') else own)))
    sheet = get('https://fonts.googleapis.com/css2?' + urllib.parse.urlencode({'family': family + ':wght@800', 'text': text})).decode()
    data = get(re.search(r'url\((https://[^)]+)\)', sheet).group(1))
    assert data[:4] == b'wOF2', name
    (ROOT / f'fonts/hello-{name}.woff2').write_bytes(data)
    chars = [ord(c) for c in text if c != ' ' and c != 'ʻ' or name == 'cyrillic']
    fam = {'hant': 'HelloHant', 'latin': 'HelloLatin'}.get(name, 'Hello')
    css.append(f"@font-face {{ font-family: {fam}; src: url(hello-{name}.woff2) format('woff2'); font-weight: 800; font-display: swap; unicode-range: {','.join(f'U+{c:04X}' for c in sorted(chars))}; }}")
    print(name, len(data), len(chars))
(ROOT / 'fonts/fonts.css').write_text('\n'.join(css) + '\n')
