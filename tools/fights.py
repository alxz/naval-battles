"""LOG-1: counts the fights in the logs of the game (storms of villages and boardings).

Every log (SAVE LOG, the arena, a LAN browser) ends with the reports of its fights. After each report in words there is
one line `FIGHT-JSON {...}`. This tool reads those lines and answers the questions we ask about people and bots:
who wins, is a shout to be believed, how good is a guess of the garrison, which reason of a choice brings luck.

    python3 tools/fights.py logs/naval-battle-log-2026-12-25-1810.txt
    python3 tools/fights.py logs                 (all *.txt of a folder)
    python3 tools/fights.py logs --text out.txt  (also: only the reports in words, in a file of their own)

Only the standard library.
"""

import argparse
import json
from collections import defaultdict
from pathlib import Path

MARK = "FIGHT-JSON "
WON = {"won", "terms", "yielded"}
BEATS = {"rush": "volley", "volley": "hold", "hold": "rush"}


def read(path: Path) -> tuple[list[dict], list[str]]:
    """The fights of one log, and their reports in words."""
    fights, words, block = [], [], None
    for line in path.read_text(encoding="utf-8", errors="replace").splitlines():
        if line.startswith(MARK):
            try:
                fights.append(json.loads(line[len(MARK):]))
            except json.JSONDecodeError:
                print(f"  {path.name}: a broken report is skipped")
            if block:
                words.append("\n".join(block))
            block = None
        elif line.startswith("FIGHT ") and "  " in line:
            block = [line]
        elif block is not None:
            block.append(line)
    return fights, words


def percent(part: int, whole: int) -> str:
    return f"{100 * part / whole:3.0f}%" if whole else "  - "


def table(title: str, rows: dict[str, list[int]], what: str) -> None:
    """rows: name -> [good, all]"""
    if not rows:
        return
    print(f"\n{title}")
    for name, (good, count) in sorted(rows.items(), key=lambda r: -r[1][1]):
        print(f"  {name:<44} {count:5}   {what} {percent(good, count)}")


def main() -> None:
    args = argparse.ArgumentParser(description="Counts the fights in the logs of the game")
    args.add_argument("paths", nargs="+", type=Path, help="log files or folders with them")
    args.add_argument("--text", type=Path, help="write the reports in words to this file")
    opt = args.parse_args()
    files = [f for p in opt.paths for f in (sorted(p.glob("*.txt")) if p.is_dir() else [p])]
    fights, words = [], []
    for f in files:
        found, said = read(f)
        fights += found
        words += [f"[{f.name}] {w}" for w in said]
    print(f"{len(files)} logs, {len(fights)} fights")
    if opt.text:
        opt.text.write_text("\n\n".join(words) + "\n", encoding="utf-8")
        print(f"written {opt.text}")

    wins = defaultdict(lambda: [0, 0])
    plans = defaultdict(lambda: [0, 0])
    truth = defaultdict(lambda: [0, 0])
    styles = defaultdict(lambda: [0, 0])
    natures = defaultdict(lambda: [0, 0])
    foreseen = defaultdict(lambda: [0, 0])
    guesses, declined = [], 0
    for r in fights:
        village = r.get("village")
        if r["end"] == "declined":
            declined += 1
            continue
        won = r["end"] in WON
        kind = f"village, {village['kind']}" if village else "boarding"
        add = wins[f"{kind}: led by {r['attBy']}"]
        add[0] += won
        add[1] += 1
        if village:
            if r["defMen"]:
                guesses.append(abs(village["guess"] - r["defMen"]) / r["defMen"])
            if village.get("nature"):
                add = natures[f"{r['attBy']}: {village['nature']}"]
                add[0] += won
                add[1] += 1
                low = min(80, int(village.get("score", 0) * 5) * 20)
                add = foreseen[f"it saw a chance of {low}-{low + 20}%"]
                add[0] += won
                add[1] += 1
            if village.get("why"):
                add = plans[f"{r['attBy']}: {village['why']}"]
                add[0] += won
                add[1] += 1
        for rnd in r["rounds"]:
            for side, foe in (("a", "d"), ("d", "a")):
                me, he = rnd[side], rnd[foe]
                if "cry" in me:
                    add = truth[f"{kind}: {'attacker' if side == 'a' else 'defender'} ({me['by']})"]
                    add[0] += me["cry"] == me["style"]
                    add[1] += 1
                add = styles[f"{me['by']}: {me.get('why', 'his own choice')}"]
                add[0] += BEATS[me["style"]] == he["style"]
                add[1] += 1

    table("Who wins the attack", wins, "won")
    table("The plan of the attack and its luck", plans, "won")
    table("The nature of the attacker (AI-1)", natures, "won")
    table("Is the brain honest with itself? (AI-1)", foreseen, "won")
    table("The shout tells the truth", truth, "true")
    table("The reason of a style: it beat the other style (a blind guess: 33%)", styles, "better")
    if guesses:
        print(f"\nThe guess of a garrison is wrong by {100 * sum(guesses) / len(guesses):.0f}% on average ({len(guesses)} storms)")
    if declined:
        print(f"Bots who landed and went away without a fight: {declined}")


if __name__ == "__main__":
    main()
