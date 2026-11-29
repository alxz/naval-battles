# Dev log: M3b 3e (29 Nov 2026) / Лог: M3b 3e

## EN

Your wishes of 29 Nov (logs naval-battle-log-1101, naval-arena-log-1130).

Log findings
- Frigates ran aground in clusters: the route kept 16 m from land but a frigate's hull reach is 43 m. Routes now keep `routeClearanceM(length, beam)` (hull reach rounded to 5 m, never below 16 m) from the shore, with one cached water grid per clearance value (`waterGridFor`). A +5 m margin was tried and reverted (noisier).
- Still open (not fixed here): caravel aground near the Leogane gulf (-190, 962), mode trade "no route"; fluyt "made no way" near Tortuga (282..342, -816). Both go to M3b step 4.
- Arena 60 min seed 5150: 0 warnings, 0 groundings.

Done per request
1. Vegetation: palm, cactus, baycedar, lignum vitae (dry zones via `dryness`, 1400 m cells), rocky peaks on high ground. `view/mapDetail.ts`.
2. Cliffs: boulder clusters on rocky shore pieces (`cliffAt`, 260 m cells), `MapTiles.cliffs`.
3. Ports: gardens, path web, square with well and palms, piers with posts and crates, fishing boats and a sailing ship, houses with walls, two-slope roofs, chimneys, church with tower. `scenes/PortTowns.ts`, helpers in `view/portTown.ts`.
4. Forts and towers: brick star fort (large ports), watch tower (large and medium). First version only.
5. Santo Domingo and San Juan: harbour water cut into the land (`tools/maps/caribbean.json` detail cut ellipses); houses now stand around the shore point.
6. Shore guns: parapet, carriage, wheels, barrel with bronze bands, 3 crew, balls, powder barrel.
7. Muzzle flashes: existed but were too short and too dim; now 0.28-0.3 s, additive, depth 4.
8. Gulls: 7 / 5 / 3 per large / medium / small port, integer-hash flight (`gullAt`).

Parked (D37): Hispaniola map and Wikipedia article not studied for layout; forts and gulls are a first version; town layout refinement.

## RU

Пожелания от 29 ноября (логи naval-battle-log-1101, naval-arena-log-1130).

Что в логах
- Фрегаты садились на мель кучами: маршрут держался 16 м от берега, а габарит корпуса фрегата 43 м. Теперь маршрут держит `routeClearanceM(length, beam)` (габарит, округлён до 5 м, не меньше 16 м); сетка воды кешируется по значению (`waterGridFor`). Запас +5 м пробовали и убрали (шумнее).
- Остаётся: каравелла на мели у залива Леоган (-190, 962), режим trade "no route"; флейт "made no way" у Тортуги (282..342, -816). Оба пункта в M3b шаг 4.
- Арена 60 мин, seed 5150: 0 warnings, 0 посадок на мель.

По пожеланиям
1. Растительность: пальмы, кактусы, baycedar, lignum vitae (сухие зоны), скальные пики на высотах.
2. Обрывы: группы валунов на скалистых берегах.
3. Порты: сады, сеть дорожек, площадь с колодцем, пирсы, рыбацкие лодки и парусник, дома с крышами, церковь с колокольней.
4. Форты и башни: кирпичный звёздный форт (крупные порты), сторожевая башня. Только первая версия.
5. Санто-Доминго и Сан-Хуан: акватория порта врезана вглубь острова; дома стоят вокруг точки берега.
6. Береговые орудия: бруствер, лафет, колёса, ствол с бронзовыми поясами, 3 человека расчёта, ядра, бочонок пороха.
7. Вспышки: были, но слишком короткие и тусклые; теперь 0.28-0.3 с, аддитивные, поверх дыма.
8. Чайки: 7 / 5 / 3 в крупном / среднем / малом порту.

Отложено (D37): карта Эспаньолы и статья Википедии не изучены; форты и чайки это первая версия; доработка планировки городов.
