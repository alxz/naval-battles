"""The Russian letters of the two pixel fonts (L10N-1), into client/public/assets/fonts. Needed again only when a font changes.

  mkdir -p /tmp/fonts && cd /tmp/fonts && npm pack @fontsource/press-start-2p @fontsource/tiny5
  for f in *.tgz; do mkdir -p "${f%.tgz}" && tar xzf "$f" -C "${f%.tgz}"; done
  uv run --with fonttools --with brotli tools/make_fonts.py /tmp/fonts

Press Start 2P: the Cyrillic file as it is. Silkscreen has no Cyrillic at all, so its Russian letters come from Tiny5 (OFL, no reserved name): capitals
of the same height, 5 px at 8 px. Silkscreen draws small letters as capitals; so does this file: every small letter shows the picture of the capital.
"""
import glob
import pathlib
import shutil
import sys

from fontTools.ttLib import TTFont

OUT = pathlib.Path(__file__).resolve().parent.parent / 'client/public/assets/fonts'
LETTERS = 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ'


def find(name):
    found = glob.glob(f'{sys.argv[1]}/**/{name}', recursive=True)
    assert found, name
    return found[0]


press = find('press-start-2p-cyrillic-400-normal.woff2')
shutil.copyfile(press, OUT / 'press-start-2p-ru.woff2')

tiny = TTFont(find('tiny5-cyrillic-400-normal.woff2'))
for table in tiny['cmap'].tables:
    for capital in LETTERS:
        if ord(capital) in table.cmap:
            table.cmap[ord(capital.lower())] = table.cmap[ord(capital)]
tiny.flavor = 'woff2'
tiny.save(OUT / 'tiny5-ru.woff2')
shutil.copyfile(find('*tiny5*/package/LICENSE'), OUT / 'OFL-tiny5.txt')

for name in ('press-start-2p-ru', 'tiny5-ru'):
    have = TTFont(OUT / f'{name}.woff2').getBestCmap()
    missing = [c for c in LETTERS + LETTERS.lower() if ord(c) not in have]
    print(name, 'missing:', missing or 'nothing')
    assert not missing
