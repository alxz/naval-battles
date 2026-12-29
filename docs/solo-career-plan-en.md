# Captain's career (proposal, 23 Dec 2026)

Status: **proposal, waiting for decisions**; no code. Source: your ideas of 23 Dec, checked against the plan and the `UI-9` code. Russian copy: `solo-career-plan-ru.md`.

## 1. How it fits the plan
- This is the **Career** stage (D118, release R7), not a new idea. D110 put short sessions first and the career later. Your proposal moves the career forward: please confirm.
- Advice: a **separate CAREER mode** on the title screen. Today's Solo with Pirate / Navy / Renegade stays as the quick game.

## 2. Your ideas and what exists
| Your idea | In the code now | To do |
|---|---|---|
| Sloop, half a crew, random spot in the middle of the map | sloop start; spot by side | new start near a central port, no pirate within 800 m, or the fight begins in minute one |
| Money just enough for the crew | a hand costs 1 gold, half a sloop crew = 30 gold | a career price (say 5 a man), else money means nothing |
| Neither pirate nor navy | three sides only; friend or foe is one `team` field | **the main change**: each nation's and the Brethren's stance to the captain |
| Every port open for repair and crew | an enemy port gives no powder or hands, repairs at triple price | all ports friendly to a clean captain; to an enemy as now |
| Jobs in any port | quest board exists (mail, agent, scout, hunt, epics) | open to all; hunting a pirate sours the Brethren |
| Attack a nation = enemy until sunk or ship changed | WANTED holds for one port and expires | reputation per nation |
| Letter of marque from a governor | neither letters nor governors | port card, later |
| Attack pirates = "renegade", guard and bounty work | hunt exists; escort does not (SO-3, E2-5 planned) | hunt at once, escort with SO-3 |
| Unseen sinking stays unknown | bots know only what they see (`perception`); lifeboats exist | fits well, section 3 |
| Auction a prize: more gold, the nation knows | prize auction exists | auction = everybody knows |
| Charisma and skills | plan 4.8: XP, 3 skills (Navigation, Combat, Morale); no captain XP in code | 4 skills, section 4 |
| Second and third ship with captains | Squadrons stage; caravans and escorts already keep station | last |

## 3. Reputation and witnesses (one rule proposed)
Your points differ slightly: "attacked = enemy" and "unseen = not an enemy". One rule instead:

**A nation learns of an attack if a witness gets home.**
- Witness: the victim (if not sunk), a ship of that nation in sight, a port or village nearby, survivors in a boat.
- An auctioned prize: always a witness.
- Picking up or sinking the boat: a later choice; in the first version the boat simply arrives or not.

Stance: England, Spain, France, the Dutch and the Brethren, each **calm** or **enemy**. "Suspicion" can come later.

**Weak point of "a new ship is a clean name":** rob, take the prize, swap. Options:
1. as you wrote;
2. **(advised)** clean only if you swapped unseen;
3. the captain is remembered; a new ship only hides him until recognised at 300 m.

Sinking also clears enmity, so it must cost: half the gold and all cargo (plan 4.8).

**Words.** "Renegade" now means "against everybody". Yours means "betrayed the Brethren, no enemy of nations". In the career show the stances, and derive the title from them.

## 4. Charisma and skills
Points from jobs, prizes, victories, trade; levels 1-10, one skill point a level.

| Skill | Gives | Note |
|---|---|---|
| Haggling | cheaper hands, better cargo and prize prices | there are no wages yet; a later step |
| Surgeon | some lost men come back at sea after a fight | at most half the losses, out of combat only |
| Navigation | better upwind and turning; smaller night and storm penalties | hooks exist; stronger for big ships |
| Command | the right to a second, then third ship | high level |

The plan also had **Combat** (reload, accuracy, boarding). Advice: keep it, or fighting never grows.

## 5. Steps (each playable)
| Step | Content |
|---|---|
| CR-0 Free captain | CAREER mode, start, open ports, **saved profile** (today a game lives in the tab) and an export file |
| CR-1 Reputation | stances, witnesses, auction reveals, sinking and ship change |
| CR-2 Experience | charisma, 4-5 skills with small values |
| CR-3a Governor (done 27 Dec, `dev-log-cr-3a.md`) | letter and pardon for gold, the agent of the Dutch guild, the chief of the Brotherhood |
| CR-3b Hunt and escort (done 27 Dec, `dev-log-cr-3b.md`) | the governor pays for a named pirate, the guild for guarding a merchant |
| REP-1 Reputation (done 27 Dec, `dev-log-rep-1.md`) | a name with five sides, the price of a dropped job, the share of the Crown |
| CR-4 Squadron | second ship (CR-4a, done 28 Dec, `dev-log-cr-4a.md`), orders and port (CR-4b, done 28 Dec, `dev-log-cr-4b.md`), then a third (4c) |

Career is Solo only; LAN stays.

## 6. Questions
**Decided 24 Dec: yes to all five proposals** (own mode, after ST-1 and ST-2; witnesses; a new ship clears the name if nobody saw; the Combat skill stays; no wages for now). The questions as asked:

1. A separate career mode: yes? Before or after sea fights and boarding?
2. Does the witness rule suit you?
3. Ship change: option 1, 2 or 3?
4. Keep the Combat skill?
5. Crew wages? (Advice: not in the first version.)
