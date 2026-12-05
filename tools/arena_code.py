"""Prints the arena code of the day (D105): WORD-DD, the same as view/arenaCode.ts makes.

Usage:  python tools/arena_code.py            today (your computer's date)
        python tools/arena_code.py 2026-12-05  a given day
The word list and the salt are in client/src/data/arenaCode.json. The hash is FNV-1a (32 bit) of "salt|YYYY-MM-DD":
word = words[hash % count], number = (hash >> 8) % 100.
"""
import datetime
import json
import pathlib
import sys

DATA = pathlib.Path(__file__).resolve().parent.parent / "client" / "src" / "data" / "arenaCode.json"


def fnv1a(text: str) -> int:
    h = 2166136261
    for byte in text.encode("utf-8"):
        h ^= byte
        h = (h * 16777619) & 0xFFFFFFFF
    return h


def code_of_day(day: str) -> str:
    data = json.loads(DATA.read_text(encoding="utf-8"))
    h = fnv1a(f"{data['salt']}|{day}")
    return f"{data['words'][h % len(data['words'])]}-{(h >> 8) % 100:02d}"


if __name__ == "__main__":
    day = sys.argv[1] if len(sys.argv) > 1 else datetime.date.today().isoformat()
    print(f"{day}  {code_of_day(day)}")
