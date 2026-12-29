# Cane, Salt & Gunpowder — Guide du jeu

**Version du jeu : ST-3 · UI-11 · document du 27 décembre 2026 · jeu d'AZap · lexdev101 [at] gmail.com**

Ce document vivant est destiné aux testeurs. Il explique ce que contient le jeu et comment y jouer, pour que vous puissiez vérifier chaque fonction. Si vous trouvez dans le jeu quelque chose qui n'est pas décrit ici, ou si le texte diffère du jeu, signalez-le : c'est aussi un résultat de test. Les noms entre parenthèses après les titres (par exemple HC-5) sont des étapes de développement ; ils figurent dans le numéro de version en bas de l'écran, donc **indiquez toujours le numéro de version dans votre rapport.**

> Les Caraïbes, 1650–1720. Vue de dessus, pixel art. Vous êtes le capitaine d'un petit voilier. Autour de vous naviguent des bots : navires de guerre des puissances, marchands, pirates. Gagnez de l'or, coulez et prenez des navires, prenez des villages, faites grandir votre capitaine et ne perdez pas votre navire.

**Nouveautés depuis la dernière version (25 décembre).**

- **Manœuvres du timonier (ST-3).** Six ordres « restez près de l'ennemi » : 80 M, 140 M, 250 M, STERN, RUN, STOP ; touches 5–9 et 0, bouton HELM sur téléphone (section 3.4a).
- **Taille des lettres (UI-11) :** un seul réglage SMALL / NORMAL / LARGE pour tout le jeu (section 2).
- **Les villages ont changé (VB-2b…2f).** Chaque route a son terrain (forêt, buissons, falaises, lac), nuit avec torches, incendie du champ, canons du navire et canon de campagne, renforts et siège, espions, mannequins de paille, révolte et informateur à la taverne (section 9). Il y a maintenant 27 villages.
- **Téléphone (MOB-1…5).** Modes « navigation » et « combat », menu à huit carrés, **joystick de tir**, bouton HELM, invitation des amis via Internet (sections 3.5, 11, 12).
- **Carrière et interface.** Fenêtre du capitaine et étoile dans la colonne du drapeau, fenêtre du port avec onglet CAPTAIN ; les points de compétence ne se dépensent que dans un port de commerce ou un village de votre camp (section 10).
- **Détails.** Arcs de disponibilité des canons et ovales de portée (GH-1), le navigateur regarde 14 secondes devant lui et contourne les autres navires (NAV-1), rapports de combat dans le journal (LOG-1), trois nouveaux villages au nord d'Hispaniola.

**À propos des images.** Toutes les captures de cette version ont été refaites dans la version ST-3. Les images des « trouvailles », « trésors » et « légendes » (section 6) sont retirées pour l'instant et reviendront après de nouvelles captures. Les schémas (dessins gris et colorés légendés `Schéma`) sont dessinés par un programme et montrent des règles, pas l'écran du jeu. Le texte du jeu lui-même est encore en anglais : les captures montrent donc des mots anglais.

---

## Sommaire

1. Le jeu en bref
2. Modes de jeu et démarrage
3. Navire, vent, combat
4. Abordage
5. Un navire capturé : prise, rançon, enchères
6. La mer vivante : trouvailles, nuit, météo, trésors, légendes
7. Ports, taverne, chantier naval, argent
8. Missions : objectifs, tableau, missions spéciales, rumeurs
9. Villages : la bataille du village et votre propre village
10. Carrière : le capitaine libre
11. LAN et amis via Internet
12. Touches et commandes tactiles
13. Aspect et interface
14. Ce que nous vous demandons de tester
15. Limites connues
16. Historique du document

---

## 1. Le jeu en bref

- **Genre :** un « bac à sable » contre des bots, plus du jeu en réseau pour 2 à 4 capitaines.
- **Lieu et époque :** les Caraïbes, 1650–1720. Dix ports, quatre puissances (Espagne, France, Angleterre et Hollande, qui ne fait que commercer), deux repaires de pirates, **27 villages**.
- **Navires :** sloop, brigantin, caravelle, flûte, frégate. La mer vit : 24 à 28 navires naviguent, commercent, se battent et changent.
- **Vous commencez** avec un sloop. Ensuite, jouez comme vous voulez : pirate, officier de marine, renégat, capitaine libre.
- **Sauvegardes :** en Solo, le jeu garde la dernière partie sur l'appareil et propose CONTINUE ; la Carrière se sauvegarde seule.
- **Tout est dessiné par code.** Navires, îles, sons et personnages sont faits par des programmes, d'où des images simples et « pixélisées » par choix.

![](art/guide/sea-day.png)

*Fig. 1. La vue habituelle du jeu sur ordinateur (1280×720). En haut : une rangée d'icônes (son, carte, longue-vue, lanternes, fiche du navire, horloge) ; dessous à gauche, le drapeau des objectifs et la gazette. En bas à gauche : compas avec le vent, vitesse et voiles ; au-dessus, six boutons HELM (section 3.4a) car un ennemi est proche. En bas au centre : canons et munitions ; en bas à droite : minicarte et cadran de l'heure. En haut à droite : une petite fiche de cible avec `FRIGATE?` : un navire vu de loin.*

---

## 2. Modes de jeu et démarrage

![](art/guide/title-pc.png)

*Fig. 2. L'écran-titre. En bas : boutons CAREER, SOLO, LAN, ARENA, HOW. À l'horizon, un navire noir et un fantôme au néon ; sur les parchemins, à gauche un avis de recherche de pirate, à droite une patente de la marine. En bas à droite : numéro de version (`V ST-3`). S'il y a un combat inachevé, une plaque verte CONTINUE YOUR BATTLE apparaît en haut (touches C ou Entrée).*

![](art/guide-fr/d-modes.png)

*Schéma 1. Les quatre modes.*

**Solo.** Appuyez sur SOLO (ou la touche S) et choisissez un camp : **PIRATE**, **NAVY** (la marine d'une puissance, tirée au sort à chaque combat), **RENEGADE** (hors-la-loi, ennemi de tous) ou **RANDOM**. Touches : 1–4, premières lettres ou X (RANDOM). Votre camp décide des amis, des ennemis et du but du voyage. En Solo on peut mettre en pause et accélérer le temps (x2, x4 ; près d'un ennemi, il reste x1).

![](art/guide/sides-popup.png)

*Fig. 3. La fenêtre de choix du camp après SOLO : PIRATE, NAVY, RENEGADE, RANDOM et BACK, chaque bouton avec une courte règle à côté.*

**CAREER** (CR-0, voir section 10). Un capitaine libre, pavillon neutre, ses propres règles de réputation.

**LAN.** Une personne lance l'hôte (`npm run serve` ou le programme portable CaneSalt), les autres ouvrent la page et appuient sur LAN. Les amis via Internet se connectent par un lien d'invitation. Détails en section 11.

**Arena.** Seulement des bots, vous regardez. ESPACE : navire suivant, B : vue du bot. Il faut le « code du jour », donné par le développeur.

**HOW.** Un bouton sur l'écran-titre et dans la pause : courte aide (comment jouer, règles du monde, touches). C'est le moyen le plus rapide de revoir les commandes.

**Version de test.** Le numéro de version est écrit en bas au centre du panneau des canons (en bas à droite sur téléphone). Les réglages (son, zoom, minicarte, anneaux, votre disposition préférée des hommes, etc.) sont mémorisés par le navigateur. Le rouage en haut à droite ouvre des réglages annexes (certains demandent le code du jour).

**Fenêtre de pause** (ÉCHAP) : temps de jeu, nombre de coups au but et tableau des navires rencontrés ; boutons **RESUME**, **SAVE LOG**, **END GAME** (en Solo) ou **SAVE + QUIT** (en Carrière), **LETTERS: SMALL / NORMAL / LARGE**, **FIRE: AIMED / SIDE**, **CLICK: CTRL / FIRE**. Aux jours de Noël, des guirlandes entourent la fenêtre. En Carrière, la fenêtre du capitaine s'ouvre avec la touche **J** ou l'étoile (section 10).

![](art/guide/pause.png)

*Fig. 4. La pause en Solo. À gauche : temps, coups au but et tableau « coque / voiles / équipage » pour votre navire et les navires rencontrés (les autres : « pas encore rencontrés ») ; à droite : six boutons. La guirlande autour de la fenêtre est festive (fin décembre).*

**Taille des lettres (UI-11).** Un seul réglage pour tout le jeu : **SMALL**, **NORMAL**, **LARGE**. On peut le changer avec : le bouton `LETTERS` dans la pause ; le bouton `a:A` dans le coin de tout écran de combat (village, abordage) ; l'icône `aAA` dans le coin des fenêtres de port, chantier, taverne et capitaine ; **CTRL + molette** ; deux doigts sur téléphone (sur l'écran d'abordage du téléphone, le bouton est dans le menu). Chaque appui passe à la taille suivante en boucle. Les écrans de combat sont dessinés par pas entiers d'échelle (à 1280×720 un combat est dessiné en 640×360, en LARGE en 427×240) ; s'il y a moins de place que 420×194, la grande taille ne s'active pas. Quand la place manque, les mots raccourcissent (`BEFORE THE STORM` devient `THE BEACH`, `CENTRE` devient `MID`). Les anciens réglages de taille des fenêtres sont remis à NORMAL ; sur téléphone, l'ancien STD est devenu SMALL.

![](art/guide/letters-large.png)

*Fig. 5. LARGE : grandes lettres, les lignes de missions passent à la ligne et les dernières descendent.*

![](art/guide/letters-small.png)

*Fig. 6. Le même écran en SMALL : plus de lignes visibles, les onglets sur une seule rangée.*

---

## 3. Navire, vent, combat

### 3.1. Classes de navires

| Classe | Équipage | Canons par bord | Coque | Rôle |
|---|---|---|---|---|
| **Sloop** | 60 | 4 | 264 | le plus rapide ; votre navire de départ |
| **Brigantin** | 90 | 6 | 384 | polyvalent, pirates et marine |
| **Caravelle** | 45 | 2 | 400 | marchand |
| **Flûte** | 18 | 1 | 440 | marchand, le plus lent |
| **Frégate** | 180 | 12 | 720 | la force principale de la marine |

Les marchands ont aussi 2 canons de poupe. Les hommes au-delà de l'équipage (la réserve) servent à recueillir les chaloupes et les survivants.

### 3.2. Manœuvre à la voile

- Le vent souffle **de quelque part** ; la flèche du compas indique d'où. Un navire est rapide vent arrière et lent **contre le vent** : l'écran affiche HEADWIND — SLOW. Contre le vent on louvoie.
- On règle les voiles avec **W / S** (maintenir = accélérateur). Dans un grain, réduisez-les sous 75 %, sinon la toile se déchire.
- Le navire est **lourd à virer** : prévoyez le virage à l'avance. Toucher la côte fait des dégâts.
- **Le pilote automatique s'arrête au dernier point** de la route : barre droite, voiles serrées (W rend de la vitesse).
- **Échoué (AG-1).** Après 15 secondes apparaît le bouton **G BOATS: PULL HER OFF** (sur téléphone BOATS: PULL HER OFF). Appuyez : les chaloupes remorquent le navire pendant 10 secondes vers le large (pas plus près que 60 m de la terre), les voiles sont serrées, l'ancienne route est effacée. On peut aussi se dégager à la barre. Le bouton est absent tant que vos hommes sont à terre et pendant l'abordage.

### 3.3. Le timonier : cap, route, poursuite

Les voiles restent toujours à vous. La barre vous revient avec les touches **A / D** ou les boutons de barre.

- **Cap au clic (HC-1).** Sur téléphone, un long toucher sur la mer (0,6 s sans bouger) fixe un cap ; sur ordinateur **CTRL (sur Mac CTRL ou ⌘) + clic**. On voit une ligne pointillée avec une flèche, un anneau et le texte `COURSE 147` ; contre le vent le timonier louvoie (`HEADWIND - TACKING`).
- **Route vers un point (HC-5).** CTRL + clic sur la mer envoie le navire au point en contournant les terres connues ; **CTRL + SHIFT + clic** ajoute un point (jusqu'à quatre).
- **Route par la carte.** Ouvrez la carte (**M**) et cliquez : points de route. Le timonier contourne les îles connues ; une faible ligne pointillée apparaît dans la fenêtre de jeu.
- **Le navigateur regarde devant (NAV-1).** Sur une route, le timonier regarde 14 secondes devant et contourne les navires qu'il heurterait ; près d'un port et à quai, il ne s'écarte pas.

![](art/guide/route-line.png)

*Fig. 7. Une route de la carte dans la fenêtre de jeu : en bas à gauche la note du timonier `AUTO  HEADWIND - TACKING`, le navire louvoie, une faible ligne pointillée mène à un point hors de l'écran.*

![](art/guide/chart-route.png)

*Fig. 8. La carte (M) en mode route : `CHART - ROUTE` en haut, un point de route sur la carte. Boutons en bas : ROUTE et ORDERS à gauche, DONE et CLEAR à droite ; l'indication `CLICK: NEW POINT (4 MAX) OR PICK ONE UP`.*

- **Poursuite CHASE (HC-5).** Un clic ou un toucher sur un ennemi hors de portée des canons lance la poursuite : toutes les demi-secondes, le timonier tourne vers l'ennemi en anticipant. Une fois proche, appuyez sur **G** (abordage). Pour arrêter : A, D, la carte, ou la mort ou la perte de l'ennemi. La fiche de cible a un bouton `CHASE HER? [Y] [N]`. Sur téléphone, seule la touche CHASE de la fiche de cible lance la poursuite ; sous 250 m elle se termine par `CLOSE: THE HELM IS YOURS`.
- **Bouclier d'interface (HC-4).** Un clic commencé sur une fiche, une fenêtre, un message ou la carte ne change pas le cap et ne tire pas ; pendant 0,3 s après la fermeture d'une fenêtre, la mer n'écoute pas non plus.
- **ÉCHAP** efface d'abord la fiche, puis le message. Un message de jeu pâlit au-dessus de la cible mais reste lisible (au moins 65 %).
- Sur ordinateur, un simple clic sur la mer vide **ne fait rien** (le cap seulement avec CTRL) ; un simple clic sur un ennemi à portée tire. Sur téléphone, un simple toucher ne dirige jamais non plus : seul un long toucher fixe le cap, accompagné sur une route de `ON ROUTE. HOLD AGAIN TO LEAVE IT`.

### 3.4. Ordres au timonier (SO-1, SO-2)

La fenêtre **ORDERS** s'ouvre par un bouton de la carte (M) (sur téléphone, le carré ORDERS du menu). Elle dit au timonier quoi faire lors d'une rencontre tant qu'il vous mène **sur une route de la carte**. Le choix est mémorisé ; fenêtre ouverte, le jeu s'arrête en Solo et continue en LAN (la feuille se ferme après 30 s).

![](art/guide/orders.png)

*Fig. 9. La fenêtre STANDING ORDERS au-dessus de la carte. En haut : trois jeux (CAREFUL, KEEP ROUTE, HUNTER) ; dessous, les lignes MERCHANT, WARSHIP, PIRATE, LEGEND, VILLAGE et FRIENDS ; l'option choisie de chaque ligne est sombre. Légende en bas : le timonier obéit sur une route de la carte ; votre main sur la barre y met fin.*

- Jeux prêts : **CAREFUL**, **KEEP ROUTE**, **HUNTER**. Lignes : **MERCHANT** (GO ON, FIGHT), **WARSHIP** et **PIRATE** (GO ON, EVADE, FIGHT), **LEGEND** (GO ON, EVADE, BELL, FIGHT), **VILLAGE** (ROUND, GO ON, GUNS, LAND), **FRIENDS** (NO, YES : appeler ou non les amis).
- **GO ON :** poursuivre la route. **EVADE :** contourner un navire pacifique à 480 m ; s'il fonce sur vous, fuir à pleine vitesse. La patience du timonier a des limites (180 s de fuite ou 90 s de détour), ensuite il fonce droit au point. Juste avant un port, il ne s'écarte pas.
- **FIGHT :** le timonier présente le flanc, le maître d'équipage tire quand la visée est stable. Coque sous 60 % : l'ordre est interrompu (BREAK OFF!). Un navire qui se rend, il l'amène bord à bord : **l'abordage, c'est vous qui décidez**. Devant un village : **ROUND** contourne, **GUNS** réduit les canons au silence dès 140 m, **LAND** s'arrête ensuite au ponton pour débarquer.
- Une rencontre commence à 900 m (légende : 750 m) et s'achève au-delà de 1300 m ou quand le navire reste hors de vue 6 s. Le timonier juge d'après ce que voit la vigie : un faux pavillon le trompe aussi.
- La nuit, un navire **sans lanternes va 35 % plus lentement** (sauf dans les lieux éclairés : un port, 700 m d'un phare).
- Le timonier appelle lui-même les amis (un appel par combat, au plus toutes les 90 s) si FRIENDS est sur YES.
- Votre barre annule la route et l'ordre.

### 3.4a. Manœuvres du timonier : restez près de l'ennemi (ST-3)

Les ordres de 3.4 valent sur une route. Une **manœuvre** est autre chose : le timonier tient le navire **à une place donnée par rapport à l'ennemi** pendant que vous tirez. Les canons sont toujours à vous.

- **Sur qui :** l'ennemi de la **fiche de cible**. Les boutons s'affichent quand l'ennemi est à moins de 900 m.
- **Six ordres :**

| Bouton | Touche | Ce que fait le timonier |
|---|---|---|
| **80** | 5 | tient 80 m de l'ennemi (combat rapproché) |
| **140** | 6 | tient 140 m (distance moyenne) |
| **250** | 7 | tient 250 m (de loin) |
| **STERN** (icône de crochet) | 8 | passe **derrière la poupe** de l'ennemi à 75 m : salves d'enfilade (3.6) |
| **RUN** (flèche) | 9 | fuit l'ennemi |
| **STOP** (barre) | 0 | annule la manœuvre |

- **Comment annuler.** Touchez la barre : la manœuvre s'achève. Touchez les voiles : les voiles sont à vous, la barre reste au timonier. Une route de la carte attend, puis reprend.
- **Elle s'achève seule** quand l'ennemi coule, se rend ou reste invisible 8 secondes ; RUN s'achève quand l'ennemi est à 900 m derrière. RUN n'échappe pas à un poursuivant de même vitesse (il garde environ 200 m).
- **Sur téléphone**, un seul bouton **HELM** près du cercle de déplacement ouvre six carrés (fig. 13).
- **Ce que le développeur a vérifié** (duel contre un bot, 24 combats chacun) : avec 80 M vous avez gagné 22 combats, avec 140 M et 250 M 20 chacun, avec STERN les 24. Votre tâche : vérifier **si c'est clair en plein combat** et si cela ne gêne pas.
- Les bots qui naviguent par deux se partagent désormais les rôles : le plus éloigné passe derrière la poupe de l'ennemi.

![](art/guide/helm-crop.png)

*Fig. 10. Coin inférieur gauche agrandi : en haut la rangée 80, 140, 250 (touches 5, 6, 7), en bas STERN, RUN, STOP (touches 8, 9, 0). Le mot HELM au-dessus de la rangée.*

![](art/guide/helm-active.png)

*Fig. 11. Manœuvre lancée avec la touche 5 : le bouton 80 est vert, la ligne `HELM: 80 M` au-dessus de la rangée, les mots `CLOSE IN` sous le navire ; le sloop vire vers la flûte. En haut à droite : la fiche de cible `FLUYT / KLEINE BEER` avec un pavillon hollandais.*

### 3.5. Canons

Le tir principal est **le tir ajusté (AIMED, GN)**. L'ancienne bordée complète reste (la touche **B** ou le bouton FIRE de la pause bascule AIMED / SIDE).

- Chaque canon du bord tourné vers le point le vise et tire une fois chargé. Secteurs : flanc 30°, proue et poupe 20°. Un point hors secteur ou hors portée : croix rouge et la raison (RELOADING, OUT OF ARC, OUT OF RANGE).
- **Tir rapide :** un simple clic (dispersion 1,7 fois plus grande). **Tir soigné :** maintenez **SHIFT** sur la cible, l'ovale de dispersion se resserre en environ 1,4 s ; SHIFT sur un navire le verrouille. **Clic droit :** un seul canon. **Double clic :** une bordée. Dans les eaux du port, un simple clic ne tire pas.
- **Touches :** **Q** bord gauche, **E** droit, **ESPACE** proue (SHIFT+ESPACE poupe), **1 / 2 / 3** boulet / boulets ramés / mitraille. Le boulet frappe la coque, les boulets ramés déchirent les voiles, la mitraille fauche l'équipage.
- **Le rechargement** est plus lent sous la pluie (+25 %) et la neige (x1,2). Si un ami est sur la ligne de tir, les bots retardent leur tir ; vous pouvez tirer quand même.
- **Les munitions** sont limitées ; poudre et hommes se vendent dans les ports.
- **Arcs de disponibilité (GH-1).** Des arcs de canon sont dessinés autour du navire : arc jaune plein = chargé, vide = en rechargement, mince et gris = pas de canonnier. Ils n'apparaissent que si besoin (désormais aussi sur ordinateur). La rangée des munitions en bas : cadres de 28×28 avec un compteur (ou un signe infini pour les boulets) ; les ovales de portée s'affichent pendant la visée.

**Téléphone : le joystick de tir (MOB-4).** À droite, le cercle **TURN**. C'est un stick « relatif » : posez le doigt n'importe où, il déplace la visée à partir du point de contact. Mots sur le stick : `FIRE` (tir possible), un nombre (combien de canons chargés), `TURN` (présentez le flanc), `FAR` (hors de portée), `MEN!` (pas de canonniers), `AIM`. Indication de combat : `SLIDE: AIM.  TAP: FIRE`.

- **Trois niveaux d'aide** (fenêtre des commandes sur téléphone) : **FULL** (le maître d'équipage vise et tire seul), **AIM** (par défaut : le jeu vise, vous déplacez la visée et tirez), **MANUAL** (vous visez en touchant la mer, un bouton par bord). Aussi : GUNS RIGHT / LEFT (de quel côté est le stick) et la taille des boutons BUTTONS NORMAL / BIG.
- Le bouton **NEXT** change de cible ; un **double toucher** tire une bordée complète. En Solo, tant qu'un doigt est sur le stick, le temps passe deux fois moins vite.
- À gauche, le cercle de déplacement : gauche et droite la barre, haut et bas les voiles. Au-dessus, avec un ennemi à moins de 900 m, le bouton **HELM** (3.4a).

![](art/guide/phone-fight.png)

*Fig. 12. Un combat sur téléphone (844×390). À gauche : cercle de déplacement et bouton HELM ; en bas : fiche de cible `CARAVEL / LE MOUSTACHE, 156 M` ; à droite : le joystick TURN et une icône de boulet (munitions). Indication `SLIDE: AIM.  TAP: FIRE`, un ovale de dispersion rouge près du navire ennemi, en haut à droite la minicarte et un bouton de menu avec un chiffre rouge.*

![](art/guide/phone-helm.png)

*Fig. 13. Après appui sur HELM : six carrés 80, 140, 250 (étiquettes `M OFF`), STERN, RUN, STOP. Le carré STOP est gris : pas de manœuvre en cours. En bas : la fiche de cible `FLUYT / DE WINDMOLEN, 154 M` ; par-dessus, un court `CLOSE IN`.*

### 3.6. Position : tir d'enfilade et caractères (ST-1)

Un boulet qui vole **dans l'axe** du pont (vers la proue ou la poupe) passe devant tous les canons et les hommes et fait bien plus mal.

![](art/guide-fr/d-rake.png)

*Schéma 2. Passez derrière la poupe ou sous la proue : les boulets courent le long du pont. Une seule règle pour vous, les bots et les forts.*

- Au-dessus de la cible s'allume **RAKE HER STERN!** ou **RAKE HER BOW!** tant que vous êtes près de sa proue ou de sa poupe et que votre bord porte. En visant, on voit deux cônes jaunes. Après un coup au but : `YOU RAKE HER STERN` ; quand on vous prend ainsi en enfilade : `THEY RAKE YOUR STERN: TURN`.
- **Trois caractères de capitaines bots** (navires de guerre ; visibles à la longue-vue au-dessus du pavillon, puis dans la fenêtre du navire, ligne CAPTAIN) :

| Caractère | Façon de combattre | Part |
|---|---|---|
| **GUNNER** | d'abord des boulets ramés sur les voiles dès 125 m, garde ses distances, cherche à passer derrière la poupe | 35 % |
| **BOARDER** | s'approche, prend la mitraille plus tôt, éperonne plus souvent, aborde avec un moindre avantage | 30 % |
| **CAREFUL** | part plus tôt : à 42 % de coque au lieu de 30 % | 35 % |

### 3.7. Blessures du navire (ST-2)

Un coup fort peut laisser une **blessure** de taille 0 à 1 ; l'équipage la réduit, à zéro elle est fermée.

![](art/guide-fr/d-wounds.png)

*Schéma 3. Quatre blessures : incendie, voie d'eau, gouvernail, mât.*

- L'équipage répare seul, même au combat, mais **une blessure à la fois**. Ordre habituel : incendie, voie d'eau, gouvernail, mât. Moins il y a d'hommes, plus c'est lent.
- À côté du panneau du navire, une rangée de signes de blessures : cadre vert = en réparation, barre rouge = ce qui reste. **Un toucher ou un clic sur un signe place cette blessure en premier** ; sur ordinateur aussi la touche **J** (blessure suivante).
- Un navire en feu se voit : flammes et fumée noire sous le vent. Mots en haut : FIRE ABOARD!, HER MAST IS HIT, THE LEAK IS STOPPED. Dans la fenêtre d'un navire étranger, de près, une ligne DAMAGE.
- On peut couler à cause d'un incendie ou d'une voie d'eau. Pendant l'abordage, les blessures sont figées.

### 3.8. Dégâts, amis et ennemis

- Un navire a une **coque**, des **voiles**, un **équipage**. Il peut couler, quitter le combat en « amenant son pavillon », ou être pris. Les marins expérimentés (**vétérans**) combattent mieux et passent avec vous sur un nouveau navire.
- Le pavillon sur le navire et sur la carte indique la puissance. Un pavillon noir est un pirate. Un **renégat** navigue avec des voiles noires et un **pavillon rouge « sanglant »** : il est l'ennemi de tous.
- **Les puissances se font la guerre** (LIFE-1) selon une table de relations. Les Hollandais sont neutres, les pirates attaquent tout le monde sauf les leurs. Un bot choisit sa cible d'après le pavillon qu'il voit : un faux pavillon trompe donc aussi les bots.
- Il y a 24 à 28 bots en mer : 40 % de marchands, 25 % de pirates, le reste de navires de guerre. Un navire coulé est remplacé après 60 s par un nouveau venu du port le plus proche de son pavillon (pas à moins de 600 m de vous). Les navires ont de vrais noms (visibles sur la fiche de cible, dans la pause, dans les messages).
- **Convois :** les marchands se regroupent avec une escorte de leur puissance ; l'escorte les protège et touche une prime pour un convoi mené à bon port.
- **Loi du port.** Dans les eaux sûres d'un port (255 m), on ne se bat pas. Les canons de la côte tirent sur le contrevenant jusqu'à 450 m. Après plusieurs infractions, un pirate devient renégat. Un port protège des trombes.
- **Appeler les amis :** touche **C** (les bots amis à moins de 1000 m viennent vous rejoindre).

### 3.9. La fiche de cible

En haut à droite, une petite fiche transparente : le navire poursuivi ; sinon celui que vous visez ; sinon l'ennemi le plus proche. La classe apparaît comme `FRIGATE?` d'après la silhouette et `FRIGATE` à la distance où l'on lit le pavillon. Un appui ouvre une fenêtre : classe, nom, pavillon, canons, vitesse, coque, cap, distance, ligne CAPTAIN (caractère), DAMAGE. L'inconnu est écrit comme tel. Le bouton `a:A` change la taille des lettres. Sur téléphone la fiche est en bas ; le bouton **HELM** (3.4a) apparaît quand la fiche a une cible à moins de 900 m.

---

## 4. Abordage

Approchez d'un navire faible ou lent (environ 15 m, vitesses presque égales) et appuyez sur **G**. Si l'ennemi a déjà amené son pavillon, vous prenez simplement le navire. Si un bot vous a attaqué, vous voyez le même écran en **défenseur**.

![](art/guide/board-pc.png)

*Fig. 14. L'écran d'abordage sur ordinateur. En haut à gauche : vos hommes et le moral (`YOU 60`) ; au centre : le numéro de la vague (`WAVE 1 OF 4`) et les cordages (`ROPES 8`) ; à droite : le pavillon ennemi et une fourchette de ses hommes `~11-25` (le nombre exact est caché). Au milieu, deux navires bord à bord et une plaque avec le cri du capitaine (`PRIME YOUR MUSKETS!`). En bas à gauche, la rangée « places des hommes » : BOARD (BOSUN), GUARD ROPES, MASTS ; au milieu les trois styles RUSH, VOLLEY, HOLD ; à droite : AUTO, RANSOM, LEAVE, DETAILS et READY?.*

![](art/guide-fr/d-wheel.png)

*Schéma 4. Les styles se battent en cercle.*

**Comment se déroule une vague.** Le combat se joue en **vagues**, jusqu'à quatre.

1. **Leur capitaine crie** (une plaque blanche près de son navire, et une voix). Le cri est vrai : marchands 80 %, pirates 65 %, marine 60 %. Le bot choisit son style **avant vous** et ne peut pas le changer en voyant votre plan. Un capitaine humain en LAN ne crie pas encore.
2. Vous appuyez sur **RUSH**, **VOLLEY** ou **HOLD** (touches **1 2 3**). La fiche dit ce que chaque style bat.
3. **READY** s'allume et 15 secondes s'écoulent. READY (Entrée, Espace) lance la vague aussitôt ; la fin du compte à rebours aussi. Changez de style ou de places des hommes : le compte repart. Tant qu'aucun style n'est choisi, rien ne tourne en Solo.
4. **Une vague dure 5 secondes :** grappins, salve, les navires se rejoignent, saut par-dessus le bord, mêlée, les tombés, repli. Le résultat s'affiche près des navires : pertes, cordages coupés, quel style l'a emporté.

**Places des hommes** (touches **Q W E**) :

| Défense | Attaque |
|---|---|
| **PIKES + NETS** : piques et filets (les piques cassent d'un cinquième par vague ; sans piques, défense x0,9) | **BOARD** : passer par-dessus le bord |
| **CUT ROPES** : couper les cordages (première vague : six coupeurs) | **GUARD ROPES** : tenir les cordages |
| **MASTS** : tireurs sur les mâts | **MASTS** : tireurs sur les mâts |

Un second appui sur MASTS change la cible : coupeurs, abordeurs ou **officier** (chaque coup au but l'abat avec 40 % de chances). Tant que vous n'avez pas appuyé vous-même, c'est le **maître d'équipage** qui place les hommes (légende BOSUN). Chaque navire a des officiers (sloop 1, brigantin 2, frégate 3) : un officier tué affaiblit son camp jusqu'à la fin du combat.

**Boutons en bas à droite.**

- **AUTO** (touche 4) : le maître d'équipage choisit le style et appuie sur READY après une seconde ; tout appui de votre part vous rend le commandement.
- L'**attaquant** voit **RANSOM** (exiger une rançon) et **LEAVE** (se retirer). Le **défenseur** voit **GOLD** (se racheter) et **STRIKE** (se rendre : le second appui, `SURE?`, confirme).
- **Rançon (GOLD / RANSOM).** Offrez 50, 75 ou 100 % avec une somme ; possible même avant la première vague. Le bot veut : jusqu'à 1,1 contre 1 la moitié, jusqu'à 1,6 contre 1 les trois quarts, plus fort seulement tout. Si vous offrez un quart de moins, il annonce sa propre somme ; votre réponse : PAY ou REFUSE. Il ne prend rien sous 100 d'or.
- **DETAILS** : curseurs de forces et objets (mitraille, grenades, armure, rhum) pour qui veut de la précision.
- **Menu et icônes :** la molette zoome les navires ; le journal du combat s'ouvre par un bouton ; taille des lettres `a:A`.

Téléphone : fig. 53 (section 12). Deux doigts zooment les navires jusqu'à x3, un doigt déplace, un double toucher remet à zéro.

- Le combat **s'achève** quand un camp a moins de 40 % de ses hommes. Ensuite, environ 30 secondes de paix (pas d'attaque, pas de dégâts de collision).
- **Vu et entendu** (BS-1c) : clairon et paroles du capitaine, sifflement d'un grappin, hache sur un cordage, grenade (arc, fumée, feu jusqu'à la fin de la vague), un officier tombe, des hommes à l'eau, ailerons de requins. Pas plus de 7 sons à la fois.
- **Reddition sans combat.** Équipage faible, faibles chances, coque brisée ou peur : le navire peut amener son pavillon. Les marchands se rendent plus volontiers, frégates et brigantins moins.
- **En LAN**, le plan du bot (`nextA` / `nextD`) est caché sur l'hôte ; le navigateur ne voit que le cri.

---

## 5. Un navire capturé : prise, rançon, enchères

Après une victoire s'ouvre la **fenêtre du butin**. Vous décidez du sort de la prise : **prendre** (laisser un équipage de prise et l'envoyer au port, ou y passer), **piller**, **laisser partir** ou **couler**. Si vous êtes passé sur la prise, l'ancien navire part au port comme votre prise ou est sabordé. Vos prises sont **vertes** sur la carte et la minicarte, et les amis ne les attaquent pas. Une prise avec équipage de prise atteint le port : le port l'**achète** (jusqu'à la moitié de sa caisse) ou la met aux **enchères** ; pour un navire sous pavillon noir, une nation verse une **prime**. En LAN la fenêtre se ferme seule après 20 secondes.

**Si vous prenez le navire d'un joueur humain (LAN-2) :** TAKE THE SHIP (vous passez dessus, votre ancien navire est sabordé), SINK IT, LET IT GO (le navire repart, avec assez d'hommes pour naviguer). **SEND AS PRIZE est impossible.**

Les survivants d'un naufrage montent dans des **chaloupes** : approchez à 15 m et ralentissez, les hommes rejoignent votre équipage.

---

## 6. La mer vivante

Tout cela fonctionne en Solo, LAN et Carrière ; les bots vivent dans la même mer et agissent **uniquement d'après ce qu'ils voient eux-mêmes**.

### 6.1. Trouvailles en mer

Devant votre route, hors de vue, naissent des trouvailles ; la **vigie** les remarque (message LOOKOUT et marque sur la carte). Elles n'apparaissent pas tant que vous êtes en eaux sûres.

| Trouvaille | Ce qu'elle contient |
|---|---|
| **Épave** | 20 à 80 d'or, parfois un tonnelet de boulets ramés ou de mitraille |
| **Bouteille** | de l'or et une lettre : elle marque une autre trouvaille ou donne une carte au trésor |
| **Naufragés** | 3 à 8 hommes (certains expérimentés) sur les plages des petites îles |

Pour la ramasser, approchez tout près et **ralentissez à 4 m/s**. Les trouvailles durent 8 à 12 minutes. *(Cette version du document n'a pas d'images des trouvailles, trésors, fouilles et légendes : elles n'ont pas pu être reproduites dans la version de test.)*

### 6.2. Jour et nuit

- **Un jour dure 12 minutes :** matin 10 %, jour 45 %, soir 10 %, nuit 35 %. Le cadran est à gauche de la minicarte.
- **La nuit, on voit deux fois moins loin.** Des lanternes allumées trahissent un navire de loin, un navire **sans feux** est presque invisible ; mais sans vos propres lanternes, il fait plus sombre autour de vous. Les lanternes (touche **K**) éclairent la mer autour sur une longueur de coque. Sans lanternes, le navire va 35 % plus lentement (3.4).
- Ports et phares allument des feux le soir et la nuit : l'eau près d'un port est éclairée, les canons de la côte voient le contrevenant. Un débarquement de nuit rencontre une garnison plus faible.

![](art/guide/sea-night.png)

*Fig. 15. La nuit : un cercle de lumière des lanternes autour du navire, le reste de la mer sombre ; seuls l'île la plus proche et les feux du port se voient.*

### 6.3. Météo

Les cellules de mauvais temps vivent 5 à 10 minutes, rayon 450 à 850 m ; elles se voient sur la carte.

| Phénomène | Effet |
|---|---|
| **Pluie** | visibilité 70 %, poudre humide (rechargement +25 %), voiles mouillées |
| **Grain** | vent et rafales plus forts, visibilité 50 % ; voiles au-dessus de 75 % : la toile se déchire |
| **Neige** | seulement au nord et **aux jours de Noël** ; visibilité 40 %, navire x0,8, rechargement x1,2, glaçons autour |
| **Trombe** | issue d'un fort grain : voiles perdues, brèches, hommes à la mer ; restez à plus de 150 m. **Sans danger dans un port** |
| **Foudre** | au milieu d'un grain et d'une forte pluie, la foudre tombe ; si elle est proche, tout l'écran s'illumine |

![](art/guide/rain.png)

*Fig. 16. Pluie : une cellule grise de mauvais temps au-dessus du navire ; poudre humide, moins de visibilité.*

![](art/guide/squall.png)

*Fig. 17. Grain : une cellule sombre, vent fort ; réduisez la voilure sous 75 %.*

![](art/guide/snow.png)

*Fig. 18. Neige (nord et jours de Noël) : on voit très peu, et peu vous voient.*

### 6.4. Trésors, cartes et lieux secrets

**Une carte au trésor** vient d'un navire capturé (15 %), d'un village (20 %), d'une bouteille (25 %) ou d'une rumeur de taverne. Un **cercle pointillé** de 300 m apparaît sur la carte autour de l'île au trésor. 16 lieux, tous à plus de 1200 m des ports.

1. Allez au cercle : à moins de 150 m, la vigie montre un X sur la plage.
2. Restez près du rivage et **ne bougez pas** (moins de 1,5 m/s, dérive jusqu'à 80 m) à moins de 90 m du X.
3. Appuyez sur **G** : une équipe creuse pendant **40 secondes** ; un ennemi à moins de 700 m la gêne.
4. La trouvaille : un coffre de 300 à 1200 d'or ; dans 30 % un tonnelet ; dans 20 % un ennemi arrive au bruit des pelles ; dans 10 % le trou est vide mais contient une carte-indice.

**Lieux secrets** (révélés quand on s'en approche) : une crique de contrebandiers (réparation de la coque jusqu'à 60 %, puis 5 minutes de pause), un galion englouti (plongée unique de 60 s : 400 à 900 d'or), au nord une **crique de glace** (pingouins et cargaison perdue du « Père Noël » 900 à 1400 d'or ; hors saison d'hiver, une île errante y flotte).

### 6.5. Légendes

Elles naissent rarement, devant votre route et seulement près d'un capitaine humain (pas dans l'arène). Les bots les évitent.

| Légende | Que faire |
|---|---|
| **Tourbillon** | avertissement 20 s avant ; restez à plus de 420 m, si vous êtes aspiré, barrez contre la rotation |
| **Le Noyé** | une coque pâle et luisante ; évitez-la, ou coulez le « sinistre » pour 700 à 1000 d'or |
| **Hollandais volant** | un navire noir vide au contour néon. **3 minutes** pour le couler : récompense carte au trésor, mitraille, boulets ramés et un coffre de 300 à 500 (double en moins de 60 s) ; trop tard : **malédiction de 15 minutes**, tous les pirates et renégats à moins de 8000 m viennent vous chercher |
| **Kraken** | le grand nord ; coupez ou abattez trois tentacules (boulet 20, mitraille 10, ramés 5) ; 800 d'or sont partagés selon les dégâts |

Tous les messages sont désormais des parchemins scellés avec une croix dorée (X) ; **un seul** est visible à la fois. Les messages mystiques s'affichent en **cartes néon**. Une carte a `a:A` (taille des lettres), un défilement à la molette ou au doigt et une barre de temps (10 s).

---

## 7. Ports, taverne, chantier naval, argent

**Les puissances.** Espagne : La Havane, Santiago, San Juan. France : Léogâne, Tortuga, Santo Domingo. Angleterre : Port Royal, English Harbour (Antigua). Pirates : Pirate Haven, Cutlass Cove. La Hollande ne fait que commercer.

### 7.1. La fiche du port

Approchez d'un port et appuyez sur **U** (sur téléphone **(i)** à quai ; le menu du port a huit carrés, fig. 24) ou cliquez sur la **bouée**, le **nom** ou la **ville** (pas sur l'anneau autour). La fiche occupe 90 à 98 % de l'écran. Onglets : **PORT**, **SERVICES** (réparation, poudre, hommes), **TRADE**, **BOARD** (missions), **GAZETTE** (le journal de la ville). Les boutons dorés **TAVERN** et **SHIPYARD** près des onglets ouvrent des fenêtres séparées tant que vous êtes en eaux sûres. En **Carrière**, un onglet doré **CAPTAIN** s'ajoute et la rangée d'onglets passe sur deux lignes.

![](art/guide/port-card.png)

*Fig. 19. La fiche de Port Royal, onglet PORT. À gauche : une image du port, son nom, son pavillon et sa devise. À droite : pavillon (`ENGLAND`), type de port (`LARGE COLONIAL PORT`), attitude envers vous (`YOUR OWN FLAG`, en vert), eaux sûres (`255 M: NO FIGHTING`) et trois canons de la côte. Au-dessus des onglets, les boutons dorés TAVERN et SHIPYARD ; en haut à droite l'icône de taille des lettres `aAA` et une croix.*

![](art/guide/port-career.png)

*Fig. 20. Une fiche de port en Carrière (Tortuga, France). Un onglet CAPTAIN s'est ajouté ; onglets sur deux rangées. Attitude envers vous : `A FRIEND`.*

![](art/guide/port-services.png)

*Fig. 21. L'onglet SERVICES : droit d'entrée (10 d'or), réparation de la coque (0,15 d'or par point) et des voiles (0,08), mitraille et boulets ramés (1,5 l'unité), nouveaux hommes (0,5 d'or), rafistolage gratuit jusqu'à 30 % de la coque et des voiles, crédit jusqu'à 600 d'or (dette 0).*

![](art/guide/port-trade.png)

*Fig. 22. L'onglet TRADE : ce que le port produit (`MAKES: GUNS, POWDER, TOBACCO`), ce qu'il achète (`BUYS: SUGAR, COFFEE`) et comment il paie les prises (`PRIZES: BOUGHT FOR GOLD, IF THE PORT IS RICH`).*

![](art/guide/port-gazette.png)

*Fig. 23. L'onglet GAZETTE : le journal du port (`THE PORT ROYAL GAZETTE`, jour 1). À gauche « La mer aujourd'hui » (météo, navires au port, nouvelles de la mer), à droite « Rumeurs et annonces » (trésor sous le sable, saison des ouragans, carte vendue deux fois).*

- **Le droit d'entrée** dépend du port et du pavillon (à Port Royal 10 d'or pour son propre pavillon ; dans un port ennemi le droit a été une fois de 60), puis 5 minutes gratuites. **Réparation** : le prix dépend du pavillon (le sien x0,5, neutre x1,5, ennemi x3, et un port ennemi ne vous vend ni poudre ni hommes).
- **Les canons de la côte** tirent sur le contrevenant. Un port pauvre (moins de 400 d'or) tire moins et ne répare pas sa propre flotte.

![](art/guide/phone-port.png)

*Fig. 24. Un port sur téléphone (Cutlass Cove, repaire de pirates, `YOUR FLAG`). Huit carrés : TAVERN, YARD, TRADE, REPAIR, JOBS (chiffre rouge 3 : trois missions), NEWS, CAPTAIN (gris : pas de capitaine en Solo) et LEAVE. L'icône (i) affiche la fiche du port.*

### 7.2. La taverne (TAV-1…4, VB-2f)

Une fenêtre plein écran : à gauche une salle vivante (jour ou nuit, comme dans le jeu) ; à droite le nom de l'établissement, le tenancier, la description de la salle, les **bavardages gratuits** et les **rumeurs à vendre** avec les noms des vendeurs.

![](art/guide/tavern-day.png)

*Fig. 25. La taverne The Three Tuns (Port Royal), de jour. À droite : le nom, la tenancière (`KEEPER: WIDOW MARGERY HALE`), la description de la salle, « bavardages aux tables » (`TALK AT THE TABLES`, quatre lignes par jour, gratuites, sans prix) et la ligne `BETTER NEWS, FOR A PRICE (YOUR PURSE: 154 GOLD)` : deux vendeurs de rumeurs, One-Eyed Jack Morrow (120 d'or) et Sukey Bramble (80). La fenêtre est ici en petites lettres (SMALL) : en NORMAL sur un écran 1280×720, la liste des vendeurs dépasse le bord.*

![](art/guide/tavern-night.png)

*Fig. 26. La même taverne la nuit : bougies, un chat endormi sur le comptoir, prix plus bas (`BETTER NEWS, CHEAPER BY NIGHT` : 100 et 70 d'or).*

- **Trois tables** sur l'image : le survol éclaire une table, le curseur devient « ? ». Clic ou toucher : nom, phrase, prix, YES / NO. Au-dessus d'une table, une coche (rumeur achetée) ou un X rouge (rien à raconter). Aux tables siègent deux vendeurs habituels et un **client de passage** qui change la conversation toutes les 40 s.
- **Rumeurs payantes** (toujours vraies au moment du paiement ; l'or va à la caisse du port ; une rumeur par jour et par personne, au plus trois en main) :

| Rumeur | Prix (nuit) | Ce que vous obtenez |
|---|---|---|
| Trésor | 150 (130) | une carte au trésor |
| Marchand chargé | 80 (70) | nom, cargaison, ports, où vu |
| Caisse pleine d'un village | 100 (85) | village, or, hommes |
| Hors-la-loi avec prime (seulement pour les capitaines sous pavillon d'une nation) | 60 (50) | qui et où |
| **Informateur** (VB-2f) | 120 (100) | un homme dans un village à garnison : les mannequins de paille ne vous trompent pas, pas d'alarme, les actions secrètes ne sont pas consommées, la révolte réussit plus souvent (9.7) |

- La rumeur va dans GOALS (HOW, HEARD AT, GOOD FOR, WHERE) et sur la carte en épingle. Pour l'abandonner : bouton **GIVE IT UP** (un second appui dans les 3 s confirme ; l'or n'est pas rendu).
- La molette ou deux doigts zooment la scène (jusqu'à x3) ; au-dessus du texte, la molette change les trois tailles de lettres. **Sortie** (X, ÉCHAP, minuterie LAN) : retour à la fiche du port. La mission du gouverneur et l'engagement d'un équipage sont reportés.

### 7.3. Le chantier naval (SH-1)

L'or devient un meilleur navire. À gauche, votre navire sur cale (il change : ceinture plus épaisse, canons plus longs, mâts plus hauts) ; à droite trois emplacements : un plus vert, un moins rouge. Avant de payer, une question YES / NO.

![](art/guide/shipyard.png)

*Fig. 27. Le chantier de Port Royal : à gauche votre sloop sur cale, à droite trois emplacements. `PLANKING` (150 d'or) : −12 % de dégâts de boulets, mais −3 % de vitesse et −5 % de virage. `HEAVY GUNS` (200) : +12 % de dégâts à la coque, mais +4 % de temps de rechargement et 5 hommes par canon. `MORE SAIL` (150) : +5 % de vitesse, mais +20 % de dégâts aux voiles. La bourse contient 98 d'or, donc tous les boutons affichent `NOT ENOUGH GOLD`.*

![](art/guide-fr/d-shipyard.png)

*Schéma 5. Trois emplacements, deux niveaux ; chaque niveau a son propre inconvénient.*

La fiche du navire (touche I) contient une section FROM THE SHIPYARD.

![](art/guide/ship-card.png)

*Fig. 28. La fiche du navire (touche I), page 1 sur 2 (`CLICK: NEXT 1/2`). En haut : le nom de la classe (`SLOOP`). Bloc SHIP : or (82), coque (264/264), voiles. Bloc CREW : hommes 60/60, officiers, vétérans, abordeurs, tireurs (jusqu'à 45), réserve 15. Bloc BOARDING STORES : cordages, objets, mitraille, grenades, armure, rhum, filets (un par vague). En haut à droite une croix.* Les bots n'achètent pas d'améliorations ; on ne peut pas les retirer. Chaque port a un chantier (sauf un port hostile).

### 7.4. L'argent et les règles du monde

1. **L'argent vient d'Europe.** La Couronne paie le sucre et le café apportés dans un port de sa propre puissance (droit de 20 %). Plus on capture de marchands, plus la puissance s'appauvrit.
2. **Tout le reste coûte de l'or :** entrée, réparation, poudre, hommes, chantier, rumeurs.
3. **Plus d'or ?** Un navire sous pavillon d'une puissance obtient un **crédit** (30 % de sa valeur ; la moitié des gains sert à le rembourser). **Tout port qui vous laisse entrer répare gratuitement le navire jusqu'à 30 %.** Les pirates n'ont pas de crédit.

De plus : un port achète les prises (pas plus de la moitié de sa caisse) ; dans les repaires, des receleurs achètent les prises à 60 %. **Prime sur un pirate** : +60 d'or pour chaque marchand coulé ou pris (jusqu'à 600) ; un navire de guerre d'une puissance qui le coule touche le prix. **La fenêtre d'économie** (touche **P**, code du jour) : l'or des puissances et des ports.

---

## 8. Missions : objectifs, tableau, missions spéciales, rumeurs

### 8.1. Objectifs et GOALS

En Solo vous avez un **but de voyage** (GOAL OF THE VOYAGE) : couler N ennemis, gagner 1500 / 2500 / 4000, atteindre un port, tenir 6 à 10 minutes, couler le plus gros navire, secourir des naufragés, trouver un trésor, livrer une cargaison. Un nouveau but arrive 20 secondes après l'accomplissement ou l'échec. Le but du voyage ne peut pas être annulé.

![](art/guide/goals.png)

*Fig. 29. La fenêtre GOALS : un parchemin `CURRENT GOALS`, sous le numéro 1 la tâche `TAKE A SHIP AS A PRIZE` (prendre un navire comme prise) avec ses détails.*

![](art/guide/messages.png)

*Fig. 30. La fenêtre MESSAGES : un tableau NO. / TIME / WHAT HAPPENED, le plus récent en haut (par exemple `SUNKEN GALLEON`, `YOU SAIL AS A PIRATE`).*

**GOALS** (le drapeau ou **TAB**) : un parchemin : en haut les tâches en cours numérotées 1, 2, 3, dessous les détails (paie, temps, comment faire, où). **MESSAGES** (la gazette ou **SHIFT+TAB**) : un tableau NO. / TIME / WHAT HAPPENED, les plus récents d'abord, 20 lignes par page (10 sur téléphone), pages NEWER / OLDER ; il garde 100 messages, **seulement les importants** (missions, or, prises, issues d'abordages, villages, légendes, dégâts). Les petites choses comme « la nuit est tombée » restent une simple carte. La molette sur la fenêtre la fait défiler au lieu de zoomer la mer. Fermer : la croix, ÉCHAP ou un clic à côté.

**Épingles (JOB-1).** Des épingles dorées numérotées (1 but, 2 mission, 3 rumeur) sont posées sur la carte, la minicarte, en mer au-dessus du lieu et en flèche avec la distance au bord. Agent et éclaireur : un cercle où il faut entrer ; chasse : le « tuyau du port » et le dernier lieu où le navire a été vu.

### 8.2. Le tableau des missions (BOARD)

![](art/guide/port-board.png)

*Fig. 31. L'onglet BOARD à Port Royal (Solo) : trois missions : objets de valeur (630 d'or) et deux livraisons (910 et 1430), chacune avec sa paie et son délai.*

Trois ou quatre missions par port (en Carrière avec les spéciales, voir fig. 48 en 10.2), renouvelées chaque jour de jeu (12 minutes). Une mission terminée disparaît trois jours et revient avec une autre paie (85 à 125 %). Pour la prendre : rester en eaux sûres du port, toucher la ligne, répondre YES. Une mission par navire ; **ABANDON** ou GIVE IT UP la refuse. La paie est **retenue sur la caisse du port à la prise** et vous revient en entier ; en cas d'échec elle retourne au port. Un port dont la caisse est sous 1,2 fois la paie ne propose pas de missions.

| Genre | Quoi faire | Particularité |
|---|---|---|
| Objets de valeur, espion, personnage important | transporter d'un port à l'autre | le VIP a un délai |
| **Agent** | un espion vers un port d'une autre puissance, entrer à 70 m du centre | 4 sur 10 la nuit : de jour le contact attend ; paie +25 % la nuit |
| **Éclaireur** | un espion vers un village pirate, au ponton à vitesse jusqu'à 3 m/s | seulement les mondes avec villages |
| **Chasse** | le port nomme un navire hors-la-loi : vous ou un ami le coulez, ou le prenez | paie 15 % de la valeur de classe ; victoire d'un autre : mission perdue |
| **Épopées** (après 3 missions) | LA CARTE DES PIRATES (2200–3000 d'or) : prendre la carte au ponton d'un village pirate, *la chasse du Hollandais commence* contre vous, la rapporter ; LE BEC DU KRAKEN (1800–2600) : aller au nord, avoir sa part dans la mort du kraken, le rapporter | les étapes se voient dans GOALS |

### 8.3. Trois missions spéciales (MIS-1)

Elles sont accrochées sous les ordinaires dans BOARD, dans environ six ports sur dix. Elles marchent en Carrière, Solo et LAN. Leurs navires sont pris parmi de vrais navires de guerre de la mer que personne n'observe ; s'il n'y en a pas de convenables, la mission n'est pas au tableau.

![](art/guide-fr/d-missions.png)

*Schéma 6. Forcer le blocus, prendre vivant, secourir un village.*

**Secourir un village en détail.** Un pillard rôde près du village et attend l'heure (temps dans GOALS), puis fonce vers le ponton. Soit vous le battez en mer (coulé, pris ou chassé : mission accomplie), soit vous restez au ponton et appuyez sur **TO THE WALLS** : l'ancien vous cède le commandement. **+5 MEN FROM SHIP** met vos propres hommes sur les murs ; les survivants reviennent à bord. Si 8 minutes après l'heure le pillard n'a pas débarqué, le village est sauvé.

---

## 9. Villages : la bataille du village et votre propre village

Il y a **27 villages** sur la carte, chacun avec sa population : habitants, pirates cachés ou garnison d'une puissance. **Débarquement :** approchez lentement du ponton (un cercle doré de 150 m) et appuyez sur **G** (sur téléphone le bouton LAND). Une indication au-dessus du navire : `G: LAND AT HISPANIOLA SOUTH` (à votre propre village `G: VISIT …`). Si un combat d'autrui est déjà en cours au village, le débarquement est interdit (« a battle is on there: wait ») ; un village vide est occupé sans combat.

![](art/guide/phone-village.png)

*Fig. 32. Le même écran sur téléphone (844×390), le village Jamaica north (anglais). Mots plus courts : le titre `THE BEACH`, boutons QUICK, PLAN, TRICKS et « retour au navire » (−20 G, le droit de débarquement). Signes sur les routes : forêt à gauche (`?` : aucun homme visible), environ 45 hommes au centre, falaises à droite. La plaque rouge `45 BAD` : les chances d'un assaut rapide sont mauvaises.*

### 9.1. L'écran avant l'assaut (VB-1, VB-2)

Vous êtes sur la plage, le village devant vous : trois routes (gauche, centre avec la porte, droite) et une place. Au-dessus des postes, des signes bleus avec le nombre de défenseurs : `~8` (estimation), `?` (personne en vue). À côté de chaque route une plaque de terrain (9.2). En bas, quatre actions secrètes et deux gros boutons ; au-dessus du champ **QUICK STORM** (rouge) et **SIEGE** (9.5).

![](art/guide/v-deeds-day.png)

*Fig. 33. La première page, de jour. Titre `BEFORE THE STORM` ; à gauche vous (`YOU 16` et une barre de moral), à droite `LOCALS? ~10` (habitants, nombre inexact). Plaques : à gauche `OPEN: ALL IS SEEN`, à droite `FOREST: A ROUND LATER`. En bas les boutons SPY (40 d'or, 40 % de chances), BRIBE GUARD, PAY PEASANT, BUY THEM (gris : pas d'or ou pas de porte) et le vert PLAN > YOU LEAD. Une plaque rouge `QUICK STORM / BOSUN, 13 MEN. ODDS: GOOD`.*

![](art/guide-fr/d-roads.png)

*Schéma 7. Règles du combat : trois routes, abris, percée, la place, la maison forte.*

| Étape | Ce qu'on voit | Ce que vous faites |
|---|---|---|
| Avant l'assaut | le village, nombres ou « ? » au-dessus des postes, terrain | actions secrètes (SPY, BRIBE GUARD, PAY PEASANT, BUY THEM, deux au plus), SIEGE, QUICK STORM, PLAN ou LEAVE |
| Plan | vos hommes sur trois routes | + et − (clic droit : 5 pas d'un coup), un moyen par route, boutons de nuit et du navire, START |
| Rounds | le cri de leur capitaine, vos hommes et les leurs | RUSH, VOLLEY ou HOLD, puis READY (15 s) |
| Maison forte | tirs par les fenêtres | OFFER TERMS (refusé : assaut direct) ou STORM |
| Fin | la fiche de résultat | CONTINUE |

![](art/guide/v-plan-day.png)

*Fig. 34. Le plan d'assaut, de jour (`PLAN THE STORM`). Sur la plage vos trois groupes : LEFT 6, CENTRE 7, RIGHT 3 (au total `MEN 16 OF 45`, `ITEMS LEFT 4`) ; − et + à chaque route, à côté AXES (le moyen : haches ; un appui le change). Sur la route de droite, une forêt : au lieu d'un moyen, le signe `~60% UNSEEN` (la chance de passer inaperçu, 9.2). À gauche la plaque `SHIP IS SILENT / TAP: BROADSIDE` (9.4), à droite START.*

![](art/guide/v-round-spy.png)

*Fig. 35. Round 1 : les hommes courent sur les routes, nombres rouges (les vôtres) et bleus (les leurs). En haut à droite une plaque blanche `GIVE THEM LEAD!` et la plaque violette de l'espion `YOUR MAN: "RUSH"` (9.7). En bas trois styles RUSH, VOLLEY, HOLD (« ce qu'il bat ») et READY? avec un compte à rebours.*

Règles de base :

- Trois routes se battent à la fois : gauche, centre (la porte), droite ; un seul style pour toutes. La porte donne aux défenseurs 30 % d'abri, la barricade 15 %, les charrettes sur la place 5 %, la maison forte 40 % ; « chez soi » encore +15 %.
- Une route est percée quand sa garde est tombée à 30 % : ce groupe va sur la place. Un groupe repoussé (40 % ou moins) aide ses voisins ou retourne aux chaloupes. Le camp qui a au moins 1,6 fois plus d'hommes n'est jamais repoussé.
- Le feu retire l'abri et brûle 10 % du butin par incendie ; les grenades réduisent l'abri de moitié au round 1.
- Chaque canon intact du village prend un de vos hommes au débarquement (trois coups de boulet mettent un canon hors service pour 3 minutes).
- Victoire : le village est à vous, votre pavillon y flotte, la caisse se remplit (jusqu'à 600), la garnison grandit (+1 homme en 3 minutes). Le revenu vient des exploitations du village (pêche, moutons, potager, champ) : chacune donne **+15 %** d'or par minute ; en prenant un village indigène vous recevez en plus 25 d'or pour chacune.

### 9.2. Terrain : ouvert, buissons, forêt, falaises, lac (VB-2b)

Chaque village a son terrain de chacun des trois côtés. Une plaque près de la route le nomme et dit ce qu'il signifie :

| Plaque | Signification |
|---|---|
| **OPEN: ALL IS SEEN** | ouvert : les défenseurs voient tout |
| **BUSHES: MEN ARE HIDDEN** | buissons : une partie des hommes est cachée (9.3, embuscade) |
| **FOREST: A ROUND LATER** | sentier forestier : le groupe arrive un round plus tard mais peut contourner sans être vu |
| **CLIFFS: NO WAY** | falaises : personne ne passe par là, et personne ne la garde |
| **LAKE** | lac (Samana seulement) : de l'eau au lieu d'une route |

**Le sentier forestier.** Le groupe est petit : **au plus un tiers de vos hommes et au plus 15**, sans poudre ni pots. Au lieu d'un moyen sur la route, un bouton avec une chance `~60% UNSEEN` (`PASS` sur téléphone) : la chance de passer inaperçu. La chance monte la nuit (+25) et dans la brume (jusqu'à +20), et baisse avec le nombre d'hommes (moins 1,5 par homme au-delà de six), avec les guetteurs (moins 3 chacun) et avec l'alarme (moins 25). Un groupe inaperçu surgit derrière les défenseurs. Si les défenseurs mettent un guet de 40 % ou plus sur la route forestière, ils **abattent des arbres**. Les mots `OUT OF THE FOREST: YOUR MEN ARE BEHIND THEM!` et `YOUR FOREST PARTY WAS SEEN: THEY WAIT FOR IT` annoncent l'issue après le round.

**La forteresse.** Si un village a des falaises sur les côtés et derrière (comme Jamaica south et Tortuga north), on ne peut pas le contourner : pas de route, `CLIFFS: NO WAY`, et le revenu est inférieur d'un quart.

![](art/guide/v-forest.png)

*Fig. 36. Le village Gonave south, de jour. À gauche `OPEN: ALL IS SEEN`, à droite `FOREST: A ROUND LATER` ; `~24` à la porte, `~10` à la route de gauche, `?` à celle de droite. En bas : SPY (40 d'or), BRIBE GUARD, `PAY PEASANT: ONLY AT NIGHT` (un paysan se paie la nuit), `BUY THEM: NO GOLD`. Le titre `FRANCE ~42` : le village porte le pavillon français.*

![](art/guide/v-cliffs.png)

*Fig. 37. Jamaica north (un village anglais) : forêt à gauche, derrière les maisons à droite la plaque `CLIFFS: NO WAY` (falaises, pas de route). `~12` à la porte. En bas le bouton `BUY THEM: ~180 GOLD ~100%` (acheter la reddition de la garnison).*

### 9.3. Nuit, feu, embuscade (VB-2c)

- **La nuit.** Le titre `THE NIGHT BEFORE`. Sans alarme, les défenseurs frappent à demi-force au round 1. Sur la page du plan apparaît un bouton de lumières à deux états : `NO LIGHTS: UNSEEN, SOME GET LOST` (on ne vous voit pas et le coup du village au round 1 est plus faible, mais environ 30 % de vos hommes errent perdus dans le noir avant le combat) et les **torches** (+10 de moral, mais on vous voit). Le **feu de joie** du village éclaire l'une des routes.
- **Embuscade dans les buissons.** Si une route a des buissons, la moitié des défenseurs se cache et frappe une fois au round 1 : contre RUSH x1,3, contre VOLLEY x1, contre HOLD x0,4 ; la nuit la force de l'embuscade est x0,7. L'avertissement : `BUSHES! HOLD IS SAFEST IF AN AMBUSH WAITS`.
- **Incendie du champ (VB-2c).** Le bouton `BURN THE FIELD` n'existe que pour cinq villages ayant un champ près de la porte. La fumée dérive sous le vent et couvre une route (`SMOKE COVERS RIGHT`). Le matériel à eau des défenseurs réduit le feu de moitié ; un champ brûlé reste noir 20 minutes. Le maître d'équipage rapporte `HE BURNS THE FIELD` et `WITH TORCHES`.
- **Le capitaine sur les murs** (votre propre village, section 9.8) choisit avant le combat : **NONE / AMBUSH / BONFIRE / BURN**.

![](art/guide/v-night.png)

*Fig. 38. La nuit (`THE NIGHT BEFORE`) : sombre, des feux brûlent aux maisons et sur la route forestière, un feu de joie en bas à droite près de la forêt. Plaques OPEN et FOREST, une plaque rouge `QUICK STORM / BOSUN, 37 MEN. ODDS: GOOD`, en bas SPY 75 %, BRIBE GUARD 60 % (chances plus hautes la nuit).*

![](art/guide/v-plan-night.png)

*Fig. 39. Le plan d'assaut de nuit : LEFT 13, CENTRE 16, RIGHT 8. En bas à droite le bouton de lumières `NO LIGHTS: UNSEEN, SOME GET LOST` ; à la porte une plaque rouge `GUN` : le village a un canon de porte (9.4). Pour la route forestière la chance est `~40% UNSEEN` ; à gauche la plaque `SHIP IS SILENT`.*

### 9.4. Canons : le navire et le village (VB-2d)

- **Le navire au ponton.** Un bouton de la page du plan bascule entre `SHIP IS SILENT` et `SHIP FIRES FIRST` (première salve sur le village, appuyez `TAP: BROADSIDE`). La salve : la porte est deux fois moins bien défendue, un défenseur de moins, le moral du village −5, le canon de porte se tait. Le prix : les habitants se réveillent, butin −10 %. Le matériel à eau des défenseurs réduit aussi cette salve de moitié.
- **Le canon de campagne** (`FIELD GUN`) : un objet et quatre hommes ; il enfonce la porte, tire de la mitraille, brise la porte de la maison forte. Un round RUSH le fait taire. Il ne passe pas par la forêt.
- **Le canon de porte du village.** Certains villages tirent de la mitraille sur la porte au round 1. Une plaque rouge `GUN`, un bouton `GUN` ; il remplace l'embuscade et le feu de joie quand un capitaine commande sur les murs.
- **Les canons de la côte** (9.9) demeurent.

### 9.5. Renforts et siège (VB-2e)

- **Renforts.** Au premier coup de feu, le village envoie un coureur. Jusqu'à 8 vrais hommes arrivent des navires du propriétaire (à moins de 900 m) ou du village voisin (à moins de 2 km). Une plaque sur le champ : `RELIEF: 8 IN 2 ROUNDS` (3 rounds depuis un village lointain ; la nuit on les manque plus facilement : +1 round). **Appuyez sur la plaque** et votre groupe barre la route (une embuscade : la moitié des renforts meurent, le reste arrive un round plus tard, trois au plus rentrent chez eux).
- **Siège.** Le bouton **SIEGE** (`HUNGER FIGHTS FOR YOU`) avant l'assaut ; il vous faut au moins 80 % de la garnison en hommes et au moins 8. Des veilles de 15 secondes (au plus 12 : trois minutes). Les vivres du village : trois veilles plus une par point de richesse ; la faim baisse le moral de 3 ou 6, 5 % de la garnison déserte, un drapeau blanc est possible ; la caisse fond de 4 % par veille. Vous pouvez arrêter le siège : `BREAK OFF`, retourner au navire : `TO THE SHIP` (s'il est temps d'appareiller, le bouton devient rouge `SAIL … M!`), ou passer à l'assaut : `STORM > MAKE A PLAN`.
- **La réponse du village :** des renforts plus tard, une **sortie** (`SORTIE!`, avec un capitaine vivant toutes les trois veilles), des canons sur votre navire au ponton, les navires du propriétaire viennent à l'alarme. Un siège par débarquement. En Solo, le temps s'écoule sur l'écran du siège.

![](art/guide/v-siege.png)

*Fig. 40. Le siège (`SIEGE`) : en bas à gauche `FOOD: 4 WATCHES` et une barre `THEIR COURAGE` ; boutons `CHEST 100% / THEY HIDE GOLD` (la caisse est cachée), `TO THE SHIP / THE SIEGE GOES ON`, le vert `STORM > MAKE A PLAN`. En haut à gauche `BREAK OFF`, en bas à droite le compteur `WATCH 1, 14 S` ; vos hommes forment un cercle sur les trois routes.*

### 9.6. L'assaut rapide (VB-2a)

Sous QUICK STORM sont écrits le nombre d'hommes que prendra le maître d'équipage et les chances : **GOOD** (9 sur 10 ou plus), **EVEN** (environ deux tiers) ou **BAD** (en général une défaite). Touche **Q**.

- Le maître d'équipage répartit les hommes (1,6 fois plus que l'ennemi ne semble en avoir), mène la plus grande part à la porte (ou là où c'est plus faible, si un espion a vu la garde), prend un baril de poudre pour la porte et des haches pour les autres, croit le cri de leur capitaine trois fois sur quatre, propose des conditions avant la maison forte, et ramène les hommes aux chaloupes si les chances sont mauvaises.
- Le combat dure 15 à 25 secondes. **STOP** (rouge, à la place de READY) vous donne le commandement ; appuyer sur un style aussi. Dans votre propre combat, le bouton **BOSUN** le lui donne.
- L'assaut rapide est un peu moins bon qu'un bon plan mais ne pénalise pas : sur des centaines de combats d'essai, il gagne 91 à 100 %.

### 9.7. Espions, paille, révolte (VB-2f)

- **L'espion** (SPY, 40 d'or) reste **à l'intérieur** : sur la page du plan, vous voyez leur garde (`YOU SEE THEIR WATCH. YOUR SPY STAYS INSIDE`), et au combat une plaque dit quel style leur capitaine choisira : `YOUR MAN: "RUSH"`. Il dit vrai environ deux fois sur trois (67 %) ; s'il s'est déjà trompé, la plaque indique `WRONG 1X` ou `WRONG 2X` (combien de fois). S'il n'a rien entendu : `YOUR MAN HEARD NOTHING`. Si un **capitaine vivant** tient les murs, l'espion n'entend que le premier ordre du round.
- **Le contre-espion.** `WATCH FOR SPIES` (40 d'or) : un espion acheté ment toujours.
- **Mannequins de paille** (`STRAW`). Le propriétaire place des mannequins (35 % de la garnison, au moins quatre) sur la route visible la plus faible : l'espion est trompé. Au combat, la plaque `STRAW! 4 "MEN" ON THE CENTRE WERE DUMMIES`. Un village sans capitaine en utilise environ une fois tous les cinq jours.
- **L'informateur** (taverne, la 5e rumeur, 120 d'or ; 100 la nuit) : les mannequins ne vous trompent pas, pas d'alarme, les deux actions secrètes restent, une révolte réussit 20 % plus souvent.
- **Révolte** (`REVOLT`, 100 d'or) : la cinquième action secrète. Elle marche si le village a été pris de force ou par siège (moral plus bas de 15). Le message : `THE VILLAGERS RISE! … MEN HOLD THE SQUARE`. Chance 60 % la nuit, 35 % le jour, la faim ajoute jusqu'à 30 %, un informateur +20 %, un capitaine sur les murs la divise par deux. En cas de succès, un cinquième de la garnison tient la place, moral du village −6.

![](art/guide/v-spy-tried.png)

*Fig. 41. L'espion est envoyé : le bouton `SPY: TRIED` ; au-dessus la ligne `YOU SEE THEIR WATCH. YOUR SPY STAYS INSIDE` ; les nombres au-dessus des postes sont exacts (`3`, `8`, `1`). Le village Gonave south, de jour.*

![](art/guide/v-straw.png)

*Fig. 42. Round 2 au village Jamaica north : en haut la ligne rouge `STRAW! 4 "MEN" ON THE CENTRE WERE DUMMIES`. À droite la ville avec la forteresse. À gauche votre groupe sur la route forestière, en bas le choix du style.*

### 9.8. Votre village et sa défense (VB-1d…f, LAN-4)

Après une victoire s'ouvre la fenêtre de votre propre village sur le même champ : les hommes courent aussitôt à leurs postes. Commandes :

![](art/guide/phone-own-village.png)

*Fig. 43. Votre propre village (Jamaica north), téléphone. En haut `YOUR VILLAGE` et `SHIP 60 MEN` ; à gauche la caisse `CHEST 0 / 800 GOLD` et le revenu `+11.5 GOLD A MINUTE: MAIZE`, `+1 MAN EVERY 3 MINUTES` ; à droite `ARMS: THE ELDER CHOOSES` (AUTO, PIKES, MUSKETS, WATER). En bas : − et + pour la garnison (`GARRISON 22`, un curseur), six boutons de garde (AUT, EVE, GATE, SIDE, LEFT, RIGHT) et SAIL.*

- **Garnison :** − et + (maintenir : plus vite ; bouton droit : 10 à la fois), un curseur ; il n'y a pas de bouton APPLY : les hommes y vont d'eux-mêmes quand la main s'arrête.
- **La garde** (où placer les hommes) : EVEN 30/40/30, GATE 20/60/20, SIDES 40/20/40, LEFT 60/20/20, RIGHT 20/20/60 ; AUTO : l'ancien décide.
- **Équipement :** PIKES (x1,2 contre un assaut), MUSKETS (x1,2 dans votre propre salve), WATER (le feu et les grenades de l'ennemi comptent comme des haches). Tant que vous êtes loin, c'est l'**ancien (AUTO)** qui décide : avec 60 % de chances il remarque où va le plus d'hommes et place la garde là, avec 50 % il remarque feu ou grenades.
- **L'alarme.** Si un village de votre camp subit un débarquement, une fiche **ALARM** apparaît sur la mer : vous pouvez réarranger la garde avant le début du combat. Le village est défendu par **votre navire**, pas par l'allié le plus proche : le capitaine qui l'a pris y est inscrit. Lui seul décide (alarme, garde, armes, réponse aux conditions) ; s'il est parti, a coulé ou changé de pavillon, l'allié le plus proche le remplace un temps. Les navires du propriétaire viennent à l'alarme et pendant un siège (le bouton `TO THE SHIP` devient rouge).
- **Depuis les murs (LAN-4).** Vous êtes au ponton avec votre navire quand un ennemi arrive : le bouton **TO THE WALLS: I COMMAND**. Vous répartissez vous-même les hommes, choisissez les armes et, à chaque round, choisissez en secret un style (RUSH, VOLLEY, HOLD) ; le round se joue quand les deux ont choisi. Silence de 10 secondes : l'ancien donne l'ordre. La dernière maison : accepter les conditions ou se battre. **TO THE SHIP** vous ramène au navire.
- **Les conditions de l'ennemi** (20 secondes) : **ACCEPT** (le village est perdu, les hommes vont à votre village le plus proche, un quart de la caisse est à vous) ou **FIGHT ON** (un round d'assaut de la maison) ; silence = combat.
- Deux attaquants en même temps : celui qui a appuyé le premier sur START se bat ; le second attend et voit à qui est le tour. Après la victoire du premier, on peut attaquer sa garnison fraîche.
- Après un débarquement ennemi, le propriétaire a 12 secondes avant le début de l'assaut.

### 9.9. Villages de garde et canons de la côte

Un village sous pavillon a 2 à 3 canons légers qui tirent à 220 m ; un clic sur un canon tire dessus ou vous y mène. Aux passages étroits, les villages prélèvent un **péage** sur les marchands (80 d'or ou le feu).

![](art/guide/phone-plan.png)

*Fig. 44. Le plan d'assaut sur téléphone (le village Jamaica north). À gauche sur la plage vos groupes (`6` et `14`), signes : forêt `?`, falaises, `~13` à la porte. En bas : LEFT 6, MID 14 (`MID` au lieu de `CENTRE`, un mot plus court), le bouton de forêt `~60% PASS`, à droite les falaises `RIGHT: CLIFFS / NO WAY UP`. Plaques `SHIP IS SILENT`, `BURN THE FIELD / SMOKE COVERS RIGHT`, le vert START.*

---

## 10. Carrière : le capitaine libre (CR-0…2)

Le bouton **CAREER** de l'écran-titre. Vous ne servez personne. L'ancien Solo n'a pas changé.

**Départ :** un sloop, un demi-équipage, un peu d'or, l'un de trois ports au milieu de la carte, le pavillon hollandais neutre ; les ports (et les repaires de pirates) sont ouverts, il n'y a pas de but de combat.

![](art/guide/career-window.png)

*Fig. 45. La fenêtre CAREER de l'écran-titre : les règles (vous ne servez personne, tous les ports sont ouverts ; prenez des missions dans les ports ; une attaque inaperçue n'est pas un crime ; un navire perdu coûte la moitié de l'or ; la Carrière se sauvegarde seule dans ce navigateur) et les boutons NEW CAREER, LOAD FILE, BACK.*

![](art/guide/career-start.png)

*Fig. 46. Début d'une Carrière : un parchemin `YOUR CAREER BEGINS` (ouvrez un port avec l'icône (i) et prenez une mission à son tableau ; pas encore d'ennemis). Sous le drapeau des objectifs, la gazette (1) et une **étoile du capitaine** grise (pas de points). En bas à gauche la note `REPAIRING` : le navire est en réparation.*

**Sauvegarde :** automatique, toutes les 4 secondes et quand un téléphone cache la page ; mémoire séparée du Solo. Boutons de la fenêtre CAREER : **CONTINUE**, **NEW CAREER** (un second appui efface), **SAVE TO FILE** / **LOAD FILE** (transfert vers un autre appareil). Dans la pause **SAVE + QUIT**.

### 10.1. Qui est l'ennemi et la réputation (CR-0, CR-1)

Cinq camps : Angleterre, Espagne, France, les Hollandais, les pirates. Au début, paix avec tous.

| Ce que vous avez fait | Résultat |
|---|---|
| 1–2 coups sur un navire | avertissement CAREFUL, CAPTAIN |
| un 3e coup, abordage ou assaut d'un village | le camp devient ennemi : navires, ports, villages (s'il y a eu un témoin) |
| Vous avez répondu à qui a attaqué le premier ; frappé un renégat ou la cible d'une mission | rien |
| Changement de navire, aucun navire de ce camp à proximité (1500 m) | le nom est lavé |
| Mort | le nom est lavé, la moitié de l'or, un nouveau sloop |

![](art/guide-fr/d-witness.png)

*Schéma 8. Une nation n'apprend une attaque que par des témoins.*

À l'écran : **YOU WERE SEEN** (combien de navires, combien de temps) ou **NOBODY WILL TELL** ; des marques dorées **!** sur les témoins (trois au plus). Comment on vous nomme dans les ports : **FREE CAPTAIN** (pas d'ennemis), **RAIDER** (une nation), **PIRATE** (deux ou plus), **PIRATE HUNTER** (seulement des pirates), **OUTCAST** (pirates et une nation). Le nom n'est qu'un mot et ne change aucune règle. Une prise appartient à qui navigue dessus.

### 10.2. Expérience et compétences (CR-2, UI-10)

Les actes rapportent de la **renommée**, la renommée fait monter le **niveau** (10 en tout), chaque niveau donne **un point**. Neuf points vont à quatre compétences de cinq degrés : on ne peut pas tout prendre. Un point ne se reprend pas. Les compétences appartiennent à l'homme et survivent à la perte d'un navire.

![](art/guide/captain.png)

*Fig. 47. La fenêtre du capitaine (touche J ou l'étoile) : à gauche un portrait dans une cabine près d'une fenêtre (la plume, l'uniforme et la moustache changent avec le niveau et les compétences), à droite `FREE CAPTAIN, LEVEL 1`, `FAME 0 OF 50`, `0 POINTS TO SPEND` et quatre compétences : COMBAT (−2 % rechargement, −4 % dispersion, +3 % abordage), NAVIGATION (+3 % vitesse, +2 % virage, mieux contre le vent), TRADE (−5 % chantier et réparation, +5 % prises et missions), SURGEON (10 % des hommes perdus reviennent après un combat). Les boutons `1 POINT` sont gris : pas de points.*

![](art/guide-fr/d-captain.png)

*Schéma 9. Quatre compétences et les paliers de niveau.*

L'**étoile** près du drapeau des objectifs reste toute la Carrière : **grise** (pas de points), **dorée** (un point attend), **clignotante** là où le point peut être dépensé. On ne dépense les points **que dans un port de commerce (l'onglet CAPTAIN de la fiche du port) ou dans un village de votre camp** ; en mer, la fenêtre du capitaine ne fait qu'afficher les compétences. Le chirurgien agit après 45 secondes de calme et ne rend jamais plus qu'un équipage complet ; la prime de commerce est payée par la caisse du port, mais pas plus qu'elle ne contient. La renommée est aussi créditée pour ce qui a été fait dans une ancienne carrière.

![](art/guide/port-board-career.png)

*Fig. 48. Le BOARD du port de Tortuga (Carrière) : quatre missions : chasser un proscrit (brigantin Last Biscuit, 640 d'or), un éclaireur à Juventud north (910), un VIP à Leogane (190 d'or, 10 minutes) et « forcer le blocus » à Santo Domingo (700 d'or, 18 minutes, deux navires de guerre près du port).*

---

## 11. LAN et amis via Internet

- **Hôte :** `cd client && npm run serve` (sous Windows aussi le programme portable CaneSalt du zip). Les autres ouvrent l'adresse dans un navigateur et appuient sur LAN. La mer n'attend pas : **ni pause ni accélération**.
- **Le salon.** Entrez un nom et choisissez un pavillon (LAN-3) : **chaque capitaine a son pavillon**, pavillons différents = ennemis, pavillons égaux = alliés (deux lignes WITH YOU et AGAINST YOU). Si vous rejoignez une partie déjà en cours : d'abord le choix du pavillon (THE GAME IS ON: CHOOSE YOUR FLAG), puis SET SAIL. Le choix est mémorisé ; revenez avec le même pavillon et vous continuez sur votre navire ; changez-le et vous avez un nouveau sloop.

![](art/guide-fr/d-sides.png)

*Schéma 10. Les cinq pavillons du LAN. Rouge : le renégat « seul contre tous » ; deux renégats sont aussi ennemis l'un de l'autre.*

- **Amis via Internet (MOB-5).** L'hôte ouvre le jeu par un tunnel (instructions : `tailscale-funnel-ru.md`). L'invité reçoit un lien avec un **code d'invitation** : six caractères après `#`. Chaque joueur reçoit sa propre clé ; les requêtes trop fréquentes sont limitées ; les instantanés du monde sont envoyés à chaque joueur séparément, les navires lointains se mettent à jour deux fois par seconde. La page d'administration est fermée aux invités du tunnel.
- **Sommeil et retour (MOB-5).** Si un téléphone s'endort ou perd la connexion plus de 5 secondes, le jeu affiche `LINE LOST / CONNECTING...`, et au retour `BACK ABOARD. HULL -18%` (combien de coque a été perdue pendant l'absence).
- **Signes aux amis (MOB-5).** La touche **N** (sur téléphone un nuage avec `!`) ouvre de courts signes : `HIT HER`, `HELP`, `FOLLOW ME` ; les alliés les voient au-dessus de votre navire.
- Vous apparaissez à distance les uns des autres (sur une grande carte à partir de 2,5 km). Noms : un allié est jaune, un ennemi rouge.
- Le perdant reçoit un nouveau sloop après 30 secondes, loin du vainqueur.
- **Missions et rumeurs :** plusieurs capitaines peuvent prendre une mission, le premier est payé (au tableau `(RACE: BEN)`) ; deux peuvent acheter une rumeur : même cible et même carte, le premier gagne. L'hôte cache les caisses et les styles des bots.
- **Abordage et villages entre humains :** les deux planifient en secret, la vague part quand les deux sont prêts ; celui qui se tait 30 secondes voit le maître d'équipage se battre pour lui. Le village est défendu par son capitaine depuis les murs (voir 9.8).
- **Réglages** (son, zoom, minicarte, taille des lettres, garde préférée, AUTO d'abordage et autres) mémorisés dans le navigateur.
- Le bouton **LAN** est petit en bas de l'écran : journaux, SEND MY LOG NOW, NEW SEA (deux fois). Il se cache sous les écrans d'abordage et de village.
- Un marchand à la vitesse LAN attend une escorte en retard jusqu'à 3 minutes.
- La Carrière est réservée au Solo.

---

## 12. Touches et commandes tactiles

### Ordinateur

| Touche / souris | Action |
|---|---|
| **A / D** (flèches) | barre, annule le cap et la route |
| **W / S** | plus / moins de voiles (maintenu = pédale) |
| **5 6 7 8 9 0** | manœuvres du timonier (ST-3) : 80 M, 140 M, 250 M, STERN, RUN, STOP ; il faut une cible sur la fiche (section 3.4a) |
| **CTRL / ⌘ + clic** | route vers un point ; **+ SHIFT** ajoute un point ; sur un ennemi : chasse |
| **Clic sur un ennemi** | un tir (dans l'arc) ou un cap pour se rapprocher |
| **Double clic** | une bordée vers un point |
| **SHIFT + clic** | un tir soigné |
| **Clic droit** | un tir d'un seul canon |
| **Q / E** | bord gauche / droit ; **ESPACE** l'avant (**SHIFT+ESPACE** l'arrière) |
| **TAB / SHIFT+TAB / B** | TAB : GOALS ; **SHIFT+TAB** : MESSAGES ; **B** : AIMED / SIDE |
| **1 / 2 / 3** | boulet / boulets ramés / mitraille |
| **G** | abordage, débarquement, fouilles, chaloupes hors d'un haut-fond |
| **C** | appeler les amis ; **N** : signes aux amis (avec des alliés) |
| **M** | carte (ORDERS dedans) |
| **J** | blessure : réparer la suivante d'abord ; en Carrière ouvre aussi la fenêtre du capitaine |
| **R / F** | canons plus haut / plus bas (aussi **+ / −**) |
| **I** | fiche du navire (améliorations du chantier) |
| **U** | fiche du port |
| **K** | fanaux |
| **T** | temps x1 / x2 / x4 (près d'un ennemi x1) |
| **V**, molette | longue-vue, zoom |
| **CTRL + molette** | taille des lettres (SMALL / NORMAL / LARGE) |
| **P / Y / L / O / H** | fenêtre d'économie, vitesses des navires, sauver le journal, son, aide |
| **ESC** | ferme la fiche, puis le message ; puis la fenêtre, la carte, la pause |
| Aux écrans de combat | **1 2 3** styles, **Q W E** places des hommes, **Entrée** READY, **4** AUTO ; au village **Q** QUICK STORM, **R V H** styles |

Curseur : un **réticule** = un clic tirera, une **barre** = un clic fixera un cap (avec CTRL), une **flèche** = une fenêtre est ouverte.

### Téléphone et tablette (MOB-1…5)

Tenez le téléphone **en travers** ; en portrait le jeu demande de tourner l'écran. L'interface passe seule entre deux modes et revient : en **combat** quand un ennemi est à moins de 450 m, retour à 600 m ou après 8 secondes de calme.

- **Navigation.** À gauche le cercle de mouvement (barre et voiles), en bas à droite un bouton d'action rond : **PORT**, **LAND** ou **BOARD** (selon le lieu) ; près du quai l'icône (i) de la fiche du port ; à droite la longue-vue et l'horloge. La minicarte est toujours en haut.
- **Combat.** À gauche le cercle de mouvement et le bouton **HELM** (section 3.4a) ; à droite le **joystick de tir TURN** (section 3.5) ; en bas la fiche de la cible.
- **Un toucher ne dirige rien.** Seul un toucher long (0,6 s) fixe un cap. La chasse seulement par le bouton CHASE de la fiche de la cible. En combat la caméra garde les deux navires dans le champ (échelle 0,67).
- **Le menu.** Un bouton à trois barres (un chiffre rouge : combien de non lus) ouvre huit carrés : **GOALS**, **LOG** (messages), **CAPTAIN** (gris en Solo), **SHIP**, **ORDERS**, **FRIENDS**, **LAMPS**, **SOUND** ; en bas RESUME, `a:A` (taille des lettres), MORE, END (en Carrière QUIT). De courtes bandes de messages (`PRIZE SOLD +1240`) remplacent les longs parchemins.
- Deux doigts zooment ; un pincement à l'abordage rapproche les navires jusqu'à x3.
- **Icône sur l'écran d'accueil :** on peut ajouter le jeu avec l'icône `Cane & Salt` ; il s'ouvre alors sans barre de navigateur.

![](art/guide/title-phone.png)

*Fig. 49. L'écran-titre sur téléphone (844×390) : boutons CAREER, SOLO, LAN, ARENA, HOW sur une ligne. Avant l'appui, la ligne `TAP TO SET SAIL` est à leur place.*

![](art/guide/sides-phone.png)

*Fig. 50. Choix du camp sur téléphone : les mêmes PIRATE, NAVY, RENEGADE, RANDOM et BACK dans le coin.*

![](art/guide/phone-sea.png)

*Fig. 51. Navigation sur téléphone. À gauche le cercle de mouvement (flèches), en haut à gauche boussole et vitesse, `HEADWIND` en rouge ; à droite la longue-vue et l'horloge, le menu avec un « 2 » rouge (non lus), la minicarte. Une flèche rouge au bord supérieur montre un navire lointain et sa distance (`631 M`).*

![](art/guide/phone-menu.png)

*Fig. 52. Le menu du téléphone : huit carrés GOALS, LOG (« 2 » rouge), CAPTAIN (gris), SHIP, ORDERS, FRIENDS, LAMPS, SOUND ; en bas RESUME, `a:A`, MORE, END.*

![](art/guide/board-phone.png)

*Fig. 53. L'abordage sur téléphone (844×390). En haut : vos hommes (`YOU 60`), `1/4` (la vague), à droite la fourchette des hommes ennemis `~27-63` et les barres de moral. Au milieu deux navires et une plaque blanche avec le cri. En bas : le carré BOARD (places des hommes, maître d'équipage), trois styles RUSH, VOLLEY, HOLD et READY?. Le bouton à trois barres à gauche de la ligne ouvre le menu du combat.*

---

## 13. Aspect et interface

- **Style.** Vue de dessus, gros pixels, polices Press Start 2P et Silkscreen. Les écrans de combat (village, abordage) sont dessinés par pas d'échelle entiers et restent nets à toute taille de fenêtre.
- **La rangée d'icônes du haut :** son, carte, longue-vue, fanaux, fiche du navire, horloge. Dessous à gauche le pavillon et la gazette (en Carrière aussi l'étoile du capitaine).
- **En bas à gauche :** une boussole avec le vent, la vitesse, **quatre marques de voiles**, la coque, la note du timonier (`AUTO`, `COURSE 147`, `HEADWIND - TACKING`), au-dessus les boutons HELM. **En bas au centre :** les canons (un cercle chacun), la rangée de blessures, les emplacements de munitions, le numéro de version. **En bas à droite :** la minicarte et le cadran.
- **La carte (M) :** îles, ports avec pavillons, villages, prises (vert), trouvailles, cercles de trésor, météo, légendes, la route, épingles de missions.
- **Fenêtres** d'un même style (parchemin à croix dorée) : MESSAGES, GOALS, ORDERS, fiche du navire, cible, port, taverne, chantier, capitaine. Dans le coin des fenêtres l'icône de taille des lettres (`aAA`), commune à tout le jeu.
- **Saison.** Aux jours de Noël il neige au nord et des guirlandes ornent les navires et la fenêtre de pause.

---

## 14. Ce que nous demandons de tester

1. **Manœuvres ST-3 :** les six boutons HELM (touches 5–9 et 0) : est-il clair ce que fait chacun ; ce qui se passe quand on touche la barre et les voiles ; RUN contre un navire de même vitesse ; STERN et bordées d'enfilade ; HELM sur téléphone.
2. **Taille des lettres UI-11 :** SMALL / NORMAL / LARGE sur ordinateur, téléphone et iPad : les mots tiennent-ils, du texte est-il coupé (surtout la taverne et la liste des vendeurs en NORMAL sur 1280×720), comment marchent CTRL+molette et deux doigts.
3. **Villages :** terrain (plaques OPEN, BUSHES, FOREST, CLIFFS), le sentier forestier et la chance `UNSEEN`, nuit et lumières, embuscade, incendie du champ, canon du navire et canon de campagne, renforts et route barrée, siège (vivres, sortie, drapeau blanc), l'espion et la plaque `YOUR MAN`, mannequins, l'informateur, révolte ; est-il clair **sur quoi appuyer et pourquoi**.
4. **Votre propre village :** garde, équipement, AUTO, alarme, `TO THE WALLS`, revenu des exploitations, siège de votre village.
5. **Carrière (CR-0…2) :** départ, sauvegarde et chargement d'un fichier, l'étoile du capitaine (grise, dorée, clignotante), l'onglet CAPTAIN, points seulement dans un port ou un village de votre camp, témoins (YOU WERE SEEN, marques !), noms de réputation, effets des compétences, le chantier.
6. **Abordage :** le cri et les cartes de style sont-ils clairs, places des hommes et maître d'équipage, rançon (RANSOM / GOLD : 50 / 75 / 100 %), AUTO, STRIKE et LEAVE ; sur téléphone les boutons et le zoom des doigts ; sons et animation.
7. **Blessures et tir d'enfilade :** le signe RAKE, les cônes, blessures (feu, voie d'eau, gouvernail, mât), ordre de réparation, touche J.
8. **Missions spéciales (MIS-1) :** forcer le blocus, le prendre vivant, délivrer un village ; agent et éclaireur ; chasse ; épopées.
9. **La taverne :** tables, rumeurs, l'informateur, prix de nuit, GIVE IT UP, sortie vers la fiche du port.
10. **Ordres au timonier :** CAREFUL, KEEP THE ROUTE, HUNTER ; le navigateur NAV-1 (contourne-t-il les autres navires), navigation sans fanaux.
11. **Téléphone (MOB-1…5) :** les modes « navigation » et « combat » (sans scintillement à la frontière 450 / 600 m), le menu à huit carrés, le joystick de tir (FULL, AIM, MANUAL), un toucher long pour le cap, la minicarte, l'icône d'écran d'accueil.
12. **LAN et Internet :** choix du pavillon, humains qui se battent entre eux, assaut et défense de villages, abordage entre deux humains, le code d'invitation, sommeil et retour d'un téléphone (`LINE LOST`, `BACK ABOARD`), signes aux amis.
13. **Haut-fond :** le bouton des chaloupes après 15 s.
14. **Les anciennes choses :** trouvailles, nuit, météo, trésor, légendes, ports, argent.

**Comment signaler une trouvaille.** Indiquez : appareil et navigateur, numéro de version (par exemple `ST-3`), ce que vous avez fait, ce que vous attendiez et ce que vous avez vu. Joignez le **journal de combat** (touche **L** ; en LAN le bouton SEND MY LOG NOW ; il contient désormais des rapports de combat, REPORTS OF THE FIGHTS) et, si possible, une capture d'écran.

---

## 15. Limites connues

- Tout n'a pas été testé sur de vrais téléphones, iPad et en Wi-Fi : surtout la taille des boutons, les gestes, les sons et le LAN sur plusieurs appareils. Les images de ce document ont été prises sur ordinateur dans des fenêtres de 1280×720 et 844×390 (téléphone, avec tactile), pas sur de vrais appareils.
- **Taverne :** à la taille de lettres NORMAL sur un écran 1280×720 la liste des vendeurs de rumeurs dépasse le bas de la fenêtre ; en SMALL elle est entièrement visible. L'embauche d'un équipage, la mission du gouverneur et la réputation par nation sont reportées ; les bots n'achètent pas de rumeurs.
- **Abordage :** un capitaine vivant en LAN ne crie pas encore ; un duel entre humains se joue en secret. Le feu et les requins ne sont qu'à l'écran, les règles les ignorent.
- **Manœuvres (ST-3) :** RUN n'échappe pas à un poursuivant de même vitesse ; les manœuvres ne sont vérifiées côté développeur que contre un seul ennemi.
- **Blessures :** pour deux navires qui se frottent, il peut y avoir beaucoup de collisions (la cause est recherchée).
- **Carrière :** Solo seulement ; ni escadre ni gouverneur (CR-3, CR-4) ; on ne peut pas tirer les témoins dans un canot par un choix séparé ; pas de soupçon comme état.
- **Chantier :** les améliorations des autres ne se voient pas dans la longue-vue ; pas de canons spéciaux ni de nom du navire.
- **Villages :** rien ne se vend dans les villages contre de l'or ; un siège par débarquement ; pas de débarquements séparés des chaloupes.
- **Téléphone :** la prédiction du mouvement de votre propre navire (MOB-6) n'est pas faite ; par le tunnel pour les amis sur Internet il peut y avoir du retard.
- Un cap par clic est droit et ne contourne pas la terre (une route de la carte, si). Missions : pas d'escorte ni de chasse au proscrit parmi les objectifs Solo.
- Les comptoirs hollandais dans les ports (E2-5) ne sont pas faits : la bourse hollandaise est commune.
- Certaines fenêtres (le tableau « objectif atteint » en LAN) n'ont ni `a:A` ni défilement.
- **Langue :** l'interface du jeu est encore en anglais (des fichiers de traduction RU et FR du jeu sont préparés à part et pas encore reliés au jeu) ; ce document existe en russe, anglais et français.
- Les images des trouvailles, du trésor et des légendes (section 6) n'ont pas encore été refaites.

---

## 16. Historique du document

| Date | Version du jeu | Changement |
|---|---|---|
| 18.12.2026 | LS-4 | la première version du guide |
| 21.12.2026 | HC-3 | légendes, tableau des missions, gazette, fenêtres de messages, tir visé, cap par clic |
| 22.12.2026 | HC-5 | QB-1 : fanaux, éclairs, paie des missions ; CHASE ; le bouclier de l'interface |
| 25.12.2026 | VB-2a | captures de la version actuelle ; Carrière et compétences, chantier, taverne, missions spéciales, nouvel abordage, bataille de village et assaut rapide, blessures et tir d'enfilade, ordres au timonier, pavillons en LAN, nouveau titre ; e-mail en pied de chaque page |
| 27.12.2026 | ST-3 · UI-11 | **toutes** les captures refaites en version ST-3 et vérifiées avec les légendes ; nouvelles sections : manœuvres du timonier (3.4a), taille des lettres, joystick de tir, téléphone (MOB-1…5), villages VB-2b…2f (terrain, nuit, feu, canons, renforts, siège, espions, mannequins, révolte), l'informateur à la taverne, l'étoile du capitaine (UI-10), invités d'Internet ; images impossibles à refaire retirées ; versions anglaise et française du guide |

> **Règle de développement :** après chaque étape nous mettons à jour la section concernée et ajoutons une ligne à l'historique. **À propos des traductions :** les schémas (`art/d-*.png`) sont construits par `tools/guide_diagrams.py` à partir du dictionnaire `TEXT` par langue (`ru`, `en`, `fr`) ; les captures ne montrent que le texte du jeu (encore anglais). Les fichiers de traduction du jeu lui-même sont dans `docs/translations/`.

---

© 2026 AZap · lexdev101 [at] gmail.com
