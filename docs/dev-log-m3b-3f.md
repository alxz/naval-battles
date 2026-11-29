# Dev log: M3b 3f (29 Nov 2026, afternoon) / Лог: M3b 3f

## EN

Your test of 3e (battle log 1221, arena log 1238).

Log findings
- 0 warnings. In the arena 36 caravel groundings, 15 of them in one spot south of Leogane (-190, 960), mode trade or flee, "no route". Cause: `avoidHarbour` (a bot that is not going to a port must not sail into a harbour) tried the turns +45, -45, ... in that order and took the first that did not enter the harbour, never looking at the shore. South of Leogane +45 pointed at the coast, `avoidLand` pushed back, and the bot swung at the shore until it hit it. Now `avoidHarbour(ship, islands, heading, params)` skips a turn that leaves land ahead within 100 m when another turn is free (test in `botStep6d.test.ts`).
- Same seed (676565024), 60 min, before / after: caravel groundings 36 / 4, the Leogane spot 15 / 0, warnings 0 / 0. Seeds 5150 and 777: 0 warnings.
- Left: frigates aground near the storm band in fights (Cuba west, 43 min, 7x), a frigate at the Santiago pier (2x). Both short; they go to M3b step 4 with the long arena run.

Your wishes, done
1. **Buildings** (houses, church, town hall, watch tower, fort) are drawn in a three-quarter side view: the front wall with a door and windows, the roof above it (hip roof, or a gable when the house is deep), some houses with two storeys, chimneys, a bell tower with a spire and a cross, a town hall with an arcade and a cupola (the biggest house by the square, large and medium towns). Back to front by the base line. `scenes/PortTowns.ts`, helpers `storeysOf`, `wallHeightM`, `hallIndex` in `view/portTown.ts` (tests).
2. **Trees** on the islands are drawn from the side too (trunk, crown, shadow): palms with drooping fronds and coconuts, cactus with two arms, bay cedar low and grey-green, lignum vitae dark with blue flowers, bushes. The tile ring below a tile was widened so crowns are not cut at tile seams. `scenes/MapTiles.ts`.
3. **Forts:** the star is gone. Large ports (Port Royal, Santo Domingo, San Juan) have a walled fort 52 m wide with a bastion on each corner, a yard, two barracks, a gate and a flagstaff in the owner's colours; it stands on the port's gun so that gun is on its sea wall; houses keep clear of it. The site comes from `tools/build_map.py` (`make_fort`, `town.fort`). Port Royal's stands on the Palisadoes spit.
4. **Shore guns** now sit inside an earth bank (turf and fascines) with a stone wall in it, open to the front. Guns on a fort wall have no bank.
5. **Santo Domingo and San Juan:** the guns stand round the safe-water circle (about 240 m from the anchorage; `gunRingM` in `tools/maps/caribbean.json`). Other ports unchanged. (Gun positions of these two ports changed.)
6. **No cliff boulders** within 450 m of a port or a village (`nearTown`, `TOWN_CLEAR_M`).
7. **Villages:** 12 small fishing villages on the islands and big coasts (8 thatched huts, palms, a pier, a boat; no flag, no guns, 2 gulls), listed in `caribbean.json` `villages`; drawn by the same code as the towns (`town.village`).
8. Gulls and muzzle flashes: kept (you liked them).

Not done / parked (D37)
- **Rivers:** the islands have almost none (the mock-up has none). A first version needs river lines in the mask or a river tool; world-ideas.
- **A stronger side view of the whole game** (ships, the camera tilt) is a different change: ships are 32-direction top-down sprites (D33). What was done is the buildings and trees only. If you want the sea itself tilted, that is an idea for after M3b.
- **Lifeboats after a sinking** (your idea): written below for world-ideas. It belongs with D64 (survivors join the winner, M4) and boarding; not started.

Idea for world-ideas (proposed number D84, for you to confirm), EN
> **Lifeboats.** After a sinking, with some probability 1-3 small boats stay and row away from the wreck. The winner (a bot or you) can catch one by running its sprite over the boat's sprite: prize points, and the men are taken prisoner. A boat not taken stays 1-5 minutes and then goes. Another ship passing by (a witness) may catch it and choose: **rescue** the crew (prize, morale / standing) or **plunder** it (prize, pirate fame, or pursuit in port for piracy). First version in M4 together with D64: one boat, no choice, 2 minutes.

## RU

Ваш тест 3e (battle log 1221, arena log 1238).

Что в логах
- 0 warnings. В арене 36 посадок каравелл, 15 из них в одном месте южнее Леогана (-190, 960), режимы trade и flee, "no route". Причина: `avoidHarbour` (бот, идущий не в порт, не должен входить в гавань) пробовал повороты +45, -45, ... и брал первый, не входящий в гавань, не глядя на берег. Южнее Леогана +45 смотрел на берег, `avoidLand` отталкивал обратно, и бот качался у берега, пока не сел. Теперь `avoidHarbour(ship, islands, heading, params)` пропускает поворот, после которого берег ближе 100 м, если есть другой свободный (тест в `botStep6d.test.ts`).
- Тот же seed (676565024), 60 мин, до / после: посадок каравелл 36 / 4, место у Леогана 15 / 0, warnings 0 / 0. Seeds 5150 и 777: 0 warnings.
- Остаётся: фрегаты на мели у штормовой полосы в боях (запад Кубы, 43 мин, 7 раз), фрегат у пирса Сантьяго (2 раза). Оба коротко; уходят в M3b шаг 4 с длинным прогоном арены.

Ваши пожелания, сделано
1. **Здания** (дома, церковь, ратуша, сторожевая башня, форт) рисуются в виде сбоку 3/4: передняя стена с дверью и окнами, крыша над ней (вальмовая или фронтон у глубоких домов), часть домов в два этажа, трубы, колокольня со шпилем и крестом, ратуша с аркадой и куполом (самый большой дом у площади, в больших и средних городах). Порядок от дальних к ближним по линии основания.
2. **Деревья** на островах тоже сбоку (ствол, крона, тень): пальмы с поникшими листьями и кокосами, кактус с двумя ветвями, baycedar низкий серо-зелёный, lignum vitae тёмный с синими цветами, кусты. Кольцо вокруг тайла расширено, чтобы кроны не обрезались на швах.
3. **Форты:** звезды больше нет. В больших портах (Port Royal, Santo Domingo, San Juan) стоит форт 52 м с бастионом на каждом углу, двором, двумя казармами, воротами и флагштоком цвета владельца; он стоит на орудии порта, так что орудие на его морской стене; дома держатся в стороне. Место выбирает `tools/build_map.py` (`make_fort`). Форт Port Royal стоит на косе Палисадос.
4. **Береговые орудия** теперь внутри земляной насыпи (дёрн и фашины) с каменной стеной, открытой вперёд. Орудия на стене форта без насыпи.
5. **Santo Domingo и San Juan:** орудия по кругу безопасной воды (около 240 м от якорной стоянки; `gunRingM` в `caribbean.json`). Другие порты не менялись. (Позиции орудий этих двух портов изменились.)
6. **Валунов-обрывов нет** в 450 м от порта и деревни.
7. **Деревни:** 12 небольших рыбацких деревень на островах и больших берегах (8 хижин под соломой, пальмы, пирс, лодка; без флага и орудий, 2 чайки).
8. Чайки и вспышки оставлены (вам понравились).

Не сделано / отложено (D37)
- **Реки:** на островах их почти нет (в макете их нет). Нужна река в маске или инструмент; в world-ideas.
- **Сильный вид сбоку для всей игры** (корабли, наклон камеры) это другое изменение: корабли это спрайты сверху на 32 направления (D33). Сделаны только здания и деревья. Если хотите наклонить само море, это идея после M3b.
- **Шлюпки после потопления** (ваша идея): текст выше для world-ideas. Связана с D64 (выжившие присоединяются к победителю, M4) и абордажем; не начата.

Идея для world-ideas (предлагаемый номер D84, подтвердите), RU
> **Шлюпки.** После потопления с некоторой вероятностью остаются 1-3 малые шлюпки и гребут прочь от места крушения. Победитель (бот или вы) может догнать лодку, наехав спрайтом корабля на спрайт шлюпки: призовые очки и пленные. Нетронутая шлюпка плавает 1-5 минут и исчезает. Другой корабль рядом (свидетель) может догнать её и выбрать: **спасти** экипаж (приз, мораль / статус) или **взять добычу** (приз, слава пирата или преследование в порту за пиратство). Первая версия в M4 вместе с D64: одна шлюпка, без выбора, 2 минуты.
