# 12 · Le vaisseau

Vous êtes le dernier pilote, et une ville entière compte sur vous. Il faut tenir trois minutes.

![Le vaisseau](images/1.jpg)
![Le vaisseau](images/2.jpg)

**Technique :** three.js · **Durée :** ≈ 1 h, corrections comprises

## Jouer

Ouvrez `index.html` dans Chrome ou Edge. Rien à installer, pas besoin d'Internet.

**Commandes :** la souris pour viser et se diriger, clic ou espace pour tirer.

Pour reconstruire `index.html` depuis le code source :

```bash
cd _source
npm install
npm run build
```

## Les fichiers

| Fichier | Rôle |
|---|---|
| `_source/game.js` | Le jeu : trajectoire, ennemis, géant et fins |
| `_source/env.js` | La planète, les anneaux et le soleil |
| `_source/mega.js` | La ville et le géant |
| `_source/ships.js` | Les vaisseaux |
| `_source/fx.js` | Les explosions, les tirs et le rayon |
| `_source/audio.js` | La musique et les sons, synthétisés |
| `_source/outils/construire.mjs` | Rassemble tout dans `index.html` |

## Mes demandes à Opus

### La demande

<details>
<summary>Lire le texte complet</summary>

> Fais-moi un jeu de vaisseau spatial en 3D avec des tirs, en three.js, dans un seul fichier index.html. Les images doivent couper le souffle.
>
> LE JEU : je suis le dernier pilote qui protège une ville suspendue dans les anneaux d'une planète géante. Un seul but : la défendre jusqu'à l'arrivée des renforts, trois minutes. On vise à la souris, le vaisseau suit, on clique pour tirer. Trois vagues, puis un ennemi gigantesque qui sort de l'ombre de la planète.
>
> LA PROGRESSION : la première vague est très facile, les ennemis sont lents et bien visibles. Un débutant arrive au grand ennemi à sa deuxième ou troisième partie. Chaque ennemi détruit donne une vraie satisfaction : éclat, débris qui tournent, onde de lumière, son grave. Trois ennemis à la suite : le temps ralentit une demi-seconde.
>
> LE DÉCOR : une planète immense aux nuages qui bougent, des anneaux faits de milliers de blocs de glace entre lesquels on slalome, une nébuleuse, un soleil qui passe derrière la planète, et la ville avec ses milliers de lumières. On doit sentir l'échelle : tout petit vaisseau, monde gigantesque.
>
> LE VAISSEAU : une forme originale et élégante, belle de près, avec des matières crédibles, des réacteurs vivants, et des traces de combat qui apparaissent.
>
> LA FIN : silence, puis les renforts arrivent par centaines, comme une pluie d'étoiles.
>
> LE PLUS IMPORTANT : on comprend en 3 secondes, sans rien lire. Le jeu s'ouvre directement dans l'action, sans menu et sans réglages. À l'écran, trois informations au maximum. À la fin : le score, le record, et un seul bouton « Rejouer ». Un débutant s'amuse dès la première minute.
>
> LE SON : tirs puissants, réacteurs, explosions sourdes, la voix du contrôle affichée en très courtes phrases, et une musique originale qui monte à chaque vague.
>
> Rien d'emprunté : aucun nom, personnage, vaisseau, créature, logo ou musique d'un film ou d'un jeu existant. Tout est créé par le code, rien n'est téléchargé dans le jeu. Il est en français et reste fluide sur une carte graphique Intel Iris Xe.
>
> Travaille avec 5 agents, environ 1 h 30. Montre-moi ce dont tu es vraiment capable : joue toi-même à ton jeu, regarde tes propres images en grand, critique-les comme un directeur artistique et améliore-les au moins 3 fois avant de me livrer. Soigne particulièrement ce qui rate le plus souvent : les personnages qui ressemblent à des jouets, la fumée en boules de coton, les textures floues, les sons pauvres.
>
> QUAND LE JEU EST FINI, fais aussi vaisseau.mp4 pour ma vidéo YouTube : 1920x1080, 60 images par seconde, environ 40 secondes, avec le vrai son du jeu. Une vraie partie jouée par un pilote automatique, image par image : le départ de la ville, le slalom dans les anneaux, une vague détruite avec le ralenti, l'arrivée du géant, sa destruction, les renforts. Aucun texte ajouté. Volume autour de -14 LUFS. Vérifie qu'il n'y a ni image figée ni saccade.

</details>

### La correction

<details>
<summary>Lire le texte complet</summary>

> Le jeu est excellent : ne change ni les images, ni le vol, ni les combats, ni la musique. Un seul défaut me gêne.
>
> LA VOIX À LA RADIO : on entend parfois quelqu'un parler, mais ce n'est pas du français, c'est une langue inventée. On cherche à comprendre, et ça casse l'ambiance.
>
> 1. Copie d'abord index.html en index_avant.html et vaisseau.mp4 en vaisseau_avant.mp4. Ne les modifie plus ensuite.
> 2. Supprime complètement cette voix synthétique. À la place, chaque message du contrôle est annoncé par un vrai son de radio : un clic, un court grésillement, un petit bip, puis le clic de fin. Discret et crédible. Jamais rien qui ressemble à une voix ou à une syllabe.
> 3. Les messages écrits restent en français. Vérifie qu'ils se lisent bien pendant l'action : assez grands, bien contrastés, affichés assez longtemps.
> 4. Vérifie aussi que le son démarre dès le premier clic du joueur, et que rien d'important ne se passe en silence avant.
> 5. Pour vaisseau.mp4, ne refilme pas les images, elles sont parfaites : recalcule seulement le son complet, sans la voix, avec exactement le même calage, et remplace la piste audio. Volume autour de -14 LUFS, sans saturation.
>
> Vérifie le résultat en vrai avant de me le rendre. Ne publie rien, travaille uniquement dans ce dossier.

</details>
