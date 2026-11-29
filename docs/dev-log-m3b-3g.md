# Dev log: M3b 3g (29 Nov 2026, 13:40) / Лог: M3b 3g

## EN

Your test of 3f (arena logs 1317, 1324, 0 warnings).

Log findings
- A frigate (#4) aground 11 times in a minute at (-2932, -267), Cuba north coast, 745 m from Santiago, mode chase "on a route", land 40 m (frigate hull reach 43 m). A chase leaves the planned route and the shore turn comes too late for a big hull. Not changed here (a bot rule, not a picture); goes to M3b step 4 with the long arena run. Fluyts 13 groundings in 85 min (short).
- Same arena result as 3f for seed 5150 (28 collisions, 0 warnings): this step changes pictures and the map data only, not gun positions.

Your points, done
1. **Guns over houses / bastions on houses:** the houses are now placed after the guns and the tower: none within 17 m (+ half its size) of a gun, none within 10 m of the tower, none inside the fort. A building is seen from the side, so its roof, tower and spire cover the ground behind (north) of it; the free box of a house reaches 9 m up, of a church 26 m (`tools/build_map.py`, `make_town`). Tests in `portTown.test.ts`.
2. **Guns drawn over houses:** guns, boats and the tower are now drawn in the same back-to-front order as the houses (by the line where they touch the ground).
3. **Houses too flat:** every house now has its east wall (a slanted side, darker), a hip roof with a shaded east slope and a lit west edge, a foot to the wall, and a larger soft shadow on the ground; the church nave and tower have an east wall too.
4. **One projection:** shore guns, the watch tower, piers, boats and ships are drawn in the same side view. A gun: an earth bank with turf and fascines, a stone parapet in front with a gap for the barrel, the barrel to the left, to the right or toward you as the sea lies, wheels, 3 men, balls, a powder barrel. In a fort the gun stands on the wall top.
5. **Churches and big buildings:** see 1 (26 m of free ground behind a church).
6. **The upside-down boat:** the boats were drawn from above and turned by the angle of the pier, so on a diagonal pier they lay on their side or upside down. Now boats and ships are always upright, bow to the left or the right (by a hash), with a ripple and a shadow on the water; piers have a deck, a front face and piles.
7. **Port Royal:** the town and the fort on the Palisadoes spit are where history puts them. Port Royal stood on the tip of that sand spit, at the mouth of Kingston harbour: the town faced the harbour on its north side, where the ships lay, and Fort Charles (and the other forts) stood on the spit's seaward points to guard the entrance. Nothing was inside the harbour itself; Kingston across the harbour was founded only after the earthquake of 1692. In the game the anchorage is in the harbour, the town and fort on the spit. Kept.
8. Mobile view: fine (your check). The watch tower now stands 16 m inland of its gun, not on it (`town.tower` in `mapPicture.json`).

Checks: Vitest 646, tsc, build, build:test, arena 60 min seed 5150 (0 warnings), Playwright computer and iPhone 13 landscape (no page errors).

## RU

Ваш тест 3f (arena logs 1317, 1324, 0 warnings).

Что в логах
- Фрегат (#4) 11 раз за минуту на мели в (-2932, -267), северный берег Кубы, 745 м от Сантьяго, режим chase "on a route", берег 40 м (габарит фрегата 43 м). Погоня уходит с маршрута, а поворот от берега запаздывает для большого корпуса. Здесь не менял (правило бота, не картинка); в M3b шаг 4 с длинным прогоном арены. Флейты: 13 посадок за 85 мин (короткие).
- Результат арены на seed 5150 как в 3f (28 столкновений, 0 warnings): шаг меняет картинки и данные карты, не позиции орудий.

Ваши пункты, сделано
1. **Орудия над домами / бастионы на домах:** дома теперь ставятся после орудий и башни: ни одного ближе 17 м (+ полразмера) к орудию, ближе 10 м к башне, внутри форта. Здание видно сбоку, его крыша, башня и шпиль закрывают землю позади (севернее): свободный участок дома тянется на 9 м вверх, церкви на 26 м (`make_town`). Тесты в `portTown.test.ts`.
2. **Орудия поверх домов:** орудия, лодки и башня теперь рисуются в том же порядке от дальних к ближним, что и дома (по линии касания земли).
3. **Дома плоские:** у каждого дома теперь восточная стена (скошенная, темнее), вальмовая крыша с затенённым восточным скатом и светлым западным краем, цоколь и мягкая тень на земле побольше; у нефа и колокольни церкви тоже восточная стена.
4. **Одна проекция:** береговые орудия, башня, пирсы, лодки и корабли рисуются тем же видом сбоку. Орудие: земляная насыпь с дёрном и фашинами, каменный парапет спереди с проёмом для ствола, ствол влево, вправо или на зрителя по положению моря, колёса, 3 человека, ядра, бочонок пороха. В форте орудие стоит на верху стены.
5. **Церкви и крупные здания:** см. п. 1 (26 м свободной земли позади церкви).
6. **Перевёрнутая лодка:** лодки рисовались сверху и поворачивались по углу пирса, поэтому на диагональном пирсе лежали на боку или вверх дном. Теперь лодки и корабли всегда прямо, нос влево или вправо (по хешу), с рябью и тенью на воде; у пирсов настил, передняя стенка и сваи.
7. **Port Royal:** город и форт на косе Палисадос стоят там, где их ставит история. Port Royal стоял на конце этой песчаной косы у входа в гавань Кингстона: город смотрел на гавань с севера, где стояли корабли, а Fort Charles и другие форты стояли на морских оконечностях косы и охраняли вход. Внутри самой гавани ничего не было; Кингстон на другом берегу основали лишь после землетрясения 1692 года. В игре якорная стоянка в гавани, город и форт на косе. Оставлено.
8. Мобильный вид: нормально (ваша проверка). Сторожевая башня стоит в 16 м вглубь от своего орудия, а не на нём (`town.tower` в `mapPicture.json`).

Проверки: Vitest 646, tsc, build, build:test, арена 60 мин seed 5150 (0 warnings), Playwright компьютер и iPhone 13 landscape (без ошибок страницы).
