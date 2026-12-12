# Dev log MP 13b (12 Dec 2026): the autopilot stays on near an enemy (F13)

**Version `MP 13b`.** The developer's request of 11 Dec.

- Before: an enemy warship within 700 m switched the autopilot off (`HELM TO YOU`), the ship dropped the route.
- Now: the route stays. While an enemy warship (not a trader, friend, struck ship or prize) is within `enemyM` and seen, the helmsman sets `sails x enemySailsFactor` (`data/autopilot.json`, 0.75 = 25% slower), and goes back to full sail when the enemy is gone. Sails set by hand are left alone (`handSails`). One note `ENEMY IN SIGHT` when the enemy first comes near (also in the battle log). The helm is still given back for "no way" and "aground 3 times".
- Code: `sim/helm.ts` `helmStep` (no abort for an enemy), `sim/autopilot.ts` (sail level after the helm step), `HelmParams.enemySailsFactor`, words in `view/boardingUi.ts` and `view/arenaLog.ts`.
- Tests: `sim/helm.test.ts` (route kept, one note, sails 0.75).
- Closes fix list F13.
