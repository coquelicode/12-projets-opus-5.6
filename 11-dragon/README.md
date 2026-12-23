# 11 · Le dragon

Vous êtes un dragon, en pleine nuit, au-dessus de l'Auvergne. Cinq volcans endormis, et jusqu'au lever du soleil pour les réveiller.

![Le dragon](images/1.jpg)
![Le dragon](images/2.jpg)

**Technique :** three.js · **Durée :** ≈ 2 h, corrections comprises

Inspiré d'[un jeu de Leo](https://x.com/Leo_Elory/status/2133653990613143603). Son code n'est pas repris ici.

## Jouer

Ouvrez `index.html` dans Chrome ou Edge. Rien à installer, pas besoin d'Internet. Le premier clic réveille le dragon.

**Commandes :** la souris pour se diriger, clic ou espace pour cracher le feu.

Ajoutez `?auto` à la fin de l'adresse pour regarder l'ordinateur jouer.

Pour reconstruire `index.html` depuis le code source :

```bash
npm install
node tools/build.mjs
```

## Les fichiers

| Fichier | Rôle |
|---|---|
| `src/` | Le code source du jeu |
| `tools/build.mjs` | Rassemble tout dans un seul fichier |
| `tools/film.mjs` | Filme le jeu, image par image |

## Mes demandes à Opus

### La demande

<details>
<summary>Lire le texte complet</summary>

> https://x.com/Leo_Elory/status/2133653990613143603
>
> Regarde ce message et sa vidéo pour comprendre le niveau de qualité attendu, puis fais-moi TON jeu de dragon, en three.js, dans un seul fichier index.html. Ne copie ni son dragon, ni son décor, ni son code : même ambition, autre univers. Si tu n'arrives pas à ouvrir le lien, dis-le-moi et continue avec la description ci-dessous.
>
> LE JEU : je suis un dragon. Je vole au-dessus des volcans d'Auvergne, la nuit où ils se réveillent. Un seul but : rallumer les cinq volcans endormis avant le lever du soleil. On vole vers la souris, on clique pour cracher le feu. Plus on vole bas et vite, plus la flamme est puissante.
>
> LE MONDE : la chaîne des volcans vue du ciel, les cratères ronds et verts, un lac dans un cratère, la brume dans les vallées, les villages aux fenêtres éclairées, un orage au loin. Quand un volcan se rallume, c'est spectaculaire : la terre tremble, la lave monte, le ciel rougit, et la musique gagne un instrument. Des esprits de glace essaient d'éteindre le feu : on les fait fondre.
>
> LE DRAGON est la vedette : grand, vivant, couleur braise et cuivre. Des écailles qui accrochent la lumière, des ailes fines que la lumière traverse, un corps qui ondule, un œil expressif. Il respire, il regarde où il va, il rugit. Le premier plan du jeu : son œil s'ouvre, puis il s'élance de la falaise.
>
> LE PLUS IMPORTANT : on comprend en 3 secondes, sans rien lire. Le jeu s'ouvre directement dans l'action, sans menu et sans réglages. À l'écran, trois informations au maximum. À la fin : le score, le record, et un seul bouton « Rejouer ». Un débutant s'amuse dès la première minute.
>
> LE SON : le battement d'ailes qu'on ressent dans la poitrine, le souffle du feu, le grondement de la terre, le vent, et une musique originale qui grandit avec chaque volcan.
>
> Rien d'emprunté : aucun nom, personnage, vaisseau, créature, logo ou musique d'un film ou d'un jeu existant. Tout est créé par le code, rien n'est téléchargé dans le jeu. Il est en français et reste fluide sur une carte graphique Intel Iris Xe.
>
> Travaille avec 5 agents, environ 1 h 30. Montre-moi ce dont tu es vraiment capable : joue toi-même à ton jeu, regarde tes propres images en grand, critique-les comme un directeur artistique et améliore-les au moins 3 fois avant de me livrer. Soigne particulièrement ce qui rate le plus souvent : les personnages qui ressemblent à des jouets, la fumée en boules de coton, les textures floues, les sons pauvres.
>
> QUAND LE JEU EST FINI, fais aussi dragon.mp4 pour ma vidéo YouTube : 1920x1080, 60 images par seconde, environ 40 secondes, avec le vrai son du jeu. Une vraie partie jouée par un pilote automatique, image par image : l'œil qui s'ouvre, l'envol, un passage au ras du lac, le feu, un volcan qui se rallume, les cinq volcans allumés au lever du soleil. Aucun texte ajouté. Volume autour de -14 LUFS. Vérifie qu'il n'y a ni image figée ni saccade.

</details>

### La correction

<details>
<summary>Lire le texte complet</summary>

> Le jeu est magnifique : ne change ni le dragon, ni le monde, ni le vol, ni la musique. J'y ai joué, et deux choses me gênent.
>
> AVANT DE COMMENCER : copie index.html en index_avant.html et dragon.mp4 en dragon_avant.mp4. Ne les modifie plus ensuite.
>
> 1. ON NE COMPREND PAS LE BUT DU JEU
> En haut, on voit le soleil et les cinq petits volcans, mais rien ne dit ce qu'il faut faire.
> - Au début du vol, affiche sous l'arc une seule phrase, belle et bien lisible : « Rallumez les cinq volcans avant le lever du soleil ». Elle apparaît en douceur, reste environ 5 secondes, puis s'efface.
> - Au premier volcan à portée, un tout petit rappel : « Clic : cracher le feu ». Il disparaît dès que le joueur a craché le feu.
> - L'icône du volcan à rallumer respire doucement, et une lueur discrète le montre dans le décor. Quand un volcan se rallume, son icône s'embrase : on doit faire le lien tout de suite.
> - Agrandis un peu l'arc et les icônes s'ils se lisent mal sur un écran d'ordinateur portable.
>
> 2. LE DRAGON RUGIT, MAIS SANS AUCUN SON
> Avant de s'envoler, il ouvre la gueule et on n'entend rien : le navigateur bloque le son tant que le joueur n'a pas cliqué.
> - Le jeu commence donc sur l'œil fermé, plein écran, avec sa respiration visible, et une seule ligne : « Cliquez pour réveiller le dragon ». Le clic ouvre l'œil et lance le son : le rugissement s'entend toujours.
> - Quand on rejoue, on passe directement au vol, sans cet écran.
> - Rends le rugissement énorme : il monte de la poitrine, il résonne dans la vallée, un écho revient des volcans. La gueule et le son sont parfaitement ensemble.
>
> Vérifie en vrai, dans une fenêtre neuve : clic, œil, rugissement audible, envol, phrase lisible, premier volcan, écran de fin, « Rejouer ».
>
> ENSUITE, refais dragon.mp4 : même déroulé, environ 41 secondes, 1920x1080, 60 images par seconde, autour de -14 LUFS. Cette fois, garde l'interface du jeu à l'écran (l'arc, le soleil, les volcans, la phrase du but), mais sans la ligne « Cliquez pour réveiller le dragon ». Le rugissement doit bien ressortir. Vérifie : ni image figée, ni saccade, ni saturation. Ne publie rien, travaille uniquement dans ce dossier.

</details>
