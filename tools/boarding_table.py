"""M4-2 (D93): the boarding outcome table, like range_table.py and hit_table.py.

Runs the rules of client/src/sim/boarding.ts (and the surrender curve of sim/surrender.ts, with the "boarded" and
"trader" factors only) many times for every attacker / defender pair, at a full crew and with the defender at 50%
(after grape shot), and prints: capture %, mean rounds, mean men lost on each side.

    uv run --with numpy --with pillow tools/boarding_table.py [--runs 2000]
"""
import argparse
import json
import random
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / "client" / "src" / "data"
SHIPS = json.loads((ROOT / "ships.json").read_text())
DATA = json.loads((ROOT / "boarding.json").read_text())
B, S = DATA["boarding"], DATA["surrender"]
SKILL = 4  # a middling Battle skill


def power(crew, full, roll, defender):
    beaten = B["beatenFactor"] if full and crew / full < B["beatenShare"] else 1
    return crew * (1 + B["battleBonus"] * SKILL) * roll * (B["defenderBonus"] if defender else 1) * beaten


def strike_chance(crew, full, hull_sound, trader):
    c = crew / full if full else 0
    t = min(1, max(0, (S["crewHigh"] - c) / (S["crewHigh"] - S["crewLow"])))
    f = S["boardedFactor"] * (S["traderFactor"] if trader else 1) * (S["soundHullFactor"] if hull_sound else 1)
    return min(1, t ** S["exponent"] * f)


def fight(att, dfn, def_share, rng):
    pa, pd = SHIPS[att], SHIPS[dfn]
    ca, cd = pa["crew"], round(pd["crew"] * def_share)
    sa, sd = ca, cd
    for rnd in range(1, B["maxRounds"] + 1):
        roll = lambda: B["rollMin"] + (B["rollMax"] - B["rollMin"]) * rng.random()
        pwa, pwd = power(ca, pa["crew"], roll(), False), power(cd, pd["crew"], roll(), True)
        ca -= min(ca, round(B["lossPerPower"] * pwd))
        cd -= min(cd, round(B["lossPerPower"] * pwa))
        if cd <= 0 or rng.random() < strike_chance(cd, pd["crew"], False, pd.get("trader", False)):
            return True, rnd, sa - ca, sd - cd
        if ca < pa["crew"] * B["repelShare"] or sa - ca > sa * B["repelLossShare"] or ca <= 0:
            return False, rnd, sa - ca, sd - cd
    return False, B["maxRounds"], sa - ca, sd - cd


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--runs", type=int, default=2000)
    runs = ap.parse_args().runs
    rng = random.Random(5150)
    classes = list(SHIPS)
    for share in (1.0, 0.5):
        print(f"\nDefender crew {int(share * 100)}% (attacker full).  capture % / rounds / men lost attacker, defender")
        print("attacker \\ defender " + "".join(f"{c:>22}" for c in classes))
        for a in classes:
            row = f"{a:<20}"
            for d in classes:
                res = [fight(a, d, share, rng) for _ in range(runs)]
                win = sum(r[0] for r in res) / runs
                rounds = sum(r[1] for r in res) / runs
                la = sum(r[2] for r in res) / runs
                ld = sum(r[3] for r in res) / runs
                row += f"{win * 100:5.0f}% {rounds:3.1f}r {la:4.0f}/{ld:<4.0f}  "
            print(row)


if __name__ == "__main__":
    main()
