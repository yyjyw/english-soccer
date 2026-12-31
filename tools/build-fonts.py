#!/usr/bin/env python3
"""게임에 쓰는 글자만 담은 글꼴을 assets/fonts 에 만든다.

    pip install fonttools brotli
    python3 tools/build-fonts.py

원본은 npm 의 @fontsource 꾸러미(OFL 글꼴)이며 처음 한 번만 받아 build/cache/fonts 에 둔다.
게임 글을 고쳐 새 글자가 생기면 다시 돌린다. node tools/build.mjs 가 빠진 글자를 알려 준다.
추리지 않은 글자(아이가 입력한 이름 등)는 화면이 자동으로 기기 글꼴로 그린다.
"""
import hashlib, io, pathlib, tarfile, urllib.request
from fontTools import subset
from fontTools.merge import Merger
from fontTools.ttLib import TTFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'assets/fonts'
CACHE = ROOT / 'build/cache/fonts'
# 꾸러미 이름: (판, sha256)
PACK = {
    'barlow-condensed': ('6.0.2', 'e7507e6bdf494f8f986157419dbdd19a4d3143d53374278d86f448e081a76558'),
    'black-han-sans': ('4.5.9', '3204b0732476d4f1bb89a495ac1697cf7a82cc762d07046b9c4ec8e8dad61760'),
    'ibm-plex-sans-kr': ('4.5.9', '7feecae1562e75b294a2d57a1bee19dc83e3349a91a2b10e1fb0c2fc0e2f2697'),
}
# 새 이름은 글꼴 파일 안의 이름. 추린 글꼴은 원래 이름(예약된 이름)을 달지 않는다.
FONTS = [
    # 결과 파일, 화면에서 부르는 이름, 굵기, 기울임, 꾸러미, 원본 조각들, 새 이름
    ('barlow-700.woff2', 'Barlow Condensed', 700, 'normal', 'barlow-condensed', ['latin-700-normal'], 'ES Title'),
    ('barlow-800.woff2', 'Barlow Condensed', 800, 'normal', 'barlow-condensed', ['latin-800-normal'], 'ES Title'),
    ('barlow-700i.woff2', 'Barlow Condensed', 700, 'italic', 'barlow-condensed', ['latin-700-italic'], 'ES Title'),
    ('barlow-800i.woff2', 'Barlow Condensed', 800, 'italic', 'barlow-condensed', ['latin-800-italic'], 'ES Title'),
    ('blackhan-400.woff2', 'Black Han Sans', 400, 'normal', 'black-han-sans', ['latin-400-normal', 'korean-400-normal'], 'ES Title KR'),
    ('body-400.woff2', 'IBM Plex Sans KR', 400, 'normal', 'ibm-plex-sans-kr', ['latin-400-normal', 'korean-400-normal'], 'ES Body KR'),
    ('body-600.woff2', 'IBM Plex Sans KR', 600, 'normal', 'ibm-plex-sans-kr', ['latin-600-normal', 'korean-600-normal'], 'ES Body KR'),
    ('body-700.woff2', 'IBM Plex Sans KR', 700, 'normal', 'ibm-plex-sans-kr', ['latin-700-normal', 'korean-700-normal'], 'ES Body KR'),
]


def used_chars():
    """build.mjs 의 글자 검사와 같은 범위: 저장소 맨 위의 화면 파일과 assets 안의 글 파일"""
    s = set(map(chr, range(0x20, 0x7F)))
    files = [p for p in ROOT.iterdir() if p.suffix in ('.js', '.html', '.css', '.json') and p.name != 'package.json']
    files += [p for p in (ROOT / 'assets').rglob('*') if p.suffix in ('.js', '.json') and p.is_file()]
    for p in files:
        s |= set(p.read_text(encoding='utf-8'))
    return {c for c in s if ord(c) >= 0x20}


def fetch(name):
    ver, sha = PACK[name]
    f = CACHE / f'{name}-{ver}.tgz'
    if not f.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        f.write_bytes(urllib.request.urlopen(f'https://registry.npmjs.org/@fontsource/{name}/-/{name}-{ver}.tgz', timeout=60).read())
    got = hashlib.sha256(f.read_bytes()).hexdigest()
    if got != sha:
        f.unlink()
        raise SystemExit(f'{f.name}: 받은 파일이 기록과 다릅니다 ({got})')
    return tarfile.open(f)


def rename(font, family, weight, style):
    n = font['name']
    sub = {400: 'Regular', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold'}[weight] + (' Italic' if style == 'italic' else '')
    n.names = [r for r in n.names if r.nameID in (0, 13, 14)]  # 저작권과 사용 허락은 남긴다
    for i, v in ((1, family), (2, sub), (4, f'{family} {sub}'), (6, f'{family}-{sub}'.replace(' ', ''))):
        n.setName(v, i, 3, 1, 0x409)


def make(out, family, weight, style, pack, parts, new, chars):
    tar, bufs, have = fetch(pack), [], set()
    for part in parts:
        data = tar.extractfile(f'package/files/{pack}-{part}.woff2').read()
        f = TTFont(io.BytesIO(data))
        take = {c for c in chars if ord(c) in f.getBestCmap()} - have
        have |= take
        o = subset.Options()
        o.layout_features = ['kern', 'liga', 'mark', 'mkmk', 'ccmp']
        o.name_IDs = ['*']
        o.notdef_outline = True
        o.hinting = False
        sb = subset.Subsetter(o)
        sb.populate(unicodes=[ord(c) for c in take])
        sb.subset(f)
        f.flavor = None
        b = io.BytesIO()
        f.save(b)
        b.seek(0)
        bufs.append(b)
    if len(bufs) == 1:
        f = TTFont(bufs[0])
    else:
        f = Merger().merge(bufs)
    rename(f, new, weight, style)
    f['head'].modified = f['head'].created  # 같은 글자면 늘 같은 파일
    f.recalcTimestamp = False
    f.flavor = 'woff2'
    f.save(OUT / out)
    return have


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    chars, css = used_chars(), []
    allhave = set()
    for row in FONTS:
        have = make(*row, chars)
        allhave |= have
        css.append(
            f"@font-face {{\n  font-family: '{row[1]}';\n  font-style: {row[3]};\n  font-weight: {row[2]};\n  font-display: swap;\n"
            f"  src: url('{row[0]}') format('woff2');\n}}\n"
        )
        print(row[0], (OUT / row[0]).stat().st_size, 'bytes', len(have), '자')
    css.insert(
        0,
        '/* tools/build-fonts.py 가 만든 파일. 직접 고치지 않는다. */\n',
    )
    css.append(
        '/* 사용자가 직접 입력한 글(이름 등): 한 이름 안에서 글꼴이 섞이지 않게 기기 글꼴로만 그린다 */\n'
        ":root {\n  --font-user: 'Noto Sans KR', 'Noto Sans CJK KR', 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif;\n}\n"
        "input[type='text'],\ntextarea,\n.usertext {\n  font-family: var(--font-user);\n}\n"
    )
    (OUT / 'fonts.css').write_text(''.join(css), encoding='utf-8')
    # 글꼴에 원래 없어서 기기 글꼴로 그리는 글자도 적어 두어 build.mjs 가 다시 묻지 않게 한다
    (OUT / 'chars.txt').write_text(''.join(sorted(chars)), encoding='utf-8')
    print('글꼴에 없어 기기 글꼴로 그리는 글자:', ''.join(sorted(chars - allhave)) or '없음')
    lic = []
    for name in PACK:
        lic.append(f'===== {name} =====\n' + LICENSE_HEAD[name] + '\n')
    body = fetch('barlow-condensed').extractfile('package/LICENSE').read().decode()
    body = body[body.index('This Font Software is licensed'):]
    (OUT / 'OFL.txt').write_text(
        '추린 글꼴(이 폴더의 woff2)의 저작권과 사용 허락. 쓰는 글자만 남기고 글꼴 이름을 바꾸었다.\n\n' + '\n'.join(lic) + '\n' + body, encoding='utf-8'
    )


LICENSE_HEAD = {
    'barlow-condensed': 'Copyright 2017 The Barlow Project Authors (https://github.com/jpt/barlow)',
    'black-han-sans': 'Copyright 2015 The Black Han Sans Project Authors (https://github.com/zesstype/Black-Han-Sans)',
    'ibm-plex-sans-kr': 'Copyright © 2017 IBM Corp. with Reserved Font Name "Plex"',
}
if __name__ == '__main__':
    main()
