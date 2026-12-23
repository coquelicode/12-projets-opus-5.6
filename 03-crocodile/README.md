# 03 · Le crocodile

Un seul plan, sans aucune coupure : on part de la paupière, et on finit sur l'animal entier.

![Le crocodile](images/1.jpg)
![Le crocodile](images/2.jpg)

**Technique :** C++ · **Durée :** ≈ 40 min, corrections comprises

## Refaire le film

Il faut un compilateur C++20 (clang ou gcc) et ffmpeg.

```bash
clang++ -std=c++20 -O3 croco.cpp -o croco
python3 son.py
bash film.sh
```

## Les fichiers

| Fichier | Rôle |
|---|---|
| `croco.cpp` | L'animal, l'eau, la brume et la caméra |
| `lens.hpp`, `scene.hpp` | Le moteur de départ, C++ 3D Styles (licence MIT) |
| `son.py` | La bande-son, synthétisée |

## Mes demandes à Opus

### La demande

Avec cette demande, j'ai donné une étude de [C++ 3D Styles](https://github.com/petergpt/cpp-3d-styles) comme exemple.

> Ici on voit la paupière d'une créature qui se ferme et s'ouvre. Je veux que cette créature soit un crocodile, dans une vidéo impressionnante de 20 secondes. Pas de mouvements de caméra simples, et à la fin un zoom arrière montre l'animal en entier. Soigne aussi le son : le cri du crocodile doit être crédible. Montre-moi ce dont tu es vraiment capable : regarde tes propres images, critique-les comme un directeur artistique et améliore-les au moins 3 fois avant de me livrer.
