# ECO-1c: a village pays its guard

1 Jan 2027, decision D213. Plan: `upkeep-plan-ru.md`. A career by the captain's rules only. Ends ECO-1.

- `sim/garrison.ts`, `data/garrison.json`: at every dawn each village the captain holds pays from its own chest 1 gold a soldier and 5 a mounted gun. The first dawn is free.
- When he calls for the gold, one day's pay stays (`chestToTake`).
- Short of gold: pays what there is, nobody joins; from the second day in a row 10% leave, never below 6.
- State: `Village.pay`. Event: `guardPay`. Called by `stepUpkeep` after the crew's bill. Forgotten for a lost village and for a cabin boy.
- Screen: a fourth line in the village window (in a day, the guard), the hint shows what may be taken, bad news as a toast, good news in the log.
- With these numbers a village always earns more (90 to 156 a day) than a full guard costs (75), so a lack of pay hardly happens. Stricter: `soldier` 1.5 or 2.
- Also: "THE ELDER CHOOSES" translated after ARMS; the road signs are hidden on a very low picture.
- Plans written: `sea-fight-plan-en.md`, `silver-fleet-plan-en.md`.
