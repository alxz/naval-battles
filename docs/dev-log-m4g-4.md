# M4g-4: your test of M4g-3 (9 Dec 2026, `M4g 4`)

## Time speed after a boarding (rule, not a bug)
x2 / x4 falls back to x1 only when a ship that is **not on your side** is within 450 m (`soloSlowRangeM`) or you are sunk. A prize that flies your flag is on your side (M4e-5b), so it does not hold the time back. Rule now in `project-summary.md`.

## Boarding defence
Measured with a Monte Carlo of `resolveWave` (attacker captures %, plans: naive / role split / split + items / items + counter-style / all on cutters):
- Numbers decide (Lanchester-like): about 2:1 against you stays lost by design.
- Near parity the plan matters: cutting ropes with the counter-style and items is the strongest defence; role-splitting without items is worse than everything on line 1.
- Items were too weak, so retuned in `data/boarding.json`: nets `netsFactor` 0.85 -> 0.72 (attacker power), armour `armourLoss` 0.75 -> 0.7 (own losses), grenades `grenadeFactor` 1.2 -> 1.25. Tips read the numbers from the data (+25%, 30%); `boardingTips.test.ts` follows.
- Bots use the same items, so the arena balance is the same (captures per 90 min: 59 and 59).

## Interface
- **Computer:** the open MESSAGES list folds after 12 s without a touch, scroll, new message or pointer over it (`FADE_SECONDS` in `view/messageLog.ts`); GOALS is a flag icon right of MESSAGES (it moves right when the list is open; yellow while the goal news flashes); its opened block folds after 12 s too.
- **Phone:** pause window, fourth button `TEXT: BIG / STD`, kept in the browser (`naval.uiSize`). BIG = as before. STD = pixel scale one lower (x5 -> x4, x3 -> x2, never below x2), so every text, the boarding screen too, is smaller.

## Decisions taken without asking (minor)
- 12 s (you said 10-15). The big MESSAGES window never fades. Phone lists are not changed.
- The space under the minimap, reserved for the old goals strip, stays empty for now.
- The text size is only on phones (an iPad is a "computer" here: logical height 400).

## Checked
Tests 1069, build, build:test, arena seeds 5150 and 777 (warnings 0), screenshots: PC 1280 x 720 (list open, folded, goals open, folded), phone 844 x 390 BIG and STD.

## Owed / next
- Your device check of TEXT: STD on the iPhone.
- Next: more goals (D99), Squadrons.
