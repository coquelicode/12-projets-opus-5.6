# 02 · L'écureuil

Un écureuil roux croque son goûter, puis se fige, les joues pleines. Des centaines de milliers de poils, calculés un par un. Pas de carte graphique nécessaire : le programme calcule tout avec le processeur.

![L'écureuil](images/1.jpg)
![L'écureuil](images/2.jpg)

**Technique :** C++ · **Durée :** ≈ 30 min, corrections comprises

## Refaire le film

Il faut un compilateur C++20 (clang ou gcc) et ffmpeg.

```bash
clang++ -std=c++20 -O3 ecureuil.cpp -o ecureuil
python3 son.py
bash film.sh
```

## Les fichiers

| Fichier | Rôle |
|---|---|
| `ecureuil.cpp` | Le personnage, la queue, le goûter, le jeu d'acteur et la forêt |
| `lens.hpp`, `scene.hpp` | Le moteur de départ, C++ 3D Styles (licence MIT) |
| `son.py` | La bande-son, synthétisée |

## Mes demandes à Opus

### La demande

Avec cette demande, j'ai donné l'étude 518 de [C++ 3D Styles](https://github.com/petergpt/cpp-3d-styles) comme exemple.

> Ici il y a un autre animal, mais je veux une vidéo de 15 secondes avec le même style et la même méthode : un écureuil qui tient un gland, avec quelques actions. Montre-moi ce dont tu es vraiment capable : regarde tes propres images, critique-les comme un directeur artistique et améliore-les au moins 3 fois avant de me livrer.
