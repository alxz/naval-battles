# Idea D99: more varied Solo goals (parked, D37)

Today: `sinkPirate`, `sinkShips`. Proposed small first versions, one at a time, after M4d / with M4c sides:
1. **Capture a ship** (board and take a prize of a given class).
2. **Earn gold** (reach a purse of N, or plunder N from traders).
3. **Reach a port** (arrive at a named port, optionally with cargo or unseen).
4. **Hunt a renegade** (one named black-sail ship somewhere in an area; the chart shows a rough zone).
5. **Escort / deliver** (a friendly trader must reach a port; needs bot escort behaviour).
6. **Survive N minutes** while hunted (outlaw raid).
7. **Blockade** a port for N minutes.
Goals are data in JSON, checked as a pure function over the world in `view/goal.ts`/`sim`; 1–3 first.
