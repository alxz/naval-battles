# CR-3a: the governor

27 December 2026, decision D181. Plan: `solo-career-plan-en.md`, section 5. Hunting and escort: the next step, CR-3b. Career only.

## Why
A side was either calm or an enemy, and only another ship or death ended it. Now you can **make peace** or **take a side**.

## Who receives you
| Port | Who | What he can do |
|---|---|---|
| England, Spain, France | the governor | a letter of marque; peace with his nation; for a share, peace with another nation |
| the same | the agent of the Dutch guild | peace with the Dutch; for a share, peace with the Brotherhood |
| a pirate haven | the chief of the Brotherhood | peace with the Brotherhood |

The door GOVERNOR (THE CHIEF in a haven) is in the port window, the ninth square on a touch screen. The sign `*` or `!`: somebody here can make peace for you.

## The Dutch
In history the Dutch Republic gave out many letters of marque. In the game the Dutch only trade: no ports, no warships, so no letters. Peace with them is paid damage, and the gold goes to the guild.

## The letter of marque
- 250 gold, from a nation against one of her enemies. **One at a time**; it can be given back.
- For every ship of that enemy you sink or take the Crown pays 6% of the worth of her class: sloop 120, brigantine 210, caravel 180, fluyt 240, frigate 480. An empty Crown pays nothing.
- The ports of your patron ask you half, as their own.
- It does **not** hide you: witnesses (CR-1) tell as before.
- Strike your patron, and when he hears of it the letter is gone.
- A ship you let go brings nothing (else she could be taken for ever).

## Peace for gold
200 gold, 100 more each next time with the same side. A go-between costs half as much again, and the port keeps the difference. The governor of the angry nation receives you too, but you must reach his port under his guns. No peace with a nation while you hold a letter against her.

## New concept: a portrait made of numbers
The five portraits are painted by code. The head is not drawn with lines but **modelled**: a ball with bumps and hollows (brows, nose, bags, cheeks). Then a lamp stands at the upper left and every point is asked how far it is turned to the light; that picks one of eight skin tones. So five faces are five lists of numbers. The wigs are curls from one function. Files: `view/portraitBrush.ts` (tools), `view/governorPicture.ts` (the men).

The clothes follow portraits of about 1680; the men are invented.

## Small decisions
1. Names and lines are in `data/governors.json`, prices in `data/career.json`, `governor`.
2. One governor for a nation, not for a port.
3. With a letter you are called PRIVATEER.
4. The letter belongs to the man: another or a lost ship does not take it.
5. The gold for letters and peace goes to the Crown of that side.

## Arenas
Two of 90 minutes (seeds 5150 and 777): warnings 0. The bots are not touched by this step.
