# AG-1: the boats pull you off (24 Dec 2026, D145)

## Why
Your log of 24 Dec: 113 s aground at Jamaica and 145 s at Ile-a-Vache. A bot gets help after 45 s (E1-4); you had none.

## How it works
| When | What you see |
|---|---|
| 15 s aground | a button under the ship: G BOATS: PULL HER OFF (phone: BOATS: PULL HER OFF) |
| You press it | THE BOATS PULL HER OFF: 10 S ... 1 S |
| Then | the ship lies in open water, at least 60 m from land, sails in, the old route dropped |

The price is time. You may still steer and work free yourself: 2 s afloat ends the story. No button while your men are ashore (a village landing, a dig) or in a boarding. A grapple that would hold comes before the boats on the G button.

## A new idea: an offer and a command
The screen never moves the ship. `sim/towFree.ts` counts the steps aground (`groundedSteps`); `view/boardingUi.ts` (`agroundHint`) only asks "is it offered?" and shows the button; the press sends the command `callBoats`, and the rules check it again. So the same button works on a LAN: the host is the judge.

## Numbers to tune
`data/damage.json`, `aground`: `offerSeconds` 15, `towSeconds` 10, `clearSeconds` 2.

## Checked
1903 tests (new in `sim/towFreeCaptain.test.ts`), `tsc`, all builds. Arenas 5150 and 777, 90 minutes: warnings 0; the 777 log is line for line the same as on the old code (only the damage fingerprint differs), so bots are not touched. Chrome 1280x720 (key G) and 844x390 (tap): aground, offer, count, pulled off.

## Not checked
Real devices. The button on a LAN with two pages.
