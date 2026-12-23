# 08 · La Course

Vous êtes chauffeur de taxi à Marseille, et votre client a un train dans quatre-vingt-dix secondes.

![La Course](images/1.jpg)
![La Course](images/2.jpg)

**Technique :** three.js · **Durée :** ≈ 2 h 30, corrections comprises

## Jouer

Ouvrez `index.html` dans Chrome ou Edge. Rien à installer, pas besoin d'Internet.

**Commandes :** flèches ou ZQSD pour conduire, espace pour le frein à main, Entrée pour rejouer.

Pour reconstruire `index.html` depuis le code source :

```bash
npm install
node tools/build.mjs
```

## Les fichiers

| Fichier | Rôle |
|---|---|
| `src/core/physics.js` | La conduite. Les réglages sont réunis dans `REG` |
| `src/core/camera.js` | La caméra |
| `src/actors/coupe.js` | Le taxi, notre propre coupé blanc |
| `src/world/` | Le port, les ruelles, la corniche, la gare |
| `src/audio/` | La musique et les sons, synthétisés |

## Mes demandes à Opus

### La demande

<details>
<summary>Lire le texte complet</summary>

> Fais-moi un jeu en three.js, dans un seul fichier index.html : LA COURSE. Un taxi, Marseille, un client très en retard.
>
> Le jeu : je conduis un taxi. Un client saute dedans : « La gare ! J'ai un train dans 90 secondes ! » Et on fonce à travers Marseille. Un seul but : arriver avant la fin du chrono.
>
> LE PLUS IMPORTANT : on comprend en 3 secondes, sans rien lire. Le jeu s'ouvre directement au bord du trottoir : le client court, saute à l'arrière, la portière claque, le chrono démarre, on part. À l'écran, seulement trois choses : le chrono en gros, la vitesse, et une grande flèche qui montre la route. Flèches, ZQSD ou WASD pour conduire, Espace pour déraper. Pas de menu, pas de réglages.
>
> LA VILLE, dans l'ordre : le Vieux-Port au soleil avec ses bateaux et ses étals de poisson, les ruelles colorées et très étroites du vieux quartier avec le linge aux fenêtres, une grande descente en escaliers où le taxi s'envole, la corniche au bord de la mer, les calanques blanches et l'eau turquoise, un tunnel, puis la remontée vers la gare en haut d'un immense escalier. La basilique dorée sur sa colline se voit de partout et sert de repère. Lumière du sud : ciel très bleu, pierre blanche, ombres franches, mer qui scintille, puis coucher de soleil à l'arrivée. Une ville inventée dans l'esprit de Marseille : pas de bâtiment contemporain connu, pas de stade, pas de marque, pas de publicité réelle.
>
> LE TAXI : une voiture entièrement inventée, belle, un peu ancienne, avec du caractère, blanc cassé et bleu ciel, un lumineux TAXI sur le toit. Aucune marque, aucun modèle réel. C'est un clin d'œil à l'esprit des comédies de poursuite françaises : on n'y reprend aucun titre, aucun personnage, aucune voiture, aucune réplique ni musique d'un film existant.
>
> LE PLAISIR :
> - Frôler une voiture, déraper dans un virage ou réussir un saut donne des secondes en plus : « +2 s » en grand, avec un beau son. C'est ce qui rend le jeu addictif.
> - Les raccourcis se voient : une rampe, un marché, une ruelle.
> - La ville réagit : les joueurs de pétanque sautent sur le côté, les mouettes s'envolent, les cageots d'oranges explosent, les parasols volent. On ne peut jamais blesser personne : tout le monde s'écarte toujours à temps, c'est drôle et léger.
> - Le client commente dans de petites bulles courtes, avec l'humour marseillais : « Oh fada ! », « Doucement, peuchère ! », « Mon chapeau ! ». Jamais vulgaire.
> - La surprise : une sardine géante bouche l'entrée du port. On passe par-dessus en utilisant un bateau comme tremplin.
> - L'arrivée : le taxi monte le grand escalier et s'arrête en dérapage devant la gare. Le client descend, tout décoiffé, et voit son train. Écran de fin : le temps restant, le record, une photo souvenir du meilleur saut, et un seul bouton « Rejouer ».
>
> LA CONDUITE : facile, souple, une vraie sensation de vitesse. On ne reste jamais bloqué contre un mur. Un débutant arrive à la gare à sa deuxième ou troisième partie. Le jeu est en français et reste fluide sur une carte graphique Intel Iris Xe.
>
> L'IMAGE d'abord : matières soignées, reflets du ciel sur la carrosserie, mer vivante, ombres nettes, poussière et fumée de pneus. Et le SON : un moteur crédible qui change avec le régime, les pneus, les cigales, les mouettes, le vent, et une musique originale entraînante, dans un esprit méditerranéen. Tout est créé par le code, rien n'est téléchargé.
>
> Travaille au moins 1 heure avec 5 agents. Montre-moi ce dont tu es vraiment capable : joue toi-même à ton jeu, regarde tes propres images, critique-les comme un directeur artistique et améliore-les au moins 3 fois avant de me livrer.
>
> QUAND LE JEU EST FINI, fais aussi course.mp4 pour ma vidéo YouTube : 1920x1080, 60 images par seconde, environ 35 secondes, avec le vrai son du jeu. Une vraie partie jouée par un pilote automatique, image par image : le client qui saute dans le taxi, le Vieux-Port, les ruelles, le grand saut des escaliers, la sardine géante, la corniche, l'arrivée à la gare. L'interface du jeu reste à l'écran, aucun texte ajouté. Volume autour de -14 LUFS. Vérifie qu'il n'y a ni image figée ni saccade.

</details>

### La correction

<details>
<summary>Lire le texte complet</summary>

> Le jeu est très beau et très drôle : garde l'image, la ville, le client, ses répliques et le parcours. J'y ai joué. Trois choses à changer, et à fond : la direction, la musique et la voiture.
>
> AVANT DE COMMENCER : copie index.html en index_avant.html et course.mp4 en course_avant.mp4. Ne les modifie plus ensuite.
>
> 1. LA DIRECTION EST BEAUCOUP TROP BRUSQUE
> Au clavier, le taxi pivote d'un coup à gauche ou à droite, et les virages ne sont pas agréables. Mesuré sur stepCar : une demi-seconde d'appui fait tourner la voiture de 26° à 120 km/h affichés, et de 43° à 67 km/h. C'est trop, trop vite.
> Ce que je veux sentir : une vraie voiture un peu lourde, souple, qui entre dans le virage, s'appuie, et en ressort.
> - Un petit appui corrige à peine la trajectoire. Un appui long prend un vrai virage. Entre les deux, c'est progressif : les roues avant se braquent peu à peu, puis reviennent doucement au centre.
> - Plus on va vite, plus la direction est calme. Vers 120 km/h affichés, une demi-seconde d'appui doit donner autour de 12 à 14°, et une touche très brève presque rien.
> - On doit quand même pouvoir prendre TOUS les virages du parcours, ruelles comprises, sans toucher les murs, en appuyant longtemps ou en freinant un peu. Règle les deux ensemble.
> - Aucun zigzag : quand on lâche la touche, la voiture se stabilise tout de suite.
> - Le poids se voit : la carrosserie penche dans le virage, l'arrière s'écrase à l'accélération, les roues avant tournent visiblement.
> - La caméra suit avec un léger retard, tout en douceur, et regarde un peu vers l'intérieur du virage. Jamais d'à-coup.
> - Le dérapage à l'Espace reste facile, long, et se rattrape bien.
> Teste comme un vrai joueur au CLAVIER : touches tout ou rien, avec un temps de réaction humain, pas avec un pilote automatique parfait. Fais au moins 3 passes de réglage et donne-moi les angles mesurés avant et après. Un débutant doit toujours arriver à la gare à sa deuxième ou troisième partie.
>
> 2. UNE NOUVELLE MUSIQUE, QUI DONNE ENVIE DE FONCER
> La musique actuelle est trop sage. Je veux l'énergie d'une grande course-poursuite de comédie d'action : du surf rock oriental, explosif, avec un groove hip-hop.
> - Environ 155 à 165 à la noire. Guitare électrique surf jouée en trémolo très rapide, en aller-retour, avec une grosse réverbération à ressort. Gamme orientale (mi phrygien dominant).
> - Trompettes et cuivres qui répondent à la guitare par coups courts. Basse ronflante, batterie lourde et sèche, claps sur 2 et 4, darbouka en dessous.
> - Un riff principal simple, qu'on retient dès la première écoute, puis un refrain plus grand, puis une cassure.
> - La musique suit le jeu : pendant un grand saut elle se coupe presque, et elle repart en force pile à l'atterrissage. Dans les 15 dernières secondes, elle monte d'un cran. À l'arrivée, une vraie fin.
> - Le son doit être large et puissant, pas un petit son de synthé : distorsion, compression, réverbération, stéréo. Travaille surtout le timbre de la guitare et des cuivres.
> TRÈS IMPORTANT : la mélodie et le riff sont 100 % originaux. Ne reprends, n'imite ni ne cite aucun morceau existant, aucun air traditionnel connu, aucune musique de film. On garde l'énergie du genre, jamais les notes. Vérifie-le en comparant ton riff aux airs les plus connus du genre, et change-le s'il en rappelle un.
> Le moteur, les pneus et les voix restent bien audibles par-dessus.
>
> 3. UNE AUTRE VOITURE, BLANCHE
> Je n'aime pas le style de la voiture bleue : trop voiture de dessin animé. Je veux une voiture BLANCHE, crédible, élégante et nerveuse, qu'on aurait envie de conduire. Des proportions réalistes, des lignes simples et tendues, des détails soignés : joints de portes, phares, jantes, rétroviseurs, intérieur, reflets.
> Construis UNE seule voiture, la meilleure : un coupé fastback sportif, long capot, arrière fuyant, bas et large, posé sur de belles roues. Carrosserie blanche, un seul fin liseré bleu ciel, un lumineux TAXI simple et bien lisible de face, de dos et depuis la caméra du jeu, la plaque « VI 13 TE ». Pas de grand numéro, pas de flammes, pas de dessin sur les portières. Tout est inventé : aucune marque, aucun modèle réel, aucune ressemblance avec une voiture de film.
> Critique-la comme un designer automobile et améliore-la au moins 3 fois, en la regardant de près : de trois quarts avant, de trois quarts arrière, de profil, et depuis la caméra du jeu en pleine course.
>
> PETIT DÉTAIL : sur le tremplin du bateau, juste avant la sardine, le taxi a l'air de flotter, avec son ombre décollée des roues. Vérifie que les roues touchent bien le bois jusqu'au saut.
>
> QUAND TOUT EST BON : refais index.html et course.mp4 (1920x1080, 60 images par seconde, environ 35 secondes, même déroulé, avec la nouvelle voiture et la nouvelle musique, autour de -14 LUFS). Regarde toi-même la vidéo et écoute-la par l'analyse avant de me la livrer : ni image figée, ni saccade, ni saturation. Ne publie rien, travaille uniquement dans ce dossier.

</details>
