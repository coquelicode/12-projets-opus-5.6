# 06 · La Bastille

Paris, le 14 juillet 1789. On suit une seule torche, du début à la fin, sans coupure visible.

![La Bastille](images/1.jpg)
![La Bastille](images/2.jpg)

**Technique :** three.js · **Durée :** ≈ 3 h 30, corrections comprises

## Refaire le film

```bash
npm install
node tools/render.mjs --set shots --range 0-719 --out out/film
python sound/build.py
sh tools/encode.sh out/film bastille.mp4
```

Pour essayer trois images : `node tools/render.mjs --set shots --frames 0,240,600 --w 960 --n 8 --out out/test`

## Les fichiers

| Fichier | Rôle |
|---|---|
| `src/path.js` | Le trajet de la torche, qui guide tout le film |
| `src/shots.js` | Le découpage |
| `src/crowd/` | La foule : des milliers de personnages animés |
| `src/fortress/` | La forteresse, la porte et le pont-levis |
| `src/city/` | Paris, la rue et la cour |
| `src/atmosphere/` | Le feu, la fumée, la poussière et le ciel |
| `sound/` | La musique et les bruitages, synthétisés |

## Mes demandes à Opus

### La demande

> Avec three.js et 5 sous-agents, fais-moi une vidéo cinématique de 30 secondes, vraiment impressionnante, sur la prise de la Bastille, le 14 juillet 1789. Montre-moi ce dont tu es vraiment capable : regarde tes propres images, critique-les comme un directeur artistique et améliore-les au moins 3 fois avant de me livrer.

### La correction

<details>
<summary>Lire le texte complet</summary>

> Dans ce dossier, le film prise-de-la-bastille.mp4 a de très beaux plans larges (Paris dans la brume, la foule aux flambeaux, le final au coucher du soleil). Mais il manque une histoire à suivre, et les plans rapprochés sont faibles : les soldats ressemblent à des figurines, la fumée à des boules de coton, et on voit des anneaux étranges autour du boulet.
>
> Garde la ville, la forteresse, la foule, la lumière et le son. Refais le film avec une seule idée : ON SUIT UNE TORCHE. Un seul mouvement de caméra, sans coupure visible, 30 secondes :
>
> 1. (0 à 4 s) Paris dans la brume, au petit matin. La caméra descend vers une rue sombre. Un petit point de lumière : une torche.
> 2. (4 à 10 s) On rejoint la torche, au ras de la foule. On avance avec elle entre les piques et les drapeaux. D'autres torches s'allument, la foule grossit, les tambours montent. La Bastille apparaît, énorme, au bout de la rue.
> 3. (10 à 15 s) Les canons tirent du haut des tours. La torche vacille, tout le monde se baisse, puis on repart en courant.
> 4. (15 à 19 s) Le grand moment : les chaînes cèdent, l'immense pont-levis tombe et s'écrase dans la poussière. Une seconde de silence.
> 5. (19 à 24 s) La foule se rue dessus. On passe la porte avec la torche, à contre-jour, puis on monte l'escalier en spirale de la tour.
> 6. (24 à 30 s) On débouche au sommet, au coucher du soleil. La torche se lève. La caméra s'éloigne : tout Paris, des milliers de torches en bas, comme des étoiles. La phrase finale reste.
>
> Le temps passe du matin au soir pendant la montée de l'escalier.
>
> Règles pour l'image :
> - Aucun visage en gros plan. De près, les personnages sont des silhouettes à contre-jour, dans la fumée et la poussière. La beauté vient de la lumière, du nombre et du mouvement.
> - Des gestes variés et naturels : personne ne bouge comme son voisin.
> - Supprime les contours clairs autour des personnages.
> - Une vraie fumée de canon : épaisse, qui roule, éclairée par le soleil et par les torches.
> - Le pont-levis doit être gigantesque : on sent son poids, la caméra tremble, la poussière avale tout.
> - Pas de sang, pas de blessés montrés.
> - Le format 1920x804 reste, à 24 images par seconde.
>
> Le son suit la torche : son crépitement tout près, la foule autour, les tambours qui accélèrent, le fracas du pont-levis, le silence, puis la clameur et la musique qui s'ouvre au sommet.
>
> Méthode : garde l'ancien film sous le nom prise-de-la-bastille_avant.mp4. Fais d'abord une planche de petites images (une toutes les 0,5 s) et relis-la comme quelqu'un qui n'a jamais vu le film : est-ce qu'on suit la torche sans se perdre ? Est-ce qu'on a envie de voir la suite ? Regarde aussi les plans rapprochés en grand. Critique comme un directeur artistique, améliore au moins 3 fois, et seulement ensuite lance le rendu final dans prise-de-la-bastille.mp4, volume autour de -14 LUFS.

</details>
