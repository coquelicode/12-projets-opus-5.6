# 04 · Opus se présente

Opus 5.6 se présente en quinze secondes : une chambre, un immeuble, le Café des Coquelicots, Paris, puis la Terre, qui devient le point de « 5.6 ».

![Opus se présente](images/1.jpg)
![Opus se présente](images/2.jpg)

**Technique :** canvas 2D · **Durée :** 9 min, corrections comprises

## Refaire le film

```bash
npm install
python3 son.py
node render.mjs film
```

Le film sort dans `video.mp4`. Pour une planche de quelques images : `node render.mjs planche 0.5,4,8,12`

Le script est prévu pour Linux ou Mac.

## Les fichiers

| Fichier | Rôle |
|---|---|
| `film.js` | Tout le dessin animé, en fonction du temps |
| `render.mjs` | Le calcul des images et l'assemblage |
| `son.py` | La musique, synthétisée |

## Mes demandes à Opus

### La demande

> Avec un canvas 2D, fais une vidéo de 15 secondes où tu te présentes, toi, Opus 5.6, en français. Je veux que ce soit vraiment stylé.
