# 01 · Pirates

Deux navires s'affrontent au canon, en pleine mer. Aucun modèle, aucune texture, aucun son importé : tout est calculé.

![Pirates](images/1.jpg)
![Pirates](images/2.jpg)

**Technique :** three.js · **Durée :** ≈ 30 min, corrections comprises

## Refaire le film

```bash
npm install
node render.mjs --frames 0-359 --samples 16 --out frames
python audio.py son.wav
ffmpeg -y -framerate 24 -i frames/%04d.png -i son.wav -vf "pad=1920:1080:0:138:black" -c:v libx264 -crf 15 -pix_fmt yuv420p -c:a aac -b:a 320k -shortest pirates.mp4
```

Pour essayer une seule image : `node render.mjs --frames 270 --samples 4 --scale 0.5 --out test`

## Les fichiers

| Fichier | Rôle |
|---|---|
| `src/timeline.js` | Le découpage : plans, caméras, tirs et impacts |
| `src/ocean.js` | La houle, l'écume, les sillages et les reflets |
| `src/sky.js` | Le ciel d'orage |
| `src/ship.js` | Les navires : coque, gréement, voiles, équipage |
| `src/fx.js` | La fumée, le feu, les gerbes d'eau, les explosions |
| `src/post.js` | L'image finale : halo, rayons, couleurs, grain |
| `audio.py` | La bande-son, synthétisée |

## Mes demandes à Opus

### La demande

> 2 bateaux pirates se tirent dessus au canon en pleine mer. Utilise three.js. Fais-moi une vidéo cinématique de 15 secondes qui en met plein la vue. Montre-moi ce dont tu es vraiment capable : regarde tes propres images, critique-les comme un directeur artistique et améliore-les au moins 3 fois avant de me livrer.
