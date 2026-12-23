# 09 · Altitude

On vole entre des cascades, dans une grotte de cristal, jusqu'au pied d'un arbre géant. Et ce monde, vous pouvez le décorer à votre goût.

![Altitude](images/1.jpg)
![Altitude](images/2.jpg)

**Technique :** three.js · **Durée :** ≈ 1 h, corrections comprises

## Jouer

Ouvrez `index.html` dans Chrome ou Edge. Rien à installer, pas besoin d'Internet.

**Commandes :** la souris ou les flèches pour se diriger, le clic ou espace pour plier les ailes, A et E pour le tonneau.

Pour reconstruire `index.html` depuis le code source :

```bash
npm install
node tools/build.mjs
```

## Les fichiers

| Fichier | Rôle |
|---|---|
| `src/sim.js` | Le vol |
| `src/land.js`, `src/flora.js`, `src/fauna.js` | Le relief, la forêt de corail et les animaux |
| `src/marks.js` | Les grands lieux du parcours |
| `src/path.js` | La ligne de vol |
| `src/audio.js` | La musique, jouée en direct selon le vol |

## Mes demandes à Opus

### La demande

Cette demande n'est pas de moi : Özgür Atilla l'a partagée sur X, et je l'ai donnée à Opus 5.6 sans rien changer.

> Build the most visually stunning browser game ever made with code alone, in Three.js, as a single index.html. Zero external assets: every model, texture, sound and piece of music must be procedural.
>
> World: invent a breathtaking utopian natural world nobody has seen before. You decide the map, palette and name. Create 4-6 hero landmarks and a cinematic flight path through canyons, waterfalls, caves and over water.
>
> Player: a wingsuit flyer. Dive for speed, pull up for height. Glowing rings, "CLOSE CALL" near misses, combos, a slow-motion crash replay.
>
> Quality: PBR materials, ACES tone mapping, a physical sky, volumetric clouds, fog, god rays, bloom, a water shader, thousands of instanced trees, birds and giant creatures.
>
> Viral: the first 3 seconds must stop the scroll, plus 3 screenshot moments.
>
> Process: write a design note, build it, take screenshots, critique them as an art director and improve at least 3 times. Deliver a finished game, not a prototype.

### Le viseur et la vidéo

<details>
<summary>Lire le texte complet</summary>

> Le jeu est superbe. Deux choses à faire, dans cet ordre.
>
> 1) UNE CORRECTION. En vol, on se dirige vers la souris, mais on ne voit que le petit curseur de la souris : on ne sait pas clairement où l'on va.
> - Garde d'abord le jeu et la vidéo actuels sous les noms index_avant.html et altitude_avant.mp4.
> - En vol, cache le curseur de la souris et mets à la place un vrai viseur : un anneau lumineux doré, dans le style du jeu, bien visible sur le ciel clair, sur la roche et dans la grotte (fin contour sombre).
> - Relie-le au personnage par quelques points de lumière discrets, pour qu'on comprenne tout de suite : « je vole vers cet anneau ».
> - Il réagit : il se resserre quand on plie les ailes, il brille quand on est aligné avec le prochain anneau de la course.
> - Il ne doit jamais cacher la vue ni ralentir le jeu. Au clavier, à la manette ou au doigt, il montre la direction visée de la même façon.
> - Le curseur normal revient dans le menu et à l'écran de fin.
> Vérifie sur des images prises en vol, dans au moins 4 endroits différents, que le viseur se voit au premier coup d'œil. Ne change rien d'autre au jeu.
>
> 2) LA VIDÉO, avec ce nouveau viseur. Fais-moi altitude.mp4 : 1920x1080, 60 images par seconde, avec le vrai son du jeu, environ 40 secondes, dans ce dossier.
> - Une vraie partie, jouée par ton pilote automatique, image par image pour que ce soit parfaitement fluide.
> - Les meilleurs moments, dans l'ordre du vol : la chute à travers les nuages et l'apparition du Halo, le canyon, les géants au-dessus du lagon, la grotte, la sortie par le puits, les baleines du ciel, l'arbre géant, et l'écran de fin (2 secondes).
> - Garde l'interface du jeu à l'écran (score, combo, CLOSE CALL, viseur).
> - Au moins un « CLOSE CALL » bien visible.
> - Coupe entre les moments, sur un temps fort de la musique si possible. Pas de texte ajouté.
> Vérifie toi-même la vidéo : pas d'image figée, pas de saccade, le son bien calé, le volume autour de -14 LUFS.

</details>

### La version française

> Le jeu et la vidéo sont parfaits : ne change ni l'image, ni le vol, ni le son. Une seule chose : tous les textes affichés sont en anglais, et ma chaîne est française.
>
> 1. Copie d'abord index.html en index_anglais.html et altitude.mp4 en altitude_anglais.mp4.
> 2. Traduis en français TOUS les textes visibles du jeu : écran d'accueil, noms des lieux et leurs phrases, messages pendant le vol (« CLOSE CALL » et les autres), compteurs, cartes postales, écran de fin, boutons. Un français naturel, court et beau, pas une traduction mot à mot. Garde le nom ALTITUDE. Utilise les nombres à la française (13 100, et non 13,100). Vérifie que les accents s'affichent bien avec la police du jeu et que rien ne dépasse.
> 3. Refais altitude.mp4 exactement comme avant : même vol, même durée, 1920x1080, 60 images par seconde, même son, autour de -14 LUFS.
> 4. Regarde toi-même la vidéo : il ne doit plus rester un seul mot d'anglais.
>
> Ne publie rien, travaille uniquement dans ce dossier.
