# 05 · La Sainte-Chapelle

La lumière du soleil traverse les vitraux, prend leur couleur et rebondit sur la pierre. Le lieu s'inspire du vrai monument.

![La Sainte-Chapelle](images/1.jpg)
![La Sainte-Chapelle](images/2.jpg)

**Technique :** three.js + MuTracer · **Durée :** ≈ 2 h, corrections comprises

## Refaire le film

1. Placez une copie de [MuTracer](https://github.com/pissang/mutracer) dans `vendor_mutracer`.
2. Fabriquez les vitraux, la pierre et la géométrie avec les scripts de `tools` (Python avec numpy, scipy, numba et Pillow, et Node.js). Ces fichiers pèsent près de 900 Mo : ils ne sont pas dans le dépôt.
3. Calculez la lumière, puis les images. Il faut une bonne carte graphique et Chrome.

```bash
npm install
node tools/mesh.mjs
node run.mjs bake 32
node run.mjs shot 450 4 0.5
```

## Les fichiers

| Fichier | Rôle |
|---|---|
| `src/geom.js` | La chapelle : murs, voûtes, colonnes, pavement |
| `src/bake.js` | Le trajet de la lumière, avec les techniques de MuTracer |
| `src/shots.js` | Le découpage du film |
| `src/shaders.js` | La pierre, le verre, les rayons |
| `tools/glass.py` | Les vitraux |
| `tools/stone.py` | La pierre et le sol |
| `tools/audio.py` | L'ambiance sonore |

## Mes demandes à Opus

### La demande

> Avec les techniques de ce dépôt GitHub, https://github.com/pissang/mutracer, et three.js, fais une vidéo de 20 secondes de l'intérieur de la Sainte-Chapelle à Paris : la lumière du soleil traverse les vitraux et colore la pierre. Aucun personnage. Soigne surtout les textures de la pierre et des vitraux. Montre-moi ce dont tu es vraiment capable : regarde tes propres images, critique-les comme un directeur artistique et améliore-les au moins 3 fois avant de me livrer.
