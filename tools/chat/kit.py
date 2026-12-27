"""Small helpers for the assistant's chats (never part of the game). Run from the repo root, for example:

  python3 tools/chat/kit.py bump REP-1 CR-3b "note for the build, under 400 characters, no apostrophes"
  python3 tools/chat/kit.py sheet out.png a.png b.png c.png      (one contact sheet of screens)
  python3 -c "import sys; sys.path.insert(0, 'tools/chat'); from kit import step_docs; step_docs('REP-1', 'CR-3b', 'D183', 'D182', en, ru, title_en, title_ru, '28 Dec', '28 дек')"
"""
import sys


def edit(path, *pairs):
    """Replace each (old, new) that must be in the file exactly once."""
    s = open(path, encoding='utf-8').read()
    for old, new in pairs:
        assert s.count(old) == 1, (path, s.count(old), old[:110])
        s = s.replace(old, new)
    open(path, 'w', encoding='utf-8', newline='\n').write(s)


def add_after(path, start, line):
    """Put a line after the only line that begins with `start`."""
    rows = open(path, encoding='utf-8').read().split('\n')
    at = [k for k, x in enumerate(rows) if x.startswith(start)]
    assert len(at) == 1, (path, start, len(at))
    rows.insert(at[0] + 1, line)
    open(path, 'w', encoding='utf-8', newline='\n').write('\n'.join(rows))


def bump(version, before, note):
    """The version, the build note and the build history."""
    assert "'" not in note and len(note) < 400, len(note)
    edit('client/src/view/version.ts', (f"VERSION = '{before}'", f"VERSION = '{version}'"))
    path = 'client/src/view/buildLabel.ts'
    rows = open(path, encoding='utf-8').read().split('\n')
    rows = [f"export const BUILD_NOTE = '{note}';" if x.startswith('export const BUILD_NOTE') else x for x in rows]
    open(path, 'w', encoding='utf-8', newline='\n').write('\n'.join(rows))
    edit('docs/build-history.md', (f'\n- {before}: ', f'\n- {version}: {note}\n- {before}: '))


def step_docs(code, before, d, d_before, en, ru, title_en, title_ru, day_en, day_ru):
    """One line for a finished step in the game plan, the living-sea plan and the solo-depth plan (EN and RU)."""
    log = f'dev-log-{code.lower()}'
    add_after('docs/naval-game-plan-v0.8-en.md', f'| {d_before} |', f'| {d} | {title_en} ({code}) | {en} |')
    add_after('docs/naval-game-plan-v0.8-ru.md', f'| {d_before} |', f'| {d} | {title_ru} ({code}) | {ru} |')
    add_after('docs/living-sea-plan-en.md', f'| {before} |', f'| {code} | {title_en} | Done {day_en}, `{log}.md` |')
    add_after('docs/living-sea-plan-ru.md', f'| {before} |', f'| {code} | {title_ru} | Сделано {day_ru}, `{log}-ru.md` |')
    add_after('docs/solo-depth-plan-en.md', f'| **{before}**', f'| **{code}** (done {day_en}, {d}, `{log}.md`) | {title_en} | |')
    add_after('docs/solo-depth-plan-ru.md', f'| **{before}**', f'| **{code}** (сделано {day_ru}, {d}, `{log}-ru.md`) | {title_ru} | |')


def sheet(out, *names):
    from PIL import Image
    w0, h0 = Image.open(names[0]).size
    w = 940
    h = round(w * h0 / w0)
    c = Image.new('RGB', (w * 2 + 8, (h + 6) * ((len(names) + 1) // 2)))
    for i, k in enumerate(names):
        c.paste(Image.open(k).convert('RGB').resize((w, h)), ((i % 2) * (w + 8), (i // 2) * (h + 6)))
    c.save(out)


if __name__ == '__main__':
    {'bump': bump, 'sheet': sheet}[sys.argv[1]](*sys.argv[2:])
