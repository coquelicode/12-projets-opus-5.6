# 10 · Léviathan

Un homme, seul, en pleine mer, au milieu d'une tempête. Enfin… seul, c'est ce qu'il croit.

![Léviathan](images/1.jpg)
![Léviathan](images/2.jpg)

**Technique :** three.js · **Durée :** ≈ 1 h, corrections comprises

Inspiré d'[une vidéo de camper](https://x.com/camperaigg/status/2131090942052663430). Son code n'est pas repris ici.

## Refaire le film

```bash
npm install
node render.mjs --frames 0-947 --samples 16 --out frames
python audio.py son.wav
ffmpeg -y -framerate 24 -i frames/%04d.png -i son.wav -vf "pad=1920:1080:0:138:black" -c:v libx264 -crf 15 -pix_fmt yuv420p -c:a aac -b:a 320k -shortest leviathan.mp4
```

Pour essayer une seule image : `node render.mjs --frames 736 --samples 4 --scale 0.5 --out test`

## Les fichiers

| Fichier | Rôle |
|---|---|
| `src/shots.js` | Le déroulé : lumière, pluie, vague géante, et les 9 plans |
| `src/ocean.js` | La mer, la vague et l'écume |
| `src/beast.js` | La bête |
| `src/boat.js` | La barque, la lanterne et le pêcheur |
| `src/sky.js`, `src/fx.js` | L'orage, la pluie, les embruns et la foudre |
| `audio.py` | La bande-son, synthétisée |

## Mes demandes à Opus

### La demande

> https://x.com/camperaigg/status/2131090942052663430 Télécharge cette vidéo et essaie de faire encore plus impressionnant. Soigne surtout l'eau et les vagues, et la barque ne doit pas se remplir d'eau sans arrêt. Montre-moi ce dont tu es vraiment capable : regarde tes propres images, critique-les comme un directeur artistique et améliore-les au moins 3 fois avant de me livrer.

### La correction

<details>
<summary>Lire le texte complet</summary>

> Dans ce dossier, le film leviathan.mp4 est magnifique, mais l'histoire ne tient pas : les plans ne s'enchaînent pas. La vague géante arrive sur la barque puis disparaît d'un coup (20 s). La bête surgit au loin, puis sa tête est soudain à côté de la barque sur une mer plate (26 s). Et l'ombre passe sous la barque à la toute fin, alors qu'on a déjà tout vu.
>
> Garde la mer, la barque, la bête et la lumière. Refais seulement le déroulé dans src/shots.js, pour qu'on comprenne tout sans un mot. Chaque plan doit être la conséquence du précédent :
>
> 1. Immensité (4 s) : une petite barque seule sur la mer.
> 2. Barque (3,5 s) : l'homme rame, tranquille.
> 3. Vue du dessus (4,5 s) : une ombre gigantesque passe sous la barque. L'homme s'arrête de ramer et regarde l'eau.
> 4. Par-dessus son épaule (5 s) : au loin, la mer se soulève. La vague grandit et vient vers lui.
> 5. Le mur d'eau (6 s) : un éclair montre la bête à l'intérieur de la vague.
> 6. NOUVEAU, la crête (3 à 4 s) : la vague passe sous la barque, qui monte, bascule au sommet et redescend de l'autre côté. On voit la vague s'éloigner.
> 7. L'émergence (5,5 s) : court silence, puis la bête jaillit tout près de la barque et rugit. Plus de vague géante derrière elle.
> 8. L'œil (4 s) : dans le même élan, sa tête descend lentement jusqu'à l'homme. Elle vient du même côté de l'écran que dans le plan 7. L'œil s'ouvre, ils se regardent.
> 9. NOUVEAU, la gueule (2 s) : elle ouvre la gueule et fonce sur la caméra. Noir. Une seconde de silence, et c'est fini.
>
> Continuité à respecter d'un plan à l'autre : la barque garde son sens, la bête sort et va toujours du même côté, la hauteur de la mer, la pluie et la lumière évoluent progressivement. L'écume sur la grande vague ressemble à des taches de léopard : rends-la plus naturelle.
>
> Recale audio.py sur le nouveau montage : un grondement sourd quand l'ombre passe, un silence avant l'émergence, un vrai rugissement, puis une coupure nette au noir.
>
> Méthode : garde l'ancien film sous le nom leviathan_avant.mp4. Fais d'abord une planche de petites images (une toutes les 0,5 s) et relis-la comme quelqu'un qui n'a jamais vu le film : est-ce qu'on comprend l'histoire sans explication ? Corrige jusqu'à ce que ce soit oui, vérifie l'intérieur de la gueule en gros plan, et seulement ensuite lance le rendu final en 1920x1080 dans leviathan.mp4.

</details>
